# Git Deep Dive 8 baseline editorial (#2278)

Independent whole-page editorial on the main bytes before the repair. Not a review of record and not a source verdict.

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google family, native AGY, high effort, read-only) |
| Task | `turn-kd-37-gdd8prep-ed1`, run nonce `0e7982a8fe7944d59964b2b21a3a037f` |
| Pinned head | `ac605f6d4ba4ad8dd694e2dc5b5cf37de86d819e` (lesson bytes equal to `main` `df356754362248be1c5153973122710d337f5960`) |
| Lesson | SHA-256 `8c2b5fb363610a161e57285896e01127e77d5ec0d67aa8eb32ff163a6ca90955`, 654 lines |
| Finished | 2026-12-08T15:20:12Z |
| Sealed reply SHA-256 | `c85b80c4de0414da17e3f528488ac9401c18e90076f21354eba7921d24d0a6db` |
| Verdict | `NEEDS_CHANGES`; D1-D8 4, 3, 2, 3, 3, 3, 3, 3 (24/40); L1-L5 3, 2, 3, 2, 2 (12/25) |

The reply below is verbatim; it contains no local paths, so nothing was redacted.

---

VERDICT: NEEDS_CHANGES

Diagnostic whole-page editorial on `src/content/docs/prerequisites/git-deep-dive/module-8-scale.md` (head `ac605f6d4`, bytes matching main `df3567543`, SHA-256 `8c2b5fb363610a161e57285896e01127e77d5ec0d67aa8eb32ff163a6ca90955`, 654 lines). Citation Gate currently **FAILS** (unsourced/undated factual figures, unpinned docs, unscoped forge/tool claims, zero `**Lesson advice.**` attribution).

## Rubric Scores

### Module Rubric (D1–D8) — Floor: every D ≥ 4, Sum ≥ 33/40

| Dimension | Score | One-line reason |
| --- | --- | --- |
| D1 Learning Outcomes | 4/5 | Five measurable Bloom's 3–5 outcomes, though Outcome 1 couples Git to K8s and Outcomes 4–5 lack hands-on practice. |
| D2 Scaffolding & Structure | 3/5 | Good macro arc, but disrupted by off-topic K8s detours, three-pass summary repetition, orphaned Cards A–E, and broken banner/next links. |
| D3 Active Learning | 2/5 | Fails all five Prediction & Transfer Card clauses: 5 verbatim duplicate cards after solutions, post-reveal "Write X" lines, robotic disclaimers. |
| D4 Real-World Connection | 3/5 | Good problem framing, but fails Citation Gate with unsourced numbers/history, unscoped LFS/SonarQube claims, and unlabeled advice. |
| D5 Assessment Alignment | 3/5 | Analysis-level quiz, but Outcomes 4–5 have zero lab tasks, LFS never tests a `.tgz` pointer, and Quiz Q3–Q7 overlap prompts/contain errors. |
| D6 Cognitive Load | 3/5 | Clear diagrams and chunking undermined by heavy repetition (BLOAT) and unexplained flags/misleading mechanics in the lab and body. |
| D7 Engagement & Motivation | 3/5 | Solid opening mental model degraded by five robotic meta-disclaimer lines, repetitive decision prose, and hype in description/next line. |
| D8 Practitioner Depth (`[MEDIUM]`) | 3/5 | Has Patterns/Decision/Mistakes sections, but contains multiple Git and Git LFS factual inaccuracies that fail practitioner scrutiny. |
| **Sum** | **24/40** | **FAIL** (below 33/40 sum and D2–D8 below 4 floor). |

### Lab Rubric (L1–L5) — Floor: every L ≥ 4, Sum ≥ 21/25

