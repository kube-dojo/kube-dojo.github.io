"""Read-only coverage and operations pages for the local monitor."""

import re
from html import escape, unescape
from html.entities import html5


def _page(title: str, top_nav: str, sections: str, *, operations: bool = False) -> str:
    scripts = ('<script src="/static/content-coverage.js"></script>'
               '<script src="/static/monitor.js"></script>') if operations else ''
    view = 'operations' if operations else 'coverage'
    return f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title} · KubeDojo Local Monitor</title><link rel="stylesheet" href="/static/design-system.css">
<link rel="stylesheet" href="/static/monitor.css"></head>
<body data-monitor-view="{view}">{top_nav}<main class="monitor-shell">{sections}</main>{scripts}</body></html>'''


def render_operations_page(top_nav: str) -> str:
    sections = '''
        <div class="monitor-heading"><div><h1>Operations</h1><p>Independent snapshots of module leases and the content pipeline.</p></div>
          <button id="monitor-refresh" type="button">Refresh</button></div>
        <div class="monitor-ops">
          <section id="leases"><div class="section-title"><h2>Active leases</h2><span id="leases-time">Not fetched</span></div><div id="leases-body" role="status">Loading…</div></section>
          <section id="pipeline"><div class="section-title"><h2>Pipeline snapshot</h2><span id="pipeline-time">Not fetched</span></div><div id="pipeline-body" role="status">Loading…</div></section>
        </div>
        <details class="monitor-diagnostics"><summary>Raw snapshots</summary><p>Read-only JSON behind these sections:</p>
          <a href="/api/pipeline/leases">Leases</a> · <a href="/api/pipeline/v2/status">Pipeline</a></details>'''
    return _page('Operations', top_nav, sections, operations=True)


def _metric(label: str, count: int | None) -> str:
    value = f'{count:,}' if count is not None else '<span aria-label="Unavailable">—</span>'
    return f'<span class="coverage-metric"><strong>{value}</strong><span>{label}</span></span>'


def _lesson_title(title: object) -> str:
    """Decode complete references once, then escape the result as HTML text."""
    def decode(match: re.Match[str]) -> str:
        # unescape alone also consumes prefixes of plain text such as "&notebook".
        if match[1].startswith("#"):
            return unescape(match[0])
        return html5.get(match[1], match[0])

    # A Unicode code point needs at most seven decimal or six hex digits.
    reference = r"&((?:[a-zA-Z][a-zA-Z0-9]*|#[0-9]{1,7}|#[xX][0-9a-fA-F]{1,6});)"
    return escape(re.sub(reference, decode, str(title)))


def _track(name: str, lessons: list[dict], *, practice_known: bool, records_known: bool) -> str:
    metrics = _metric('Lessons', len(lessons)) + ''.join(
        _metric(label, sum(lesson[key] is True for lesson in lessons) if known else None)
        for key, label, known in (
            ('checked', 'Checked', records_known), ('lab', 'Lab runs', records_known),
            ('practice', 'Practice', practice_known), ('accepted', 'Accepted', records_known),
        )
    )
    items = []
    for lesson in lessons:
        needs = ', '.join(lesson['needs']) if records_known else 'Lesson checks are unavailable'
        items.append(f'<li><strong>{_lesson_title(lesson["title"])}</strong>'
                     f'<span>{escape(needs or "No work recorded as needed")}</span></li>')
    return (f'<details class="coverage-track"><summary><span class="coverage-track-name">{escape(name)}</span>'
            f'<span class="coverage-metrics">{metrics}</span></summary>'
            f'<ol class="coverage-lessons">{"".join(items)}</ol></details>')


def render_coverage_page(top_nav: str, progress: dict) -> str:
    tracks = progress['tracks']
    recent = progress['recent']
    if recent is None:
        recent_html = '<p>Lesson changes are unavailable because the Git history could not be read.</p>'
    elif not recent:
        recent_html = '<p>No lesson changes landed this week.</p>'
    else:
        items = []
        for name, count, title in recent:
            updated = f'Updated {_lesson_title(title)}' if title else f'Updated {count} lessons'
            more = count - 1
            if title and more:
                updated += f' and {more} more'
            items.append(f'<li><strong>{escape(name)}</strong> · {updated}</li>')
        recent_html = '<ul>' + ''.join(items) + '</ul>'
    upcoming = next(((track, lesson) for track, lessons in tracks for lesson in lessons if not lesson['accepted']), None)
    if not progress['records_known']:
        next_html = '<p>The next lesson cannot be picked because the review records are unavailable.</p>'
    elif not progress['order_known']:
        next_html = '<p>The next lesson cannot be picked because the published course order could not be read.</p>'
    elif upcoming:
        track, lesson = upcoming
        action = lesson['needs'][0]
        next_html = (f'<p><strong>{_lesson_title(lesson["title"])}</strong><br>'
                     f'{escape(track)} · {escape(action)}.</p>')
    elif any(lesson['practice'] is False for _, lessons in tracks for lesson in lessons):
        next_html = '<p>Finish adding Daily Dojo practice where it is still missing.</p>'
    else:
        next_html = '<p>No next lesson is listed.</p>'
    excluded = ''.join(f'<li><strong>{count:,}</strong> · {escape(label)}</li>'
                       for label, count in progress['excluded'].items())
    track_html = ''.join(_track(name, lessons, practice_known=progress['practice_known'],
                                records_known=progress['records_known']) for name, lessons in tracks)
    notes = ''
    if not progress['records_known']:
        notes += '<p>Check, lab and acceptance totals are unavailable because the review records could not be read.</p>'
    if not progress['practice_known']:
        notes += '<p>Practice totals are unavailable because the Daily Dojo registry could not be read.</p>'
    sections = f'''
        <div class="monitor-heading"><h1>Curriculum coverage</h1></div>
        <div class="coverage-brief">
          <section aria-labelledby="coverage-week"><h2 id="coverage-week">Last seven days</h2>{recent_html}</section>
          <section aria-labelledby="coverage-next"><h2 id="coverage-next">What comes next</h2>{next_html}</section>
        </div>
        <section class="coverage-tracks" aria-labelledby="coverage-tracks">
          <h2 id="coverage-tracks">Tracks</h2>
          <p>Open a track to see its lessons. Checks and lab runs count only when a result for the current lesson is available here.</p>
          {notes}{track_html}
        </section>
        {f'<section class="coverage-excluded"><h2>Outside the lesson totals</h2><ul>{excluded}</ul></section>' if excluded else ''}'''
    return _page('Curriculum coverage', top_nav, sections)
