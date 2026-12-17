/* Canonical all-page reporting; acceptance is evaluated only by the server. */
(() => {
  const find = id => document.getElementById(id);
  const text = (tag, value, className) => {
    const element = document.createElement(tag);
    element.textContent = value;
    if (className) element.className = className;
    return element;
  };
  const PAGE_SIZE = 100;
  let report = null;
  let requestVersion = 0;
  let summaryParts = null;
  let selectedTrack = null, ukOpen = false;
  let visibleLimit = PAGE_SIZE;
  let trackButtons = [];
  const order = ['prerequisites', 'linux', 'k8s', 'cloud', 'platform', 'on-premises', 'ai', 'ai-ml-engineering', 'ai-history', 'shared'];
  const names = {'prerequisites': 'Prerequisites', 'linux': 'Linux', 'k8s': 'Kubernetes', 'cloud': 'Cloud', 'platform': 'Platform', 'on-premises': 'On-Premises', 'ai': 'AI', 'ai-ml-engineering': 'AI/ML Engineering', 'ai-history': 'AI History', 'shared': 'Shared'};
  const params = new URLSearchParams(window.location.search);
  find('cc-search').value = params.get('search') || '';
  find('cc-locale').value = ['en', 'uk'].includes(params.get('locale')) ? params.get('locale') : '';
  if (order.includes(params.get('track'))) selectedTrack = {locale: find('cc-locale').value || 'en', name: params.get('track')};
  function processTime(info) {
    if (!info || !['running', 'completed'].includes(info.status) || !Number.isSafeInteger(info.elapsed_seconds) || info.elapsed_seconds < 0) return 'Not measured';
    const seconds = info.elapsed_seconds, hours = Math.floor(seconds / 3600), minutes = Math.floor(seconds % 3600 / 60);
    return `${info.status} · ${hours ? `${hours}h ` : ''}${minutes ? `${minutes}m ` : ''}${seconds % 60}s · ${info.scope}`;
  }
  function meter(values, title) {
    const bar = document.createElement('div'), parts = coveragePartition(values);
    bar.className = 'cc-meter';
    bar.setAttribute('aria-label', `${title}: ${COVERAGE_STATES.map((s, i) => `${s.label} ${parts[i]}`).join(', ')}`);
    bar.setAttribute('role', 'img');
    parts.forEach((count, i) => {
      const meta = COVERAGE_STATES[i], segment = document.createElement('span');
      segment.className = `cc-segment state-${meta.key}${count ? ' cc-nonzero' : ''}`;
      segment.style.width = `${values.total ? count / values.total * 100 : 0}%`;
      segment.title = `${meta.sign} ${meta.label}: ${count}`;
      bar.append(segment);
    });
    return bar;
  }
  function pageTrack(page) {
    const path = page.locale === 'uk' ? page.path.replace(/^uk\//, '') : page.path;
    return path.includes('/') ? path.split('/')[0] : 'shared';
  }
  function renderVisuals(data, rebuild) {
    const container = find('cc-tracks');
    if (rebuild) {
      if (container.children[1]) ukOpen = container.children[1].open;
      container.replaceChildren(); trackButtons = [];
    }
    for (const locale of ['en', 'uk']) {
      const totals = data.locales[locale], tracks = data.tracks[locale];
      if (!coveragePartition(totals) || !tracks || typeof tracks !== 'object' || Array.isArray(tracks))
        throw new Error('Invalid coverage counters');
      const values = Object.values(tracks), fields = ['total', 'acceptance_recorded', 'review_recorded', 'needs_revision', 'stale', 'invalid', 'unreviewed'];
      if (values.some(value => !coveragePartition(value)) ||
          fields.some(key => values.reduce((sum, track) => sum + track[key], 0) !== totals[key]))
        throw new Error('Invalid coverage counters');
      if (!rebuild) continue;
      const section = document.createElement(locale === 'uk' ? 'details' : 'section');
      if (locale === 'uk') { section.open = ukOpen; section.addEventListener('toggle', () => { if (container.children[1] === section) ukOpen = section.open; }); }
      section.append(text(locale === 'uk' ? 'summary' : 'h3', `${locale.toUpperCase()}${locale === 'uk' ? ' (parked)' : ''}: ${totals.acceptance_recorded}/${totals.total} accepted`));
      section.append(meter(totals, `${locale.toUpperCase()} all pages`));
      const legend = document.createElement('div'); legend.className = 'cc-legend';
      coveragePartition(totals).forEach((count, i) => {
        const meta = COVERAGE_STATES[i], item = document.createElement('span');
        item.className = `cc-key state-${meta.key}`;
        item.append(text('span', '', `state-swatch state-${meta.key}`), text('span', meta.sign, 'state-sign'), text('span', `${meta.label}: ${count}`));
        legend.append(item);
      });
      section.append(legend);
      const grid = document.createElement('div'); grid.className = 'cc-track-grid';
      const sorted = Object.entries(tracks).sort(([a], [b]) => (order.indexOf(a) < 0 ? order.length : order.indexOf(a)) - (order.indexOf(b) < 0 ? order.length : order.indexOf(b)) || a.localeCompare(b));
      for (const [name, trackValues] of sorted) {
        const card = document.createElement('button'); card.type = 'button'; card.className = 'cc-track';
        const stateStrip = document.createElement('div'); stateStrip.className = 'cc-track-states';
        coveragePartition(trackValues).forEach((count, i) => {
          if (count > 0) stateStrip.append(buildStateBadge(document, COVERAGE_STATES[i], count));
        });
        card.append(text('strong', names[name] || name), text('span', `${trackValues.acceptance_recorded}/${trackValues.total} accepted`), meter(trackValues, `${locale.toUpperCase()} ${name}`), stateStrip);
        trackButtons.push({card, locale, name});
        card.addEventListener('click', () => { selectedTrack = {locale, name}; visibleLimit = PAGE_SIZE; find('cc-locale').value = locale; updateSelection(); render(); });
        grid.append(card);
      }
      section.append(grid);
      container.append(section);
    }
    updateSelection();
  }
  function updateSelection() {
    for (const item of trackButtons) item.card.setAttribute('aria-pressed', String(!!selectedTrack && item.locale === selectedTrack.locale && item.name === selectedTrack.name));
  }
  function renderSummary(refreshing) {
    const el = find('cc-summary');
    if (!summaryParts) { el.textContent = 'Loading canonical coverage…'; return; }
    el.replaceChildren(buildStateBadge(document, summaryParts.status), text('span', ` · Health: ${summaryParts.health} · Fetched ${summaryParts.fetched}${refreshing ? ' · refreshing…' : ''}`));
  }
  function render() {
    if (!report) return;
    const rows = find('cc-rows');
    const opened = new Set(Array.from(rows.children).filter(row => row.open).map(row => row.dataset.path));
    const scroll = rows.scrollTop;
    rows.replaceChildren();
    const query = find('cc-search').value.toLowerCase().trim();
    const locale = find('cc-locale').value;
    const status = find('cc-status').value;
    const work = find('cc-work').value;
    const pages = (report?.pages || []).filter(page =>
      (!locale || page.locale === locale) && (!selectedTrack || (page.locale === selectedTrack.locale && pageTrack(page) === selectedTrack.name)) &&
      (!query || page.path.toLowerCase().includes(query) || (typeof page.title === 'string' && page.title.toLowerCase().includes(query))) &&
      (!status || COVERAGE_STATES[coverageStateIndex(page)].key === status) && (!work || page.work.state === work));
    const shown = pages.slice(0, visibleLimit);
    find('cc-count').textContent = pages.length > shown.length ? `Showing ${shown.length} of ${pages.length} pages` : `${pages.length} pages shown`;
    if (selectedTrack) {
      const clear = text('button', `Track: ${selectedTrack.locale.toUpperCase()} ${names[selectedTrack.name] || selectedTrack.name} · Clear`, 'cc-clear');
      clear.type = 'button'; clear.addEventListener('click', () => { selectedTrack = null; visibleLimit = PAGE_SIZE; updateSelection(); render(); });
      find('cc-count').append(clear);
    }
    const badgePair = (label, badge) => { const item = text('span', '', 'cc-key'); item.append(text('span', label), badge); return item; };
    for (const page of shown) {
      const detail = document.createElement('details');
      detail.dataset.path = page.path;
      detail.open = opened.has(page.path);
      const covMeta = COVERAGE_STATES[coverageStateIndex(page)];
      const workMeta = workStateMeta(page.work.state);
      detail.className = `cc-page state-${covMeta.key}`;
      const summaryEl = document.createElement('summary');
      const titleText = typeof page.title === 'string' && page.title.trim() ? page.title.trim() : '';
      if (titleText) {
        summaryEl.append(text('span', titleText, 'cc-page-title'), text('small', page.path, 'cc-page-path'));
      } else {
        summaryEl.append(text('span', page.path, 'cc-page-title'));
      }
      const metaRow = document.createElement('span'); metaRow.className = 'cc-page-meta';
      metaRow.append(badgePair('Page:', buildStateBadge(document, covMeta)), badgePair('Work:', buildStateBadge(document, workMeta)), text('span', `${page.locale.toUpperCase()} · process time: ${processTime(page.process_time)}`));
      summaryEl.append(metaRow);
      detail.append(summaryEl);
      const detailKey = page.path.replace(/\.(md|mdx)$/i, '');
      if (detailKey && detailKey.split('/').every(seg => /^[a-z0-9][a-z0-9._-]*$/.test(seg))) {
        const detailLink = text('a', 'Open page detail & gates');
        detailLink.href = `/quality/${detailKey.split('/').map(encodeURIComponent).join('/')}`;
        const linkRow = document.createElement('p');
        linkRow.append(detailLink);
        detail.append(linkRow);
      }
      detail.append(text('p', `${page.path} · ${page.type} · ${covMeta.label} · ${page.disposition || 'unreviewed'} · ${page.acceptance_recorded ? 'acceptance recorded' : 'acceptance not recorded'}`));
      detail.append(text('p', `Acceptance blockers: ${page.reasons.join('; ') || 'none recorded; see supplied assertion caveat'}`));
      detail.append(text('p', `Recorded work: ${workMeta.label} · ${page.work.summary || 'No current work record'} · Next: ${page.work.next_action || 'unknown'} · Updated: ${page.work.updated_at || 'unknown'} · Review calls: ${page.work.review.spent ?? 'unknown'}/${page.work.review.ceiling ?? 'unknown'} (recorded total, not launch permission)`));
      detail.append(text('p', `Process time: ${processTime(page.process_time)}. Elapsed time includes waits and queue; active effort is not measured.`));
      detail.append(text('p', `Work evidence: ${page.work.evidence_refs.join('; ') || 'none recorded'}`));
      const layers = text('pre', Object.entries(page.layers).map(([key, value]) => `${key}: ${value}`).join('\n'));
      layers.style.whiteSpace = 'pre-wrap';
      detail.append(layers);
      for (const [kind, refs] of Object.entries(page.references)) {
        detail.append(text('strong', `${kind} (${page.receipt_status} receipt; recorded references, not proof; up to 30, each limited to 1000 characters):`));
        const list = document.createElement('ul');
        for (const ref of refs) list.append(text('li', ref)); // Plain text: never executable links.
        if (!refs.length) list.append(text('li', 'None recorded'));
        detail.append(list);
      }
      rows.append(detail);
    }
    if (pages.length > shown.length) {
      const remaining = pages.length - shown.length;
      const more = text('button', `Show more (${Math.min(PAGE_SIZE, remaining)} more, ${remaining} left)`, 'cc-show-more');
      more.type = 'button';
      more.addEventListener('click', () => { visibleLimit += PAGE_SIZE; render(); });
      rows.append(more);
    }
    if (!pages.length) rows.append(text('p', 'No pages match filters.'));
    rows.scrollTop = scroll;
  }
  async function refreshCoverage() {
    const version = ++requestVersion;
    renderSummary(true);
    try {
      const response = await fetch('/api/content/coverage', {cache: 'no-store'});
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (version !== requestVersion) return;
      if (data.status === 'unavailable') throw new Error('Coverage unavailable');
      if (!data.locales || Array.isArray(data.locales) || !Array.isArray(data.pages) ||
          !Array.isArray(data.parked_locales) || !['ok', 'needs_attention'].includes(data.status) ||
          !data.parked_locales.includes('uk') || data.parked_locales.includes('en') ||
          !['known', 'unknown'].includes(data.coverage_health) || !Object.keys(data.locales).length ||
          Object.values(data.locales).some(value => !value || ['acceptance_recorded', 'total', 'review_recorded', 'needs_revision', 'unreviewed', 'stale', 'invalid']
            .some(key => !Number.isInteger(value[key]) || value[key] < 0))) throw new Error('Invalid coverage response');
      const changed = !report || JSON.stringify(report.pages) !== JSON.stringify(data.pages);
      const visualsChanged = !report || JSON.stringify([report.locales, report.tracks]) !== JSON.stringify([data.locales, data.tracks]);
      renderVisuals(data, visualsChanged);
      report = data;
      const fetched = formatTimeWithZone(new Date());
      summaryParts = {status: reportStatusMeta(data.status), health: data.coverage_health === 'known' ? 'Known' : 'Unknown', fetched};
      renderSummary(false);
      const lastUpdated = find('last-updated');
      if (lastUpdated) {
        if (typeof window.setPollTs === 'function') window.setPollTs(lastUpdated, data);
        lastUpdated.textContent = `Updated ${fetched}`;
      }
      const workEl = find('cc-work-summary');
      workEl.className = 'cc-work-list';
      const workBadges = Object.entries(data.work_summary || {})
        .filter(([, count]) => count > 0)
        .map(([state, count]) => buildStateBadge(document, workStateMeta(state), count));
      workEl.replaceChildren(text('span', 'Recorded work:'), ...(workBadges.length ? workBadges : [text('span', 'None recorded')]));
      find('cc-note').textContent = [data.caveat, ...(data.errors || []), ...(data.receipt_errors || []), ...(data.work_errors || [])].join(' ');
      if (changed) render();
    } catch (error) {
      if (version !== requestVersion) return;
      report = null;
      summaryParts = null;
      find('cc-rows').replaceChildren();
      find('cc-tracks').replaceChildren();
      find('cc-count').textContent = '';
      find('cc-work-summary').replaceChildren();
      find('cc-summary').replaceChildren(
        buildStateBadge(document, reportStatusMeta('unavailable')),
        text('span', ` · Canonical coverage unavailable / unknown: ${error.message}`),
      );
      find('cc-note').textContent = 'No current canonical result.';
    }
  }
  for (const id of ['cc-search', 'cc-locale', 'cc-status', 'cc-work']) find(id).addEventListener('input', () => {
    if (id === 'cc-locale') { selectedTrack = null; updateSelection(); }
    visibleLimit = PAGE_SIZE;
    render();
  });
  find('refresh').addEventListener('click', refreshCoverage);
  refreshCoverage();
  setInterval(refreshCoverage, 60000);
})();
