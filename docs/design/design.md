# KubeDojo Site Design v2.1 — Cloud Atlas with Kube Isles Switch

- **Version:** `2.1` (reconstructed canonical record; tracks versioning alongside `#4524`)
- **Change note (v2.1, 2026-12-22):** folds in the six conditions of the designated-approval council on v2 (`22f617c5`): evidence bound to what ships (PR base/head/merge SHAs, every landed card commit, revert on a red push comparison), preview checks on the built output, full-history flag-off builds with only the status-page timestamp normalised, production deploy restricted to `main` with no flag override, per-card re-estimation and split at 20 files, and the §6 lab-count contradiction; plus its notes (cutover review, new-reader check protocol, artifact visibility and owner confirmation, label enforcement, `Header.astro` imports, contrast re-measurement, cost run ID).
- **Change note (v2, 2026-12-22):** adds the preview-only rule (build-time flag, flag-off production, owner-visible preview build, owner-GO cutover) to §2, §3, §10 and §11, with consistency edits in §1, §6–§8; no other design decision changed. Consequence: Card 1's lab-count correction reaches the live site only at the cutover.
- **Tracking issue:** `kube-dojo/kube-dojo.github.io#4773` (parent epic `#2272`; supersedes planning record `learn-ukrainian/learn-ukrainian.github.io#13904`)
- **Status:** Reconstructed from surviving 2026-12-12 design outputs and council reviews (`APPROVE` on round-3 corrected packet, which covered the v1 design only); the council approved v2 with six conditions, which v2.1 folds in; v2.1 awaits designated approval (`AC-03` on `#4773`) before Card 1 implementation starts.
- **Verified baseline commit:** `085a68a97` (`origin/main`, 2026-12-20; Astro `^7.4.14`, Starlight `^0.43.2`, `axe-core` `4.14.1`)
- **Offline prototype:** [`prototype/index.html`](prototype/index.html) (8 HTML pages + shared CSS/JS, zero external requests)

---

## 1. Provenance and Scope

The original 2026-12-12 `design.md` (`sha256: 2692a0b0...`), `issues.md`, and seven secondary prototype pages were deleted by task-artifact cleanup before being committed to Git. This document and [`prototype/`](prototype/) reconstruct the approved design from the surviving primary records:

1. Final concept summary (`Cloud Atlas` + `Kube Isles` one offline prototype with 7 study pages, in-place mode switch, 120 responsive/motion checks, 71 zero-violation axe scans, 0 ms idle script/layout/paint, < 25 KiB gzip-9 per page) and its surviving entry page (`index.html`, including the Cloud Atlas isometric SVG plate and Kube Isles SVG `<defs>` kit).
2. Earlier concept mockups (`atlas.html`, `shift.html`, `index.html`) preserving the 29 real lesson excerpts across 4 course parts and 2 Daily Dojo checks.
3. Three rounds of independent council review (Claude Opus 5.5 and Gemini 4 Neon High), culminating in a round-3 `APPROVE` verdict that froze the dark-mode tokens, 24-state matrix, positional v1 data shard schema, Starlight responsive header contract, storage/reset schema, Daily Dojo manifest and invariants, deferred SVG mounting, and serialized 7-card delivery order.
4. Direct live verification of all repository inventories, component lines, and contrast math against `origin/main` (`085a68a97`).

No published site pages (`src/content/docs/**` or `src/pages/**`) are modified by this design commit. Implementation proceeds only through the seven ordered card issues filed under `#2272` after designated approval (`#4773` AC-03), with Card 1 delivered as two PRs (1a, 1b), followed by a separate cutover step that needs the owner's present-tense GO (§11).

---

## 2. Concept and Binding Decisions

KubeDojo presents one curriculum in two switchable study modes:

- **Cloud Atlas (default, `data-mode="atlas"`):** Focused editorial cartography. Clear typography, crisp progress meters, calm resume hero, and scannable part/lesson status indicators. JavaScript-disabled browsers always render Cloud Atlas.
- **Kube Isles (optional, `data-mode="isles"`):** Switchable maritime presentation layered over the exact same routes, prose, and learner progress. Completing lessons lights the island lighthouse, completing labs builds the pier and buoys, and recording an eligible saved Daily Dojo outcome reveals the whale on the chart.

### Binding invariants

1. **Same URLs, same progress, in-place switching:** Switching between `Cloud Atlas` and `Kube Isles` preserves the learner's page, scroll/place, reading marks, lab states, and Daily Dojo outcomes. Production links **never** append `?m=` or `&m=` query parameters.
2. **Course content is the sole source of truth:** Zero changes to lesson Markdown files or the Zod content collection schema. Do not scrape reading-time estimates from lesson prose blockquotes (`40-50 min read` is omitted rather than parsed from body text).
3. **Explicit, reversible credit:** Opening a Killercoda lab in a new tab never awards completion credit; the UI clearly notes that Killercoda runs externally and restarts a fresh environment on return. Every reading mark and lab mark is reversible and updates the UI **only after** `localStorage` confirms the write.
4. **No gamification gates:** No locked islands, no points, and no new streaks introduced by Cloud Atlas or Kube Isles. Daily Dojo's existing streak counter (`src/components/daily/DailyPackView.astro`) stays untouched on `/daily/`.
5. **Visibly distinct states everywhere:** Every reading, split-module, lab, Daily Dojo, and editorial state has its own non-color-only label, icon, border/fill treatment, forced-colors styling, and screen-reader announcement. Issue `#4734` (closed) fixed the local API only; public-site sidebar (`Sidebar.astro` green-only `✓`) and part/lesson state displays are delivered by Cards 3–5.
6. **Preview only until the owner's cutover GO:** Every learner-visible change from Cards 1–7 renders only when the build-time flag `KUBEDOJO_DESIGN_PREVIEW` is on. The flag is off in the production Pages build (`.github/workflows/deploy.yml`), so landing a card leaves the live site's learner-visible output unchanged (checked per card by G6, §10). The owner reviews the new design on a preview build of the same commit with the flag on, published as a GitHub Actions workflow artifact (no new server; see §3 "Design preview flag and preview build"). The public cutover is one flag flip that needs the owner's present-tense GO at that moment; no lane, card or driver takes it, and an approval recorded earlier (this document, a card, an issue) never stands in for it.

---

## 3. Production Route, Component, and Scale Architecture

Verified repository inventory at `origin/main` (`085a68a97`):

