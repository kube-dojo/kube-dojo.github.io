#!/usr/bin/env node
/**
 * Browser checks for deferred offscreen lesson layout, TOC navigation/resize,
 * and screen-only content-visibility isolation (PR #5293 / #4964).
 *
 * Wired into `tests/timeline-render-e2e.mjs` (CI `Astro build (render + schema)`),
 * and runnable standalone against any built site directory:
 *   node tests/lesson-navigation-e2e.mjs [distDir]
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WORKER_NODES_ROUTE = '/k8s/cka/part5-troubleshooting/module-5.4-worker-nodes/';
const SIBLING_ROUTE = '/k8s/cka/part5-troubleshooting/module-5.5-networking/';
const TASK5_SELECTOR = 'a[href^="#task-5"]';

async function evalInPage(cdp, sessionId, expression, label) {
  const res = await cdp.send(
    'Runtime.evaluate',
    { expression, returnByValue: true, awaitPromise: true },
    sessionId,
  );
  if (res.exceptionDetails) {
    throw new Error(`${label}: ${res.exceptionDetails.exception?.description ?? res.exceptionDetails.text}`);
  }
  return res.result?.value;
}

const WAIT_TWO_FRAMES = `new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))`;

async function setViewport(cdp, sessionId, { width, height, mobile }) {
  await cdp.send(
    'Emulation.setDeviceMetricsOverride',
    { width, height, deviceScaleFactor: 1, mobile },
    sessionId,
  );
}

async function navigateAndWaitLoad(cdp, sessionId, url, label) {
  const loaded = cdp.once('Page.loadEventFired', sessionId, 30_000, label);
  await cdp.send('Page.navigate', { url }, sessionId);
  await loaded;
  await evalInPage(cdp, sessionId, WAIT_TWO_FRAMES, `${label} settle`);
}

async function reloadAndWaitLoad(cdp, sessionId, label) {
  const loaded = cdp.once('Page.loadEventFired', sessionId, 30_000, label);
  await cdp.send('Page.reload', {}, sessionId);
  await loaded;
  await evalInPage(cdp, sessionId, WAIT_TWO_FRAMES, `${label} settle`);
}

async function checkTocJumpAndReload(cdp, sessionId, baseUrl, { width, height, mobile }) {
  const tag = `${width}px`;
  await setViewport(cdp, sessionId, { width, height, mobile });
  await navigateAndWaitLoad(cdp, sessionId, 'about:blank', `${tag} reset`);
  await navigateAndWaitLoad(cdp, sessionId, `${baseUrl}${WORKER_NODES_ROUTE}`, `${tag} load worker-nodes`);

  // Jump from the visible TOC (mobile dropdown or desktop sidebar) straight to Task 5.
  const jump = await evalInPage(
    cdp,
    sessionId,
    `(async () => {
      const mobileToc = document.querySelector('mobile-starlight-toc');
      const desktopToc = document.querySelector('starlight-toc');
      const useMobile = ${mobile};
      let link;
      if (useMobile) {
        const details = mobileToc?.querySelector('details');
        if (!details) throw new Error('missing mobile TOC details');
        details.querySelector('summary')?.click();
        link = mobileToc.querySelector(${JSON.stringify(TASK5_SELECTOR)});
      } else {
        link = desktopToc?.querySelector(${JSON.stringify(TASK5_SELECTOR)});
      }
      if (!link) throw new Error('missing Task 5 TOC link');
      const targetId = link.hash.slice(1);
      link.click();
      await ${WAIT_TWO_FRAMES};
      const heading = document.getElementById(targetId);
      if (!heading) throw new Error('missing Task 5 heading #' + targetId);
      const rect = heading.getBoundingClientRect();
      return {
        targetId,
        hash: location.hash,
        top: Math.round(rect.top),
        bottom: Math.round(rect.bottom),
        scrollY: Math.round(window.scrollY),
        viewportHeight: window.innerHeight,
      };
    })()`,
    `${tag} TOC jump to Task 5`,
  );

  assert.equal(jump.hash, `#${jump.targetId}`, `${tag}: URL hash did not update to Task 5`);
  assert.ok(
    jump.top >= 0 && jump.top < Math.min(450, jump.viewportHeight - 80),
    `${tag}: TOC jump to Task 5 missed the heading (top=${jump.top}px, scrollY=${jump.scrollY}px)`,
  );

  // Reload at Task 5 and verify the browser restores the reader to Task 5.
  await reloadAndWaitLoad(cdp, sessionId, `${tag} reload at Task 5`);
  const afterReload = await evalInPage(
    cdp,
    sessionId,
    `(() => {
      const heading = document.getElementById(${JSON.stringify(jump.targetId)});
      const rect = heading.getBoundingClientRect();
      return {
        top: Math.round(rect.top),
        scrollY: Math.round(window.scrollY),
        viewportHeight: window.innerHeight,
      };
    })()`,
    `${tag} inspect after reload`,
  );

  assert.ok(
    afterReload.top >= 0 && afterReload.top < Math.min(450, afterReload.viewportHeight - 80),
    `${tag}: reload moved away from Task 5 (before top=${jump.top}px, after top=${afterReload.top}px, scrollY=${afterReload.scrollY}px)`,
  );
  assert.ok(
    Math.abs(afterReload.top - jump.top) <= 80,
    `${tag}: reload drifted from Task 5 (before top=${jump.top}px, after top=${afterReload.top}px)`,
  );

  return jump;
}

async function checkCrossPageAnchorBackAndRotate(cdp, sessionId, baseUrl, task5Id) {
  // 1. Direct link from another page to a deep anchor (#next-module) at 390 px.
  await setViewport(cdp, sessionId, { width: 390, height: 844, mobile: true });
  await navigateAndWaitLoad(cdp, sessionId, `${baseUrl}${SIBLING_ROUTE}`, 'load sibling page');
  await navigateAndWaitLoad(cdp, sessionId, `${baseUrl}${WORKER_NODES_ROUTE}#next-module`, 'cross-page #next-module');
  const deep = await evalInPage(
    cdp,
    sessionId,
    `(() => {
      const el = document.getElementById('next-module');
      if (!el) throw new Error('missing #next-module');
      const rect = el.getBoundingClientRect();
      return { top: Math.round(rect.top), bottom: Math.round(rect.bottom), vh: window.innerHeight };
    })()`,
    'cross-page #next-module position',
  );
  assert.ok(
    deep.top >= 0 && deep.top < deep.vh,
    `390px cross-page link to #next-module missed viewport (top=${deep.top}px, vh=${deep.vh}px)`,
  );

  // 2. Fresh load -> jump to Task 5 -> navigate away -> Back button returns to Task 5.
  await navigateAndWaitLoad(cdp, sessionId, 'about:blank', 'reset before back test');
  await navigateAndWaitLoad(cdp, sessionId, `${baseUrl}${WORKER_NODES_ROUTE}`, 'fresh load before back');
  const beforeBack = await evalInPage(
    cdp,
    sessionId,
    `(async () => {
      const details = document.querySelector('mobile-starlight-toc details');
      details?.querySelector('summary')?.click();
      const link = document.querySelector('mobile-starlight-toc ' + ${JSON.stringify(TASK5_SELECTOR)});
      link?.click();
      await ${WAIT_TWO_FRAMES};
      return { top: Math.round(document.getElementById(${JSON.stringify(task5Id)}).getBoundingClientRect().top) };
    })()`,
    'jump to Task 5 before back',
  );
  await navigateAndWaitLoad(cdp, sessionId, `${baseUrl}${SIBLING_ROUTE}`, 'navigate away before back');

  const navBack = cdp.once('Page.frameNavigated', sessionId, 30_000, 'back navigation');
  await evalInPage(cdp, sessionId, 'history.back()', 'trigger history.back');
  await navBack;
  await evalInPage(
    cdp,
    sessionId,
    `new Promise((resolve) => {
      const done = () => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)));
      if (document.readyState === 'complete') done();
      else window.addEventListener('load', done, { once: true });
    })`,
    'wait for back settle',
  );
  const afterBack = await evalInPage(
    cdp,
    sessionId,
    `(() => {
      const el = document.getElementById(${JSON.stringify(task5Id)});
      return { pathname: location.pathname, top: Math.round(el.getBoundingClientRect().top), vh: window.innerHeight };
    })()`,
    'inspect Task 5 after back',
  );
  assert.equal(afterBack.pathname, WORKER_NODES_ROUTE, 'back navigation did not return to worker-nodes');
  assert.ok(
    afterBack.top >= -40 && afterBack.top < Math.min(450, afterBack.vh - 80),
    `back button moved away from Task 5 (before top=${beforeBack.top}px, after top=${afterBack.top}px)`,
  );

  // 3. Turning the phone (390x844 -> 844x390) clears deferred layout so no portrait
  // intrinsic heights linger into landscape, and TOC jump + reload in landscape work.
  await navigateAndWaitLoad(cdp, sessionId, 'about:blank', 'reset before phone rotation');
  await setViewport(cdp, sessionId, { width: 390, height: 844, mobile: true });
  await navigateAndWaitLoad(cdp, sessionId, `${baseUrl}${WORKER_NODES_ROUTE}`, 'fresh portrait load');
  await setViewport(cdp, sessionId, { width: 844, height: 390, mobile: true });
  const afterRotate = await evalInPage(
    cdp,
    sessionId,
    `(async () => {
      await ${WAIT_TWO_FRAMES};
      const block = document.querySelector('.sl-markdown-content > :nth-child(n+6)');
      const contentVisibility = block ? getComputedStyle(block).contentVisibility : null;
      const details = document.querySelector('mobile-starlight-toc details');
      details?.querySelector('summary')?.click();
      const link = document.querySelector('mobile-starlight-toc ' + ${JSON.stringify(TASK5_SELECTOR)});
      link?.click();
      await ${WAIT_TWO_FRAMES};
      const el = document.getElementById(${JSON.stringify(task5Id)});
      return {
        deferActive: document.documentElement.classList.contains('kd-defer-layout'),
        contentVisibility,
        top: Math.round(el.getBoundingClientRect().top),
        vh: window.innerHeight,
      };
    })()`,
    'inspect layout and Task 5 jump after phone rotation',
  );
  assert.equal(afterRotate.deferActive, false, 'turning phone left kd-defer-layout active');
  assert.equal(
    afterRotate.contentVisibility,
    'visible',
    `turning phone left content-visibility=${afterRotate.contentVisibility} instead of visible`,
  );
  assert.ok(
    afterRotate.top >= 0 && afterRotate.top < afterRotate.vh,
    `landscape TOC jump to Task 5 missed viewport (top=${afterRotate.top}px, vh=${afterRotate.vh}px)`,
  );
}

async function checkTocRefreshOnResize(cdp, sessionId, baseUrl, task5Id) {
  await setViewport(cdp, sessionId, { width: 390, height: 844, mobile: true });
  await navigateAndWaitLoad(cdp, sessionId, 'about:blank', 'reset before resize TOC test');
  await navigateAndWaitLoad(cdp, sessionId, `${baseUrl}${WORKER_NODES_ROUTE}`, 'load for resize TOC test');

  const expectedActiveScript = (tocTag) => `(() => {
    const toc = document.querySelector(${JSON.stringify(tocTag)});
    const links = [...toc.querySelectorAll('a')];
    const headerH = document.querySelector('header')?.getBoundingClientRect().height || 0;
    const summaryH = toc.querySelector('summary')?.getBoundingClientRect().height || 0;
    const offset = headerH + summaryH + 48;
    let active = links[0];
    for (const link of links) {
      const id = decodeURIComponent(link.hash.slice(1));
      const el = document.getElementById(id);
      if (!el) continue;
      if (el.getBoundingClientRect().top <= offset) active = link;
      else break;
    }
    return {
      expectedHref: active?.getAttribute('href') ?? null,
      expectedText: active?.textContent?.trim() ?? null,
      actualHref: toc.querySelector('a[aria-current="true"]')?.getAttribute('href') ?? null,
      displayCurrent: toc.querySelector('.display-current')?.textContent?.trim() ?? null,
    };
  })()`;

  // Scroll to Task 5 at 390 px without hash navigation so desktop TOC stays stale unless resize refreshes it.
  const beforeResize = await evalInPage(
    cdp,
    sessionId,
    `(async () => {
      document.getElementById(${JSON.stringify(task5Id)}).scrollIntoView({ behavior: 'instant' });
      await ${WAIT_TWO_FRAMES};
      return {
        mobileHref: document.querySelector('mobile-starlight-toc a[aria-current="true"]')?.getAttribute('href') ?? null,
        desktopHref: document.querySelector('starlight-toc a[aria-current="true"]')?.getAttribute('href') ?? null,
      };
    })()`,
    'scroll to Task 5 at 390px',
  );
  assert.equal(beforeResize.mobileHref, `#${task5Id}`, `390px mobile TOC did not mark Task 5 (${beforeResize.mobileHref})`);

  // Widen to 1440 px WITHOUT scrolling; desktop TOC must immediately match the visible section (not stale #_top).
  await setViewport(cdp, sessionId, { width: 1440, height: 900, mobile: false });
  const afterWiden = await evalInPage(
    cdp,
    sessionId,
    `(async () => {
      await ${WAIT_TWO_FRAMES};
      return ${expectedActiveScript('starlight-toc')};
    })()`,
    'check desktop TOC after resize to 1440px',
  );
  assert.notEqual(afterWiden.expectedHref, '#_top', 'test must remain scrolled past Overview after resize');
  assert.equal(
    afterWiden.actualHref,
    afterWiden.expectedHref,
    `desktop TOC stayed stale after resizing 390->1440px before scrolling (expected ${afterWiden.expectedHref}, got ${afterWiden.actualHref})`,
  );

  // Scroll to Task 5 at 1440 px, then narrow to 390 px WITHOUT scrolling.
  await evalInPage(
    cdp,
    sessionId,
    `(async () => {
      document.getElementById(${JSON.stringify(task5Id)}).scrollIntoView({ behavior: 'instant' });
      await ${WAIT_TWO_FRAMES};
    })()`,
    'scroll to Task 5 at 1440px',
  );
  await setViewport(cdp, sessionId, { width: 390, height: 844, mobile: true });
  const afterNarrow = await evalInPage(
    cdp,
    sessionId,
    `(async () => {
      await ${WAIT_TWO_FRAMES};
      return ${expectedActiveScript('mobile-starlight-toc')};
    })()`,
    'check mobile TOC after resize to 390px',
  );
  assert.notEqual(afterNarrow.expectedHref, '#_top', 'test must remain scrolled past Overview after narrowing');
  assert.equal(
    afterNarrow.actualHref,
    afterNarrow.expectedHref,
    `mobile TOC stayed stale after resizing 1440->390px before scrolling (expected ${afterNarrow.expectedHref}, got ${afterNarrow.actualHref})`,
  );
  assert.equal(
    afterNarrow.displayCurrent,
    afterNarrow.expectedText,
    `mobile TOC .display-current stayed stale after resize (expected ${JSON.stringify(afterNarrow.expectedText)}, got ${JSON.stringify(afterNarrow.displayCurrent)})`,
  );
}

async function checkScreenVsPrintContainment(cdp, sessionId, baseUrl) {
  await setViewport(cdp, sessionId, { width: 390, height: 844, mobile: true });
  await navigateAndWaitLoad(cdp, sessionId, 'about:blank', 'reset before print containment check');

  // Inspect at DOMContentLoaded while initial deferred containment is active.
  const domReady = cdp.once('Page.domContentEventFired', sessionId, 30_000, 'domContentLoaded for media check');
  await cdp.send('Page.navigate', { url: `${baseUrl}${WORKER_NODES_ROUTE}` }, sessionId);
  await domReady;

  try {
    await cdp.send('Emulation.setEmulatedMedia', { media: 'screen' }, sessionId);
    const screenVal = await evalInPage(
      cdp,
      sessionId,
      `(() => {
        const block = document.querySelector('.sl-markdown-content > :nth-child(n+6)');
        if (!block) throw new Error('missing offscreen markdown block');
        return {
          hasDeferClass: document.documentElement.classList.contains('kd-defer-layout'),
          contentVisibility: getComputedStyle(block).contentVisibility,
        };
      })()`,
      'computed content-visibility under screen media',
    );
    assert.equal(screenVal.contentVisibility, 'auto', `expected screen content-visibility: auto, got ${screenVal.contentVisibility}`);

    await cdp.send('Emulation.setEmulatedMedia', { media: 'print' }, sessionId);
    const printVal = await evalInPage(
      cdp,
      sessionId,
      `(() => {
        const block = document.querySelector('.sl-markdown-content > :nth-child(n+6)');
        return getComputedStyle(block).contentVisibility;
      })()`,
      'computed content-visibility under print media',
    );
    assert.equal(printVal, 'visible', `expected print content-visibility: visible, got ${printVal}`);
  } finally {
    await cdp.send('Emulation.setEmulatedMedia', { media: '' }, sessionId);
  }
}

export async function checkLessonNavigation(cdp, sessionId, baseUrl) {
  const jump390 = await checkTocJumpAndReload(cdp, sessionId, baseUrl, { width: 390, height: 844, mobile: true });
  await checkTocJumpAndReload(cdp, sessionId, baseUrl, { width: 1440, height: 900, mobile: false });
  await checkCrossPageAnchorBackAndRotate(cdp, sessionId, baseUrl, jump390.targetId);
  await checkTocRefreshOnResize(cdp, sessionId, baseUrl, jump390.targetId);
  await checkScreenVsPrintContainment(cdp, sessionId, baseUrl);
}

// Standalone CLI runner for local red/green verification against any built site dir.
if (import.meta.main) {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const distDir = path.resolve(process.argv[2] ?? path.join(repoRoot, 'dist'));
  const { serve } = await import('../scripts/one-second/check.mjs');
  const { launchChrome } = await import('../scripts/quality/design-budget.mjs');

  const server = await serve(distDir);
  const chrome = launchChrome();
  try {
    await chrome.connect();
    const { targetId } = await chrome.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await chrome.send('Target.attachToTarget', { targetId, flatten: true });
    await chrome.send('Page.enable', {}, sessionId);
    await chrome.send('Runtime.enable', {}, sessionId);

    const adapter = {
      send: (method, params, sid) => chrome.send(method, params, sid),
      once: (method, sid, timeoutMs, label) =>
        new Promise((resolve, reject) => {
          const timer = setTimeout(() => {
            chrome.listeners.delete(onMsg);
            reject(new Error(`Timed out waiting for ${label}`));
          }, timeoutMs);
          const onMsg = (msg) => {
            if (msg.method !== method || msg.sessionId !== sid) return;
            clearTimeout(timer);
            chrome.listeners.delete(onMsg);
            resolve(msg.params);
          };
          chrome.listeners.add(onMsg);
        }),
    };

    await checkLessonNavigation(adapter, sessionId, server.origin);
    console.log(`PASS: lesson navigation, reload, back, rotate, TOC resize, and screen/print containment (${distDir})`);
  } finally {
    await chrome.close();
    server.close();
  }
}
