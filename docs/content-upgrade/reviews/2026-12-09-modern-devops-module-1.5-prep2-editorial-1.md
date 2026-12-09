# Modern DevOps 1.5 editorial 1 (second writer's first full draft)

- Reviewer: gemini-4-neon-high (Google), agent agy, effort high, mode read-only
- Task: `turn-kd-39-md15prep2-ed1`, parent `turn-kd-39-md15prep2`
- Pinned head: `b663cd62d8822fd4c9dc57fc25adedeb1e3b7e64` on branch `claude/turn-kd-39-md15prep2`
- Started 2026-12-09T07:16:16Z, finished 2026-12-09T07:23:08Z; the reply's own `date -u` is Wed Dec 9 07:16:41 AM UTC 2026
- Run nonce: `cb5817fe576a47e49f50408a2730cdc3`
- Prompt SHA-256: `18b66012ff8bcef3ff3a390320c7db706e6aad6c801a679357daf227c916f566`
- Raw result SHA-256: `457bbdc52831070a28b327127ee95f8ff41bc9d5d24fd165069130832516e6ff` (the bytes below the next heading, unchanged)
- Page at that head: 568 lines, SHA-256 `a6a1af822cc069d237d0b285f25eddb4cad85d1000b06c78820f04af5017e79a`
- Verdict: NEEDS_CHANGES. Citation Gate PASS. Module 30/40 (D1 5, D2 3, D3 4, D4 4, D5 3, D6 3, D7 4, D8 4). Lab 22/25 (L1 5, L2 4, L3 5, L4 4, L5 4). Clause 3 FAIL, clauses 1, 2, 4, 5 PASS. Guidance 43 of 43 labelled, no premise overclaim. Three material finding classes; the repair is in the source-repair record.

## Verbatim reply

## 1. Verdict

**NEEDS_CHANGES**