| Metric | English (`en`) | Ukrainian (`uk`) |
|---|---:|---:|
| Top-level content directories | 9 (`ai`, `ai-history`, `ai-ml-engineering`, `cloud`, `k8s`, `linux`, `on-premises`, `platform`, `prerequisites`) | mirrors `en` where translated |
| Markdown / MDX docs | 1,093 | 562 |
| Index (`index.md` / `index.mdx`) pages | 160 | 135 |
| Lessons (modules + AI History chapters) | 904 | 408 |
| Course parts (directories containing lessons) | 138 | 80 authored |
| Lessons with Killercoda `lab.id` | 133 | 107 |
| Editorial flags (`revision_pending` / `qa_pending`) | 1 / 0 | 0 / 0 |
| Daily Dojo packs (active / withdrawn / unique units) | 46 / 38 / 230 | EN-only |
| Split modules (`src/data/split-modules.json`) | 0 active entries (schema `kubedojo.split_modules.v1` live) | whole-module basis supported |

### Zero new learner URLs — Prototype-to-Production Mount Map

| Prototype page | Production URL(s) (EN + UK) | Production layout / mount point | Fragment / notes |
|---|---|---|---|
| `home.html` | `/`, `/uk/` | `src/layouts/Homepage.astro` | Augments/replaces hero CTA block only; preserves stats, terminal, 8 track cards, learning path, "Where to start" table, Ukrainian dedication, and footer links. |
| `map.html` | Existing track & hub `index.md` pages (`/<track>/`, `/uk/<track>/`) | `src/components/PageTitle.astro` → `CourseMap.astro` | Inline mount at `#course-map` (0 collisions across `src/`). Zero new `/map/` route. |
| `part.html` | Existing part `index.md` pages (138 EN parts, 80 UK authored parts) | `src/components/PageTitle.astro` → `PartList.astro` | Replaces hardcoded `LabProgressBar` count source with build-time `getCollection('docs')` data; static build-time lesson list hydrated with client state. |
| `lesson.html` | Existing module/chapter routes | Starlight page + `Head.astro`, `PageTitle.astro`, `Sidebar.astro`, `progress-tracker.ts` | Preserves all redirects (`astro.config.mjs`) and Starlight overrides (`Head`, `Header`, `Footer`, `Sidebar`, `PageTitle`). |
| `lab.html` | Existing module routes with `lab` frontmatter | `src/components/LabBanner.astro` | Inline panel at `#kd-lab` (0 collisions across `src/`). Home "Return to lab" CTA targets `<module-url>#kd-lab` with Killercoda restart copy. Zero new `/lab/` route. |
| `finish.html` | Existing module routes | `src/components/LessonFinish.astro` | Inline summary panel at `#kd-finish` (0 collisions across `src/`). Zero new `/finish/` route. |
| `daily.html` | `/daily/`, `/daily/<pack>/` | `src/layouts/DailyDojo.astro`, `DailyPackView.astro`, `daily-player.ts` | Preserves zero analytics (`#3919`), closed-book reading gate (`#4417`), EN-only layout (no language switcher), and existing streak counter. |

### Starlight integration boundary

- Extend `scripts/progress-integration.mjs` with a `#kubedojo-progress-navigation` alias resolving Starlight's `./utils/navigation.js` without mutating cached sidebar entries, failing the build cleanly if Starlight moves private internals.
- Keep all five Starlight component overrides (`Head`, `Header`, `Footer`, `Sidebar`, `PageTitle`) thin so Starlight minor upgrades stay low-cost.

### Kube Isles scaling across all 138 parts

- Four deterministic procedural island landmarks form the art kit: `0: Cedar Key`, `1: Beacon Bay`, `2: Copper Cove`, `3: North Peak`.
- Every production part receives an art index deterministically via `sha256(partKey)[0] % 4`. Across all 138 EN parts at `085a68a97`, the verified bucket distribution is `26 / 31 / 42 / 39`.
- Visual markers are strictly bounded so large parts (e.g., 73-chapter `ai-history` or multi-level Platform Toolkits) never overflow: render at most **10 lesson lights** and **8 lab buoys**, paired with exact text counts (`X of Y lessons`, `A of B labs`).
- **Deferred SVG mounting (`src/assets/isles.svg?no-inline`):** Import with Vite's `?no-inline` query so Card 7 does not touch `astro.config.mjs`. Fetch once on first Kube Isles activation, parse strictly as `image/svg+xml` (rejecting parse errors, scripts, or foreign elements), import `<defs>` once into a document-local `aria-hidden="true"` `<svg>`, and reference symbols by local fragment (`#land1`, `#horizon`) so `[data-theme='dark']` CSS custom properties on `<stop>` elements remain live. Missing or failed SVG loads degrade gracefully to Cloud Atlas framing without hiding route text or controls.

### Design preview flag and preview build (binding for Cards 1–7)

Verified at `e276d338d` (2026-12-22): this repository's Pages site (`https://kube-dojo.github.io/`, build type `workflow`) is deployed only by `.github/workflows/deploy.yml`, which runs on push to `main` and on a manual `workflow_dispatch` that has no condition on the ref (Card 1a restricts the deploy job to `refs/heads/main`), and `actions/deploy-pages` (pinned `v5.0.1`) documents its `preview` input as alpha and "not available to the public". A repository has one Pages site, so any deployment from a card branch would replace production; per-PR Pages previews are therefore not available. Two other routes are rejected: a subpath preview inside the live site (for example `/preview/`) would change the production artifact, publish the preview to every visitor, and the root-absolute links in lesson Markdown would lead out of the preview; a project site from a second repository would need a new repository (an owner decision) and would sit under a subpath with the same link breakage. The chosen artifact route is not private either: a workflow artifact of a public repository can be downloaded by any signed-in GitHub user. The owner confirms at Card 1a that reviewing the preview on a local static server is acceptable; if not, claude-cto brings the alternative to the owner as a new design version.

