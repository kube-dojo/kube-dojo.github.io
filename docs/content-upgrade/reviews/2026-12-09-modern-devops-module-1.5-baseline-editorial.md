# Baseline editorial — Modern DevOps 1.5

Host paths in the reply are replaced with `[redacted]`. The raw reply SHA-256 below is the unredacted task result.

- Reviewer: gemini-4-neon-high, agent agy, effort high, mode read-only
- Task: `turn-kd-39-md15prep-ed1`
- Parent task: `turn-kd-39-md15prep`
- Pinned head: `b29041b2117a9cedcb73c6a17353fe6e238d7b21`
- Started: 2026-12-09T04:48:44Z
- Finished: 2026-12-09T04:54:01Z
- Reply `date -u`: Wed Dec 9 04:49:06 AM UTC 2026
- Run nonce: `8e38cd6468864653b74edf6fd0bdf795`
- Prompt SHA-256: `9df68769e040b0da7a63fd165b3172cbddf402f21545bcaa73237700a5427fc2`
- Raw result SHA-256: `304e11baa1cf5e75cd45ff9b26cc09437717e1041bea0aca378b9ebc82d3788d`
- Page at that head: 518 lines, SHA-256 `ba0182d8e1ebb5a5801914016cbd3822032a59ad74e213555d8f7637a91d50dc`
- Verdict on those baseline bytes: `NEEDS_CHANGES`. Module sum 25/40 (D1=4, D2–D8=3). Lab sum 14/25 (L1=4, L2=2, L3=3, L4=2, L5=3). All five prediction clauses failed. These scores are not scores of the repaired page.

## Verbatim reply

## 1. Verdict

**`NEEDS_CHANGES`**

The Citation Gate fails, the module rubric fails both the per-dimension floor and sum threshold (`25/40`, seven dimensions `< 4`), the design-exercise lab rubric fails both the per-dimension floor and sum threshold (`14/25`, four dimensions `< 4`), and all five Prediction and Transfer clauses fail.

---

## 2. Provenance

- **HEAD**: `b29041b2117a9cedcb73c6a17353fe6e238d7b21` (matches pinned head)
- **Branch**: `agy/turn-kd-39-md15prep-ed1` (`git branch -a --points-at HEAD` confirms `grok/turn-kd-39-md15prep` and `remotes/origin/grok/turn-kd-39-md15prep` point to this exact commit)
- **Working tree**: clean (`## agy/turn-kd-39-md15prep-ed1`, no modified or untracked files)
- **Page path**: [module-1.5-platform-engineering.md]([redacted])
- **Line count**: `518` (verified via `wc -l`; matches expected `518`)
- **SHA-256**: `ba0182d8e1ebb5a5801914016cbd3822032a59ad74e213555d8f7637a91d50dc` (verified via `sha256sum`; matches expected)
- **Timestamp (`date -u`)**: `Wed Dec  9 04:49:06 AM UTC 2026`
- **Governing docs opened**:
  - [quality-rubric.md]([redacted]) (Citation Gate, D1–D8, L1–L5, Prediction and transfer clauses 1–5, passing floors)
  - [review-contract.md]([redacted])
  - [README.md]([redacted]) (`docs/labs/README.md`)
  - `.claude/rules/durable-vendor-content.md` — **absent at that path**; opened the copy found at [durable-vendor-content.md]([redacted])
  - [kubernetes.yaml]([redacted]) (`exam_pin.kubernetes_minor: "1.37"`, `latest_stable_track.supported_minors: ["1.37", "1.36", "1.35"]`, verified `2026-11-28`)
  - [page-completion-plan.md]([redacted]) (54-line workflow procedure; contains no per-page table or rows naming this page or Modern DevOps; checked sibling [execution-plan.md]([redacted]) row 6 `prerequisites/modern-devops` — 7 pages, 0 recorded dispositions — and [track-program.md]([redacted]) for Modern DevOps)
  - Cross-checked [module-1.6-devsecops.md]([redacted]) and [index.md]([redacted]) for the `Next Module` link check.

