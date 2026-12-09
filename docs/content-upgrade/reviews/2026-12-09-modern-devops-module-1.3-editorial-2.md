# Modern DevOps 1.3 second editorial (#2278)

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google, native AGY, high effort, read-only) |
| Task and run nonce | `turn-kd-38-md13prep-ed2`, `b00d51a9db7948bab91a289efea56fcc` |
| Pinned head | `95d83d017b7dc7f72e00ff917f49fb27a55d6ae9` |
| Page | 311 lines, SHA-256 `d55df0219ed9f0582d98c0be4eb77827276c1f512684932bb5b7bc54c4b5bae3` |
| Started UTC | `2026-12-09T03:40:26.013134+00:00` |
| Finished UTC | `2026-12-09T03:45:52.396135+00:00` |
| Duration | 316.528 seconds |
| Prompt SHA-256 | `ba661ee96f9a8c71c491f228d5d1ad3f967b322e6bbe1d41f5f81ba6181073d5` |
| Dispatch result SHA-256 | `7638b6f5a6748e02260ef090ad248145ed7ea20ee62a4375a74590554c0bb1ea` |
| Return code | 0 |
| Recorded UTC | `2026-12-09T04:06:49Z` |
| Verdict | NEEDS_CHANGES. Module 21/40 (D1 3, D2 2, D3 3, D4 3, D5 3, D6 3, D7 2, D8 2). Lab 9/25 (L1 2, L2 1, L3 2, L4 2, L5 2). Citation Gate passed. Prediction clauses 1–3 failed. Clauses 4 and 5 passed. |

The reply below is the dispatch result, verbatim. Filesystem locations in the reply are already `[redacted]`. This is the editorial of the 311-line candidate. It is not the review of record. The floors failed, so the page was repaired again before the repeat editorial.

---

### 1. Verdict

**`NEEDS_CHANGES`** (read-only whole-page editorial of the repaired bytes; not a review of record and not a source verdict).

- **Citation Gate:** `PASS` (all concrete external factual claims are traced to inline links and `## Sources`, with no unsourced war stories; upstream quote fidelity belongs to the separate source round).
- **Module scores:** **21/40** (fails both floors: requires every dimension ≥ 4 and sum ≥ 33/40) — **D1:** 3, **D2:** 2, **D3:** 3, **D4:** 3, **D5:** 3, **D6:** 3, **D7:** 2, **D8 (`[MEDIUM]`):** 2.
- **Lab scores (`## Hands-On Exercise`):** **9/25** (fails both floors: requires every dimension ≥ 4 and sum ≥ 21/25) — **L1:** 2, **L2:** 1, **L3:** 2, **L4:** 2, **L5:** 2.
- **Prediction and transfer clauses:** Clauses **1, 2, and 3 FAIL**; Clauses **4 and 5 PASS**.

> **Deterministic checks run in this turn (cwd `[redacted]`):**
> - `.venv/bin/python scripts/check_citations.py src/content/docs/prerequisites/modern-devops/module-1.3-cicd-pipelines.md` → `PASS` (`sources: 22`).
> - `.venv/bin/python -I scripts/labs/lab_proof.py check scripts/labs/proofs/md-1.3-cicd-pipelines.json` → exit 0, bound to exact page SHA-256 (`6` required blocks, `29` statements). Hosted `"Lab proofs on kind"` has not run yet per the preparation record.
> - `.venv/bin/python scripts/quality/verify_module.py src/content/docs/prerequisites/modern-devops/module-1.3-cicd-pipelines.md` → `passed: false` (`tier: T3`; `structure_order_correct: false`, `outcomes_aligned: false`, `sources_all_reachable: false` with 22 offline `fetch_failed` [unknown, not proof of broken URLs]; `anti_fabrication_no_unsourced_anecdote: true`, `hands_on_checkboxes: 0`, `ascii_diagrams: 0`, `mermaid_diagrams: 0`, `tables: 1`, `code_blocks: 6`).

---

### 2. Provenance

