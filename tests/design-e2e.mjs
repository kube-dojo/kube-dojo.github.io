#!/usr/bin/env node
/**
 * Browser and accessibility checks of the design preview (docs/design/design.md §10, G2 and G4), on the
 * built dist/ with KUBEDOJO_DESIGN_PREVIEW=1. Defect classes:
 *
 * 1. Every kind of page, at five widths, in both looks and both themes: a page that scrolls sideways, a
 *    header control that is cut off or too small to touch, a serious or critical axe-core problem.
 * 2. The same with Menu open, at 400% zoom and with forced colours. Anything that moves with reduced motion.
 * 3. The switch: a change that moves the learner, is lost, claims to be saved when it is not, or shows the
 *    wrong look first.
 * 4. Menu and the page list: not usable with the keyboard, or without a way out. Without JavaScript (#4951):
 *    Menu shows again when the keyboard returns to the header, or a control of the header is out of reach.
 * 5. Daily Dojo: the switch or an analytics request on its pages.
 *
 * Usage: node tests/design-e2e.mjs [part of a check's name: a path below, or a function such as keyboard]
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { launchChrome, serve, sleep } from '../scripts/quality/design-budget.mjs';

/** One page of every kind in the design's §3 table. A later card adds its pages here. */
const PAGES = [
  // The lessons take longest, so they start first. They have no Mermaid diagram: on the live site too, a diagram's
  // name as a button leaves out its text and the labels on its lines have a contrast of 4.43 in the dark theme.
  '/k8s/ckad/part3-observability/module-3.5-api-deprecations/', '/uk/k8s/ckad/part3-observability/module-3.5-api-deprecations/', // with a lab
  '/ai/foundations/module-1.1-what-is-ai/', '/uk/ai/foundations/module-1.1-what-is-ai/',
  '/', '/uk/',
  '/k8s/cka/', '/uk/k8s/cka/',
  '/k8s/cka/part2-workloads-scheduling/', '/uk/k8s/cka/part2-workloads-scheduling/',
  '/progress/', '/uk/progress/',
  '/status/', '/uk/status/',
  '/daily/',
];
const WIDTHS = [320, 360, 768, 1280, 1440];
/** Just above 106rem, where the header shows all links and settings in the bar. */
const FULL_BAR = 1700;
const LOOKS = ['atlas', 'isles'];
const THEMES = ['light', 'dark'];
const KEY = 'kubedojo-study-mode';
const LESSON = '/k8s/ckad/part3-observability/module-3.5-api-deprecations/';
const isDaily = (path) => path.startsWith('/daily/');

const axe = readFileSync(fileURLToPath(new URL('../node_modules/axe-core/axe.min.js', import.meta.url)), 'utf8');
const site = await serve(fileURLToPath(new URL('../dist', import.meta.url)));
const chrome = launchChrome();
// A browser that does not start or stops answering would otherwise hold the job for hours.
const deadline = setTimeout(() => {
  console.error('No result within 10 minutes');
  chrome.close().finally(() => process.exit(1));
}, 600_000);
await chrome.connect().catch(async (error) => {
  clearTimeout(deadline);
  site.close();
  await chrome.close();
  throw error;
});
const problems = [];

