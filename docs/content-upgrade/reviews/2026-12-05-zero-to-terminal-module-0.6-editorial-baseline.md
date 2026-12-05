# Editorial baseline for Zero to Terminal 0.6

- The page on `main` at `d4af5861323191301517e56a3b5fa81fc074b1fd` had blob `f8afd0e4f4a816d8dacf1cf3bffb6dd7b1c2bf2e` and SHA-256 `b3e5039d7a4155a9a1b828d3db66b436473b230fe942b9bf27c3413b37209719`. The branch head reviewed for this call was `2e3571eca7bb5b3441699a456148ea92960d0c2c`, with the same Git Basics page.
- Task `turn-kd-26-ztt06-ed1`, nonce `cf13afcf777a408e9611dffdc8c14921`, finished `2026-12-05T07:41:01Z` with status `done`.
- Gemini 4 Neon High (`gemini-4-neon-high`, Google, AGY, high effort) was selected with the OpenAI and Anthropic families excluded. GPT-6.2 Sol (OpenAI, Codex) authored the repair.
- Editorial verdict `NEEDS_CHANGES`. Module 28/40, lab 17/25, six material findings. See the [repair record](2026-12-05-zero-to-terminal-module-0.6-source-repair.md) for dispositions.
- The sealed reply SHA-256 is `5afdc0761a379332a04d020717b29a932f8c41e4ac3440e7ccaa7f5c9c2a66b6`. The archived reply preserves the original bytes. This copy trims trailing whitespace.

## Verbatim reply

## Editorial Diagnosis: Zero to Terminal 0.6 — Git Basics

**Canonical Editorial Verdict:** `NEEDS_CHANGES` *(read-only editorial diagnosis; not a review-of-record approval)*
**Card:** `kube-dojo/kube-dojo.github.io#2278`
**Target:** `src/content/docs/prerequisites/zero-to-terminal/module-0.6-git-basics.md` (1,011 lines; 6,266 body words; `[MEDIUM]`)
**Timestamp (UTC):** `Sat Dec 5 07:36:02 AM UTC 2026` (`date -u`)

### 1. Pinning Verification & Provenance

- **Pinned revision verified:** `git rev-parse HEAD` returned `2e3571eca7bb5b3441699a456148ea92960d0c2c`; `git rev-parse HEAD:src/content/docs/prerequisites/zero-to-terminal/module-0.6-git-basics.md` returned blob `f8afd0e4f4a816d8dacf1cf3bffb6dd7b1c2bf2e`; `sha256sum` returned `b3e5039d7a4155a9a1b828d3db66b436473b230fe942b9bf27c3413b37209719`; `git rev-parse d4af5861323191301517e56a3b5fa81fc074b1fd:src/content/docs/prerequisites/zero-to-terminal/module-0.6-git-basics.md` returned `f8afd0e4f4a816d8dacf1cf3bffb6dd7b1c2bf2e` (matches `main`). Worktree clean (`git status --short --branch` → `## agy/turn-kd-26-ztt06-ed1`).
- **Reviewer provenance:** Model **Gemini 4 Neon (High)**, family **Google Gemini**, harness **Antigravity CLI (AGY)**, read-only diagnosis.
- **Checks performed:** Full 1,011-line read of the lesson, `docs/quality-rubric.md`, `docs/review-contract.md`, `agents_extensions/shared/skills/module-quality-reviewer/SKILL.md`, `docs/rubric-profiles/prerequisites.yaml`, and `docs/content-upgrade/reviews/2026-11-02-wholepage-module-0.6-git-basics.md`; ran `.venv/bin/python scripts/quality/verify_module.py src/content/docs/prerequisites/zero-to-terminal/module-0.6-git-basics.md` (`passed: false`, `tier: T3`, `tier_reasons: ["sources_all_reachable"]` due to offline sandbox `fetch_failed: 34`; all local structural/anti-leak/anti-fabrication checks true; `body_words: 6266`, `words_per_outcome: 1253`, `code_blocks: 46`, `tables: 3`, `quiz_count: 7`, `hands_on_checkboxes: 25`); executed theory workflow, interactive `bash --noprofile --norc -i` failure test, Hands-On Tasks 1–8 (both with and without optional Task 6), unset-identity commit test, `git commit -am` untracked test, and a disposable local bare-remote divergence fixture under `git version 2.53.0`. Adjacent links verified (`module-0.5-editing-files`, `module-0.7-what-is-networking`).
- **Verification limits:** No outbound network in sandbox (34 external URLs and Git 2.56.0 `.adoc` wording not re-fetched); no Astro/Starlight HTML build run to inspect rendered `<details>` state or heading slugs; hosted lab environment not tested (author-owned).
- **Note on prior 2026-11-02 review:** The prior review (`docs/content-upgrade/reviews/2026-11-02-wholepage-module-0.6-git-basics.md`) noted it did not read `docs/quality-rubric.md`, substituted custom D1–D8 and L1–L5 labels, and could not run the lab. The scores below apply the canonical `docs/quality-rubric.md` definitions and live Git 2.53.0 execution results.