- **HEAD:** `95d83d017b7dc7f72e00ff917f49fb27a55d6ae9` (matches pinned head)
- **Branch:** `agy/turn-kd-38-md13prep-ed2` (clean working tree per `git status --short --branch`)
- **Page path:** `src/content/docs/prerequisites/modern-devops/module-1.3-cicd-pipelines.md` (workspace root `[redacted]`)
- **Line count:** `311` (`wc -l`)
- **Page SHA-256:** `d55df0219ed9f0582d98c0be4eb77827276c1f512684932bb5b7bc54c4b5bae3` (matches expected bytes)
- **Timestamp (UTC):** `2026-12-09T03:40:53Z` (`date -u +"%Y-%m-%dT%H:%M:%SZ"`)
- **Governing and context docs opened:**
  - `docs/quality-rubric.md`
  - `docs/review-contract.md`
  - `docs/labs/README.md`
  - `agents_extensions/claude/rules/durable-vendor-content.md` (`.claude/rules/durable-vendor-content.md` is absent in this checkout)
  - `docs/pins/kubernetes.yaml` (confirms exam pin `1.37`; no stale `1.35` pin remains on the page)
  - `docs/content-upgrade/page-completion-plan.md`
  - `docs/content-upgrade/reviews/2026-12-09-modern-devops-module-1.3-source-repair.md`
  - Additional governing/context files inspected: `docs/rubric-profiles/prerequisites.yaml`, `agents_extensions/claude/rules/module-quality.md`, `agents_extensions/shared/skills/module-quality-reviewer/SKILL.md`, `docs/content-upgrade/reviews/2026-12-09-modern-devops-module-1.3-baseline-editorial.md`, `scripts/labs/proofs/md-1.3-cicd-pipelines.json`, `src/content/docs/prerequisites/modern-devops/index.md`

---

### 3. Citation Gate

**`PASS`** — Failing lines: **none**.

- No war stories remain (line 25 is explicitly labeled `**Hypothetical scenario:**`).
- Every concrete factual claim regarding standards, security tooling, CI/CD platforms, Kubernetes behavior, OpenGitOps principles, and coreutils/Bash commands (lines 35–39, 52–64, 74–78, 93–103, 152–158) carries an explicit inline link and a matching entry in `## Sources` (lines 284–307, 22 sources).
- Offline reachability and exact claim-to-source fidelity are unverified here and belong to the separate source round.

---

### 4. Module Score Table

