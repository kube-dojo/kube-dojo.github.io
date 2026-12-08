# Git Deep Dive 8 final editorial (#2278)

Independent whole-page editorials on the repaired bytes. Not a review of record and not a source verdict. Each reply is verbatim; none contains local paths, so nothing was redacted.

## Call 1 (ed3): NEEDS_CHANGES

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google family, native AGY, high effort, read-only) |
| Task | `turn-kd-37-gdd8prep-ed3`, run nonce `456da830acf34c6783fa2fd9e050d86a` |
| Pinned head | `711d559f976b02e6c74527dc33c15ccab93468ad` |
| Lesson SHA-256 | `5145b6ea8286687cf67ac5abfa5a4e71831f681fca244f0b930fd924d103f1e1` (629 lines) |
| Finished | 2026-12-08T15:46:41Z |
| Sealed reply SHA-256 | `d9ad69bdb882dba209891ead295a4a89ebcd321602b03e52e32066feddcb5b46` |
| Verdict | `NEEDS_CHANGES`; D1-D8 5, 4, 3, 4, 4, 5, 4, 3 (32/40); L1-L5 4, 4, 5, 4, 4 (21/25) |

---

VERDICT: NEEDS_CHANGES

Independent whole-page editorial on `src/content/docs/prerequisites/git-deep-dive/module-8-scale.md` at head `711d559f976b02e6c74527dc33c15ccab93468ad` (629 lines, SHA-256 `5145b6ea8286687cf67ac5abfa5a4e71831f681fca244f0b930fd924d103f1e1`). Citation Gate passes (pinned Git `v2.56.1` and Git LFS `v3.8.1` sources, labelled hypotheticals, no invented figures), and the rebuilt lab passes 71/71 statements and all L1–L5 floors. Four material editorial/technical issues remain before the source round: a non-existent Git option (`git maintenance run --scheduled`, L263), a misleading command-output description (`git rev-list --objects --missing=print`, L298), direct quiz/prediction duplication (Pause #6 vs Quiz Q6; Pause #3 vs Quiz Q5), and five unlabelled advice sentences.

## Rubric Scores

### Module Rubric (D1–D8) — Floor: every D >= 4, Sum >= 33/40

| Dimension | Score | One-line reason |
| --- | --- | --- |
| D1 Learning Outcomes | 5/5 | Five measurable Bloom's 3–5 outcomes (`Implement`, `Compare`, `Configure`, `Evaluate`, `Diagnose`), aligned with teaching, Tasks 1–5, and Quiz Q1–Q6. |
| D2 Scaffolding & Structure | 4/5 | Clear progression from the five-weight mental model through each mechanism, Decision Framework, and unified lab, with clean links to Modules 7 and 9. |
| D3 Active Learning | 3/5 | Six well-placed in-body predictions and interactive lab checks, but fails D3 Clause 2 due to Pause #6/Quiz Q6 duplication and Pause #3/Quiz Q5 overlap. |
| D4 Real-World Connection | 4/5 | Passes Citation Gate with pinned upstream docs, labelled hypotheticals, and concrete trade-offs; a few operational recommendations still lack `**Lesson advice.**`. |
| D5 Assessment Alignment | 4/5 | Every stated outcome is practised in Tasks 1–5 and assessed in Quiz Q1–Q6 with explanatory answers; held back by Q5/Q6 overlap with in-body prompts. |
| D6 Cognitive Load | 5/5 | Concise five-weight framing, three focused diagrams integrated with prose, non-repetitive tables, and clear command/flag explanations before every exercise block. |
| D7 Engagement & Motivation | 4/5 | Direct, authoritative, well-paced prose with zero hype, zero meta-disclaimers, and purposeful signposting throughout. |
| D8 Practitioner Depth (`[MEDIUM]`) | 3/5 | Strong decision table and failure-mode coverage, but contains two verifiable command/output errors (`git maintenance run --scheduled` at L263; `rev-list --missing=print` at L298). |
| **Sum** | **32/40** | **FAIL** (below 33/40 sum; D3 and D8 below the >= 4 floor). |

### Lab Rubric (L1–L5) — Floor: every L >= 4, Sum >= 21/25

| Dimension | Score | One-line reason |
| --- | --- | --- |
| L1 Scenario-Based Design | 4/5 | Cohesive local monorepo scenario with goal-driven tasks, full environment isolation (`mktemp -d`, unset Git env vars, `--local` LFS), and clean teardown. |
| L2 Progressive Difficulty | 4/5 | Smooth progression from sparse checkout to shallow/partial lazy fetches, LFS inside the sparse repo, submodule init, `git gc`/commit-graph, and transfer challenge. |
| L3 Understanding Over Memorization | 5/5 | Learners predict commit/missing-object transitions (`22` → `1` → `0`), verify hidden paths with `ls-tree`, inspect raw LFS pointers, and verify commit-graph creation. |
| L4 Hint & Feedback Quality | 4/5 | Every task has a goal, a targeted conceptual/command hint before the collapsed solution, and a `Check your result` explanation matching sibling Module 7. |
| L5 Transfer Potential | 4/5 | Closes with an open-ended `### Transfer challenge` mapping a learner's own slow Git command onto the five weights and Decision Framework, with a self-check. |
| **Sum** | **21/25** | **PASS** (every L >= 4 and sum >= 21/25). |

## Lab Run Result and Tool Versions

- **Tool versions:** `git version 2.53.0`, `git-lfs/3.7.1 (GitHub; linux amd64; go 1.25.0)`, `GNU bash, version 5.3.9(1)-release (x86_64-pc-linux-gnu)`.
- **Command:** `env -i PATH=/usr/bin:/bin HOME=<scratch>/home TMPDIR=<scratch>/tmp python3 -I scripts/labs/lab_proof.py run scripts/labs/proofs/gdd-8-scale.json <scratch>/lab` (note: passing a writable `TMPDIR` inside `env -i` was required in this read-only sandbox so `mktemp -d` in Block 1 could create `$lab_root`; without `TMPDIR` in `env -i`, `mktemp -d` exited 1).
- **Result:** **PASS** — exit 0, 9/9 required blocks, 71/71 statements passed in 1s, all `expect_output` and `verify` checks passed, and the practice directory was removed cleanly. Local repositories only; no network used.

## Baseline Findings 1–17 Disposition

1. **Resolved.** Body and Task 1 use `git clone --sparse` and `git sparse-checkout set`; L77 quotes the Git 2.56.1 manual's deprecation of `init`.
2. **Resolved.** L131 and Quiz Q1 (L316) combine `--filter=...` with `--sparse` followed by `git sparse-checkout set` (verified in a scratch repo).
3. **Partly resolved.** `gc.writeCommitGraph` default `true`, `--aggressive` manual warning, and Task 5 commit-graph verification are fixed, but L263 introduces the invalid flag `git maintenance run --scheduled` and omits `pack-refs` weekly from `incremental` (New Finding 1).
4. **Resolved.** L192, Common Mistakes L304, and Quiz Q4 (L334) state the default unpushed/checked-out-branch scope and use `--everything` or `--include-ref` (verified in a scratch repo).
5. **Resolved.** L209 and L305 accurately distinguish `check` (refuses push) from `on-demand` (pushes changed submodules), and the table (L227) and detached-HEAD note (L209) match `git-submodule(1)`.
6. **Resolved.** Pause #1 (L81–88) clearly asks whether `git commit -a` deletes a pulled change outside the cone and cites the manual's rule.
7. **Resolved.** L36 states cone mode includes all files under the named directory, files directly inside each parent directory, and top-level files; L36 and L307 state `O(N*M)` non-cone matching.
8. **Resolved.** L217 describes `git subtree` as maintained in `contrib/subtree`; L103 accurately defines `tree:<depth>` (verified for `tree:0..3` in a scratch repo); L108 labels the diagram node `Shallow clone, --depth=1`.
9. **Resolved.** L180 matches `git-lfs-install(1)` (Task 3 uses `--local`), L148–156 use the v3.8.1 spec format and `< 1024 bytes` limit, the 130-byte / 50 MB / unscoped server claims are cut, and sources are pinned to `v3.8.1`.
10. **Resolved.** Unsourced numbers, history, SonarQube, and empty-commit trivia are cut; hypotheticals are labelled `**Hypothetical scenario.**`; all `## Sources` links are pinned to Git `v2.56.1` and Git LFS `v3.8.1`.
11. **Partly resolved.** Fifteen guidance items and the Common Mistakes column carry `Lesson advice`, but five operational advice sentences remain unlabelled at L140, L190, L275, L316, and L346 (New Finding 4).
12. **Resolved.** Exercise runs cleanly in an isolated `mktemp -d` directory with local identities, `README.md`, `git lfs install --local`, `.tgz` pointer inspection, Tasks 1–5 covering all five outcomes, hints, checks, Cleanup, and a Transfer challenge.
13. **Partly resolved.** `uploadpack.allowFilter`, `--no-checkout`, and `rev-list --objects --missing=print` are explained before use, and missing counts are shown after checkout (`1`) and diff (`0`); however, Task 2's learner commands still never run a check on `shallow` to show `HEAD~1` failing directly (verified only in the proof JSON; New Finding 6).
14. **Partly resolved.** Cards A–E, post-reveal `Write X` lines, and transition disclaimers are removed, but Pause #6 (L270–277) and Quiz Q6 (L344–348) duplicate the exact same decision, and Pause #3 (L135–142) heavily overlaps Quiz Q5 (L338–342) (New Finding 3).
15. **Resolved.** Kubernetes version/`kubectl` detours and duplicate Patterns/Decision prose are cut and consolidated into one Decision Framework table.
16. **Resolved.** Description covers all five outcomes without hype, time is a labelled planning estimate, Prerequisites links Module 7 by full title, and Next Module is a clean title-and-route link to Module 9 (local exercise tools are stated at L352–354 rather than L12; New Finding 7).
17. **Resolved (except intentional `slug:` omission).** Delta wording and `~/Downloads` are cut, and L120 notes local clones ignore both `--depth` and `--filter`; `slug:` was intentionally omitted since the filename has no dots and the route is unchanged.

## Guidance Approval

- GDD8-G01 (L90): APPROVED
- GDD8-G02 (L133): APPROVED
- GDD8-G03 (L203): APPROVED
- GDD8-G04 (L236): APPROVED
- GDD8-G05 (L240): APPROVED
- GDD8-G06 (L279): APPROVED
- GDD8-G07 (L283–292): APPROVED
- GDD8-G08 (L304): APPROVED
- GDD8-G09 (L305): APPROVED
- GDD8-G10 (L306): APPROVED
- GDD8-G11 (L307): APPROVED
- GDD8-G12 (L308): APPROVED
- GDD8-G13 (L309): APPROVED
- GDD8-G14 (L310): APPROVED
- GDD8-G15 (L340): APPROVED

Approved guidance IDs: `GDD8-G01, GDD8-G02, GDD8-G03, GDD8-G04, GDD8-G05, GDD8-G06, GDD8-G07, GDD8-G08, GDD8-G09, GDD8-G10, GDD8-G11, GDD8-G12, GDD8-G13, GDD8-G14, GDD8-G15`.

## New Findings

### 1. [MATERIAL] Non-existent `git maintenance run --scheduled` flag and incomplete `incremental` schedule (L263)
- **Lines:** L263.
- **Evidence:** L263 states that `git maintenance start` "asks the system scheduler to run `git maintenance run --scheduled` every hour" and that `maintenance.strategy=incremental` "schedules `commit-graph` and `prefetch` hourly and `loose-objects` and `incremental-repack` daily, and it disables `gc`."
  - Running `git maintenance run --scheduled` on Git 2.53.0 fails with exit 129: `error: unknown option 'scheduled'`. The implemented CLI option (`git maintenance run -h` and `git` binary strings) is `--schedule=<frequency>` (`hourly`, `daily`, `weekly`), and `git maintenance start` installs hourly, daily, and weekly schedules rather than only an hourly `--scheduled` invocation. Even though Git's `git-maintenance.adoc` `start` paragraph historically carried the `--scheduled` typo, putting a failing command in backticks misleads learners who run it.
  - Under `maintenance.strategy=incremental`, `GIT_TRACE=1 git maintenance run --schedule=weekly` also executes `git pack-refs --all --prune` (`pack-refs` weekly), and `git maintenance start` sets `maintenance.auto=false` locally (verified in a scratch repo).
- **Fix:** Replace `` `git maintenance run --scheduled` every hour `` with `` `git maintenance run --schedule=<frequency>` on hourly, daily and weekly schedules `` (or describe the scheduled background runs without the invalid flag), and mention `pack-refs` weekly alongside the hourly and daily `incremental` tasks.

### 2. [MATERIAL] Misleading output claim for `git rev-list --objects --missing=print` (L298)
- **Lines:** L298.
- **Evidence:** L298 (`Did You Know?`) states: "`git rev-list --objects --missing=print` lists the objects a partial clone has not downloaded yet, each prefixed with `?`."
  - Verified in a scratch repository: (1) invoking `git rev-list --objects --missing=print` without a revision argument (such as `HEAD` or `--all`) outputs nothing (`0` bytes); (2) invoking `git rev-list --objects --missing=print HEAD` lists **all** objects reachable from `HEAD` (present objects without a prefix, and missing objects prefixed with `?`), not only the missing objects. Task 2 (L421, L429) states this accurately and pipes through `grep '^?'` to filter to missing objects.
- **Fix:** Rewrite L298 to match L421: "`git rev-list --objects --missing=print HEAD` lists every object reachable from `HEAD` and prefixes each object a partial clone has not downloaded yet with `?` (so filtering for leading `?` isolates the missing ones)."

### 3. [MATERIAL] Quiz/prediction duplication violating D3 Clause 2 (L135–142 vs L338–342; L270–277 vs L344–348)
- **Lines:** L135–142, L270–277, L338–342, L344–348.
- **Evidence:**
  1. **Pause #6 (L270–277) and Quiz Q6 (L344–348)** pose the exact same decision under equivalent conditions: a long-lived clone with many loose objects where the learner considers `git gc` followed by `git commit-graph write --reachable`, and both answers give the same core reasoning (`git gc` packs loose objects and writes the commit-graph because `gc.writeCommitGraph` defaults to `true`, so drop the second command). Quiz Q6 adds only a one-sentence mention of `git maintenance start` that the question did not ask about. This directly violates `docs/quality-rubric.md` D3 Clause 2.
  2. **Pause #3 (L135–142) and Quiz Q5 (L338–342)** also overlap heavily: both ask which clone shape to use for a history-reading job, both reject `--depth=1` in favour of a blobless partial clone, and both tell the learner to watch/measure how many old blobs it fetches. In Q5 specifically, a release-notes job that reads only tags and merge bases reads commits and tags rather than file contents, so advising to "measure how many old blobs the job fetches" is a carryover from Pause #3's file-scanning scenario rather than a fresh analysis of commit/tag-only history queries.
- **Fix:** Replace Quiz Q6 with a distinct Outcome 5 scenario (for example, evaluating `git gc --aggressive` versus `git maintenance start`, or explaining why `prefetch` does not move `refs/remotes/*` branches). Differentiate Quiz Q5 from Pause #3 (for example, testing why `--depth=1` breaks tag/merge-base lookups and noting that a job reading only commit/tag metadata can use a partial clone without fetching historical file blobs, or testing offline/unshallow constraints).

### 4. [MATERIAL] Unlabelled operational advice in body, predictions, and quiz answers (L140, L190, L275, L316, L346)
- **Lines:** L140, L190, L275, L316, L346 (and minor imperative on L77).
- **Evidence:** The lesson labels editorial practice recommendations with `**Lesson advice.**` in 15 places (including Pause #5 at L236, Decision Framework at L283, Common Mistakes at L302–310, and Quiz Q5 at L340), yet omits the label on parallel operational recommendations elsewhere:
  - L190: `Commit .gitattributes with or before the first matching file, because the rule is part of the repository...` — this is the exact imperative recommendation classified as `Lesson advice` (`GDD8-G13`) at L309.
  - L140 (Pause #3): `Watch how many blobs it fetches: if the scanner reads most old versions, a full clone may finish sooner than many on-demand fetches.` — unlabelled operational guidance (contrast with L236 and L340).
  - L275 (Pause #6): `Measure the slow command before and after, because the gain depends on the repository and the command.` — same measurement guidance labelled `**Lesson advice.**` at L283/L292.
  - L316 (Quiz Q1) and L346 (Quiz Q6): give operational testing/maintenance recommendations without `**Lesson advice.**` (inconsistent with Quiz Q5 at L340).
- **Fix:** Prefix each operational recommendation at L140, L190, L275, L316, and L346 (or its replacement) with `**Lesson advice.**` (or rewrite L190 in purely descriptive terms stating what happens when `.gitattributes` is omitted, leaving the imperative advice to `GDD8-G03`/`GDD8-G13`), and register any new guidance claims in the source-round seed.

### 5. [NIT] `git lfs ls-files` `*` meaning slightly imprecise (L502)
- **Lines:** L502.
- **Evidence:** L502 says "`git lfs ls-files` lists the archive with `*`, which means the full object is present locally." Per `git-lfs-ls-files(1)` ("An asterisk (`*`) after the OID indicates a full object, a minus (`-`) indicates an LFS pointer") and verified in a scratch repo, `*` specifically reflects the **working-tree file**, not `.git/lfs/objects/`: replacing the working-tree file with a pointer while leaving `.git/lfs/objects/` intact produces `-`, while removing `.git/lfs/objects/` while keeping the real file in the working tree still produces `*`.
- **Fix:** Reword to: "`git lfs ls-files` lists the archive with `*`, which means the working tree holds the full object rather than a pointer."

### 6. [NIT] `tree:0` checkout phrasing omits trees, and Task 2 never shows `shallow` failing on `HEAD~1` (L103, L452–463)
- **Lines:** L103, L452–463.
- **Evidence:**
  1. Immediately after introducing `--filter=tree:0` ("omits every tree and blob"), L103 says "A checkout still needs the current files, so Git fetches those blobs during the checkout." For `--filter=tree:0`, checkout fetches the current commit's **trees and blobs** (verified in a scratch repo).
  2. L463 states "The shallow clone has no `HEAD~1` and cannot show this diff." While `scripts/labs/proofs/gdd-8-scale.json` verifies `! git -C shallow rev-parse --verify -q HEAD~1`, the learner's Task 2 solution (L451–456) never runs a command on `shallow`, so the learner never observes that failure directly.
- **Fix:** On L103, write "so Git fetches the needed trees and blobs during the checkout." Optionally add a safe learner-visible check in Task 2 (such as `git -C shallow rev-parse --verify HEAD~1 || echo 'no HEAD~1'`).

### 7. [NIT] Exercise tool prerequisites absent from top banner (L12)
- **Lines:** L12 (compare L352–354 and `src/content/docs/prerequisites/git-deep-dive/module-7-remotes-prs.md` L14).
- **Evidence:** The top `Prerequisites` banner links Module 7 cleanly but omits the local tool requirements (`Bash, Git and Git LFS`, no network/hosting account), which appear only at L352–354.
- **Fix:** Optionally add `The exercise uses Bash, Git and Git LFS locally; it needs no network access and no hosting account.` to L12 for consistency with Module 7.


## Call 2 (ed4): APPROVE

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google family, native AGY, high effort, read-only) |
| Task | `turn-kd-37-gdd8prep-ed4`, run nonce `afc02c0bab0742e3883e35f4bf190bc8` |
| Pinned head | `3da07ecaeb841e7b6005d9af8dd8ac2a7641851e` |
| Lesson SHA-256 | `a942bff3fdbf0d158606b0cb15de3e0ae9da3b3b5feb2a61ff8dd645ae0f8fda` (630 lines) |
| Finished | 2026-12-08T15:56:56Z |
| Sealed reply SHA-256 | `8b2217240637ddf885197605ed0008acc51609abf7cbbf678ebdfaeb9e0bb727` |
| Verdict | `APPROVE`; D1-D8 5, 5, 4, 5, 5, 4, 4, 5 (37/40); L1-L5 5, 4, 5, 4, 4 (22/25) |

---

VERDICT: APPROVE

Whole-page editorial review of `src/content/docs/prerequisites/git-deep-dive/module-8-scale.md` at head `3da07ecaeb841e7b6005d9af8dd8ac2a7641851e` (630 lines, SHA-256 `a942bff3fdbf0d158606b0cb15de3e0ae9da3b3b5feb2a61ff8dd645ae0f8fda`). Citation Gate passes (pinned Git `v2.56.1` and Git LFS `v3.8.1` sources, labelled hypothetical scenarios, all operational advice visibly labelled `**Lesson advice.**`). Zero MATERIAL findings; 3 minor NITs noted below.

## Module Rubric (D1–D8) — Floor: each ≥ 4, Sum ≥ 33/40

| Dimension | Score | One-line reason |
| --- | --- | --- |
| D1 Learning Outcomes | 5/5 | Five measurable Bloom's 3–5 outcomes (`Implement`, `Compare`, `Configure`, `Evaluate`, `Diagnose`), each taught, practised in Tasks 1–5, and assessed. |
| D2 Scaffolding & Structure | 5/5 | Unifying five-weights mental model introduces working tree, clones, LFS, external repos, and maintenance in logical order with clean bridges and worked examples. |
| D3 Active Learning | 4/5 | Six distinct in-body `Pause and predict` prompts satisfy all 5 Prediction & Transfer Card clauses alongside goal-first tasks and a transfer challenge; Pause #3 is slightly terse on "what would you watch?". |
| D4 Real-World Connection | 5/5 | Grounded failure modes (`uploadpack.allowFilter`, local-path clone warnings, `protocol.file.allow`, `.gitattributes`, `push.recurseSubmodules`), pinned sources, and clear separation of manual facts from `**Lesson advice.**`. |
| D5 Assessment Alignment | 5/5 | All five outcomes are tested across six non-overlapping analysis/evaluation quiz questions and five hands-on tasks with state-level verification. |
| D6 Cognitive Load | 4/5 | Well-chunked sections, three inline-labelled Mermaid diagrams, pre-block flag explanations, and no repetition; minor wording slip on L436 and omitted weekly `pack-refs` on L263 keep it at 4. |
| D7 Engagement & Motivation | 4/5 | Clear, respectful, authoritative prose anchored to real engineering trade-offs with no hype, emojis, or meta-disclaimers. |
| D8 Practitioner Depth (`[MEDIUM]`) | 5/5 | Explains why before how across cone vs non-cone `O(N*M)`, `blob:none`/`tree:0`/`--depth`, LFS pointers/migration, submodule vs subtree, and `gc`/`commit-graph`/`maintenance` defaults, with an actionable Decision Framework and Common Mistakes table. |
| **Sum** | **37/40** | **PASS** (every dimension ≥ 4, sum ≥ 33/40). |

## Lab Rubric (L1–L5) — Floor: each ≥ 4, Sum ≥ 21/25

| Dimension | Score | One-line reason |
| --- | --- | --- |
| L1 Scenario-Based Design | 5/5 | Realistic 20-service monorepo across 8 isolated local repositories (`mktemp -d`, unset Git local env vars, `GIT_CONFIG_NOSYSTEM=1`, `GIT_CONFIG_GLOBAL=/dev/null`, `git lfs install --local`, cleanup block) with goal-first tasks. |
| L2 Progressive Difficulty | 4/5 | Smooth progression from single-repo sparse checkout through clone comparisons, LFS pointers, submodules, database compaction, and open-ended transfer; tasks stay independent rather than combining into one capstone step. |
| L3 Understanding Over Memorization | 5/5 | Proves underlying repository state (`ls-tree` hidden path, missing-object count `22` → `1` → `0`, shallow missing `HEAD~1`, raw LFS pointer blob via `cat-file`, empty `vendor/shared`, `count-objects` + `commit-graph`) alongside prediction prompts. |
| L4 Hint & Feedback Quality | 4/5 | Consistent Goal → Hint → collapsed Solution → Check your result flow with concrete expected outputs; minor L436 command-order wording slip keeps it at 4. |
| L5 Transfer Potential | 4/5 | Dedicated `### Transfer challenge` with `Self-check` asks learners to diagnose their own slow Git command, map it to one of the five weights, pick a Decision Framework change, and measure before and after. |
| **Sum** | **22/25** | **PASS** (every dimension ≥ 4, sum ≥ 21/25). |

## Lab Proof Run & Tool Versions

- **Command:** `env -i PATH=/usr/bin:/bin HOME=<scratch-home> TMPDIR=<scratch-tmp> python3 -I scripts/labs/lab_proof.py run scripts/labs/proofs/gdd-8-scale.json <empty-lab-dir>` (note: `TMPDIR` was supplied because `env -i` without `TMPDIR` cannot create temporary directories in a read-only default temp path in this sandbox).
- **Tool versions:** `git version 2.53.0`, `git-lfs/3.7.1 (GitHub; linux amd64; go 1.25.0)`, `GNU bash, version 5.3.9(1)-release`.
- **Result:** **PASS** — 9/9 required blocks, 72/72 statements finished, exit code `0`, runtime `1s`. All expected outputs and verification checks matched (`2`, `README.md`, `services/service-12`/`service-4`, `services/service-7/app.yaml`, shallow `1` / partial `2`, missing counts `22` → `1` → `0`, `shallow: no HEAD~1`, `.gitattributes` line, LFS pointer `< 1024` bytes, `*` in `git lfs ls-files`, empty then populated `vendor/shared/policy.yaml`, `count: 49` → `count: 0` / `packs: 1` + `commit-graph verify`, and `practice directory removed`).

## Baseline Findings (1–17) and ED3 Findings (ED3-1 to ED3-7)

- **Baseline 1:** Resolved — body and Task 1 use `git clone --sparse` and `git sparse-checkout set`; L77 quotes the manual's deprecation of `init`.
- **Baseline 2:** Resolved — L131 and Quiz Q1 (L316) pair `--filter=...` with `--sparse` before `git sparse-checkout set` (verified in scratch repo for both `blob:none` and `tree:0`).
- **Baseline 3:** Resolved — L246 states `gc.writeCommitGraph` defaults to true, Pause #6 (L270–277) and Task 5 (L554–582) match that default, L255 quotes the `--aggressive` warning, and L263 details `git maintenance start` and the `incremental` strategy.
- **Baseline 4:** Resolved — L192, Common Mistakes (L304), and Quiz Q4 (L334) explain the unpushed-only default of `git lfs migrate import` and use `--everything` or `--include-ref` for pushed history.
- **Baseline 5:** Resolved — L209 and L305 distinguish `push.recurseSubmodules=check` (refuses push) from `on-demand` (pushes submodule first); L209 and L227 accurately state `git submodule update --init` and detached `HEAD` as the default update mode.
- **Baseline 6:** Resolved — Pause #1 (L81–88) correctly frames `git commit -a` not recording paths outside the sparse checkout as deleted.
- **Baseline 7:** Resolved — L36 states cone mode includes files directly inside each parent directory plus top-level files, and quotes the `O(N*M)` non-cone cost.
- **Baseline 8:** Resolved — L217 identifies `git subtree` as maintained in `contrib/subtree`; L103 states `--filter=tree:0` omits every tree and blob until needed; L108 labels the diagram node `Shallow clone, --depth=1`.
- **Baseline 9:** Resolved — L180 covers `git lfs install` vs `--local`, L148–156 follow the v3.8.1 pointer spec (`< 1024` bytes), the 130-byte/50 MB figures and unscoped forge quota/auth claims are removed, and Task 3 uses `--local`.
- **Baseline 10:** Resolved — unsourced Linux kernel figures, 2015 LFS history, 2 GB limit, zero-byte commits, 30,000-file/2 GB scenarios, and SonarQube are cut; three manual-backed Did You Know items remain and all 12 Sources (L615–626) pin `v2.56.1` or `v3.8.1`.
- **Baseline 11:** Resolved — all 16 advice spans carry visible `**Lesson advice.**` labels or sit under the `Lesson advice` column in Common Mistakes.
- **Baseline 12:** Resolved — Setup (L361–382) isolates Git env vars, config, identity, and temp directory; Tasks 1–5 cover all five outcomes with Goal/Hint/Solution/Check; Cleanup (L584–591) and Transfer challenge (L593–602) are present.
- **Baseline 13:** Resolved — L358 and L421 explain `uploadpack.allowFilter`, `--no-checkout`, and `rev-list --objects --missing=print`; Task 2 shows missing counts `22` → `1` → `0` and verifies shallow `HEAD~1` absence.
- **Baseline 14:** Resolved — duplicate Cards A–E, post-reveal "Write X" lines, and transition disclaimers are removed; the 6 in-body predictions and 6 quiz questions are distinct and compliant with all 5 clauses.
- **Baseline 15:** Resolved — Kubernetes 1.35+/`kubectl` detours and duplicate Patterns/Decision prose are removed, leaving one concise Decision Framework table.
- **Baseline 16:** Resolved — description (L3) covers all five outcomes, Time (L10) is labelled a planning estimate, Prerequisites (L12) links Module 7 by full title, and Next Module (L630) is a clean title-and-route link to Module 9.
- **Baseline 17:** Resolved — delta-compression wording and `~/Downloads` snippet are cut, and L120/L310 state local-path clones ignore both `--depth` and `--filter` (frontmatter `slug:` intentionally omitted per repair record because the route is unchanged).
- **ED3-1 (MATERIAL):** Resolved — L263 now uses the valid `git maintenance run --schedule=<frequency>` option (verified against `git maintenance run --help`) with accurate hourly/daily/weekly scheduler wording (see NIT 2 on weekly `pack-refs`).
- **ED3-2 (MATERIAL):** Resolved — L298 accurately describes `git rev-list --objects --missing=print HEAD` as listing objects reachable from `HEAD` and prefixing each un-downloaded partial-clone object with `?`.
- **ED3-3 (MATERIAL):** Resolved — Quiz Q6 (L344–348) now tests `git gc --aggressive` vs `git maintenance start` (distinct from Pause #6 L270–277), and Quiz Q5 (L338–342) tests commit/tag-only release notes (distinct from Pause #3 L135–142 reading file contents across 6 months).
- **ED3-4 (MATERIAL):** Resolved — all six formerly unlabelled advice spots (L77, L140, L190, L275, L316, L346) are either labelled `**Lesson advice.**` (L346) or rewritten descriptively as tool behavior (L77, L140, L190, L275, L316); no unlabelled advice remains.
- **ED3-5 (NIT):** Resolved — L503 explains that `*` after the object ID in `git lfs ls-files` marks a full object rather than a pointer (matching `git lfs help ls-files`).
- **ED3-6 (NIT):** Resolved — L103 states that checkout fetches the trees and blobs it needs (confirmed for `tree:0` in scratch testing), and Task 2 (L430) explicitly checks `git -C shallow rev-parse --verify -q 'HEAD~1' || echo 'shallow: no HEAD~1'` (see NIT 1 on L436 wording).
- **ED3-7 (NIT):** Declined as noted — the first block is frozen with `docs/content-upgrade/reviews/2026-12-08-git-deep-dive-module-8-metadata.md`, and L354 clearly states the required local tools (`Bash`, `Git`, `Git LFS`).

## Guidance Approval

- **GDD8-G01** (L90): `APPROVED` — visibly labelled, sound cone-mode guidance, all 4 premises accurate.
- **GDD8-G02** (L133): `APPROVED` — visibly labelled, sound per-job clone-shape guidance, all 4 premises accurate.
- **GDD8-G03** (L203): `APPROVED` — visibly labelled, sound LFS pre-commit/registry/review guidance, both premises accurate.
- **GDD8-G04** (L236): `APPROVED` — visibly labelled, sound subtree-vs-submodule trade-off advice, both premises accurate.
- **GDD8-G05** (L240): `APPROVED` — visibly labelled, sound dependency-update ownership advice, both premises accurate.
- **GDD8-G06** (L279): `APPROVED` — visibly labelled, sound symptom-first diagnosis guidance, all 4 premises accurate.
- **GDD8-G07** (L283–292): `APPROVED` — visibly labelled above the Decision Framework table, sound incremental measurement advice, all 7 premises accurate.
- **GDD8-G08** (L304): `APPROVED` — labelled via `Lesson advice` column, sound pushed-history LFS migration advice, both premises accurate.
- **GDD8-G09** (L305): `APPROVED` — labelled via `Lesson advice` column, sound `push.recurseSubmodules` advice, all 3 premises accurate.
- **GDD8-G10** (L306): `APPROVED` — labelled via `Lesson advice` column, sound partial-over-shallow advice for history-reading jobs, both premises accurate.
- **GDD8-G11** (L307): `APPROVED` — labelled via `Lesson advice` column, sound cone-mode command advice, both premises accurate.
- **GDD8-G12** (L308): `APPROVED` — labelled via `Lesson advice` column, sound access-control advice, premise accurate.
- **GDD8-G13** (L309): `APPROVED` — labelled via `Lesson advice` column, sound `.gitattributes` commit advice, both premises accurate.
- **GDD8-G14** (L310): `APPROVED` — labelled via `Lesson advice` column, sound `file://` URL advice, premise verified verbatim in scratch testing.
- **GDD8-G15** (L340): `APPROVED` — visibly labelled, sound advice declining `--depth=1` for tag/merge-base release notes, all 3 premises verified in scratch testing.
- **GDD8-G16** (L346): `APPROVED` — visibly labelled right before the recommendation, sound advice preferring `git maintenance start` over weekly `git gc --aggressive`, all 3 premises verified.

Approved IDs: `GDD8-G01`, `GDD8-G02`, `GDD8-G03`, `GDD8-G04`, `GDD8-G05`, `GDD8-G06`, `GDD8-G07`, `GDD8-G08`, `GDD8-G09`, `GDD8-G10`, `GDD8-G11`, `GDD8-G12`, `GDD8-G13`, `GDD8-G14`, `GDD8-G15`, `GDD8-G16`.

## New Findings

1. **[NIT] Stale "The last command" reference in Task 2 prediction reveal (L429–430, L436)**
   - **Evidence:** In Task 2's first block, L429 (`git -C partial rev-list --objects --missing=print HEAD | grep '^?' | wc -l`) prints `22` and L430 (`git -C shallow rev-parse --verify -q 'HEAD~1' || echo 'shallow: no HEAD~1'`) is the last command, printing `shallow: no HEAD~1` (confirmed in the `lab_proof.py` run, Block 3 statements 6 and 7). L436 still refers to the `22` count as "The last command counts the objects the partial clone has not downloaded: `22`". All four printed results are accurate and the lab passes, so this is a minor residual wording slip from appending L430.
   - **Fix:** Replace "The last command counts..." on L436 with "The `rev-list` pipeline counts..." (or swap L429 and L430).

2. **[NIT] Weekly `pack-refs` task omitted from `incremental` schedule list (L263)**
   - **Evidence:** L263 introduces "hourly, daily and weekly runs of `git maintenance run --schedule=<frequency>`", then lists the `incremental` strategy's tasks as "`commit-graph` and `prefetch` hourly, `loose-objects` and `incremental-repack` daily, and `gc` disabled", omitting what runs weekly. Running `GIT_TRACE=1 git maintenance run --schedule=weekly` in a scratch repo registered with `maintenance.strategy=incremental` ran `git pack-refs --all --prune` as the weekly task. Every stated task and frequency on L263 is accurate (it does not claim "only"), so this is an omission nit.
   - **Fix:** Optionally add "`pack-refs` weekly" after "`loose-objects` and `incremental-repack` daily" to close the reference to weekly runs.

3. **[NIT] Pause #3 reveal leaves the "what would you watch?" clause implicit (L135, L140)**
   - **Evidence:** L135 asks "Which clone shape would you test first, and what would you watch?", while L140 states "A depth-one shallow clone lacks the history the scanner reads. A blobless partial clone keeps all commits and trees and fetches old file contents on demand when the scanner reads them." The technical answer is accurate, and the on-demand fetch mechanism is stated, though the second half of the question ("what would you watch") is only implied rather than named explicitly (e.g., how many old blobs are fetched and whether the remote stays reachable).
   - **Fix:** Optionally align L135 to ask what the partial clone keeps and fetches on demand, or add one descriptive clause on L140 noting that on-demand fetches grow with the number of historical blobs read and require remote access.


## Call 3 (ed5): APPROVE

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google family, native AGY, high effort, read-only) |
| Task | `turn-kd-37-gdd8prep-ed5`, run nonce `97179ca571c24ad0b07a27ded45c4d46` |
| Pinned head | `fef528157463b64919a07bb3968ca1dd568ea940` |
| Lesson SHA-256 | `a2ba9fdc5af60eefdcb4d74bb54b946f97e96a635fa5b1d43ab14fce1ad47983` (630 lines) |
| Finished | 2026-12-08T16:06:26Z |
| Sealed reply SHA-256 | `fbc8e8a324b2f38d1a5a47deb9127b0ff4de29028b1907aab1a556e66a9ce226` |
| Verdict | `APPROVE`; D1-D8 5, 5, 4, 4, 5, 5, 4, 5 (37/40); L1-L5 4, 4, 5, 4, 4 (21/25) |

---

VERDICT: APPROVE

Whole-page read-only editorial on `src/content/docs/prerequisites/git-deep-dive/module-8-scale.md` at head `fef528157463b64919a07bb3968ca1dd568ea940` (630 lines, SHA-256 `a2ba9fdc5af60eefdcb4d74bb54b946f97e96a635fa5b1d43ab14fce1ad47983`). Citation Gate **PASSES** (pinned Git `v2.56.1` and Git LFS `v3.8.1` sources, labelled hypotheticals, all 16 engineering recommendations visibly marked as lesson advice).

## Rubric Scores

### Module Rubric (D1–D8) — Floor: every D >= 4, Sum >= 33/40

| Dimension | Score | One-line reason |
| --- | --- | --- |
| D1 Learning Outcomes | 5/5 | Five measurable Bloom's 3–5 action-verb outcomes (Implement, Compare, Configure, Evaluate, Diagnose), every one taught, practised in Tasks 1–5, and assessed in the quiz. |
| D2 Scaffolding & Structure | 5/5 | Unifying five-weights mental model flows cleanly from working tree to clone transfer, binary storage, repo inclusion, maintenance, and decision framework with zero bloat or detours. |
| D3 Active Learning | 4/5 | Six distinct in-body `Pause and predict` prompts, two in-exercise predictions, goal-first tasks, and a transfer challenge; satisfies all D3 clauses cleanly with zero duplicate cards. |
| D4 Real-World Connection | 4/5 | Passes Citation Gate; ties every feature to concrete failure modes and operational caveats (server filter support, online fetches, history rewrites, submodule pushes) with labelled advice. |
| D5 Assessment Alignment | 5/5 | All five outcomes are tested by analysis/evaluation-level Quiz Q1–Q6 (no overlap with in-body prompts) and Tasks 1–5 with exact-output checks and success criteria. |
| D6 Cognitive Load | 5/5 | Clean chunking, three accurate inline-labelled Mermaid diagrams, flags explained before use (`uploadpack.allowFilter`, `--no-checkout`, `--missing=print`, `protocol.file.allow=always`), and zero repetition. |
| D7 Engagement & Motivation | 4/5 | Clear, authoritative, well-paced prose with concrete examples, zero hype or meta-disclaimers, and three concise manual-backed `Did You Know?` items. |
| D8 Practitioner Depth (`[MEDIUM]`) | 5/5 | Theory before mechanics throughout, exact Git v2.56.1 / Git LFS v3.8.1 semantics, submodule-vs-subtree table, labelled Decision Framework, and seven accurate Common Mistakes rows. |
| **Sum** | **37/40** | **PASS** (all dimensions >= 4; sum >= 33/40). |

### Lab Rubric (L1–L5) — Floor: every L >= 4, Sum >= 21/25

| Dimension | Score | One-line reason |
| --- | --- | --- |
| L1 Scenario-Based Design | 4/5 | Cohesive offline 20-service monorepo across eight isolated local repositories in `mktemp -d` with clean env setup, local identities, goal-first tasks, and full cleanup. |
| L2 Progressive Difficulty | 4/5 | Smooth progression across five layered tasks (sparse cone, shallow vs partial lazy fetches, repo-local LFS pointer, submodule init, `git gc` + commit-graph) ending in a transfer challenge. |
| L3 Understanding Over Memorization | 5/5 | Learners predict commit counts, missing-object drops (`22 -> 1 -> 0`), absent `HEAD~1`, and empty submodule directories, verifying internals with `ls-tree`, `rev-list`, `cat-file`, and `count-objects`. |
| L4 Hint & Feedback Quality | 4/5 | Every task separates a concise `<details>Hint</details>` from `<details>Solution</details>` and `<details>Check your result</details>` with exact expected outputs and concise rationale. |
| L5 Transfer Potential | 4/5 | Ends with `### Transfer challenge` and a self-check applying the five-weights diagnosis and Decision Framework to the learner's own repository with before/after measurement. |
| **Sum** | **21/25** | **PASS** (all dimensions >= 4; sum >= 21/25). |

## Lab Run Result and Verification

- **Command:** `env -i PATH=/usr/bin:/bin HOME=<scratch_home> TMPDIR=<scratch_home> python3 -I scripts/labs/lab_proof.py run scripts/labs/proofs/gdd-8-scale.json <run_dir>` from the repository root, using only local repositories and no network. (An initial run without `TMPDIR` exited 1 at `mktemp -d` because `/tmp` is non-writable in this read-only sandbox; passing a writable `TMPDIR` ran the full suite cleanly.)
- **Tool versions:** `git version 2.53.0`, `git-lfs/3.7.1 (GitHub; linux amd64; go 1.25.0)`, `GNU bash, version 5.3.9(1)-release (x86_64-pc-linux-gnu)`.
- **Result:** **PASS** — 9/9 required blocks, 72/72 statements finished, lab shell exit 0, proof SHA-256 `ea64803aba2c1bb6f8817f332711a857f6ced7844c05eb8daf73dfd1a90019bb`, run time 1s.
- **Output and claim checks:** Every Setup check (`2`, `git-lfs/...`), Task 1 check (`README.md`, `services/service-12` / `services/service-4`, `service-12` / `service-4`, `services/service-7/app.yaml`), Task 2 prediction reveal (`1`, `2`, `22`, `shallow: no HEAD~1`) and result check (`1`, `-replicas: 1`/`+replicas: 3`, `0`), Task 3 check (`*.tgz filter=lfs diff=lfs merge=lfs -text`, `version`/`oid sha256:`/`size` pointer, `*` in `git lfs ls-files`, empty `git status --short`), Task 4 check (empty `ls -A`, then `policy.yaml`), Task 5 check (`count: 49` -> `count: 0`, `packs: 1`, `commit-graph present`), and Cleanup (`practice directory removed`) matches the observed command output verbatim. Independent scratch-repo checks also confirmed `git log -p` on an LFS-tracked file prints pointer diffs (`oid`/`size`), `git clone --filter=blob:none --sparse` plus `sparse-checkout set` fetches blobs only for top-level, parent-directory, and cone files, `--filter=tree:0` omits trees/blobs until checkout, local path clones print the exact `--depth` and `--filter` warnings, a server with `uploadpack.allowFilter=false` prints `filtering not recognized by server, ignoring`, `git maintenance run -h` accepts `--schedule <frequency>`, and `git lfs ls-files --help` defines `*` as a full object and `-` as a pointer. `git status --short --branch` confirms the checkout stayed clean.

## Baseline, ED3, and ED4 Disposition

### Baseline Findings (1–17)
1. **Resolved:** `git clone --sparse` and `git sparse-checkout set` are taught in the body (L65–75) and practised in Task 1 (L388–408); L77 notes `init` is deprecated per the Git 2.56.1 manual.
2. **Resolved:** L131 and Quiz Q1 (L316) pair `--filter=blob:none` / `--filter=tree:0` with `--sparse` before `git sparse-checkout set`.
3. **Resolved:** L246 and Pause 6 (L270–277) state `gc.writeCommitGraph` defaults to true, L255 quotes the `--aggressive` warning, L263 details `git maintenance start` registration and `incremental` tasks, Quiz Q6 (L344–348) replaces the old premise, and Task 5 verifies the commit-graph after `git gc`.
4. **Resolved:** L192, Common Mistakes (L304), and Quiz Q4 (L334) state the unpushed-only default of `git lfs migrate import` and use `--everything` or `--include-ref`.
5. **Resolved:** L209 and L305 distinguish `push.recurseSubmodules=check` (refuses push) from `on-demand` (pushes submodule first); L227 and L209 accurately state submodule clone/update and default detached-`HEAD` behaviour.
6. **Resolved:** Pause 1 (L81–88) correctly tests why `git commit -a` does not record hidden paths outside the sparse checkout as deleted.
7. **Resolved:** L36 states cone mode includes all files under the named directory, files immediately inside each parent directory, and top-level files, and cites the manual's `O(N*M)` non-cone cost.
8. **Resolved:** L217 identifies `git subtree` as maintained in `contrib/subtree`, L103 accurately describes `--filter=tree:0`, and the Mermaid node (L108) is labelled `Shallow clone, --depth=1`.
9. **Resolved:** L180 distinguishes global `git lfs install` from `--local` (used in Task 3), L148–156 uses the v3.8.1 spec's `< 1024 bytes` rule without hardcoded 130-byte/50 MB numbers, and unscoped forge/quota/auth claims are cut.
10. **Resolved:** Unsourced figures/history/trivia (Linux kernel stats, LFS history, 2 GB limit, zero-byte commits, 30,000-file/2 GB scenarios, SonarQube) are cut; three manual-backed `Did You Know?` items remain (L296–298) and `## Sources` (L615–626) pins Git `v2.56.1` and Git LFS `v3.8.1`.
11. **Resolved:** All 16 advice items carry `**Lesson advice.**` or sit under the `Lesson advice` column of Common Mistakes; no unlabelled advice remains.
12. **Resolved:** Setup isolates in `mktemp -d` with unset Git local env vars, disabled global/system config, local identities, and root `README.md`; Tasks 1–5 cover all five outcomes (including `--local` LFS + `.tgz` pointer, submodule init, `git gc` + commit-graph) with hints, solutions, checks, Cleanup, and a Transfer challenge.
13. **Resolved:** `uploadpack.allowFilter` (L358), `--no-checkout` and `--missing=print` (L421) are explained before use; Task 2 proves `shallow` lacks `HEAD~1` (L430) and shows missing counts drop `22 -> 1 -> 0` across checkout and diff (L429, L454, L456).
14. **Resolved:** Duplicate Cards A–E, post-reveal "Write X" lines, and transition disclaimers are removed; six distinct in-body `Pause and predict` prompts precede `<details>` reveals, and Quiz Q1–Q6 test distinct scenarios.
15. **Resolved:** Off-topic Kubernetes 1.35+ / `kubectl` boilerplate is cut, and Patterns & Anti-Patterns plus repetitive decision paragraphs are consolidated into one Decision Framework table (L283–292).
16. **Resolved:** Frontmatter description (L3) matches all five outcomes, Time (L10) is labelled as a planning estimate, Prerequisites (L12) links Module 7 by title, and Next Module (L630) is a plain title-and-route link to Module 9.
17. **Resolved (with `slug` reasonably declined):** `~/Downloads` and line-oriented delta wording are cut, L120/L310 cover local `--depth` and `--filter` warnings, and omitting `slug:` preserves the exact route `prerequisites/git-deep-dive/module-8-scale`.

### ED3 Findings (ED3-1 to ED3-7)
- **ED3-1 (MATERIAL):** Resolved — L263 now states `git maintenance run --schedule=<frequency>` and accurately lists the `incremental` strategy schedule from the manual.
- **ED3-2 (MATERIAL):** Resolved — L298 accurately states `git rev-list --objects --missing=print HEAD` lists objects reachable from `HEAD` and prefixes missing objects with `?`.
- **ED3-3 (MATERIAL):** Resolved — Pause 6 (L270–277, `git gc` writing commit-graph) and Quiz Q6 (L344–348, `--aggressive` vs `git maintenance start`) are distinct; Pause 3 (L135–142, 6-month file-content scan fetching old blobs) and Quiz Q5 (L338–342, tag/merge-base release notes needing no old blobs) test distinct conditions.
- **ED3-4 (MATERIAL):** Resolved — every former unlabelled advice line has been labelled with `**Lesson advice.**`, rewritten descriptively, or cut; no unlabelled advice remains.
- **ED3-5 (NIT):** Resolved — L503 accurately explains that `*` in `git lfs ls-files` marks a full object rather than a pointer.
- **ED3-6 (NIT):** Resolved — L103 states `tree:0` checkout fetches the trees and blobs it needs, and Task 2 (L430, L436) demonstrates the shallow clone's missing `HEAD~1`.
- **ED3-7 (NIT):** Declined acceptably — the frontmatter/banner block is frozen in `docs/content-upgrade/reviews/2026-12-08-git-deep-dive-module-8-metadata.md`, and the exercise intro (L354) states Bash, Git, and Git LFS clearly.

### ED4 Findings (ED4-1 to ED4-3)
- **ED4-1:** Resolved — Task 2's prediction reveal (L436) now accurately describes what the `rev-list` pipeline (`22`, 21 newest blobs plus 1 older `service-7` blob) and the last command (`shallow: no HEAD~1`) print.
- **ED4-2:** Declined acceptably — L263 explicitly quotes the v2.56.1 manual's `incremental` schedule list (`commit-graph` and `prefetch` hourly, `loose-objects` and `incremental-repack` daily, `gc` disabled), which does not list `pack-refs`.
- **ED4-3:** Resolved — Pause 3 (L135) now explicitly asks both which clone shape to test first and what it still fetches from the remote during the scan, matching the reveal (L140).

## Guidance Approval

- **GDD8-G01 (L90):** APPROVED — sound cone-mode workflow advice, visibly labelled `**Lesson advice.**`, premises P1–P4 match `git-sparse-checkout(1)`.
- **GDD8-G02 (L133):** APPROVED — sound job-scoped clone-shape advice, visibly labelled `**Lesson advice.**`, premises P1–P4 match `git-clone(1)`, `rev-list-options`, and partial-clone design notes.
- **GDD8-G03 (L203):** APPROVED — sound pre-commit LFS / artifact-registry / PR-checksum advice, visibly labelled `**Lesson advice.**`, premises P1–P2 match `git-lfs-migrate(1)` and the v3.8.1 pointer spec.
- **GDD8-G04 (L236):** APPROVED — sound subtree-vs-submodule selection advice, visibly labelled `**Lesson advice.**`, premises P1–P2 match `git-subtree(1)` and `git-submodule(1)`.
- **GDD8-G05 (L240):** APPROVED — sound dependency-update ownership advice, visibly labelled `**Lesson advice.**`, premises P1–P2 match `git-submodule(1)` and `git-subtree(1)`.
- **GDD8-G06 (L279):** APPROVED — sound symptom-first diagnosis advice, visibly labelled `**Lesson advice.**`, premises P1–P4 accurately match sparse checkout, commit-graph, partial clone, and LFS smudge mechanics.
- **GDD8-G07 (L283–292):** APPROVED — sound measure-first Decision Framework advice, visibly labelled `**Lesson advice.**`, premises P1–P7 accurately reflect the respective Git and Git LFS manuals.
- **GDD8-G08 (L304):** APPROVED — sound post-push LFS migration recovery advice under the `Lesson advice` column, premises P1–P2 match `git-lfs-migrate(1)`.
- **GDD8-G09 (L305):** APPROVED — sound `push.recurseSubmodules` advice under the `Lesson advice` column, premises P1–P3 match `git-push(1)` / `git-config(1)`.
- **GDD8-G10 (L306):** APPROVED — sound blobless-over-shallow advice for history-reading jobs under the `Lesson advice` column, premises P1–P2 match Git glossary and partial-clone docs.
- **GDD8-G11 (L307):** APPROVED — sound cone-mode `set`/`add` advice under the `Lesson advice` column, premises P1–P2 match `git-sparse-checkout(1)`.
- **GDD8-G12 (L308):** APPROVED — sound access-control boundary advice under the `Lesson advice` column, premise P1 matches `git-sparse-checkout(1)`.
- **GDD8-G13 (L309):** APPROVED — sound `.gitattributes` commit advice under the `Lesson advice` column, premises P1–P2 match `git-lfs-track(1)` and Git filter attributes.
- **GDD8-G14 (L310):** APPROVED — sound `file://` URL advice for local filtered/shallow clones under the `Lesson advice` column, premise P1 confirmed verbatim in scratch run.
- **GDD8-G15 (L340):** APPROVED — sound advice declining `--depth=1` for tag/merge-base release notes, visibly labelled `**Lesson advice.**`, premises P1–P3 match `git-clone(1)`.
- **GDD8-G16 (L346):** APPROVED — sound advice recommending `git maintenance start` over weekly `git gc --aggressive`, visibly labelled `**Lesson advice.**`, premises P1–P3 match `git-gc(1)` and `git-maintenance(1)`.

Approved guidance IDs: `GDD8-G01`, `GDD8-G02`, `GDD8-G03`, `GDD8-G04`, `GDD8-G05`, `GDD8-G06`, `GDD8-G07`, `GDD8-G08`, `GDD8-G09`, `GDD8-G10`, `GDD8-G11`, `GDD8-G12`, `GDD8-G13`, `GDD8-G14`, `GDD8-G15`, `GDD8-G16`.

## New Findings

None.


## Final editorial

Call 4 (ed6), the confirmation call after the review of record round 1, at the final page bytes that the guidance editorial record binds.

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google family, native AGY, high effort, read-only) |
| Task | `turn-kd-37-gdd8prep-ed6`, run nonce `0e4bd0f37b554f34b7acec55594ed54d` |
| Pinned head | `732efc548ff36a5bf7db155f7c9091bb363c20ec` |
| Lesson SHA-256 | `9513f2e804ee3d83cd1321fbca6ebd78ade1cdfbeddcacd700641d484b8201dd` (633 lines) |
| Finished | 2026-12-08T16:31:13Z |
| Sealed reply SHA-256 | `f390b9bdfdade902b3565f588a3dd6725c5bf4fec0f2bcb4427eb3f5f5a95235` |
| Verdict | `APPROVE`; D1-D8 5, 5, 4, 4, 5, 5, 4, 5 (37/40); L1-L5 4, 4, 5, 4, 4 (21/25) |

---

VERDICT: APPROVE

Independent whole-page editorial review of `src/content/docs/prerequisites/git-deep-dive/module-8-scale.md` (633 lines, SHA-256 `9513f2e804ee3d83cd1321fbca6ebd78ade1cdfbeddcacd700641d484b8201dd`). Citation Gate passes (pinned Git v2.56.1 and Git LFS v3.8.1 sources, no unsourced metrics or war stories, all 16 advice spans visibly labelled).

## Rubric Scores

### Module Rubric (D1–D8) — Floor: every D >= 4, Sum >= 33/40

| Dimension | Score | One-line reason |
| --- | --- | --- |
| D1 Learning Outcomes | 5/5 | Five measurable Bloom's 3–5 outcomes with clear action verbs, each taught, practised in Tasks 1–5, and assessed in the quiz. |
| D2 Scaffolding & Structure | 5/5 | Cohesive five-weight mental model cleanly bridges sparse checkout, clone shapes, Git LFS, submodules/subtrees, and maintenance. |
| D3 Active Learning | 4/5 | Six distinct in-body prediction prompts, try-before-reveal lab tasks, and a transfer challenge with zero duplication; linear lab flow keeps it at 4. |
| D4 Real-World Connection | 4/5 | Practical operational failure modes and tradeoffs grounded in pinned Git v2.56.1 and Git LFS v3.8.1 manuals, with all editorial advice labelled. |
| D5 Assessment Alignment | 5/5 | Every outcome is assessed by non-overlapping scenario quiz questions and verified hands-on checks with explanatory feedback. |
| D6 Cognitive Load Management | 5/5 | Three integrated Mermaid diagrams, crisp chunking, flags explained before use, and no off-topic detours or repetition. |
| D7 Engagement & Motivation | 4/5 | Direct, authoritative, well-paced prose focused on engineering decisions without hype or filler. |
| D8 Practitioner Depth (`[MEDIUM]`) | 5/5 | Accurate mechanics, concrete tradeoffs, decision table, common mistakes, and edge cases (`uploadpack.allowFilter`, local `file://`, `push.recurseSubmodules`, `migrate import`, `gc.writeCommitGraph`). |
| **Sum** | **37/40** | **PASS** (every D >= 4 and sum >= 33/40). |

### Lab Rubric (L1–L5) — Floor: every L >= 4, Sum >= 21/25

| Dimension | Score | One-line reason |
| --- | --- | --- |
| L1 Scenario-Based Design | 4/5 | Cohesive twenty-service monorepo scenario with isolated setup, clean teardown, and goal-first prompts; single linear path keeps it at 4. |
| L2 Progressive Difficulty | 4/5 | Smooth progression across sparse checkout, shallow vs. partial clones, local LFS, submodules, and `git gc` maintenance, closing with a transfer challenge. |
| L3 Understanding Over Memorization | 5/5 | Verifies hidden paths in `HEAD`, lazy fetches (22 → 1 → 0) and missing `HEAD~1`, LFS pointer vs. full object, empty vs. populated submodule, and post-`gc` commit-graph. |
| L4 Hint & Feedback Quality | 4/5 | Every task provides a targeted hint, collapsed solution, and output check matching exact command output; single-tier hints keep it at 4. |
| L5 Transfer Potential | 4/5 | Ends with a transfer challenge and self-check mapping a real repository's slowest command to one of the five weights and the Decision Framework. |
| **Sum** | **21/25** | **PASS** (every L >= 4 and sum >= 21/25). |

## Lab Run Result and Tool Versions

- **Command:** `env -i PATH=/usr/bin:/bin HOME=<scratch-home> TMPDIR=<scratch-tmp> python3 -I scripts/labs/lab_proof.py run scripts/labs/proofs/gdd-8-scale.json <empty-lab-dir>` (run from repository root; `TMPDIR` supplied because the sandbox restricts writes to `/tmp`; no network used).
- **Result:** **PASS** — 9/9 required blocks, 75/75 statements finished, exit code `0`, proof SHA-256 `def8e80299481112db99f7fbc96de7cc86a1a46fdc621694c881014d45ff060f`, run time 1s.
- **Additional isolation check:** Re-ran the same proof with hostile `CDPATH`, `GIT_EXTERNAL_DIFF=/bin/false`, `GIT_DIFF_OPTS=--nonexistent-diff-opt`, and an `XDG_CONFIG_HOME` containing a broken `git/attributes` filter; **PASS** (9/9 blocks, 75/75 statements, exit `0`).
- **Tool versions:** `git version 2.53.0`, `git-lfs/3.7.1 (GitHub; linux amd64; go 1.25.0)`, `GNU bash, version 5.3.9(1)-release (x86_64-pc-linux-gnu)`.
- **Prediction/check verification:** Verified all 6 in-body predictions, all 6 exercise reveals/checks (Setup L387, Task 1 L418, Task 2 L439 & L467, Task 3 L506, Task 4 L553, Task 5 L583), and Cleanup (L593) against actual command output and local scratch repositories (`--filter=blob:none --sparse`, `--filter=tree:0 --sparse`, blobless tag/merge-base lookups, equal-size LFS pointer diffs). Every reveal and check matches what its commands print.

## Disposition of Prior Findings

### Baseline Findings (1–17)
1. **Baseline 1:** Resolved — body and Task 1 teach `git clone --sparse` and `git sparse-checkout set`; L77 notes `init` is deprecated per the Git 2.56.1 manual.
2. **Baseline 2:** Resolved — L131 and Quiz Q1 (L316) combine `--filter=blob:none` / `--filter=tree:0` with `--sparse` before `git sparse-checkout set`.
3. **Baseline 3:** Resolved — L246, L255–263, Pause 6 (L270–277), Quiz Q6 (L344–348), and Task 5 (L557–585) accurately cover `gc.writeCommitGraph`, `--aggressive`, and `git maintenance start` (`incremental` schedule).
4. **Baseline 4:** Resolved — L192, Common Mistakes (L304), and Quiz Q4 (L334) explain the default unpushed-only scope of `git lfs migrate import` and require `--everything` or `--include-ref` with `--include`.
5. **Baseline 5:** Resolved — L209, the comparison table (L224–229), and Common Mistakes (L305) distinguish `check` (refuses push) from `on-demand` (pushes submodule first) and state detached `HEAD` as the default update mode.
6. **Baseline 6:** Resolved — Pause 1 (L81–88) tests whether `git commit -a` undoes or deletes pulled changes outside the sparse cone and answers from the manual.
7. **Baseline 7:** Resolved — L36 explicitly includes files directly inside ancestor directories alongside root files and target cone contents, and quotes the `O(N*M)` non-cone cost.
8. **Baseline 8:** Resolved — L217 identifies `git subtree` as maintained in `contrib/subtree`, L103 accurately describes `--filter=tree:0`, and L108 labels the diagram node `Shallow clone, --depth=1`.
9. **Baseline 9:** Resolved — L148–190 follows Git LFS v3.8.1 (`install` vs. `--local`, `< 1024 bytes` spec limit, no fabricated 130-byte/50 MB figures or unscoped server/quota claims); Task 3 uses `git lfs install --local`.
10. **Baseline 10:** Resolved — unsourced kernel/LFS/2 GB/SonarQube/empty-commit items are removed; Did You Know (L294–298) has three sourced items; Sources (L616–629) pin Git `v2.56.1` and Git LFS `v3.8.1`.
11. **Baseline 11:** Resolved — all editorial advice carries `**Lesson advice.**` or the Common Mistakes `Lesson advice` column header.
12. **Baseline 12:** Resolved — Setup (L358–387) isolates env/config/attributes/tempdir with local Git identity, Tasks 1–5 cover all five outcomes with hints/checks, plus Cleanup and a Transfer challenge.
13. **Baseline 13:** Resolved — `uploadpack.allowFilter`, `--no-checkout`, and the `--missing=print` pipeline are explained before use; Task 2 prints missing counts 22 → 1 → 0 and checks missing `HEAD~1` in `shallow`.
14. **Baseline 14:** Resolved — duplicate Cards A–E, post-reveal write instructions, and transition disclaimers are removed; in-body predictions and quiz questions are distinct.
15. **Baseline 15:** Resolved — Kubernetes/kubectl detours and repeated prose are removed; one Decision Framework table remains.
16. **Baseline 16:** Resolved — frontmatter description, labelled planning time estimate, linked Module 7 prerequisite, and plain Module 9 title-and-route link are in place.
17. **Baseline 17 (NIT):** Resolved (partially by design) — `~/Downloads` and delta wording are cut, L120 names both `--depth` and `--filter` local-clone warnings, and omitting `slug:` is acceptable because the route derives cleanly from the filename as recorded in `docs/content-upgrade/reviews/2026-12-08-git-deep-dive-module-8-metadata.md`.

### ED3 Findings (ED3-1 to ED3-7)
- **ED3-1:** Resolved — L263 accurately describes hourly, daily, and weekly runs of `git maintenance run --schedule=<frequency>` and attributes the `incremental` task list to the manual.
- **ED3-2:** Resolved — L298 and L424 no longer claim `--missing=print` lists only missing objects; L298 states it prints each missing blob with a leading `?` in a blobless partial clone, and L424 explains `grep '^?'` filters those lines.
- **ED3-3:** Resolved — Quiz Q6 (L344–348) now covers weekly `git gc --aggressive` vs. `git maintenance start`, distinct from Pause 6; Quiz Q5 (L338–342) turns on tag and merge-base commit lookups needing no old blobs, distinct from Pause 3.
- **ED3-4:** Resolved — L77, L190, and L316 are descriptive, the unlabelled advice at the former L140 and L275 is cut, and Q6 (L346) carries `**Lesson advice.**`; no unlabelled advice remains on the page.
- **ED3-5:** Resolved — L506 explains `*` in `git lfs ls-files` using the manual's wording ("a full object rather than a pointer").
- **ED3-6:** Resolved — L103 states checkout fetches the trees and blobs it needs, and Task 2 (L433) runs `git -C shallow rev-parse --verify -q 'HEAD~1' || echo 'shallow: no HEAD~1'`.
- **ED3-7 (NIT):** Declined (acceptable) — first block is frozen with the metadata record, and L354 states the required tools in the exercise introduction.

### ED4 Findings (ED4-1 to ED4-3)
- **ED4-1:** Resolved — Task 2 prediction reveal (L439) explicitly states what the `rev-list` pipeline prints (`22`) and what the last command prints (`shallow: no HEAD~1`).
- **ED4-2 (NIT):** Declined (acceptable) — the Git v2.56.1 manual's `incremental` schedule list does not include `pack-refs`.
- **ED4-3:** Resolved — Pause 3 (L135) asks what the clone would still fetch from the remote during the scan, directly answered on L140.

### RV1 Findings (RV1-F1 to RV1-F6)
- **RV1-F1:** Resolved — Setup (L366) unsets `CDPATH`, and Task 1 (L405) uses `cd -- "$lab_root/mono"` (all other `cd` calls likewise use `$lab_root` or `$lab_parent`).
- **RV1-F2:** Resolved — Setup (L365–370) runs `unalias -a`, unsets `CDPATH`, `GIT_EXTERNAL_DIFF`, and `GIT_DIFF_OPTS`, exports `GIT_ATTR_NOSYSTEM=1` and `XDG_CONFIG_HOME="$lab_root/xdg-config"`, and passes under hostile values for all of them.
- **RV1-F3:** Resolved — L298 scopes `git rev-list --objects --missing=print HEAD` to a blobless partial clone ("which has every commit and tree"), and L424 scopes it to "In this blobless clone".
- **RV1-F4:** Resolved — L192, Common Mistakes (L304), and Quiz Q4 (L334) all include `--include="*.tgz"`.
- **RV1-F5:** Resolved — Pause 4 (L199) specifies "as a new `size` line only when the byte count changes too", and L203 states "shows only changed pointer lines, such as a new `oid`".
- **RV1-F6:** Resolved — `scripts/labs/proofs/gdd-8-scale.json` Block 4 `expect_output` now asserts `"1\ndiff --git a/services/service-7/app.yaml"`, proving the intermediate missing-object count `1` between `22` and `0`.

## Guidance Approval

- **GDD8-G01 (L90):** APPROVED
- **GDD8-G02 (L133):** APPROVED
- **GDD8-G03 (L203):** APPROVED
- **GDD8-G04 (L236):** APPROVED
- **GDD8-G05 (L240):** APPROVED
- **GDD8-G06 (L279):** APPROVED
- **GDD8-G07 (L283–292):** APPROVED
- **GDD8-G08 (L304):** APPROVED
- **GDD8-G09 (L305):** APPROVED
- **GDD8-G10 (L306):** APPROVED
- **GDD8-G11 (L307):** APPROVED
- **GDD8-G12 (L308):** APPROVED
- **GDD8-G13 (L309):** APPROVED
- **GDD8-G14 (L310):** APPROVED
- **GDD8-G15 (L340):** APPROVED
- **GDD8-G16 (L346):** APPROVED

Approved guidance IDs: `GDD8-G01`, `GDD8-G02`, `GDD8-G03`, `GDD8-G04`, `GDD8-G05`, `GDD8-G06`, `GDD8-G07`, `GDD8-G08`, `GDD8-G09`, `GDD8-G10`, `GDD8-G11`, `GDD8-G12`, `GDD8-G13`, `GDD8-G14`, `GDD8-G15`, `GDD8-G16`.

## New Findings

None.