| Dimension | Score | One-line reason |
| --- | --- | --- |
| L1 Scenario-Based Design | 3/5 | Good monorepo premise, but setup fails without Git identity (exit 128), writes to cwd with no isolation/cleanup, mutates `~/.gitconfig`, and prescribes steps. |
| L2 Progressive Difficulty | 2/5 | Flat single-command steps using deprecated `init --cone`; no integration step, no Outcomes 4–5 tasks, no stretch challenge. |
| L3 Understanding Over Memorization | 3/5 | Predict/explain prompts exist, but Task 2 produces empty `ls` (no root files), Task 5 never commits a `.tgz`, and clone lab never triggers shallow failure. |
| L4 Hint & Feedback Quality | 2/5 | No tiered hints at all—jumps straight from tasks to full answers with minimal error troubleshooting. |
| L5 Transfer Potential | 2/5 | No generalization prompt or open-ended transfer challenge; appended Cards A–E only repeat earlier in-body prompts. |
| **Sum** | **12/25** | **FAIL** (below 21/25 sum and every L below 4 floor). |

---

## Scratch Exercise Execution Report

Executed in a disposable `mktemp -d` directory with a clean `HOME`, `GIT_CONFIG_NOSYSTEM=1`, `GIT_PAGER=cat`, local repositories only (no network).
- **Tool versions:** `git version 2.53.0`, `git-lfs/3.7.1 (GitHub; linux amd64; go 1.25.0)`.
- **Prerequisites Setup (L452–471), run verbatim:** **Failed with exit 128** on `git commit` (`Author identity unknown` / `fatal: unable to auto-detect email address`) and printed the default-branch hint (`master` instead of `main`). Created 42 files across `services/`, `cluster-addons/`, and `namespaces/`, and **0 root files**.
- **After adding repo-local `user.name`/`user.email` and committing:**
  - **Task 1 (`ls services/`):** Listed 20 directories (`service-1` through `service-20`).
  - **Task 2 (`git sparse-checkout init --cone`):** Exited 0; `.git/info/sparse-checkout` contained `/*` and `!/*/`. However, `ls` printed **nothing** (only `.git` existed in `ls -la`) because setup created no root files—contradicting L540 ("`ls` will likely show only files at the repository root").
  - **Tasks 3–4 (`git sparse-checkout set services/service-4 services/service-12` + `ls services/`):** Exited 0; `ls services/` returned `service-12` and `service-4`.
  - **Task 5 (`git lfs install` + `git lfs track "*.tgz"`):** Exited 0; created `.gitattributes` containing `*.tgz filter=lfs diff=lfs merge=lfs -text`. Side effect observed: bare `git lfs install` **wrote `[filter "lfs"]` to `$HOME/.gitconfig`** and installed four hooks (`post-checkout`, `post-commit`, `post-merge`, `pre-push`) in `.git/hooks/`.
  - **Task 6 (`git add .gitattributes && git commit ... && git status`):** Exited 0; clean tree (`You are in a sparse checkout with 12% of tracked files present.`).
  - **Extra verification (not in lesson):** Creating and committing `services/service-4/charts/app-1.0.tgz` stored a 3-line LFS pointer (`version https://git-lfs.github.com/spec/v1`, `oid sha256:...`, `size 21`) and appeared in `git lfs ls-files`.
- **Compare clone choices locally (L486–517), run verbatim:** Exited 0. Printed counts `1` (`shallow`) and `2` (`partial`), two `?`-prefixed missing blob OIDs before checkout (`?3367afdb...`, `?3e757656...`), `diff` showing `-old` / `+new`, and zero `?` lines after the diff. Confirmed separately that local-path clones (without `file://`) print `warning: --depth is ignored in local clones` AND `warning: --filter is ignored in local clones`, and that cloning with `--filter=blob:none` from a bare repo without `uploadpack.allowFilter` warns `filtering not recognized by server, ignoring` and transfers unfiltered objects.
- **Additional verification (`git gc` default):** Running `git gc` on a fresh repo with no commit graph created `.git/objects/info/commit-graph` automatically (`gc.writeCommitGraph` defaults to `true`).

---

## Findings