---

### 2. Outcome-to-Teaching / Practice / Assessment / Transfer Map

| Stated Outcome (L21–L25) | Teaching | Practice | Assessment | Transfer | Coverage Gap |
|---|---|---|---|---|---|
| **O1:** Diagnose repository state via `git status`, `git diff`, `git log` (L21) | Three areas (L49–73), `status` (L175–210), `diff`/`--staged`/`HEAD` (L289–351), `log` (L359–404), Decision Framework (L551–559) | Theory `k8s-webapp` (L182–398), Tasks 2–5 (L671–791), Task 7 Challenge 1 (L830–868), Task 8 (L945–977) | Predict L164, L314, L406; Quiz Q1–Q3, Q6 (L585–624) | Transfer check L937–943; Task 8 two-copy check (L949) | Task 7 Q4 relies on untaught `git restore`; Task 8 dumps untaught `ls-files`/`check-ignore`; L406 and L937 duplicate prior prompts. |
| **O2:** Construct focused commits from working dir → staging → history (L22) | Staging model (L49–73), `add`/`commit` walkthrough (L212–261, L331–357), Patterns (L538–545) | Theory `namespace.yaml` commits; Tasks 2–4 (L671–767); Task 8 (L945–977) | Predict L75; Quiz Q2 (L592) | Task 8 learner-chosen replica + README split (L947–949) | Task 7 Solution (L928) contradicts O2 by bundling `.gitignore` and Task 6's `audit-trail.log` into one commit. |
| **O3:** Implement safe local Git setup: deliberate identity, new repo, ignore policy (L23) | Identity & `--local`/`--global` (L100–112), repo init (L114–162), `.gitignore` & secrets (L478–532) | Setup blocks (L123–138, L649–667); `.gitignore` (L500–515, no live `status` command); Optional Task 6 (L793–824); Task 7 ignore (L924–928); Task 8 (L947) | Predict L263, L519; Quiz Q4–Q5 (L606–617) | Task 6 anchored negation `!/audit-trail.log`; Task 8 scratch ignore check | Hardcoded fictional identity only (never practices choosing real identity); `!` negation and `/` anchoring untaught; setup boilerplate overloads beginners. |
| **O4:** Compare local and remote timelines to choose clone, push, pull, fetch, or conflict pause (L24) | Remotes section (L415–476), Decision Framework (L557–560), Common Mistakes (L575–576) | **None hands-on.** L434–457 are "do not run" / "Example only" with no output; Task 7 Challenge 2 (L870–910) is paper-only | Predict L465; Quiz Q7 (L627) | None beyond paper Challenge 2 and Quiz Q7 | **Major practice gap:** `clone`, `push`, `fetch`, `HEAD..origin/main`, `origin/main..HEAD`, `HEAD...origin/main`, and pull/conflict never run or shown with output. |
| **O5:** Design a small K8s Git workflow with reviewable history and no secret/artifact leaks (L25) | Opening scenario (L29–35, L47), YAML diff review (L312–329), `.gitignore` & credential response (L478–532), Patterns/Decisions (L534–562) | Tasks 2–4, Task 6 (optional), Task 7 Challenge 1, Task 8 two-commit design (L945–977) | Predict L263, L314; Quiz Q3, Q5 (L599, L613); Task 8 reflection (L972–977) | Task 8 custom replica change + README rationale + ignored note | Task 8 design work is buried under untaught plumbing (`ls-files`, `check-ignore`, `$?`); lab lacks cleanup. |

---

### 3. Canonical Rubric Scores, Totals, and Floors

