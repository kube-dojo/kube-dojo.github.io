# KubeDojo Site Design v2 — Cloud Atlas with Kube Isles Switch

- **Version:** `2` (reconstructed canonical record; tracks versioning alongside `#4524`)
- **Change note (v2, 2026-12-22):** adds the preview-only rule (build-time flag, flag-off production, owner-visible preview build, owner-GO cutover) to §2, §3, §10 and §11, with consistency edits in §1, §6–§8; no other design decision changed. Consequence: Card 1's lab-count correction reaches the live site only at the cutover.
- **Change note (v2, council conditions, 2026-12-22):** folds in the council's six conditions (`#4773`): evidence bound to what ships, preview checks on the built output, flag-off comparison matching today's deploy, production deploys only from `main`, card split rule, and the §6 lab-count contradiction; also corrects two contrast minimums in §4.
- **Change note (v2, Card 1a, 2026-12-22):** §3, §10 and §11 now say what Card 1a (`#4833`) built: the pull request run compares two fixed commits, one normalisation rule covers three files, a landed commit without a pull request fails the after-landing run, no page may disappear, a second workflow builds the owner's preview from `main` only, all preview files live in `src/design-preview/` (paths in §3, §6, §7 and §9 follow), the cutover GO covers one named commit, and a live fix also reaches its counterpart. It records the determinism result and the artifact storage answer. No other design decision changed.
- **Change note (v2, Card 1b part 1, 2026-12-22):** §6 now says how the data files are built (`#4834`): their addresses, what each field holds, and that the lab list is split into one file per language and track. claude-cto decided the split on 2026-12-22 because the single English list was within 83 bytes of its limit. The limits stay as they were.
- **Change note (v2, Card 2, 2026-12-23):** §7 now says what Card 2 (`#4836`) built: where the preview's header collapses, that Menu is a browser popover, and that a group's own page is a link inside the group. §10 names the browser check. No other design decision changed.
- **Tracking issue:** `kube-dojo/kube-dojo.github.io#4773` (parent epic `#2272`; supersedes planning record `learn-ukrainian/learn-ukrainian.github.io#13904`)
- **Status:** Reconstructed from surviving 2026-12-12 design outputs and council reviews (`APPROVE` on round-3 corrected packet, which covered the v1 design only). The council approved v2 on 2026-12-22 with six conditions, recorded on `#4773` (`AC-03`); this text carries them, and the build cards are filed from it.
- **Verified baseline commit:** `085a68a97` (`origin/main`, 2026-12-20; Astro `^7.4.14`, Starlight `^0.43.2`, `axe-core` `4.14.1`)
- **Offline prototype:** [`prototype/index.html`](prototype/index.html) (8 HTML pages + shared CSS/JS, zero external requests)

---

## 1. Provenance and Scope

The original 2026-12-12 `design.md` (`sha256: 2692a0b0...`), `issues.md`, and seven secondary prototype pages were deleted by task-artifact cleanup before being committed to Git. This document and [`prototype/`](prototype/) reconstruct the approved design from the surviving primary records:

1. Final concept summary (`Cloud Atlas` + `Kube Isles` one offline prototype with 7 study pages, in-place mode switch, 120 responsive/motion checks, 71 zero-violation axe scans, 0 ms idle script/layout/paint, < 25 KiB gzip-9 per page) and its surviving entry page (`index.html`, including the Cloud Atlas isometric SVG plate and Kube Isles SVG `<defs>` kit).
2. Earlier concept mockups (`atlas.html`, `shift.html`, `index.html`) preserving the 29 real lesson excerpts across 4 course parts and 2 Daily Dojo checks.
3. Three rounds of independent council review (Claude Opus 5.5 and Gemini 4 Neon High), culminating in a round-3 `APPROVE` verdict that froze the dark-mode tokens, 24-state matrix, positional v1 data shard schema, Starlight responsive header contract, storage/reset schema, Daily Dojo manifest and invariants, deferred SVG mounting, and serialized 7-card delivery order.
4. Direct live verification of all repository inventories, component lines, and contrast math against `origin/main` (`085a68a97`).

