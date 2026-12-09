# Modern DevOps 1.5 fix-3 repair editorial

- Reviewer: gemini-4-neon-high (Google), agent agy, mode read-only; resolved model `gemini-4-neon-high`
- Task: `turn-kd-40-md15fix3-ed1`, run nonce `f2675844544f4bd798f5580ee2ce3668`, parent `turn-kd-40-md15fix3`, the one editorial call of the fix-3 repair
- Pinned head: `748e7fefaa78228e1e8a9e5b29917e59bcf12619` on the repair branch; the task finished at `2026-12-09T14:20:40.650475+00:00` after 255.707 s
- Prompt SHA-256: `ffc93cbabd8526a962d92aa0b6cac3e25826aacbafc4488193da6df9af631570`
- Raw result SHA-256: `f3a1c3999a9abb9e6bde24110436432d3666acdc65b6560f0b4c2c75d52a2792` (the bytes below the next heading, unchanged)
- Page at that head: 584 lines, SHA-256 `69aefb58ba1d5551cbaef46be937674af45ab97e75b3f7c1054af2ffb828a413`, Git blob `f38a9635d8f7c8e805a399a3a93b7ce8a6f5a71c`
- Verdict: APPROVE. Citation Gate PASS. Module 35/40 (D1 5, D2 4, D3 4, D4 4, D5 5, D6 4, D7 4, D8 5). Lab 23/25 (L1 5, L2 4, L3 5, L4 4, L5 5). Clauses 1–5 PASS. Advice claims 42 of 42. Class check (i), an advice sentence crediting one measure with a broader conclusion than its source states, found no member, and judged line 256's four-metric row within the white paper's statement; class check (ii), a premise that names a white-paper group or maturity-model level by a name the source does not use, found no member. Lines 331, 339 and 521 read as complete answers, and line 339 still says why the visit count is weak. No material finding.
- Nits: all six are declined so the approved bytes stay unchanged; none changes a claim, a premise or a score floor. Nits 1–4 are wording on lines that stay unchanged; nit 5 (G016's span ends before the closing fence) and nit 6 (premise shorthand "self-service level" and "DORA delivery metrics") the reviewer calls unambiguous and not material.
- Guidance record: [fix-3 guidance editorial](2026-12-09-modern-devops-module-1.5-fix-3-guidance-editorial.json), the 42 approved IDs for this page digest.

## Verbatim reply

## 1. Verdict

**APPROVE**

- **Citation Gate:** **PASS** (zero failing lines across lines 1–584; `## Sources` lists 6 pinned/direct sources).
- **Module scores (D1–D8):** **35/40** (passes `>= 33/40` sum floor and `>= 4` per-dimension floor; minimum `4`).
- **Lab scores (L1–L5):** **23/25** (passes `>= 21/25` sum floor and `>= 4` per-dimension floor; minimum `4`).
- **Prediction and transfer clauses (1–5):** **PASS** on all 5 clauses.
- **Advice claims:** **42/42** approved (`MD15-G001`–`MD15-G022`, `MD15-G024`–`MD15-G043`); every span carries a visible advice label and makes no claim beyond its listed premises and setup facts.
- **Class checks (i), (ii), and changed-line check (lines 331, 339, 521):** **PASS** (zero members in class (i), line 256 is within the white paper's product-and-feature-delivery statement, zero members in class (ii), and lines 331, 339, and 521 read cleanly as complete, grammatical answers with line 339 still explaining why the visit count is weak).
- **Material findings:** **0**.
- **Residual gap / owner:** none for editorial review on this pinned head (source-verification fix round 3 remains a separate gate per `docs/review-contract.md`).

---

## 2. Provenance

- **Reviewer:** Gemini 4 Neon (High), independent read-only editorial review (outside the author family recorded in `docs/citation-seeds/prerequisites-modern-devops-module-1.5-platform-engineering.json`, which records `claude-opus-5-5` / `anthropic`).
- **Working directory:** `[redacted]`
- **Timestamp (`date -u` in `[redacted]`):** `Wed Dec  9 02:16:36 PM UTC 2026`
- **Pinned `HEAD` (`git rev-parse HEAD` in `[redacted]`):** `748e7fefaa78228e1e8a9e5b29917e59bcf12619`
- **Branch and status (`git status --short --branch` in `[redacted]`):** `## agy/turn-kd-40-md15fix3-ed1` (clean)
- **Target page:** `src/content/docs/prerequisites/modern-devops/module-1.5-platform-engineering.md`
  - **Line count (`wc -l`):** `584` (matches expected `584`)
  - **SHA-256 (`sha256sum`):** `69aefb58ba1d5551cbaef46be937674af45ab97e75b3f7c1054af2ffb828a413` (matches expected digest)
- **Tool checks executed in `[redacted]`:**
  - `git diff e8e4a5b60 HEAD -- src/content/docs/prerequisites/modern-devops/module-1.5-platform-engineering.md` -> confirmed exactly three changed lines: line 331 (`the copied scripts` -> `the teams' own scripts`), line 339 (`A DORA metric such as lead time for changes shows whether delivery improved` -> `Lead time for changes, one of the DORA metrics, shows whether delivery got faster`), and line 521 (`Product delivery: ... shows whether delivery is improving` -> `Product and feature delivery: ... shows whether delivery is getting faster`).
  - `git diff e8e4a5b60 HEAD` claim/premise comparison on `docs/citation-seeds/prerequisites-modern-devops-module-1.5-platform-engineering.json` -> confirmed seed binds `page_sha256` `69aefb58ba1d5551cbaef46be937674af45ab97e75b3f7c1054af2ffb828a413`, updates `MD15-G022`, `MD15-G024` (reworded `P1`, new `P7`), `MD15-G039` (new `P8`), and changes `MD15-C093` from `internal` to `mixed` with the white paper and maturity model added as candidates.
  - `.venv/bin/python scripts/check_citations.py src/content/docs/prerequisites/modern-devops/module-1.5-platform-engineering.md` -> `PASS ... sources: 6`.
  - `.venv/bin/python scripts/labs/lab_proof.py inventory src/content/docs/prerequisites/modern-devops/module-1.5-platform-engineering.md` -> `page_sha256: 69aefb58ba1d5551cbaef46be937674af45ab97e75b3f7c1054af2ffb828a413`, 1 block in `## Hands-On Exercise` (`Task 4: A catalog entry`, line `457`, `lang: yaml`, `run: skip`, SHA-256 `497ada250d4d9f00fd699d7c7d8e2befdae440d116c9b33885caf4ef20211387`); zero runnable shell fences.
  - `ls -1 src/content/docs/prerequisites/modern-devops/` -> confirmed sibling modules `module-1.1-infrastructure-as-code.md` through `module-1.6-devsecops.md` exist.
  - `.venv/bin/python` seed/page alignment, advice-premise audit, and captured-source verification against `docs/citation-seeds/prerequisites-modern-devops-module-1.5-platform-engineering.json` -> `SHA match: True`, `Total claims: 140`, `Guidance claims: 42`, `Total advice premises: 109`, `Exact substring mismatches: 0`, all 42 advice spans carry `**Lesson advice.**` or `Lesson advice:`, uncovered non-empty lines (`87`) are exclusively headings, fences, `<details>`/`<summary>` tags, horizontal rules, and blockquote spacers, `4` code fences (`2` `mermaid` at lines `45–61` and `268–281`; `2` `yaml` at lines `217–236` and `456–475`), and non-ASCII limited to en-dash `0x2013` on line `11` (zero emojis).
  - `.venv/bin/python scripts/score_module.py 5 4 4 4 5 4 4 5 --json` -> `sum: 35`, `min_score: 4`, `floor_pass: true`, `sum_pass: true`, `passes: true`.
- **Governing and context documents opened and cited:**
  - `docs/quality-rubric.md` (Citation Gate lines 7–17, complexity marker lines 21–34, D1–D8 lines 56–168, Prediction and transfer clauses 1–5 lines 88–96, L1–L5 lines 171–222, passing floors lines 237, 253, 356–366)
  - `docs/review-contract.md` (evidence and verdicts lines 36–68, teaching coverage and blocking BLOAT/UNDER-EXPLANATION lines 84–135, prediction/transfer checklist lines 181–186)
  - `docs/labs/README.md` (lines 1–145; design exercise with zero runnable shell fences scored as a design exercise)
  - `agents_extensions/claude/rules/durable-vendor-content.md` (lines 1–73) and `agents_extensions/claude/rules/module-quality.md` (lines 1–64) — note: `.claude/rules/durable-vendor-content.md` and `.claude/rules/module-quality.md` do not exist at `.claude/rules/` in this worktree (`read_file` returned file-not-found), so their canonical sources under `agents_extensions/claude/rules/` were read and applied.
  - Context records read: `docs/content-upgrade/reviews/2026-12-09-modern-devops-module-1.5-fix-round-2-record.md` and `docs/content-upgrade/reviews/2026-12-09-modern-devops-module-1.5-fix-2-editorial.md`.

---

## 3. Citation Gate

**PASS**

Every factual paragraph, table row, figure node, scenario, and list item across lines 1–584 satisfies `docs/quality-rubric.md` (lines 7–17), `agents_extensions/claude/rules/durable-vendor-content.md`, and `agents_extensions/claude/rules/module-quality.md`:

- **Factual prose and inline citations:** Every factual paragraph is attributed to one of the six named/linked captured sources (`CNCF Platforms White Paper`, `CNCF Platform Engineering Maturity Model`, `CNCF Platforms Working Group glossary`, `Cloud Native Glossary: DevOps`, `Cloud Native Glossary: Site Reliability Engineering`, or `Backstage: Descriptor Format of Catalog Entities`), or explicitly labelled `**Lesson advice.**` or `**Hypothetical scenario:**`. Line 31 is a structural bridge from prerequisite Modules 1.1–1.4 (line 13) to the module's cost-vs.-load framing.
- **Protected Mermaid diagrams (both preserved):**
  - Lines 45–63: Platform-boundary diagram (`flowchart LR`) is preserved; line 63 attributes every node layer to the white paper and the Platforms Working Group glossary.
  - Lines 266–283: Buy/build/wait decision flow (`flowchart TD`) is preserved; line 266 labels it `**Lesson advice.**` ("this lesson's summary of the sections above, not a published model"), and line 283 attributes every decision branch (`Q1`–`Q5`) to the glossaries, white paper, and maturity model.
- **Tables and worked example:**
  - Maturity model 5×4 matrix (lines 78–88): cites the pinned `Platform Engineering Maturity Model` commit `cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d` inline on line 78.
  - Discipline comparison table (lines 161–165): synthesizes the three glossary entries cited immediately above (lines 153–159) and the white paper (line 29).
  - Capability snapshot table (lines 189–209): date-stamped (`retrieved 2026-12`), pinned to commit `cadc7760e7e55a8c9a26c58c53d9d567fd6dcb9d` (line 191), presents projects as peers without leadership claims, and carries a verify-before-relying `**Lesson advice.**` note (line 193), complying with `durable-vendor-content.md` §§2–3.
  - Backstage worked example (lines 211–246): cites pinned commit `24318cb168066c7db4a7b4ba28a699a4d5ad651e` (line 215), frames Backstage as illustrative ("one of the portal projects in the snapshot above. The field names below are Backstage's own"), marks the YAML fictional (lines 218–219), and documents cited fields only (lines 240–244), complying with `durable-vendor-content.md` §4.
  - Measurement table (lines 252–256): attributes columns 1–2 to the white paper and labels column 3 `Lesson advice: a decision the measure can change`.
  - Common Mistakes table (lines 293–301): cites a named source in every `What goes wrong` cell and prefixes every `Better move` cell with `**Lesson advice.**`.
- **Scenarios, lists, quiz, exercise, and sources:** Every narrative scenario is labelled `**Hypothetical scenario:**` (lines 27, 185, 363) or `"These four fictional cases"` (line 527). All three `Did You Know?` bullets (lines 287–289) cite the white paper, maturity model, or Platforms Working Group glossary. `**Pause and predict.**` prompts (lines 65, 116), Quiz Q1–Q7 (lines 305–359), and Exercise Tasks 1–6 (lines 372–523) cleanly separate prompts and navigation hints from sourced explanations and `**Lesson advice.**`. `## Sources` (lines 573–580) lists all 6 sources cleanly.

No lines fail the Citation Gate.

---

## 4. Module scores

| Dimension | Score | Lines | Assessment |
| --- | --- | --- | --- |
| D1 Learning Outcomes | 5/5 | Lines 17–23, 565–571 | Five measurable Bloom's Level 4–6 action-verb outcomes (`Design`, `Compare`, `Evaluate`, `Formulate`, `Measure`) map cleanly across core sections, Quiz Q1–Q7, Exercise Tasks 1–6, transfer cases, and Success Criteria. |
| D2 Scaffolding & Structure | 4/5 | Lines 13, 31, 76–88, 106–114, 211–246 | Clear prerequisite bridge from Modules 1.1–1.4 (lines 13, 31), upfront 5×4 maturity-model matrix and reading rule (lines 76–88) before any level reference, logical progression, and the Backstage worked example before Task 4 without BLOAT or UNDER-EXPLANATION; no audience-stratified depth tracks keeps it at 4. |
| D3 Active Learning | 4/5 | Lines 65–74, 116–125, 303–563 | Two in-body `**Pause and predict.**` prompts, 7 non-recall scenario quiz items, a 6-task design exercise with YAML authoring, and 4 out-of-scenario transfer cases keep learners deciding; held at 4 by the ~177-line reading stretch across lines 126–302. |
| D4 Real-World Connection | 4/5 | Lines 27–29, 98–137, 171–246, 291–301 | Grounded in realistic operational tradeoffs and failure modes (cognitive-load shift, mandate resistance, template drift and day-2 upgrades, post-release upkeep, Goodhart's Law, aggregate-measure limits), a dated 13-domain snapshot, a concrete Backstage descriptor, and decision-tied Common Mistakes; reliance on hypothetical scenarios rather than documented field incidents keeps it at 4. |
| D5 Assessment Alignment | 5/5 | Lines 19–23, 303–359, 361–571 | Every stated outcome is assessed across the quiz, 6-task design exercise, 4 transfer cases, and 5 Success Criteria; Quiz 4 (line 331), Quiz 5 (line 339), and Task 6 (line 521) now align tightly with their setups and bounded lead-time speed claims, and every answer explains why. |
| D6 Cognitive Load Management | 4/5 | Lines 45–63, 76–88, 139–149, 211–246, 266–283 | Upfront 5×4 maturity-model map, two focused Mermaid diagrams with integrated labels and adjacent prose explanations, worked YAML example before practice, and crisp section boundaries manage load well; no partial-completion scaffold before full Task 4 YAML authoring keeps it at 4. |
| D7 Engagement & Motivation | 4/5 | Lines 27–31, 90–301 | Clear, authoritative, well-paced explanation with concrete operational stakes and disciplined visuals; free of filler, emojis, or gamification. |
| D8 Practitioner Depth (`[MEDIUM]`) | 5/5 | Lines 104–188, 211–301 | Meets the `[MEDIUM]` 5/5 bar with actionable patterns (three-question abstraction check, escape-hatch contract, day-2 upgrade processes with tooling and support, descriptor-in-repo + template publish/register), concrete anti-patterns with consequences, three-discipline comparison, bounded measurement diagnostics, and a complete 5-question buy/build/stay-thin/escape-hatch/wait decision flow. |

- **Sum:** **35/40** (passes `>= 33/40` sum floor and `>= 4` per-dimension floor; minimum dimension score `4`).

---

## 5. Lab scores

*(Hands-On Exercise at lines 361–571; zero runnable shell fences, scored as a design exercise per `docs/labs/README.md`.)*

| Dimension | Score | Lines | Assessment |
| --- | --- | --- | --- |
| L1 Scenario-Based Design | 5/5 | Lines 363–523 | FinTech-Fast establishes an authentic broken/incomplete starting state (8 product teams, 3 engineers, 1 quarter, 4 concrete waits—all 4 exercised across Tasks 1–6) with open design prompts and multiple valid solutions. |
| L2 Progressive Difficulty | 4/5 | Lines 372–523 | Smooth progression from wait sorting (Task 1) and database boundary design (Task 2) through golden-path and day-2 upgrade planning (Task 3), Backstage descriptor authoring (Task 4), thin-layer vs. custom-portal evaluation (Task 5), and integrated measurement/feedback design (Task 6); no optional stretch challenge keeps it at 4. |
| L3 Understanding Over Memorization | 5/5 | Lines 372–563 | Every task requires diagnosis, boundary reasoning, and design justification (splitting Wait 4 into SRE latency vs. catalog recording, isolating provider server operations, planning day-2 upgrades, authoring descriptor YAML, defending a thin layer, tying bounded measures to roadmap decisions), reinforced by 4 transfer cases. |
| L4 Hint & Feedback Quality | 4/5 | Lines 376–523 | Every task provides two progressive hints (`Hint 1: where to look` citing exact sections, and `Hint 2: a common mistake` targeting common misconceptions) plus WHY-based self-check disclosures; two hint tiers rather than three keeps it at 4. |
| L5 Transfer Potential | 5/5 | Lines 525–563 | Closes with an open-ended 4-case transfer section in organizations other than FinTech-Fast covering maturity-level vanity goals, opaque `"ready"` APIs, overloaded SRE charters with approval queues, and gamed template-creation counts. |

- **Sum:** **23/25** (passes `>= 21/25` sum floor and `>= 4` per-dimension floor; minimum dimension score `4`).

---

## 6. Prediction and transfer clauses

| Clause | Result | Page lines and evidence |
| --- | --- | --- |
| 1. Heading and outcome or task | **PASS** | Lines 525–527: Dedicated descriptive heading (`### Transfer: four platform decisions`), opening sentence names the four practised areas (`the investment decision, the shape of a self-service response, the discipline split, and measurement`), followed by a clear shared instruction before Card 1. |
| 2. Distinct reasoning and preserved content | **PASS** | Lines 529–563: Each card supplies sufficient conditions for a distinct diagnosis and next action—Card 1 (lines 529–536: maturity level 4 as vanity goal + Fowler improvement list), Card 2 (lines 538–545: opaque `"ready"` message-queue response), Card 3 (lines 547–554: SRE charter bundling on-call, portal/templates, and a release-approval queue), Card 4 (lines 556–563: Goodhart's Law + template count limits + template replacement/drift)—without duplicating another card, the two in-body prompts (lines 65, 116), the body scenarios (lines 27, 185), or Quiz Q1–Q7. |
| 3. Card and in-body prompt order, feedback and rendered disclosure | **PASS** | Both in-body prompts (lines 65–74, 116–125) and all 4 transfer cards (lines 529–563) place complete prompts before closed-by-default `<details>` blocks with explanatory feedback; all titles and `<summary>` lines (`Where the boundary falls` line 68, `What the button returns` line 119, `Weigh the proposal` line 532, `Evaluate the response` line 541, `Review the charter` line 550, `Read the numbers` line 559) keep the answer out of the title, prompt, and summary. |
| 4. Count and placement | **PASS** | Lines 523–565: Exactly 4 cards (within 0–4), placed immediately after Task 6 (ends line 523) and immediately before `### Success Criteria` (line 565). |
| 5. Transition and scope copy | **PASS** | Lines 63, 266, 370, 527: Every scope statement sets a meaningful attribution or task boundary (`not a required architecture`, `not a published model`, `first slice ... not the whole platform`, `in organizations other than FinTech-Fast`); no empty transition-disclaimer copy appears. |

---

## 7. Advice claims

| claim id | lines | label present (yes/no) | overclaim (yes/no) | one sentence |
| --- | --- | --- | --- | --- |
| MD15-G001 | 43–43 | yes | no | Advising teams to name offerings by capability because the glossary describes capabilities as often durable stays strictly within P1. |
| MD15-G002 | 72–72 | yes | no | Advising teams to write the ownership split next to the portal's identity button stays within line 65's setup and P1 without claiming an unsourced outcome. |
| MD15-G003 | 102–102 | yes | no | Advising user interviews and direct observation before any mandate applies P1–P3 as actions without promising an unsourced result. |
| MD15-G004 | 110–110 | yes | no | Advising teams to define editable files and plan upgrade processes with tooling and support stays strictly within P1's drift warning and P2's third operations level. |
| MD15-G005 | 123–123 | yes | no | Labelling the ticket button as a person-fulfilled request form and automating the most common database size first follows directly from line 116's scenario and P1–P2. |
| MD15-G006 | 131–131 | yes | no | Testing an abstraction with three pre-ship questions directly operationalizes P1's database API outputs and P2's configure, observe, and non-operation rules. |
| MD15-G007 | 137–137 | yes | no | Publishing the escape hatch as an ownership contract and treating repeated self-managed capabilities as a roadmap signal combines P1 and P2 accurately. |
| MD15-G008 | 143–143 | yes | no | Mapping germane, intrinsic, and extraneous load onto an illustrative checkout database task applies P1's glossary definitions without adding external facts. |
| MD15-G009 | 167–167 | yes | no | Sorting incoming work into reliability, platform (capability request and service ownership), and DevOps questions stays strictly within P1–P6. |
| MD15-G010 | 179–183 | yes | no | Under line 179's `**Lesson advice.**` lead-in, the three funding signals apply P1–P2 and the page's self-service teaching as decision criteria without overclaiming. |
| MD15-G011 | 187–187 | yes | no | Keeping managed services and the wiki until a repeated request appears follows directly from P1–P2 and the conditions explicitly stated on line 185. |
| MD15-G012 | 193–193 | yes | no | Treating the snapshot's project cells as examples to check before relying on them follows directly from P1 and P2. |
| MD15-G013 | 246–246 | yes | no | Keeping the descriptor in the service repo, putting it in the template, and registering it on publish stays strictly within P1–P2 and the Backstage Template example. |
| MD15-G014 | 252–256 | yes | no | Under line 252's `Lesson advice:` column header, all three measurement-decision cells stay within P1–P6, crediting all four DORA metrics together on line 256 and framing interviews and step inspection as follow-up actions rather than guarantees. |
| MD15-G015 | 262–262 | yes | no | Writing down the roadmap decision first, keeping survey questions consistent, and pairing targeted numbers stays strictly within P1–P3. |
| MD15-G016 | 266–280 | yes | no | Explicitly labelled as the lesson's own summary on line 266, all five decision nodes (`Q1`–`Q5`) and outcomes trace cleanly to P1–P8. |
| MD15-G017 | 293–297 | yes | no | Each `Better move` cell on lines 295–297 opens with `**Lesson advice.**` and stays strictly within P1–P5. |
| MD15-G018 | 298–301 | yes | no | Each `Better move` cell on lines 298–301 opens with `**Lesson advice.**` and translates P1–P5 into bounded actions without overclaiming. |
| MD15-G019 | 309–309 | yes | no | Routing each complaint to its discipline's group, or labelling each with its question if one group takes both, follows directly from lines 305 and 307. |
| MD15-G020 | 317–317 | yes | no | Finding and documenting or automating the author-dependent step before calling a path self-service operationalizes line 313's scenario and P1. |
| MD15-G021 | 325–325 | yes | no | Directing a one-off graph database to the escape hatch and logging repeated requests for the roadmap follows directly from lines 321–323 and P1. |
| MD15-G022 | 331–331 | yes | no | Funding a deployment golden path over a portal to address repeated deployment work—now referring to `"the teams' own scripts"` to match line 329's setup verbatim—follows directly from P1–P3. |
| MD15-G024 | 339–339 | yes | no | With lead time narrowed to whether delivery got faster (matching P3 and P7) and P1 using the white paper's exact `"user satisfaction and productivity"` group name, every measure's scope and the conditional Goodhart warning stay strictly within line 337 and P1–P7. |
| MD15-G025 | 347–347 | yes | no | Putting the descriptor in the golden-path template, registering it when the template publishes a new repository, and keeping it beside the code stays strictly within P1. |
| MD15-G026 | 353–353 | yes | no | Advising teams to learn why users are not choosing the path first is a single-sentence directive making no external factual claim. |
| MD15-G027 | 357–357 | yes | no | Noting that a mandate can raise usage while teams with unmet needs still struggle in the model's example, and advising teams to fix interview findings before deciding on a mandate, stays strictly within lines 351–355 and P1–P2. |
| MD15-G028 | 384–384 | yes | no | Prompting the learner to ask what the on-call engineer did during Wait 4 and which capability records that information stays strictly within line 368's setup. |
| MD15-G029 | 390–390 | yes | no | Sorting FinTech-Fast's four waits and splitting Wait 4 into SRE latency and a service catalog recording owner and dashboard stays strictly within lines 365–368 and P1–P4. |
| MD15-G030 | 406–406 | yes | no | Advising learners not to assign database-server operation to the platform team by default directly applies P1. |
| MD15-G031 | 412–412 | yes | no | Separating interface management, provider server operation, an explicitly exercise-chosen schema/queries/data split, and a graph-database escape hatch stays strictly within P1–P3. |
| MD15-G032 | 428–428 | yes | no | Reminding learners not to stop at the template accurately restates P1's template-drift warning. |
| MD15-G033 | 434–434 | yes | no | The Task 3 golden-path answer combines P1–P4 cleanly, grounding later template fixes in file ownership and a documented upgrade process with tooling and support. |
| MD15-G034 | 450–450 | yes | no | Advising team ownership and no runtime authorization use faithfully applies P1's Backstage descriptor specification. |
| MD15-G035 | 477–477 | yes | no | Guiding field-by-field comparison against lines 456–475 stays within P1 and the YAML fields shown without adding unsourced creation or review claims. |
| MD15-G036 | 493–493 | yes | no | Warning not to treat the portal as the platform and asking which of FinTech-Fast's four waits a portal alone would remove is a diagnostic prompt grounded in P1 and lines 365–368. |
| MD15-G037 | 499–499 | yes | no | Recommending a thin layer over a custom portal—citing post-release work and checking snapshot frameworks' current status—follows directly from P1–P3. |
| MD15-G038 | 515–515 | yes | no | Advising measures from the white paper's groups over unmentioned portal visits and avoiding single-survey reliance stays strictly within P1 and P2. |
| MD15-G039 | 521–521 | yes | no | Tying active use/retention, consistent quarterly surveys (plus interviewing low scorers), database latency (plus step inspection and operator-free completion), lead time for changes narrowed to whether delivery is getting faster under `Product and feature delivery`, interviews/observation, and roadmap ownership to FinTech-Fast stays strictly within P1–P8. |
| MD15-G040 | 534–534 | yes | no | Diagnosing maturity-level-as-goal and funding only unmet platform requests stays strictly within P1–P2 and line 529's case. |
| MD15-G041 | 543–543 | yes | no | Diagnosing an opaque `"ready"` queue response and returning connection details, credential location, and a dashboard link as in the model's database example stays within P1–P2 and line 538's case. |
| MD15-G042 | 552–552 | yes | no | Sorting the SRE group's duties across SRE, platform, and DevOps and recommending splitting or documenting its charter stays strictly within P1–P3 and line 547's setup. |
| MD15-G043 | 561–561 | yes | no | Diagnosing a gamed template-creation count via Goodhart's Law and recommending pairing with lead time plus interviews about replacement/drift stays strictly within P1–P3 and line 556's given facts. |

**Approved claim IDs (42/42):** `MD15-G001`, `MD15-G002`, `MD15-G003`, `MD15-G004`, `MD15-G005`, `MD15-G006`, `MD15-G007`, `MD15-G008`, `MD15-G009`, `MD15-G010`, `MD15-G011`, `MD15-G012`, `MD15-G013`, `MD15-G014`, `MD15-G015`, `MD15-G016`, `MD15-G017`, `MD15-G018`, `MD15-G019`, `MD15-G020`, `MD15-G021`, `MD15-G022`, `MD15-G024`, `MD15-G025`, `MD15-G026`, `MD15-G027`, `MD15-G028`, `MD15-G029`, `MD15-G030`, `MD15-G031`, `MD15-G032`, `MD15-G033`, `MD15-G034`, `MD15-G035`, `MD15-G036`, `MD15-G037`, `MD15-G038`, `MD15-G039`, `MD15-G040`, `MD15-G041`, `MD15-G042`, `MD15-G043`

---

## 8. Class checks (i) and (ii) and the changed-line check

### Class check (i): advice sentence crediting one measure, survey, or metric with a broader conclusion than its source states

- **Result:** **PASS — none.** Zero member lines across lines 1–584.
- **Whole-page inspection evidence:**
  - **Line 254 (`MD15-G014`, User satisfaction and productivity):** Bounds active use and retention to whether teams keep returning to a path (and so whether to keep investing, grounded in the maturity model's `As product` usage-metrics example) while disclaiming why some leave; bounds a low survey score to flagging a problem without locating it.
  - **Line 255 (`MD15-G014`, Organizational efficiency):** Bounds request-to-fulfillment latency to whether requests take long enough to investigate, explicitly disclaiming which step waits and explicitly stating that a short wait alone does not show self-service.
  - **Line 256 (`MD15-G014`, Product and feature delivery):** **Within the white paper's statement.** Column 2 explicitly lists all four DORA metrics together (`deployment frequency, lead time for changes, time to restore services after failure, and change failure rate`), covering both throughput/speed and stability/recovery—precisely the dimensions the maturity model's Insights example (L473) adds beyond build times and lead time alone. In `### Product and feature delivery` (white paper L364–L373), the white paper states that `"measuring impact on a business's own product and feature releases demonstrates that the objectives of the platform are being met"` and immediately offers those four DORA metrics. Crediting the four DORA metrics together with `"Whether delivery on the path is improving"` (while disclaiming which step slows it) is therefore within the white paper's statement.
  - **Line 262 (`MD15-G015`) & Line 515 (`MD15-G038`):** Neither credits a single measure with a broader conclusion; both warn against single-measure targets or relying on one survey alone.
  - **Line 339 (`MD15-G024`):** Now narrowed to `"Lead time for changes, one of the DORA metrics, shows whether delivery got faster, but not which step changed it."` Each of the other measures (active users/retention, satisfaction survey, request-to-fulfillment latency, visit count) is individually bounded to its own narrow question.
  - **Line 521 (`MD15-G039`):** Now narrowed to `"Product and feature delivery: lead time for changes on services created from the path, which shows whether delivery is getting faster but not which step slows it, so a flat number is the cue to examine the path's delivery steps."` Active users/retention, quarterly survey, and database request latency are each similarly bounded.
  - **Line 561 (`MD15-G043`):** Explicitly narrows what the template-creation count shows (`how many services started from the template, not whether teams kept it or delivered faster`) and recommends pairing it with lead time and team interviews.

### Class check (ii): advice premise in the seed naming a white-paper measurement group or a maturity-model level by a name the source does not use

- **Result:** **PASS — none.** Zero advice premises across all 109 premises of the 42 advice claims misname or misclassify a white-paper measurement group or a maturity-model level.
- **Whole-seed inspection evidence:**
  - **White-paper measurement groups** (exact captured headings at white paper L340, L350, L362: `User satisfaction and productivity`, `Organizational efficiency`, `Product and feature delivery`):
    - `MD15-G014.P1`, `MD15-G024.P1`, and `MD15-G039.P6` all use the exact group name `user satisfaction and productivity`.
    - `MD15-G014.P2` and `MD15-G024.P2` both use the exact group name `organizational efficiency`.
    - `MD15-G014.P3`, `MD15-G024.P3`, `MD15-G038.P1`, and `MD15-G039.P1` refer generically to `the four DORA metrics` or `its three measurement groups`.
    - `MD15-G043.P2` (`The white paper lists lead time for changes among the DORA delivery metrics`) uses `"DORA delivery metrics"` as a descriptive phrase for the DORA metrics under `Product and feature delivery`, not as a misnamed measurement group.
  - **Maturity-model level names** (exact captured table/detail names at maturity model L94–L100 and detail headings):
    - Exact level-name matches appear in `MD15-G003.P3` (`extrinsic-push`), `MD15-G004.P1` (`standard-tooling`), `MD15-G004.P2` / `MD15-G033.P4` (`centrally enabled`), `MD15-G009.P4` (`centrally tracked`), `MD15-G011.P2` (`custom-processes`), `MD15-G014.P6` / `MD15-G039.P7` (`as-product`), `MD15-G017.P1` (`dedicated-team`), and `MD15-G027.P1`–`P2` (`extrinsic-push`).
    - Exact ordinal references appear in `MD15-G010.P1` / `MD15-G022.P1` (`first adoption level`), `MD15-G010.P2` (`first investment level`), `MD15-G015.P3` / `MD15-G038.P2` (`highest measurement level`), and `MD15-G017.P2` (`next investment level` relative to `dedicated-team` in `P1`).
    - Borderline shorthand checked and cleared: `MD15-G020.P1` writes `"self-service level"` and `MD15-G006.P1`, `MD15-G017.P5`, `MD15-G033.P2`, and `MD15-G041.P2` write `"self-service example"` / `"self-service example API"` for Interfaces Level 3 (`Self-service solutions`, whose own prose at MM L310 says `"While self-service, the solutions..."`). Because no other level contains `"self-service"` and no category boundary is altered or conflated (unlike the earlier `MD15-G024.P1` error), this is an unambiguous abbreviation rather than a nonexistent or misclassified name; it is noted only as an optional nit below.

### Changed-line check (lines 331, 339, and 521)

- **Line 331 (`MD15-G022`, Quiz 4 answer):** **PASS.** Reads as three complete, grammatical sentences directly answering Quiz 4 (`Fund the golden path for deployment... A portal adds another interface, but by itself it does not replace the teams' own scripts.`), matching line 329's setup (`each keep their own deployment scripts`) without inventing a copying history.
- **Line 339 (`MD15-G024`, Quiz 5 answer):** **PASS.** Reads as seven complete, grammatical sentences answering both halves of Quiz 5. The narrowed sentence (`Lead time for changes, one of the DORA metrics, shows whether delivery got faster, but not which step changed it.`) fits seamlessly with the surrounding sentences, and the closing two sentences still explain why the visit count is weak: `"A visit count says people arrived, not that the path saved them work. If the visit count becomes a target, the maturity model's reference to Goodhart's Law applies: a measure that becomes a target stops being a good measure."`
- **Line 521 (`MD15-G039`, Task 6 feedback):** **PASS.** Reads as five complete, grammatical sentences answering every part of Task 6 (one measure + roadmap decision for each of the three exact white-paper groups—`User satisfaction and productivity`, `Organizational efficiency`, and `Product and feature delivery`—two learning methods, and the roadmap owner), with lead time cleanly narrowed to `"whether delivery is getting faster but not which step slows it"`.

---

## 9. Material findings

None.

---

## 10. Nits

1. **Line 339 (colon linkage):** `A satisfaction survey such as NPS shows how users rate it, which is a different question: a low score does not say what to fix.` is grammatical and clear, though a period or semicolon (or `, and a low score does not say what to fix`) would link the second clause slightly more naturally than a colon.
2. **Line 256 (table punctuation and singular reference):** `Whether delivery on the path is improving. The number does not say which step slows it; a flat or worsening number is the cue to examine the path's delivery steps` omits a trailing period (unlike lines 254–255) and uses singular `The number` alongside four DORA metrics in column 2.
3. **Line 298 (pronoun clarity):** `Interview and observe the teams that avoid the path, then fix what they find.` has a minor antecedent ambiguity on `they` (`the teams` vs. the platform team); `then address what you find` would be crisper.
4. **Line 185 (team-count phrasing):** Introduces `twelve engineers, one product, and two services` and then writes `Every team deploys through the same shared pipeline` without stating how many teams those twelve engineers form; clear in context.
5. **Seed span for `MD15-G016` (lines 266–280):** Ends on the last Mermaid node line (line 280), excluding the closing fence on line 281.
6. **Seed premise shorthand wording:** `MD15-G020.P1` (`self-service level`) and `MD15-G006.P1`/`G017.P5`/`G033.P2`/`G041.P2` (`self-service example` / `self-service example API`) abbreviate Interfaces Level 3's full title `Self-service solutions`, and `MD15-G043.P2` writes `DORA delivery metrics` rather than referencing `Product and feature delivery`; unambiguous in context and not material.
