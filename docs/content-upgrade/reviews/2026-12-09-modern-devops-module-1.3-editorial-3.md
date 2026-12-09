# Modern DevOps 1.3 third editorial (#2278)

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google, native AGY, high effort, read-only) |
| Task and run nonce | `turn-kd-38-md13prep-ed3`, `a139d30f11b64dfb9e9a9055c1817977` |
| Pinned head | `4baf9545ac0eadbce4204b148dd722aa81c2194b` |
| Page | 545 lines, SHA-256 `0deda091298a3371770e4e3053936198c37a0e91278806b5eeac3e6d628b64e6` |
| Started UTC | `2026-12-09T04:10:44.810965+00:00` |
| Finished UTC | `2026-12-09T04:15:48.053493+00:00` |
| Duration | 292.837 seconds |
| Prompt SHA-256 | `c2c89cf27b3e55a671259b22e729eb28c939564a74049477b6e3f348c74b3d76` |
| Dispatch result SHA-256 | `10efad6814a49381ab42ff565363648f832760d6774085592c00bd157a72b262` |
| Return code | 0 |
| Recorded UTC | `2026-12-09T04:20:24Z` |
| Verdict | NEEDS_CHANGES. Module 23/40 (D1 3, D2 3, D3 3, D4 3, D5 3, D6 3, D7 2, D8 3). Lab 15/25 (L1 3, L2 3, L3 3, L4 3, L5 3). Citation Gate passed. Prediction clauses 2, 3, and 5 failed. Clauses 1 and 4 passed. |

The reply below is the dispatch result, verbatim. Filesystem locations in the reply are already `[redacted]`. This is the repeat editorial of the 545-line page at the pinned head above. It is not the review of record. The floors failed. The brief allows one repeat after a material finding; this call is that repeat. A further editorial needs the driver's decision. The page bytes were not changed after this call.

---

## 1. Verdict

**NEEDS_CHANGES**

- **Module sum:** `23/40` (pass requires every dimension `>= 4` and sum `>= 33/40`)
  - D1 Learning Outcomes: `3/5`
  - D2 Scaffolding & Structure: `3/5`
  - D3 Active Learning: `3/5`
  - D4 Real-World Connection: `3/5`
  - D5 Assessment Alignment: `3/5`
  - D6 Cognitive Load Management: `3/5`
  - D7 Engagement & Motivation: `2/5`
  - D8 Practitioner Depth (`[MEDIUM]`): `3/5`
- **Lab sum:** `15/25` (pass requires every dimension `>= 4` and sum `>= 21/25`)
  - L1 Scenario-Based Design: `3/5`
  - L2 Progressive Difficulty: `3/5`
  - L3 Understanding Over Memorization: `3/5`
  - L4 Hint & Feedback Quality: `3/5`
  - L5 Transfer Potential: `3/5`

---

## 2. Provenance

- **HEAD:** `4baf9545ac0eadbce4204b148dd722aa81c2194b` (matches pinned head)
- **Branch:** `agy/turn-kd-38-md13prep-ed3` (`git status --short --branch` clean)
- **Working directory:** `[redacted]`
- **Page path:** `src/content/docs/prerequisites/modern-devops/module-1.3-cicd-pipelines.md`
- **Line count:** `545` (`wc -l`)
- **Page SHA-256:** `0deda091298a3371770e4e3053936198c37a0e91278806b5eeac3e6d628b64e6` (`sha256sum`)
- **Timestamp:** `Wed Dec  9 04:11:10 AM UTC 2026` (`date -u`)
- **Additional read-only check:** `.venv/bin/python -I scripts/labs/lab_proof.py check scripts/labs/proofs/md-1.3-cicd-pipelines.json` exited `0` (6 blocks, 34 statements bound to page SHA-256 `0deda091298a3371770e4e3053936198c37a0e91278806b5eeac3e6d628b64e6`).
- **Governing files opened:**
  - `docs/quality-rubric.md`
  - `docs/review-contract.md`
  - `docs/labs/README.md`
  - `agents_extensions/claude/rules/durable-vendor-content.md`
  - `agents_extensions/claude/rules/module-quality.md`
  - `docs/pins/kubernetes.yaml`
  - `docs/content-upgrade/page-completion-plan.md`
  - `docs/content-upgrade/reviews/2026-12-09-modern-devops-module-1.3-source-repair.md` (section "Ed2 repair")
  - `scripts/labs/proofs/md-1.3-cicd-pipelines.json` (lab proof binding)
  - `src/content/docs/prerequisites/modern-devops/module-1.3-cicd-pipelines.md` (reviewed page)