- **Citation Gate:** **PASS** (all factual paragraphs, tables, Mermaid figures, scenarios, and lists are sourced, labelled `**Lesson advice.**` / `Lesson advice:`, or labelled as hypothetical/fictional; `## Sources` has 6 pinned/direct sources).
- **Module scores (D1–D8):** **30/40** — fails the `>= 33/40` sum floor and the `>= 4` per-dimension floor on **D2 (3)**, **D5 (3)**, and **D6 (3)**.
- **Lab scores (L1–L5):** **22/25** — passes both floors (`>= 21/25` sum and every `L >= 4`).
- **Prediction and transfer clauses (1–5):** **FAIL** on **Clause 3** (answer leaked in Transfer Card 3 `<summary>` at line 534; diagnosis nudged in Card 2 `<summary>` at line 525).
- **Material findings:** **3** defect classes (under-explanation of the maturity model's aspect/interface-level taxonomy including the untaught tested term `standard tooling` in Quiz Q2; Clause 3 `<summary>` answer leakage in Transfer Cards 2–3; verbatim scenario duplication between body lines 171–173 and Quiz Q4 lines 311–319).

---

## 2. Provenance

- **Reviewer:** Gemini 4 Neon (High), read-only editorial review (outside the author family recorded in `docs/citation-seeds/prerequisites-modern-devops-module-1.5-platform-engineering.json`, which lists `claude-opus-5-5` / `anthropic`).
- **Timestamp (`date -u` in `[redacted]`):** `Wed Dec  9 07:16:41 AM UTC 2026`
- **Pinned `HEAD` (`git rev-parse HEAD` in `[redacted]`):** `b663cd62d8822fd4c9dc57fc25adedeb1e3b7e64`
- **Branch & status (`git status --short --branch` in `[redacted]`):** `## agy/turn-kd-39-md15prep2-ed1` (clean working tree)
- **Target page:** `src/content/docs/prerequisites/modern-devops/module-1.5-platform-engineering.md`
  - **Line count (`wc -l`):** `568` (matches expected `568`)
  - **SHA-256 (`sha256sum`):** `a6a1af822cc069d237d0b285f25eddb4cad85d1000b06c78820f04af5017e79a` (matches expected digest)
- **Tool checks run in `[redacted]`:**
  - `.venv/bin/python scripts/check_citations.py src/content/docs/prerequisites/modern-devops/module-1.5-platform-engineering.md` -> `PASS ... sources: 6` (format/structure check only per `docs/review-contract.md` line 204).
  - `grep -nE 'Kubernetes|k8s|1\.[0-9]{2}|v1\.' src/content/docs/prerequisites/modern-devops/module-1.5-platform-engineering.md` -> matches only conceptual Kubernetes references on lines 92, 184, and 190; **zero Kubernetes minor versions stated** (consistent with `docs/pins/kubernetes.yaml`).
  - `grep -in "standard tooling" src/content/docs/prerequisites/modern-devops/module-1.5-platform-engineering.md` -> single match at **line 297** (Quiz Q2 answer only).
  - `ls src/content/docs/prerequisites/modern-devops/` -> confirmed sibling targets linked on lines 13 and 568 (`module-1.1-infrastructure-as-code.md` through `module-1.6-devsecops.md`) exist.
- **Governing and reference documents opened and cited:**
  - `docs/quality-rubric.md` (Citation Gate lines 7–17, complexity marker lines 21–34, D1–D8 lines 56–168, Prediction and transfer clauses 1–5 lines 88–96, L1–L5 lines 171–222, passing floors lines 237, 253, 356–366)
  - `docs/review-contract.md` (evidence/verdicts lines 36–68, teaching coverage and blocking BLOAT/UNDER-EXPLANATION lines 84–135, prediction/transfer packet lines 181–186)
  - `docs/labs/README.md` (lines 1–145; design exercise has no runnable bash fences, scored as a design exercise without inventing a command lab)
  - `agents_extensions/claude/rules/durable-vendor-content.md` (lines 1–73; `.claude/rules/durable-vendor-content.md` does not exist in this worktree, confirmed via `read_file` error and `find . -maxdepth 4 -name 'durable-vendor-content.md'`)
  - `docs/pins/kubernetes.yaml` (lines 1–91; `exam_pin.kubernetes_minor: "1.37"`, verified `2026-11-28`; page states no Kubernetes version)
  - `docs/content-upgrade/reviews/2026-12-09-modern-devops-module-1.5-guidance-record.md` (all 43 claims `MD15-G001`–`MD15-G043`, lines 1–49)
  - `docs/content-upgrade/reviews/2026-12-09-modern-devops-module-1.5-ed4-editorial.md` (context only, lines 1–180)
  - `docs/citation-seeds/prerequisites-modern-devops-module-1.5-platform-engineering.json` (inspected author provenance and claim mappings for lines 1–63, 147–150, 295–297)

---

## 3. Citation Gate

**PASS**

Every factual paragraph, table row, figure node, scenario, and list item on lines 1–568 satisfies the Citation Gate:

- **Prose & attribution:** Every factual paragraph names an inline-linked or captured source (`CNCF Platforms White Paper`, `CNCF Platform Engineering Maturity Model`, `CNCF Platforms Working Group glossary`, `Cloud Native Glossary: DevOps`, `Cloud Native Glossary: Site Reliability Engineering`, or `Backstage: Descriptor Format of Catalog Entities`), or carries `**Lesson advice.**` / `**Hypothetical scenario:**`. Line 31 is a structural bridge linking Modules 1.1–1.4 (line 13) to the module's guiding question, not an uncited external factual claim.
- **Mermaid figures:**
  - Lines 45–63: All nodes (`Platform users`, `Web portal`, `APIs and CLIs`, `Golden-path templates and documentation`, `Third parties, such as cloud service providers`, `Internal infrastructure teams`) are attributed to the white paper on line 63, with zero uncited vendor stacks or invented component definitions.
  - Lines 252–265: The decision flowchart is explicitly labelled `**Lesson advice.**` ("this lesson's summary of the sections above, not a published model") on line 252 and mapped branch-by-branch to its cited sources on line 265.
- **Tables & worked example:**
  - Comparison table (lines 147–151) synthesizes the three glossary entries cited immediately above (lines 139–145) plus the white paper (line 29).
  - Capability snapshot (lines 175–195) is dated (`retrieved 2026-12`), pinned to commit `cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d` (line 177), and carries a `**Lesson advice.**` verify-before-relying note (line 179), satisfying `durable-vendor-content.md` §§2–3.
  - Backstage worked example (lines 197–232) cites the pinned Backstage descriptor-format commit (`24318cb168066c7db4a7b4ba28a699a4d5ad651e`), explicitly marks the tool illustrative ("one of the portal projects in the snapshot above", line 201) and the YAML fictional (lines 204–205), satisfying `durable-vendor-content.md` §4.
  - Measurement table (lines 238–242) attributes columns 1–2 to the white paper and labels column 3 `Lesson advice: a decision the measure can change`.
  - Common Mistakes table (lines 275–283) cites a named source in every `What goes wrong` cell and prefixes every `Better move` cell with `**Lesson advice.**`.
- **Scenarios, prompts, quiz, exercise, and sources:** All narrative scenarios carry `**Hypothetical scenario:**` (lines 27, 171, 347) or `"These four fictional cases"` (line 511); the real-world Log4Shell example (line 159) cites the maturity model; `**Pause and predict.**` prompts (lines 65, 102) and Quiz Q1–Q7 (lines 287–343) are assessment questions whose answers cite named sources and/or `**Lesson advice.**`; `## Sources` (lines 557–564) lists all 6 sources cleanly.

No lines fail the Citation Gate.

---

## 4. Module Scores (D1–D8)

| Dimension | Score | Lines | Assessment |
| --- | --- | --- | --- |
| D1 Learning Outcomes | 5/5 | Lines 19–23 | Five testable outcomes use Bloom's Level 4–6 action verbs (`Design`, `Compare`, `Evaluate`, `Formulate`, `Measure`) and map cleanly onto the module's sections, exercise tasks, and success criteria. |
| D2 Scaffolding & Structure | 3/5 | Lines 84–98, 270, 295–297 | Overall section flow and prior-module bridges (lines 13, 31) are strong, but the maturity model's five independent aspects are referenced piecemeal across 10 lines before being introduced in `Did You Know?` (line 270), and lines 92–94 never teach the second interface level's name (`standard tooling`) tested in Quiz Q2 (line 297). |
| D3 Active Learning | 4/5 | Lines 65–74, 102–111, 285–547 | Two well-sequenced in-body `Pause and predict` prompts (no forward-referenced terms), 7 scenario quiz items, a 6-task design exercise, and 4 transfer cases actively engage the learner; held at 4 by the Card 3 summary leak (line 534) and Q4 scenario repeat (line 311). |
| D4 Real-World Connection | 4/5 | Lines 27, 159, 175–232, 273–283 | Grounded in the sourced Log4Shell failure mode (line 159), a concrete Backstage `catalog-info.yaml` worked example (lines 201–232), a dated CNCF/CDF capability snapshot (lines 175–195), and operational Common Mistakes with real consequences (lines 277–283). |
| D5 Assessment Alignment | 3/5 | Lines 295–301, 311–319 | Exercise Tasks 1–6 and Success Criteria align well with all five outcomes, but 2 of 7 quiz items have material alignment defects: Q2 (lines 295–297) grades the untaught label `standard tooling`, and Q4 (lines 311–319) duplicates the already-answered body scenario from lines 171–173 verbatim. |
| D6 Cognitive Load Management | 3/5 | Lines 84–98, 121–246, 270 | Diagrams (lines 45–63, 254–265), the worked YAML example before Task 4, and clean chunking work well, but asking readers to track 10 scattered maturity-model aspect/level citations without an upfront taxonomy until line 270 (and omitting `standard tooling` before Q2) violates prerequisite-before-combining. |
| D7 Engagement & Motivation | 4/5 | Lines 27–31, 78–283 | Authoritative, concise, well-paced prose with varied transitions, concrete operational advice, restrained visual aids, and clear practical emphasis throughout. |
| D8 Practitioner Depth (`[MEDIUM]`) | 4/5 | Lines 113–124, 137–174, 234–283 | Meets the `[MEDIUM]` bar with dedicated sections for golden paths/abstractions/escape hatches, discipline comparison, when not to build/thicken, Backstage catalog modeling, measurement/Goodhart's Law, a buy/build/wait decision flowchart, and concrete anti-patterns; held at 4 until maturity-model level scaffolding is complete. |

- **Sum:** **30/40**
- **Sum floor (`>= 33/40`):** **FAIL** (`30 < 33`)
- **Per-dimension floor (every `D >= 4`):** **FAIL** (`D2 = 3`, `D5 = 3`, `D6 = 3`)

---

## 5. Lab Scores (L1–L5) — Hands-On Exercise

*(Design exercise at lines 345–555; no runnable shell fences per `docs/labs/README.md`.)*

| Dimension | Score | Lines | Assessment |
| --- | --- | --- | --- |
| L1 Scenario-Based Design | 5/5 | Lines 347–507 | FinTech-Fast establishes a realistic incomplete/broken state (8 teams, 3 engineers, 1 quarter, 4 concrete waits—all 4 actively used across Tasks 1–6) with non-prescriptive design decisions and multiple valid answers. |
| L2 Progressive Difficulty | 4/5 | Lines 356–507 | Smooth progression from wait sorting (Task 1) and boundary drawing (Task 2) through golden-path design (Task 3), hands-on Backstage YAML authoring (Task 4), build-vs-thin-layer evaluation (Task 5), and measurement/feedback integration (Task 6); no explicit optional stretch prompt keeps it at 4. |
| L3 Understanding Over Memorization | 5/5 | Lines 356–547 | Every task is a reasoning and design exercise (splitting Wait 4, isolating provider responsibility, preventing day-2 template drift, authoring catalog YAML, justifying thin layer vs. custom portal, tying measures to decisions), reinforced by 4 out-of-scenario transfer cases. |
| L4 Hint & Feedback Quality | 4/5 | Lines 360–507 | Every task (Tasks 1–6) offers two progressive hints—`Hint 1: where to look` (reinforcing the exact teaching section) and `Hint 2: a common mistake` (explicitly mistake-adaptive)—plus WHY-based self-check solutions; two hint tiers rather than three keeps it at 4. |
| L5 Transfer Potential | 4/5 | Lines 509–547 | Ends with 4 out-of-scenario transfer cases in organizations other than FinTech-Fast testing investment criteria, abstraction boundaries, charter design, and Goodhart's Law/drift; held at 4 by Card 3's summary leak and no closing generalization reflection prompt. |

- **Sum:** **22/25**
- **Sum floor (`>= 21/25`):** **PASS** (`22 >= 21`)
- **Per-dimension floor (every `L >= 4`):** **PASS** (all `L >= 4`)

---

## 6. Prediction and Transfer Clauses (1–5)

| Clause | Result | Page lines and evidence |
| --- | --- | --- |
| 1. Heading and outcome or task | **PASS** | Lines 509–511: Dedicated descriptive heading (`### Transfer: four platform decisions`), opening sentence names four practised areas (`the investment decision, the shape of a self-service response, the discipline split, and measurement`) that accurately match Cards 1–4 and Learning Outcomes 1–5, followed by a clear shared instruction. |
| 2. Distinct reasoning and preserved content | **PASS** | Lines 513–547: Each of the four transfer cards supplies sufficient conditions for a distinct diagnosis and next action (Card 1: chasing top maturity level as a vanity goal + Fowler improvement list; Card 2: API response hiding connection/credential/dashboard fields; Card 3: one new SRE charter bundling all three disciplines; Card 4: Goodhart's Law + template replacement/drift) without duplicating another card, the two in-body prompts (lines 65, 102), or Quiz Q1–Q7. *(Note: body lines 171–173 vs. Quiz Q4 lines 311–319 is a separate body-to-quiz duplicate tracked in Material Finding 3, not a transfer-card duplicate.)* |
| 3. Card and in-body prompt order, feedback and rendered disclosure | **FAIL** | In-body prompts (lines 65–74, 102–111) and all 4 cards (lines 513–547) place prompts before closed-by-default `<details>` blocks with explanatory feedback, **but** Card 3's `<summary>` on line 534 (`Split the charter`) directly leaks the next-action answer from line 536 (`"The next action is to split the charter by question..."`), violating Clause 3 (`"Keep the answer out of the card title, prompt, and summary"`), and Card 2's `<summary>` on line 525 (`Check what the response leaves out`) nudges the diagnosis before reveal. |
| 4. Count and placement | **PASS** | Lines 507–549: Exactly 4 cards (within 0–4), placed immediately after Task 6 (ends line 507) and immediately before `### Success Criteria` (line 549). |
| 5. Transition and scope copy | **PASS** | Lines 63, 252, 354, 511: Every scope statement sets an authentic task, attribution, or applicability boundary (`not a required architecture`, `not a published model`, `first slice ... not the whole platform`, `in organizations other than FinTech-Fast`); no disclaimer transition copy appears on the page. |

---

## 7. Guidance Record (`MD15-G001`–`MD15-G043`)

| claim id | lines | label present (yes/no) | premise overclaim (yes/no) | one sentence |
| --- | --- | --- | --- | --- |
| MD15-G001 | 43–43 | yes | no | Advising teams to name offerings by capability so interfaces survive provider changes follows directly from P1's glossary premise on durable capabilities. |
| MD15-G002 | 72–72 | yes | no | Recommending that the portal page document the interface-vs.-provider boundary stays strictly within P1's white-paper identity-service split. |
| MD15-G003 | 88–88 | yes | no | Advising interviews and observation before any mandate directly applies P1–P3's mandate-resistance, user-research, and extrinsic-push premises. |
| MD15-G004 | 96–96 | yes | no | Practical day-2 template-update advice (referencing shared delivery steps as an example) addresses P1's template-drift premise without claiming external facts. |
| MD15-G005 | 109–109 | yes | no | Labelling manual ticket buttons as request forms and automating the most common database size first stays within P1's self-service premise and the page's common-need teaching. |
| MD15-G006 | 117–117 | yes | no | The three pre-ship abstraction checks operationalize P1's self-service API response fields and P2's configure/observe/non-operation rules without overclaiming. |
| MD15-G007 | 123–123 | yes | no | Publishing the escape-hatch contract and treating repeated self-managed capabilities as a roadmap signal combines P1 and P2 accurately. |
| MD15-G008 | 129–129 | yes | no | Mapping germane, intrinsic, and extraneous load onto an illustrative checkout database task stays strictly within P1's glossary definitions. |
| MD15-G009 | 153–153 | yes | no | Triaging incoming work by reliability, platform, or DevOps question accurately applies P1–P3's three glossary definitions. |
| MD15-G010 | 165–169 | yes | no | Under the line 165 `**Lesson advice.**` lead-in, the three funding signals apply P1–P2 and the page's sourced manual-fulfillment teaching without overclaiming. |
| MD15-G011 | 173–173 | yes | no | Keeping managed services and a wiki until repeated requests emerge applies P1's wiki-platform example and P2's custom-processes level cleanly to line 171's scenario. |
| MD15-G012 | 179–179 | yes | no | Treating the snapshot's project column as examples to verify before relying on them follows directly from P1 and P2. |
| MD15-G013 | 232–232 | yes | no | Storing `catalog-info.yaml` in the service repository and generating it via the golden-path template is bounded workflow advice consistent with P1. |
| MD15-G014 | 238–242 | yes | no | Under the `Lesson advice:` column header on line 238, each roadmap-decision cell pairs sensibly with P1–P3's white-paper measurement groups without adding factual claims. |
| MD15-G015 | 248–248 | yes | no | Tying measures to decisions, keeping survey questions stable, and pairing targeted metrics directly operationalize P1 and P2. |
| MD15-G016 | 252–262 | yes | no | Explicitly disclaimed as the lesson's own summary on line 252, every branch of the buy/build/wait flowchart traces directly to P1–P5 (closing fence sits on line 263). |
| MD15-G017 | 275–279 | yes | no | Each `Better move` cell on lines 277–279 opens with `**Lesson advice.**` and stays strictly within P1–P4's maturity-model and white-paper premises. |
| MD15-G018 | 280–283 | yes | no | Each `Better move` cell on lines 280–283 opens with `**Lesson advice.**` and accurately translates P1–P5 into concrete corrective actions. |
| MD15-G019 | 291–291 | yes | no | Advising separate queues or labels for production incidents and template work rests cleanly on line 289's sourced discipline split with no unsupported factual claims. |
| MD15-G020 | 299–299 | yes | no | Documenting or automating the maintainer-dependent step before calling a path self-service directly operationalizes P1's low-maintainer-support rule. |
| MD15-G021 | 307–307 | yes | no | Directing a one-off graph database to the escape hatch while recording the request for common-need prioritization follows directly from line 305 and P1. |
| MD15-G022 | 313–313 | yes | no | Checking for repeated requests, single-person dependency, and manual waits restates the module's own signals without asserting new external facts. |
| MD15-G023 | 317–317 | yes | no | Keeping a wiki of procedures and managed services when signals are absent applies P1's white-paper example accurately. |
| MD15-G024 | 323–323 | yes | no | Selecting retention/NPS, request-to-fulfillment latency, and DORA lead time while rejecting portal visit counts stays strictly within P1–P4. |
| MD15-G025 | 331–331 | yes | no | Generating the catalog descriptor in the golden-path template beside the code is bounded workflow advice with no external factual overclaim. |
| MD15-G026 | 337–337 | yes | no | The single-sentence directive to learn why teams avoid a path first asserts no ungrounded factual premises. |
| MD15-G027 | 341–341 | yes | no | Warning that mandates mask unmet needs and advising fixes before any mandate follows directly from P1 and line 339's cited methods. |
| MD15-G028 | 368–368 | yes | no | Prompting the learner to split what the on-call engineer did during Wait 4 is a pure diagnostic hint over the FinTech-Fast scenario. |
| MD15-G029 | 374–374 | yes | no | Sorting FinTech-Fast's four waits and splitting Wait 4 into SRE latency vs. service-catalog lookup stays strictly within P1–P3. |
| MD15-G030 | 390–390 | yes | no | Warning learners not to assign database-server operations to the platform team by default directly applies P1. |
| MD15-G031 | 396–396 | yes | no | Splitting interface ownership, provider server operation, product schema/data work, and a graph-database escape hatch follows P1–P3 faithfully. |
| MD15-G032 | 412–412 | yes | no | Reminding learners not to stop at the day-1 template accurately restates P1's template-customization drift warning. |
| MD15-G033 | 418–418 | yes | no | The Task 3 golden-path model answer synthesizes P1's workflow, P2's database API response fields, and P3's shared-steps drift remedy without overclaiming. |
| MD15-G034 | 434–434 | yes | no | Advising team ownership and no authorization use faithfully quotes P1's Backstage spec (`singular entity, commonly a team`, not for authorization). |
| MD15-G035 | 461–461 | yes | no | Guiding field-by-field self-checking of owner, dashboard link, and resource dependency matches P1 accurately without extra factual claims. |
| MD15-G036 | 477–477 | yes | no | Asking which of FinTech-Fast's four waits a portal alone removes is a pure diagnostic hint grounded in the scenario. |
| MD15-G037 | 483–483 | yes | no | Recommending a thin layer over a custom portal and verifying any snapshot framework's current status follows directly from P1–P3. |
| MD15-G038 | 499–499 | yes | no | Warning against decision-free vanity metrics and single-survey reliance stays within the module's own measurement teaching with no extra factual claims. |
| MD15-G039 | 505–505 | yes | no | Pairing one measure per white-paper group with consistent surveys, interviews/observation, and a platform PM role maps cleanly to P1–P4. |
| MD15-G040 | 518–518 | yes | no | Diagnosing maturity-level-as-goal and redirecting funding to concrete unmet requests stays strictly within P1 and P2. |
| MD15-G041 | 527–527 | yes | no | Diagnosing an opaque `"ready"` queue response and returning connection details, credentials location, and a dashboard applies P1 and P2 accurately. |
| MD15-G042 | 536–536 | yes | no | Diagnosing an overloaded SRE charter across SRE, platform, and DevOps duties follows directly from P1–P3. |
| MD15-G043 | 545–545 | yes | no | Diagnosing a gamed template-creation target via Goodhart's Law, pairing with lead time, and interviewing teams about template replacement stays strictly within P1–P3. |

---

## 8. Material Findings

1. **Under-explanation: untaught maturity-model aspect taxonomy and untaught tested label (`standard tooling`) (D2, D5, D6; `docs/review-contract.md` lines 126–130)**
   - **Member lines:** Lines 84, 92–94, 98, 121, 131, 159, 161, 167, 168, 199, 246, 270, and 295–297.
   - **What the learner is told that the page does not support or teach:** Quiz Q2 (line 295) asks `"Which maturity-model interface level does this describe?"` and grades the answer on line 297 as `"It is the second level, standard tooling."` However, `"standard tooling"` appears nowhere in the module before line 297 (`grep -in "standard tooling"` returns only line 297), and lines 92–94 describe paved roads / golden paths only as `"At that level"` without ever naming the **second interface level** or **standard tooling** (nor does line 98 place `self-service` as the third interface level). Across the body, the learner encounters 10 piecemeal references to maturity-model aspects and levels (`second investment level` line 84, `"At that level"` line 94, `self-service level` line 98, `highest operations level` line 121, `first interface level` lines 131 and 161, `first operations level` line 159, `first adoption level` line 167, `first investment level` line 168, `second operations level` line 199, `first measurement level` / `highest level` line 246) before the model's five independent aspects (`investment, adoption, interfaces, operations, and measurement`) are finally named in a `Did You Know?` bullet at line 270.
   - **Smallest repair:** When the maturity model is first introduced at line 84, add one sentence naming its five independent aspects (investment, adoption, interfaces, operations, and measurement); and at lines 92–98 explicitly name the interface-level sequence as taught (**first interface level, custom processes**; **second interface level, standard tooling**, where paved roads and golden paths sit; and the next **self-service** interface level) so Quiz Q2 tests taught concepts rather than an unintroduced label.

2. **Prediction and Transfer Clause 3 violation: answer leaked in Transfer Card disclosure `<summary>` (`docs/quality-rubric.md` line 94)**
   - **Member lines:** Line 534 (primary leak) and line 525 (secondary nudge).
   - **What the learner is told that the page does not support or teach:** Line 511 instructs the learner to `"write what is going wrong and the next action before you open the feedback."` On Card 3, line 534 displays `<summary>Split the charter</summary>` directly above line 536's feedback `"The next action is to split the charter by question..."`, giving away the next-action answer before the learner opens `<details>`. On Card 2, line 525 displays `<summary>Check what the response leaves out</summary>`, telegraphing before reveal that the platform team's abstraction defense is wrong because of omitted fields.
   - **Smallest repair:** Replace line 534 `<summary>Split the charter</summary>` with a neutral non-leaking summary such as `<summary>Review the team's charter</summary>`, and replace line 525 `<summary>Check what the response leaves out</summary>` with `<summary>Evaluate the API response</summary>`.

3. **Bloat / repetition and assessment alignment: verbatim scenario duplication between body and Quiz Q4 (D5; `docs/review-contract.md` line 126)**
   - **Member lines:** Lines 171–173 and lines 311–319.
   - **What the learner is told that the page does not support or teach:** Lines 171–173 present a hypothetical scenario (`"An early-stage company has twelve engineers, one product... A director proposes spending a quarter on a custom developer portal"`) and immediately give the full verdict (`"None of the signals above is true yet... Keep the managed services and the wiki, and revisit the decision when a repeated request appears"`). Quiz Q4 (lines 311–319) then quizzes the exact same scenario (`"A director at a twelve-person company with one product proposes spending next quarter building a custom developer portal"`) and repeats the nearly verbatim answer (`"Without those signals, keep a wiki of procedures and managed services, which matches the white paper's very simple example of a platform, and revisit the question when a repeated request appears"`), collapsing Q4 from Bloom's 4–5 evaluation into recall of a scenario already answered in the body.
   - **Smallest repair:** Rewrite Quiz Q4 (lines 311–319) with a distinct scenario that tests evaluating investment/thickening criteria on new conditions (for example, a growing four-team organization where some signals hold and others do not, or a proposal to build a custom capability when a managed provider already exists) rather than repeating the 12-person startup portal scenario from lines 171–173.

---

## 9. Nits (Not Material)

- **Line 47 vs. line 63:** Diagram node `U` lists `app developers, data scientists, information workers`, while caption line 63 names only the white paper and `"platform users such as application developers"`. Citing the Platforms Working Group glossary alongside the white paper on line 63 would align the caption tightly with node `U`.
- **Line 201 (`durable-vendor-content.md` §4):** Adding one brief clause noting that other portal tools in the snapshot use their own schemas for the same catalog fields would reinforce peer framing even more explicitly alongside `"The field names below are Backstage's own."`
- **Lines 221, 229, and 458:** The Backstage entity-reference syntax `resource:default/payments-db` / `resource:default/checkout-db` uses a `default/` namespace segment without mentioning what `default` stands for in the line 229 bullet.
- **Guidance record range for `MD15-G016`:** `docs/content-upgrade/reviews/2026-12-09-modern-devops-module-1.5-guidance-record.md` lists `252–262` (last Mermaid node line), while the code fence closes on line `263`.
- **Line 513 (Transfer Card 1 surface props):** Even though Card 1's reasoning (maturity level as a vanity goal + Fowler's improvement list) is distinct from lines 171–173, changing its surface setting away from `"a wiki of procedures"`, `"one managed database service"`, and `"a director"` would sharpen the visual contrast with the body's early-stage scenario.