---

## 3. Citation Gate

**`FAIL`**

Although `## Sources` exists ([L499–L512]([redacted])), it consists of 12 bare URLs with zero inline traceability, omits sources for named vendors and plugins, and leaves multiple factual, chronological, version, and quantitative claims unsubstantiated:

1. **Port vendor capability claims ([L172]([redacted]), [L217]([redacted]), [L281]([redacted]), [L425]([redacted]))**: Describes Port as a SaaS developer portal with catalog, scorecards, and self-service actions; Port is not cited anywhere in `## Sources`.
2. **Backstage leadership, chronology, and CNCF donation claims ([L136]([redacted]), [L296]([redacted]))**: Claims Backstage is "the most recognizable open source portal and catalog framework", was "open sourced it in March 2020", and "later donated it to the Cloud Native Computing Foundation" with no inline citation and no CNCF project/announcement citation in `## Sources`.
3. **Uncited quantitative operational thresholds ([L247]([redacted]), [L253]([redacted]), [L255]([redacted]))**: States as empirical thresholds that platform ROI becomes plausible at "roughly 40-50 software engineers", "a quarter of their week" lost to shadow ops, and "the first half hour" of incident chaos with zero source or heuristic framing.
4. **Kubernetes version claims (`1.35+`) contradicting `docs/pins/kubernetes.yaml` ([L56]([redacted]), [L58]([redacted]), [L110]([redacted]))**: Cites `Kubernetes 1.35+` three times against an `exam_pin` of `1.37`, with only the generic `https://kubernetes.io/docs[redacted] link at [L510]([redacted]).
5. **Untraceable "Did You Know?" claims ([L296–L299]([redacted]))**: *Team Topologies* 2019 publication claim ([L297]([redacted])) lacks inline citation and publication/author locator; Gartner's 2023 prediction for 2026 ([L298]([redacted])) lacks inline attribution and Gartner's exact scope wording; DORA claim ([L299]([redacted])) points only to the top-level `https://dora.dev/research/` page ([L511]([redacted])) rather than a specific report/year.
6. **Composite/synthetic YAML annotations and third-party tool claims ([L125]([redacted]), [L138–L168]([redacted]), [L176–L191]([redacted]), [L197–L213]([redacted]), [L320]([redacted]), [L369–L409]([redacted]))**: Backstage manifests mix core fields with uncited PagerDuty/Datadog/Snyk/GitHub plugin annotations and a fabricated `custom-org/prometheus-alert-rule` key; Score YAML is attributed to Humanitec ([L177]([redacted])) and assumes `${resources.db.connection_string}` without citing a provisioner schema; Kratix YAML pairs a marketplace-style group with synthetic fields; Crossplane ([L125]([redacted]), [L320]([redacted])) is never explained or cited.

---

## 4. Module Scores (D1–D8)