- **Note:** This is a fresh whole-page editorial only, not a review of record and not a source-accuracy verdict.

---

## 3. Citation Gate

**PASS**

- **Failing lines:** None.
- **Evidence:** No unsourced war stories appear (line 27 is explicitly labeled `**Hypothetical scenario:**`). Concrete external claims about CNCF glossary terms (lines 37, 39, 41), Kubernetes images and Deployments (lines 69, 108–125), OCI image descriptor v1.1.1 (line 71), dated vendor/project capabilities (lines 89–96), OpenGitOps v1.0.0 (line 127), and Bash/GNU coreutils options (lines 159, 224–230) carry inline citations and are listed in `## Sources` (lines 518–541). Semantic support of those sources remains owned by the separate source round.

---

## 4. Module Score Table

| Dimension | Score | Line Evidence | Rationale |
| --- | --- | --- | --- |
| D1 Learning Outcomes | 3/5 | 17–23, 91, 110, 125, 200–205, 514 | Action verbs (`Apply`, `Distinguish`, `Compare`, `Decide`) reach Level 3–4 on the surface, but Outcome 3 is misaligned with the content (line 91 lists Jenkins's common uses, not a run structure—confirmed by SC 4 at line 514—and Quiz 4 is broken), Outcome 4's named exceptions (Recreate manual delete, `revisionHistoryLimit: 0`) go unassessed, and Outcomes 2–4 are phrased around "pinned sentences" rather than engineering skills. |
| D2 Scaffolding & Structure | 3/5 | 25–31, 33–79, 81–102, 131–175, 441–492 | Prerequisites are linked and core sections follow a logical arc with an ASCII flow diagram (43–52) and a verbal worked example (75–77). However, the Tool snapshot (87–96) fuses workflow runners with security scanners/signers/specs under the wrong header `What a run is, on that page`, SLSA (96) is an unused orphan row, `sha256sum` output format is referenced at line 77 before `sha256sum(1)` is introduced, Patterns/Decision Guide/Common Mistakes repeat rather than build on earlier sections, and `### Stretch` (441–450) precedes the `### Cleanup` rule it tests (452–492). |
| D3 Active Learning | 3/5 | 56–63, 114–121, 177–212, 314–321, 441–450, 494–507 | Pause #1 (56–63) works well and multiple touchpoints exist, but Quiz 4 (200–205) is unanswerable without opening the solution (no behaviors in the prompt), Pause #2 (114–121) is circular, Task 2 Predict (314) and Stretch (443) ask for output strings not yet shown, and Quiz 1/2/5 plus Transfer lean heavily on sentence recall rather than genuine analysis or decision-making. |
| D4 Real-World Connection | 3/5 | 27, 69, 110, 125, 141–156, 161–175 | Grounded in real failure modes (mutable `:latest` tags, `revisionHistoryLimit: 0`, Recreate manual-delete behavior, rebuilt artifacts under the same filename). Falls short of 4 because operational tradeoffs (delivery vs deployment, Recreate downtime vs RollingUpdate coexistence, runner models) are unexplained, the hypothetical (27) omits concrete operational impact, and items like "Reading the Cosign row as a test of application logic" (175) frame mistakes around reading the lesson rather than realistic engineering decisions. |
| D5 Assessment Alignment | 3/5 | 177–212, 271–439, 494–507, 511–516 | Quiz mixes basic scenarios with recall; Quiz 4 is broken; Outcome 4's Recreate manual-delete and `revisionHistoryLimit: 0` exceptions are never assessed; Quiz answers mostly echo quoted text rather than explaining operational why; and the exercise remains guided script execution with silent `test` failures in interactive Bash (392, 430, 434). |
| D6 Cognitive Load Management | 3/5 | 43–52, 75–79, 87–96, 123, 131–175, 441–450 | Chunking, section boundaries, and the integrated ASCII diagram (43–52) help, but extraneous load is high: defensive meta-commentary ("product sentences", "does not print a checksum value", "does not quote the tutorial"), an 8-row mixed-axis table introducing unexplained terms (`CRD`, `IaC`, `SLSA` levels/tracks/provenance), six-fold repetition across Core/Patterns/Decision Guide/Mistakes/Quiz/Transfer, and out-of-order Stretch and `sha256sum` format references. |
| D7 Engagement & Motivation | 2/5 | 20–22, 77–79, 85, 98–104, 123, 133, 143, 163, 175, 194, 511 | Readable and organized, but flat, mechanical, and defensive throughout. Constant self-reference to "pinned sentences", "the Cosign row", "a row is a sentence you can point to", and what the lesson does not quote reads like a compliance audit rather than an authoritative practitioner teaching CI/CD. |
| D8 Practitioner Depth (`[MEDIUM]`) | 3/5 | 69, 87–96, 108–129, 131–175 | Has `[MEDIUM]` headings (`Patterns`, `Decision guide`, `Common Mistakes`), a tool table, and some "why not" caveats (`:latest`, `revisionHistoryLimit: 0`, Recreate vs StatefulSet). Fails 4 because Patterns (131–140), Decision guide (141–156), and Common Mistakes (161–175) repackage the earlier quoted sentences without actionable "when to choose X vs Y" decision criteria, operational tradeoffs, or explanation of why constraints like `maxUnavailable: 0` + `maxSurge: 0` cannot work. |

---

## 5. Lab Score Table

| Dimension | Score | Line Evidence | Rationale |
| --- | --- | --- | --- |
| L1 Scenario-Based Design | 3/5 | 27, 216–232, 234–439, 516 | Sets up a coherent local artifact-identity rehearsal and states a goal per task, but `**Before you run it.**` and `**What you should see and why.**` appear above the hints and describe what "the block" / "the script" runs and prints, while SC 6 (516) requires five exact echo strings omitted from Tasks 1, 3, and 4 Approach hints—making the lab functionally prescriptive. |
| L2 Progressive Difficulty | 3/5 | 234–450 | Steps build sequentially on prior state (setup -> store -> conditional gate -> promote -> break/restore), but difficulty plateaus after Task 2 (Tasks 3 and 4 repeat the same `cp`/`sha256sum`/`cut`/`test` pattern without combining other module concepts), and `### Stretch` (441–450) tests the Bash cleanup path guard out of order rather than a harder CI/CD challenge. |
| L3 Understanding Over Memorization | 3/5 | 303, 314–327, 365, 392–394, 403–405, 430–436, 441–450, 494–507 | Includes Predict, Stretch, Transfer, and "and why" notes, but has concrete verification and reasoning defects: bare `test` in Tasks 3–4 (392, 430, 434) fails silently in an interactive shell while subsequent `printf` lines still print `promoted stored bytes` / `bytes restored`; Task 1 writes `promoted/current` prematurely (303) and Task 4 claims to restore an unbroken pointer (405, 435); Task 2 Predict and Stretch ask for strings not yet shown; Transfer is recall-only. |
| L4 Hint & Feedback Quality | 3/5 | 232, 238–492 | Three-tier hints (Concept, Approach, Command) and `**If you see**` diagnostics are present for every task. Fails 4 because `**Before you run it.**` spoils implementation details (`cut` delimiter/field, `if` comparison) above the Concept hint, and `**If you see** test fail` (365, 403) points to a silent failure learners will not see in an interactive shell. |
| L5 Transfer Potential | 3/5 | 216, 279, 494–507 | The content-addressed store + checksum gate pattern transfers cleanly to OCI digests, and `### Transfer` connects the lab to the Kubernetes images page. Fails 4 because Transfer asks three recall questions (with `Digest` leaked in `<summary>` at line 501) rather than posing a new scenario for the learner to generalize or decide on. |

---

## 6. Prediction and Transfer Clause Table

| Field | Evidence |
| --- | --- |
| Reviewed page revision and digest | `4baf9545ac0eadbce4204b148dd722aa81c2194b` / SHA-256 `0deda091298a3371770e4e3053936198c37a0e91278806b5eeac3e6d628b64e6` |
| Card heading and opening outcome or task line | `### Transfer` (line 494); opening sentence: `This practises the outcome on a moved tag versus a digest.` (line 496) |
| Card count and placement | 1 card (`### Transfer`, lines 494–507), placed after `### Cleanup` (452–492) and immediately before `### Success criteria` (509–516). Also checked in-body prompts at lines 56–63, 114–121, 314–321, and 441–450. |

| Clause | Result | Page Lines and Evidence |
| --- | --- | --- |
| 1. Heading and outcome or task | **PASS** | Line 494 has a dedicated heading (`### Transfer`, though generic) and line 496 explicitly names the stated outcome ("a moved tag versus a digest"). |
| 2. Distinct reasoning and preserved content | **FAIL** | `### Transfer` (496–505) asks three recall questions that duplicate Quiz 5 (207–212, fixed digest vs moved tag) and repeat the exercise's own path/disclaimer (216, 279) instead of requiring a distinct inference/diagnosis/action. In-body Pause #2 (114–119) is circular recall of line 112. Task 2 Predict (314) and Stretch (443) lack required information (`promotion refused` / `refusing cleanup` are only defined later). |
| 3. Card and in-body prompt order, feedback and rendered disclosure | **FAIL** | Transfer `<summary>` at line 501 (`Digest, stand-in, and what the checksum is not`) leaks the answer (`Digest`) to the first question at line 498, and hides unrelated `**Lesson advice.**` (MD13-G008, line 503) inside the disclosure. Pause #2 (114–119) puts its answer inside the prompt and mislabels `maxUnavailable` as a "surge value" in `<summary>` (117). Pause #1 (56–63) passes. |
| 4. Count and placement | **PASS** | 1 card (within 0–4), placed after all exercise tasks and Cleanup (452–492) and before `### Success criteria` (509–516). |
| 5. Transition and scope copy | **FAIL** | Multiple defensive meta-disclaimers clutter prose without informing a learner decision or setting a meaningful task/safety boundary: line 77 (`This paragraph does not print a checksum value.`), line 79 (`Scanning a target and signing an artifact are product sentences. They live in the snapshot below so a version change edits the table.`), line 123 (`This lesson quotes the Deployment page's canary sentence and the tutorial's name. It does not quote the tutorial, and it does not add a traffic percentage.`), and line 143 (`A row is a sentence you can point to. It is not a score.`). |

---

## 7. Guidance Table

| Claim ID | Line | Premise Verdicts (independent of this lesson) | Advice Soundness & Logical Follow-Through |
| --- | --- | --- | --- |
| `MD13-G002` | 73 | **P1:** Sound (Kubernetes images docs state tags can move and digests are fixed). **P2:** Sound (omitted tag defaults to `latest`; avoid `:latest` in production). | **Sound** (follows from P1–P2; minor tightening: "identity you can verify" relies on digests being content hashes / OCI verification, slightly stronger than "fixed" alone in P1). |
| `MD13-G001` | 98 | **P1:** Sound (GitHub Actions intro describes workflows, jobs, and VM/container runners). **P2:** **Partially unsound**—the top-level Jenkins README lists common uses, not Jenkins's execution/run model (GitLab, Tekton, and Argo parts are sound). | **Unsound as written.** Inherits P2's inaccuracy about Jenkins describing its own model; sentences 2–3 restate P1–P2 rather than giving advice, and sentence 1 ("Match each project to the page that describes that project") is a tautology, not actionable guidance. |
| `MD13-G003` | 102 | **P1:** Sound (OCI descriptor requires `digest` and says to verify retrieved content against it, specifically when consumed via untrusted sources). **P2:** Sound (Cosign README capability). **P3:** Sound (Trivy README targets and scanners). | **Substance follows, form flawed.** The substantive roles follow from P1–P3, but "Read the Cosign row..." and "Read the Trivy row..." reference this lesson's table (absent from P1–P3), and sentence 3 merely restates P1. |
| `MD13-G006` | 129 | **P1:** Sound (OpenGitOps v1.0.0 principle 3 states agents automatically pull desired state). **P2:** Sound (OpenGitOps v1.0.0 does not define "push"). **P3:** Sound (Kubernetes Deployment docs describe Pod replacement, not principle 3). | **Sound.** An external API-calling job is not an automatic pull agent (follows from P1), and the remaining sentences follow directly from P1–P3 (minor self-reference: "The Deployment strategies above"). |
| `MD13-G007` | 218 | **P1:** Sound (`sha256sum(1)` describes printing a SHA256 checksum). **P2:** **Flawed premise framing**—Cosign capability is sound, but "does not describe this lesson's checksum as a signature" embeds a self-reference to this lesson. | **Conclusion follows, wording flawed.** A SHA-256 checksum is not a Cosign signature, but the advice contains a factual/category error ("The sha256sum page prints a checksum"—the *command* prints it, not the man page) and references "The Cosign row". |
| `MD13-G008` | 503 | **P1:** Sound (`sha256sum` prints a checksum of the file it reads). **P2:** **Imprecise**—"a different read" does not change a checksum (reading unchanged bytes twice yields the same checksum); *changed bytes* do, and neither premise establishes that a separate stored file still holds the original bytes. | **Partially sound / incomplete premises.** The practical advice follows once P2 states that modified bytes produce a different checksum and a preserved stored copy holds the original bytes. Also misplaced inside the Transfer `<details>` answer (line 503). |

---

## 8. Material Findings

### M1 — Broken Quiz 4 prompt and Outcome 3 mismatch on Jenkins
- **Lines:** 21, 91, 200–205, 514
- **What is wrong:** Outcome 3 (line 21) requires distinguishing GitHub Actions, GitLab CI, Jenkins, Tekton, and Argo Workflows "by the run structure each pinned page states", but the Jenkins snapshot row (line 91) only lists common uses (building, testing, static code analysis, deployment) rather than a run structure—which Success Criterion 4 (line 514) itself calls "Jenkins to its use list". Additionally, Quiz 4's prompt (`<summary>` at line 201: `"4. Match each behavior to GitHub Actions, GitLab CI, Jenkins, Tekton, or Argo Workflows."`) omits all behaviors; every behavior appears only inside the hidden answer (line 203).
- **Learner-visible effect:** Learners cannot attempt Quiz 4 without revealing the answer, and Outcome 3 cannot be satisfied for Jenkins from the taught content.
- **Smallest repair:** Present the matching descriptions (or concrete tool-selection scenarios) visibly in the Quiz 4 question before the `<details>` answer, and either cite a Jenkins Pipeline/model source page so Jenkins has a run structure or align Outcome 3 accurately with what the Jenkins source covers.

### M2 — Defensive source-audit meta-prose, six-fold repetition, and shallow `[MEDIUM]` depth (BLOAT + UNDER-EXPLANATION)
- **Lines:** 20, 22, 77, 79, 85, 98, 100, 102, 104, 106, 112, 119, 123, 131–176, 194, 511
- **What is wrong:** Throughout the page, prose speaks about its own sentences, table rows, and omissions instead of teaching CI/CD engineering (`This paragraph does not print a checksum value`, `Scanning a target and signing an artifact are product sentences. They live in the snapshot below so a version change edits the table`, `This lesson quotes the Deployment page's canary sentence... It does not quote the tutorial`, `A row is a sentence you can point to`, `Reading the Cosign row as a test of application logic`). Meanwhile, `## Patterns` (131–140), `## Decision guide` (141–156), and `## Common Mistakes` (161–175) repeat the same quoted sentences from lines 37–129 without adding operational tradeoffs, "when to choose X vs Y" decision criteria, or explanations of *why* constraints work (e.g., why `maxUnavailable: 0` + `maxSurge: 0` prevents any Pod replacement, or why a team chooses Recreate vs RollingUpdate or Continuous Delivery vs Continuous Deployment). This violates `docs/review-contract.md` (both BLOAT and UNDER-EXPLANATION) and Prediction/Transfer Clause 5.
- **Learner-visible effect:** The page reads like a source-compliance audit rather than a `[MEDIUM]` DevOps lesson; learners encounter repetitive restatements without building practical decision-making intuition.
- **Smallest repair:** Strip editorial meta-commentary and "sentence/row" framing from learner prose, outcomes, headings, mistakes, and success criteria; deduplicate Patterns, Decision Guide, and Common Mistakes so each section adds distinct sourced rationale, tradeoffs, or realistic failure consequences; explain *why* key constraints (such as both RollingUpdate fields at 0) fail.

### M3 — Mixed-axis Tool Snapshot table and unused SLSA orphan
- **Lines:** 81–96, 100–102
- **What is wrong:** `## Tool snapshot` uses a single table headed `What a run is, on that page` (line 87) for two orthogonal axes: CI/workflow execution engines (lines 89–93) and supply-chain security tools/specs (Trivy, Cosign, SLSA, lines 94–96). Trivy, Cosign, SLSA, and Jenkins do not describe "what a run is". SLSA (line 96) introduces `levels`, `tracks`, `attestation formats`, and `provenance` that are never explained, linked to an outcome, or assessed; `CRD` (93) and `IaC` (94) appear without explanation. This violates `agents_extensions/claude/rules/durable-vendor-content.md` §1 (decompose orthogonal axes) and `docs/review-contract.md` (terms used before explanation).
- **Learner-visible effect:** Learners must parse unrelated tool categories under a misleading header and absorb uncontextualized supply-chain terminology that plays no role in the rest of the lesson.
- **Smallest repair:** Split the dated snapshot into two peer tables with accurate headers (CI/workflow engines vs supply-chain scanning/signing), briefly explain retained acronyms (`CRD`, `IaC`), and either integrate SLSA into a taught outcome and assessment or remove the orphan SLSA row (recording the cut).

### M4 — Active-learning and Prediction/Transfer defects (Clauses 2 & 3, circular Pause #2, unassessed Outcome 4 exceptions)
- **Lines:** 114–121, 193–198, 207–212, 314–327, 441–450, 494–507
- **What is wrong:**
  1. `### Transfer` (494–507) duplicates Quiz 5 (207–212) on fixed digests vs movable tags, asks recall questions about exercise disclaimers/paths rather than a distinct scenario inference (Clause 2 fail), leaks the answer `Digest` in `<summary>` at line 501 (Clause 3 fail), and buries unrelated Task 3 advice (`MD13-G008`, line 503) inside the disclosure.
  2. Pause & Predict #2 (114–121) gives its answer in the question (`when both maxUnavailable and maxSurge are 0` -> `both fields at 0 is the case that sentence refuses`) and mislabels `maxUnavailable` as a "surge value" in `<summary>` (line 117).
  3. Task 2 Predict (314) asks "which message should the gate print?" before `promotion refused` appears anywhere on the page, and `### Stretch` (441–450) asks what the cleanup block prints before `### Cleanup` (452–492) is presented.
  4. Outcome 4 explicitly includes "the exceptions those sentences name" (line 22), yet neither Quiz 3 nor any other assessment tests Recreate's manual-delete exception or `revisionHistoryLimit: 0`.
- **Learner-visible effect:** Learners cannot answer Task 2 Predict or Stretch without reading ahead, have Transfer's answer spoiled by the disclosure label, get no real reasoning check from Pause #2, and are never assessed on Recreate's manual-delete or `revisionHistoryLimit: 0` limits.
- **Smallest repair:** Rewrite `### Transfer` around a single new scenario requiring an inference/decision distinct from Quiz 5, use a non-spoiling `<summary>`, and move `MD13-G008` out of the Transfer answer; replace Pause #2 with a concrete RollingUpdate behavior/rounding prediction (and fix the summary); ensure Task 2 Predict and Stretch reference only rules already visible to the learner; add assessment coverage for Recreate's manual-delete exception and `revisionHistoryLimit: 0`.

### M5 — Hands-On Exercise execution, state, and hint-scaffolding defects
- **Lines:** 234–492, 516
- **What is wrong:**
  1. **Silent interactive `test` failures (lines 365, 392–394, 403, 430–436):** Tasks 3 and 4 run bare `test "$same" = "$digest"`, `test "$broken" != "$digest"`, and `test "$again" = "$digest"` without `set -e` or branching. In a learner's interactive Bash shell, a failing `test` produces no output and execution continues to print `promoted stored bytes` or `bytes restored`, contradicting `**If you see** test fail` (lines 365, 403).
  2. **Premature and contradictory `promoted/current` state (lines 303, 393, 405, 435):** Task 1 writes `$digest` into `promoted/current` before any promotion has occurred (even though Task 2 verifies `promoted/artifact.txt` is absent). Task 3 writes the same value again. Task 4 never modifies `promoted/current`, yet line 405 claims it "restores both the bytes and the pointer" and writes `promoted/current` a third time.
  3. **Prescriptive spoilers above hints and hidden SC 6 strings (lines 240–242, 277–279, 325–327, 367–369, 405–407, 516):** `**Before you run it.**` and `**What you should see and why.**` appear above Concept/Approach/Command hints, revealing implementation choices (`cut` flags, `if` check) before the learner tries the task, while SC 6 (line 516) requires five exact stdout strings absent from Tasks 1, 3, and 4 Approach hints.
  4. **Off-topic, out-of-order Stretch (lines 441–450):** `### Stretch` quizzes the Bash cleanup guard rather than a harder CI/CD problem and sits ahead of `### Cleanup`.
- **Learner-visible effect:** Learners who accidentally copy the changed file in Tasks 3 or 4 see no error and still receive the success message; `promoted/current` misrepresents `promoted/` state during Tasks 1–2 and 4; learners cannot complete the lab from Concept/Approach hints and meet SC 6 without opening the Command hint.
- **Smallest repair:** Guard promotion/restore outputs with explicit `if test ...; then ...; else printf '%s\n' "checksum mismatch"; fi` (or equivalent visible failure branch); write `promoted/current` only on promotion in Task 3 (and actually corrupt/check it in Task 4 if testing pointer recovery); move command-spoiling descriptions out of the pre-hint text and express SC 6 in observable file/checksum outcomes rather than hidden echo markers; move cleanup-guard notes into Cleanup and make Stretch a genuine CI/CD extension after Task 4. Regenerate and re-verify `scripts/labs/proofs/md-1.3-cicd-pipelines.json` for the updated fences.

### M6 — Guidance claim wording, premise, and self-reference defects
- **Lines:** 98, 102, 218, 503
- **What is wrong:** `MD13-G007` (line 218) erroneously says `"The sha256sum page prints a checksum of the file it reads"` (the `sha256sum` utility prints checksums, not the man page), refers to `"The Cosign row"`, and uses a self-referential P2 (`"this lesson's checksum"`). `MD13-G001` (line 98) rests on an inaccurate Jenkins premise (P2) and states a tautology. `MD13-G003` (line 102) references `"the Cosign row"` / `"the Trivy row"` absent from its premises. `MD13-G008` (line 503) relies on an imprecise P2 (`"A changed file is a different read"` rather than changed bytes) and omits the preserved stored copy from its premises.
- **Learner-visible effect:** Learners encounter a literal inaccuracy about `sha256sum(1)`, tautological guidance about matching docs, and table-referential advice rather than durable engineering principles.
- **Smallest repair:** Correct `"The sha256sum page prints"` to `` `sha256sum` prints ``; replace row-referential phrasing with standalone engineering guidance; drop or rewrite `MD13-G001` without mischaracterizing the Jenkins README; tighten `MD13-G008`'s premises to changed bytes plus a preserved stored copy and place it where it applies.

---

## 9. Non-Material Nits

- **N1 (line 203):** Quiz 4's answer repeats a version-sensitive API string (`tekton.dev/v1beta1`) outside the dated snapshot table; keeping versioned API examples strictly inside the dated snapshot better satisfies `agents_extensions/claude/rules/durable-vendor-content.md` §2.
- **N2 (line 77):** `### One file, in words` refers to `sha256sum`'s default output columns before `sha256sum(1)` is introduced or linked (lines 159, 227); linking `sha256sum(1)` on first mention avoids a forward reference.
- **N3 (line 11):** `Time to Complete: 100–130 minutes` is appropriately flagged as a planning estimate matching the hub row, though the actual local Bash rehearsal and reading time is substantially shorter; worth reconciling when the track hub is updated.
- **N4 (lines 56, 114, 314):** Minor punctuation inconsistency across prompt lead-ins (`**Pause and predict**:`, `**Pause and predict:**`, `**Predict.**`).
- **N5 (line 494):** `### Transfer` could use a more descriptive heading naming the skill (e.g., `### Transfer: Verifying Image Digests Across Environments`).

---

## 10. Stated Learning Outcomes: Taught and Practised Check

**No — not every stated learning outcome is fully taught and practised.**

1. **Outcome 1 (line 19 — CNCF glossary stopping points):** Taught (lines 35–54, 135) and practised/assessed (Pause #1 lines 56–63, Quiz 1 lines 179–184, SC 1 line 511).
2. **Outcome 2 (line 20 — checksum identity store/refuse/promote; Trivy vs Cosign contrast):** Taught (lines 75–77, 94–95, 100, 102, 137, 165, 175) and practised/assessed (Tasks 1–4 lines 271–439, Quiz 2 lines 186–191, SC 3 & 6 lines 513, 516), though Tasks 3–4 have silent interactive `test` failures and Quiz 2 only checks Trivy vs Cosign by table recall.
3. **Outcome 3 (line 21 — distinguish all five tools by run structure):** **Not fully taught and not practised.** Line 91 gives Jenkins's common uses rather than a run structure, and Quiz 4 (lines 200–205) omits the behaviors from its prompt so it cannot be practised or assessed.
4. **Outcome 4 (line 22 — compare Recreate, RollingUpdate, canary sentence including named exceptions, and contrast with OpenGitOps principle 3):** Taught (lines 104–129, 147–153, 169–173), but **only partially practised/assessed**—Quiz 3 (193–198) covers RollingUpdate, canary, and principle 3, while Recreate's manual-delete exception and `revisionHistoryLimit: 0` are never assessed anywhere.
5. **Outcome 5 (line 23 — decide tag vs digest; show refusing gate):** Taught (lines 67–73, 137, 154–155, 165–167) and practised/assessed (Task 2 lines 310–359, Quiz 5 lines 207–212, Transfer lines 494–507, SC 2 & 6 lines 512, 516), though Quiz 5 and Transfer overlap and Transfer leaks `Digest` in `<summary>`.