### 1. [MATERIAL] Deprecated `git sparse-checkout init --cone` taught as primary workflow and lab task (L80–93, L476, L536–540)
- **What is wrong:** The lesson teaches a two-step `git sparse-checkout init --cone` followed by `git sparse-checkout set` as "deliberately staged" (L92), makes `init --cone` Task 2 of the exercise (L476, L537), and omits how to re-enable after `disable` (L98).
- **Evidence:** `git-sparse-checkout(1)` (`COMMANDS -> init`) marks `init` as **Deprecated** ("behaves like `set` with no specified paths. May be removed in the future") and explains that calling `init` before `set` needlessly deletes tracked and ignored files and has poor performance/UI. `set` enables sparse checkout directly, and cone mode is already the default (`--cone` is unnecessary). `disable` turns off `core.sparseCheckout`; re-enabling uses `git sparse-checkout set <dirs>`.
- **Fix:** Replace `git sparse-checkout init --cone` throughout the body and exercise with `git sparse-checkout set <dirs>` (or `git clone --sparse` followed by `git sparse-checkout set`). Briefly note that `init` is deprecated if learners encounter it in older scripts.

### 2. [MATERIAL] Combining partial clone and sparse checkout omits `--sparse` / `--no-checkout` (L177; also Quiz Q1 L409–412)
- **What is wrong:** L177 states: "If the job clones bloblessly and then sparsely checks out only one service, the runner avoids old file payloads and avoids materializing unrelated service directories." Quiz Q1 (L409–412) similarly recommends `git clone --filter=tree:0 <url>` for linting only `manifests/` without mentioning `--sparse`.
- **Evidence:** `git-clone(1)` (`--filter`, `--sparse`): running `git clone --filter=blob:none <url>` (or `--filter=tree:0 <url>`) *without* `--sparse` or `--no-checkout` immediately runs checkout for the entire `HEAD` tree, triggering lazy fetches of **all current blobs** across every service before `git sparse-checkout set` runs.
- **Fix:** Teach `git clone --filter=blob:none --sparse <url>` (or `--no-checkout`) followed by `git sparse-checkout set <dir>` so checkout fetches blobs only for the selected cone. Update Quiz Q1 to combine `--sparse` with the clone filter and explicitly contrast `--filter=tree:0` against `--depth 1`.

### 3. [MATERIAL] `git gc` vs `git commit-graph` premise contradicts Git defaults; maintenance and `gc` mechanics overstated/incomplete (L326–359, L436)
- **What is wrong:**
  1. Pause #6 (L343–350) and Quiz Q6 (L436) contrast running `git gc` alone against adding `git commit-graph write --reachable`, implying `git gc` does not write a commit-graph file.
  2. L326 says `git gc` "prunes unreachable objects when safe" without stating the 2-week grace period, and L333 presents `--aggressive` as simply "(takes longer, optimizes better)".
  3. L354 omits what `git maintenance start` actually changes (`maintenance.strategy=incremental`, `maintenance.auto=false`, global `maintenance.repo`, task schedules, and disabling `gc`).
- **Evidence:** `git-gc(1)` specifies `gc.writeCommitGraph` defaults to `true` (confirmed by our scratch run: `git gc` created `.git/objects/info/commit-graph` automatically); `gc.pruneExpire` defaults to `2 weeks ago`; `--aggressive` passes `-f` (`--no-reuse-delta`) and is for one-off cleanup (e.g., suboptimal mass-imports), not routine optimization. `git-commit-graph(1)` notes `write` is a no-op with a warning if `core.commitGraph=false`, and `--changed-paths` adds Bloom filters for path-scoped logs. `git-maintenance(1)` (`start`/`register`) documents the `incremental` schedule (`commit-graph` and `prefetch` hourly, `loose-objects` and `incremental-repack` daily, `gc` disabled), global config registration, `maintenance.auto=false`, and `stop`/`unregister`.
- **Fix:** Rewrite L343–350 and Quiz Q6 to reflect that `git gc` writes the commit-graph by default (`gc.writeCommitGraph=true`) and explain when explicit `git commit-graph write --reachable --changed-paths` or incremental `git maintenance` is used instead of a full `git gc`. State the 2-week prune grace period, narrow `--aggressive` to match `git-gc(1)`, and document exact `git maintenance start`/`stop` behavior.

