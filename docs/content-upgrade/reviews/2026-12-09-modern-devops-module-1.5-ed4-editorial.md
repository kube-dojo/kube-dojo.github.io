## 1. Verdict

**NEEDS_CHANGES**

- **Citation Gate:** FAIL (uncited tool classifications and an unsourced component definition in the Mermaid diagram at lines 45–51 are not adequately quarantined by line 57).
- **Module scores:** 28/40 (fails the >= 33/40 sum floor and fails the >= 4 per-dimension floor on D2, D3, D4, D6, and D7).
- **Lab scores (Hands-On Exercise):** 19/25 (fails the >= 21/25 sum floor and fails the >= 4 per-dimension floor on L4).
- **Prediction and transfer clauses:** FAIL on Clauses 1 and 5.

---

## 2. Provenance

- **HEAD:** `b460656c9142bebfbde8b31f92ac9960b18231ac` (`git rev-parse HEAD` in `[redacted])
- **Branch:** checked-out worktree branch `agy/turn-kd-39-md15prep-ed4`; `git show-ref` confirms `grok/turn-kd-39-md15prep` and `origin/grok/turn-kd-39-md15prep` point to the exact same commit `b460656c9142bebfbde8b31f92ac9960b18231ac`.
- **Working tree status:** clean (`git status --short --branch` -> `## agy/turn-kd-39-md15prep-ed4`).
- **Page path:** [module-1.5-platform-engineering.md]([redacted])
- **Line count:** `413` (`wc -l`)
- **SHA-256:** `d2c8a35eab43dfb291a7134c18a7731ffecdfe58bde4384192645c5ab34d34d0` (`sha256sum`)
- **`date -u`:** `Wed Dec  9 06:13:10 AM UTC 2026`
- **Deterministic citation check:** `.venv/bin/python scripts/check_citations.py src/content/docs/prerequisites/modern-devops/module-1.5-platform-engineering.md` -> `PASS ... sources: 5` (per [review-contract.md]([redacted]), automation checks format/structure only and cannot establish semantic Citation Gate compliance).
- **Docs opened and cited:**
  - [quality-rubric.md]([redacted]) (Citation Gate lines 7–17, complexity marker lines 21–34, D1–D8 lines 56–168, prediction and transfer clauses 1–5 lines 88–96, L1–L5 lines 171–222, passing floors lines 237, 253, 356–366)
  - [review-contract.md]([redacted]) (evidence and verdicts lines 36–68, teaching coverage and BLOAT/UNDER-EXPLANATION lines 84–135, prediction/transfer packet lines 181–186)
  - [README.md]([redacted]) (kind command-lab harness lines 1–105; N/A here because this page has a design exercise with no executable bash blocks)
  - [kubernetes.yaml]([redacted]) (`exam_pin.kubernetes_minor: "1.37"` verified `2026-11-28`, `supported_minors: ["1.37", "1.36", "1.35"]`; no minor-version drift because the page references Kubernetes only conceptually)
  - [2026-12-09-modern-devops-module-1.5-guidance-record.md]([redacted]) (all 43 claims, `MD15-G001` through `MD15-G043`, lines 1–309)

---

## 3. Citation Gate

**FAIL**

All prose paragraphs, scenarios, capability rows, and `## Sources` (lines 403–409) carry inline citations, `**Lesson advice.**` / `Lesson advice` labels, or `**Hypothetical scenario:**` labels — **except** the Mermaid figure at [module-1.5-platform-engineering.md]([redacted]), where the quarantine on line 57 fails on the page's own words:

- **Line 46:** `PO["PLATFORM ORCHESTRATOR / API<br>(Translates developer intent into infrastructure configurations)"]` — states a component definition/capability claim with no inline source, no `Lesson advice` label, and no `Hypothetical scenario` label; `"Platform Orchestrator"` is not defined in lines 37–41 or in the cited capability table (lines 146–160).
- **Lines 47–49:** `CI["CI/CD PIPELINE<br>(GitHub Actions, GitLab CI)"]`, `IaC["INFRASTRUCTURE AS CODE<br>(Terraform, Crossplane)"]`, `RE["RUNTIME ENVIRONMENT<br>(Kubernetes, AWS, GCP)"]` — state tool-to-category facts with no inline source, `Lesson advice` label, or `Hypothetical scenario` label. Five of the seven named tools/clouds (`GitHub Actions`, `GitLab CI`, `Terraform`, `AWS`, `GCP`) appear nowhere in the five cited sources on the page, and `Crossplane` is placed under `INFRASTRUCTURE AS CODE` on line 48 whereas the white paper's capability table on line 149 places `Crossplane` under `APIs for automatically provisioning capabilities`.
- **Line 45 & Line 51:** `DP["DEVELOPER PORTAL (GUI)<br>(Service Catalog, Scaffolding, Documentation, Metrics, Ownership)"]` adds `Scaffolding` and `Ownership` (absent from the white paper's web-portal row on line 148), and `DP -- "API / Git Commits" --> PO` asserts an architectural flow (`API / Git Commits` to a Platform Orchestrator) with no inline source, `Lesson advice` label, or `Hypothetical scenario` label.
- **Quarantine judgment (line 57):** `"The figure is this module's map of that request path. Its parenthetical names are labels on the map. The dated snapshot later in the module is the [white paper](...)'s example-project list."` Calling parenthetical text `"labels on the map"` is tautological rather than a quarantine: it never states that the vendor/tool names are illustrative or unverified, never applies a `Lesson advice` or `Hypothetical scenario` label, and does not even describe line 46's functional definition (`Translates developer intent into infrastructure configurations`).

---

## 4. Module Scores (D1–D8)

| Dimension | Score | Line citation | Assessment |
| --- | --- | --- | --- |
| D1 Learning Outcomes | 5/5 | Lines 21–25 | Five testable outcomes use Bloom's Level 4–6 action verbs (`Design`, `Compare`, `Evaluate`, `Formulate`, `Measure`), align with the module's sections and assessments, and do not rely on the failing Mermaid figure. |
| D2 Scaffolding & Structure | 3/5 | Lines 43–68 | Capped below 4 by Citation Gate reliance on lines 43–57 and genuine under-explanation: `PLATFORM ORCHESTRATOR / API` is never explained in prose, and lines 59 and 66 quiz `"locator"` and `"the paper's self-service example"` before either is introduced at line 88. |
| D3 Active Learning | 3/5 | Lines 59–68 | The module's only in-body prediction prompt across ~210 lines of body prose relies directly on the Citation-Gate-failing diagram and forward-referenced terms, capping D3 below 4 despite the quiz, exercise, and transfer cards. |
| D4 Real-World Connection | 3/5 | Lines 47–49 | Tool-stack grounding in the architecture diagram fails the Citation Gate, all scenarios remain generic hypotheticals with no sourced real-world cases, and several common-mistake tradeoffs (lines 196–197) are tautological. |
| D5 Assessment Alignment | 4/5 | Lines 211–353 | Quiz Q1–Q7, Exercise Tasks 1–6, and Success Criteria (lines 395–401) assess all five learning outcomes at Bloom's 4–5 with WHY-based explanations without relying on the Mermaid figure (though line 357 misstates transfer coverage). |
| D6 Cognitive Load Management | 3/5 | Lines 43–68 | Violates prerequisite-before-combining and diagram-text integration by introducing unexplained/uncited diagram components (contradicting line 149 on Crossplane) and asking about `"locator"` before defining it at line 88. |
| D7 Engagement & Motivation | 3/5 | Lines 72–199 | Tone is clear and well-signposted, but repetitive attribution openings, heavily recycled stock examples, and circular tradeoffs (lines 196–197) keep the prose functional (3) rather than conversational and well-paced (4). |
| D8 Practitioner Depth (`[MEDIUM]`) | 4/5 | Lines 118–200 | Includes dedicated comparison, `"When not to thicken"`, patterns/anti-patterns, decision framework, and common-mistakes sections with WHY before HOW, meeting the `[MEDIUM]` 4/5 bar without relying on the failing diagram. |

- **Sum:** **28/40**
- **Sum floor (>= 33/40):** **FAIL** (28 < 33)
- **Per-dimension floor (every D >= 4):** **FAIL** (D2=3, D3=3, D4=3, D6=3, D7=3)

---

## 5. Lab Scores (L1–L5) — Hands-On Exercise

*(Design exercise at lines 255–402; no command lab or bash blocks for `scripts/labs/lab_proof.py`.)*

| Dimension | Score | Line citation | Assessment |
| --- | --- | --- | --- |
| L1 Scenario-Based Design | 4/5 | Lines 257–353 | FinTech-Fast establishes a realistic broken/incomplete state with non-prescriptive design decisions across Tasks 1–6, though the shared-state-file lock wait introduced on line 257 is never used in any task. |
| L2 Progressive Difficulty | 4/5 | Lines 259–353 | Tasks progress smoothly from discipline classification (Task 1) and capability mapping (Task 2) through feedback, metrics, and thin-layer tradeoffs (Tasks 3–5) to golden-path synthesis with an explicit stretch prompt (Task 6, line 341). |
| L3 Understanding Over Memorization | 4/5 | Lines 259–393 | Tasks 1, 4, 5, and 6 plus the four transfer cases require diagnosis, decision justification, and boundary design rather than memorization, though Tasks 2–3 lean closer to table/list lookup. |
| L4 Hint & Feedback Quality | 3/5 | Lines 263–347 | Only one non-tiered hint exists per task, Tasks 3 and 6 hints (lines 297, 345) mostly restate their prompts, Task 5's hint (line 329) refers to `"that project's own documentation"` before naming any project, and there is no mistake-adaptive feedback. |
| L5 Transfer Potential | 4/5 | Lines 355–393 | Four out-of-scenario transfer cases ask the learner to diagnose new failures and choose next actions, though line 357 overstates which outcomes they practise and no generalization reflection prompt is included. |

- **Sum:** **19/25**
- **Sum floor (>= 21/25):** **FAIL** (19 < 21)
- **Per-dimension floor (every L >= 4):** **FAIL** (L4=3)

---

## 6. Prediction and Transfer Clauses (1–5)

| Clause | Result | Lines & Evidence |
| --- | --- | --- |
| 1. Heading and outcome/task opening sentence | **FAIL** | Lines 355–357: `### Transfer: four platform decisions` is descriptive and line 357 gives a shared instruction, but line 357 claims the cases practise `"the boundary, the three questions, the investment decision, the golden path, and a named measure"`, whereas none of the four cards (lines 359–393) practises `"the three questions"` (DevOps/SRE/PE) or `"a named measure"`. |
| 2. Distinct reasoning and preserved content | **PASS** | Lines 359–393: Each of the four cards supplies enough conditions for a distinct diagnosis and next action without duplicating another card, the in-body prompt (line 59), or Quiz Q1–Q7 (prior body rows at lines 178–181 and 197 teach principles, which Clause 2 allows). |
| 3. Card and in-body prompt order, feedback, and rendered disclosure | **PASS** | Lines 59–68, 357–393: The in-body prompt and all four cards place the prompt and response instruction before closed-by-default `<details>` blocks with non-leaking descriptive `<summary>` lines and explanatory feedback. |
| 4. Count and placement | **PASS** | Lines 353–395: Exactly 4 cards (within 0–4), placed immediately after Task 6 (line 353) and immediately before `### Success Criteria` (line 395). |
| 5. Transition and scope copy | **FAIL** | Line 257: `"The tasks below use those waits. They do not add a second company."` is disclaimer transition copy that informs no learner decision or safety boundary (and the first sentence is inaccurate because the shared-state-file lock wait is never used in Tasks 1–6). |

---

## 7. Guidance Record (`MD15-G001`–`MD15-G043`)

| claim id | lines | advice label present (yes/no) | premise overclaim (yes/no) | one sentence |
| --- | --- | --- | --- | --- |
| MD15-G001 | 66–67 | yes | yes | Equates a click not reaching the diagram's unsourced `"orchestrator box"` with `"still waiting on a person"`, which asserts a structural rule beyond the white paper sentence on line 64 and references self-service before line 88. |
| MD15-G002 | 78–79 | yes | no | Advice to interview and observe users before requiring migration stays within the white paper's resistance warning and research methods cited on lines 72 and 76. |
| MD15-G003 | 90–91 | yes | no | Scopes first-path selection to frequently required, undifferentiated capabilities attributed to the white paper without asserting factual premises beyond that attribution. |
| MD15-G004 | 94–95 | yes | no | Applies the white paper's optional-and-composable attribute from line 92 directly to publishing an explicit escape hatch without inventing extra premises. |
| MD15-G005 | 106–107 | yes | no | Grounds keeping the platform thin in the white paper's wiki-page/thin-layer statements (lines 39, 104) and the maturity model's cost constraint (line 104). |
| MD15-G006 | 110–111 | yes | no | Pure framing instruction telling the reader to read the three glossary entries on lines 112–116 as distinct questions without overclaiming. |
| MD15-G007 | 124–125 | yes | no | Maps production reliability, capability requests, and delivery handoffs cleanly to the three glossary definitions cited on lines 112–122. |
| MD15-G008 | 134–135 | yes | no | Combines the white paper's wiki-page example (line 39) with repeated-capability criteria (lines 130–132) without asserting unsupported factual claims. |
| MD15-G009 | 138–139 | yes | no | Cites both the maturity model and white paper inline and accurately reflects their applicability conditions from lines 39 and 104. |
| MD15-G010 | 144–145 | yes | no | Advises verifying current project documentation based solely on the white paper's `"Example CNCF/CDF Projects"` table header cited on line 142. |
| MD15-G011 | 174–174 | yes | no | Under the `Lesson advice` column header (line 172), stays within the white paper's starting-capability and golden-path statements. |
| MD15-G012 | 175–175 | yes | no | Under the `Lesson advice` header, reflects the white paper's five research methods, product-manager role, and mandate-resistance warning from line 76. |
| MD15-G013 | 176–176 | yes | no | Under the `Lesson advice` header, accurately applies the white paper's optional-and-composable graph-database rule from line 92. |
| MD15-G014 | 177–177 | yes | no | Under the `Lesson advice` header, mirrors the white paper's split between platform interface and managed/internal backing providers from lines 39 and 80. |
| MD15-G015 | 178–178 | yes | no | Under the `Lesson advice` header, contrasts the white paper's database self-service example (line 88) with the maturity model's provisional manual request (line 104). |
| MD15-G016 | 179–179 | yes | no | Under the `Lesson advice` header, pairs the white paper's mandate warning (line 76) with the maturity model's extrinsic-push vs. intrinsic-pull distinction (line 132). |
| MD15-G017 | 180–180 | yes | no | Under the `Lesson advice` header, restates the maturity model's higher-level cost and improvement-list output from lines 104 and 128. |
| MD15-G018 | 181–182 | yes | no | Under the `Lesson advice` header, pairs the maturity model's provisional adoption state (line 132) with the white paper/model golden-path definition (lines 84–86). |
| MD15-G019 | 185–186 | yes | no | Procedural lead-in (`**Lesson advice.**`) for the four-step decision list below, asserting no ungrounded factual premises. |
| MD15-G020 | 187–187 | yes | no | Covered by the line 185 `**Lesson advice.**` lead-in, stays within the white paper's starting examples and the Cloud Native Glossary's SRE definition (line 114). |
| MD15-G021 | 188–188 | yes | no | Covered by line 185 `**Lesson advice.**`, stays within the white paper's golden-path (line 84), self-service (line 88), and web-portal (line 148) definitions. |
| MD15-G022 | 189–189 | yes | no | Covered by line 185 `**Lesson advice.**`, stays within the maturity model's cost constraint (line 104) and the white paper's wiki-page example (line 39). |
| MD15-G023 | 190–191 | yes | no | Covered by line 185 `**Lesson advice.**`, accurately paraphrases the white paper's build-only-when-unavailable boundary from line 80. |
| MD15-G024 | 196–196 | yes | no | Under the `Lesson advice` column header (line 194), checks manual fulfillment against the white paper's self-service example (line 88) without overclaiming. |
| MD15-G025 | 197–197 | yes | no | Under the `Lesson advice` header, reflects the white paper's rule to hide implementation complexity while preserving configuration and observation (line 100). |
| MD15-G026 | 198–198 | yes | no | Under the `Lesson advice` header, recommends only measures explicitly attributed to the white paper on line 166. |
| MD15-G027 | 199–200 | yes | no | Under the `Lesson advice` header, refers directly to the three glossary definitions compared on lines 112–122 without adding external premises. |
| MD15-G028 | 215–216 | yes | no | Maps the two quiz complaints to the cited SRE and platform engineering glossary entries (lines 76, 114, 116) without overclaiming. |
| MD15-G029 | 221–222 | yes | no | Distinguishes paved roads from self-service faithfully using the white paper (line 84) and maturity model (line 86). |
| MD15-G030 | 227–228 | yes | no | Applies the white paper's self-service (line 88) and optional-and-composable (line 92) attributes to the three ticket types without extra factual claims. |
| MD15-G031 | 233–234 | yes | no | Accurately combines the white paper's mandate warning and five research methods (line 76) with the maturity model's extrinsic push vs. intrinsic pull (line 132). |
| MD15-G032 | 239–240 | yes | no | Ties decision choices only to the three white-paper measurement groups and smallest-viable-effort rule cited on lines 166–168. |
| MD15-G033 | 251–252 | yes | no | Combines the white paper's optional-and-composable rule (line 92) with its common-need product prioritization (line 72) without overclaiming. |
| MD15-G034 | 271–272 | yes | no | Classifies FinTech-Fast's two waits strictly using the three glossary definitions cited on lines 112–122. |
| MD15-G035 | 287–288 | yes | no | Restates the web-portal (line 148), application observability (line 154), and identity/secret (line 158) rows from the white paper capability table accurately. |
| MD15-G036 | 303–304 | yes | no | Draws strictly from the white paper's five feedback methods, product-manager role, and mandate-resistance warning on line 76. |
| MD15-G037 | 319–320 | yes | no | Uses only the three measurement groups and smallest-viable-effort guidance attributed to the white paper on lines 166–168. |
| MD15-G038 | 335–336 | yes | no | Applies the white paper's thin-layer rule (lines 80, 104) and web-portal example row (line 148) accurately, including the verification caveat. |
| MD15-G039 | 351–352 | yes | no | Synthesizes the white paper's starting examples, golden-path workflow (line 84), database self-service example (line 88), and graph-database escape hatch (line 92) without overclaiming. |
| MD15-G040 | 364–365 | yes | no | Applies the maturity model's cost/improvement-list rules (lines 104, 128) and the white paper's wiki-page example (line 39) without extra premises. |
| MD15-G041 | 373–374 | yes | no | Contrasts a ticket-filing button with the white paper's self-service example (line 88) and the maturity model's provisional manual request (line 104). |
| MD15-G042 | 382–383 | yes | no | Applies the white paper's encapsulation, configure/observe, and non-operation rules (line 100) alongside the database example (line 88) without overclaiming. |
| MD15-G043 | 391–392 | yes | no | Applies provisional adoption (line 132), golden path (line 84), self-service (line 88), and the escape hatch (line 92) accurately. |

---

## 8. Material Findings

1. **Citation Gate failure / unsupported specificity (Mermaid diagram and caption)**
   - **Line span:** Lines 43–57 (specifically lines 45–49, 51, 57)
   - **What the learner is told that the page does not support:** The diagram defines `"PLATFORM ORCHESTRATOR / API"` as `"Translates developer intent into infrastructure configurations"` (line 46), asserts an `"API / Git Commits"` flow from portal to orchestrator (line 51), attributes `"Scaffolding"` and `"Ownership"` to Developer Portals (line 45, absent from line 148), and classifies five uncited products/clouds (`GitHub Actions`, `GitLab CI`, `Terraform`, `AWS`, `GCP`) plus `Crossplane` under `Infrastructure as Code` (lines 47–49, contradicting line 149 where the white paper places `Crossplane` under `APIs for automatically provisioning capabilities`). Line 57's `"Its parenthetical names are labels on the map"` is tautological and neither cites these claims nor labels them `Lesson advice` or `Hypothetical scenario`.
   - **Smallest repair:** Replace the diagram's unsourced labels with only the roles and interfaces taught and cited in the white paper (removing `GitHub Actions`, `GitLab CI`, `Terraform`, `AWS`, `GCP`, `Scaffolding`, `Ownership`, and the unsourced `Platform Orchestrator` definition, or aligning `Crossplane` with line 149 and adding inline citations + explicit `**Lesson advice.**` framing if vendor examples are kept).

2. **Under-explanation (forward-referenced undefined terms) and guidance premise overclaim (`MD15-G001`)**
   - **Line span:** Lines 59–67 (specifically lines 59, 66)
   - **What the learner is told that the page does not support:** Line 59 asks which box must run `"before a locator comes back"` before `"locator"` is ever defined (first introduced at line 88). Line 66 (`MD15-G001`) asserts `"If the click never reaches the orchestrator box, the request is still waiting on a person, which is not yet the paper's self-service example"`, binding self-service to the diagram's unsourced `"orchestrator box"` beyond line 64's white-paper statement and invoking `"the paper's self-service example"` 22 lines before it is taught (line 88).
   - **Smallest repair:** Either move the prediction prompt after line 88 (once `"locator"` and `"self-service"` are introduced) or rewrite lines 59–66 to test only the thin-interface vs. backing-provider split already taught on lines 37–41 without tying automation to an `"orchestrator box"`.

3. **Assessment alignment / Prediction and Transfer Clause 1 failure**
   - **Line span:** Lines 355–393 (specifically line 357)
   - **What the learner is told that the page does not support:** Line 357 claims `"These cases practise the boundary, the three questions, the investment decision, the golden path, and a named measure"`, but none of the four transfer cases (lines 359–393) tests `"the three questions"` (DevOps vs. SRE vs. platform engineering) or `"a named measure"` (satisfaction, wait time, or DORA metrics).
   - **Smallest repair:** Edit line 357 to name only the outcomes the four cards actually practise (boundary/encapsulation, investment/maturity cost, self-service vs. manual requests, and golden path with escape hatch), or replace two cards if all five outcomes are intended to be practised here.

4. **Broken hint reference and non-tiered hints (L4 floor failure)**
   - **Line span:** Lines 263–347 (specifically lines 297, 329, 345)
   - **What the learner is told that the page does not support:** Task 5's hint (line 329) tells the learner to `"name what you would still check in that project's own documentation"`, referring to an unnamed project that only appears later inside the answer (line 335). Across Tasks 1–6, hints are single-tier rather than progressive, Tasks 3 and 6 hints (lines 297, 345) largely restate their prompts, and no hint adapts to common mistakes.
   - **Smallest repair:** Fix line 329 to refer to `"the chosen example project's current documentation from the web-portal row of the capability snapshot"`, and add a second progressive hint tier (or mistake-focused guidance) across Tasks 1–6 so hints teach instead of repeating the prompt.

5. **Clause 5 disclaimer copy and orphaned scenario condition**
   - **Line span:** Line 257 (and Tasks 1–6, lines 259–353)
   - **What the learner is told that the page does not support:** Line 257 introduces `"Infrastructure changes share one large state file, so locks are common"` followed by `"The tasks below use those waits. They do not add a second company."` No task or solution in lines 259–353 ever addresses the shared-state-file lock wait, and `"They do not add a second company."` is pure disclaimer transition copy prohibited by Clause 5.
   - **Smallest repair:** Delete `"The tasks below use those waits. They do not add a second company."` from line 257 and either remove the unused state-file-lock sentence or use it in Task 1 or Task 6.

---

## 9. Nits (Not Material)

- **Lines 90, 174, 187, 351 vs. line 130:** `"pipelines, databases, or observability"` are attributed to the white paper inside `Lesson advice` blocks, while the cited prose sentence introducing `"frequently required, undifferentiated ones"` at line 130 omits those three examples; naming them at line 130 would tighten attribution order.
- **Line 140:** `## Capability snapshot — as of 2026-12` can read as claiming the listed project slate was current in December 2026 rather than reproducing the pinned white-paper commit (`cadc7760...`); clarifying `"from the pinned white paper, verified 2026-12"` is clearer.
- **Lines 187–190 (`MD15-G020`–`G023`):** The `**Lesson advice.**` label sits only on the lead-in line 185 rather than per item; acceptable structurally, though repeating or visually binding it is cleaner.
- **Lines 196–197:** Tautological tradeoff sentences (`"The tradeoff of the new name alone is the same wait with a new label"`; `"The tradeoff of hiding those two is a user who cannot configure the service or observe it"`) could state concrete operational consequences to improve D7 readability.
- **Lines 208–209:** Both `[Module 1.2: GitOps]` (line 208) and `[Module 1.4: Observability Fundamentals]` (line 209) are called `"the previous lesson on this route"`; Module 1.2 should be `"an earlier lesson on this route"`.
- **Line 245:** Quiz Q6 answer ends with `"Point at those two capabilities."` without a `**Lesson advice.**` label (minor style inconsistency with Q1–Q5 and Q7).
- **Body prose cadence:** Frequent `"The [white paper] says..."` openings and repeating the same three examples (database locator/credentials, wiki page, graph database) across 6+ sections make the middle prose feel mechanical (reflected in D7).
