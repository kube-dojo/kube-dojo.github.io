/**
 * Check built lesson pages for route-based page notices (`src/data/page-notices.ts`, #4964).
 *
 * Defect class: a Starlight override break or route-matching bug drops an active warning from
 * the built English page, places it away from the title, strips its accessible label, or leaks
 * it onto the Ukrainian counterpart or an unrelated lesson.
 *
 * Expects a notice on a checked route if and only if `PAGE_NOTICES` contains that route, so
 * #5207 only removes the entry from `src/data/page-notices.ts`.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Window } from 'happy-dom';
import { PAGE_NOTICES } from '../src/data/page-notices.ts';

const CHECKED_ROUTES = [
  '/prerequisites/git-deep-dive/module-2-advanced-merging/',
  '/uk/prerequisites/git-deep-dive/module-2-advanced-merging/',
  '/prerequisites/git-deep-dive/module-1-git-internals/',
];

const normalizeRoute = (pathname) => {
  const trimmed = pathname.trim().replace(/^\/+|\/+$/g, '');
  return trimmed ? `/${trimmed}/` : '/';
};

function visibleText(el) {
  const clone = el.cloneNode(true);
  for (const hidden of clone.querySelectorAll('[aria-hidden="true"]')) hidden.remove();
  return (clone.textContent ?? '').replace(/\s+/g, ' ').trim();
}

function noticeLabel(doc, notice, route) {
  const labelledBy = notice.getAttribute('aria-labelledby');
  if (labelledBy !== null) {
    const ids = labelledBy.trim().split(/\s+/).filter(Boolean);
    assert(ids.length > 0, `${route}: [data-page-notice] has empty aria-labelledby`);
    return ids.map((id) => {
      const target = doc.getElementById(id);
      assert(target, `${route}: [data-page-notice] aria-labelledby target #${id} does not exist`);
      return visibleText(target);
    }).join(' ').trim();
  }
  return (notice.getAttribute('aria-label') ?? '').trim();
}

export function assertBuiltPageNotice(html, route, expectNotice) {
  const win = new Window({
    settings: {
      disableJavaScriptEvaluation: true,
      disableCSSFileLoading: true,
      disableJavaScriptFileLoading: true,
      disableIframePageLoading: true,
    },
  });
  try {
    const doc = new win.DOMParser().parseFromString(html, 'text/html');
    const h1 = doc.querySelector('main h1') ?? doc.querySelector('h1');
    assert(h1, `${route}: missing h1`);

    const notices = [...doc.querySelectorAll('[data-page-notice]')];
    if (!expectNotice) {
      assert.equal(notices.length, 0, `${route}: expected no [data-page-notice], found ${notices.length}`);
      return;
    }

    assert.equal(notices.length, 1, `${route}: expected 1 [data-page-notice], found ${notices.length}`);
    assert(h1.nextElementSibling === notices[0], `${route}: [data-page-notice] must come directly after h1`);
    assert(noticeLabel(doc, notices[0], route).length > 0, `${route}: [data-page-notice] has no non-empty label`);
  } finally {
    win.close();
  }
}

export function checkBuiltPageNotices(distDir) {
  const activeRoutes = new Set(PAGE_NOTICES.map((entry) => normalizeRoute(entry.pathname)));
  for (const route of CHECKED_ROUTES) {
    const html = readFileSync(join(distDir, route.replace(/^\/|\/$/g, ''), 'index.html'), 'utf8');
    assertBuiltPageNotice(html, route, activeRoutes.has(route));
  }
  console.log(`page notices: ${CHECKED_ROUTES.length} built lessons checked (${activeRoutes.size} active)`);
}