No published site pages (`src/content/docs/**` or `src/pages/**`) are modified by this design commit. Implementation proceeds only through the seven ordered card issues filed under `#2272` after designated approval (`#4773` AC-03), with Card 1 delivered as at least two PRs (1a, 1b and any further split, §11), followed by a separate cutover step that needs the owner's present-tense GO (§11).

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
| `map.html` | Existing track & hub `index.md` pages (`/<track>/`, `/uk/<track>/`) | `src/components/PageTitle.astro` → `src/design-preview/CourseMap.astro` | Inline mount at `#course-map` (0 collisions across `src/`). Zero new `/map/` route. |
| `part.html` | Existing part `index.md` pages (138 EN parts, 80 UK authored parts) | `src/components/PageTitle.astro` → `src/design-preview/PartList.astro` | Replaces hardcoded `LabProgressBar` count source with build-time `getCollection('docs')` data; static build-time lesson list hydrated with client state. |
| `lesson.html` | Existing module/chapter routes | Starlight page + `Head.astro`, `PageTitle.astro`, `Sidebar.astro`, `progress-tracker.ts` | Preserves all redirects (`astro.config.mjs`) and Starlight overrides (`Head`, `Header`, `Footer`, `Sidebar`, `PageTitle`). |
| `lab.html` | Existing module routes with `lab` frontmatter | `src/components/LabBanner.astro` | Inline panel at `#kd-lab` (0 collisions across `src/`). Home "Return to lab" CTA targets `<module-url>#kd-lab` with Killercoda restart copy. Zero new `/lab/` route. |
| `finish.html` | Existing module routes | `src/design-preview/LessonFinish.astro` | Inline summary panel at `#kd-finish` (0 collisions across `src/`). Zero new `/finish/` route. |
| `daily.html` | `/daily/`, `/daily/<pack>/` | `src/layouts/DailyDojo.astro`, `DailyPackView.astro`, `daily-player.ts` | Preserves zero analytics (`#3919`), closed-book reading gate (`#4417`), EN-only layout (no language switcher), and existing streak counter. |

### Starlight integration boundary

- Extend `scripts/progress-integration.mjs` with a `#kubedojo-progress-navigation` alias resolving Starlight's `./utils/navigation.js` without mutating cached sidebar entries, failing the build cleanly if Starlight moves private internals.
- Keep all five Starlight component overrides (`Head`, `Header`, `Footer`, `Sidebar`, `PageTitle`) thin so Starlight minor upgrades stay low-cost.

### Kube Isles scaling across all 138 parts

- Four deterministic procedural island landmarks form the art kit: `0: Cedar Key`, `1: Beacon Bay`, `2: Copper Cove`, `3: North Peak`.
- Every production part receives an art index deterministically via `sha256(partKey)[0] % 4`. Across all 138 EN parts at `085a68a97`, the verified bucket distribution is `26 / 31 / 42 / 39`.
- Visual markers are strictly bounded so large parts (e.g., 73-chapter `ai-history` or multi-level Platform Toolkits) never overflow: render at most **10 lesson lights** and **8 lab buoys**, paired with exact text counts (`X of Y lessons`, `A of B labs`).
- **Deferred SVG mounting (`src/design-preview/isles.svg?no-inline`):** Import with Vite's `?no-inline` query so Card 7 does not touch `astro.config.mjs`. Fetch once on first Kube Isles activation, parse strictly as `image/svg+xml` (rejecting parse errors, scripts, or foreign elements), import `<defs>` once into a document-local `aria-hidden="true"` `<svg>`, and reference symbols by local fragment (`#land1`, `#horizon`) so `[data-theme='dark']` CSS custom properties on `<stop>` elements remain live. Missing or failed SVG loads degrade gracefully to Cloud Atlas framing without hiding route text or controls.

### Design preview flag and preview build (binding for Cards 1–7)

Verified at `e276d338d` (2026-12-22): this repository's Pages site (`https://kube-dojo.github.io/`, build type `workflow`) is deployed only by `.github/workflows/deploy.yml`, which runs on push to `main` and also accepts `workflow_dispatch` with no main-ref condition in the file (Card 1a adds one, below), and `actions/deploy-pages` (pinned `v5.0.1`) documents its `preview` input as alpha and "not available to the public". A repository has one Pages site, so any deployment from a card branch would replace production; per-PR Pages previews are therefore not available. Two other routes are rejected: a subpath preview inside the live site (for example `/preview/`) would change the production artifact, publish the preview to every visitor, and the root-absolute links in lesson Markdown would lead out of the preview; a project site from a second repository would need a new repository (an owner decision) and would sit under a subpath with the same link breakage. Being public is not a reason against it: any signed-in GitHub user can download this repository's preview artifacts too.

