#!/usr/bin/env node
/**
 * Browser and accessibility checks of the design preview (docs/design/design.md §10, G2 and G4), on the
 * built dist/ with KUBEDOJO_DESIGN_PREVIEW=1. Defect classes:
 *
 * 1. Every kind of page, at five widths, in both looks and both themes: a page that scrolls sideways, a
 *    header control that is cut off or too small to touch, a serious or critical axe-core problem.
 * 2. The same at 400% zoom, with forced colours and with reduced motion.
 * 3. The switch: a change that moves the learner, is lost, claims to be saved when it is not, or shows the
 *    wrong look first.
 * 4. Menu and the page list: not usable with the keyboard, or without a way out.
 * 5. Daily Dojo: the switch or an analytics request on its pages.
 *
 * Usage: node tests/design-e2e.mjs [part of a check's name: a path below, or a function such as keyboard]
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { launchChrome, serve, sleep } from '../scripts/quality/design-budget.mjs';

/** One page of every kind in the design's §3 table. A later card adds its pages here. */
const PAGES = [
  // The lessons take longest, so they start first. They have no Mermaid diagram: src/scripts/mermaid-renderer.ts
  // makes a button of the figure that holds the copy button, a serious axe-core problem of the live site too.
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
const LOOKS = ['atlas', 'isles'];
const THEMES = ['light', 'dark'];
const KEY = 'kubedojo-study-mode';
const LESSON = '/k8s/ckad/part3-observability/module-3.5-api-deprecations/';
const isDaily = (path) => path.startsWith('/daily/');

const axe = readFileSync(fileURLToPath(new URL('../node_modules/axe-core/axe.min.js', import.meta.url)), 'utf8');
const site = await serve(fileURLToPath(new URL('../dist', import.meta.url)));
const chrome = launchChrome();
await chrome.connect();
const problems = [];
// A browser that stops answering would otherwise hold the job for hours.
setTimeout(() => { console.error('No result within 10 minutes'); process.exit(1); }, 600_000).unref();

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
    async until(expression) {
      for (let tries = 0; tries < 200; tries += 1) {
        if (await tab.run(expression)) return;
        await sleep(50);
      }
      throw new Error(`${path}: never became true: ${expression}`);
    },
    size: (w, h = 900, deviceScaleFactor = 1) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor, mobile: false }),
    async press(key, code = key, windowsVirtualKeyCode = { Tab: 9, Enter: 13, Escape: 27 }[key]) {
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode, ...(key === 'Enter' && { text: '\r' }) });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode });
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

const audit = `axe.run(document, { resultTypes: ['violations'] }).then(({ violations }) => violations
  .filter(({ impact }) => impact === 'serious' || impact === 'critical')
  .map(({ id, nodes }) => id + ' (' + nodes.length + '): ' + nodes.slice(0, 3).map((node) => node.target.join(' ') + ' ' + (node.any[0]?.message ?? '')).join(' | ')))`;

const look = (mode, theme) => `document.documentElement.dataset.mode = '${mode}'; document.documentElement.dataset.theme = '${theme}'; ${settled}`;

