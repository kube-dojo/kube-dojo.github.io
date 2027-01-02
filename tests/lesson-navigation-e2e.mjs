#!/usr/bin/env node
/**
 * Browser checks for TOC navigation, reload restoration, resize refresh,
 * End key navigation, and find-in-page positioning (PR #5293 / #4964).
 *
 * Wired into `tests/timeline-render-e2e.mjs` (CI `Astro build (render + schema)`),
 * and runnable standalone against any built site directory:
 *   node tests/lesson-navigation-e2e.mjs [distDir]
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WORKER_NODES_ROUTE = '/k8s/cka/part5-troubleshooting/module-5.4-worker-nodes/';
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

export async function checkEndKey(cdp, sessionId, baseUrl) {
  await setViewport(cdp, sessionId, { width: 1440, height: 900, mobile: false });
  await navigateAndWaitLoad(cdp, sessionId, 'about:blank', 'reset before End key test');
  await navigateAndWaitLoad(cdp, sessionId, `${baseUrl}${WORKER_NODES_ROUTE}`, 'load for End key test');

  // Record document height and lazy-diagram heights before End, and arm scrollend before dispatching the key.
  const before = await evalInPage(
    cdp,
    sessionId,
    `(() => {
      const mermaidSelector = '.mermaid-wrapper, .mermaid-container, .mermaid-diagram, pre.mermaid, [data-mermaid-source]';
      const diagramTotal = [...document.querySelectorAll(mermaidSelector)]
        .reduce((sum, el) => sum + el.getBoundingClientRect().height, 0);
      window.__kdEndScroll = new Promise((resolve) => {
        const done = () => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)));
        window.addEventListener('scrollend', done, { once: true });
        setTimeout(done, 4000);
      });
      return {
        scrollHeight: document.documentElement.scrollHeight,
        viewportHeight: window.innerHeight,
        diagramTotal: Math.round(diagramTotal),
      };
    })()`,
    'measure before End key and arm scrollend listener',
  );

  await cdp.send(
    'Input.dispatchKeyEvent',
    {
      type: 'rawKeyDown',
      key: 'End',
      code: 'End',
      windowsVirtualKeyCode: 35,
      nativeVirtualKeyCode: 35,
    },
    sessionId,
  );
  await cdp.send(
    'Input.dispatchKeyEvent',
    {
      type: 'keyUp',
      key: 'End',
      code: 'End',
      windowsVirtualKeyCode: 35,
      nativeVirtualKeyCode: 35,
    },
    sessionId,
  );

  const afterEnd = await evalInPage(
    cdp,
    sessionId,
    `(async () => {
      await window.__kdEndScroll;
      const mermaidSelector = '.mermaid-wrapper, .mermaid-container, .mermaid-diagram, pre.mermaid, [data-mermaid-source]';
      const diagramTotal = [...document.querySelectorAll(mermaidSelector)]
        .reduce((sum, el) => sum + el.getBoundingClientRect().height, 0);
      const scrollHeight = document.documentElement.scrollHeight;
      const viewportHeight = window.innerHeight;
      const scrollY = Math.round(window.scrollY);
      const remaining = Math.round(scrollHeight - viewportHeight - window.scrollY);
      const nextModule = document.getElementById('next-module');
      const nextTop = nextModule ? Math.round(nextModule.getBoundingClientRect().top) : null;
      return { scrollHeight, viewportHeight, scrollY, remaining, nextTop, diagramTotal: Math.round(diagramTotal) };
    })()`,
    'inspect viewport after pressing End',
  );

  const diagramGrowth = Math.max(0, afterEnd.diagramTotal - before.diagramTotal);
  const unexplainedShortfall = afterEnd.remaining - diagramGrowth;

  assert.ok(
    afterEnd.scrollHeight > afterEnd.viewportHeight * 3,
    `End key check expects a long lesson (scrollHeight=${afterEnd.scrollHeight}px, vh=${afterEnd.viewportHeight}px)`,
  );
  assert.ok(
    unexplainedShortfall <= 300,
    `End key stopped ${afterEnd.remaining}px short of the bottom (diagramGrowth=${diagramGrowth}px, unexplained=${unexplainedShortfall}px, scrollY=${afterEnd.scrollY}px, scrollHeight=${afterEnd.scrollHeight}px)`,
  );
  assert.ok(
    afterEnd.nextTop !== null && afterEnd.nextTop >= -200 && afterEnd.nextTop < afterEnd.viewportHeight + diagramGrowth + 300,
    `End key left #next-module too far below viewport (nextTop=${afterEnd.nextTop}px, vh=${afterEnd.viewportHeight}px, diagramGrowth=${diagramGrowth}px)`,
  );
}

export async function checkFindInPage(cdp, sessionId, baseUrl) {
  await setViewport(cdp, sessionId, { width: 390, height: 844, mobile: true });
  await navigateAndWaitLoad(cdp, sessionId, 'about:blank', 'reset before find-in-page test');
  await navigateAndWaitLoad(cdp, sessionId, `${baseUrl}${WORKER_NODES_ROUTE}`, 'load for find-in-page test');

  const result = await evalInPage(
    cdp,
    sessionId,
    `(async () => {
      const paragraphs = [...document.querySelectorAll('.sl-markdown-content p')]
        .map((p) => p.textContent?.trim() ?? '')
        .filter((text) => text.length >= 40);
      const lastParagraph = paragraphs.at(-1);
      if (!lastParagraph) throw new Error('missing late lesson paragraph');
      const words = lastParagraph.split(/\\s+/);
      const phrase = words.slice(-6).join(' ');
      window.getSelection()?.removeAllRanges();
      const found = window.find(phrase);
      await ${WAIT_TWO_FRAMES};
      await new Promise((resolve) => requestIdleCallback(() => resolve(true), { timeout: 1000 }));
      await ${WAIT_TWO_FRAMES};
      const sel = window.getSelection();
      const rect = sel && sel.rangeCount > 0 ? sel.getRangeAt(0).getBoundingClientRect() : null;
      return {
        phrase,
        found,
        scrollY: Math.round(window.scrollY),
        viewportHeight: window.innerHeight,
        top: rect ? Math.round(rect.top) : null,
        bottom: rect ? Math.round(rect.bottom) : null,
        height: rect ? Math.round(rect.height) : 0,
      };
    })()`,
    'find late paragraph phrase in page',
  );

  assert.equal(result.found, true, `window.find() did not match late phrase ${JSON.stringify(result.phrase)}`);
  assert.ok(result.height > 0, `window.find() selection had empty rect for ${JSON.stringify(result.phrase)}`);
  assert.ok(
    result.top !== null && result.top >= 0 && result.bottom !== null && result.bottom <= result.viewportHeight,
    `find-in-page left match offscreen (phrase=${JSON.stringify(result.phrase)}, top=${result.top}px, bottom=${result.bottom}px, vh=${result.viewportHeight}px, scrollY=${result.scrollY}px)`,
  );
}

export async function checkLessonNavigation(cdp, sessionId, baseUrl) {
  const jump390 = await checkTocJumpAndReload(cdp, sessionId, baseUrl, { width: 390, height: 844, mobile: true });
  await checkTocJumpAndReload(cdp, sessionId, baseUrl, { width: 1440, height: 900, mobile: false });
  await checkTocRefreshOnResize(cdp, sessionId, baseUrl, jump390.targetId);
  await checkEndKey(cdp, sessionId, baseUrl);
  await checkFindInPage(cdp, sessionId, baseUrl);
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
    console.log(`PASS: lesson navigation, reload, TOC resize, End key, and find-in-page (${distDir})`);
  } finally {
    await chrome.close();
    server.close();
  }
}