#### Module Scores (`docs/quality-rubric.md`, `[MEDIUM]`)
**Pass bar:** every dimension >= 4 **AND** sum >= 33/40. **Result: FAIL (28/40; 4 floor violations).**

| Dimension | Score | Evidence |
|---|---|---|
| D1 Learning Outcomes | **4/5** | Five measurable Bloom's L3–L6 outcomes (L21–25). Not 5 because O4 has no hands-on delivery/output and O3's "deliberately chosen author identity" is only mentioned in prose. |
| D2 Scaffolding & Structure | **3/5** *(FAIL)* | Sound macro progression, but **material under-explanation** breaks scaffolding: `git restore --staged` / `git restore` (L866, L925–926), `.gitignore` `!/` negation (L808), `git ls-files`/`git check-ignore` (L947), and `git commit -am` (L263) appear without prior teaching; `branch` is used 10 times (L47–272) before L287 and `upstream` at L175 before L441; optional Task 6 leaks untracked files into Task 7. |
| D3 Active Learning | **4/5** | Seven in-body prediction prompts (L75, L164, L263, L314, L406, L465, L519), 7 scenario quiz items, and diagnostic Tasks 7–8. Not 5 due to duplicate prompts (L406, L465, L937), no hands-on for O4, and copy-paste Tasks 1–5. |
| D4 Real-World Connection | **4/5** | Well-labeled hypothetical K8s scenario (L29), operational diff review (L312–329), and realistic secret/artifact hygiene (L480–532). Not 5 due to unexecuted remote workflows and broken `#credential-response` caveat anchor (L579). |
| D5 Assessment Alignment | **3/5** *(FAIL)* | Strong scenario quiz (L584–631), but Task 7 Q4 tests untaught `git restore`, Task 6 tests untaught `!/` negation, O4 has no executable assessment, Task 7 Solution contradicts Q3–Q4 when Task 6 ran, and Success Criteria (L982) cites 3 commits while Tasks 2–8 require 6. |
| D6 Cognitive Load Management | **3/5** *(FAIL)* | Good early diagrams/chunking, but overloaded by 6,266 words, repeated 16-line `bash --noprofile --norc` + `set -e` + `trap` + `unset GIT_*` boilerplate (L114–139, L641–667), repeated defensive caveats (10+ dummy/credential notices, 5+ history-persistence repeats), mid-lesson `reflog`/`--amend` digression (L484–495), and Task 8's `$?` exit-code plumbing (L947). |
| D7 Engagement & Motivation | **3/5** *(FAIL)* | Core explanations are clear and respectful, but compliance-heavy hedging ("subject to the reporting caveats above", "with normal untracked-file reporting", repeated incomplete-fragment disclaimers) flattens voice and distracts beginners. |
| D8 Practitioner Depth (`[MEDIUM]`) | **4/5** | Dedicated Patterns & Anti-Patterns (L534–545), Decision Framework (L547–562), Common Mistakes (L570–580), and concrete tradeoffs (`--force-with-lease`, Git vs cluster state). Not 5 due to L579 anchor mismatch and unexecuted remote diagnostics. |
| **Module Total** | **28/40** | **FAIL** (D2, D5, D6, D7 < 4; sum 28 < 33) |

#### Guided Lab Scores (`docs/quality-rubric.md`)
**Pass bar:** every dimension >= 4 **AND** sum >= 21/25. **Result: FAIL (17/25; 3 floor violations).**

| Dimension | Score | Evidence |
|---|---|---|
| L1 Scenario-Based Design | **3/5** *(FAIL)* | Tasks 1–5 (L637–791) are prescriptive copy-paste recipes; Challenge 2 (L870–910) is paper-only; Challenge 1 state collides with optional Task 6 leftovers. |
| L2 Progressive Difficulty | **3/5** *(FAIL)* | Abrupt cliff after Task 5: Task 6 jumps to untaught `!/` negation, Task 7 jumps to untaught `git restore` + divergent timelines + `--force-with-lease`, and Task 8 jumps to untaught `git ls-files`/`check-ignore` + `$?`. |
| L3 Understanding Over Memorization | **4/5** | Tasks 7–8 test diagnosis, prediction, and workflow reasoning. Held back from 5 by rote Tasks 1–5 and no live remote execution. |
| L4 Hint & Feedback Quality | **3/5** *(FAIL)* | Tasks 7–8 have strong 3-tier hints, but Tasks 1–6 have zero hints (solution-only `<details>`, score-2 pattern), Task 8 lacks concrete verification commands/solution, and the lab has no cleanup section. |
| L5 Transfer Potential | **4/5** | Task 8 applies focused-commit design to a learner-chosen change. Held back from 5 because L937 transfer check duplicates Task 7 Challenge 1 and O4 has no live transfer. |
| **Lab Total** | **17/25** | **FAIL** (L1, L2, L4 < 4; sum 17 < 21) |

