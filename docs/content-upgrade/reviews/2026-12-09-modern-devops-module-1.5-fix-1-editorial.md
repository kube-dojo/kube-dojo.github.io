# Modern DevOps 1.5 fix-1 repair editorial

- Reviewer: gemini-4-neon-high (Google), agent agy, effort high, mode read-only
- Task: `turn-kd-40-md15fix1-ed1`, parent `turn-kd-40-md15fix1`, the one editorial call of the fix-1 repair
- Pinned head: `0c9da36064dec8016aa60b6f5d4c33f8d8f779f8` (the reply's `git rev-parse HEAD`); the reply's own `date -u` is Wed Dec  9 10:06:49 AM UTC 2026; the task finished at `2026-12-09T10:11:06.351074+00:00` after 271.614 s
- Prompt SHA-256: `7ddeb7967176dde7e0c9c07e75f9f21e00a4212a08a2e7695a0692af18bb4910`
- Raw result SHA-256: `7ee1eef557ac901131de395be70f2135bd97ab3e0766e96b52d3aac2603b528a` (the bytes below the next heading, unchanged)
- Page at that head: 584 lines, SHA-256 `3199d42f5988b191af24102b27e9605b7e0fa9ca739d2a76e1466c8f7a08abc0`, Git blob `952a562e8652c163abd11cac90f1a01169f3970e`
- Verdict: APPROVE. Citation Gate PASS. Module 35/40 (D1 5, D2 4, D3 4, D4 4, D5 5, D6 4, D7 4, D8 5). Lab 23/25 (L1 5, L2 4, L3 5, L4 4, L5 5). Clauses 1–5 PASS. Advice claims 42 of 42. Class checks a–e and the decision flow PASS. No material finding.
- Nits: all six are declined so the approved bytes stay unchanged; none changes a claim, a premise or a score floor.
- Guidance record: superseded for these bytes. Review round 1 changed the page after this approval, so the [fix-1 guidance editorial](2026-12-09-modern-devops-module-1.5-fix-1-guidance-editorial.json) binds [editorial 2](2026-12-09-modern-devops-module-1.5-fix-1-editorial-2.md) and the final page digest.

## Verbatim reply

## 1. Verdict

**APPROVE**

- **Citation Gate:** **PASS** (zero failing lines across lines 1–584; `## Sources` lists 6 pinned/direct sources).
- **Module scores (D1–D8):** **35/40** (passes `>= 33/40` sum floor and `>= 4` per-dimension floor; min `4`).
- **Lab scores (L1–L5):** **23/25** (passes `>= 21/25` sum floor and `>= 4` per-dimension floor; min `4`).
- **Prediction and transfer clauses (1–5):** **PASS** on all 5 clauses.
- **Advice claims:** **42/42** approved (`MD15-G001`–`MD15-G022`, `MD15-G024`–`MD15-G043`); every span carries a visible advice label and makes no claim beyond its listed premises and setup facts.
- **Class checks (a–e + decision flow):** **PASS** across the whole page.
- **Material findings:** **0**.
- **Residual gap / owner:** none (editorial review complete on pinned head; source-verification fix round remains separate per `docs/review-contract.md`).

---

## 2. Provenance

- **Reviewer:** Gemini 4 Neon (High), independent read-only editorial review (outside the author family recorded in `docs/citation-seeds/prerequisites-modern-devops-module-1.5-platform-engineering.json`, which records `claude-opus-5-5` / `anthropic`).
- **Working directory:** `[redacted]`
- **Timestamp (`date -u` in `[redacted]`):** `Wed Dec  9 10:06:49 AM UTC 2026`
- **Pinned `HEAD` (`git rev-parse HEAD` in `[redacted]`):** `0c9da36064dec8016aa60b6f5d4c33f8d8f779f8`
- **Branch and status (`git status --short --branch` in `[redacted]`):** `## agy/turn-kd-40-md15fix1-ed1` (clean)
- **Target page:** `src/content/docs/prerequisites/modern-devops/module-1.5-platform-engineering.md`
  - **Line count (`wc -l`):** `584` (matches expected `584`)
  - **SHA-256 (`sha256sum`):** `3199d42f5988b191af24102b27e9605b7e0fa9ca739d2a76e1466c8f7a08abc0` (matches expected digest)
- **Tool checks executed in `[redacted]`:**
  - `git diff 071d156c0 HEAD -- src/content/docs/prerequisites/modern-devops/module-1.5-platform-engineering.md` -> inspected every changed line from the previous revision (246 diff lines across body, decision flow, Common Mistakes, Quiz, Exercise, Transfer Card 3, and Success Criteria).
  - `.venv/bin/python scripts/check_citations.py src/content/docs/prerequisites/modern-devops/module-1.5-platform-engineering.md` -> `PASS ... sources: 6`.
  - `.venv/bin/python scripts/labs/lab_proof.py inventory src/content/docs/prerequisites/modern-devops/module-1.5-platform-engineering.md` -> 1 block in `## Hands-On Exercise` (`Task 4: A catalog entry`, line `457`, `lang: yaml`, `run: skip`, SHA-256 `497ada250d4d9f00fd699d7c7d8e2befdae440d116c9b33885caf4ef20211387`); zero runnable shell fences.
  - `.venv/bin/python` alignment and label check over `docs/citation-seeds/prerequisites-modern-devops-module-1.5-platform-engineering.json` -> `Total claims: 140, author_guidance: 42`, `text mismatches with page: 0`, `42/42` advice spans carry `**Lesson advice.**` or `Lesson advice:`, and only blank blockquote spacer lines (`L10`, `L12`) sit outside seed claim ranges.
  - `.venv/bin/python` whole-page scans for fences (`4` fences: 2 `mermaid` at lines `45–61` and `268–281`, 2 `yaml` at lines `217–236` and `456–475`), disclosures (`31` `<details>` blocks), non-ASCII characters (only en-dash `–` `0x2013`, zero emojis), and defect classes `(b)`–`(d)` regex matches.
  - `grep -nE 'Kubernetes|k8s|1\.[0-9]{2}|v1\.' src/content/docs/prerequisites/modern-devops/module-1.5-platform-engineering.md` -> matches only lines `198` and `204` inside the dated CNCF/CDF capability snapshot table; zero Kubernetes versions stated.
  - `ls -1 src/content/docs/prerequisites/modern-devops/` -> confirmed linked sibling modules (`module-1.1-infrastructure-as-code.md` through `module-1.6-devsecops.md`) exist.
  - `.venv/bin/python scripts/score_module.py 5 4 4 4 5 4 4 5 --json` -> `sum: 35`, `min_score: 4`, `floor_pass: true`, `sum_pass: true`, `passes: true`.
- **Governing and context documents opened and cited:**
  - `docs/quality-rubric.md` (Citation Gate lines 7–17, complexity marker lines 21–34, D1–D8 lines 56–168, Prediction and transfer clauses 1–5 lines 88–96, L1–L5 lines 171–222, passing floors lines 237, 253, 356–366)
  - `docs/review-contract.md` (evidence and verdicts lines 36–68, teaching coverage and blocking BLOAT/UNDER-EXPLANATION lines 84–135, prediction/transfer checklist lines 181–186)
  - `docs/labs/README.md` (lines 1–145; design exercise with no runnable shell fence scored as a design exercise)
  - `agents_extensions/claude/rules/durable-vendor-content.md` (lines 1–73) and `agents_extensions/claude/rules/module-quality.md` (lines 1–64) — note: `.claude/rules/durable-vendor-content.md` and `.claude/rules/module-quality.md` do not exist at `.claude/rules/` in this worktree (confirmed via `read_file` and `find . -maxdepth 4`), so the canonical sources under `agents_extensions/claude/rules/` were read and applied.
  - Context records read: `docs/content-upgrade/reviews/2026-12-09-modern-devops-module-1.5-fix1-repair.md`, `docs/content-upgrade/reviews/2026-12-09-modern-devops-module-1.5-round1-round-record.md`, `docs/content-upgrade/reviews/2026-12-09-modern-devops-module-1.5-prep2-editorial-4.md`.

---

## 3. Citation Gate

**PASS**

Every factual paragraph, table row, figure node, scenario, and list item on lines 1–584 meets `docs/quality-rubric.md` (lines 7–17) and `agents_extensions/claude/rules/durable-vendor-content.md`:

- **Factual prose & inline citations:** Every factual paragraph attributes its statements to a pinned/direct source (`CNCF Platforms White Paper`, `CNCF Platform Engineering Maturity Model`, `CNCF Platforms Working Group glossary`, `Cloud Native Glossary: DevOps`, `Cloud Native Glossary: Site Reliability Engineering`, or `Backstage: Descriptor Format of Catalog Entities`), or opens with `**Lesson advice.**` / `**Hypothetical scenario:**`. Line 31 bridges Modules 1.1–1.4 (line 13) to the module's cost-vs-load theme.
- **Protected Mermaid diagrams:**
  - Lines 45–63: Platform-boundary diagram is preserved; every node is explicitly attributed on line 63 to the white paper and the Platforms Working Group glossary.
  - Lines 266–283: Buy/build/wait decision flow is preserved and corrected (not removed); line 266 labels it `**Lesson advice.**` ("this lesson's summary of the sections above, not a published model"), and line 283 attributes every decision branch—including the low-demand provider check and escape-hatch exit—to the glossaries, white paper, and maturity model.
- **Tables & worked example:**
  - Maturity model 5×4 matrix (lines 78–88): cites the pinned `Platform Engineering Maturity Model` commit `cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d` inline on line 78.
  - Discipline comparison table (lines 161–165): synthesizes the three glossary entries cited immediately above (lines 153–159) and the white paper (line 29).
  - Capability snapshot table (lines 189–209): date-stamped (`retrieved 2026-12`), pinned to commit `cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d` (line 191), presents projects as peers without leadership claims, and carries a verify-before-relying `**Lesson advice.**` warning (line 193), satisfying `durable-vendor-content.md` §§2–3.
  - Backstage worked example (lines 211–246): cites pinned commit `24318cb168066c7db4a7b4ba28a699a4d5ad651e` (line 215), marks Backstage illustrative ("one of the portal projects in the snapshot above. The field names below are Backstage's own"), labels the YAML fictional (lines 218–219), and documents only cited fields (lines 240–244), satisfying `durable-vendor-content.md` §4.
  - Measurement table (lines 252–256): attributes columns 1–2 to the white paper and labels column 3 `Lesson advice: a decision the measure can change`.
  - Common Mistakes table (lines 293–301): cites a named source in every `What goes wrong` cell and prefixes every `Better move` cell with `**Lesson advice.**`.
- **Scenarios, lists, prompts, quiz, exercise, and sources:** All narrative scenarios carry `**Hypothetical scenario:**` (lines 27, 185, 363) or `"These four fictional cases"` (line 527). `Did You Know?` bullets (lines 287–289) each cite the white paper or Platforms Working Group glossary. `**Pause and predict.**` prompts (lines 65, 116), Quiz Q1–Q7 (lines 305–359), and Exercise Tasks 1–6 (lines 372–523) cleanly distinguish prompts/navigation hints from sourced explanations and labelled `**Lesson advice.**`. `## Sources` (lines 573–580) lists all 6 sources cleanly.

No lines fail the Citation Gate.

---

## 4. Module scores

| Dimension | Score | Lines | Assessment |
| --- | --- | --- | --- |
| D1 Learning Outcomes | 5/5 | Lines 17–23, 565–571 | Five measurable outcomes use Bloom's Level 4–6 action verbs (`Design`, `Compare`, `Evaluate`, `Formulate`, `Measure`) and map cleanly to body instruction, quiz questions, exercise tasks, transfer cases, and Success Criteria. |
| D2 Scaffolding & Structure | 4/5 | Lines 13, 31, 76–88, 106–114, 211–246 | Explicit bridges from Modules 1.1–1.4 (lines 13, 31), the upfront 5×4 maturity-model table and reading rule (lines 76–88) before any aspect/level reference, clear concept progression, and the Backstage worked example before Task 4 scaffold learning without BLOAT or UNDER-EXPLANATION. |
| D3 Active Learning | 4/5 | Lines 65–74, 116–125, 303–563 | Two in-body `**Pause and predict.**` prompts, 7 non-recall scenario quiz items, a 6-task design exercise with YAML authoring, and 4 out-of-scenario transfer cards keep the learner actively deciding; held at 4 by the ~178-line reading span between lines 125 and 303. |
| D4 Real-World Connection | 4/5 | Lines 27–29, 98–137, 171–246, 291–301 | Grounded throughout in realistic operational failure modes and tradeoffs (cognitive-load shift, mandate resistance, template drift and day-2 upgrades, post-launch upkeep work, Goodhart's Law, aggregate-measure limits), a dated 13-domain capability snapshot, a concrete Backstage descriptor, and decision-tied Common Mistakes. |
| D5 Assessment Alignment | 5/5 | Lines 19–23, 303–359, 361–571 | Every stated outcome is assessed across the quiz, progressive 6-task design exercise, 4 transfer cards, and 5 Success Criteria; Quiz 1 and Quiz 7 stems are free of presuppositions, setups supply every needed fact, and every solution explains why. |
| D6 Cognitive Load Management | 4/5 | Lines 45–63, 76–88, 139–149, 211–246, 266–283 | Upfront 5×4 maturity-model map, two focused Mermaid diagrams with integrated labels and adjacent prose explanations, worked YAML example before practice, and crisp section boundaries manage load effectively. |
| D7 Engagement & Motivation | 4/5 | Lines 27–31, 90–301 | Clear, authoritative, well-paced prose with concrete operational stakes and restrained visual aids, free of fluff, emojis, or gamification. |
| D8 Practitioner Depth (`[MEDIUM]`) | 5/5 | Lines 104–188, 211–301 | Meets the `[MEDIUM]` 5/5 bar with concrete patterns (three-question abstraction check, escape-hatch contract, day-2 upgrade processes with tooling and support, catalog-in-repo + template registration), concrete anti-patterns with consequences, three-discipline comparison, disciplined measurement diagnostics, and a complete 5-question buy/build/stay-thin/escape-hatch/wait decision flowchart. |

- **Sum:** **35/40** (passes `>= 33/40` sum floor and `>= 4` per-dimension floor; minimum dimension score `4`).

---

## 5. Lab scores

*(Design exercise at lines 361–571; zero runnable shell fences, scored as a design exercise per `docs/labs/README.md`.)*

| Dimension | Score | Lines | Assessment |
| --- | --- | --- | --- |
| L1 Scenario-Based Design | 5/5 | Lines 363–523 | FinTech-Fast establishes an authentic broken/incomplete starting state (8 product teams, 3 engineers, 1 quarter, 4 concrete waits—all 4 actively used across Tasks 1–6) with non-prescriptive design prompts and multiple valid approaches. |
| L2 Progressive Difficulty | 4/5 | Lines 372–523 | Smooth progression from wait sorting (Task 1) and database boundary drawing (Task 2) through golden-path and day-2 upgrade design (Task 3), Backstage descriptor authoring (Task 4), thin-layer vs. custom-portal evaluation (Task 5), and integrated measurement/feedback design (Task 6); no explicit optional stretch challenge keeps it at 4. |
| L3 Understanding Over Memorization | 5/5 | Lines 372–563 | Every task requires diagnosis, boundary reasoning, and design justification (splitting Wait 4 across SRE and platform, allocating provider vs. platform vs. product roles, planning day-2 template upgrades, authoring catalog YAML, defending a thin layer, tying measures to decisions and step-timing diagnostics), extended by 4 transfer cases. |
| L4 Hint & Feedback Quality | 4/5 | Lines 376–523 | Every task provides two progressive hints (`Hint 1: where to look` pointing to exact module sections, and `Hint 2: a common mistake` addressing misconceptions) plus WHY-based self-check disclosures; two hint tiers rather than three keeps it at 4. |
| L5 Transfer Potential | 5/5 | Lines 525–563 | Closes with an open-ended 4-case transfer section in organizations other than FinTech-Fast covering maturity-level goals, opaque API responses, overloaded SRE charters, and gamed template counts. |

- **Sum:** **23/25** (passes `>= 21/25` sum floor and `>= 4` per-dimension floor; minimum dimension score `4`).

---

## 6. Prediction and transfer clauses

| Clause | Result | Page lines and evidence |
| --- | --- | --- |
| 1. Heading and outcome or task | **PASS** | Lines 525–527: Dedicated descriptive heading (`### Transfer: four platform decisions`), opening sentence names the four practised areas (`the investment decision, the shape of a self-service response, the discipline split, and measurement`), followed by a clear shared instruction before Card 1. |
| 2. Distinct reasoning and preserved content | **PASS** | Lines 529–563: Each card supplies sufficient conditions for a distinct diagnosis and next action—Card 1 (lines 529–536: chasing level 4 as a vanity goal + Fowler improvement list), Card 2 (lines 538–545: opaque `"ready"` queue API), Card 3 (lines 547–554: SRE charter bundling SRE, platform, and DevOps), Card 4 (lines 556–563: Goodhart's Law + template count limits + template replacement/drift)—without duplicating another card, the two in-body prompts (lines 65, 116), the body scenarios (lines 27, 185), or Quiz Q1–Q7. |
| 3. Card and in-body prompt order, feedback and rendered disclosure | **PASS** | Both in-body prompts (lines 65–74, 116–125) and all 4 transfer cards (lines 529–563) place complete prompts before closed-by-default `<details>` blocks with explanatory feedback; all titles and `<summary>` lines (`Where the boundary falls` line 68, `What the button returns` line 119, `Weigh the proposal` line 532, `Evaluate the response` line 541, `Review the charter` line 550, `Read the numbers` line 559) keep the answer out of the title, prompt, and summary. |
| 4. Count and placement | **PASS** | Lines 523–565: Exactly 4 cards (within 0–4), placed immediately after Task 6 (ends line 523) and immediately before `### Success Criteria` (line 565). |
| 5. Transition and scope copy | **PASS** | Lines 63, 266, 370, 527: Every scope statement sets a real attribution or task boundary (`not a required architecture`, `not a published model`, `first slice ... not the whole platform`, `in organizations other than FinTech-Fast`); no empty transition-disclaimer copy appears. |

---

## 7. Advice claims

| claim id | lines | label present (yes/no) | overclaim (yes/no) | one sentence |
| --- | --- | --- | --- | --- |
| MD15-G001 | 43–43 | yes | no | Advising teams to name offerings by capability because the glossary describes capabilities as the durable part stays strictly within P1 with no unsourced preservation outcome. |
| MD15-G002 | 72–72 | yes | no | Advising teams to write the ownership split next to the portal's request button stays within line 65's setup and P1 without claiming an unsourced user-comprehension effect. |
| MD15-G003 | 102–102 | yes | no | Advising interviews and observation before any mandate applies P1–P3 cleanly now that the unsourced hidden-reason clause is removed. |
| MD15-G004 | 110–110 | yes | no | Advising teams to define editable files and plan upgrade processes with tooling and support stays strictly within P1's drift warning and P2's third operations level without claiming an unsourced shared-reference mechanism. |
| MD15-G005 | 123–123 | yes | no | Labelling the ticket button as a person-fulfilled request form and automating the most common database size first stays within line 116's scenario and P1–P2. |
| MD15-G006 | 131–131 | yes | no | Testing an abstraction with three pre-ship questions directly operationalizes P1's database API outputs and P2's configure, observe, and non-operation rules. |
| MD15-G007 | 137–137 | yes | no | Publishing the escape hatch as an ownership contract and treating repeated self-managed capabilities as a roadmap signal combines P1 and P2 accurately. |
| MD15-G008 | 143–143 | yes | no | Mapping germane, intrinsic, and extraneous load onto an illustrative checkout database task applies P1's glossary definitions without adding external claims. |
| MD15-G009 | 167–167 | yes | no | Sorting incoming work into reliability, platform (including capability discovery and service ownership), and DevOps questions stays within P1–P6 now that the unsourced attention-competition clause is cut. |
| MD15-G010 | 179–183 | yes | no | Under line 179's `**Lesson advice.**` lead-in, the three funding signals apply P1–P2 and the page's self-service teaching as decision criteria without overclaiming. |
| MD15-G011 | 187–187 | yes | no | Keeping managed services and the wiki until a repeated request appears follows directly from P1–P2 and every fact explicitly established in line 185's scenario. |
| MD15-G012 | 193–193 | yes | no | Treating the snapshot's project cells as examples to verify before relying on them follows directly from P1 and P2. |
| MD15-G013 | 246–246 | yes | no | Keeping the descriptor beside the service code and having the template create and register it stays strictly within P1 and P2's Backstage publish-and-register steps with no review-outcome claim. |
| MD15-G014 | 252–256 | yes | no | Under line 252's `Lesson advice:` column header, all three measurement-decision cells stay within P1–P6 now that usage-informed funding is bound by P6 and step-level diagnosis cites per-step timing rather than watching a request. |
| MD15-G015 | 262–262 | yes | no | Tying measures to roadmap decisions, keeping survey questions consistent, and pairing targeted metrics stays strictly within P1–P3's tracking, Goodhart's Law, and multiple-angles premises. |
| MD15-G016 | 266–280 | yes | no | Explicitly labelled as the lesson's own summary on line 266, all five decision nodes (including the low-demand provider check `Q5` and escape-hatch exit `E`) trace cleanly to P1–P8. |
| MD15-G017 | 293–297 | yes | no | Each `Better move` cell on lines 295–297 opens with `**Lesson advice.**` and stays within P1–P5, with line 297 now scoped to what users need to use and observe the capability ("such as" the model's database example). |
| MD15-G018 | 298–301 | yes | no | Each `Better move` cell on lines 298–301 opens with `**Lesson advice.**` and translates P1–P5 into bounded actions without misattributing post-release work as cost. |
| MD15-G019 | 309–309 | yes | no | Routing each complaint to its discipline's group, or labelling each with its question if one group takes both, follows directly from line 305 and line 307 with no unsourced queue-starvation outcome. |
| MD15-G020 | 317–317 | yes | no | Documenting or automating the author-dependent step before calling a path self-service directly operationalizes P1's autonomy and low-maintainer-support rule. |
| MD15-G021 | 325–325 | yes | no | Directing a one-off graph database to the escape hatch and logging repeated requests for the roadmap follows directly from line 323 and P1. |
| MD15-G022 | 331–331 | yes | no | Funding a deployment golden path over a portal when line 329 establishes only repeated deployment scripts follows directly from P1–P3. |
| MD15-G024 | 339–339 | yes | no | Bounding active use/retention, surveys, request latency (needing a time per step), DORA lead time, and visit counts—and applying Goodhart's Law conditionally if visits become a target—stays strictly within P1–P6. |
| MD15-G025 | 347–347 | yes | no | Having the template create and register the descriptor beside the code stays strictly within P1's Backstage Template example with the unsourced code-review claim removed. |
| MD15-G026 | 353–353 | yes | no | Advising teams to learn why users avoid a path first is a single-sentence directive that makes no external factual claim. |
| MD15-G027 | 357–357 | yes | no | Noting that a mandate can raise usage while teams with unmet needs still struggle in the model's example stays strictly within P1 and P2. |
| MD15-G028 | 384–384 | yes | no | Prompting the learner to examine what the on-call engineer did during Wait 4 is a pure diagnostic hint grounded in line 368's scenario. |
| MD15-G029 | 390–390 | yes | no | Sorting FinTech-Fast's four waits and splitting Wait 4 into SRE latency and service-catalog lookup stays strictly within P1–P4 (with P4 binding `spec.owner` and `links`). |
| MD15-G030 | 406–406 | yes | no | Advising learners not to assign database-server operation to the platform team by default directly applies P1. |
| MD15-G031 | 412–412 | yes | no | Separating interface management, provider server operation, an explicitly exercise-chosen product schema/queries/data split, and a graph-database escape hatch stays strictly within P1–P3. |
| MD15-G032 | 428–428 | yes | no | Reminding learners not to stop at the template accurately restates P1's template-drift warning. |
| MD15-G033 | 434–434 | yes | no | The Task 3 golden-path answer combines P1–P4 cleanly, replacing the removed central-reference mechanism with a documented upgrade process with tooling and support. |
| MD15-G034 | 450–450 | yes | no | Advising team ownership and no runtime authorization use faithfully applies P1's Backstage descriptor specification. |
| MD15-G035 | 477–477 | yes | no | Guiding field-by-field comparison against lines 456–475 stays within P1 and the YAML fields shown without claiming an unsourced catalog-registration or review outcome. |
| MD15-G036 | 493–493 | yes | no | Warning not to treat the portal as the platform and asking which FinTech-Fast waits a portal alone removes stays strictly within P1 and lines 365–368. |
| MD15-G037 | 499–499 | yes | no | Recommending a thin layer over a custom portal—citing when most of the work happens after release—and checking snapshot frameworks' current status follows directly from P1–P3. |
| MD15-G038 | 515–515 | yes | no | Advising measures from the white paper's groups over unmentioned portal visits and avoiding single-survey reliance stays strictly within P1 and P2. |
| MD15-G039 | 521–521 | yes | no | Tying active use/retention, consistent quarterly surveys, database latency (needing a time per step and operator-free completion), DORA lead time, interviews/observation, and roadmap ownership to FinTech-Fast stays strictly within P1–P7. |
| MD15-G040 | 534–534 | yes | no | Diagnosing maturity-level-as-goal and funding only unmet platform requests stays strictly within P1–P2 and line 529's case. |
| MD15-G041 | 543–543 | yes | no | Diagnosing an opaque `"ready"` queue response and returning connection details, credential location, and dashboard link as in the model's database example stays within P1–P2, line 41's provider definition, and line 538's case. |
| MD15-G042 | 552–552 | yes | no | Sorting the SRE group's duties across SRE, platform, and DevOps and recommending splitting or documenting its charter stays strictly within P1–P3 and line 547's case now that the crowding-out outcome is cut. |
| MD15-G043 | 561–561 | yes | no | Diagnosing a gamed template-creation count via Goodhart's Law and pairing it with lead time plus interviews on template replacement/drift stays strictly within P1–P3 and line 556's case. |

**Approved claim IDs (42/42):** `MD15-G001`, `MD15-G002`, `MD15-G003`, `MD15-G004`, `MD15-G005`, `MD15-G006`, `MD15-G007`, `MD15-G008`, `MD15-G009`, `MD15-G010`, `MD15-G011`, `MD15-G012`, `MD15-G013`, `MD15-G014`, `MD15-G015`, `MD15-G016`, `MD15-G017`, `MD15-G018`, `MD15-G019`, `MD15-G020`, `MD15-G021`, `MD15-G022`, `MD15-G024`, `MD15-G025`, `MD15-G026`, `MD15-G027`, `MD15-G028`, `MD15-G029`, `MD15-G030`, `MD15-G031`, `MD15-G032`, `MD15-G033`, `MD15-G034`, `MD15-G035`, `MD15-G036`, `MD15-G037`, `MD15-G038`, `MD15-G039`, `MD15-G040`, `MD15-G041`, `MD15-G042`, `MD15-G043`.

---

## 8. Class checks

| Check | Result | Whole-page evidence |
| --- | --- | --- |
| (a) Advice sentence promising an outcome no premise states | **PASS** | Inspected all 42 advice claims across lines 1–584. Every previously unsourced effect clause is removed or bound to a stated premise: lines 43 (G001), 72 (G002), 102 (G003), 123 (G005), 167 (G009), 255 (G014), 262 (G015), 309 (G019), 339 (G024), 357 (G027), 521 (G039), and 552 (G042). No remaining advice sentence promises an ungrounded effect. |
| (b) Review, approval, or catalog-registration outcome | **PASS** | Scanned every `review`, `approv*`, `regist*`, `catalog`, and `commit` occurrence across lines 1–584. Lines 246 (G013) and 347 (G025) drop repository code-review outcomes and bind catalog registration to the Backstage Template example's publish and register steps; line 477 (G035) claims only what the generated YAML file contains; approval waits on lines 367, 390, 547, and 552 are explicit scenario facts. |
| (c) Template fixes reaching existing services via an unsourced mechanism | **PASS** | Scanned every template/upgrade/drift/fix occurrence across lines 1–584. Lines 110 (G004) and 434 (G033) drop the central-workflow-reference mechanism and ground later fixes in the maturity model's third operations level (documented, consistent upgrade processes with tooling and support); lines 418 and 570 pose open design prompts without asserting a mechanism. |
| (d) "Cost" or "funding" where the maturity model says most work comes after release | **PASS** | Scanned every `cost`, `fund*`, `budget*`, `expense`, `price`, `after launch`, `after release`, `after its initial release`, and `upkeep` occurrence across lines 1–584. Lines 173, 283, 300 (middle cell), 487, 499, and 569 all state "work" for the maturity model's post-release point; `cost` / `funding` appears only where the maturity model itself discusses higher maturity levels needing more funding and people's time (lines 21, 31, 171, 283, 299, 534) or in the lesson's own budgeting advice (lines 279, 300). |
| (e) Scenario, quiz, or case answer needing a fact its setup does not give | **PASS** | Checked both `Pause and predict.` prompts (lines 65–74, 116–125), the early-stage scenario (lines 185–187—now explicitly stating managed database/storage, shared pipeline with no team deployment scripts, self-executable wiki procedures with no manual wait or single expert, and undocumented expectations), Quiz Q1–Q7 (lines 305–359—Q1 and Q7 stems repaired), Exercise Tasks 1–6 (lines 363–523—Task 2 explicitly marks the schema/queries/data split as an exercise choice), and Transfer Cards 1–4 (lines 529–563). Every answer relies only on facts stated in its setup and taught sources. |
| Decision flow coherence | **PASS** | Lines 268–281: Both branches after `Q2` ask the identical provider question (`Q5` on `no`, `Q3` on `yes`: `"Does a provider or an internal team already run the capability?"`). On `Q2 -> no`, `Q5 -> yes` routes to `T` (stay thin over that provider's service) and `Q5 -> no` routes to `E` (escape hatch: team provisions and operates it itself). On `Q2 -> yes`, `Q3 -> yes` routes to `I` (build the interface) and `Q3 -> no` routes to `Q4` (`B` build + budget upkeep, or `W` wait). Line 283 accurately describes every node and branch as drawn. |

---

## 9. Material findings

None.

---

## 10. Nits

1. **Line 256 (table punctuation):** The third cell of the `Product and feature delivery` row (`...a flat or worsening number is the cue to examine the path's delivery steps`) omits a trailing period, whereas lines 254–255 end with periods.
2. **Line 185 (team-count phrasing):** Introduces `twelve engineers, one product, and two services` and then writes `Every team deploys through the same shared pipeline, and no team keeps its own deployment scripts` without earlier stating how many teams those engineers form; clear in context.
3. **Line 521 (group label wording):** Uses the shortened label `Product delivery:` whereas the measurement table (line 256) uses `Product and feature delivery`.
4. **Seed span for `MD15-G016` (lines 266–280):** Ends on the last Mermaid node line (line 280), excluding the closing code fence on line 281.
5. **Lines 125–303 (in-body active-learning pacing):** A ~178-line reading stretch sits between the second `Pause and predict.` prompt and `## Quiz`; an optional short prompt in the second half could lift D3 from 4 to 5.
6. **Lines 361–523 (optional stretch challenge):** Adding an optional stretch prompt after Task 6 could lift L2 from 4 to 5.