### 4. [MATERIAL] `git lfs migrate import --include="*.tgz"` fails to rewrite already-pushed history (L399, L426)
- **What is wrong:** Common Mistakes (L399) and Quiz Q4 (L426) tell the learner to fix binaries *already pushed to repository history* by running `git lfs migrate import --include="*.tgz"`.
- **Evidence:** `git-lfs-migrate(1)` (`EXAMPLES -> Migrate unpushed commits` and `INCLUDE AND EXCLUDE REFERENCES`): on a non-bare repository, `git lfs migrate import` **only migrates unpushed commits** (excluding commits reachable from remote refs) by default. Rewriting already-pushed history requires `--everything` or explicit `--include-ref=<ref>` (or `--no-rewrite` if migrating forward without rewriting history).
- **Fix:** Show `--everything` (or `--include-ref=refs/heads/main`) for already-pushed history, explain the default unpushed-only scope, and mention `--no-rewrite` as the non-rewriting alternative.

### 5. [MATERIAL] `push.recurseSubmodules check` falsely described as automatic pushing; submodule table overstates cloning requirement (L302, L304, L400)
- **What is wrong:** L400 claims: "Configure Git to push submodules automatically with `git config push.recurseSubmodules check` or `on-demand`". Also L302 says submodule cloning "Requires extra `--recurse-submodules` flag", and L304 unconditionally attributes detached HEAD to submodules.
- **Evidence:** `git-push(1)` (`--recurse-submodules=(check|on-demand|only|no)`): `check` does **not** push submodules—it verifies that changed submodule commits exist on a remote and **aborts** the push if missing; only `on-demand` pushes changed submodules automatically. `git-submodule(1)` shows `git submodule update --init --recursive` works after an ordinary clone (and `submodule.recurse=true` automates it), and detached HEAD is the default `checkout` update mode rather than inescapable.
- **Fix:** Distinguish `check` (refuses the superproject push if submodule commits are unpushed) from `on-demand` (pushes changed submodules automatically). Soften L302/L304 in the comparison table to match `git-submodule(1)`.

### 6. [MATERIAL] Mechanically confused `git commit -a` sparse-checkout prompt (L104–111, L585–592)
- **What is wrong:** Pause #1 (L104) and Card A (L585) ask whether `git commit -a` will "accidentally commit changes that someone else made to `services/inventory-api` after you pulled." After a pull, upstream changes are already committed in `HEAD`; `git commit -a` would never re-commit pulled changes even without sparse checkout.
- **Evidence:** `git-sparse-checkout(1)` (`DESCRIPTION`): the actual subtle behavior of `git commit -a` in a sparse checkout is that it **will not record hidden paths outside the sparse-checkout cone as deleted** (because Git marks them with `skip-worktree`).
- **Fix:** Reframe the prediction around why `git commit -a` does *not* treat unmaterialized directories outside the cone as deletions (and what happens when a merge hits a conflict outside the cone, per `git-sparse-checkout(1)` `reapply`).

### 7. [MATERIAL] Cone-mode file inclusion and non-cone fallback behavior understated (L77, L402)
- **What is wrong:** L77 states that specifying `services/payment-gateway` includes root-level files, "the immediate parent directories needed to reach the cone", and everything recursively under `services/payment-gateway`. L402 says manual complex patterns in cone mode create "rules Git cannot optimize cleanly."
- **Evidence:** `git-sparse-checkout(1)` (`INTERNALS — CONE MODE HANDLING` & `CONE PATTERN SET`): cone mode materializes **all files immediately under every ancestor directory** (e.g., all files directly inside `services/`, not just empty parent directories), in addition to root files and the target cone recursively. If `.git/info/sparse-checkout` contains patterns that do not match the cone pattern set, Git warns and **falls back to non-cone behavior** (`core.sparseCheckoutCone=false`) regardless of config.
- **Fix:** State explicitly that files directly inside ancestor directories (`services/*`) are also included, and explain Git's warning and silent fallback to non-cone matching when `.git/info/sparse-checkout` is hand-edited with arbitrary patterns.