#### Prediction and Transfer Checklist (`docs/quality-rubric.md` L88–96)
- **Reviewed revision / digest:** `2e3571eca7bb5b3441699a456148ea92960d0c2c` / `b3e5039d7a4155a9a1b828d3db66b436473b230fe942b9bf27c3413b37209719`.
- **Card count & placement:** **0 formal cards** (no dedicated post-exercise card section); 7 in-body prompts (L75, L164, L263, L314, L406, L465, L519) + 1 unheaded `**Transfer check:**` (L937–943) placed between Task 7 and Task 8.
- **Clause 1 (Heading & outcome/task):** **FAIL** for L937 (bold lead-in without heading or outcome reference).
- **Clause 2 (Distinct reasoning & duplicate retirement):** **FAIL** — L406 repeats L250–261 (clean `git status` right after commit); L465 duplicates Challenge 2 Q1–Q2 (L870–886) and Quiz Q7 (L627); L937 duplicates Challenge 1 Q1–Q2 (L842–843) immediately after its walkthrough (L920–921).
- **Clause 3 (Order, feedback, disclosure):** **PASS on markdown structure** (prompts precede closed `<details>`, answers omitted from prompts/summaries); **limit:** rendered HTML not inspected; all 7 summaries are generic (`Check your prediction`).
- **Clause 4 (Count 0–4 & placement):** **FAIL** — L937 sits mid-exercise rather than after Task 8 and before Success Criteria (L979).
- **Clause 5 (Transition & scope copy):** **FAIL** — repetitive safety/fragment disclaimers (L250, L314, L411, L635, L694, L830, L947, L949, L975) add drag beyond necessary safety boundaries.

---

### 4. Material Findings & Smallest Repairs

#### M1 — Untaught Commands & Terms Required by Exercises/Prompts *(Sequencing / Under-Explanation)*
- **Locations & evidence:**
  - `git restore --staged` and `git restore` first appear in Task 7 Hint 3 (L866) and Solution (L925–926), yet Task 7 Q4 (L845) demands the exact sequence before hints. Worse, the only earlier unstage hint is Git's root-commit output at L232 (`git rm --cached`), which untracks an already-tracked file—a trap Task 7's own solution must warn against (L925).
  - Task 6 requires wildcard ignore plus root-only negation (`!/audit-trail.log`, L795, L808) without teaching `!` negation or leading `/` anchoring in L478–532.
  - Task 8 introduces `git ls-files`, `git check-ignore`, and `echo "$?"` exit codes (`0`/`1`/`128`) cold (L947).
  - L263 uses `git commit -am` unexplained on "a YAML file"; our Git 2.53.0 fixture confirmed `git commit -am` exits `1` on an untracked file (`new-secret.yaml`), so the prompt is ambiguous unless the file is already tracked.
  - `branch` appears 10 times (L47–272) before definition at L287; `upstream` appears at L175 before L441; `stash` (L545), `reflog` (L495), `--force-with-lease` (L933), and `reachable` (L459) are undefined.
- **Smallest repair:** Add an ~8-line "Unstage vs. Discard" subsection in `## Build Commits Deliberately` teaching `git restore --staged <file>` vs working-tree `git restore <file>` (irreversible) vs `git rm --cached`; add 2 sentences on `!` negation and `/` root anchoring in `## Ignore Noise and Protect Secrets`; replace `git ls-files`/`check-ignore`/`$?` in Task 8 with `git status` + `git status --ignored` (or teach `git check-ignore` in the ignore section); clarify "an existing tracked YAML file" and `-a` at L263 (or use `git add` + `git commit`); move the `branch`/`HEAD` definition before L130 and drop `upstream` from L175.
- **Outcome impact:** **Preserves O1, O2, O3, O5** and closes the teaching-to-assessment gap.

