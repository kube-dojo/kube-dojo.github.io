from __future__ import annotations

DESIGN_SYSTEM_LINK = '<link rel="stylesheet" href="/static/design-system.css">'

POLL_STALE_CSS = """
    .poll-stale { opacity: 0.72; }
    .poll-stale[data-poll-ts]::after { content: " · stale"; color: var(--amber, #f59e0b); font-size: 0.85em; font-weight: 700; }
    .poll-age-unknown { opacity: 0.72; color: var(--amber, #f59e0b); }
"""


def render_poll_stale_script() -> str:
    return """
<script>
(() => {
  const STALE_MS = 24 * 60 * 60 * 1000;
  function parsePollTsValue(raw) {
    if (typeof raw === "number") {
      return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : null;
    }
    if (typeof raw === "string") {
      const trimmed = raw.trim();
      if (!trimmed) return null;
      if (/^\\d+(?:\\.\\d+)?$/.test(trimmed)) {
        const n = Number(trimmed);
        return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
      }
      if (/^\\d{4}-\\d{2}-\\d{2}[T ]\\d{2}:\\d{2}/.test(trimmed)) {
        const ms = Date.parse(trimmed);
        return Number.isFinite(ms) && ms > 0 ? Math.floor(ms / 1000) : null;
      }
    }
    return null;
  }
  function parsePollTsSec(payload) {
    const raw = payload?.generated_at ?? payload?.snapshot?.generated_at ?? payload?.freshness?.refresh_completed_at ?? payload?.queried_at_seconds;
    return parsePollTsValue(raw);
  }
  function markAgeUnknown(el) {
    delete el.dataset.pollTs;
    el.dataset.pollAge = "unknown";
    el.classList.toggle("poll-stale", false);
    el.classList.toggle("poll-age-unknown", true);
    el.textContent = "Age unknown";
  }
  window.setPollTs = function setPollTs(el, payload) {
    if (!el) return null;
    const tsSec = parsePollTsSec(payload);
    if (tsSec === null) {
      markAgeUnknown(el);
      return null;
    }
    el.dataset.pollTs = String(tsSec);
    el.dataset.pollAge = "known";
    el.classList.toggle("poll-age-unknown", false);
    const tsMs = tsSec * 1000;
    const stale = Number.isFinite(tsMs) && tsMs > 0 && Date.now() - tsMs > STALE_MS;
    el.classList.toggle("poll-stale", stale);
    return tsSec;
  };
  function markStalePolls() {
    document.querySelectorAll("[data-poll-ts]").forEach((el) => {
      const tsSec = parsePollTsValue(el.dataset.pollTs);
      if (tsSec === null) {
        markAgeUnknown(el);
        return;
      }
      const tsMs = tsSec * 1000;
      const stale = Number.isFinite(tsMs) && tsMs > 0 && Date.now() - tsMs > STALE_MS;
      el.classList.toggle("poll-age-unknown", false);
      el.classList.toggle("poll-stale", stale);
    });
  }
  markStalePolls();
  setInterval(markStalePolls, 60000);
})();
</script>"""