| Dimension | Score | Line Evidence | Rationale |
|---|---:|---|---|
| **D1 Learning Outcomes** | **3/5** | Lines 15–21, 107–142, 144–282 | Five outcomes are explicitly stated, but the rewrite narrows them largely to Bloom's Level 1–2 recall/comprehension (`"Read the pinned Trivy and Cosign sentences"`, `"Match ... to the operating sentence on each pinned page"`, `"Explain"`), duplicates the refusing-gate item across LO2 and LO5, and fails to align LO3 (GitHub Actions, GitLab CI, Jenkins) and LO4 (`RollingUpdate`, canary, OpenGitOps pull) with assessment or practice. |
| **D2 Scaffolding & Structure** | **2/5** | Lines 27, 33–105, 58–64, 77–78, 99, 103 | Prerequisites Modules 1.1 and 1.2 are cited cleanly (lines 27, 103), but there are no narrative bridges between `Three names`, `One checksum, then a decision`, `Tool snapshot`, `What the Deployment page says about replacement`, and `Hands-On Exercise`. Paragraphs stack disconnected doc paraphrases, introduce unexplained terms (`OCI`, `SBOM`, `CVEs`, `Sigstore`, `attestation`, `provenance`, dangling unlinked `"described in managing resources"` at line 99), and offer no worked CI/CD example before practice. |
| **D3 Active Learning** | **3/5** | Lines 41–48, 82–89, 107–142, 144–273 | Contains 2 in-body prompts, a 5-question quiz, a 4-task exercise, and a transfer prompt. Fails Rubric 4 because Prompt 1 (41–48) is duplicated by Quiz Q1 (109–114), Prompt 2 (82–89) is pure 1-line table-lookup recall repeated in Quiz Q4 (130–135), Quiz Q2 (117–119) asks for an unseen lab stdout string 94 lines before the exercise, `### Transfer` (269–273) spoils its answer inline without `<details>`, and the exercise is pure copy-paste. |
| **D4 Real-World Connection** | **3/5** | Lines 25, 52, 56, 80, 95, 101, 146–267 | Grounded in real Kubernetes behaviors (`:latest` tracking/rollback risk, Recreate manual-delete exception, `revisionHistoryLimit: 0`) and a brief hypothetical (line 25). Fails Rubric 4 because operational tradeoffs, realistic pipeline failure modes, and engineering decision criteria across CI/CD models, tools, supply-chain security, and rollout strategies were stripped out (line 80 explicitly forbids discussing strengths or weaknesses) and the exercise uses a synthetic text file in `/tmp`. |
| **D5 Assessment Alignment** | **3/5** | Lines 17–21, 107–142, 144–282 | Matches Rubric 3: the quiz mixes understanding (Q1, Q3, Q5) with recall/meta-recall (Q2, Q4 `"what does this lesson refuse to add?"`), and the exercise is strictly "follow these steps." Further weakened by a forward-reference bug in Q2 (expects `promotion refused` before the lab starts) and zero quiz/exercise assessment of `RollingUpdate`, canary, OpenGitOps Principle 3, Trivy/Cosign, or 3 of the 5 named CI tools. |
| **D6 Cognitive Load** | **3/5** | Lines 50–66, 72–78, 91–105, 150–158 | Eliminates baseline bloat and repetition, keeping sections short. Fails Rubric 4 due to zero diagrams (all visuals removed), zero worked examples before practice, concept-piling in `One checksum, then a decision` (5 specs/tools in 7 paragraphs) and `What the Deployment page says about replacement` (6 dense spec-quote paragraphs), unexplained jargon, and extraneous source-audit noise inside the tool table (lines 74–75). |
| **D7 Engagement** | **2/5** | Lines 31, 35–39, 58–66, 74–75, 80, 93–101, 131–133 | Flat, repetitive `"that page says / It says"` citation-report prose throughout, heavily disrupted by leaked internal compliance/transcription commentary (`"does not invent a vulnerability table"`, `"Stop at those sentences. Do not add a SLSA level number this page does not quote"`, `"wraps the words jobs and runner in Markdown bold"`, `"uses a typographic apostrophe in \"it's\""`, `"what does this lesson refuse to add?"`). |
| **D8 Practitioner Depth (`[MEDIUM]`)** | **2/5** | Lines 1–311 (especially 50–105, 144–267) | Fails `[MEDIUM]` Rubric 3 and 4: dedicated patterns, anti-patterns, and decision-framework guidance were removed and tradeoffs are explicitly refused (line 80). Contains zero pipeline YAML, zero Kubernetes `Deployment` manifests, zero failure-trace diagnosis, and no criteria for choosing CI/CD tools, rollout strategies, or GitOps handoffs — a learner could not defend any CI/CD choice in a design review. |
| **Sum** | **21/40** | — | **FAIL** (requires every dimension ≥ 4 and sum ≥ 33/40). |

---

### 5. Lab Score Table (`## Hands-On Exercise`, lines 144–282)

| Dimension | Score | Line Evidence | Rationale |
|---|---:|---|---|
| **L1 Scenario-Based Design** | **2/5** | Lines 146–148, 160–267 | Matches Rubric 2: a brief stand-in framing paragraph followed by 6 strictly prescriptive copy-paste Bash blocks (`Setup`, Tasks 1–4, `Cleanup`). No realistic broken/incomplete environment to diagnose or approach to design; Task 4 (241–245) artificially writes `other` to `promoted/current` and immediately overwrites it back to `$digest`. |
| **L2 Progressive Difficulty** | **1/5** | Lines 168–267 | Matches Rubric 1: all four tasks are uniformly trivial 4–7 line coreutils copy-paste blocks with no easy→medium→hard curve. Difficulty actually drops after Task 2 (the only `if/else`), ending with Task 4's trivial two-line overwrite of a pointer file; no multi-concept integration and no stretch challenge. |
| **L3 Understanding Over Memorization** | **2/5** | Lines 160–273, 282 | Validates checksum/file equality via `test` and briefly describes expected behavior in `What you should see and why`, matching Rubric 2, but asks zero prediction, diagnosis, or `"what would break if you changed X?"` questions during the tasks; Success Criterion 6 (line 282) checks printed strings only, and `### Transfer` spoils its answer inline. |
| **L4 Hint & Feedback Quality** | **2/5** | Lines 162–166, 178–182, 196–200, 217–221, 234–238, 250–254 | Each block provides a one-line `**If you see**` symptom note plus pre/post commentary, which is better than bare code, but exposes the full copy-paste solution directly with **zero tiered hints** (`concept → component → command`, despite the preparation record claiming three-tier hints). `If you see` lines omit concrete recovery steps and miss the most common failure mode (running later blocks in a new shell where `$LAB_DIR`/`$digest` is unset — causing Task 2 to print `promotion refused` as a false positive). |
| **L5 Transfer Potential** | **2/5** | Lines 146–148, 269–273 | Content-addressed verification is transferable in principle, but the lab stays tightly coupled to local `/tmp` `store/` and `artifact.txt` copying without ever mapping the pattern back to OCI `image@sha256:...` digests, registries, CI pipelines, or Kubernetes manifests. `### Transfer` stays inside `store/` and repeats Task 3 (leaving its opening sentence about a second environment unaddressed) while revealing the answer inline. |
| **Sum** | **9/25** | — | **FAIL** (requires every dimension ≥ 4 and sum ≥ 21/25). |

