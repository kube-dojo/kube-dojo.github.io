/* Read-only local operations snapshots. */
(() => {
  const find = id => document.getElementById(id);
  const el = (tag, value, className) => {
    const node = document.createElement(tag);
    if (value !== undefined) node.textContent = String(value);
    if (className) node.className = className;
    return node;
  };
  const safeText = value => typeof value === 'string' && value.trim() ? value.slice(0, 1000) : 'unknown';
  const nonnegative = value => Number.isSafeInteger(value) && value >= 0;
  const timestamp = value => nonnegative(value) && Number.isFinite(new Date(value * 1000).getTime()) ? formatDateTimeWithZone(new Date(value * 1000)) : null;
  let version = 0;

  function listRow(title, detail, time) {
    const row = el('div', undefined, 'ops-row');
    row.append(el('strong', title));
    if (detail) row.append(el('p', detail));
    if (time) row.append(el('p', time, 'ops-meta'));
    return row;
  }
  function renderLeases(data) {
    if (!data || data.exists !== true || !Array.isArray(data.active) || !nonnegative(data.count) || data.count !== data.active.length) throw Error('Lease data unavailable');
    const out = el('div');
    if (!data.active.length) out.append(el('p', 'No active leases in this snapshot.', 'monitor-note'));
    for (const lease of data.active) out.append(listRow(safeText(lease.module_key), `Phase: ${safeText(lease.phase)} · Holder: ${safeText(lease.leased_by)}`, timestamp(lease.lease_expires_at) ? `Expires at ${timestamp(lease.lease_expires_at)}` : 'Expiry unknown'));
    return out;
  }
  function renderPipeline(data) {
    if (!data || !data.counts || typeof data.counts !== 'object' || Array.isArray(data.counts) || !nonnegative(data.total_modules)) throw Error('Invalid pipeline snapshot');
    const entries = Object.entries(data.counts);
    if (!entries.length || entries.some(([, n]) => !nonnegative(n)) || entries.reduce((sum, [, n]) => sum + n, 0) !== data.total_modules) throw Error('Invalid pipeline counts');
    const out = el('div'); out.append(el('p', `${data.total_modules} modules in the pipeline snapshot. Queue completion is not page acceptance.`, 'monitor-note'));
    entries.forEach(([key, value]) => out.append(listRow(key.replaceAll('_', ' '), String(value))));
    return out;
  }
  async function fetchSection(id, url, render, request) {
    const body = find(`${id}-body`), stamp = find(`${id}-time`);
    stamp.textContent = 'Refreshing…';
    try {
      const response = await fetch(url, {cache: 'no-store'});
      if (!response.ok) throw Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (request !== version) return;
      body.replaceChildren(render(data));
      stamp.textContent = `Fetched ${formatTimeWithZone(new Date())}`;
    } catch (error) {
      if (request !== version) return;
      body.replaceChildren(el('p', `Unavailable: ${safeText(error.message)}`, 'monitor-error'));
      stamp.textContent = 'Unavailable';
    }
  }
  function refresh() {
    const request = ++version;
    return Promise.all([
      fetchSection('leases', '/api/pipeline/leases', renderLeases, request),
      fetchSection('pipeline', '/api/pipeline/v2/status', renderPipeline, request),
    ]);
  }
  find('monitor-refresh').addEventListener('click', refresh);
  refresh();
  setInterval(refresh, 60000);
})();