/** A new tab. Tabs share storage only when they share a `context`. */
async function open(path, { context, before = '', width = 1280, height = 900, scale = 1, features = [], scripts = true } = {}) {
  const browserContextId = context ?? (await chrome.send('Target.createBrowserContext')).browserContextId;
  const { targetId } = await chrome.send('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await chrome.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params) => chrome.send(method, params, sessionId);
  const requests = [];
  chrome.listeners.add((message) => {
    if (message.sessionId === sessionId && message.method === 'Network.requestWillBeSent') requests.push(message.params.request.url);
  });
  const tab = {
    context: browserContextId,
    requests,
    send,
    async run(expression) {
      const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
      if (exceptionDetails) throw new Error(`${path}: ${exceptionDetails.exception?.description ?? exceptionDetails.text}`);
      return result.value;
    },
    async until(expression, attempts = 200) {
      for (let tries = 0; tries < attempts; tries += 1) {
        if (await tab.run(expression)) return;
        await sleep(50);
      }
      throw new Error(`${path}: never became true: ${expression}`);
    },
    /** A scroll bar takes room, except on a phone (`mobile`). */
    size: (w, h = 900, deviceScaleFactor = 1, mobile = false) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor, mobile }),
    async press(key, { shift = false } = {}) {
      const event = { key, code: key, windowsVirtualKeyCode: { Tab: 9, Enter: 13, Escape: 27 }[key], modifiers: shift ? 8 : 0 };
      await send('Input.dispatchKeyEvent', { type: 'keyDown', ...event, ...(key === 'Enter' && { text: '\r' }) });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', ...event });
    },
    async go(to) {
      await send('Page.navigate', { url: site.origin + to });
      await tab.until(`location.pathname === ${JSON.stringify(to)} && document.readyState === 'complete'`);
    },
    close: () => chrome.send('Target.closeTarget', { targetId }),
  };
  for (const domain of ['Page', 'Network']) await send(`${domain}.enable`);
  await tab.size(width, height, scale);
  await send('Emulation.setEmulatedMedia', { features });
  if (before) await send('Page.addScriptToEvaluateOnNewDocument', { source: before });
  if (!scripts) await send('Emulation.setScriptExecutionDisabled', { value: true });
  await tab.go(path);
  return tab;
}

/** Two frames, then the end of every transition they started. Colours in between are nobody's design. */
const settled = `new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
  .then(() => Promise.allSettled(document.getAnimations().map((one) => one.finished)))`;

/** Sideways scrolling, and what is wrong with the visible controls of the header. */
const layout = (checkHeader) => `(() => {
  const found = [];
  const root = document.documentElement;
  if (root.scrollWidth > root.clientWidth) found.push('scrolls sideways: ' + root.scrollWidth + ' > ' + root.clientWidth);
  if (!${checkHeader}) return found;
  const shell = document.querySelector('.kd-header-shell');
  const collapsed = shell.querySelector('.kd-menu-toggle').getClientRects().length > 0;
  let end = 0;
  for (const control of shell.querySelectorAll('.kd-topbar :is(a, button, select), .kd-menu:popover-open :is(a, button, select)')) {
    if (!control.getClientRects().length || control.closest('dialog')) continue;
    const box = control.getBoundingClientRect();
    const name = (control.getAttribute('aria-label') ?? control.textContent).trim().replace(/\\s+/g, ' ').slice(0, 30);
    if (box.left < 0 || box.right > root.clientWidth) found.push(name + ' leaves the screen');
    if (control.scrollWidth > control.clientWidth + 1) found.push(name + ' is cut off');
    if (collapsed && (box.width < 43.9 || box.height < 43.9)) found.push(name + ' is only ' + box.width.toFixed(1) + ' by ' + box.height.toFixed(1) + ' px');
    if (control.closest('.kd-topbar')) {
      if (box.left < end - 0.5) found.push(name + ' overlaps its neighbour');
      end = box.right;
    }
  }
  // A select cuts its text silently: compare it with the text's own width.
  for (const select of shell.querySelectorAll('select')) {
    if (!select.getClientRects().length) continue;
    const style = getComputedStyle(select);
    const pen = document.createElement('canvas').getContext('2d');
    pen.font = style.font;
    const room = select.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    for (const option of select.options) if (pen.measureText(option.text).width > room + 0.5) found.push(option.text + ' is cut off');
  }
  const pages = document.querySelector('.sl-menu-button');
  if (pages?.getClientRects().length) {
    const box = pages.getBoundingClientRect();
    if (box.left < end - 0.5) found.push('the page list button overlaps the header');
    if (box.width < 43.9 || box.height < 43.9) found.push('the page list button is too small');
  }
  return found;
})()`;