---

### 6. Prediction and Transfer Clause Table

**Reviewed revision and digest:** `HEAD` `95d83d017b7dc7f72e00ff917f49fb27a55d6ae9`; SHA-256 `d55df0219ed9f0582d98c0be4eb77827276c1f512684932bb5b7bc54c4b5bae3` (311 lines).
**Card count and placement:** `1` transfer prompt under `### Transfer` (lines 269–273, after `### Cleanup` and before `### Success criteria`; preparation record calls it zero cards plus one transfer). Also `2` in-body `Pause and predict` prompts (lines 41–48, 82–89).
**Card heading and opening outcome/task line:** Heading `### Transfer` (line 269); **no opening sentence** naming the stated learning outcome or exercise task being practised (line 271 opens straight into the scenario).

| Clause | Result | Page Lines and Evidence |
|---|---|---|
| **1. Heading and outcome or task** | **FAIL** | Lines 269–271: `### Transfer` provides a dedicated heading, but omits the required opening sentence naming the stated learning outcome or exercise task it practises (line 271 mentions `"Task 2"` only as a data reference inside the scenario). |
| **2. Distinct reasoning and preserved content** | **FAIL** | (a) Lines 271–273 (`### Transfer`) repeat the exact `store/$digest` copy and checksum comparison already performed in Task 3 (lines 215–230) rather than requiring distinct transfer reasoning under new conditions; its first sentence (`"A second environment should keep the bytes it already runs"`) is never used. (b) In-body Prompt 1 (lines 41–48) is duplicated with equivalent conditions and reasoning by Quiz Q1 (lines 109–114), and in-body Prompt 2 (lines 82–89) is repeated inside Quiz Q4 (lines 130–135). |
| **3. Card and in-body prompt order, feedback and rendered disclosure** | **FAIL** | Lines 271–273 (`### Transfer`): the answer (`**Lesson advice.** Copy from store under the original checksum...`) is printed **unhidden inline** immediately beneath the prompt with **no closed-by-default `<details>`** and no descriptive `<summary>` or reasoning explanation. In-body Prompts 1–2 (lines 41–48, 82–89) place the prompt before a closed-by-default `<details>` (improved from baseline, though `<summary>Answer</summary>` is generic; rendered browser disclosure was not run in this read-only audit). |
| **4. Count and placement** | **PASS** | Count is within 0–4 (0 cards + 1 transfer section, or 1 card), placed at lines 269–273 after `### Cleanup` (lines 248–267) and before `### Success criteria` (line 275). |
| **5. Transition and scope copy** | **PASS** | All four baseline `"The next section is... It does not..."` disclaimer transitions were removed. Remaining scope statements (lines 27, 29, 37) set task/source boundaries rather than disclaiming the next section (the meta-authoring phrasing on lines 58, 60, 66, 80 is tracked under M2/D7). |

---

### 7. Guidance Table

*(Upstream text fidelity of external premises is unverified in this offline editorial; premise verdicts below evaluate logical/domain soundness without treating this lesson as a premise source.)*

