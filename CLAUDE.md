# CLAUDE.md

KubeDojo is a free, open-source cloud native curriculum: an Astro/Starlight site
at https://kube-dojo.github.io/, built from `src/content/docs/` (Ukrainian pages
in `src/content/docs/uk/`). Killercoda labs live in `kube-dojo/kubedojo-labs`.

## Where the rules are

- **Fleet rules, skills, hooks, dispatch, review and landing** come from the
  installed lu-machinery release. Setup and the two environment variables it
  needs: [`agents_extensions/README.md`](agents_extensions/README.md).
- **Models and routes** come from the release's model catalog and reviewer
  resolver, never from this file or `AGENTS.md`.
- **Workspace rules and the pre-submit checklist:** [`AGENTS.md`](AGENTS.md).
- **Content rules** deploy to `.claude/rules/`. Edit their sources in
  `agents_extensions/`, then run `npm run agents:deploy`; never edit `.claude/`.
- **Drivers** load `drive-epic` with the `kubedojo-drive-epic` overlay.

| Task | Read first |
| --- | --- |
| Write a module | `curriculum-writer` skill, `scripts/prompts/module-writer.md` |
| Review a module | `module-quality-reviewer` skill, `docs/quality-rubric.md`, `docs/review-contract.md` |
| Upgrade or accept a page | `docs/content-upgrade/execution-plan.md`, `docs/content-upgrade/evidence-and-acceptance.md` |
| Kubernetes versions | `docs/pins/kubernetes.yaml`, `docs/release-maintenance/kubernetes-minor-release-playbook.md` |
| Worktree cleanup | `docs/ops/workspace-hygiene.md` |
| Open decisions | `docs/decisions/pending/` |

## Live curriculum state

The local API at `http://127.0.0.1:8768` is the source; `STATUS.md` is only a
fallback. If it is down, start it from the primary checkout with
`.venv/bin/python scripts/local_api.py`. Unreachable means unknown, not healthy.

- Before claiming work: `GET /api/pipeline/leases`
- Before fixing a module: `GET /api/module/{key}/state`
- Before reviewing it again: `GET /api/reviews?module={key}`
- Page acceptance and coverage: `GET /api/content/coverage`

## Build and test

`.venv` and `node_modules` exist only in the primary checkout. From a worktree,
call the primary's `.venv/bin/python` by absolute path.

```bash
.venv/bin/python -m pytest -q tests/test_<area>.py   # affected tests; CI runs all
.venv/bin/ruff check <changed files>
.venv/bin/python scripts/check_site_health.py        # content changes: 0 errors
npm test                                             # vitest
npm run build                                        # full site build
npm run dev                                          # local preview
```

Run a full build only for code, config, schema or Astro changes, one at a time.
For markdown-only PRs the CI job "Astro build (render + schema)" is the gate.

## Hard don'ts

The operator's standing rules are listed in
[learn-ukrainian#14207](https://github.com/learn-ukrainian/learn-ukrainian.github.io/issues/14207).

- Don't edit an accepted page without operator approval: accepted pages are
  frozen, and CI fails when a change loses an acceptance.
- Don't publish a new page for the first time without operator approval.
- Don't commit or push to `main`, or edit in the primary checkout. Work in
  `.worktrees/dispatch/claude/<task>/`.
- Don't raise Kubernetes minors in certification lessons because upstream
  released one; they follow `exam_pin`.
- Don't invent sources, incidents, quotes, metrics or lab results. A lab nobody
  ran is `unknown`, never `pass`.
- Don't use `Agent` with `isolation: "worktree"`; a hook blocks it.

Write plainly and briefly.