/**
 * Serious and critical problems. With forced colours the reader's system chooses the colours, but Chrome still
 * reports the page's own text colour, so axe-core would compare two colours that are never shown together. The
 * contrast rule then runs only on elements that keep their own colours (`forced-color-adjust: none`).
 */
const audit = `(async () => {
  const forced = matchMedia('(forced-colors: active)').matches;
  const runs = [await axe.run(document, { resultTypes: ['violations'], rules: { 'color-contrast': { enabled: !forced } } })];
  const own = forced ? [...document.querySelectorAll('body *')].filter((one) => one.getClientRects().length && getComputedStyle(one).forcedColorAdjust === 'none') : [];
  if (own.length) runs.push(await axe.run({ include: own }, { runOnly: ['color-contrast'] }));
  return runs.flatMap(({ violations }) => violations)
    .filter(({ impact }) => impact === 'serious' || impact === 'critical')
    .map(({ id, nodes }) => id + ' (' + nodes.length + '): ' + nodes.slice(0, 3).map((node) => node.target.join(' ') + ' ' + (node.any[0]?.message ?? '')).join(' | '));
})()`;

const look = (mode, theme) => `document.documentElement.dataset.mode = '${mode}'; document.documentElement.dataset.theme = '${theme}'; ${settled}`;

/** Every width, look and theme on one page, and then 400% zoom and forced colours. */
async function sweep(path) {
  const calm = { name: 'prefers-reduced-motion', value: 'reduce' };
  // The code blocks wait until the browser is idle, which a busy test machine may never be. Without that
  // function, as in Safari, they use a timer.
  const tab = await open(path, { features: [calm], before: 'delete window.requestIdleCallback;' });
  const header = !isDaily(path); // Daily Dojo keeps the live header
  const check = async (where) => {
    for (const item of [...await tab.run(layout(header)), ...await tab.run(audit)]) problems.push(`${path} ${where}: ${item}`);
  };
  /**
   * The script of the code blocks makes each one that scrolls focusable, a moment after a new width. Give it
   * up to 5 seconds; axe-core reports what it leaves out.
   */
  const resize = async (width, height = 900, scale = 1) => {
    await tab.size(width, height, scale);
    await sleep(300);
    await tab.until(`[...document.querySelectorAll('.expressive-code pre')].every((one) => !one.checkVisibility() || one.scrollWidth <= one.clientWidth || one.tabIndex === 0)`, 100).catch(() => {});
  };
  /** The same with Menu open. */
  const checkMenu = async (where) => {
    if (!header) return;
    await tab.run(`document.querySelector('.kd-menu-toggle').click()`);
    assert.equal(await tab.run(`document.getElementById('kd-menu').matches(':popover-open')`), true, `${where}: Menu does not open`);
    await check(`${where} with Menu open`);
    await tab.run(`document.getElementById('kd-menu').hidePopover()`);
  };
  const everyLook = async (where, withMenu) => {
    for (const mode of LOOKS) {
      for (const theme of THEMES) {
        await tab.run(look(mode, theme));
        await check(`${where} ${mode} ${theme}`);
        if (withMenu) await checkMenu(`${where} ${mode} ${theme}`);
      }
    }
  };
  assert.ok(await tab.run(`document.querySelectorAll('h1').length`) > 0, 'the page did not load');
  await tab.run(axe);
  if (!header) assert.equal(await tab.run(`document.querySelectorAll('[data-study-mode]').length`), 0, 'shows the study switch');
  for (const width of [...WIDTHS, FULL_BAR]) {
    await resize(width);
    if (header) {
      const bar = await tab.run(`['.kd-nav a', '.kd-topbar [data-study-mode]', '.kd-menu-toggle'].map((one) => document.querySelector(one).getClientRects().length > 0)`);
      if (width === FULL_BAR) assert.deepEqual(bar, [true, true, false], 'the full bar does not show');
      else assert.equal(bar[2], true, `${width}px: no Menu button`);
    }
    await everyLook(`${width}px`, width === 320);
    if (width === 320 && header) {
      await tab.run(`document.querySelector('.kd-menu-toggle').click()`);
      assert.deepEqual(await tab.run(`['[data-study-mode=isles]', 'starlight-theme-select select', ':is(starlight-lang-select select, .kd-lang-link)', 'a[href*="github.com"]'].filter((one) => !document.querySelector('.kd-menu ' + one)?.getClientRects().length)`), [], 'missing in Menu');
      await tab.run(`document.getElementById('kd-menu').hidePopover()`);
    }
  }
  const moving = await tab.run(`document.getAnimations().filter((one) => one.playState === 'running').map((one) => one.animationName ?? one.transitionProperty)`);
  assert.deepEqual(moving, [], 'still moves with reduced motion');
  // 1280 by 1024 and a 4K screen at 400% zoom.
  for (const [width, height] of [[320, 256], [960, 540]]) {
    await resize(width, height, 4);
    await everyLook(`400% zoom, ${width}px`, true);
    if (!header) continue;
    await tab.run(`scrollTo({ top: 600, behavior: 'instant' }); ${settled}`);
    assert.equal(await tab.run(`scrollY > 100 && document.querySelector('.kd-topbar').getBoundingClientRect().bottom > 0`), false, `400% zoom, ${width}px: the header stays over the page`);
    await tab.run(`scrollTo({ top: 0, behavior: 'instant' })`);
  }
  await tab.send('Emulation.setEmulatedMedia', { features: [calm, { name: 'forced-colors', value: 'active' }] });
  for (const width of [360, 1280]) {
    await resize(width);
    await everyLook(`forced colours, ${width}px`, true);
  }
  await tab.close();
}