| Claim ID | Lines | Premise Verdicts | Does the Advice Follow? / Sound? |
|---|---|---|---|
| **MD13-G001** | 31 | **P1:** Sound (descriptive of GitHub Actions docs). **P2:** Sound (descriptive of the other four project docs). | **No — Unsound (non sequitur & self-contradicted).** Two descriptive premises saying five vendor pages each describe their own model do not entail the editorial rule that volatile product sentences live only in the dated snapshot. Worse, the page contradicts this claim at lines 58 and 60 (Trivy `v0.77.0` and Cosign `v3.1.6` product capability lists live outside the snapshot). |
| **MD13-G002** | 56 | **P1:** Sound (tags move; digests are fixed). **P2:** Sound (omitted tag defaults to `latest`; avoid `:latest` in production). | **Yes — Sound.** Avoiding movable tags, avoiding omitted tags, and naming a digest or meaningful tag follow directly from P1 and P2. Treating the digest as the verifiable identity aligns with P1 (fixed content hash), though "verify" implicitly draws on the OCI descriptor (line 54). |
| **MD13-G003** | 62 | **P1:** Sound (OCI descriptor requires `digest` and recommends verifying retrieved content against it). **P2:** Sound (Cosign signs/verifies OCI containers/artifacts and stores signatures in an OCI registry). | **Partially sound.** Sentences 2–3 (reading Cosign as registry signing/verification/storage rather than an application-logic test) follow from P2. Sentence 1 (`"Give the bytes an identity and store that identity before you describe a signature on them"`) goes slightly beyond P1–P2 (neither premise states a push-before-sign temporal rule, and Cosign also supports local blob signing) and is phrased as writing instructions (`"before you describe"`) rather than engineering practice. |
| **MD13-G004** | 66 | **P1:** Sound (characterizes SLSA v1.2 index). **P2:** Sound (characterizes SLSA v1.2 levels, tracks, and attestation formats). | **No — Unsound (non sequitur).** Premises stating that SLSA v1.2 defines levels, tracks, and provenance do not entail telling a learner `"Stop at those sentences. Do not add a SLSA level number this page does not quote."` That is an authoring/anti-hallucination guardrail, not a consequence of P1–P2. |
| **MD13-G005** | 80 | **P1:** Sound (descriptive of GitHub Actions intro). **P2:** Sound (descriptive of the other four project docs). | **No — Unsound (non sequitur).** Premises saying each project's page describes its own model do not entail forbidding strengths, weaknesses, or market positions or instructing learners to match a platform only to a single quoted sentence. It is an editorial constraint leaked as learner advice. |
| **MD13-G006** | 105 | **P1:** Sound (OpenGitOps Principle 3: agents automatically pull desired state). **P2:** Sound (v1.0.0 principles doc does not define `push`). **P3:** Sound (Kubernetes Deployment page covers Pod replacement, not Principle 3). | **Yes — Sound.** Calling the cluster API from outside is not pull-agent reconciliation (P1), the principles doc omits `push` (P2), and Deployment strategies are distinct from Principle 3 (P3). All sentences follow directly from P1–P3 (though they read more as factual clarifications than actionable guidance). |
| **MD13-G007** | 148 | **P1:** Sound (`sha256sum(1)` prints a file's SHA256 checksum). **P2:** Sound (Cosign signs/verifies/stores OCI artifacts, not this lesson's checksum file). | **Partially sound.** `"do not call the checksum a Cosign signature"` follows directly from P1–P2. The rehearsal-purpose framing (`"identity, a refusing gate, a store, and a promotion"`) and `"do not call the file an image"` are reasonable scope notes, but are not derived from P1–P2 alone (neither premise defines an OCI image, a store, or a gate). |
| **MD13-G008** | 273 | **P1:** Sound (`sha256sum` prints a checksum of the file it reads). **P2:** Sound (a changed file produces a different checksum, so the stored checksum identifies the original bytes). | **Partially sound.** Checking the promoted file's checksum against the stored checksum follows from P1–P2. However, `"Copy from store under the original checksum"` and `"Leaving the changed artifact.txt in place is not a promotion"` rely on this lesson's own workspace layout and Task 2 state (not present in P1–P2). |

---

### 8. Material Findings