- **Where the flag lives (Card 1a):** `astro.config.mjs` resolves the flag once from the build environment variable `KUBEDOJO_DESIGN_PREVIEW`: unset means the committed default, which is **off** until the cutover; `1` means on; `0` means off; any other value fails the build. No other file reads the environment variable. The resolved boolean selects everything a card adds to the built site: Starlight `components` overrides and `customCss` entries, a Vite alias for layouts, components and scripts imported outside Starlight overrides (`Homepage.astro`, the `Head.astro` pre-paint script, components mounted from content pages such as `progress.mdx`), injected routes (`scripts/progress-integration.mjs` today injects `/progress-catalog.json` unconditionally; the Card 1 shards, lab triples and Daily manifest are injected only with the flag on). The list of what the flag selects, and the code that applies it, is `src/design-preview/select.mjs`; a card edits that list, not `astro.config.mjs`. The first card that needs a compile-time constant for client scripts adds it there.
- **Production entry points (Card 1a):** both jobs of `deploy.yml` run only when `github.ref` is `refs/heads/main`, for `push` and `workflow_dispatch` alike. A guard test, in the same file as the test that pins the committed default, fails when either job lacks that condition or when `deploy.yml` or the npm `build` script sets `KUBEDOJO_DESIGN_PREVIEW`.
- **The rule for every file that reaches `dist/`:** with the flag off, its built output stays byte-identical to `main` before the card, as G6 compares it. A card never edits such a file in place in a way that changes flag-off output: it reaches the change through a flag-selected counterpart whose flag-off branch renders today's output. This covers Starlight overrides and layouts, client scripts and the storage modules they bundle (`LabProgress.ts` via `LabBanner.astro` and `LabProgressBar.astro`, `progress-tracker.ts`, `progress-actions.ts`, `daily-player.ts`), `custom.css`, content pages (`progress.mdx`), `src/pages/**` and `public/**`. Rendering a component conditionally is not enough when its import still carries styles or scripts into the build. G6's flag-off comparison is the check; the mechanism is guidance. Code that never reaches `dist/` (tests, the Budget B harness, measurement scripts) needs no flag.
- **One directory for preview files:** every counterpart and every new site file lives in `src/design-preview/`, a counterpart under the name of its live file. Mount points in this document that name a live file mean its counterpart there. `tests/design-preview-flag.test.ts` runs in the required `Unit tests (vitest)` check on every PR, with or without the `design-card` label. It fails when a file that can reach the live site imports from that directory (the flag switch in `astro.config.mjs` is the one exception), when the flag-off configuration selects anything from it, or when the flag selects a file outside it.
- **Live fixes reach the counterpart too:** when a live file that has a counterpart changes, the same PR carries the change into the counterpart, or says why the counterpart does not need it. Otherwise the cutover would bring the old defect back. Card 1b, which adds the first counterparts, adds the test that enforces this.
- **How the preview build is produced (Card 1a):** two new workflows, so that code from pull requests never shares a workflow with the build the owner downloads: `.github/workflows/design-preview.yml` (`pull_request` and `push`: the comparison and the checks) and `.github/workflows/design-preview-artifact.yml` (`workflow_dispatch` only: the artifact). Both are written under the tracked rule `agents_extensions/claude/rules/github-actions-security.md` (SHA-pinned `uses:` reusing the repository's existing pins: `actions/checkout` and `actions/setup-node` as in `deploy.yml`, `actions/upload-artifact` `v7.0.2` as in `rebind-smoke-report.yml`; workflow `permissions: contents: read`, plus `pull-requests: read` on the `push` lookup job only; no npm cache, because `deploy.yml` reads that cache; `persist-credentials: false`; no inputs; no Pages or OIDC scope; `uvx zizmor --offline --strict-collection .github/` clean). Neither deploys. Curriculum, Daily Dojo, redirect, sidebar and live-fix PRs change production output on purpose, so `design-preview.yml` runs **only for design-card PRs**, marked with the repository label `design-card` (created by Card 1a; every card PR from 1a to 7 carries it). It is **not** a required check, because a conditional required check blocks unrelated PRs (`build-check.yml` header); G6 instead requires each card PR to link its green run, so a card PR without the label has no G6 evidence and cannot land.
  - **Flag-off comparison (G6):** each flag-off build reproduces `deploy.yml`: a fresh full-history checkout of its own (`fetch-depth: 0`, as `deploy.yml` and `build-check.yml` use since `#4816`), `npm ci` plus the allow-listed native rebuild, no shared Astro cache, and `KUBEDOJO_DESIGN_PREVIEW` **unset** (so a changed committed default shows up as a difference). `scripts/quality/design-preview-compare.mjs` compares every file under `dist/`, and a comparison that has nothing to compare fails.
  - **The one normalisation rule:** it is written once, in that script, and allows two differences in three files: the build time in the one `<time … data-kd-generated>` element on `/status/` and on `/uk/status/`, and the order of the languages in `pagefind/pagefind-entry.json`. Every other byte of these files is compared. No normalisation may rename hashed `_astro/*` assets or drop content without comparing its bytes.
  - **Determinism (measured 2026-12-22):** two flag-off builds of `f849ce72a`, in fresh sibling checkouts with Node.js `22.23.4`, produced the same 8,159 files. Exactly three differed, and only as the rule above describes: the two status pages (`PublicStatusPage.astro` prints the build time) and `pagefind-entry.json` (Pagefind `1.5.2` wrote `uk` before `en` in one build and after it in the other). The other 3,150 search files under `dist/pagefind/` and all `_astro/*` files were byte-identical. One known limit remains: the status pages list changes from the last two weeks (`git log --since="2 weeks ago"`), so an entry can drop out between two builds made minutes apart. The comparison then fails, and the run is repeated.
  - On `pull_request` (`types: [opened, synchronize, reopened, labeled]`, job condition: the PR carries `design-card`): resolves the current tip of `main` (the base) and the PR head once, to full SHAs, and uses only those two SHAs from then on. It merges them itself, so the first parent of the tested merge commit is always that tip of `main`; a conflict fails the run. GitHub's own merge commit is not used, because since [19 February 2026](https://blog.github.com/changelog/2026-02-19-changes-to-test-merge-commit-generation-for-pull-requests/) it can keep an old base for 12 hours after `main` moves, also when the label is added again. The run makes three builds at the same time, each in a job of its own: the base and the merge with the flag off, which it compares, and the merge commit with the flag on. It fails when an HTML page of the flag-off build is missing from the flag-on build: no page may disappear. On the flag-on `dist/` it runs `scripts/check_site_health.py --dist-only dist`, `tests/public-status-e2e.mjs`, `tests/daily-e2e.mjs`, `tests/timeline-render-e2e.mjs` and the accessibility and budget harnesses that exist at that head (each card wires the harness it adds into this workflow). The run summary names the base, head and tested merge SHA. The evidence is void when the base moves: landing needs a run whose base is the current `main` (re-adding the label starts a new run without moving the head). The build jobs hand their sites to the comparison and the checks as artifacts named `built-<site>-<sha>` with `retention-days: 1`; they are not the preview the owner reviews.
  - On `push` to `main`: a first step looks up the merged pull request of every first-parent commit in `before..after`. It fails when a commit has none after a short retry, because nobody then knows whether it is a design commit. When no commit carries `design-card` it stops without a build (success) and says in its summary that it compared nothing. Otherwise it compares, for each design-card commit C and not only the last, the flag-off builds of `C^1` and `C`, and prints each pair of SHAs in its summary: the after-landing record that the card left production unchanged. G6 accepts only a run that shows the SHAs. No `concurrency` group may cancel a push run. The run goes beside `deploy.yml` and cannot stop a leak, so when the comparison is red the integration owner reverts that commit at once; the revert restores production, needs no GO, and its PR carries no `design-card` label.
  - `design-preview-artifact.yml`, on `workflow_dispatch` (its job runs only when `github.ref` is `refs/heads/main`; available only once Card 1a is on `main`): builds `github.sha` with the flag on and uploads `dist/` as the workflow artifact `design-preview-<sha>` with `retention-days: 7`. The owner downloads it from the run page or with `gh run download <run-id> --repo kube-dojo/kube-dojo.github.io --name design-preview-<sha>`, unzips it and serves it on their own machine with any static file server, for example `python3 -m http.server 8080 --bind 127.0.0.1 --directory <unzipped-dir>`. It must be served at the root so the site's root-absolute links work; opening files directly (`file://`) does not work, and the local server shows its own 404 page instead of the site's. The preview's `localStorage` belongs to the local origin, so it never touches a learner's live-site progress, and the self-hosted counter (`public/count.js`) skips localhost.
  - **Cost (`deploy.yml` run `50921113904`):** the build job (checkout, `npm ci`, build, artifact upload) took 4 min 19 s and its Pages artifact is 167,935,326 B. Only design-card PRs pay this: a card PR run is three builds plus the browser checks; the `push` run is two builds per landed design-card commit (other pushes stop after the label lookup); a dispatch run is one build and one artifact. GitHub's billing documentation lists standard GitHub-hosted runners in public repositories as free. Whether artifact storage in a public repository is billed is **not stated** (read 2026-12-22: [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions), [runner pricing](https://docs.github.com/en/billing/reference/actions-runner-pricing), [billing and usage](https://docs.github.com/en/actions/concepts/billing-and-usage) and [pricing](https://github.com/pricing)). These pages give each plan an artifact storage allowance and a price beyond it, and do not say whether public repositories count. The site already stores an artifact of about the same size on every deployment (the Pages artifact of `deploy.yml`). The first dispatch run waits until the open question on `#4833` is answered. `retention-days: 7` stays either way.
- **Cutover (after Card 7, owner GO only):** one commit that flips the committed default in `astro.config.mjs` to on (with the unit test that pins it, which runs on every PR in the required `Unit tests (vitest)` check), so production, PR CI and local builds switch together and `deploy.yml` stays unchanged. claude-cto opens and lands it only after recording the owner's present-tense GO; the record names the SHA of the preview artifact the owner reviewed, and the GO covers that commit only: it must be the parent of the landed cutover commit. If `main` has moved, a flag-on preview of the new parent is compared with the reviewed one, every difference is listed in the record, and the owner's GO is asked for that list. The PR links the record at its exact head, and the pinning test's failure message names the requirement. The GO replaces no gate: the cutover PR still needs an independent exact-head review and green CI. Any other PR that changes the committed default fails the pinning test; one that sets the flag in `deploy.yml` fails the guard test; one that also edits either test fails G6 (as a card) and is refused in review. The cutover commit also retires the flag-off comparison in `design-preview.yml`, since production is then the flag-on build. Its rollback is the revert of that one commit, prepared alongside it; every card that changes a stored format proves rollback safety with a test that runs the legacy reader on new-format records (for example legacy `LabProgress.ts`, whose `LabEntry.status` knows only `started` and `completed`, on Card 1b's undo records). Removing the flag and the superseded legacy files is a separate follow-up issue filed after the cutover, never part of the flip.
- **Known until the cutover:** Card 1's corrected lab counts (§6) also render only with the flag on, so the 8 live count mismatches and the `PageTitle.astro:31` substring bug stay on the live site until the cutover unless claude-cto files a separate live bug fix outside this design.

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