/** Room for Menu beside the logo, search and Starlight's page list button on the narrowest phone. */
async function phoneBar() {
  const tab = await open(LESSON, { width: 320 });
  await tab.size(320, 720, 2, true);
  const room = await tab.run(`(() => {
    const box = (one) => document.querySelector(one).getBoundingClientRect();
    return box('.sl-menu-button').left - box('.kd-logo').right - box('.kd-search button').width - 3 * parseFloat(getComputedStyle(document.querySelector('.kd-topbar')).columnGap);
  })()`);
  assert.ok(room >= 148, `only ${room} px are left for Menu at 320 px`);
  await tab.close();
}

/** Refuse every save from now on, choose `mode` in `place`, and expect no change but a message that can be seen. */
async function refusedSave(tab, place, mode) {
  const state = `[document.documentElement.dataset.mode, localStorage.getItem('${KEY}'), [...document.querySelectorAll('[aria-pressed=true][data-study-mode]')].map((one) => one.dataset.studyMode).join()]`;
  const message = `(() => { const one = document.querySelector('${place} [data-study-alert]'); if (!one.innerText) return ''; const box = one.getBoundingClientRect(); return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) === one ? one.innerText : 'covered'; })()`;
  const before = await tab.run(state);
  assert.equal(await tab.run(message), '', `${place}: a message before any choice`);
  await tab.run(`Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; document.querySelector('${place} [data-study-mode=${mode}]').focus()`);
  await tab.press('Enter');
  assert.match(await tab.run(message), /not saved/, place);
  assert.deepEqual(await tab.run(state), before, `${place}: a refused save changes the page`);
}

