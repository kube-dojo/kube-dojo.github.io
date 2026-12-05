# Editorial baseline for Zero to Terminal 0.5

The baseline page on `main` at `95693c4a6adfff1c6d2624122ab193dd2c79ab1e` has blob `332bab4baba8dd1f046508ed933f7a0a93a509b0` and SHA-256 `eb3eb519e647f72af8d7ce04836596d1ab39fe19ef606be8a7c6bac7e489bea4`.

The first attempt, `turn-kd-26-ztt05-ed1` (nonce `eac6f7f8b1b243d1a1f829d673b79363`), ran Gemini 4 Neon High through AGY and finished at `2026-12-05T06:32:59Z`. Its sealed reply digest is `b905040b2e38bfbee85bdd4a66a6d779724002eb0a5eb8427066f99bb600426b`. The launch omitted the review branch binding. The dispatcher returned `not_a_done_review` when asked for the sealed reply. This attempt supplied no usable verdict or findings.

A second launch request pinned the branch at the `main` tip. The dispatcher refused it before creating a task because the branch had no authored commits. This record supplies an attributed commit for the next launch. The lesson at that commit still has the baseline blob and digest above.

## Replacement review provenance

- Task `turn-kd-26-ztt05-ed1-bound`, nonce `84b9f7b31552404c97965c003d51863a`, finished `2026-12-05T06:55:52Z`, status `done`.
- Gemini 4 Neon High (`gemini-4-neon-high`, Google, AGY, high effort) was selected with OpenAI and Anthropic excluded. The branch author was GPT-6.2 Sol (OpenAI, Codex). The reviewed page had prior OpenAI authors and a mechanical Anthropic edit.
- The reviewed head `706ad6c60c8c348a78c9139f25cb0cceadab0e4c` contained the exact baseline page blob. The sole branch change was the first three paragraphs of this record.
- Editorial verdict `NEEDS_CHANGES`. Module 26/40, lab 15/25, eight material findings. See the [repair record](2026-12-05-zero-to-terminal-module-0.5-source-repair.md) for dispositions.
- The original reply SHA-256 is `6fb1c01fa80bfda5be271f826912af90649c00d7d8e8945ac8325d868951ebbf`. Its worktree paths are redacted below. Link destinations within the repository are relative to this record.

## Verbatim reply

## Whole-Page Editorial Diagnosis: Module 0.5 — Editing Files

- **Card / Scope**: `kube-dojo/kube-dojo.github.io#2278` — Read-only whole-page editorial diagnosis (single page, directly substantiable source/cross-page issues, and exercise design; not a source packet, lab execution check, or review-of-record approval).
- **Target**: [module-0.5-editing-files.md](../../../src/content/docs/prerequisites/zero-to-terminal/module-0.5-editing-files.md) (656 lines, 7,457 total words / 4,615 body words across 89 paragraphs; complexity `[MEDIUM]`, estimated 80–100 min).
- **Identity Verification** (`2026-12-05T06:51:03Z`, cwd `<review worktree>`):
  - `git rev-parse HEAD` → `706ad6c60c8c348a78c9139f25cb0cceadab0e4c` (**match**)
  - `git rev-parse HEAD:src/content/docs/prerequisites/zero-to-terminal/module-0.5-editing-files.md` → `332bab4baba8dd1f046508ed933f7a0a93a509b0` (**match**)
  - `sha256sum` → `eb3eb519e647f72af8d7ce04836596d1ab39fe19ef606be8a7c6bac7e489bea4` (**match**)
  - `git status --short --branch` → `## agy/turn-kd-26-ztt05-ed1-bound` (clean)
- **Provenance**:
  - **Authorship**: OpenAI (`gpt-6.1-terra` per prior record) + mechanical Anthropic commit (`c96b38854`, replacing backticks with `<code>` in quiz `<summary>` tags).
  - **Reviewer**: Gemini 4 Neon (High), Gemini (Google) family (independent of OpenAI and Anthropic), Antigravity CLI (AGY) harness.
- **Canonical Editorial Verdict**: **`NEEDS_CHANGES`**