#### M1 — Severe UNDER-EXPLANATION, missing `[MEDIUM]` practitioner depth, and hollowed-out CI/CD topic coverage
- **Lines:** 17–21, 33–105 (especially 50–66, 72–80, 91–105)
- **What is wrong:** In removing baseline unsourced material, the rewrite collapsed a `[MEDIUM]` CI/CD Pipelines module into bare documentation paraphrases with no narrative bridges between sections, no worked pipeline example, no visual representations, no capability/tradeoff axes or decision frameworks (patterns, anti-patterns, and selection criteria were cut, and line 80 explicitly forbids strengths/weaknesses), and Bloom's L1–L2 outcomes (`"Read the pinned ... sentences"`, `"Match ... to the operating sentence"`). Multiple technical terms appear without definition (`OCI` line 54/60, `SBOM` and `CVEs` line 58, `Sigstore` line 60, `attestation` and `provenance` line 64), and line 99 copies a dangling unlinked reference from upstream Kubernetes docs (`"following the canary pattern described in managing resources"`).
- **Learner-visible effect:** Learners encounter undefined supply-chain jargon and disconnected spec summaries without learning how CI stages, immutable digests, scanning/signing, Deployment rollouts, and GitOps pull agents fit together or how to justify CI/CD architectural choices in practice.
- **Smallest repair:** Rebuild a concise, source-backed `[MEDIUM]` teaching spine with explicit bridges between sections, brief inline definitions for introduced terms (and link or remove `"described in managing resources"`), one concrete worked pipeline/manifest flow connecting commit → immutable digest → scan/sign → GitOps/Deployment handoff, non-ranking capability/tradeoff comparison axes in the dated snapshot, and concrete sourced patterns, failure modes, and decision criteria; lift outcomes to Bloom's L3–L5.

#### M2 — Author-compliance and source-audit leakage in learner prose, invalid `Lesson advice` rules, and `durable-vendor-content.md` defects
- **Lines:** 31, 58, 60, 66, 68–80, 131, 133
- **What is wrong:** Internal source-repair constraints and raw transcription notes are printed directly as learner content: Markdown/punctuation notes in the tool table (`"That file wraps the words jobs and runner in Markdown bold."` line 74; `"The captured page uses a typographic apostrophe in \"it's\"."` line 75), meta-disclaimers (`"does not invent a vulnerability table"` line 58; `"does not invent a signature command"` line 60; `"what does this lesson refuse to add?"` line 131), and non-sequitur `**Lesson advice.**` meta-rules (`MD13-G001` line 31, `MD13-G004` line 66, `MD13-G005` line 80). In addition, line 31 (`"Product sentences that can go stale live only in the dated snapshot"`) is directly contradicted by versioned `Trivy v0.77.0` and `Cosign v3.1.6` capability paragraphs outside the snapshot (lines 58, 60), and `## Tool snapshot — as of 2026-12-09` (lines 68–78) omits the required `"verify before relying"` note (`agents_extensions/claude/rules/durable-vendor-content.md` §2–3).
- **Learner-visible effect:** The page reads like an internal verification transcript rather than an engineering lesson, distracts learners with formatting trivia and author guardrails, and contradicts its own snapshot policy.
- **Smallest repair:** Delete all source-audit/transcription commentary from prose and Quiz Q4; replace `MD13-G001`, `MD13-G004`, and `MD13-G005` with premise-backed engineering advice (or remove them); either isolate versioned Trivy/Cosign specifics inside the dated snapshot or teach the durable scanner/signing roles in prose; and add the required one-line `"verify before relying"` note to `## Tool snapshot — as of 2026-12-09`.

#### M3 — Prediction and transfer Clauses 1–3 fail: unhidden Transfer answer and duplicated prompts/quiz items
- **Lines:** 41–48, 82–89, 109–114, 130–135, 269–273
- **What is wrong:** `### Transfer` (lines 269–273) omits an opening sentence naming the target learning outcome or exercise task (Clause 1), repeats Task 3's `store/` copy and checksum check instead of requiring distinct transfer reasoning while leaving its first sentence about a second environment unaddressed (Clause 2), and exposes its answer inline under `**Lesson advice.**` with no closed-by-default `<details>` or reasoning feedback (Clause 3). Separately, in-body Prompt 1 (lines 41–48) is duplicated with equivalent conditions and reasoning by Quiz Q1 (lines 109–114), and in-body Prompt 2 (lines 82–89) is repeated inside Quiz Q4 (lines 130–135) (Clause 2).
- **Learner-visible effect:** Readers see the Transfer answer immediately before thinking through the prompt, encounter an unused premise about a second environment, and repeat identical manual-copy and Tekton-Pod questions across body prompts and the quiz.
- **Smallest repair:** Either turn `### Transfer` into a genuine, distinct transfer case (e.g., applying digest pinning and independent environment pointers to a Kubernetes/OCI promotion scenario) with an outcome/task opening sentence and a closed-by-default `<details>` + descriptive `<summary>` explaining *why* — or retire it cleanly (zero cards is allowed) and put transfer into the exercise; deduplicate Quiz Q1 and Q4 against in-body Prompts 1 and 2.