Recomputed on 2026-12-22 from the token table above with the WCAG relative-luminance formula; text and `line` pairs are measured on `paper`, `panel` and `soft`:

| Category | WCAG 2.2 AA Floor | Measured Minimum |
|---|---:|---:|
| Normal text (`ink`, `sub`, `muted`, `blue`, `deep`, status fg/bg) | 4.50 : 1 | **5.86 : 1** (Isles Light `muted` on `soft`) |
| On-fill button text (`on-fill` on `blue`/`deep`) | 4.50 : 1 | **7.34 : 1** |
| Non-text UI boundaries (`line`, status borders, meters) | 3.00 : 1 | **3.77 : 1** (Atlas Light `line` on `soft`) |
| Focus ring (`focus` on `paper`/`panel`) | 3.00 : 1 | **6.77 : 1** |
| Chart / SVG frames (`chart-frame` on `paper`/`panel`) | 3.00 : 1 | **5.86 : 1** |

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

With the flag on, Card 1b derives lab IDs, counts and durations per **exact section path** from `getCollection('docs')` at build time and does not read `labTrackMap.ts`. The flag-off build keeps `labTrackMap.ts` and its counts unchanged until the post-cutover cleanup removes the file (§3).

### Positional v1 shard schema

Fetching a monolithic expanded `/progress-catalog.json` (~35 KiB gzip-9 across 904 EN / 408 UK lessons with titles and lab metadata) violates Budget B. Instead:

