import assert from 'node:assert/strict';

// Run from timeline-render-e2e on the built site. Add two distant figures to
// a fresh document after its scripts load, so a failed import can be tested
// independently of the generated chunk names and the lesson's own content.
function fixture() {
  const figures = ['FirstDiagram', 'LastDiagram'].map((name) => {
    const pre = document.createElement('pre');
    pre.dataset.language = 'mermaid';
    pre.textContent = 'graph LR\n' + name + ' --> End';
    const figure = document.createElement('figure');
    const space = document.createElement('div');
    space.style.height = '300vh';
    figure.append(pre);
    document.body.append(space, figure);
    return figure;
  });
  window.__kdMermaid.refresh();
  window.figures = figures;
  window.settled = (host) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('diagram never settled')), 20000);
    const check = () => {
      if (!['ready', 'error'].includes(host.dataset.mermaidState)) return;
      observer.disconnect();
      clearTimeout(timer);
      resolve(host.dataset.mermaidState);
    };
    const observer = new MutationObserver(check);
    observer.observe(host, { attributes: true });
    check();
  });
}

// Defects: a lost chunk strands every diagram, find cannot reach a deferred
// label, or printing silently omits figures that have never been on screen.
export async function checkLazyDiagrams(cdp, sessionId, run) {
  const send = (method, params) => cdp.send(method, params, sessionId);
  const setup = `(${fixture.toString()})()`;
  await send('Network.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });
  await send('Network.setBlockedURLs', { urls: ['*.js'] });
  await run(setup);
  await run('figures[1].scrollIntoView()');
  assert.deepEqual(await run('Promise.all(figures.map(settled))'), ['error', 'error']);
  assert.ok(await run(`figures.every(h => h.querySelector('pre').offsetHeight > 0 &&
    h.querySelector('button')?.offsetHeight > 0)`), 'failure leaves readable code and a retry');

  await send('Network.setBlockedURLs', { urls: [] });
  await send('Network.setCacheDisabled', { cacheDisabled: false });
  const loaded = cdp.once('Page.loadEventFired', sessionId, 30000, 'retry diagram load');
  await run('figures[1].querySelector("button").click()');
  await loaded;
  await run('scrollTo({ top: 0, behavior: "instant" })');
  await run(setup);
  assert.ok(await run('window.find("LastDiagram")'), 'a waiting label is searchable');
  assert.equal(await run('settled(figures[1])'), 'ready');
  assert.ok(await run('!figures[0].querySelector("svg")'), 'finding the last label skips the first');
  await run('window.dispatchEvent(new Event("beforeprint"))');
  assert.deepEqual(await run('Promise.all(figures.map(settled))'), ['ready', 'ready']);
  assert.ok(await run('figures.every(h => h.querySelector("svg"))'), 'print includes both diagrams');
}