- **Where the flag lives (Card 1a):** `astro.config.mjs` resolves the flag once from the build environment variable `KUBEDOJO_DESIGN_PREVIEW`: unset means the committed default, which is **off** until the cutover; `1` means on; `0` means off; any other value fails the build. No other file reads the environment variable. The resolved boolean selects everything a card adds to the built site: Starlight `components` overrides and `customCss` entries, a Vite alias for layouts, components and scripts imported outside Starlight overrides (`Homepage.astro`, the `Head.astro` pre-paint script, `Header.astro`, which `Homepage.astro` and `DailyDojo.astro` import directly and `tests/homepage-counts.test.ts` stubs by path, components mounted from content pages such as `progress.mdx`), injected routes (`scripts/progress-integration.mjs` today injects `/progress-catalog.json` unconditionally; the Card 1 shards, lab triples and Daily manifest are injected only with the flag on), and a compile-time constant for client scripts.
- **The rule for every file that reaches `dist/`:** with the flag off, its built output stays byte-identical to `main` before the card. A card never edits such a file in place in a way that changes flag-off output: it reaches the change through a flag-selected counterpart whose flag-off branch renders today's output. This covers Starlight overrides and layouts, client scripts and the storage modules they bundle (`LabProgress.ts` via `LabBanner.astro` and `LabProgressBar.astro`, `progress-tracker.ts`, `progress-actions.ts`, `daily-player.ts`), `custom.css`, content pages (`progress.mdx`), `src/pages/**` and `public/**`. Rendering a component conditionally is not enough when its import still carries styles or scripts into the build. G6's flag-off comparison is the check; the mechanism is guidance. Code that never reaches `dist/` (tests, the Budget B harness, measurement scripts) needs no flag.
- **How the preview build is produced (Card 1a):** a new workflow `.github/workflows/design-preview.yml`, written under the tracked rule `agents_extensions/claude/rules/github-actions-security.md` (SHA-pinned `uses:` reusing the repository's existing pins: `actions/checkout` and `actions/setup-node` as in `deploy.yml`, `actions/upload-artifact` `v7.0.2` as in `rebind-smoke-report.yml`; workflow `permissions: contents: read`, plus `pull-requests: read` on the `push` job only; `persist-credentials: false`; no inputs; no Pages or OIDC scope; `uvx zizmor --offline --strict-collection .github/` clean). It never deploys. Card 1a's only `deploy.yml` change is the `refs/heads/main` condition on the deploy job; its flag-pinning unit test also fails if `deploy.yml` or `build-check.yml` sets `KUBEDOJO_DESIGN_PREVIEW` anywhere (no production flag override). Curriculum, Daily Dojo, redirect, sidebar and live-fix PRs change production output on purpose, so the workflow runs **only for design-card PRs**, marked with the repository label `design-card` (created by Card 1a; every card PR from 1a to 7 carries it). It is **not** a required check, because a conditional required check blocks unrelated PRs (`build-check.yml` header); G6 instead requires each card PR to link its green run, so a card PR without the label has no G6 evidence and cannot land. The label itself is enforced only by review: the card issue, the review of record and claude-cto check it.
  - **Flag-off comparison (G6):** each flag-off build reproduces today's `deploy.yml`: a fresh full-history checkout of its own (`fetch-depth: 0`, as `deploy.yml` and `build-check.yml` use since `#4816`), `npm ci` plus the allow-listed native rebuild, no shared Astro cache, and `KUBEDOJO_DESIGN_PREVIEW` **unset** (so a changed committed default shows up as a difference). Known history- and time-dependent input: the status pages (`PublicStatusPage.astro`, rendered by `status.mdx` and `uk/status.mdx`) print a build timestamp (`<time data-kd-generated>`) and list recent `src/content/docs/` changes from `git blame` and `git log --since="2 weeks ago"`. The only normalisation allowed is that timestamp element; Card 1a's determinism proof records it, and records how the comparison handles a commit crossing the two-week window between the two builds. No normalisation may rename hashed `_astro/*` assets or drop content without comparing its bytes.
  - On `pull_request` (`types: [opened, synchronize, reopened, labeled]`, job condition: the PR carries `design-card`): compares the flag-off builds of `refs/pull/<N>/merge^1` (the base) and `refs/pull/<N>/merge` (the tested merge commit), and records the base, head and merge SHAs in the run summary; the evidence is void once the base moves, and the run is repeated on the new merge commit. It then builds the merge commit with the flag on and runs, on that built `dist/`, `check_site_health.py --dist-only dist`, `tests/public-status-e2e.mjs`, `tests/daily-e2e.mjs`, `tests/timeline-render-e2e.mjs` and the browser, accessibility and budget harnesses that exist at that head (each card wires the harness it adds into this workflow). It uploads no artifact.
  - On `push` to `main`: for every commit in the push's `before..after` range, a step looks up its associated pull request; for each commit whose PR carries `design-card`, it compares the flag-off builds of that commit and its first parent. A push with no such commit stops with success and no builds. This run is the after-landing record; it runs beside `deploy.yml` and cannot stop a deploy, so a red push comparison means the integration owner reverts that commit at once (the revert restores the pre-card production output and needs no owner GO) and the card returns to review.
  - On `workflow_dispatch` (on `main` or a card branch; available only once Card 1a has put the workflow on `main`): builds `github.sha` with the flag on and uploads `dist/` as the workflow artifact `design-preview-<sha>` with `retention-days: 7`. The owner downloads it from the run page or with `gh run download <run-id> --repo kube-dojo/kube-dojo.github.io --name design-preview-<sha>`, unzips it and serves it on their own machine with any static file server, for example `python3 -m http.server 8080 --bind 127.0.0.1 --directory <unzipped-dir>`. It must be served at the root so the site's root-absolute links work; opening files directly (`file://`) does not work, and the local server shows its own 404 page instead of the site's. The preview's `localStorage` belongs to the local origin, so it never touches a learner's live-site progress, and the self-hosted counter (`public/count.js`) skips localhost.
  - **Cost (measured 2026-12-22, before `#4816`'s full-history checkout):** the `deploy.yml` build job of run `50921113904` (checkout, `npm ci`, build, artifact upload) took about 4 min 20 s and its Pages artifact is 167,935,326 B. Only design-card PRs pay this: a card PR run is three builds plus the browser checks, roughly 15–25 runner minutes; the `push` run after a card lands is two builds (other pushes stop after the label lookup); a dispatch run is one build and an artifact of roughly 170 MB. GitHub's billing documentation lists standard GitHub-hosted runners in public repositories as free. Whether artifact storage in a public repository is billed is not stated in the documentation read; Card 1a confirms it before the first dispatch run and keeps `retention-days: 7` either way.
- **Cutover (after Card 7, owner GO only):** one commit that flips the committed default in `astro.config.mjs` to on (with the unit test that pins it, which runs on every PR in the required `Unit tests (vitest)` check), so production, PR CI and local builds switch together and `deploy.yml` stays unchanged. claude-cto opens and lands it only after recording the owner's present-tense GO; the PR links that record at its exact head, and the pinning test's failure message names the requirement. Like any PR, it still needs an independent exact-head review of record and green required CI before it lands. Any other PR that changes the committed default fails the pinning test; one that also edits the test, or sets the flag in `deploy.yml`, fails G6 (as a card) and is refused in review. The cutover commit also retires the flag-off comparison in `design-preview.yml`, since production is then the flag-on build. Its rollback is the revert of that one commit, prepared alongside it; every card that changes a stored format proves rollback safety with a test that runs the legacy reader on new-format records (for example legacy `LabProgress.ts`, whose `LabEntry.status` knows only `started` and `completed`, on Card 1b's undo records). Removing the flag and the superseded legacy files is a separate follow-up issue filed after the cutover, never part of the flip.
- **Open items for Card 1a (not yet proven in this repository):** whether two builds of the same commit are byte-identical (G6 depends on it; if not, Card 1a lists every non-deterministic file and the normalisation it applies, within the limits above); the public-repository artifact storage question above; the owner's confirmation that a local static server is an acceptable way to review the preview. Card 1's corrected lab counts (§6) also render only with the flag on, so the 8 live count mismatches and the `PageTitle.astro:31` substring bug stay on the live site until the cutover unless claude-cto files a separate live bug fix outside this design.

---

## 4. Semantic Token System and WCAG 2.2 AA Contrast

Both modes ship full light and dark palettes keyed by `html[data-mode='atlas'|'isles'][data-theme='light'|'dark']`:

| Token | Atlas Light | Atlas Dark | Isles Light | Isles Dark | Role |
|---|---|---|---|---|---|
| `--paper` | `#f7f9fc` | `#0d1524` | `#faf7ee` | `#0c1c24` | Page background |
| `--panel` | `#ffffff` | `#152036` | `#fffef8` | `#132934` | Card / header surface |
| `--soft` | `#e8f0fe` | `#1e2f4f` | `#dff1ea` | `#1a3a45` | Highlight / Daily banner surface |
| `--ink` | `#132742` | `#eef4ff` | `#0f2c3a` | `#edf7f4` | Primary text |
| `--sub` | `#3e4f66` | `#c4d2e8` | `#354e5a` | `#bfd6d1` | Secondary text |
| `--muted` | `#4c5d73` | `#a9bad4` | `#455e69` | `#a3bfba` | Helper / caption text |
| `--blue` | `#1649b2` | `#82b4ff` | `#00615b` | `#6de0d2` | Primary action / link accent |
| `--deep` | `#0f3482` | `#a8ccff` | `#054643` | `#97ede2` | Hover accent |
| `--on-fill` | `#ffffff` | `#0b1629` | `#ffffff` | `#082026` | Text on `--blue` / `--deep` |
| `--line` | `#6b7b8f` | `#899cb8` | `#627670` | `#7fa19c` | Interactive & meter borders |
| `--focus` | `#9b1c63` | `#ff85c8` | `#961d60` | `#ff85c8` | `:focus-visible` 3 px ring |
| `--ok-fg` / `--ok-bg` / `--ok-bd` | `#0a5c3c` / `#e4f7ee` / `#0c7049` | `#8ff2c6` / `#0c3828` / `#44c990` | `#0a5c3c` / `#e2f6ec` / `#0c7049` | `#8ff2c6` / `#0c3828` / `#44c990` | Completed state |
| `--prog-fg` / `--prog-bg` / `--prog-bd` | `#8a3b00` / `#fff2e2` / `#b05200` | `#ffd08a` / `#3e2608` / `#e39a36` | `#873a00` / `#fff1df` / `#ad5000` | `#ffd08a` / `#3e2608` / `#e39a36` | In-progress state (dashed border) |
| `--warn-fg` / `--warn-bg` / `--warn-bd` | `#7c2d12` / `#fef0e7` / `#a83c18` | `#ffb7a3` / `#461a14` / `#ee7b60` | `#7c2d12` / `#feeee4` / `#a63b18` | `#ffb7a3` / `#461a14` / `#ee7b60` | Warning / revision / error state |
| `--chart-frame` | `#33598a` | `#78a4e0` | `#1f6b64` | `#63bfb4` | Artwork & Kube Isles frame border |

### Verified contrast minimums across all 4 palettes

Measured programmatically across all 96 palette pairs:

| Category | WCAG 2.2 AA Floor | Measured Minimum |
|---|---:|---:|
| Normal text (`ink`, `sub`, `muted`, `blue`, `deep`, status fg/bg) | 4.50 : 1 | **6.26 : 1** |
| On-fill button text (`on-fill` on `blue`/`deep`) | 4.50 : 1 | **7.34 : 1** |
| Non-text UI boundaries (`line`, status borders, meters) | 3.00 : 1 | **4.10 : 1** |
| Focus ring (`focus` on `paper`/`panel`) | 3.00 : 1 | **6.77 : 1** |
| Chart / SVG frames (`chart-frame` on `paper`/`panel`) | 3.00 : 1 | **5.86 : 1** |

A re-measurement of the token table above (2026-12-22) found at least one pair below its stated minimum while still above the AA floor: `--muted` on `--soft` (Isles Light) is 5.86 : 1 against the stated 6.26 : 1 text minimum. Card 2 re-measures every pair from the shipped tokens and corrects this table; the AA floors, not these minimums, are the gate.

All interactive components also define `@media (forced-colors: active)` rules using `ButtonText` borders and `Highlight` outlines.

---

## 5. Visibly Distinct State Presentation Matrix (24 States)

Every state carries **four independent cues** (text label, non-color-only glyph/icon, border/fill style including solid vs dashed, and screen-reader speech) so no state collapses to blank or green-only `✓`:

| ID | Category | Data source | EN label | UK label (to verify via Sources MCP in Card 2/3) | Glyph & style | Forced-colors / SR rule |
|---|---|---|---|---|---|---|
| `R0` | Reading | Default (not in `kubedojo-progress` or `last-place`) | Unread | Непрочитано | `○` neutral solid `--line` | `ButtonText` border; sibling chip via `aria-describedby` |
| `R1` | Reading | Saved `last-place` matches route, not completed | Reading in progress | У процесі читання | `◔` `--prog-*` dashed border | Dashed border + `"Reading in progress"` |
| `R2` | Reading | `routeIsComplete` = true (`lesson`) | Read | Прочитано | `✓` `--ok-*` solid border | Solid border + `"Read"` |
| `R3` | Reading | Current active route in sidebar/part list | Current lesson | Поточний урок | `▸` `--blue` 2 px row border | `aria-current="page"` |
| `R4` | Reading | Storage unreadable / invalid JSON | Progress unavailable | Прогрес недоступний | `!` `--warn-*` solid border | `role="alert"`, retry control |
| `R5` | Reading | Write failed on mark/undo | Save failed | Помилка збереження | `!` `--warn-*` banner | UI state does NOT mutate; `role="alert"` |
| `S1` | Split module | `required-lessons` partial (`completed < total`) | Split: X of Y lessons | Поділено: X з Y уроків | `◒` `--soft`/`--blue` solid | Sibling chip + `describeSplitProgress` |
| `S2` | Split module | `required-lessons` complete (`completed === total`) | Split complete (Y of Y) | Усі уроки завершено | `✓` `--ok-*` solid | Distinct from legacy history |
| `S3` | Split module | `legacy` pre-split mark only (`role === 'legacy'`) | Earlier mark (history) | Попередня позначка | `↺` `--soft`/`--line` solid | Read-only history note; does not complete children |
| `L0` | Lab | Frontmatter `lab.id` present, absent from `kubedojo-labs` | Lab available · `{duration}` | Лабораторна · `{duration}` | `▷` neutral solid `--line` | Separate link with visually hidden ` — {lessonTitle}` |
| `L1` | Lab | `kubedojo-labs[id].status === 'started'` | Return to lab | Повернутися до лаби | `◔` `--prog-*` dashed | Restart notice on `#kd-lab` + visually hidden ` — {lessonTitle}` |
| `L2` | Lab | `kubedojo-labs[id].status === 'completed'` | Lab done | Лабу виконано | `✓` `--ok-*` solid | Reversible undo; visually hidden ` — {lessonTitle}` |
| `L3` | Lab | Lab storage write error | Lab save failed | Помилка збереження лаби | `!` `--warn-*` solid | `role="alert"`; returns typed error `Result` |
| `D0` | Daily Dojo | EN part has active pack, 0 saved outcomes | Daily Dojo available | *(EN-only)* | `◇` `--soft`/`--line` | Omitted cleanly on `/uk/` where EN-only |
| `D1` | Daily Dojo | ≥ 1 unit in part has `lastOutcome === 'correct'` in `kubedojo-daily-v1` | Daily check saved | *(EN-only)* | `★` `--ok-*` solid | Triggers Kube Isles whale sighting |
| `D2` | Daily Dojo | Unit due (`nextReviewAt <= today`) or `lastOutcome === 'missed'` | Review due | *(EN-only)* | `↻` `--prog-*` dashed | Surfaced on Home due-review card & part hook |
| `E1` | Editorial | Frontmatter `revision_pending: true` | Revision pending | Очікує оновлення | `!` `--warn-*` solid | Matches `RevisionBanner.astro` |
| `E2` | Editorial | Frontmatter `qa_pending: true` | QA pending | Очікує перевірки | `⚑` `--prog-*` dashed | Matches `QaBanner.astro` |
| `X1` | Locale | Whole-module translation mark (`role === 'whole-module'`) | Translated module read | Переклад прочитано | `✓` `--ok-*` solid | Separate from English split children |
| `X2` | Locale | Translation behind updated English digest | English updated | Англійську версію оновлено | `Δ` `--warn-*` solid | Matches `describeSplitProgress` digest check |
| `X3` | Locale | Authored Ukrainian route | Ukrainian edition | Українська версія | `UK` `--soft`/`--blue` | Standard `/uk/` route |
| `X4` | Locale | Starlight fallback to English (`flagBits & 4`) | English fallback | Англійською (переклад відсутній) | `EN` `--soft`/`--line` dashed | Explicitly marked in shard `isFallback` bit |
| `B1` | Sidebar | Unread / in-progress / read / split / lab-in-progress | Distinct icon + label | Distinct icon + label | Replaces `Sidebar.astro` green-only `✓` | `sr-only` status text inside sibling span |
| `B2` | Part card | Part summary (0 / partial / complete / interrupted lab) | `X of Y read` + lab state | `X з Y прочитано` | Meter segments + text chips | Always visible in both modes (never hidden in Isles) |

### Accessible link & chip DOM rule

In `PartList.astro`, `CourseMap.astro`, and `Sidebar.astro`:
- The lesson title sits **alone** inside `<a>` so screen-reader link lists stay clean.
- Status chips render in a **sibling** `<span id="st-...">` referenced via `aria-describedby` on `<a>`.
- Card 3 includes a mutation test that fails if status chips are placed inside `<a>`.
- Separate lab links append a visually hidden ` — {lessonTitle}` (without referencing it via `aria-describedby`) so multiple sibling `"Lab available · 40 min"` links remain distinguishable in a screen reader's Links rotor (WCAG 2.4.4).

---

## 6. Data Sharding, Lab Truth, and Budget B

### Replacing hardcoded `labTrackMap.ts`

At `085a68a97`, `src/components/labTrackMap.ts` has **8 count mismatches** (`k8s/cka/part2-workloads-scheduling` 9 vs 8, `k8s/cka/part4-storage` 5 vs 4, `k8s/ckad/part5-networking` 3 vs 2, `k8s/cks/part1-cluster-setup` 5 vs 4, `k8s/cks/part2-cluster-hardening` 5 vs 4, `k8s/cks/part3-system-hardening` 4 vs 3, `k8s/cks/part5-supply-chain-security` 4 vs 3, `prerequisites/zero-to-terminal` 5 vs 3), **1 missing section** (`linux/foundations/container-primitives`, 4 actual labs), and a substring-match bug in `PageTitle.astro:31` (`pathname.includes(k)` collides `'linux/operations'` with child sections).

For the flag-on build, Card 1 derives lab IDs and durations per **exact section path** from `getCollection('docs')` at build time instead of hardcoded counts. `labTrackMap.ts` and its hardcoded counts stay in place for the flag-off build (§3) until the post-cutover cleanup removes them.

### Positional v1 shard schema

Fetching a monolithic expanded `/progress-catalog.json` (~35 KiB gzip-9 across 904 EN / 408 UK lessons with titles and lab metadata) violates Budget B. Instead:

1. **Part lists and prev/next links render statically at build time** in Astro.
2. **Per-part positional v1 shards** supply compact resume and status metadata on demand:
   - `Ref = [key, title, isFallback]`
   - `Shard = [1, partKey, partTitle, parentDir, nextPart, rows, track, art, partIsFallback]`
   - `Row = [key, code, title, labIdOrEmpty, labDurationOrEmpty, flagBits]` (plus optional 7th element `SplitRow = [relation, childRows]`), where `flagBits` encodes `0` (normal), `1` (`revision_pending`), `2` (`qa_pending`), OR'd with `4` (`isFallback`).
3. **Starlight lab triples:** `[runtimeKey, labId, labDuration]` emitted compactly for sidebar/part hydration.
4. **Sorted EN active Daily manifest:** Emitted by Card 1 from `src/data/daily/registry.ts` (46 active packs, 230 unique units; all 38 packs in `withdrawn.ts` excluded).

### Budget B ceilings (hard release gate G3)

| Metric | Ceiling (gzip-9) | Measurement scope |
|---|---:|---|
| Cumulative route additions (total) | **≤ 25 KiB** | HTML delta + CSS + JS + every deferred resource fetched through first use of the feature (excluding pre-existing baseline `/progress-catalog.json` on Starlight routes and self-hosted `/count.js`, both tracked separately in the budget report) |
| Cumulative script + inline/deferred data | **≤ 15 KiB** | JS + inline JSON + fetched shards/manifest through first use |
| Largest per-part shard (e.g., 73-ch AI History) | **≤ 3,072 B** | Single shard JSON gzip-9 |
| Starlight lab triples payload | **≤ 2,304 B** | EN triples JSON gzip-9 |
| Active Daily Dojo manifest | **≤ 3,584 B** | Sorted EN manifest JSON gzip-9 |
| Home worst-case first-use payload | **≤ 8,448 B** | Resume shard + Daily manifest + Home scripts gzip-9 |
| Idle main-thread budget (10 s trace) | **0 ms** | Zero page script execution, layout, or paint while idle |

Card 1 delivers a reusable measurement script checked into the build harness so Cards 2–7 append exact numbers to the running Budget B ledger. Budget B is measured on the preview build (flag on) against the flag-off `dist/` of the same commit, which G6 keeps equal to production.

---

## 7. Responsive Header and Navigation Contract

`Header.astro` currently measures ~1,316 px on desktop and collapses at `84rem` (`tests/header-overflow.test.ts`), while Starlight `0.43.x` injects `button.sl-menu-button[popovertarget="starlight__sidebar"]` below `50rem` (`800px`), overlapping `Header.astro`'s narrow breakpoint and `Sidebar.astro`'s `md:sl-hidden`.

Card 2 enforces these exact layout rules:

- **`> 84rem` (desktop):** `StudyMode.astro` mounts as a compact two-option toggle (`Cloud Atlas` | `Kube Isles`) inside `.kd-right`; raise or adjust the collapse breakpoint if measured desktop width exceeds `84rem`, updating `tests/header-overflow.test.ts` in the same PR so it covers both the legacy `Header.astro` (which it reads today) and the flag-selected header.
- **`<= 84rem` (collapsed bar):** All controls maintain `>= 44×44 px` touch targets (`2.75rem`).
- **`<= 50rem` (`<= 800px`) and `<= 30rem` (`320–480px`):**
  - Target Starlight's `button.sl-menu-button[popovertarget="starlight__sidebar"]` explicitly and reserve row-1 width so at least **148 px** remain for `Menu` at 320 px viewport width.
  - Move secondary preferences (`ThemeSelect`, `LanguageSelect`, `SocialIcons`, and `StudyMode` when space is tight) into `MobileMenuFooter` or the `Menu` panel so `Українська` is never truncated or squeezed.
  - Add an in-pane close button inside `Sidebar.astro` for keyboard and mobile popover dismissal.
  - Drop sticky header positioning to normal flow on wrap, zoom enlargement, or `@media (max-height: 520px)` (WCAG 2.4.11 Focus Not Obscured).
- **Pre-paint hydration (`src/components/Head.astro`):** Inline a tiny synchronous script (< 350 B) in `Head.astro` and `Homepage.astro` that reads `kubedojo-study-mode` before first paint and sets `document.documentElement.dataset.mode`, eliminating flash-of-wrong-mode. Without JS, `data-mode` stays `atlas`.

---

## 8. Client Storage, Lifecycle, and Reset Contract

### Frozen `localStorage` keys

| Key | Schema | Owner | Validation & failure behavior |
|---|---|---|---|
| `kubedojo-study-mode` | `{"v":1,"mode":"atlas"\|"isles"}` | Card 2 | Invalid JSON or unknown mode falls back to `"atlas"` without clobbering raw value; write failures surface accessible status alert. |
| `kubedojo-last-place` | `{"v":1,"key":"<routeKey>","ts":<epochMs>}` | Card 4 | `key` validated against strict ASCII route-key grammar (`^[a-z0-9][a-z0-9/_.-]{0,511}$`, max 512 chars; max observed at `085a68a97` is 102 chars). Invalid records are ignored safely. |
| `kubedojo-progress` | Existing `ProgressData` (`progress-state.ts`) | Existing | Unchanged format; upgraded UI read/write error handling. |
| `kubedojo-labs` | Existing `LabProgress` (`LabProgress.ts`) | Card 1 (in the flag-selected counterpart, §3) | Upgraded from silent `catch` to typed `Result`, explicit reversible `undoCompleted`, and defined backup/import merge contract (never silently resurrects an undone lab over a newer explicit undo timestamp when exported/imported). |
| `kubedojo-daily-v1` | Existing `DailyProgressState` (`daily-state.ts`) | Existing / Card 6 | Read-only consumption by Starlight/Home (`D1`: `lastOutcome === 'correct'`; `D2`: due/missed). Whale sighting reflects whether the part currently has ≥ 1 unit with `lastOutcome === 'correct'` (clears if a later review marks all units in that part `'missed'`). |

### Lifecycle and `/progress/` reset scope

- Every interactive script binds idempotently on `DOMContentLoaded` and `astro:page-load`, and listens for cross-tab `window.addEventListener('storage', ...)` events to re-render without reload.
- In `src/content/docs/progress.mdx` and `src/scripts/progress-actions.ts` (owned by Card 4, through flag-selected counterparts whose flag-off branch renders today's page, §3):
  - Relabel `#kd-clear-btn` from `"Reset All Progress"` to `"Reset reading marks"`.
  - Add an unchecked-by-default `"Also clear saved place"` checkbox in the confirmation flow.
  - Provide independent controls to clear saved place (`kubedojo-last-place`) and reset study mode (`kubedojo-study-mode`).
  - Report partial failures explicitly (never claiming success if any key fails to remove), return focus to the triggering button after confirm/cancel, and trigger cross-tab invalidation.

---

## 9. Accessibility Guardrails and Ukrainian Locale Contract

### Five non-negotiable accessibility/state guardrails

1. **No global `/` keydown listener:** Rely on Starlight's built-in Search button/shortcut; never intercept `/` while focus is in an editable field (WCAG 2.1.4).
2. **Visible programmatic focus:** Never apply `outline: none !important` to `h1:focus-visible` or `main:focus-visible`.
3. **CSS-driven reduced motion:** `@media (prefers-reduced-motion: reduce)` disables all animations and hides `#replay` purely in CSS so mid-session OS preference toggles take effect immediately.
4. **Concise live regions:** Never put `aria-live="polite" aria-atomic="true"` on a multi-element container such as `#portdetails`; emit short status text through a dedicated `#announce` live region.
5. **Confirmed-write UI gating:** Never mutate in-memory UI state or announce a save before `localStorage.setItem` returns cleanly.

### Ukrainian locale (`uk`) contract

- Card 2 introduces a shared EN/UK UI string module (`src/i18n/study-ui.ts`) covering mode labels, island names, discovery lines (`Beacon lit`, `Pier built`, `Whale spotted`), state badges, and reset messages.
- All Ukrainian UI copy is authored directly in Ukrainian (never machine-translated through Russian) and verified before merge by a P2 Ukrainian review seat running `verify-ukrainian` with the `sources` MCP (`verify_words`, `query_cefr_level`, `check_russian_shadow`).
- Daily Dojo links remain EN-only; `/uk/` pages omit or clearly mark EN-only Daily links without broken `/uk/daily/` targets.

---

## 10. Release Checks (G1–G6) and Verification Commands

Every build card (1a, 1b and 2–7) must satisfy **G1–G6** before landing. G1–G6 are checked on the **preview build** (the card's merge commit built with `KUBEDOJO_DESIGN_PREVIEW=1` by `.github/workflows/design-preview.yml`), each with the harnesses that exist at that head and always on the built flag-on `dist/` (`check_site_health.py --dist-only dist`, `tests/public-status-e2e.mjs`, `tests/daily-e2e.mjs`, `tests/timeline-render-e2e.mjs`), not only on source-level checks: Card 1a owes G1, G5 and G6 (its own flag test and the flag-off comparison) and adds no learner-visible change to check under G2–G4; the Budget B harness (G3) arrives with Card 1b; Card 2, which introduces the modes and themes, adds the site-wide G2 `axe-core` sweep (today `axe-core` runs only in `tests/daily-e2e.mjs` and `tests/timeline-render-e2e.mjs`). G6 also checks that the production build with the flag off is unchanged. The required PR check `Astro build (render + schema)` keeps building the production configuration (flag off).

| Gate | Requirement |
|---|---|
| **G1 — Zero URL Loss & Route Coherence** | `scripts/check_site_health.py --base-ref origin/main` and `scripts/quality/check_route_coherence.py` pass with 0 new errors; zero removed learner URLs; zero `?m=` query params on links. |
| **G2 — Accessibility & Theme Parity** | `axe-core` reports 0 serious/critical (and 0 target-component) violations across light + dark themes and Cloud Atlas + Kube Isles modes at 320, 360, 768, 1280, and 1440 px, 400% zoom reflow, keyboard navigation, forced-colors, and `prefers-reduced-motion: reduce`; contrast ≥ 4.5:1 text / ≥ 3.0:1 non-text & focus. |
| **G3 — Budget B Performance & Idle Hygiene** | Cumulative route additions ≤ 25 KiB gzip-9 total and ≤ 15 KiB gzip-9 script + data; shard/manifest ceilings met; 0 ms idle script/layout/paint over 10 s; `/daily/` zero analytics (`#3919`) and closed-book gate (`#4417`) intact. |
| **G4 — Visibly Distinct States & Honest Storage** | Automated test per applicable state asserts distinct label/icon/class and fails if blank or collapsed to done; no credit without confirmed storage write; storage failure alert verified; cross-tab `storage` and `astro:page-load` verified. |
| **G5 — Locale & Content Integrity** | Zero edits to lesson markdown or Zod schema; EN + UK parity via shared UI strings; new/changed Ukrainian copy verified with `verify-ukrainian` + `sources` MCP by a P2 Ukrainian seat; EN-only Daily links clean on `/uk/`. |
| **G6 — Build, Tests & Cross-Family Gate** | `npm run build`, `npm test`, `npm run lint`, `tests/daily-e2e.mjs`, `tests/timeline-render-e2e.mjs`, `tests/header-overflow.test.ts`, and `.venv/bin/python -m pytest` pass; exact-head cross-family `APPROVE` and green CI Gate + merge-group CI recorded. Build and tests pass with the flag on and with it off; the card PR links the green `design-preview.yml` run for its exact head. **Production unchanged:** the production build (flag off) of the card's merge commit is byte-identical, file for file under `dist/`, to the flag-off build of its base (`main` before the card), as compared by `design-preview.yml` (§3) on the exact base, head and merge SHAs it records (void once the base moves), with the green `push` comparison linked after landing; a red `push` comparison means the integration owner reverts that commit at once. The only allowed differences are in files Card 1a recorded as non-deterministic, under its recorded normalisation; any other HTML, CSS, JS, JSON or asset difference fails G6. No card sets the flag in `deploy.yml` or changes its committed default. |

### Verification commands

- **Prototype static & browser verification** (run against `docs/design/prototype/`):
  - Contrast check across all 4 palettes (`shared.css` tokens): verify text ≥ 4.5:1, non-text/focus ≥ 3.0:1.
  - Gzip-9 budget check: `gzip -9 -c docs/design/prototype/<page>.html docs/design/prototype/shared.css docs/design/prototype/shared.js | wc -c` ≤ 25,600 bytes per page.
  - Headless Chrome + `axe-core` sweep across all 8 HTML pages × `{atlas, isles}` × `{light, dark}` × `{320, 360, 768, 1280}px`: 0 console errors, 0 page errors, 0 external network requests, 0 horizontal overflow, 0 `axe-core` violations, reduced-motion hides `#replay`, storage failure surfaces `#storage-warn` without mutating state.
- **Production verification (Cards 1–7):**
  - `npm run build` (production configuration, flag off) and `KUBEDOJO_DESIGN_PREVIEW=1 npm run build` (preview); prefer the `design-preview.yml` run to local full builds on a shared machine
  - G6 production unchanged: `diff -r` of the base and merge-commit flag-off `dist/` trees (run by `design-preview.yml`)
  - `npm test`
  - `npm run lint`
  - `node tests/daily-e2e.mjs`
  - `node tests/timeline-render-e2e.mjs`
  - `.venv/bin/python scripts/check_site_health.py --base-ref origin/main`
  - `.venv/bin/python scripts/quality/check_route_coherence.py`
  - `.venv/bin/python -m pytest -q -ra tests/`

### NOT CHECKED (explicit limitations of this design commit)

- Physical low-end mobile device CPU/memory profiling (deferred to the preview build after Card 7, before the cutover, and repeated live after it).
- Full manual WCAG 2.2 AA conformance with NVDA, VoiceOver, and TalkBack (automated `axe-core`, contrast, keyboard, focus, and DOM accessibility semantics are checked; human screen-reader evaluation remains mandatory during Cards 2–7 and the pre-Card-7 new-reader check).
- Live Killercoda session persistence behavior across browser sessions (treated conservatively as non-persistent; copy states the environment restarts).
- Preview build byte deltas (no page is built in this PR; measured in Cards 1–7 on the preview build via Card 1's Budget B harness; the flag-off production delta must be zero under G6).
- The preview flag and `design-preview.yml` are named here, not built: build determinism, the flag-off comparison and public-repository artifact storage stay unproven until Card 1a (§3).

---

## 11. Serialized Build Sequence (Cards 1–7)

Implementation is strictly serialized (`1a → 1b → 2 → 3 → 4 → 5 → 6 → pre-Card-7 reader check → 7 → owner preview review → cutover`) because `Homepage.astro`, `PageTitle.astro`, `Sidebar.astro`, and `custom.css` (and their flag-selected preview counterparts) are shared across cards. Every card renders its learner-visible change only with the flag on (§2 invariant 6) and stays under the 20-file PR ceiling; Card 1 is delivered as two serialized PRs (1a, 1b) because the flag and the preview workflow would take its 19 files over the ceiling. The file counts below are v1 estimates made before the flag-selected counterparts existed: each card is re-estimated when it is filed and split into serialized PRs when the estimate reaches 20 or more (Cards 1b, 3, 4 and 6 are at risk), and each card depends on the last PR of the card before it:

| Card | Scope summary | Depends on | Est. owned files |
|---|---|---|---:|
| **Card 1a** | Preview flag `KUBEDOJO_DESIGN_PREVIEW` resolved in `astro.config.mjs` (committed default off, pinned by a test) and `.github/workflows/design-preview.yml` (flag-off base/merge-commit comparison and flag-on checks on PRs; flag-on `dist/` artifact on `workflow_dispatch`); `refs/heads/main` condition on the `deploy.yml` deploy job; build-determinism proof, artifact-storage check and the owner's confirmation of the local preview (§3) | `#4773` AC-01 merged + AC-03 approval | ≤ 5 |
| **Card 1b** | Course order, positional v1 shards, build-time lab truth (replacing `labTrackMap.ts`), active Daily manifest, `LabProgress.ts` typed `Result` + undo, Budget B harness; shards, triples, manifest and corrected counts emitted only with the flag on, through flag-selected counterparts (§3), with the legacy-reader rollback test | Card 1a | 19 (at risk) |
| **Card 2** | Study mode shell (`Cloud Atlas` / `Kube Isles`), pre-paint `Head.astro` hydration, responsive Starlight header & `Sidebar.astro` close button, 2×2 light/dark tokens, shared EN/UK UI strings, site-wide G2 `axe-core` sweep | Last Card 1 PR | 13 |
| **Card 3** | 24-state presentation matrix across `CourseMap`, `PartList`, `PageTitle`, `Sidebar` (replacing green-only `✓`), and `study-status.ts`; sibling `aria-describedby` chips + mutation test | Card 2 | 18 (at risk) |
| **Card 4** | Home resume hero (`Homepage.astro`), frozen `kubedojo-last-place` storage, and `/progress/` (`progress.mdx` + `progress-actions.ts`, through flag-selected counterparts) scoped reset controls | Card 3 | 17 (at risk) |
| **Card 5** | Lesson reading, lab panel (`#kd-lab`), and inline finish (`#kd-finish`) polish with all 5 accessibility/storage guardrails | Card 4 | 11 |
| **Card 6** | Daily Dojo return path, Home due-review card, and Starlight saved-outcome hook (`D1`/`D2`), preserving zero analytics (`#3919`) and closed-book gate (`#4417`) | Card 5 | 19 (at risk) |
| **Card 7** | Kube Isles deferred SVG sprite (`src/assets/isles.svg?no-inline`), deterministic 4-landmark archipelago across 138 parts, bounded lights/buoys, lighthouse/pier/whale cues | Card 6 + pre-Card-7 new-reader check | 13 |
| **Cutover** (not a card) | One commit flipping the committed default of `KUBEDOJO_DESIGN_PREVIEW` to on and retiring the flag-off comparison (§3), with its prepared revert; removing the flag and legacy files afterwards is filed separately | Card 7 merged with G1–G6 green, the pre-Card-7 new-reader check done on the preview build, the owner's review of the `main` preview artifact, and the owner's present-tense GO recorded by claude-cto at that moment | 3 (`astro.config.mjs`, its pinning test, `design-preview.yml`) |

The pre-Card-7 new-reader check and the owner's review run on the preview build of `main` (the `design-preview.yml` dispatch artifact), never on the live site. This document does not yet define the new-reader check's protocol (readers, tasks, pass criteria); it is specified in the Card 7 issue and approved with it before Card 7 starts. No lane takes the cutover step; claude-cto lands it only after recording the owner's present-tense GO.

Full issue-ready specifications (outcomes, acceptance criteria, non-goals, denominators, verify commands, and G1–G6 checks) are delivered separately to `claude-cto` as `cards.md` for filing under `#2272`; that v1 `cards.md` must be regenerated for v2 (Card 1a/1b split, flag-selected counterparts, G6 flag-off comparison, cutover step) before any card is filed.