| Dimension | Score | Line Evidence | Rationale |
|---|---:|---|---|
| **D1: Learning Outcomes** | 4/5 | [L17–L25]([redacted]) | Outcomes use clear, measurable Bloom's Level 4–6 verbs (`Design`, `Compare`, `Evaluate`, `Formulate`, `Measure`) aligned with the module's sections, though full delivery is weakened by untaught/unaligned assessment details. |
| **D2: Scaffolding & Structure** | 3/5 | [L52]([redacted]), [L58]([redacted]), [L83]([redacted]), [L106]([redacted]), [L125]([redacted]), [L257–L272]([redacted]), [L292]([redacted]), [L301–L312]([redacted]), [L455–L489]([redacted]), [L516–L518]([redacted]) | Logical high-level arc, but disrupted by canned disclaimer transitions, an abrupt `kubectl` meta-note, untaught `Crossplane`, heavy duplication between `Patterns & Anti-Patterns` and `Common Mistakes`, unheaded cards trapped inside Task 6, and an inaccurate `Next Module` pointer. |
| **D3: Active Learning** | 3/5 | [L43–L50]([redacted]), [L74–L81]([redacted]), [L97–L104]([redacted]), [L283–L290]([redacted]), [L455–L489]([redacted]) | Touchpoints exist, but Cards A–D fail all five Prediction and Transfer clauses by duplicating the four in-body prompts without real questions, and the fourth in-body prompt contains an inverted-polarity question. |
| **D4: Real-World Connection** | 3/5 | [L56–L58]([redacted]), [L136–L217]([redacted]), [L247–L255]([redacted]), [L296–L299]([redacted]) | Practical tradeoffs are concrete, but capped at `3` because vendor descriptions (Port, Backstage, Humanitec/Score, Kratix), industry statistics, quantitative thresholds, and `Kubernetes 1.35+` claims fail the Citation Gate and durable-vendor rules. |
| **D5: Assessment Alignment** | 3/5 | [L320]([redacted]), [L360]([redacted]), [L369–L409]([redacted]), [L425]([redacted]), [L455–L489]([redacted]), [L494]([redacted]) | Quiz Q2 assesses untaught `Crossplane`, Exercise Success Criterion #2 (`Compare Platform Engineering, SRE, and DevOps`) has no matching task in Tasks 1–6, and Task 2/3 solutions rely on Citation-Gate-failing annotations and uncited Port claims. |
| **D6: Cognitive Load Management** | 3/5 | [L120–L132]([redacted]), [L136–L217]([redacted]), [L257–L312]([redacted]), [L360]([redacted]), [L443]([redacted]) | Chunking is reasonable, but extraneous load arises from undefined terms (`Crossplane`, `TechDocs`, `NestJS`, `eNPS`), 80 lines of sequential vendor prose without a comparison/Rosetta table, and repeated anti-pattern lists and duplicate cards. |
| **D7: Engagement & Motivation** | 3/5 | [L29]([redacted]), [L52]([redacted]), [L58]([redacted]), [L83]([redacted]), [L106]([redacted]), [L292]([redacted]), [L294–L300]([redacted]) | Clear, pragmatic opening scenario and voice, but robotic post-prompt disclaimers, an abrupt `kubectl` aside, late-page repetition, and unsourced `Did You Know?` bullets cap engagement at `3`. |
| **D8: Practitioner Depth** (`[MEDIUM]`) | 3/5 | [L56]([redacted]), [L110]([redacted]), [L136–L217]([redacted]), [L247–L255]([redacted]), [L283]([redacted]) | Includes patterns, anti-patterns, and decision guidance, but capped at `3` because practitioner artifacts rely on Citation-Gate-failing vendor/threshold claims, synthetic composite YAML, Score/Humanitec conflation, and stale `Kubernetes 1.35+` pins. |

- **Module Sum**: **25/40**
- **Floor check**: **FAIL** (requires sum `>= 33/40` AND every dimension `>= 4`; actual sum `25/40` and D2–D8 are all `3`).

---

## 5. Lab Scores (L1–L5) — Hands-On Design Exercise

Scored strictly against the design exercise at [L350–L498]([redacted]) (no command lab invented).

| Dimension | Score | Line Evidence | Rationale |
|---|---:|---|---|
| **L1: Scenario-Based Design** | 4/5 | [L352–L453]([redacted]) | FinTech-Fast establishes a realistic broken-state organizational scenario with WHAT-not-HOW design prompts across six tasks, stopping short of `5` because scenario constraints (Terraform single-state locks, manual approvals, Python processors) are not consistently carried through the tasks. |
| **L2: Progressive Difficulty** | 2/5 | [L354–L453]([redacted]) | Difficulty is uneven rather than cumulative: Task 1 starts with full Golden Path synthesis, Task 2 jumps to YAML syntax, and Tasks 4–6 drop to restating body concepts with no build-up or stretch challenge. |
| **L3: Understanding Over Memorization** | 3/5 | [L369–L409]([redacted]), [L425]([redacted]), [L428–L453]([redacted]), [L455–L489]([redacted]) | Solutions include rationale, but Tasks 4–6 mostly paraphrase earlier body prose without "what breaks if you change X?" failure tests, Cards A–D duplicate earlier prompts, and Task 2/3 solutions rely on Citation-Gate-failing claims. |
| **L4: Hint & Feedback Quality** | 2/5 | [L358]([redacted]), [L367]([redacted]), [L418]([redacted]), [L432]([redacted]), [L441]([redacted]), [L450]([redacted]), [L455–L489]([redacted]) | Every task provides only a single full `<details><summary>Solution</summary>` block with zero tiered hints and no common-mistake diagnostic feedback. |
| **L5: Transfer Potential** | 3/5 | [L350–L498]([redacted]) | The design skills themselves generalize well, but the exercise includes no explicit generalization guidance, reflection prompt, or open-ended transfer challenge to a second workload or organizational context. |