#### M2 — Optional Task 6 Leaks Uncommitted State into Task 7 & Breaks Focused-Commit Hygiene *(Exercise Sequencing)*
- **Locations & evidence:** Executed both lab paths under Git 2.53.0. Task 6 (optional, L793–824, L985) leaves `.gitignore` and `audit-trail.log` untracked. In the `with_task6` run, Task 7 Challenge 1's `git status` reported **4 untracked files** (`.gitignore`, `audit-trail.log`, `incident-token.env`, `temp-notes.txt`) vs **2** in `without_task6`, while Q3–Q4 (L844–845) never mention `.gitignore` or `audit-trail.log`. Task 7 Solution (L928) then stages `.gitignore` **and** `audit-trail.log` into one commit (`chore: record practice ignore rules`), mixing unrelated changes and violating O2. Also, Success Criteria (L982) asks for "at least three focused commits" although Tasks 2–4, 7, and 8 produce 6 commits.
- **Smallest repair:** End Task 6 with a clean boundary (commit `.gitignore` and `audit-trail.log` separately, or remove the Task 6 test files if optional), state in Task 7 Q4 that committing `.gitignore` is needed for a clean tree, and align L982 with the actual commit count.
- **Outcome impact:** **Preserves O2, O3, O5** and removes internal contradiction.

#### M3 — Zero Hands-On Practice or Shown Output for O4 *(Remote Prerequisites / Practice Gap)*
- **Locations & evidence:** All remote commands (L434–457) carry `# Example only` / `do not run` comments and show **zero output** for `fetch`, `HEAD..origin/main`, `origin/main..HEAD`, or `HEAD...origin/main`. Task 7 Challenge 2 (L870–910) is paper-only.
- **Smallest repair:** Add a bounded offline disposable-bare-remote task (evaluated in Section 5) OR—only if scope must stay strictly local—narrow O4 to reading/interpreting remote logs and add concrete example outputs under L450–457.
- **Outcome impact:** Local bare remote **preserves and fulfills O4 as written**; paper-only option **narrows O4**.

#### M4 — Git Behavior, Identity Practice, and Broken History-Caveat Link *(Git Behavior & Accuracy)*
- **Locations & evidence:**
  - **Broken caveat target (L579–580):** Common Mistakes row L579 links `[history caveat](#credential-response)` and row L580 omits the earlier-history warning, but `### Credential response` (L484–495) never states that `git rm --cached` + commit leaves earlier commits intact (that sits outside the subsection at L482/L528).
  - **`git pull` default wording (L463):** Claims Git 2.56 documents `--ff-only` as default so plain pull refuses divergent branches. In our unconfigured Git 2.53.0 fixture (`GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_SYSTEM=/dev/null`), plain `git pull origin main` failed with `fatal: Need to specify how to reconcile divergent branches.` (rc=128, prompting `pull.rebase false|true` or `pull.ff only`), distinct from `git pull --ff-only` (`fatal: Not possible to fast-forward, aborting.`, rc=128).
  - **Unset identity & O3 (L112, L133–134, L606, L660–661):** Fixture confirmed `git commit` with unset identity exits 128 (`Author identity unknown`), supporting Q4's refusal wording, but both setup blocks hardcode `KubeDojo Learner` / `learner@example.invalid` so learners never practice choosing an identity.
- **Smallest repair:** Add one sentence in `### Credential response` (L484–495) stating that untracking with `git rm --cached` + commit leaves earlier commits intact (or restore that clause at L579–580); revise L463 to describe Git's unconfigured divergent-branch refusal accurately alongside `--ff-only`/`--no-rebase`/`--rebase`; add a 1-step learner-chosen `--local` identity prompt in Task 1.
- **Outcome impact:** **Preserves O1, O3, O4** with accurate Git behavior.