async function studySwitch() {
  const record = '{"v":1,"mode":"isles"}';
  const tab = await open(LESSON);
  const other = await open('/uk/', { context: tab.context });
  // Marks as a learner makes them: the lesson read, its lab done. The link to the lab must not leave the page.
  await tab.until(`document.querySelector('.kd-complete-btn') && !document.querySelector('.kd-complete-btn').disabled`);
  await tab.run(`document.addEventListener('click', (event) => { if (event.target.closest('[data-lab-launch]')) event.preventDefault(); }, true);
    document.querySelector('.kd-complete-btn').click(); document.querySelector('[data-lab-launch]').click(); document.querySelector('[data-lab-complete]').click()`);
  const marks = `[localStorage.getItem('kubedojo-progress'), localStorage.getItem('kubedojo-labs'), document.querySelector('.kd-complete-btn').className, document.querySelector('[data-lab-banner]').dataset.labState]`;
  await tab.until(`document.querySelector('.kd-complete-btn').classList.contains('completed')`);
  const made = await tab.run(marks);
  assert.ok(made[0].includes('api-deprecations') && made[1].includes('"completed"') && made[3] === 'completed', `marks were not made: ${made}`);

  const state = `({ url: location.href, top: scrollY, focus: document.activeElement.dataset.studyMode, marks: ${marks}, mode: document.documentElement.dataset.mode, saved: localStorage.getItem('${KEY}'), pressed: [...document.querySelectorAll('[aria-pressed=true][data-study-mode]')].map((one) => one.dataset.studyMode).join() })`;
  await tab.run(`scrollTo({ top: 700, behavior: 'instant' }); document.querySelector('.kd-topbar [data-study-mode=isles]').focus({ preventScroll: true })`);
  const before = await tab.run(state);
  assert.deepEqual([before.top, before.mode, before.saved, before.pressed], [700, 'atlas', null, 'atlas,atlas']);
  await tab.press('Enter');
  await tab.until(`document.documentElement.dataset.mode === 'isles'`);
  assert.deepEqual(await tab.run(state), { ...before, mode: 'isles', saved: record, pressed: 'isles,isles' });
  await other.until(`document.documentElement.dataset.mode === 'isles'`);
  await tab.go(LESSON);
  await tab.until(`document.querySelector('.kd-complete-btn')?.classList.contains('completed')`);
  const after = await tab.run(state);
  assert.deepEqual([after.pressed, after.marks], ['isles,isles', made], 'the choice or a mark is lost after a reload');

  await refusedSave(tab, '.kd-topbar', 'atlas');
  await tab.close();
  await other.close();
  const phone = await open(LESSON, { width: 360, height: 800, before: `localStorage.setItem('${KEY}', '${record}');` });
  await phone.run(`document.querySelector('.kd-menu-toggle').click()`);
  await refusedSave(phone, '.kd-menu', 'atlas');
  await phone.close();
}

/** The look at the first paint, for a saved, an invalid and a missing choice, and without JavaScript. */
async function firstPaint() {
  const watch = `window.looks = []; new MutationObserver(() => looks.push([performance.now(), document.documentElement?.dataset.mode])).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-mode'] });`;
  for (const path of ['/', '/uk/', LESSON]) {
    for (const [saved, expected] of [['{"v":1,"mode":"isles"}', 'isles'], ['{"v":2,"mode":"isles"}', 'atlas'], ['', 'atlas']]) {
      const tab = await open(path, { before: `${saved && `localStorage.setItem('${KEY}', '${saved}');`} ${watch}` });
      await tab.until(`performance.getEntriesByName('first-paint').length === 1`);
      const seen = await tab.run(`({ looks, paint: performance.getEntriesByName('first-paint')[0].startTime, saved: localStorage.getItem('${KEY}') ?? '' })`);
      assert.deepEqual([...new Set(seen.looks.map(([, mode]) => mode))], [expected], `${path} with ${saved || 'nothing saved'}`);
      assert.ok(seen.looks[0][0] < seen.paint, `${path}: the look is set after the first paint`);
      assert.equal(seen.saved, saved);
      await tab.close();
    }
    const plain = await open(path, { scripts: false });
    assert.deepEqual(await plain.run(`[getComputedStyle(document.documentElement).getPropertyValue('--blue'), document.querySelector('.kd-study').getClientRects().length]`), [path === LESSON ? '#82b4ff' : '#1649b2', 0], `${path} without JavaScript`);
    await plain.close();
  }
}