- **Lab Sum**: **14/25**
- **Floor check**: **FAIL** (requires sum `>= 21/25` AND every dimension `>= 4`; actual sum `14/25` and L2–L5 are below `4`).

---

## 6. Prediction and Transfer Clauses (1–5)

| Clause | Result | Line Evidence | Assessment |
|---|---|---|---|
| **1. Heading and outcome or task** | **FAIL** | [L446–L455]([redacted]) | Cards A–D begin directly under `### Task 6: Design the Feedback Loop` with no dedicated descriptive heading, no opening sentence naming the practiced learning outcome or task, and no shared decision instruction. |
| **2. Distinct reasoning and preserved content** | **FAIL** | Cards A–D [L455–L489]([redacted]) vs. in-body prompts [L43–L50]([redacted]), [L74–L81]([redacted]), [L97–L104]([redacted]), [L283–L290]([redacted]) | Every card (A→prompt 1, B→prompt 2, C→prompt 3, D→prompt 4) duplicates an existing in-body prediction prompt with equivalent conditions and reasoning instead of testing a distinct transfer inference. |
| **3. Card and in-body prompt order, feedback and rendered disclosure** | **FAIL** | [L283]([redacted]), [L455–L489]([redacted]) | Cards A–D contain no actual question/prompt before the reveal, use generic `<summary>Check your prediction</summary>`, telegraph wrong-claim framing in titles, and give bald assertions rather than explaining why the answer follows from each case; in-body prompt 4 ([L283]([redacted])) also mixes an inverted-polarity question (`Can standard requests complete without human intervention?`) into a "mostly yes" rule. |
| **4. Count and placement** | **FAIL** | [L446–L491]([redacted]) | Although there are 4 cards (within `0–4`) positioned between Task 6's solution and `### Success Criteria`, omitting a card-section heading leaves them structurally inside `### Task 6` rather than in a card section after the exercise tasks. |
| **5. Transition and scope copy** | **FAIL** | [L52]([redacted]), [L83]([redacted]), [L106]([redacted]), [L292]([redacted]) | All four post-prompt lines are canned meta-transitions that merely disclaim or announce what the next paragraphs cover (especially [L52]([redacted]) and [L292]([redacted])) instead of setting a real decision or safety boundary. |

---

## 7. Material Findings

### F1 — Unsourced factual claims and untraceable `## Sources` list
- **Defect class**: Unsourced factual claims (Citation Gate failure)
- **Line span**: [L136]([redacted]), [L172]([redacted]), [L296–L299]([redacted]), [L425]([redacted]), [L499–L512]([redacted])
- **What the learner is told that the page does not support**: Port is presented as a SaaS portal with catalog, scorecards, and self-service actions ([L172]([redacted]), [L425]([redacted])) with zero source in `## Sources`; Backstage's March 2020 open-sourcing and CNCF donation ([L136]([redacted]), [L296]([redacted])) lack a CNCF/announcement citation; *Team Topologies* (2019), Gartner's 2023 prediction for 2026 (now a past/current target year without status qualification or exact Gartner scope wording), and DORA findings ([L297–L299]([redacted])) lack inline citations and specific report/publication locators; `## Sources` lists bare links (including CNCF papers never referenced in prose) without mapping claims to sources.
- **Smallest repair**: Add verified primary source URLs for Port, Backstage's CNCF entry, *Team Topologies* (authors/publisher/2019), and a specific dated DORA report; link each factual bullet/claim inline to its source; qualify the Gartner 2023 forecast with its exact scope and forecast date; remove or anchor unreferenced links in `## Sources`.