1. **Part lists and prev/next links render statically at build time** in Astro.
2. **Per-part positional v1 shards** supply compact resume and status metadata on demand, one file per part and language at `/study-data/parts/<partKey>.json` (`src/design-preview/course-data.ts` builds them):
   - `Ref = [key, title, isFallback]`
   - `Shard = [1, partKey, partTitle, parentDir, nextPart, rows, track, art, partIsFallback]`
   - `Row = [key, code, title, labIdOrEmpty, labDurationOrEmpty, flagBits]` (plus optional 7th element `SplitRow = [relation, childRows]`), where `flagBits` encodes `0` (normal), `1` (`revision_pending`), `2` (`qa_pending`), OR'd with `4` (`isFallback`).
   - Every `key` is a route key, the path that `kubedojo-progress` uses, with `uk/` for Ukrainian pages; `parentDir` is one too. `code` is the number in the file name (`2.1`), `isFallback` is `0` or `1`, and `track` is the first directory without the language. `art` is hashed from the part's path without the language, so both languages show the same island.
   - `rows` follow the site navigation (a page listed twice keeps its first place; pages the navigation leaves out come last). `nextPart` is the next part in the navigation, also across tracks, and `null` for the last part and for a part the navigation leaves out.
   - `relation` says what the row's own page is to a split module: `legacy` (the original English page) or `whole-module` (an unsplit translation).
3. **Starlight lab triples:** `[runtimeKey, labId, labDuration]`, one file per language and track at `/study-data/labs/<track>.json` and `/study-data/labs/uk/<track>.json`, so that a page loads only the list it needs. A track without labs has no file.
4. **Sorted EN active Daily manifest:** `[packId, lessonKey, unitIds]`, sorted by pack ID, split into one file per track at `/study-data/daily/<track>.json`, so that a page loads only the list it needs. It holds IDs only. `src/design-preview/daily-manifest.ts` builds it from the packs that `src/data/daily/registry.ts` registers (46 packs, 230 unique units; the 38 packs in `withdrawn.ts` are left out). A track without packs has no file.

### Budget B ceilings (hard release gate G3)

| Metric | Ceiling (gzip-9) | Measurement scope |
|---|---:|---|
| Cumulative route additions (total) | **≤ 25 KiB** | HTML delta + CSS + JS + every deferred resource fetched through first use of the feature (excluding pre-existing baseline `/progress-catalog.json` on Starlight routes and self-hosted `/count.js`, both tracked separately in the budget report) |
| Cumulative script + inline/deferred data | **≤ 15 KiB** | JS + inline JSON + fetched shards/manifest through first use |
| Largest per-part shard (e.g., 73-ch AI History) | **≤ 3,072 B** | Single shard JSON gzip-9 |
| Starlight lab triples payload | **≤ 2,304 B** | Each file: the triples JSON of one language and track, gzip-9 |
| Active Daily Dojo manifest | **≤ 3,584 B** | Each file: the manifest JSON of one track, gzip-9 |
| Home worst-case first-use payload | **≤ 8,448 B** | Resume shard + Daily manifest + Home scripts gzip-9 |
| Idle main-thread budget (10 s trace) | **0 ms** | Zero page script execution, layout, or paint while idle |