/** Menu and the page list with the keyboard, and the visible focus on the way. */
async function keyboard() {
  const tab = await open(LESSON, { width: 360, height: 800 });
  const focus = `(() => { const one = document.activeElement; const style = getComputedStyle(one); return { is: one.className || one.tagName, outline: style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2, menu: document.getElementById('kd-menu').matches(':popover-open'), pages: document.getElementById('starlight__sidebar').matches(':popover-open'), inMenu: Boolean(one.closest('#kd-menu')) }; })()`;
  const tabTo = async (selector) => {
    for (let count = 0; count < 25; count += 1) {
      await tab.press('Tab');
      if (await tab.run(`document.activeElement.matches('${selector}')`)) {
        const seen = await tab.run(focus);
        assert.ok(seen.outline, `${selector} has no visible focus`);
        return seen;
      }
    }
    throw new Error(`Tab does not reach ${selector}`);
  };
  await tabTo('.kd-menu-toggle');
  await tab.press('Enter');
  assert.ok((await tab.run(focus)).menu, 'Enter does not open Menu');
  assert.ok((await tabTo('.kd-mobile-nav a')).inMenu);
  assert.ok((await tabTo('.kd-menu [data-study-mode=isles]')).inMenu);
  await tab.press('Escape');
  const closed = await tab.run(focus);
  assert.deepEqual([closed.menu, closed.is.includes('kd-menu-toggle')], [false, true], 'Escape does not return to the Menu button');
  await tab.press('Enter');
  await tab.run(`document.querySelector('main a').focus()`);
  assert.equal((await tab.run(focus)).menu, false, 'Menu covers what the focus moved to');

  await tab.run(`document.querySelector('.kd-menu-toggle').focus()`);
  await tabTo('.sl-menu-button');
  for (const way of ['Enter', 'touch']) {
    await tab.run(`document.querySelector('.sl-menu-button').focus()`);
    await tab.press('Enter');
    assert.ok((await tab.run(focus)).pages, 'the page list does not open');
    if (way === 'Enter') {
      await tabTo('.kd-close button');
      await tab.press('Enter');
    } else {
      const point = await tab.run(`(() => { const box = document.querySelector('.kd-close button').getBoundingClientRect(); return { x: box.x + box.width / 2, y: box.y + box.height / 2, size: Math.min(box.width, box.height) }; })()`);
      assert.ok(point.size >= 44);
      await tab.send('Emulation.setTouchEmulationEnabled', { enabled: true });
      await tab.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: point.x, y: point.y }] });
      await tab.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await tab.until(`!document.getElementById('starlight__sidebar').matches(':popover-open')`);
    }
    const back = await tab.run(focus);
    assert.deepEqual([back.pages, back.is.includes('sl-menu-button')], [false, true], `${way}: the page list does not close back to its button`);
  }
  await tab.close();
}