### Checked vs. Unverified & Tool Limitations
- **Checked**: Full 656-line read of [module-0.5-editing-files.md](../../../src/content/docs/prerequisites/zero-to-terminal/module-0.5-editing-files.md); [docs/quality-rubric.md](../../../docs/quality-rubric.md); [docs/review-contract.md](../../../docs/review-contract.md); [docs/rubric-profiles/prerequisites.yaml](../../../docs/rubric-profiles/prerequisites.yaml); [module-quality-reviewer/SKILL.md](../../../agents_extensions/shared/skills/module-quality-reviewer/SKILL.md); prior 2026-11-02 record ([2026-11-02-wholepage-module-0.5-editing-files.md](../../../docs/content-upgrade/reviews/2026-11-02-wholepage-module-0.5-editing-files.md)); neighboring [module-0.4-files-and-directories.md](../../../src/content/docs/prerequisites/zero-to-terminal/module-0.4-files-and-directories.md), [module-0.6-git-basics.md](../../../src/content/docs/prerequisites/zero-to-terminal/module-0.6-git-basics.md), and cross-track `rg` checks across `src/content/docs/prerequisites/`; ran `.venv/bin/python scripts/quality/verify_module.py` with and without `--skip-source-check`.
- **Verifier results & `#3744` legacy disagreement**: `verify_module.py` returned `passed: false` (`tier: T3` default; `tier: T1` with `--skip-source-check`). Two failures occurred:
  1. `sources_all_reachable: false` (`fetch_failed: 10` of 10 URLs) — network fetching is unavailable in this read-only sandbox (not proof any URL is broken).
  2. `structure_order_correct: false` — caused solely because `did_you_know_count: 0` makes `positions["did"]` `None` in [verify_module.py](../../../scripts/quality/verify_module.py#L1113-L1128). Per `docs/quality-rubric.md`, omitting `## Did You Know?` is not a defect; present sections are in valid order (**legacy verifier disagreement**).
- **Left unverified**: External URL/source verification (separate gate; offline sandbox), live Astro/browser rendering of `<details>` disclosures (requires build/browser outside this read-only review; checked statically in Markdown only), and `nano`/Bash/Killercoda lab execution (explicitly out of scope).
- **Relation to prior 2026-11-02 review**: Call 1–2 closed five earlier defects (B1–B5) and logged two remaining nits (`N-q3-reported-line`, `N-file-cmd-unintroduced`) that remain open at HEAD. However, call 2 was a delta review that did not evaluate the newer Prediction and Transfer clauses, did not cross-check Module 0.4 or later ZTT modules for Outcome 4 (`head`/`tail` omission and false `less` forward promise), did not catch the cleanup-before-success-criteria ordering bug, and scored L1–L5 without reconciling prescriptive copy-paste and missing transfer challenges against the L1/L5 descriptors.

---

### Outcome-to-Teaching, Practice, and Assessment Map

| Outcome (L20–23) | Teaching | Practice / Prompts | Assessment | Coverage Verdict |
|---|---|---|---|---|
| **O1**: Create and edit plain text files using `nano` from the terminal without depending on a graphical editor | Why Terminal Editing Exists (L33–58), Opening/Editing/Saving/Exiting (L91–191), Verify/Reopen (L193–240), Move/Search/Cut/Paste (L242–271) | Guided `hello.txt` create/edit (L111–227); in-body prompts L60, L231, L262; Exercise Parts 1–2, 4 (L468–520, L578–613) | Quiz Q1 (L404), Q2 (L411), Q7 (L446), Q8 (L453) | **Covered** (gap: `Ctrl+K`/`U` and `Ctrl+W` have no hands-on exercise step) |
| **O2**: Implement and verify a simple Bash script that combines multiple commands into one repeatable file | Write Your First Script (L273–347) | Guided `my-first-script.sh` (L279–341); Exercise Part 3 (`kitchen-report.sh`, L522–576), Part 4 (L578–613) | Quiz Q4 (L425), Q7 (L446) | **Covered, prescriptive** (no from-spec script writing; Part 3 is verbatim copy-paste) |
| **O3**: Diagnose and fix execute-permission problems with `chmod +x` when a script cannot run directly | Permission default, `ls -l`, `chmod +x`, `./` vs `PATH`, `execve`/`noexec`, 3-layer debugging (L304–347) | Prompt L306 (`./my-first-script.sh`); Exercise Parts 3–4 (L548–555, L578–613) | Quiz Q3 (L418) | **Partially flawed** (missing `ls -l` before/after; `chmod +x` scope imprecision; Q3 contradicts L343 on syntax errors) |
| **O4**: Compare and choose between `nano`, `vim`, `cat`, and **other file-viewing approaches** for a specific editing situation | Meet `nano` (L69–89: `nano` vs `vim`, `nano` vs `cat`); L209 (defers `less` to "later modules"); Use Editing Judgment (L351–355); Alternatives (L383–389, omits all viewers) | Prompt L82 (`cat` missing file). **Zero hands-on exercise tasks.** | Quiz Q5 (L432: `nano` vs `vim`), Q6 (L439: `cat` vs `nano`, defers pager) | **Gapped / Untaught clause** (ignores 0.4's `head`/`tail`; false promise of later `less` module; no viewer row in alternatives table; no exercise task) |

---

### Module Scores (D1–D8)

**Pass threshold**: sum ≥ 33/40 **AND** every dimension ≥ 4. **Result**: **26/40 — FAIL** (6 dimensions below floor).

| Dimension | Score | Rationale |
|---|---|---|
| D1 Learning Outcomes | **3/5** | Clear L3–L5 verbs, but O4 promises "other file-viewing approaches" that are never taught (ignoring 0.4's `head`/`tail` and falsely promising `less` in later modules) and omitted from the alternatives table and exercise. |
| D2 Scaffolding & Structure | **3/5** | Core progression (buffer→`nano`→verify→script→`chmod`→debug) is solid, but fails 4/5 due to broken 0.4 bridges (`head`/`tail`, `ls -l`), unintroduced `file` (L355), four overlapping back-end summary sections (L349–401), and `Success criteria:` placed *after* `Part 5: Clean up` (`rm`). |
| D3 Active Learning | **3/5** | Good touchpoint count (6 prompts, 8 quiz items, 5-part lab), but 3 of 6 in-body prompts fail Prediction & Transfer Clauses 2–3 (L359 duplicates Q8; L262 is ill-posed; L306 inverts run-before-predict), and `Ctrl+K`/`U`/`W` are never practiced hands-on. |
| D4 Real-World Connection | **4/5** | Labeled hypothetical remote-config scenario (L27), realistic failure layers (`noexec`, binary corruption, wrong host/dir, YAML indentation), and sound safety habits (disposable workspace, explicit `rm`). |
| D5 Assessment Alignment | **3/5** | Mostly scenario-based quiz with solid *why* explanations, but O4's viewer comparison is unassessed, Q3 (L421) contradicts L343 on unterminated-quote line numbers, Parts 1–3 are pure transcription, and Part 4 spoils its own bug by making learners hand-type the missing quote. |
| D6 Cognitive Load | **3/5** | Useful editing-loop diagram and nano mocks, but heavy **BLOAT**: 7,457 words (4,615 body words) with 6–7× repetition of `cat`-vs-`nano` and `hostname`/`pwd`, 4× verbatim `noexec` boilerplate, near-duplicate prose at L353 vs L383, plus untaught `file` and `standard input` jargon. |
| D7 Engagement & Motivation | **4/5** | Calm, respectful, beginner-appropriate tone with restrained kitchen-memo framing and no gimmicks; trimming L349–401 redundancy will also fix back-half pacing drag. |
| D8 Practitioner Depth (`[MEDIUM]`) | **3/5** | Has dedicated Patterns/Alternatives sections and layered debugging, but the `[MEDIUM]` Alternatives table (L385–389) omits all file viewers (substituting `./script.sh`), `chmod +x` blurs owner-only vs umask-masked class bits, and `file` lacks output examples. |
| **Sum** | **26/40** | **FAIL** (threshold: ≥ 33/40 and all ≥ 4) |

---

### Lab Scores (L1–L5)

**Pass threshold**: sum ≥ 21/25 **AND** every dimension ≥ 4. **Result**: **15/25 — FAIL** (all 5 dimensions below floor).

| Dimension | Score | Rationale |
|---|---|---|
| L1 Scenario-Based Design | **3/5** | Coherent "Kitchen Memo Board" scenario, but Parts 1–3 are 100% prescriptive copy-paste (rubric L1=3), and Part 4 makes the learner hand-type the broken script verbatim. |
| L2 Progressive Difficulty | **3/5** | Parts 1–3 stay flat at copy-paste difficulty before jumping to Part 4; no middle faded-scaffolding step, no from-spec script writing, and no practice of `Ctrl+K`/`U`, `Ctrl+W`, or tool selection. |
| L3 Understanding Over Memorization | **3/5** | Part 4 tests 2-layer diagnosis, but Parts 1–3 verify transcription only, and hand-typing the missing quote at L585 undermines independent bug discovery. |
| L4 Hint & Feedback Quality | **3/5** | Part 4 has only a 1-line permission-layer hint (L596) before the full solution reveal (no parsing-layer hint tier); the reveal leaks untaught `"Bash 5.3.9 ... standard input"` wording mismatched to `./broken-report.sh`; Parts 1–3 lack error-recovery cues. |
| L5 Transfer Potential | **3/5** | Core loop is transferable and briefly linked to YAML/configs at L462, but the lab lacks any end-of-exercise reflection prompt or open-ended transfer challenge—and runs `rm` cleanup (L627) before `Success criteria:` (L630). |
| **Sum** | **15/25** | **FAIL** (threshold: ≥ 21/25 and all ≥ 4) |

---

### Prediction and Transfer Review

| Field | Evidence |
|---|---|
| Reviewed page revision and digest | HEAD `706ad6c60c8c348a78c9139f25cb0cceadab0e4c`, blob `332bab4baba8dd1f046508ed933f7a0a93a509b0`, SHA-256 `eb3eb519e647f72af8d7ce04836596d1ab39fe19ef606be8a7c6bac7e489bea4` |
| Card heading and opening outcome or task line | None (no dedicated card section) |
| Card count and placement | **0 cards** (6 in-body prediction prompts inspected below; permitted under Clauses 1 & 4) |

| In-Body Prompt | Prompt & Reveal Lines | Distinct Inference, Diagnosis, or Action | Feedback & Rendered Disclosure | Disposition / Preserved Content |
|---|---|---|---|---|
| Prompt 1 (buffer vs disk) | L60; `<details>` L62–67 | Distinguishes unsaved buffer from disk file; overlaps Q1 (L404), which adds `pwd` check | Closed `<details>`, explains *why*; **rendered UI unverified** | Keep (tighten L37–41 so answer isn't repeated 3× immediately above) |
| Prompt 2 (`cat` missing file) | L82; `<details>` L84–89 | Distinct: editor file creation vs viewer requiring existing file | Closed `<details>`, explains *why*; **rendered UI unverified** | Keep |
| Prompt 3 (`/tmp` workspace) | L231; `<details>` L233–238 | Distinct local wrong-directory check (`pwd`, move, redo) | Closed `<details>`, explains *why*; **rendered UI unverified** | Keep |
| Prompt 4 (`Ctrl+W` vs scan) | L262; `<details>` L264–269 | **Fails Clause 2**: contrasts two different tasks (2-line note vs multi-hundred-line file) with no single decision scenario | Closed `<details>`, explains *why*; **rendered UI unverified** | Rewrite around one concrete large-file scenario |
| Prompt 5 (`./my-first-script.sh`) | L306–310; `<details>` L312–317 | Distinct: script text vs execute permission | **Fails Clause 3**: L306 instructs `"run the script directly and predict the result"` (run before predict); **rendered UI unverified** | Reorder instruction so prediction precedes execution |
| Prompt 6 (remote hostname) | L359; `<details>` L361–366 | **Fails Clause 2**: exact duplicate of Quiz Q8 (L453–458) — same remote-service condition and `hostname`/`pwd` answer | Closed `<details>`, explains *why*; **rendered UI unverified** | **Retire** L359–366; preserve `"unrecognized prompt hostname"` detail inside Quiz Q8 |

| Clause | Result | Page Lines & Evidence |
|---|---|---|
| 1. Heading and outcome or task | **N/A (0 cards)** | Zero dedicated cards; permitted under Clauses 1 & 4. |
| 2. Distinct reasoning and preserved content | **FAIL** | Prompt 6 (L359–366) duplicates Quiz Q8 (L453–458); Prompt 4 (L262–269) poses two different scenarios instead of one decision case. |
| 3. Card/in-body order, feedback, disclosure | **FAIL (static); rendered unverified** | Prompt 5 (L306–310) tells learner to run `./my-first-script.sh` before predicting; all 6 `<details>` blocks are closed-by-default in Markdown with *why* feedback, but rendered browser behavior was not verified. |
| 4. Count and placement | **PASS** | 0 cards (within 0–4 range). |
| 5. Transition and scope copy | **FAIL** | L209 and L442 defer `less`/pagers to a nonexistent "later module" instead of accurately scoping against Module 0.4 (`head`/`tail`); L78 scope note is good and should stay. |

---

### Material Findings (Blocking — `NEEDS_CHANGES`)

1. **[ACCURACY / OUTCOME GAP] Outcome 4 promises "other file-viewing approaches", ignores Module 0.4's `head`/`tail`, and falsely promises a later `less`/pager module**
   - **Locations & Quotes**:
     - L23: `"- **Compare and choose** between \`nano\`, \`vim\`, \`cat\`, and other file-viewing approaches for a specific editing situation."`
     - L209: `"If the file is long, later modules will introduce viewers such as \`less\`, which let you scroll without editing."`
     - L385–389 (`When You'd Use This vs Alternatives` table): lists only `nano`, `vim`, and `./script.sh` (no file-viewer row).
     - L442 (Quiz Q6): `"If the file is too long for comfortable printing, a pager is better than an editor, but that appears in a later module."`
   - **Evidence**: Module 0.4 ([module-0.4-files-and-directories.md](../../../src/content/docs/prerequisites/zero-to-terminal/module-0.4-files-and-directories.md#L21)) already taught `cat`, `head`, and `tail`, yet 0.5 never mentions them. `rg` across `src/content/docs/prerequisites/` confirms zero later modules teach `less` or a pager.
   - **Learner consequence**: Stated outcome is undelivered; prerequisite knowledge from 0.4 is orphaned; learners are misled about upcoming modules.
   - **Smallest repair**: Bridge explicitly to 0.4's `head` and `tail` alongside `cat`, briefly characterize pagers like `less` as interactive read-only viewers without promising a nonexistent later module, restore a file-viewer row in the decision table (replacing the off-topic `./script.sh` row), and add a viewer-choice check in Q6 or the exercise.

2. **[BLOAT] Heavy cross-section repetition across four overlapping judgment/reference sections and redundant prose**
   - **Locations & Quotes**:
     - L353 (`Use Editing Judgment`): `"Use \`cat\` when the file is short and you only need to view it. Use \`nano\` when you need a simple edit... Use \`vim\` when you already know its modes... Use a graphical editor on your laptop..."` vs. L383 (`When You'd Use This vs Alternatives`): `"If there is no change to make, use a viewer. If the change is small... use \`nano\`. If the edit is complex... use \`vim\`. If you are working on a local project... a graphical code editor..."` (near-duplicate 30 lines apart).
     - Repetition counts across page: `cat` vs `nano` (7×: L80, 209, 353, 376, 383, 397, 440–442); `hostname`+`pwd` (6×: L229, 231–238, 359–366, 379, 398, 453–458); buffer-vs-disk (L37, 39, 41 repeat the same point back-to-back); `noexec`/ask-instructor boilerplate repeated verbatim 4× (L343, 421, 548, 603); script-repeatability repeated in consecutive paragraphs (L300–302).
   - **Learner consequence**: Inflates a 4-outcome beginner page to 7,457 words ("80–100 minutes"), inducing cognitive fatigue and burying distinct guidance.
   - **Smallest repair**: Merge `Use Editing Judgment` (L349–367) and `When You'd Use This vs Alternatives` (L381–390) into one concise decision section keeping the unique binary-file and config/YAML warnings (L355–357) and one complete comparison table; compress L37–41 into one paragraph + diagram and L300–302 into one paragraph; keep the full `noexec`/path-access caveat at L343 and replace verbatim repeats at L548/L603 with a brief pointer.
   - **Impact of cuts on outcome coverage**: **Zero loss**. O1 retains buffer-vs-disk explanation, diagram, walkthrough, Prompt 1, Q1/Q2/Q7, and Parts 1–2; O2 retains script rationale, walkthrough, Q4/Q7, and Parts 3–4; O3 retains L343 `execve`/`noexec` coverage, Q3, and Parts 3–4; O4 *gains* clarity via one non-redundant decision table.

3. **[ACTIVE LEARNING / CLAUSES 2 & 3] Three of six in-body prediction prompts violate Prediction & Transfer clauses**
   - **Locations & Quotes**:
     - L359–366 (Prompt 6): `"Exercise scenario: you are about to change a remote service configuration, and you notice your terminal prompt includes a hostname you do not recognize."` — duplicates Quiz Q8 (L454: `"You are connected to a remote host and about to edit a file that controls a practice service. What two commands help prevent an edit in the wrong place?"`).
     - L262 (Prompt 4): `"Pause and predict: which approach would you choose here and why — manually scanning a two-line note, or using Ctrl+W to find a setting in a file with several hundred lines?"` — no single scenario condition ("here") to choose under.
     - L306 (Prompt 5): `"Before running \`chmod\`, run the script directly and predict the result."` — puts running the command before predicting its outcome.
   - **Learner consequence**: Duplicate recall breaks engagement; ill-posed contrast teaches no decision rule; run-before-predict eliminates genuine prediction.
   - **Smallest repair**: Retire Prompt 6 (moving `"unrecognized prompt hostname"` into Q8 — zero outcome loss since Q8 covers remote context); rewrite Prompt 4 around one concrete multi-hundred-line config search case; reorder Prompt 5 to ask the learner to predict *before* running `./my-first-script.sh`.

4. **[UNDER-EXPLANATION / PRECISION] `chmod +x` described as setting the "owner execute bit" with no before/after `ls -l` output**
   - **Locations & Quotes**:
     - L319: `"Inspect the mode of your owned practice script. If the owner execute bit is missing, add execute permission with \`chmod +x\`."` (repeated at L378, L389, L400, L421, L603); L321–324 shows `ls -l` and `chmod +x` with no expected output.
   - **Learner consequence**: Beginners who just learned `ls -l` triplets in Module 0.4 are never shown `-rw-r--r--` changing to `-rwxr-xr-x`, and are left confused when `chmod +x` adds `x` to group and others too (all bits allowed by `umask`), rather than owner-only (`chmod u+x`).
   - **Smallest repair**: Add an illustrative before/after `ls -l` snippet after L324 (`-rw-r--r--` → `-rwxr-xr-x`) with one sentence connecting to Module 0.4 and noting that `+x` adds execute for all classes permitted by `umask` (whereas `chmod u+x` limits it to the owner).

5. **[UNDER-EXPLANATION / SOURCE GAP] `file filename` recommended twice without explaining its output or citing it**
   - **Locations & Quotes**: L355 (`"When you are unsure, run \`file filename\` before editing."`), L399 (`"Run \`file filename\` when unsure"`). Never taught in Modules 0.1–0.5 and absent from `## Sources` (L641–652).
   - **Learner consequence**: Beginners cannot interpret `file` output to distinguish safe plain text from binary files.
   - **Smallest repair**: Add one parenthetical showing typical text vs. binary output (e.g., `ASCII text` / `Bourne-Again shell script` vs. `ELF` executable / `PNG image data`) and cite `file(1)` in the source pass.

6. **[FEEDBACK / INTERNAL CONTRADICTION] Quiz Q3 contradicts L343 on Bash syntax-error line reporting**
   - **Location & Quote**: L421: `"A subsequent Bash syntax error belongs to the interpreter-parsing layer and requires inspecting the reported line instead."` (vs. L343: `"For an unterminated quote, Bash can report the end of the file; look upward for a quote without a match."`).
   - **Learner consequence**: Reinforces the exact false rule that causes beginners to misdiagnose Part 4.
   - **Smallest repair**: Append `"—or looking upward from the reported line when an unterminated quote is reported near end-of-file"` at L421.

7. **[EXERCISE ORDERING / SETUP / WORKFLOW] Cleanup runs before Success Criteria and breaks if walkthrough files are absent**
   - **Locations & Quotes**:
     - L615–628 (`### Part 5: Clean up`): `"rm hello.txt kitchen-memo.txt kitchen-report.sh my-first-script.sh broken-report.sh"`
     - L630–633 (`Success criteria:`): placed *after* Part 5 `rm`, and checks walkthrough file `hello.txt` (`"You created \`hello.txt\` and verified it with \`cat\`."`) rather than solely exercise deliverables.
     - L464 & L573: Part 3 expected `ls` output and Part 5 `rm` assume `hello.txt` and `my-first-script.sh` from the body walkthrough exist in the same session, even though L464 tells skipping learners only to `"complete its setup first"`.
   - **Learner consequence**: Following the exercise in order deletes all artifacts before self-checking success criteria, and learners starting the exercise in a fresh workspace hit `rm: No such file or directory` errors.
   - **Smallest repair**: Move `### Success Criteria` above `### Part 5: Clean up` (matching Module 0.4), make Part 5 remove only exercise-created files (with a separate note for walkthrough files if present), and align Success Criteria to the exercise tasks.

8. **[EXERCISE DESIGN / FEEDBACK] Prescriptive Parts 1–3, spoiled Part 4 setup, missing parsing hint tier, leaked stdin test jargon, and no transfer task**
   - **Locations & Quotes**:
     - L468–576 (Parts 1–3): every line of `kitchen-memo.txt` and `kitchen-report.sh` is verbatim copy-paste.
     - L580–589 (Part 4): `"type this content inside the editor, including the intentional mistakes"` (`echo "=== Broken Kitchen Report ===`), yet L591 claims `"nobody tells you which layer fails first"`.
     - L593–598: single 1-line hint (`"Check whether the script can start before looking for a problem in its contents."`) covers only permissions; no second-tier hint for the parsing error.
     - L605–608 (Part 4 reveal): `"For example, Bash 5.3.9 reported this when reading the script through standard input... bash: line 5: unexpected EOF while looking for matching \`\"'"` — introduces untaught `"standard input"` jargon and mismatches direct `./broken-report.sh` invocation.
     - L615–640: no end-of-lab reflection or open-ended transfer challenge.
   - **Learner consequence**: Learners practice transcription rather than authoring, see the Part 4 missing quote while typing it, jump straight from a permission hint to the full answer if stuck on parsing, encounter unfamiliar stdin wording, and never practice transferring the workflow or `Ctrl+K`/`U`/`W`.
   - **Smallest repair**: (a) Add a brief faded-scaffolding step in Part 2/3 (e.g., use `Ctrl+W` and `Ctrl+K`/`U` to reorder a memo item, or write one new `echo` + command-substitution line from spec); (b) in Part 4, acknowledge the bug is planted to practice reading two-layer errors, add a second-tier parsing hint (e.g., `"Hint 2 (parsing): if Bash reports unexpected EOF, scan upward from that line for an unclosed quote"`), and replace `"reading the script through standard input"` / `bash: line 5:` with an accurately labeled `./broken-report.sh` example; (c) add one short transfer/reflection challenge before Success Criteria (e.g., choose the right tool for a 10,000-line log vs. a 5-line config, or write a tiny 4-line status script from requirements).

---

### Optional Nits (Non-Blocking)
- **Terminology link (L298 vs. L524)**: L298 explains `$(date)` without naming it, while L524 uses `"command substitution"` without linking back; add `(command substitution)` at L298.
- **Duplicate `Ctrl+O`/`Ctrl+X` walkthrough phrasing (L167–191 vs. L223, L486, L516)**: Minor trimming once the main loop is established would further ease reading load.
- **Legacy verifier `Did You Know?` false positive**: Track under `#3744` verifier migration rather than padding a `## Did You Know?` section into this page.

---

### Canonical Editorial Disposition
- **Verdict**: **`NEEDS_CHANGES`**
- **Module**: 26/40 (D1=3, D2=3, D3=3, D4=4, D5=3, D6=3, D7=4, D8=3) — below 33/40 total and 4/5 per-dimension floor.
- **Lab**: 15/25 (L1=3, L2=3, L3=3, L4=3, L5=3) — below 21/25 total and 4/5 per-dimension floor.
- **Separate gates (not decided here)**: Source verification, lab execution/automation, and public deployment remain separate. Parent owns repair dispatch and final disposition.