Card 1 delivers a reusable measurement script checked into the build harness so Cards 2–7 append exact numbers to the running Budget B ledger. Budget B is measured on the preview build (flag on) against the flag-off `dist/` of the same commit, which G6 keeps equal to production.

---

## 7. Responsive Header and Navigation Contract

`Header.astro` currently measures ~1,316 px on desktop and collapses at `84rem` (`tests/header-overflow.test.ts`), while Starlight `0.43.x` injects `button.sl-menu-button[popovertarget="starlight__sidebar"]` below `50rem` (`800px`), overlapping `Header.astro`'s narrow breakpoint and `Sidebar.astro`'s `md:sl-hidden`.

Card 2 enforces these exact layout rules:

- **`> 84rem` (desktop):** `src/design-preview/StudyMode.astro` mounts as a compact two-option toggle (`Cloud Atlas` | `Kube Isles`) inside `.kd-right`; raise or adjust the collapse breakpoint if measured desktop width exceeds `84rem`, updating `tests/header-overflow.test.ts` in the same PR so it covers both the legacy `Header.astro` (which it reads today) and the flag-selected header.
- **`<= 84rem` (collapsed bar):** All controls maintain `>= 44×44 px` touch targets (`2.75rem`).
- **`<= 50rem` (`<= 800px`) and `<= 30rem` (`320–480px`):**
  - Target Starlight's `button.sl-menu-button[popovertarget="starlight__sidebar"]` explicitly and reserve row-1 width so at least **148 px** remain for `Menu` at 320 px viewport width.
  - Move secondary preferences (`ThemeSelect`, `LanguageSelect`, `SocialIcons`, and `StudyMode` when space is tight) into `MobileMenuFooter` or the `Menu` panel so `Українська` is never truncated or squeezed.
  - Add an in-pane close button inside `Sidebar.astro` for keyboard and mobile popover dismissal.
  - Drop sticky header positioning to normal flow on wrap, zoom enlargement, or `@media (max-height: 520px)` (WCAG 2.4.11 Focus Not Obscured).
- **As built (`#4836`):** the preview's full bar needs up to 1,516 px with Arial, and fonts differ, so it collapses at `106rem` (1,696 px), and below `62rem` the settings (look, theme, language, GitHub) move into Menu as well. Menu is a `popover`, so the browser opens, closes and focuses it. Every control is at least 44 by 44 px at every width. The bars never wrap; they scroll away with the page in a window of at most 560 px, which includes a 4K screen at 400% zoom. In the sidebar, the name of a group only opens and closes it, and the group's own page is the first link inside, because `axe-core` reports a link within a `<summary>` as a serious problem.
- **Pre-paint hydration:** Inline a tiny synchronous script (< 350 B) in the `src/design-preview/` counterparts of `Head.astro` and `Homepage.astro` that reads `kubedojo-study-mode` before first paint and sets `document.documentElement.dataset.mode`, eliminating flash-of-wrong-mode. Without JS, `data-mode` stays `atlas`.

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

- Card 2 introduces a shared EN/UK UI string module (`src/design-preview/study-ui.ts`) covering mode labels, island names, discovery lines (`Beacon lit`, `Pier built`, `Whale spotted`), state badges, and reset messages.
- All Ukrainian UI copy is authored directly in Ukrainian (never machine-translated through Russian) and verified before merge by a P2 Ukrainian review seat running `verify-ukrainian` with the `sources` MCP (`verify_words`, `query_cefr_level`, `check_russian_shadow`).
- Daily Dojo links remain EN-only; `/uk/` pages omit or clearly mark EN-only Daily links without broken `/uk/daily/` targets.

---

## 10. Release Checks (G1–G6) and Verification Commands

