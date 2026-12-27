import { launchChrome } from '../quality/design-budget.mjs';

// Runs in the page. A bounding box alone also matches transparent, covered
// and off-screen text. Check the actual lines before the menu covers them.
async function target() {
  const main = document.querySelector('main, .hero');
  const title = main?.querySelector('h1');
  const shown = el => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  function point(el, rect) {
    const x = (Math.max(0, rect.left) + Math.min(innerWidth, rect.right)) / 2;
    const y = (Math.max(0, rect.top) + Math.min(innerHeight, rect.bottom)) / 2;
    if (rect.width && rect.height && shown(el) && el.contains(document.elementFromPoint(x, y))) return { x, y };
  }
  function readable(el) {
    if (!el?.innerText.trim() || getComputedStyle(el).color === 'rgba(0, 0, 0, 0)') return false;
    const range = document.createRange();
    range.selectNodeContents(el);
    return [...range.getClientRects()].some(rect => rect.width && rect.height && point(el, rect));
  }
  await document.fonts.ready;
  const frame = () => new Promise(resolve => requestAnimationFrame(() => resolve()));
  await frame();
  for (const img of main?.querySelectorAll('img') ?? []) {
    const r = img.getBoundingClientRect();
    if (!shown(img) || r.top >= innerHeight || r.bottom < 0 || r.left >= innerWidth || r.right < 0) continue;
    await img.decode();
    if (!img.naturalWidth || !point(img, img.getBoundingClientRect())) throw Error('Main image not visible');
  }
  await frame();
  if (!readable(title) || ![...main.querySelectorAll('p, h2, li, .tagline, .lab-banner-label, .dd-stat-label')].some(readable))
    throw Error('Main text not visible');
  const link = main.querySelector('a[data-withdrawn-lesson][href]');
  const control = link ?? document.querySelector('.kd-menu-toggle[aria-expanded="false"]');
  // The notice link wraps. Its union rectangle can land between the lines.
  const tap = control && [...control.getClientRects()].map(rect => point(control, rect)).find(Boolean);
  if (!tap) throw Error('No visible tap target');
  if (link) {
    // Let Chrome follow its normal touch -> click path. Keep this document
    // alive for the remainder measurement only after the tap reaches the link.
    window.addEventListener('click', event => {
      if (event.isTrusted && !event.defaultPrevented && link.contains(event.target) &&
          link.origin === location.origin && link.pathname !== location.pathname) {
        event.preventDefault();
        window.lessonTapped = true;
      }
    }, { once: true });
  }
  return tap;
}

async function reacted() {
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  const panel = document.querySelector('#kd-mobile-nav');
  if (!window.lessonTapped && !(document.querySelector('.kd-menu-toggle[aria-expanded="true"]') &&
      panel?.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && panel.offsetHeight))
    throw Error('Tap did not open the menu or activate the lesson link');
  return performance.now();
}

async function visit(chrome, browserContextId, url, progress) {
  const { targetId } = await chrome.send('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await chrome.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params) => chrome.send(method, params, sessionId);
  const evaluate = async expression => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw Error(exceptionDetails.exception?.description.split('\n')[0] ?? 'Page probe failed');
    return result.value;
  };
  const pending = new Set();
  let bytes = 0, last = 0, failure;
  const dom = Promise.withResolvers();
  chrome.listeners.add(message => {
    if (message.sessionId !== sessionId) return;
    const { method, params: p } = message;
    if (method === 'Page.domContentEventFired') dom.resolve();
    if (method === 'Network.requestWillBeSent' && /^https?:/.test(p.request.url)) {
      if (p.type === 'Document' && p.request.url === url) progress.started = true;
      pending.add(p.requestId);
      bytes += p.redirectResponse?.encodedDataLength ?? 0;
    }
    if (!pending.has(p.requestId)) return;
    // Chrome probes /favicon.ico itself on the notice template. Count its
    // transfer, but the absence of an implicit icon is not a broken page.
    if (method === 'Network.responseReceived' && p.response.status >= 400 &&
        !(p.response.status === 404 && p.response.url === new URL('/favicon.ico', url).href))
      failure = 'HTTP ' + p.response.status + ' ' + new URL(p.response.url).pathname;
    if (method === 'Network.loadingFailed') failure = p.errorText;
    progress.failure = failure;
    if (method === 'Network.loadingFinished') {
      pending.delete(p.requestId);
      bytes += p.encodedDataLength;
      progress.bytes = bytes;
      last = Math.max(last, p.timestamp);
    }
  });
  await send('Page.enable');
  await send('Performance.enable');
  await send('Network.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });
  await send('Network.emulateNetworkConditions', {
    offline: false, latency: 60, downloadThroughput: 9e6 / 8, uploadThroughput: 9e6 / 8,
  });
  await send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, mobile: true, deviceScaleFactor: 1 });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  const nav = await send('Page.navigate', { url });
  if (nav.errorText) throw Error(nav.errorText);
  await dom.promise;
  if (await evaluate('location.href') !== url) throw Error('Unexpected redirect');
  const tap = await evaluate('(' + target + ')()');
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [tap] });
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const ready = await evaluate('(' + reacted + ')()');
  progress.ready = ready;
  const start = (await send('Performance.getMetrics')).metrics.find(m => m.name === 'NavigationStart').value;
  // Observe the entire remaining budget, including fetches started after load.
  const load = await evaluate(`new Promise(resolve => setTimeout(() =>
    resolve(performance.getEntriesByType('navigation')[0].loadEventEnd), ${ready} + 2000 - performance.now()))`);
  if (failure || !bytes) throw Error(failure ?? 'Missing transfer evidence');
  const rest = !load || pending.size ? Infinity : Math.max(0, load - ready, (last - start) * 1000 - ready);
  return { ready, rest, bytes };
}

// One bounded browser per page keeps CDP state small even on a full night.
export async function measure(url) {
  const chrome = launchChrome();
  const trials = [];
  try {
    // Match daily-e2e's cold DevTools startup allowance. Navigation and
    // the page's performance clock start only after the browser is running.
    await bounded(chrome.connect(), 'Chrome startup', 60_000);
    for (let n = 0; n < 5; n++) {
      const { browserContextId } = await bounded(chrome.send('Target.createBrowserContext'), 'Create context');
      const progress = { started: false, ready: Infinity, bytes: 0 };
      try {
        trials.push(await bounded(visit(chrome, browserContextId, url, progress), 'Page visit'));
      } catch (error) {
        // A navigation that is still outstanding at the deadline is a slow
        // trial. Keep all five observations, including a single slow outlier.
        if (!(error instanceof Deadline) || !progress.started || progress.failure) throw error;
        trials.push({ ready: progress.ready, rest: Infinity, bytes: progress.bytes });
      } finally {
        chrome.listeners.clear();
        await bounded(chrome.send('Target.disposeBrowserContext', { browserContextId }), 'Dispose context');
      }
    }
    return trials;
  } finally {
    await chrome.close();
  }
}

class Deadline extends Error {}

async function bounded(work, stage, timeout = 8000) {
  let timer;
  try {
    return await Promise.race([work, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Deadline(stage + ' timeout')), timeout);
    })]);
  } finally {
    clearTimeout(timer);
  }
}