### F2 — Vendor facts woven through prose outside a single dated snapshot
- **Defect class**: Vendor facts outside one dated snapshot (`agents_extensions/claude/rules/durable-vendor-content.md` §1–§3)
- **Line span**: [L136]([redacted]), [L172–L177]([redacted]), [L195]([redacted]), [L217]([redacted]), [L281]([redacted]), [L296]([redacted]), [L422–L425]([redacted])
- **What the learner is told that the page does not support**: Volatile product specifics for Backstage (React/TypeScript stack, TechDocs, plugin ecosystem), Port (SaaS feature set), Humanitec (platform orchestration fused with the open Score spec), and Kratix (Promises) are presented in undated prose with no `as of YYYY-MM` verification notice and no Rosetta-style capability table separating durable platform layers from vendor implementations.
- **Smallest repair**: Keep the prose focused on durable architectural layers (portal/catalog, workload spec, orchestrator, Kubernetes-native control-plane API), separate the open Score specification from vendor orchestrators, and quarantine all current vendor capabilities/models into one dated Rosetta/snapshot table (`as of YYYY-MM` + verify-against-vendor-docs note, web-verified at edit time).

### F3 — Leadership / market-share wording in curriculum voice
- **Defect class**: Leadership or market-share wording (`agents_extensions/claude/rules/durable-vendor-content.md` §3–§4)
- **Line span**: [L136]([redacted]) (and Backstage-as-default framing at [L369–L425]([redacted]))
- **What the learner is told that the page does not support**: "Backstage is the most recognizable open source portal and catalog framework" asserts unverified market-recognition leadership in curriculum voice, and Tasks 2–3 anchor exclusively on Backstage without marking it as one illustrative example among peers.
- **Smallest repair**: Replace "the most recognizable" at [L136]([redacted]) with neutral capability wording (e.g., "an open source portal and catalog framework") and explicitly label Backstage in Task 2 as one illustrative catalog format.

### F4 — Invented / unsourced operational quantities stated as general rules
- **Defect class**: Invented quantities (Citation Gate / unsupported specificity)
- **Line span**: [L247]([redacted]), [L253]([redacted]), [L255]([redacted])
- **What the learner is told that the page does not support**: States "roughly 40-50 software engineers" as the headcount where platform ROI usually becomes plausible ([L247]([redacted])), "a quarter of their week" for shadow-operations drag ([L253]([redacted])), and "the first half hour" of incident discovery ([L255]([redacted])) without any cited benchmark or study.
- **Smallest repair**: Either replace those specific numbers with qualitative structural signals (multiple independent service teams, recurring cross-team infrastructure toil, repeated ownership lookup delays during incidents) or cite a verified published benchmark that establishes the figure.

### F5 — Combined/synthetic YAML samples that are not verified upstream samples
- **Defect class**: Combined YAML that is not an upstream sample
- **Line span**: [L138–L168]([redacted]), [L176–L191]([redacted]), [L197–L213]([redacted]), [L369–L409]([redacted])
- **What the learner is told that the page does not support**:
  - Backstage examples ([L138–L168]([redacted]), [L369–L409]([redacted])) present unverified composites mixing core Backstage fields with third-party plugin annotations (`pagerduty.com/*`, `datadoghq.com/*`, `snyk.io/*`, `github.com/*`) and a fabricated `custom-org/prometheus-alert-rule` key ([L157]([redacted]), [L387]([redacted])), plus a malformed placeholder `pagerduty.com/integration-key: "auth-team-critical-alerts"` ([L390]([redacted])), without labeling them illustrative or distinguishing core Backstage schema from optional plugins.
  - Score example ([L176–L191]([redacted])) mislabels the open Score spec as `# Example: Humanitec Score Specification` ([L177]([redacted])) and uses `${resources.db.connection_string}` ([L185]([redacted])) without citing an upstream Score sample or noting that output properties are provisioner-defined.
  - Kratix example ([L197–L213]([redacted])) uses a marketplace-like API group (`postgres.marketplace.kratix.io/v1alpha1`) paired with synthetic fields (`backup.retention_days`, `high_availability`, `version: "16.2"`, `encryption: "kms-managed"`) rather than an upstream Kratix sample or clearly placeholder group (e.g., `platform.example.com/v1alpha1`).