Every build card (1a, 1b and 2–7) must satisfy **G1–G6** before landing. G1–G6 are checked on the **preview build** (the card's merge commit built with `KUBEDOJO_DESIGN_PREVIEW=1` by `.github/workflows/design-preview.yml`), each with the harnesses that exist at that head: Card 1a owes G1, G5 and G6 (its own flag and guard tests and the flag-off comparison) and adds no learner-visible change to check under G2–G4; the Budget B harness (G3) arrives with Card 1b; Card 2, which introduces the modes and themes, adds the site-wide G2 `axe-core` sweep, `tests/design-e2e.mjs`; a card adds the pages it changes to the list in that file (before it, `axe-core` ran only in `tests/daily-e2e.mjs` and `tests/timeline-render-e2e.mjs`). G6 also checks that the production build with the flag off is unchanged. The required PR check `Astro build (render + schema)` keeps building the production configuration (flag off).

| Gate | Requirement |
|---|---|
| **G1 — Zero URL Loss & Route Coherence** | `scripts/check_site_health.py --base-ref origin/main` and `scripts/quality/check_route_coherence.py` pass with 0 new errors; zero removed learner URLs; zero `?m=` query params on links. |
| **G2 — Accessibility & Theme Parity** | `axe-core` reports 0 serious/critical (and 0 target-component) violations across light + dark themes and Cloud Atlas + Kube Isles modes at 320, 360, 768, 1280, and 1440 px, 400% zoom reflow, keyboard navigation, forced-colors, and `prefers-reduced-motion: reduce`; contrast ≥ 4.5:1 text / ≥ 3.0:1 non-text & focus. |
| **G3 — Budget B Performance & Idle Hygiene** | Cumulative route additions ≤ 25 KiB gzip-9 total and ≤ 15 KiB gzip-9 script + data; shard/manifest ceilings met; 0 ms idle script/layout/paint over 10 s; `/daily/` zero analytics (`#3919`) and closed-book gate (`#4417`) intact. |
| **G4 — Visibly Distinct States & Honest Storage** | Automated test per applicable state asserts distinct label/icon/class and fails if blank or collapsed to done; no credit without confirmed storage write; storage failure alert verified; cross-tab `storage` and `astro:page-load` verified. |
| **G5 — Locale & Content Integrity** | Zero edits to lesson markdown or Zod schema; EN + UK parity via shared UI strings; new/changed Ukrainian copy verified with `verify-ukrainian` + `sources` MCP by a P2 Ukrainian seat; EN-only Daily links clean on `/uk/`. |
| **G6 — Build, Tests & Cross-Family Gate** | `npm run build`, `npm test`, `npm run lint`, `scripts/check_site_health.py --dist-only dist`, `tests/public-status-e2e.mjs`, `tests/daily-e2e.mjs`, `tests/timeline-render-e2e.mjs`, `tests/header-overflow.test.ts`, and `.venv/bin/python -m pytest` pass; exact-head cross-family `APPROVE` recorded and the five required checks on `main` green at that head (`Incident dedup gate`, `Site health link check`, `Astro build (render + schema)`, `Unit tests (vitest)`, `Unit tests (pytest)`; `main` has no merge queue today). Build and tests pass with the flag on and with it off; the card PR links the green `design-preview.yml` run for its exact head and names that run's base, head and tested merge SHA; the evidence is void when the base moves (§3). **Production unchanged:** the production build (flag off) of the card's merge commit is byte-identical, file for file under `dist/`, to the flag-off build of its first parent (`main` before the card), as compared by `design-preview.yml` (§3), with the green `push` comparison of the landed commit, showing the SHAs it compared, linked after landing; a red one means an immediate revert (§3). The only allowed differences are those of the one normalisation rule in §3; any other HTML, CSS, JS, JSON or asset difference fails G6. No card sets the flag in `deploy.yml` or changes its committed default. |

### Verification commands

- **Prototype static & browser verification** (run against `docs/design/prototype/`):
  - Contrast check across all 4 palettes (`shared.css` tokens): verify text ≥ 4.5:1, non-text/focus ≥ 3.0:1.
  - Gzip-9 budget check: `gzip -9 -c docs/design/prototype/<page>.html docs/design/prototype/shared.css docs/design/prototype/shared.js | wc -c` ≤ 25,600 bytes per page.
  - Headless Chrome + `axe-core` sweep across all 8 HTML pages × `{atlas, isles}` × `{light, dark}` × `{320, 360, 768, 1280}px`: 0 console errors, 0 page errors, 0 external network requests, 0 horizontal overflow, 0 `axe-core` violations, reduced-motion hides `#replay`, storage failure surfaces `#storage-warn` without mutating state.
- **Production verification (Cards 1–7):**
  - `npm run build` (production configuration, flag off) and `KUBEDOJO_DESIGN_PREVIEW=1 npm run build` (preview); prefer the `design-preview.yml` run to local full builds on a shared machine
  - G6 production unchanged: `node scripts/quality/design-preview-compare.mjs same <base dist> <merge dist>` on the two flag-off builds, and `… pages <flag-off dist> <flag-on dist>` for missing pages (both run by `design-preview.yml`)
  - `npm test`
  - `npm run lint`
  - On the built `dist/`, before it is replaced: the next four commands
  - `.venv/bin/python scripts/check_site_health.py --dist-only dist`
  - `node tests/public-status-e2e.mjs`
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
- Whether GitHub bills artifact storage in a public repository (§3); the after-landing run of `design-preview.yml` and the manual run of `design-preview-artifact.yml`, which can run only once Card 1a is on `main` (evidence on `#4833`).

---

## 11. Serialized Build Sequence (Cards 1–7)

Implementation is strictly serialized (`1a → 1b → 2 → 3 → 4 → 5 → 6 → pre-Card-7 reader check → 7 → owner preview review → cutover`) because `Homepage.astro`, `PageTitle.astro`, `Sidebar.astro`, and `custom.css` (and their flag-selected preview counterparts) are shared across cards. Every card renders its learner-visible change only with the flag on (§2 invariant 6) and stays under 20 files: each card is re-estimated when it is filed, and at 20 or more files it is split into serialized parts (Cards 1b, 3, 4 and 6 are at risk). Every part carries the `design-card` label and meets G1–G6, and the next card depends on the last part. Card 1 is at least two PRs (1a, 1b) because the flag and the preview workflow would take its 19 files over the ceiling:

| Card | Scope summary | Depends on | Est. owned files |
|---|---|---|---:|
| **Card 1a** | Preview flag `KUBEDOJO_DESIGN_PREVIEW` resolved in `astro.config.mjs` (committed default off, pinned by a test), `deploy.yml` restricted to `main` with a guard test against a production flag override, `.github/workflows/design-preview.yml` (flag-off comparison of two fixed commits and flag-on checks on PRs, the same comparison for landed design commits) and `.github/workflows/design-preview-artifact.yml` (flag-on `dist/` artifact of `main` on `workflow_dispatch`); build-determinism proof and artifact-storage check (§3) | `#4773` AC-01 merged + AC-03 approval | 9 |
| **Card 1b** | Course order, positional v1 shards, build-time lab truth (instead of `labTrackMap.ts` with the flag on), active Daily manifest, `LabProgress.ts` typed `Result` + undo, Budget B harness; shards, triples, manifest and corrected counts emitted only with the flag on, through flag-selected counterparts (§3), with the legacy-reader rollback test | Card 1a | 19 (v1 estimate, before the counterparts; split expected) |
| **Card 2** | Study mode shell (`Cloud Atlas` / `Kube Isles`), pre-paint `Head.astro` hydration, responsive Starlight header & `Sidebar.astro` close button, 2×2 light/dark tokens, shared EN/UK UI strings | The last split part of Card 1b | 13 |
| **Card 3** | 24-state presentation matrix across `CourseMap`, `PartList`, `PageTitle`, `Sidebar` (replacing green-only `✓`), and `study-status.ts`; sibling `aria-describedby` chips + mutation test | Card 2 | 18 |
| **Card 4** | Home resume hero (`Homepage.astro`), frozen `kubedojo-last-place` storage, and `/progress/` (`progress.mdx` + `progress-actions.ts`, through flag-selected counterparts) scoped reset controls | Card 3 | 17 |
| **Card 5** | Lesson reading, lab panel (`#kd-lab`), and inline finish (`#kd-finish`) polish with all 5 accessibility/storage guardrails | Card 4 | 11 |
| **Card 6** | Daily Dojo return path, Home due-review card, and Starlight saved-outcome hook (`D1`/`D2`), preserving zero analytics (`#3919`) and closed-book gate (`#4417`) | Card 5 | 19 |
| **Card 7** | Kube Isles deferred SVG sprite (`src/design-preview/isles.svg?no-inline`), deterministic 4-landmark archipelago across 138 parts, bounded lights/buoys, lighthouse/pier/whale cues | Card 6 + pre-Card-7 new-reader check | 13 |
| **Cutover** (not a card) | One commit flipping the committed default of `KUBEDOJO_DESIGN_PREVIEW` to on and retiring the flag-off comparison (§3), with its prepared revert; removing the flag and legacy files afterwards is filed separately | Card 7 merged with G1–G6 green, the pre-Card-7 new-reader check done on the preview build, the owner's review of the `main` preview artifact, the owner's present-tense GO recorded by claude-cto at that moment with that artifact's SHA, which is the parent of the cutover commit or is followed by an approved list of differences (§3), an independent exact-head review and green CI | 3 (`astro.config.mjs`, its pinning test, `design-preview.yml`) |

The pre-Card-7 new-reader check and the owner's review run on the preview build of `main` (the `design-preview-artifact.yml` artifact), never on the live site. The KubeDojo coordinator runs the reader check with at least one person who has not worked on the design or seen the preview; it passes when that reader, unaided and at both phone and desktop width, resumes a lesson, says which lessons are read, in progress and unread, marks a lesson read and undoes it, and opens a lab knowing that its environment restarts. Any failed task is fixed and rechecked before Card 7 starts. No lane takes the cutover step; claude-cto lands it only after recording the owner's present-tense GO.

Full issue-ready specifications (outcomes, acceptance criteria, non-goals, denominators, verify commands, and G1–G6 checks) are delivered separately to `claude-cto` as one issue body per card, regenerated from this version, for filing under `#2272`; the v1 `cards.md` is superseded.
