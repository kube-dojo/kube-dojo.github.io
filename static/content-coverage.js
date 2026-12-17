/* All acceptance decisions and counts come from the canonical report. */
const COVERAGE_STATES = [
  {key: 'accepted', label: 'Accepted', sign: '✓', color: '#22c55e'},
  {key: 'current_unaccepted', label: 'Reviewed, not accepted', sign: '◐', color: '#38bdf8'},
  {key: 'needs_revision', label: 'Needs revision', sign: '✎', color: '#f59e0b'},
  {key: 'stale', label: 'Stale', sign: '⟳', color: '#f97316'},
  {key: 'invalid', label: 'Invalid', sign: '✕', color: '#ef4444'},
  {key: 'unreviewed', label: 'No review recorded', sign: '○', color: '#64748b'},
];
const WORK_STATES = {
  accepted: COVERAGE_STATES[0],
  preparing: {key: 'preparing', label: 'Preparing', sign: '⋯', color: '#2dd4bf'},
  prepared: {key: 'prepared', label: 'Prepared', sign: '◈', color: '#60a5fa'},
  awaiting_review: {key: 'awaiting_review', label: 'Waiting for review', sign: '◔', color: '#facc15'},
  reviewing: {key: 'reviewing', label: 'In review', sign: '◎', color: '#818cf8'},
  review_failed: {key: 'review_failed', label: 'Review failed', sign: '!', color: '#f472b6'},
  blocked: {key: 'blocked', label: 'Blocked', sign: '⊘', color: '#dc2626'},
  parked: {key: 'parked', label: 'Parked', sign: '⏸', color: '#c084fc'},
  unknown: {key: 'unknown', label: 'Not recorded', sign: '?', color: '#9ca3af'},
};
const REPORT_STATUSES = {
  ok: {key: 'ok', label: 'All English pages accepted', sign: '✓', color: '#22c55e'},
  needs_attention: {key: 'needs_attention', label: 'Needs attention', sign: '▲', color: '#fbbf24'},
  unavailable: {key: 'unavailable', label: 'Unavailable', sign: '✕', color: '#b91c1c'},
};
const UK_STATES = [
  {key: 'current', cssKey: 'uk_current', label: 'Current', sign: '✓', color: '#10b981'},
  {key: 'stale', cssKey: 'stale', label: 'Stale', sign: '⟳', color: '#f97316'},
  {key: 'missing', cssKey: 'uk_missing', label: 'Missing', sign: '∅', color: '#fb7185'},
];
const UK_CALQUE_STATES = {
  reviewed: {key: 'reviewed', cssKey: 'uk_calque_reviewed', label: 'Reviewed', sign: '✓', color: '#34d399'},
  stale: {key: 'stale', cssKey: 'stale', label: 'Stale', sign: '⟳', color: '#f97316'},
  pending: {key: 'pending', cssKey: 'uk_calque_pending', label: 'Pending', sign: '⏳', color: '#94a3b8'},
};
function coveragePartition(v) {
  const keys = ['total', 'acceptance_recorded', 'review_recorded', 'needs_revision', 'stale', 'invalid', 'unreviewed'];
  if (!v || keys.some(key => !Number.isSafeInteger(v[key]) || v[key] < 0)) return null;
  const parts = [v.acceptance_recorded, v.review_recorded - v.acceptance_recorded - v.needs_revision,
    v.needs_revision, v.stale, v.invalid, v.unreviewed - v.stale - v.invalid];
  return parts.every(n => n >= 0) && parts.reduce((a, b) => a + b, 0) === v.total ? parts : null;
}
function coveragePercent(v) {
  return v.total ? Math.min(v.acceptance_recorded < v.total ? 99.9 : 100, 100 * v.acceptance_recorded / v.total).toFixed(1) : '0.0';
}
function coverageStateIndex(page) {
  return page.receipt_status === 'stale' ? 3 : page.receipt_status === 'invalid' ? 4 : page.acceptance_recorded ? 0 : page.needs_revision ? 2 : page.receipt_status === 'current' ? 1 : 5;
}
function workStateMeta(key) { return WORK_STATES[key] || {key: String(key || 'unknown'), label: String(key || 'Not recorded'), sign: '?', color: '#9ca3af'}; }
function reportStatusMeta(key) { return REPORT_STATUSES[key] || {key: String(key || 'unavailable'), label: String(key || 'Unavailable'), sign: '✕', color: '#b91c1c'}; }
function buildStateBadge(doc, meta, count) {
  const badge = doc.createElement('span'), sign = doc.createElement('span'), label = doc.createElement('span');
  badge.className = `state-badge state-${meta.cssKey || meta.key}`;
  sign.className = 'state-sign'; sign.setAttribute('aria-hidden', 'true'); sign.textContent = meta.sign;
  label.textContent = count === undefined ? meta.label : `${meta.label}: ${count}`;
  badge.append(sign, label); return badge;
}
const formatTimeWithZone = d => d.toLocaleTimeString(undefined, {timeZoneName: 'short'});
const formatDateTimeWithZone = d => d.toLocaleString(undefined, {timeZoneName: 'short'});