/** Every width, look and theme on one page. */
async function sweep(path) {
  const tab = await open(path, { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  const note = (where, list) => list.forEach((item) => problems.push(`${path} ${where}: ${item}`));
  assert.ok(await tab.run(`document.querySelectorAll('h1').length`) > 0, 'the page did not load');
  await tab.run(axe);
  if (isDaily(path)) assert.equal(await tab.run(`document.querySelectorAll('[data-study-mode]').length`), 0, `${path}: shows the study switch`);
  for (const width of WIDTHS) {
    await tab.size(width);
    await sleep(400); // the code blocks look for a scroll bar 250 ms after a new width
    for (const mode of LOOKS) {
      for (const theme of THEMES) {
        await tab.run(look(mode, theme));
        note(`${width}px ${mode} ${theme}`, [...await tab.run(layout(!isDaily(path))), ...await tab.run(audit)]);
      }
    }
    if (width === 320 && !isDaily(path)) {
      await tab.run(`document.querySelector('.kd-menu-toggle').click()`);
      for (const theme of THEMES) {
        await tab.run(look('atlas', theme));
        note(`${width}px ${theme} with Menu open`, [...await tab.run(layout(true)), ...await tab.run(audit)]);
      }
      assert.deepEqual(await tab.run(`['[data-study-mode=isles]', 'starlight-theme-select select', ':is(starlight-lang-select select, .kd-lang-link)', 'a[href*="github.com"]'].filter((one) => !document.querySelector('.kd-menu ' + one)?.getClientRects().length)`), [], `${path}: missing in Menu`);
      await tab.run(`document.getElementById('kd-menu').hidePopover()`);
    }
  }
  // 1280 by 1024 and a 4K screen at 400% zoom.
  for (const [width, height] of [[320, 256], [960, 540]]) {
    await tab.size(width, height, 4);
    note(`400% zoom, ${width}px`, await tab.run(layout(false)));
    if (isDaily(path)) continue;
    await tab.run(`scrollTo({ top: 600, behavior: 'instant' }); ${settled}`);
    note(`400% zoom, ${width}px`, await tab.run(`document.querySelector('.kd-topbar').getBoundingClientRect().bottom > 0 ? ['the header stays over the page'] : []`));
  }
  note('reduced motion', await tab.run(`document.getAnimations().filter((one) => one.playState === 'running').map((one) => 'still moves: ' + (one.animationName ?? one.transitionProperty))`));
  await tab.close();
}

/** Room for Menu beside the logo, search and Starlight's page list button on the narrowest phone. */
async function phoneBar() {
  const tab = await open(LESSON, { width: 320 });
  // As on a phone, where a scroll bar takes no room.
  await tab.send('Emulation.setDeviceMetricsOverride', { width: 320, height: 720, deviceScaleFactor: 2, mobile: true });
  const room = await tab.run(`(() => {
    const box = (one) => document.querySelector(one).getBoundingClientRect();
    return box('.sl-menu-button').left - box('.kd-logo').right - box('.kd-search button').width - 3 * parseFloat(getComputedStyle(document.querySelector('.kd-topbar')).columnGap);
  })()`);
  assert.ok(room >= 148, `only ${room} px are left for Menu at 320 px`);
  await tab.close();
}

async function studySwitch() {
  const record = '{"v":1,"mode":"isles"}';
  const tab = await open(LESSON);
  const other = await open('/uk/', { context: tab.context });
  const state = `({ url: location.href, top: scrollY, focus: document.activeElement.dataset.studyMode, progress: localStorage.getItem('kubedojo-progress'), mode: document.documentElement.dataset.mode, saved: localStorage.getItem('${KEY}'), pressed: [...document.querySelectorAll('[aria-pressed=true][data-study-mode]')].map((one) => one.dataset.studyMode).join() })`;
  await tab.run(`localStorage.setItem('kubedojo-progress', '{"a":1}'); scrollTo({ top: 700, behavior: 'instant' }); document.querySelector('.kd-topbar [data-study-mode=isles]').focus({ preventScroll: true })`);
  const before = await tab.run(state);
  assert.deepEqual([before.top, before.mode, before.saved, before.pressed], [700, 'atlas', null, 'atlas,atlas']);
  await tab.press('Enter');
  await tab.until(`document.documentElement.dataset.mode === 'isles'`);
  assert.deepEqual(await tab.run(state), { ...before, mode: 'isles', saved: record, pressed: 'isles,isles' });
  await other.until(`document.documentElement.dataset.mode === 'isles'`);
  await tab.go(LESSON);
  assert.equal((await tab.run(state)).pressed, 'isles,isles', 'the choice is lost after a reload');

  // A save that the browser refuses.
  await tab.run(`Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; document.querySelector('.kd-topbar [data-study-mode=atlas]').click()`);
  const after = await tab.run(state);
  assert.deepEqual([after.mode, after.saved, after.pressed], ['isles', record, 'isles,isles']);
  // The learner sees the message: nothing lies over it, neither in the bar nor in the Menu of a phone.
  const message = (place) => `(() => { const one = document.querySelector('${place} [data-study-alert]'); const box = one.getBoundingClientRect(); return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) === one ? one.innerText : 'covered'; })()`;
  assert.match(await tab.run(message('.kd-topbar')), /not saved/);
  await tab.size(360);
  await tab.run(`document.querySelector('.kd-menu-toggle').click(); document.querySelector('.kd-menu [data-study-mode=atlas]').click()`);
  assert.match(await tab.run(message('.kd-menu')), /not saved/);
  await tab.close();
  await other.close();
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

  const plain = await open(LESSON, { width: 360, height: 800, scripts: false });
  await plain.run(`document.querySelector('.kd-menu-toggle').focus()`);
  await plain.press('Enter');
  const covers = `document.getElementById('kd-menu').getClientRects().length > 0`;
  assert.equal(await plain.run(covers), true, 'Menu does not open without JavaScript');
  for (let count = 0; count < 40 && await plain.run(`Boolean(document.activeElement.closest('.kd-header-shell'))`); count += 1) await plain.press('Tab');
  assert.deepEqual(await plain.run(`[document.activeElement === document.body, ${covers}]`), [false, false], 'without JavaScript, Menu covers what the focus moved to');
  await plain.close();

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
  ...[phoneBar, studySwitch, firstPaint, keyboard, forcedColours, noAnalyticsOnDaily].map((run) => ({ name: run.name, run })),
].filter(({ name }) => name.includes(process.argv[2] ?? ''));
assert.ok(jobs.length > 0, 'no check has this name');
let next = 0;
const clock = Date.now();
await Promise.all(Array.from({ length: 4 }, async () => {
  while (next < jobs.length) {
    const job = jobs[next++];
    const start = Date.now();
    await job.run().catch((error) => problems.push(`${job.name}: ${error.message}`));
    console.log(`${job.name}: ${((Date.now() - start) / 1000).toFixed(1)} s`);
  }
}));
site.close();
await chrome.close();
console.log(`${jobs.length} checks in ${((Date.now() - clock) / 1000).toFixed(0)} s`);
for (const problem of problems) console.error(problem);
if (problems.length) {
  console.error(`${problems.length} problems`);
  process.exit(1);
}