/** The header without JavaScript: through it with the keyboard, out of it and back. */
async function withoutScripts() {
  for (const path of ['/', LESSON]) {
    for (const width of [320, 390, 1440]) {
      const where = `${path} without JavaScript, ${width}px`;
      const tab = await open(path, { width, height: 800, scripts: false });
      const look = `(() => {
        const one = document.activeElement;
        const box = one.getBoundingClientRect();
        const shows = (x) => one.contains(document.elementFromPoint(x, box.y + box.height / 2));
        return { name: (one.ariaLabel ?? one.textContent).trim().slice(0, 30), header: Boolean(one.closest('.kd-header-shell')), body: one === document.body, href: one.getAttribute('href'),
          opens: one.matches('[popovertarget=kd-menu]'), shows: shows(box.left + 3) && shows(box.right - 3), high: box.height >= 43.9, menu: document.getElementById('kd-menu').getClientRects().length > 0 };
      })()`;
      // The bar scrolls to what has the focus a moment later. Frames cannot be awaited without JavaScript.
      const focus = async () => {
        let seen = await tab.run(look);
        for (let tries = 0; tries < 20 && seen.header && !seen.shows; tries += 1) {
          await sleep(25);
          seen = await tab.run(look);
        }
        return seen;
      };
      assert.equal(await tab.run(`document.documentElement.scrollWidth <= document.documentElement.clientWidth`), true, `${where}: the page scrolls sideways`);
      const reached = [];
      let seen = await focus();
      for (let count = 0; count < 45 && !(reached.length && !seen.header); count += 1) {
        await tab.press('Tab');
        seen = await focus();
        if (!seen.header) continue;
        assert.ok(seen.shows && seen.high, `${where}: ${seen.name} is cut off, covered or too small`);
        reached.push(seen.href);
        if (seen.opens) await tab.press('Enter');
      }
      const links = await tab.run(`[...new Set([...document.querySelectorAll('.kd-header-shell a')].map((one) => one.getAttribute('href')))]`);
      assert.deepEqual(links.filter((href) => !reached.includes(href)), [], `${where}: links out of reach`);
      assert.deepEqual([seen.body, seen.menu], [false, false], `${where}: Menu covers what the focus moved to`);
      for (let count = 0; count < 5 && !seen.header; count += 1) {
        await tab.press('Tab', { shift: true });
        seen = await focus();
      }
      assert.deepEqual([seen.header, seen.shows, seen.menu], [true, true, false], `${where}: Menu shows again when the focus returns`);
      await tab.close();
    }
  }
}

/** With forced colours the current look must differ from the other one, and the focus must show. */
async function forcedColours() {
  const tab = await open('/', { features: [{ name: 'forced-colors', value: 'active' }] });
  const [on, off, outline] = await tab.run(`(() => {
    const [one, two] = document.querySelectorAll('.kd-topbar [data-study-mode]');
    two.focus({ focusVisible: true });
    return [getComputedStyle(one).backgroundColor, getComputedStyle(two).backgroundColor, getComputedStyle(two).outlineStyle];
  })()`);
  assert.notEqual(on, off, 'forced colours hide the current look');
  assert.notEqual(outline, 'none', 'forced colours hide the focus');
  await tab.close();
}

async function noAnalyticsOnDaily() {
  const tab = await open('/daily/');
  await sleep(500);
  assert.deepEqual(tab.requests.filter((url) => /count|goatcounter/.test(url) || !url.startsWith(site.origin)), []);
  await tab.close();
}

const jobs = [
  ...PAGES.map((path) => ({ name: path, run: () => sweep(path) })),
  ...[phoneBar, studySwitch, firstPaint, keyboard, withoutScripts, forcedColours, noAnalyticsOnDaily].map((run) => ({ name: run.name, run })),
].filter(({ name }) => name.includes(process.argv[2] ?? ''));
assert.ok(PAGES.length > 0 && jobs.length > 0, 'nothing to check');
let next = 0;
const clock = Date.now();
await Promise.all(Array.from({ length: Math.min(6, availableParallelism()) }, async () => {
  while (next < jobs.length) {
    const job = jobs[next++];
    const start = Date.now();
    await job.run().catch((error) => problems.push(`${job.name}: ${error.message}`));
    console.log(`${job.name}: ${((Date.now() - start) / 1000).toFixed(1)} s`);
  }
}));
clearTimeout(deadline);
site.close();
await chrome.close();
console.log(`${jobs.length} checks in ${((Date.now() - clock) / 1000).toFixed(0)} s`);
for (const problem of problems) console.error(problem);
if (problems.length) {
  console.error(`${problems.length} problems`);
  process.exit(1);
}