#### M5 — Heavy Setup Boilerplate, Missing Cleanup, and Weak Lab Verification *(Setup / Cleanup / Verification)*
- **Locations & evidence:** Setup blocks (L114–139, repeated L641–667) ask beginners to spawn nested `bash --noprofile --norc` shells (potentially two nested shells via L635 + L641) and paste a 16-line `{ set -e; trap ...; unset GIT_*; test "$(git rev-parse ...)"; }` guard. Our interactive pty test confirmed `set -e` exits the child Bash with `STOP: setup failed...` when `k8s-webapp` exists, so the guard works mechanically—but it is unexplained, intimidating for Module 0.6, and repeated twice. Neither `k8s-webapp` nor `dojo-k8s-project` has any cleanup step after Task 8 (required by `docs/review-contract.md` L97–98). Task 8 lacks concrete verification commands or a worked solution.
- **Smallest repair:** Use one practice parent directory (and at most one child shell, explained in one sentence) with a concise setup command; add a `### Cleanup` section after Task 8 (`exit` child shell if used, optional `rm -rf` of both practice directories, `pwd` confirmation); add explicit Task 8 check commands (`git log --stat -2`, `git status`).
- **Outcome impact:** **Preserves O3 and O5**, directly repairs D6 and L4.

#### M6 — Duplicate Prompts, Misplaced Transfer Check, and Repetitive Bloat *(Predictions & Repetition)*
- **Locations & evidence:** L406 duplicates L250–261; L465 duplicates Challenge 2 Q1–Q2 and Quiz Q7; L937 duplicates Challenge 1 Q1–Q2 and sits between Tasks 7 and 8 without a heading. Repeated safety boilerplate (5+ history-persistence repeats, 5 incomplete-fragment notices, 10+ dummy-credential reminders) and mid-lesson `reflog`/`--amend` details (L484–495) inflate length to 6,266 words.
- **Smallest repair:** Cut L406 and L465 (keep distinct points in Challenge 2 / Quiz Q7); move or replace L937 with one genuinely distinct transfer card under a descriptive heading after Task 8 and before Success Criteria (or fold into Task 8); state each recurring safety/fragment caveat once and link back; trim `Credential response` to beginner scope (stop before push, rotate if pushed, escalate history rewrite).
- **Outcome impact:** **Preserves all 5 outcomes** with zero loss of required instruction.

---

### 5. Evaluation: Would a Disposable Local Remote Support Existing Outcomes?

The current lesson **does not** provide a disposable local remote (L417 only notes that a local path can act as a remote; L434–457 are non-runnable examples; Challenge 2 is paper-only).

**Assessment: Yes — strongly recommended.** In our Git 2.53.0 disposable fixture, initializing a local bare repository (`git init --bare --initial-branch=main ../dojo-remote.git`) and cloning a second working copy (`../teammate-clone`) ran offline in under one second with zero accounts, network, or credentials, and produced the exact behaviors O4 targets:
- `git push -u origin main` setting upstream tracking;
- `git clone` contrasting with `git init`;
- Divergent commits producing `! [rejected] main -> main (fetch first)` before fetch, `Your branch and 'origin/main' have diverged` in `git status` after `git fetch origin`, real outputs for `git log --oneline HEAD..origin/main`, `git log --oneline origin/main..HEAD`, and `git diff HEAD...origin/main`, and `! [rejected] main -> main (non-fast-forward)` after fetch;
- Explicit reconciliation via `git pull --no-rebase origin main` (plus an optional single-line `replicas` conflict).

Adding a compact bare-remote task directly closes O4's practice/assessment gap without altering O4 or adding external prerequisites. The ~10-minute addition is more than offset by trimming M5's duplicated shell boilerplate and M6's repetitive caveats.

---

### 6. Optional Nits (Non-Blocking)

1. **Generic disclosure summaries:** All 7 in-body `<summary>` labels read `Check your prediction` (L78, L167, L266, L325, L409, L468, L522); L164 omits the `Pause and predict:` cue used by the other 6.
2. **Illustrative output drift:** Live Git 2.53.0 prints `(HEAD -> main)` in `git log --oneline` (omitted at L396, L786), and actual `namespace.yaml` blob hashes are `2493173..c846f53` (shown as `e46b825..8394c41` at L299/L342).
3. **Challenge 2 log continuity:** L873–882 omits Task 2's root commit (`docs: add initial readme`) from the illustrative log.
4. **Theory `.gitignore` check:** L500–515 writes `.gitignore` in `k8s-webapp` without a follow-up `git status` command in the walkthrough (only prediction L519).
5. **Tier alignment:** Banner mixes `[MEDIUM]` (L9) with "long-form beginner read" (L11); confirm whether `[QUICK]` or `[MEDIUM]` best matches ZTT 0.6 scope (author decision).