- **Smallest repair**: Strip Backstage manifests to verified upstream core fields (`apiVersion`, `kind`, `metadata.name/description/tags/links`, `backstage.io/techdocs-ref`, `spec.type/lifecycle/owner/system/dependsOn`)—or explicitly cite and separate plugin annotations from core schema; replace the Score and Kratix snippets with verified upstream minimal samples (or clearly placeholder API groups/fields marked illustrative with exact upstream links).

### F6 — `Next Module` line misstates the next page's title and paraphrases its scope inaccurately
- **Defect class**: Next Module line paraphrasing another lesson
- **Line span**: [L514–L518]([redacted])
- **What the learner is told that the page does not support**: Links to `Module 1.6: DevSecOps` (actual title in [module-1.6-devsecops.md]([redacted]) is `Module 1.6: Security Practices (DevSecOps)`) and paraphrases its content as building security checks into "platform workflows, and production delivery practices", whereas Module 1.6's stated outcomes cover CI/CD scanning, Kubernetes security risks, Pod Security Standards/NetworkPolicies/RBAC, DevSecOps tool comparison, and manifest hardening.
- **Smallest repair**: Use the exact title `[Proceed to Module 1.6: Security Practices (DevSecOps)](/prerequisites/modern-devops/module-1.6-devsecops/)` and trim the speculative paraphrase of Module 1.6's scope to a plain link (or match its exact catalog description from [index.md]([redacted])).

### F7 — Stale Kubernetes version claims (`1.35+`) contradicting the `1.37` exam pin
- **Defect class**: Kubernetes version claims against `docs/pins/kubernetes.yaml`
- **Line span**: [L56]([redacted]), [L58]([redacted]), [L110]([redacted])
- **What the learner is told that the page does not support**: Tells learners to know "Kubernetes 1.35+ workloads", "Kubernetes 1.35+ concepts", and "If Kubernetes 1.35+ changes default behavior", which lags the repo's verified exam pin (`exam_pin.kubernetes_minor: "1.37"` in [kubernetes.yaml]([redacted])) and attaches a version tag to version-agnostic concepts.
- **Smallest repair**: Remove the unnecessary `1.35+` version qualifier on [L56]([redacted]), [L58]([redacted]), and [L110]([redacted]) so the durable prose refers simply to `Kubernetes` (or align with `1.37` only if a version-specific Kubernetes behavior is actually taught and cited).

### F8 — Prediction-card and in-body prompt defects (Clauses 1–5 + inverted polarity)
- **Defect class**: Prediction-card defects & broken prompt logic
- **Line span**: [L43–L52]([redacted]), [L74–L83]([redacted]), [L97–L106]([redacted]), [L283–L292]([redacted]), [L455–L489]([redacted])
- **What the learner is told that the page does not support**: Cards A–D ([L455–L489]([redacted])) have no heading or outcome line, sit structurally inside Task 6, duplicate the four in-body prompts verbatim in substance, ask no question before their `<details>` reveal, and offer terse assertions without case-based reasoning; four canned disclaimer lines ([L52]([redacted]), [L83]([redacted]), [L106]([redacted]), [L292]([redacted])) violate Clause 5; and [L283]([redacted]) includes `"Can standard requests complete without human intervention?"` inside a "mostly yes = invest in platform" rule, where a `yes` actually indicates self-service already works.
- **Smallest repair**: Delete the four canned disclaimer transitions ([L52]([redacted]), [L83]([redacted]), [L106]([redacted]), [L292]([redacted])); flip [L283]([redacted]) to `"Do standard requests still wait on human intervention?"`; and retire duplicate Cards A–D (or replace them under a dedicated `###` heading + outcome sentence between Task 6 and `### Success Criteria` with 2–4 genuinely distinct transfer cases that pose an explicit question and explain *why* in descriptive `<details>` disclosures).