### 8. [MATERIAL] `git subtree` called "native"; `--filter=tree:0` and `Shallow Clone` diagram imprecisions (L139, L168–173, L272, L292–294)
- **What is wrong:**
  1. L272 calls submodules and subtrees "two native inclusion models", contradicting L293 (`git subtree` is a `contrib/` script that may be absent on minimal installs) and conflating `contrib/subtree` with Git's built-in `subtree` merge strategy (`git merge -s subtree`).
  2. L171 comments that `--filter=tree:0` omits "all historical file contents AND historical directory structures", whereas `git-rev-list(1)` states `tree:0` omits **all** trees and blobs (including `HEAD`'s, which checkout then lazily fetches unless `--no-checkout` is used).
  3. L139 Mermaid node `Shallow Clone -->|Downloads 1 Commit|` generalizes `--depth 1` to all shallow clones, omitting arbitrary `--depth <n>`, `--shallow-since`, `--shallow-exclude`, and `--depth` implying `--single-branch` (`git-clone(1)`).
- **Fix:** Describe `git submodule` as core Git and `git subtree` as a widely shipped `contrib/` command distinct from `git merge -s subtree`. Clarify `--filter=tree:0` omits all trees and blobs during initial fetch (with checkout fetching the checked-out commit's tree/blobs on demand), and label the diagram node `Shallow Clone (--depth 1)`.

### 9. [MATERIAL] Git LFS `install` side effects, inaccurate "130 bytes" pointer claim, and unscoped LFS server/quota/auth claims (L202–229, L244, L370, L565, L644–645)
- **What is wrong:**
  1. L229 omits that `git lfs install` without `--local` writes `[filter "lfs"]` to **global `~/.gitconfig`** and installs four hooks (`pre-push`, `post-checkout`, `post-commit`, `post-merge`) when run inside a repository (`git-lfs-install(1)` and scratch run).
  2. L207 and L211 state `(130 bytes)` / `130b pointer`, and L202 says `50MB` while L207 says `size 52428800` (50 MiB). The exact 3-line pointer shown in L207 (`version ...\noid sha256:<64 hex>\nsize 52428800\n`) is **133 bytes** (our 21-byte test file produced a 127-byte pointer); pointer byte length varies with the decimal length of `size`.
  3. L223, L244, and L370 make generic claims about LFS endpoints, authentication failures, quotas, and retention without scoping them to a specific forge's docs (e.g., GitHub Docs / GitLab Docs) or citing the Git LFS specification at a release tag.
- **Fix:** Explain `git lfs install` vs `git lfs install --local` (and hook installation), remove the hardcoded "130 bytes" figure (describe the three canonical pointer keys and approximate ~130-byte size from the tagged spec, reconciling 50 MiB vs 50 MB), scope forge quota/auth behavior to cited forge documentation (or the tagged Git LFS Batch API spec), and pin `git-lfs` source links to a release tag (e.g., `v3.7.1`).

### 10. [MATERIAL] Unsourced/undated numbers and history claims; off-topic and inaccurate "Zero-Byte Commits" trivia; unpinned Sources (L115, L264, L390–393, L401, L639–650)
- **What is wrong:**
  1. L390 ("more than 1.2 million commits and roughly 90,000 tracked files") has no source and no `as of YYYY-MM` snapshot date (`durable-vendor-content.md` §2–3).
  2. L391 (GitHub 2015 LFS announcement and "machine learning datasets" rationale) has no source citation.
  3. L392 ("The 2GB Limit") states an unsourced threshold with no technical or forge citation.
  4. L393 ("Zero-Byte Commits": `git commit --allow-empty`) is irrelevant to the module's outcomes, is factually inaccurate (an empty commit still writes a non-zero commit object—it has an unchanged tree, not zero bytes), and states an unsourced CI usage claim whereas `git-commit(1)` says `--allow-empty` is primarily for foreign SCM interface scripts.
  5. L115 ("30,000 tracked files", "several seconds") and L264 ("2GB PostgreSQL database dump") use non-canonical `Exercise scenario:` labels instead of `Hypothetical scenario:` (unlike L28), and L115 presents an unsourced latency threshold instead of `git-sparse-checkout(1)`'s `O(N*M)` complexity.
  6. L401 cites **SonarQube** shallow-clone behavior with no source.
  7. L639–650 `## Sources` pins none of the Git docs to a release tag (e.g., `v2.56.1`) and links moving branches (`blob/main/docs/spec.md`, `blob/master/contrib/subtree/git-subtree.adoc`).
- **Fix:** Cut L393 ("Zero-Byte Commits"). Either source and date-stamp L390–392 (or replace with verified, outcome-serving facts from tagged Git/Git LFS docs). Replace `Exercise scenario:` with `Hypothetical scenario:` (and drop the invented "30,000 files / several seconds" threshold in favor of `O(N*M)` matching). Generalize or source SonarQube on L401. Pin every Git and Git LFS source URL to an explicit release tag (matching `module-7-remotes-prs.md`).

### 11. [MATERIAL] Operational advice and trade-offs lack `**Lesson advice.**` labels throughout (L117, L190, L244, L266–268, L297, L305, L318–320, L360–387, L395–405, L411–441)
- **What is wrong:** Zero occurrences of `**Lesson advice.**` appear in the file. Extensive engineering practices (published team cones, CI comments, LFS vs artifact registries, LFS review checksums, dependency ownership, incident runbooks, Patterns & Anti-Patterns, Decision Framework, Common Mistakes fixes, quiz guidance) are stated in the same declarative voice as Git manual facts.
- **Evidence:** Sibling upgraded lessons (e.g., `src/content/docs/prerequisites/git-deep-dive/module-7-remotes-prs.md`) prefix all practice/tradeoff recommendations with `**Lesson advice.**` and title the Common Mistakes third column `Lesson advice`.
- **Fix:** Explicitly mark practice and trade-off recommendations with `**Lesson advice.**` (and rename the Common Mistakes third column to `Lesson advice`), separating tool-documented behavior from editorial engineering guidance.

### 12. [MATERIAL] Monorepo Hands-On Exercise fails on clean setup, lacks isolation/cleanup, mutates `~/.gitconfig`, fails stated outputs, and misses Outcomes 4–5 and L4/L5 support (L446–481, L525–583, L630–637)
- **What is wrong:**
  1. **Broken on clean env:** Setup (L452–471) omits repo-local `user.name`/`user.email` and `init.defaultBranch=main`; our scratch run failed at `git commit` with **exit 128**.
  2. **Not isolated & no cleanup:** Writes `k8s-monorepo-sim` into the caller's cwd, does not unset `GIT_DIR` / `GIT_WORK_TREE` / etc., runs bare `git lfs install` (mutating `$HOME/.gitconfig`), and provides no `### Cleanup` block.
  3. **Stated output never occurs:** Setup creates zero root files, so Task 2 (`ls` after sparse init) prints nothing instead of "only files at the repository root" (L540).
  4. **LFS never verified in action:** Task 5/6 stops at `.gitattributes` without creating/committing a `.tgz` under `services/service-4/charts/` and inspecting the stored pointer (`git show HEAD:...` / `git lfs ls-files`).
  5. **Coverage & lab pedagogy gaps:** Zero hands-on tasks for Outcomes 4 (submodules/subtrees) and 5 (`git gc`/`commit-graph`/`maintenance`); no tiered hints (L4); no generalization/transfer challenge (L5).
- **Fix:** Isolate the exercise in a `mktemp -d` lab directory with `unset GIT_DIR ...`, repo-local Git identity, `-c init.defaultBranch=main`, at least one root file (e.g., `README.md`) and one file under `services/` (to prove cone-mode ancestor inclusion), `git lfs install --local`, a task that commits a dummy `.tgz` and inspects the pointer blob, brief local tasks or checks covering Outcomes 4–5 (e.g., local bare submodule/subtree or `git gc`/`commit-graph verify`), tiered hints before solutions, a transfer challenge, and an explicit `### Cleanup` command block.

### 13. [MATERIAL] `Compare clone choices locally` leaves key commands/flags unexplained and skips proving two stated claims (L482–522)
- **What is wrong:**
  1. Uses `uploadpack.allowFilter`, `--no-checkout`, `rev-list --objects --missing=print`, `rev-parse --absolute-git-dir`, `env -i`, and `GIT_CONFIG_GLOBAL=/dev/null` without explaining them before the block (UNDER-EXPLANATION).
  2. L519 claims "the shallow clone lacks `HEAD~1`, so it cannot make this historical comparison," but the script **never runs** `git -C shallow diff HEAD~1 HEAD -- policy.txt` (or `rev-parse HEAD~1`) to show the actual error.
  3. Because `rev-list --objects --missing=print HEAD` is run before `checkout` and after `diff`, but **not between `checkout` and `diff`**, learners never observe that `checkout` fetches only `HEAD`'s blob while `diff HEAD~1 HEAD` lazily fetches `HEAD~1`'s blob.
- **Fix:** Briefly explain `uploadpack.allowFilter`, `--no-checkout`, and `rev-list --objects --missing=print` before the block; add a check showing `shallow` failing on `HEAD~1`; and print `--missing=print` once more right after `checkout` (before `diff`) so both lazy fetches are visible.

### 14. [MATERIAL] Severe Prediction & Transfer Card and in-body prompt violations (all 5 clauses of D3 failed) plus Quiz overlap (L104–113, L155–165, L179–188, L253–262, L307–316, L343–352, L419–442, L585–628)
- **What is wrong:**
  1. **Clause 1:** Cards A–E (L585–628) have no dedicated heading and no opening sentence naming the learning outcome or exercise task they practice.
  2. **Clause 2:** All five cards (A–E) are **verbatim duplicates** of the first five in-body `Pause and predict` prompts (L104→A, L155→B, L179→C, L253→D, L307→E). Quiz Q3, Q5, Q6, and Q7 also heavily duplicate those same scenarios.
  3. **Clause 3:** Every in-body prompt (L113, L164, L188, L262, L316, L352) places its "Write X before you continue" instruction **after** the `</details>` reveal. Cards A–E are declarative statements with no question/task telling the learner what to predict.
  4. **Clause 4:** Count is **5 cards** (exceeds the 0–4 cap) and placement is inside `### Solutions and Success Criteria` *after* the Task 1–6 solutions (must come after exercise tasks and *before* solutions and success criteria).
  5. **Clause 5:** Lines 113, 188, 262, 316, and 352 contain bare disclaimer transition lines ("The next paragraph is about... It does not...").
- **Fix:** Delete all five duplicate Cards A–E (or replace with ≤4 genuinely new transfer cards under a dedicated heading placed *between* the exercise tasks and solutions/success criteria, with clear prompt questions). Delete all post-reveal "Write X before you continue" lines and all five meta-disclaimer sentences; keep any response instruction *before* `<details>`. Deduplicate Quiz Q3/Q5/Q6/Q7 so quiz scenarios test distinct transfer conditions rather than repeating in-body prompts.

### 15. [MATERIAL] Unnecessary Kubernetes detours and heavy prose repetition (BLOAT) (L32, L98, L175, L364–387, L450)
- **What is wrong:**
  1. L32 ("Kubernetes examples assume version 1.35+ behavior, and any runnable Kubernetes command should use the full `kubectl` binary name..."), L98 ("Kubernetes 1.35+ field convention"), L175 (an entire paragraph on `kubectl apply` vs aliases that admits "This habit is not a Git optimization"), and L450 ("targets Kubernetes 1.35+ clusters") are unnecessary detours in a Git prerequisite lesson containing zero runnable `kubectl` commands. (L32/L175 also conflict with `.claude/rules/module-quality.md`'s `k` alias convention, though neither rule belongs in a Git lesson.)
  2. `## Patterns & Anti-Patterns` (L364–373) and `## Decision Framework` (L374–387) restate the same five tool-to-pressure mappings three times in consecutive paragraphs (L376, L380, L384).
- **Fix:** Cut L175 and the K8s 1.35+ / `kubectl` boilerplate in L32, L98, and L450 (keeping plain manifest directory names as illustrative monorepo paths). Consolidate L364–387 into one crisp decision table plus concise, non-repetitive `**Lesson advice.**` patterns/anti-patterns.

### 16. [MATERIAL] Frontmatter, banner metadata, and Next Module line defects (L1–12, L652–654)
- **What is wrong:**
  1. **Next Module (L654):** Paraphrases Module 9 ("Ready to stop doing things manually? Learn how to force compliance and automate conflict resolution in...") instead of a plain title-and-route link, AND truncates Module 9's actual title (`Module 9: Automation and Customization — Hooks and Rerere`).
  2. **Banner Prerequisites (L12):** `Previous module in Git Deep Dive (Module 7)` lacks a link and full title to Module 7 and fails to list required local tools (`Bash`, `Git`, `git-lfs`, no network/hosting account).
  3. **Banner Time (L10):** `90–120 minutes (long-form read + hands-on exercise)` omits that it is a planning estimate (compare `index.md` L30 and `module-7-remotes-prs.md` L12).
  4. **Frontmatter Description (L3):** Hype phrasing ("Master advanced Git techniques") that omits submodules/subtrees and repository maintenance.
- **Fix:**
  - Next Module: `[Module 9: Automation and Customization — Hooks and Rerere](../module-9-hooks-rerere/)`.
  - Prerequisites: `[Module 7: Professional Collaboration — Remotes and PRs](../module-7-remotes-prs/). The exercise uses Bash, Git, and Git LFS locally; it needs no network access and no hosting account.`
  - Time: `90–120 minutes (planning estimate for reading, practice, and quiz)`.
  - Description: concrete, outcome-aligned summary covering sparse checkout, partial/shallow clones, Git LFS, submodules/subtrees, and Git maintenance.

### 17. [NIT] Minor technical precision, runnable-example, and consistency polish (L1–7, L194, L247, L519)
- **What is wrong:**
  1. Frontmatter (L1–7) omits `slug: prerequisites/git-deep-dive/module-8-scale` (present in `module-7-remotes-prs.md` and `module-9-hooks-rerere.md`).
  2. L194 attributes Git's text compression to "line-oriented changes", whereas packfile delta compression operates on byte sequences (still compressing compressed archives poorly due to high entropy).
  3. L247 (`cp ~/Downloads/monitoring-chart-v2.tgz charts/`) assumes a desktop `~/Downloads` file and existing `charts/` directory; mark the snippet illustrative or generate a local sample file.
  4. L519 says direct local paths ignore `--depth`, omitting that direct local paths also ignore `--filter` (confirmed in our scratch run: `warning: --filter is ignored in local clones; use file:// instead.`).
- **Fix:** Add the `slug:` key, tighten L194's wording to delta compression on uncompressed text vs pre-compressed binaries, clarify L247 as illustrative, and note on L519 that local-path clones ignore both `--depth` and `--filter`.

---

## What Is Good and Should Be Kept

- **Core unifying mental model (L28–32):** Framing scale problems as five distinct pressure points (working tree, history depth, object transfer, binary payloads, local database) before introducing commands is strong pedagogy and worth preserving.
- **Three Mermaid diagrams (L42–75, L134–146, L198–221):** Clear visual structure that complements the prose well; keep them as protected visual assets and only fix the minor accuracy details (`Shallow Clone (--depth 1)`, pointer byte size / MiB label).
- **Local bare-repo partial-vs-shallow fixture design (L486–517):** Using `env -i`, `GIT_CONFIG_NOSYSTEM=1`, `GIT_CONFIG_GLOBAL=/dev/null`, `unset GIT_DIR ...`, `uploadpack.allowFilter true`, and `file://` to test `--depth=1` vs `--filter=blob:none` completely offline is an excellent pattern—extend this same isolation and cleanup discipline to the main exercise.
- **Correct `.gitattributes` verification (L634):** Checking the exact generated line `*.tgz filter=lfs diff=lfs merge=lfs -text` matches `git-lfs track` output verbatim; pair it with committing a sample `.tgz` and inspecting the pointer blob.
- **Honest caveats on server filter support (L153) and measurement over fixed speedup percentages (L348):** Both match observed Git behavior (`warning: filtering not recognized by server, ignoring`) and solid engineering practice.