#### M4 — Quiz forward-reference defect and unassessed stated learning outcomes (LO2, LO3, LO4)
- **Lines:** 18–20, 107–142, 176–213, 275–282
- **What is wrong:** `## Quiz` (lines 107–142) appears before `## Hands-On Exercise` (line 144), yet Quiz Q2 (lines 117–119) asks `"What does this lesson's gate print, and which bytes stay in the store?"` and requires the literal string `promotion refused` that is not defined until Task 2 (line 211). Furthermore, large parts of stated outcomes are never assessed in the quiz or practised in the lab: GitHub Actions, GitLab CI, and Jenkins (LO3); `RollingUpdate`, canary, and the contrast with OpenGitOps Principle 3 (LO4 — Quiz Q3 and Success Criterion 5 only check Recreate's manual-delete detail); and Trivy/Cosign concepts (LO2).
- **Learner-visible effect:** Learners working sequentially hit an unanswerable quiz question referencing an unseen lab output string, and complete the module with no assessment of `RollingUpdate`, canary, GitOps pull vs external API push, three of the five named CI platforms, or security scanning/signing.
- **Smallest repair:** Rewrite Quiz Q2 to assess digest-mismatch gate behavior conceptually without requiring a future lab's literal stdout string, and align quiz/practice coverage so every stated outcome (including `RollingUpdate`, canary, OpenGitOps Principle 3, the remaining CI platforms, and scan/sign roles) is genuinely assessed.

#### M5 — Hands-On Exercise fails Lab Rubric (9/25, every L ≤ 2): prescriptive copy-paste, flat/declining difficulty, trivial Task 4, missing tiered hints, and weak transfer
- **Lines:** 144–282 (especially 160–274)
- **What is wrong:** While the Bash blocks are locally runnable and bound to `scripts/labs/proofs/md-1.3-cicd-pipelines.json`, the exercise fails every Lab Rubric dimension: all 6 blocks are exposed copy-paste scripts with no broken/incomplete problem to solve (L1=2); difficulty is flat and declines in Task 4 (`lines 241–245`, which trivially overwrites `promoted/current` with `other` and immediately restores `$digest` without touching `promoted/artifact.txt`, L2=1); tasks ask zero prediction, diagnosis, or `"what breaks if..."` reasoning (L3=2); there are **zero tiered hints** (`concept → component → command` separated from solutions, contrary to the preparation record's claim of three-tier hints), and the `**If you see**` lines omit concrete fixes and miss the single-shell-session requirement where an unset `$digest` makes Task 2 falsely print `promotion refused` (L4=2); and the lab never generalizes the local `/tmp` file-copy rehearsal to OCI digests, registries, CI stages, or Kubernetes manifests (L5=2).
- **Learner-visible effect:** Learners copy-paste 29 trivial shell lines on a text file without practising debugging, progressive problem-solving, or transferring immutable-digest promotion to real CI/CD and Kubernetes artifacts.
- **Smallest repair:** Redesign the locally runnable exercise (keeping `scripts/labs/proofs/md-1.3-cicd-pipelines.json` bound and running hosted `"Lab proofs on kind"` on the PR) with a realistic broken/mutable starting state, genuine difficulty progression (ending in a real artifact-verified rollback or multi-concept diagnostic step rather than overwriting `other`), in-lab prediction/verification checks, real tiered hints (`concept → approach → command`) separated from `<details>` solutions, explicit single-shell troubleshooting, and a concrete generalization/transfer step to OCI digests and Kubernetes manifests.

---

### 9. Non-Material Nits

- **N1 (Line 11):** `Time to Complete: 100–130 minutes` is heavily overstated for a 311-line page and a 29-statement local Bash rehearsal (carried over only to match the unedited hub row); align it with the final repaired scope when updated.
- **N2 (Lines 13–15, 277–282):** Missing `---` separator between the banner blockquote and `## What You'll Be Able to Do` (`agents_extensions/claude/rules/module-quality.md:53`), and `### Success criteria` uses plain `-` bullets instead of `- [ ]` checkboxes (`module-quality.md:17`).
- **N3 (Lines 44, 85):** Both in-body `<details>` blocks reuse the generic `<summary>Answer</summary>` instead of descriptive per-prompt summaries.
- **N4 (Lines 146, 152–158, 169–266):** Line 146 says `"on your machine"` while the Bash blocks rely on GNU coreutils long flags (`--directory`, `--tmpdir`, `--parents`, `--delimiter`, `--fields`, `--recursive`, `--force`) and `sha256sum`, which fail on stock macOS/BSD utilities; note the Linux/GNU coreutils requirement explicitly (or use portable flags where practical).
- **N5 (`verify_module.py` diagnostic):** `verify_module.py` flags `structure_order_correct: false` (because `Common Mistakes` and `Did You Know?` were removed) and `outcomes_aligned: false` (its heading heuristic missed `Tool snapshot` for LO3); treat these as diagnostics per `docs/quality-rubric.md:5` rather than standalone blockers.

---

### 10. Whether Every Stated Learning Outcome Is Taught and Practised

**No — not every stated learning outcome is adequately taught, practised, and assessed.**

| # | Stated Learning Outcome (lines 17–21) | Taught in Body? | Practised? | Assessed (Quiz)? | Verdict |
|---|---|---|---|---|---|
| **LO1** | Differentiate CI, continuous delivery, and continuous deployment by the CNCF glossary pages, including where each stops. | **Yes** (lines 35–39, glossary paraphrases). | **Lightly** (in-body Prompt 1, lines 41–48). | **Yes, but duplicate** (Quiz Q1, lines 109–114 duplicates Prompt 1). | Taught; practice and quiz duplicate the same scenario. |
| **LO2** | Rehearse one artifact (checksum, refuse changed copy, store original, promote same bytes) and read pinned Trivy/Cosign sentences. | **Partially** (images/OCI/Trivy/Cosign summaries at lines 52–62; unexplained `OCI`, `SBOM`, `CVEs`, `Sigstore`; no pipeline flow). | **Mechanically only** (Tasks 1–3 copy-paste Bash rehearsal; Trivy/Cosign only read, as scoped). | **Partially / defective** (Quiz Q2 forward-references unseen `promotion refused` before the lab; Trivy and Cosign are unassessed). | Partially delivered; mechanical copy-paste only and Trivy/Cosign unassessed. |
| **LO3** | Match GitHub Actions, GitLab CI, Jenkins, Tekton, and Argo Workflows to the operating sentence on each pinned page. | **Minimal (L1)** (5-row quote table at lines 72–78 with no comparison axes and leaked formatting notes). | **Incomplete** (in-body Prompt 2 checks Tekton only; GitHub Actions, GitLab CI, Jenkins, Argo not practised). | **Incomplete** (Quiz Q4 checks Tekton and Argo only; **GitHub Actions, GitLab CI, and Jenkins are never practised or assessed**). | **Not fully delivered** (3 of 5 tools never practised or assessed; L1 recall only). |
| **LO4** | Compare Recreate, RollingUpdate, and the Deployment canary sentence, and contrast that shape with the OpenGitOps pull principle. | **Partially** (spec quotes at lines 93–105, but no comparison of *when/why* to choose each, and dangling `"described in managing resources"` at line 99). | **No** (not practised in any prompt, exercise task, or transfer). | **Incomplete** (Quiz Q3 tests only Recreate's manual-delete exception; **`RollingUpdate`, canary, and OpenGitOps Principle 3 are never practised or assessed**). | **Not delivered** (only Recreate is assessed; no practice). |
| **LO5** | Explain a moved tag versus a digest from the Kubernetes images page, and show a gate that refuses promotion when the checksum changes. | **Yes** (lines 52–56). | **Mechanically** (Task 2 copy-paste `if` gate, lines 194–213; overlaps LO2). | **Partially** (Quiz Q5 tests tags vs digests; Q2 forward-references the gate before the exercise). | Taught and assessed for tags/digests; gate practice is prescriptive copy-paste and Q2 is misordered. |