### F9 — Untaught assessment items, missing exercise coverage, and missing exercise hints/transfer
- **Defect class**: Assessment misalignment & under-explanation (`docs/review-contract.md`; D5, L2–L5)
- **Line span**: [L58]([redacted]), [L125]([redacted]), [L320]([redacted]), [L352–L453]([redacted]), [L494]([redacted])
- **What the learner is told that the page does not support**: Quiz Q2 ([L320]([redacted])) tests `Crossplane`, which is never explained in prose (only listed in the diagram at [L125]([redacted])); Exercise Success Criterion #2 ([L494]([redacted])) checks off comparing Platform Engineering, SRE, and DevOps responsibilities when none of Tasks 1–6 assign that work; Task 1 Solution ([L360]([redacted])) introduces untaught `NestJS`/`TypeScript`/`Amazon EKS`; Tasks 1–6 lack tiered hints, cumulative progression, and a transfer/reflection step; and [L58]([redacted]) drops an unrelated `kubectl` scriptability remark into the platform-contract section.
- **Smallest repair**: Either briefly define Crossplane where introduced or remove it from Quiz Q2; add a scoped role-boundary task (or align Success Criterion #2 with an explicit FinTech-Fast incident/ownership task); add a brief concept/checklist hint before each task's `Solution` plus one short transfer prompt (e.g., applying the Golden Path / escape-hatch decision to FinTech-Fast's Python data processors); remove the off-topic `kubectl` sentence at [L58]([redacted]).

### F10 — Structural repetition between `Patterns & Anti-Patterns` and `Common Mistakes`
- **Defect class**: Bloat / repetition (`docs/review-contract.md`)
- **Line span**: [L257–L272]([redacted]) vs. [L301–L312]([redacted])
- **What the learner is told that the page does not support**: Four of the seven rows in `## Common Mistakes` (mandates, UI over Jira queue, supporting every path, treating IDP as done) restate the exact same anti-patterns just taught in `## Patterns & Anti-Patterns` (while premature platforming repeats `## When Not to Build` and SRE confusion repeats `## Role Clarity`), adding length without new decision criteria.
- **Smallest repair**: Merge the anti-pattern prose from [L267–L271]([redacted]) into the `## Common Mistakes` table (or keep one concise table and remove the duplicated paragraphs) so each anti-pattern is taught once.

---

## 8. Nits (Not Material)

- **[L13]([redacted])**: `Modules 1.1-1.4` uses an ASCII hyphen (while [L11]([redacted]) uses an en-dash `80–110`) and omits links to the prerequisite modules.
- **[L183]([redacted])**: `image: myregistry.com/user-profile:latest` uses the mutable `:latest` tag; prefer an explicit placeholder tag (e.g., `:1.0.0`).
- **[L211]([redacted])**: `version: "16.2"` pins a specific PostgreSQL patch version that creates avoidable churn in an illustrative snippet.
- **[L237]([redacted])**: The automotive analogy duplicates the city-infrastructure analogy ([L70]([redacted])); trimming one keeps the prose tighter.
- **[L384]([redacted]), [L388]([redacted]), [L392]([redacted]), [L396]([redacted])**: Four blank lines inside the Task 2 YAML block contain trailing spaces.
- **[L443]([redacted])**: `eNPS` is used without expanding the acronym ("employee Net Promoter Score") on first mention.
