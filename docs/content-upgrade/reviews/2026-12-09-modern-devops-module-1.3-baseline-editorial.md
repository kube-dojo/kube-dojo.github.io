# Modern DevOps 1.3 baseline editorial (#2278)

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google, native AGY, high effort, read-only) |
| Task and run nonce | `turn-kd-38-md13prep-ed1`, `ff277307cbd34bdd9e36cebd8216ec9e` |
| Pinned head | `edc2b6d8f2d6f3ae53efc911d0510f9dbe6670e3` |
| Page | 717 lines, SHA-256 `189518539c532b8202b35f7a0684def42edf447f34860e1fbfea1b0be0ca26ce` |
| Started UTC | `2026-12-09T02:54:38.298001+00:00` |
| Finished UTC | `2026-12-09T02:59:08.051033+00:00` |
| Duration | 260.286 seconds |
| Prompt SHA-256 | `7993de68b3c9f993bc62bc57302ee42b27b74a6eeffc0072fc3ac372fafcc4d9` |
| Dispatch result SHA-256 | `c7fe93f92ed4dc72f6e421368d27d6f232f96baabaecb640d92f7912fe28569e` |
| Reply body SHA-256 before redaction | `c7fe93f92ed4dc72f6e421368d27d6f232f96baabaecb640d92f7912fe28569e` |
| Verdict | NEEDS_CHANGES. Module 25/40 (D1 4, D2–D8 3). Lab 11/25 (L1 3, L2–L5 2). Citation Gate failed. |

The reply below is the dispatch result, verbatim, with filesystem locations replaced by `[redacted]`. It is the baseline diagnosis, not the review of record.

---

### 1. Verdict

**`NEEDS_CHANGES`** (baseline diagnosis of these bytes; not a review of record and not a source verdict).

- **Citation Gate:** `FAIL`
- **Module scores:** **25/40** (fails both floors: requires every D ≥ 4 and sum ≥ 33/40) — **D1:** 4, **D2:** 3, **D3:** 3, **D4:** 3, **D5:** 3, **D6:** 3, **D7:** 3, **D8:** 3
- **Lab scores (Hands-On Exercise):** **11/25** (fails both floors: requires every L ≥ 4 and sum ≥ 21/25) — **L1:** 3, **L2:** 2, **L3:** 2, **L4:** 2, **L5:** 2
- **Prediction and transfer clauses:** Clauses 1, 2, 3, and 5 **FAIL**; Clause 4 **FAILS** on section boundary (count = 4 and raw line position pass, but cards sit inside Task 7 with no heading).

> **Legacy verifier disagreement (`docs/quality-rubric.md:5`):** `.venv/bin/python scripts/check_citations.py` returned `PASS` (`sources: 17`) and `.venv/bin/python scripts/quality/verify_module.py` reported `anti_fabrication_no_unsourced_anecdote: true` and `outcomes_aligned: true` (with `passed: false` only because `sources_all_reachable: false` with 17 offline `fetch_failed`, which is unknown rather than proof of broken URLs). Both automated checks missed the unsourced canary war story (line 222), uncited claims, outcome-to-lab gaps, and technical errors below.

---

### 2. Provenance

- **HEAD:** `edc2b6d8f2d6f3ae53efc911d0510f9dbe6670e3`
- **Branch:** `agy/turn-kd-38-md13prep-ed1` (clean working tree)
- **Page path:** [module-1.3-cicd-pipelines.md]([redacted])
- **Line count:** `717` (`wc -l`)
- **Page SHA-256:** `189518539c532b8202b35f7a0684def42edf447f34860e1fbfea1b0be0ca26ce` (matches expected bytes)
- **Timestamp (UTC):** `Wed Dec  9 02:55:00 AM UTC 2026`
- **Governing docs opened:**
  - [docs/quality-rubric.md]([redacted])
  - [docs/review-contract.md]([redacted])
  - [docs/labs/README.md]([redacted])
  - [agents_extensions/claude/rules/durable-vendor-content.md]([redacted]) (`.claude/rules/durable-vendor-content.md` absent in this checkout)
  - [docs/pins/kubernetes.yaml]([redacted])
  - [docs/content-upgrade/page-completion-plan.md]([redacted])
  - [docs/rubric-profiles/prerequisites.yaml]([redacted])
  - [agents_extensions/shared/skills/module-quality-reviewer/SKILL.md]([redacted])
  - [agents_extensions/claude/rules/module-quality.md]([redacted])
  - Neighbor prerequisites inspected for track continuity: [module-1.1-infrastructure-as-code.md]([redacted]) and [module-1.2-gitops.md]([redacted])

---

### 3. Citation Gate

**`FAIL`** (a `## Sources` section exists at lines 693–711, but multiple war-story and concrete factual claims fail the minimum requirements of `docs/quality-rubric.md:7-17`):

- **Line 222:** Unsourced war story presented as historical fact (`"A team once failed a canary because its load balancer routed the selected percentage to internal administrators running unusually heavy reporting queries, which made latency look worse than it was."`) — no citation, no `Source:` line, and no `Hypothetical scenario:` label.
- **Line 281:** Uncited empirical comparative claim in `## Did You Know?` (`"Teams that integrate automated vulnerability scanning early in the pipeline often spend far less time remediating critical security issues than teams that scan only before release."`) — no inline citation and no corresponding source in `## Sources`.
- **Lines 167–172:** Concrete product capability and licensing claims for **Grype** (Anchore), **Snyk** (`Freemium`, `"Deep IDE integration, provides automated fix pull requests to developers before they even commit code"`), and **KubeLinter** — none of these three tools is cited in `## Sources` (lines 693–711).
- **Lines 140, 176, 187:** Concrete product capability claims for **Infracost** (line 140), **Kyverno** and **OPA Gatekeeper** (line 176), and **`act`** (line 187) with no corresponding entries in `## Sources`.
- **Lines 490, 506, 513–522, 549:** Specific action/CVE/output claims (`aquasecurity/trivy-action@v0.36.0`, `alpine 3.13.2`, `Total: 3 (CRITICAL: 3)`, `apk-tools`, `CVE-2021-36159`, `2.12.5-r0` → `2.12.7-r0`, and `Total: 0 (CRITICAL: 0)` for floating `node:22-alpine`) have neither observed execution receipts nor source citations for the action/CVE data.

*(Note: External URL reachability and claim-to-source fidelity for lines 29, 31, 280, 282–283, and 695–711 are out of scope for this offline editorial diagnosis.)*

---

### 4. Module Score Table

| Dimension | Score | Line Evidence | Rationale |
|---|---:|---|---|
| **D1 Learning Outcomes** | **4/5** | Lines 17–25 | Five clear, measurable outcomes using Bloom's L4–L5 verbs (`Differentiate`, `Architect`, `Evaluate`, `Compare`, `Diagnose ... and optimize`) aligned to the section outline. Withheld from 5 because the module does not deliver on every outcome (LO2, LO3, and LO5 have major teaching/practice gaps). |
| **D2 Scaffolding & Structure** | **3/5** | Lines 13, 56, 99–119, 130, 132–143, 203, 216, 218, 235, 292, 611, 649–683 | Sections follow a logical simple-to-complex order, but scaffolding fails Rubric 4: prerequisites `Module 1.1` and `Module 1.2` (line 13) are never referenced when re-explaining IaC pipelines and GitOps pull delivery; four section bridges are broken by disclaimer copy (lines 56, 130, 203, 235); terms (`expand-and-contract`, `SAST`, `OIDC`) appear before explanation; the Worked Example (lines 99–119) is abstract prose with no concrete artifact; and Cards A–D (lines 649–683) sit inside Task 7 without a heading. |
| **D3 Active Learning** | **3/5** | Lines 47–56, 121–130, 194–203, 226–235, 296–338, 340–691 | Includes 4 in-body `Pause and predict` prompts, an 8-question scenario quiz, and a 7-task exercise, but all four in-body prompts put the response instruction *after* the `<details>` reveal (lines 56, 130, 203, 235), Cards A–D merely duplicate those four prompts without posing a question, and the Hands-On Exercise is prescriptive copy-paste rather than decision-making or diagnosis. |
| **D4 Real-World Connection** | **3/5** | Lines 29, 31, 33, 148–161, 169–171, 222, 281, 458–469, 590–618 | Strong opening anchors (Cloudflare, SolarWinds) and solid conceptual tradeoffs, but undermined by the unsourced canary anecdote (line 222), uncited vulnerability-remediation claim (line 281), stale `Kubernetes 1.35+` reference (line 33 vs `1.37` exam pin), undated volatile vendor claims, and real technical errors (signing before push, Snyk PRs pre-commit, broken npm-cache comment, unpushed `:test` image across runners). |
| **D5 Assessment Alignment** | **3/5** | Lines 21–25, 296–338, 340–691 | Quiz questions are mostly scenario-based with explanatory `<details>` answers (though Q4 is mostly Tekton recall), but the exercise is strictly "follow these steps" (Rubric 3 anchor) with code-only solutions, and assessment misses key parts of LO2 (tests, signing, SBOM, registry storage, immutable digest), LO3 (GitLab CI, Jenkins), and LO5 (failure diagnosis, timeouts). |
| **D6 Cognitive Load** | **3/5** | Lines 35, 68–91, 99–119, 136–138, 148–159, 216, 237–260, 285–295, 649–683 | Uses diagrams and tables for chunking, but suffers from bloat/repetition (build-once-promote repeated ~8 times; push-vs-pull repeated twice; Patterns/Anti-Patterns duplicate Common Mistakes; Cards A–D duplicate the 4 in-body prompts), a 10-paragraph code-free Worked Example, an orphaned `kubectl` shorthand disclaimer (line 35), unexplained terms (`expand-and-contract`, `SAST`, `OIDC`), and missing card sectioning. |
| **D7 Engagement** | **3/5** | Lines 29–35, 56, 66, 130, 169, 186–188, 203, 235 | Respectful, readable tone and motivating opening incidents, but pacing and authority suffer from robotic disclaimer transitions (lines 56, 130, 203, 235), editorialized vendor clichés (`"The gold standard"`, `"Incredibly fast"`, `"Plugin hell"`, `"total overkill"`), repetitive padding across prose/tables/cards, and an analogy whose limits are not stated (line 66). |
| **D8 Practitioner Depth (`[MEDIUM]`)** | **3/5** | Lines 1–339, 148–161, 167–193, 276, 458–469, 496, 506, 590–618 | Contains the expected `[MEDIUM]` sections (patterns, anti-patterns, comparison tables, decision framework), but the entire teaching body (lines 1–339) contains zero code/YAML blocks, patterns remain conceptual rather than operational (no concrete digest promotion, SBOM, signing, or failure-trace walkthrough), volatile vendor skin is not isolated into a dated snapshot, and multiple technical inaccuracies erode practitioner credibility. |
| **Sum** | **25/40** | — | **FAIL** (requires every dimension ≥ 4 and sum ≥ 33/40; Citation Gate also fails). |

---

### 5. Lab Score Table (`## Hands-On Exercise`, lines 340–692)

| Dimension | Score | Line Evidence | Rationale |
|---|---:|---|---|
| **L1 Scenario-Based Design** | **3/5** | Lines 342–647 | Motivates a real vulnerability-gate scenario, but all 7 tasks are strictly prescriptive copy-paste recipes dictating every file, flag, and line; the workflow YAML is never executed or even lint-validated, and no broken/incomplete starting repo is given to diagnose. |
| **L2 Progressive Difficulty** | **2/5** | Lines 344–647 | Difficulty is flat and declines at the end: Task 5 is a 1-line `FROM` edit, Task 6 appends a mocked `echo` job, and the final task (Task 7) is adding a single `timeout-minutes: 15` line. No integration step combining multiple concepts and no stretch challenge. |
| **L3 Understanding Over Memorization** | **2/5** | Lines 363–384, 458–469, 549, 590–618, 685–691 | Tasks ask zero prediction, diagnosis, or "what breaks if you change X?" questions tied to the lab artifacts; Success Criteria check mechanical presence only; Tasks 2 and 6 actively teach broken mental models (`cache: 'npm'` caching `node_modules` for a zero-dependency Docker build, and deploying an unpushed mutable `:test` tag across ephemeral runners). |
| **L4 Hint & Feedback Quality** | **2/5** | Lines 386–428, 440–471, 483–499, 509–524, 535–550, 562–619, 629–647 | Matches Rubric 2 verbatim: every task provides only `<details><summary>Solution</summary>` (or `Solution output snippet`). Zero tiered hints (concept → component → command) and zero troubleshooting feedback for likely local errors (missing `npm`/Docker, `/var/run/docker.sock` permissions, Trivy DB/network failures). |
| **L5 Transfer Potential** | **2/5** | Lines 621–691 | Tightly coupled to one GitHub Actions + Node + Trivy recipe. No generalization to GitLab CI, Tekton, or GitOps pull promotion; no reflection question; no open-ended transfer challenge. |
| **Sum** | **11/25** | — | **FAIL** (requires every dimension ≥ 4 and sum ≥ 21/25). |

---

### 6. Prediction and Transfer Review

| Field | Evidence |
|---|---|
| Reviewed page revision and digest | `HEAD` `edc2b6d8f2d6f3ae53efc911d0510f9dbe6670e3`; SHA-256 `189518539c532b8202b35f7a0684def42edf447f34860e1fbfea1b0be0ca26ce` (717 lines) |
| Card heading and opening outcome or task line | **Missing.** Cards A–D begin at line 649 directly under `### Task 7: Configure a Pipeline Timeout` (line 621) with no dedicated heading, no outcome/task opening sentence, and no shared instruction telling learners what to predict or decide. |
| Card count and placement | **4 cards** (lines 649–683), positioned after Task 7 (line 647) and before `### Success Criteria` (line 685), but lacking a card section heading so they belong structurally to Task 7. Also **4 in-body `Pause and predict` prompts** (lines 47–56, 121–130, 194–203, 226–235). |

#### Per-Card Evidence

| Card | Prompt and reveal lines | Distinct inference, diagnosis, or action | Feedback and rendered disclosure | Disposition and destination of any preserved content |
|---|---|---|---|---|
| **Card A** | Prompt/statement: 649; Reveal: 651–656 | **No (duplicate).** Repeats in-body prompt 1 (lines 47–54: Continuous Deployment requires tests + observability + rollback as one system). Contains no question/decision prompt; title telegraphs the answer. | Closed-by-default `<details>` with generic `<summary>Check your prediction</summary>`; answer expects `Failure layer` + `Next action` never requested. Rendered browser check not run in this read-only audit. | **Retire** duplicate; preserve any needed framing in in-body prompt 1 (lines 47–54) or replace with a genuinely new transfer case. |
| **Card B** | Prompt/statement: 658; Reveal: 660–665 | **No (duplicate).** Repeats in-body prompt 2 (lines 121–128: tested digest vs rebuilt tag) and overlaps Quiz Q2/Q7. Contains no question/decision prompt; title telegraphs the answer. | Closed-by-default `<details>` with generic `<summary>Check your prediction</summary>`; answer expects unasked `Failure layer` + `Next action`. Rendered check not run. | **Retire** duplicate; distinct digest-mismatch teaching already lives at lines 97, 103, 121–128, and Quiz Q2/Q7. |
| **Card C** | Prompt/statement: 667; Reveal: 669–674 | **No (duplicate).** Repeats in-body prompt 3 (lines 194–201: Kubernetes startup, no platform team, ship this week → GitHub Actions vs Tekton). Contains no question/decision prompt; title telegraphs the answer. | Closed-by-default `<details>` with generic `<summary>Check your prediction</summary>`; answer expects unasked `Failure layer` + `Next action`. Rendered check not run. | **Retire** duplicate; distinct decision already lives in in-body prompt 3 (lines 194–201). |
| **Card D** | Prompt/statement: 676; Reveal: 678–683 | **No (duplicate).** Repeats in-body prompt 4 (lines 226–233: blue-green startup checks vs canary real-traffic slice). Contains no question/decision prompt; title telegraphs the answer. | Closed-by-default `<details>` with generic `<summary>Check your prediction</summary>`; answer expects unasked `Failure layer` + `Next action`. Rendered check not run. | **Retire** duplicate; distinct decision already lives in in-body prompt 4 (lines 226–233). |

#### Five-Clause Table

| Clause | Result | Page lines and evidence |
|---|---|---|
| **1. Heading and outcome or task** | **FAIL** | Lines 621, 649–683: no dedicated descriptive heading separating Cards A–D from `### Task 7: Configure a Pipeline Timeout`; no opening sentence naming the stated learning outcome or exercise task; no shared instruction stating what to predict/decide. |
| **2. Distinct reasoning and preserved content** | **FAIL** | Lines 649–683 duplicate in-body prompts at lines 47–54 (Card A), 121–128 (Card B), 194–201 (Card C), and 226–233 (Card D) with equivalent conditions and answers; Card B also overlaps Quiz Q2 (303–306) and Q7 (330–333). |
| **3. Card and in-body prompt order, feedback and rendered disclosure** | **FAIL** | In-body prompts place the response instruction **after** the `<details>` reveal at lines 56, 130, 203, and 235 (`Write ... before you continue.`). Cards A–D omit a prompt question while their reveals answer two unasked fields (`Failure layer:` / `Next action:`), and card titles telegraph the expected negation. All disclosures use closed-by-default `<details>`, though rendered disclosure was not browser-verified in this read-only run. |
| **4. Count and placement** | **FAIL (sectioning)** | Count is 4 (within 0–4) and raw position is between Task 7 (line 647) and `### Success Criteria` (line 685), but because there is no card section heading, the cards are structurally embedded inside Task 7 rather than in their own card section. |
| **5. Transition and scope copy** | **FAIL** | Four explicit disclaimer transitions that merely say what the next section covers/does not cover: line 56 (`"The next paragraphs contrast a manual Friday deploy with an automated one. They do not pick among those three systems."`), line 130 (`"The next section is infrastructure changes in the same pipeline. It does not describe this image mismatch."`), line 203 (`"The next section is about how a rollout proves itself. It does not choose this team's CI engine."`), and line 235 (`"The next section is a pattern catalog. It does not choose canary or blue-green for this team."`). |

---

### 7. Material Findings

#### M1 — Citation Gate failures: unsourced war story and uncited factual/product/CVE claims
- **Lines:** 140, 167–172, 176, 187, 222, 281, 490, 506, 513–522, 549
- **What is wrong:** Line 222 presents an unsourced canary incident as fact (`"A team once failed a canary because its load balancer routed the selected percentage to internal administrators..."`) without a citation or `Hypothetical scenario:` label. Line 281 states an uncited empirical claim about earlier scanning reducing remediation time. Concrete tool/licensing/capability claims for Infracost (140), Grype/Snyk/KubeLinter (167–172), Kyverno/OPA Gatekeeper (176), and `act` (187) have no entries in `## Sources`. Lines 513–522 and 549 assert exact Trivy CVE output and `Total: 0 (CRITICAL: 0)` without observed run evidence or upstream source citations.
- **Learner-visible effect:** Learners cannot distinguish documented production incidents and verified tool capabilities from fabricated anecdotes or stale estimates, eroding trust in security and reliability advice.
- **Smallest repair:** Either cite primary sources (and add them to `## Sources`) or relabel line 222 as an explicit `Hypothetical scenario:`; remove or cite the uncited claim at line 281; cite every named tool retained in the dated snapshot/prose; and replace unverified hardcoded Trivy output claims with observed output captured during a real lab proof run.

#### M2 — Prediction and transfer clauses 1–5 violated across all in-body prompts and Cards A–D
- **Lines:** 47–56, 121–130, 194–203, 226–235, 649–683
- **What is wrong:** Every in-body prompt puts `Write ... before you continue.` *after* the `<details>` reveal and appends a mechanical disclaimer transition about what the next section does not cover (lines 56, 130, 203, 235). Cards A–D duplicate those exact four prompts, sit inside Task 7 with no heading or outcome line, lack a question/decision prompt, and telegraph the answer in each bold title.
- **Learner-visible effect:** Readers see the answer before being told to respond, hit jarring non-sequitur transitions between sections, and repeat four identical scenarios at the end of Task 7 with no clear task framing.
- **Smallest repair:** Move or delete the response instructions so they appear *before* each in-body `<details>` reveal, delete the four disclaimer sentences on lines 56/130/203/235, and retire duplicate Cards A–D (or replace them with up to 4 genuinely distinct transfer cases under a dedicated `### Prediction and Transfer` heading after the tasks and before `### Success Criteria`, naming the target outcome/task and posing an explicit question without answer-spoiling titles).

#### M3 — Technically backwards supply-chain sequence: signing an OCI image before pushing it
- **Lines:** 148–161 (specifically 156–157 and 161)
- **What is wrong:** Both the Mermaid diagram (`H(Sign Image & Generate SBOM) --> I(Push to Registry)`) and prose (`"generates an SBOM, signs the artifact, and only then pushes or promotes it"`) place Cosign image signing *before* pushing to a registry. In OCI signing workflows (including Sigstore Cosign), signing attaches a signature artifact to the pushed manifest digest (`registry/repo@sha256:...`) *after* the image is pushed (or promotes from a staging/quarantine registry to a production registry after scan and sign).
- **Learner-visible effect:** Learners who follow the diagram try to run `cosign sign` on a local unpushed Docker tag and hit failures or learn an invalid registry-promotion model.
- **Smallest repair:** Reorder the Mermaid diagram and prose to show build → scan → push (e.g., to a staging/untrusted namespace or by digest) → generate/attach SBOM & sign digest → promote/verify at admission, explaining why signatures bind to the pushed OCI digest.

#### M4 — Durable vendor content and Kubernetes exam pin violations
- **Lines:** 33, 167–172, 182–193
- **What is wrong:** (a) Line 33 cites stale `"Kubernetes 1.35+"` when [docs/pins/kubernetes.yaml]([redacted]) pins the exam target to **`1.37`** (and versioned container images/rollout controllers are baseline Kubernetes concepts, not 1.35-specific). (b) Vendor/tool tables (lines 167–172, 182–188) have no `as of YYYY-MM` date and no verify-before-relying note (`durable-vendor-content.md §2–3`). (c) Line 169 makes a banned leadership claim (`"The gold standard for easy CI integration"`, `"Incredibly fast"`), and lines 186–188 use editorialized clichés (`"Plugin hell"`, `"total overkill"`). (d) Line 171 makes a technically contradictory claim about Snyk (`"provides automated fix pull requests to developers before they even commit code"` — pull requests cannot exist before code is committed).
- **Learner-visible effect:** Content ages quickly, reads as vendor advocacy rather than neutral architectural tradeoffs, and states an impossible workflow for Snyk PRs and an outdated Kubernetes version.
- **Smallest repair:** Remove `"1.35+"` on line 33 (use version-neutral `"Kubernetes"` or align to `1.37` where a version pin is actually relevant); isolate tool specifics into a dated Rosetta/snapshot table (`as of YYYY-MM` + verify-before-relying note); strip leadership/cliché wording; and correct or remove the Snyk claim.

#### M5 — Technical errors and self-contradictions in the Hands-On Exercise workflow and Dockerfile
- **Lines:** 363–384, 414–427, 458–469, 490–498, 505–507, 531–549, 590–618, 687
- **What is wrong:**
  1. **False npm-caching claim & no-op step (lines 363–372, 458–469):** Line 458 falsely states `actions/setup-node` with `cache: 'npm'` `"natively handles caching node_modules based on package-lock.json"` (it caches `~/.npm`, not `node_modules`). Worse, `package.json` has zero dependencies, and `npm install` on the host runner is never consumed by `docker build` (which runs `RUN npm install` inside the container build context).
  2. **Broken cross-job artifact model & mutable tags (lines 590–618, 687):** `build-and-test` builds a local mutable tag `kubedojo-app:test` and never pushes it, yet `deploy-to-production` runs on a fresh ephemeral `ubuntu-latest` runner and simulates `kubectl set image ... myapp=kubedojo-app:test`. Likewise, Task 5 switches to floating `node:22-alpine`. Both directly contradict the module's own rule against mutable tags and rebuilding/unpushed artifacts.
  3. **Deprecated Trivy flag & fragile zero-CVE promise (lines 496, 506, 549):** `--vuln-type` / `vuln-type` is deprecated in modern Trivy in favor of `--pkg-types` / `pkg-types`; `aquasec/trivy` is unpinned; and promising `Total: 0 (CRITICAL: 0)` for floating `node:22-alpine` breaks whenever a new Alpine/Node CVE lands.
- **Learner-visible effect:** Learners internalize three bugs they will hit in real CI pipelines (misunderstanding runner cache vs Docker build cache, assuming local images survive across ephemeral CI jobs, and relying on floating tags) and may see Trivy fail or warn on deprecated flags.
- **Smallest repair:** Fix the caching mechanism so it actually caches what the build uses (e.g., Docker layer/registry cache or a real dependency/test step using `npm ci` with accurate `~/.npm` explanation); tag and reference the image by immutable commit SHA/digest and show or explain the registry push/pull boundary between jobs (or a GitOps manifest update); pin the Trivy image/action and update `--vuln-type` to verified current flags; and test against pinned/observed outputs rather than promising `Total: 0` on a floating tag.

#### M6 — Stated learning outcomes LO2, LO3, and LO5 are not fully delivered across teaching, practice, and assessment
- **Lines:** 21–25, 99–119, 144–193, 276, 296–338, 340–691
- **What is wrong:**
  - **LO2** promises `builds, tests, scans, signs, stores, and deploys one immutable artifact`, yet the body never shows concrete YAML/CLI mechanics for digest capture, SBOM generation, or image signing, and the lab runs **no tests** (despite naming the job `build-and-test`), **no signing**, **no SBOM**, **no registry storage**, and uses a **mutable `:test` tag**.
  - **LO3** promises evaluating trade-offs among GitHub Actions, GitLab CI, Jenkins, and Tekton, yet GitLab CI and Jenkins are never practised or assessed (only Tekton vs GitHub Actions appear in prompt 3/Card C and Quiz Q4).
  - **LO5** promises diagnosing pipeline failures and optimizing with caching, timeouts, immutable tags, and earlier security gates, yet failure diagnosis has only one prose paragraph (line 276) with zero worked traces, immutable tags are contradicted in the lab, and timeouts/shift-left security gates are not assessed in the quiz or observed in the lab.
- **Learner-visible effect:** Learners finish the module unable to perform core skills promised in the Learning Outcomes (writing a test/sign/digest-promotion stage, evaluating GitLab CI/Jenkins trade-offs, or diagnosing a real pipeline failure).
- **Smallest repair:** Align the outcomes and activities cleanly — add a real test step and immutable SHA/digest handling (plus concrete SBOM/signing mechanics or a clearly scoped exercise step) for LO2, add a multi-tool trade-off scenario covering GitLab CI/Jenkins for LO3, and add a concrete failure-diagnosis worked example and lab/quiz check covering failure triage, caching, immutable tags, and timeouts for LO5.

#### M7 — UNDER-EXPLANATION: code-free "Worked Example", code-free teaching body, and terms used before definition
- **Lines:** 99–119, 1–339, 218, 292, 611
- **What is wrong:** (a) `### Worked Example: Following One Commit Through the Line` (lines 99–119) is 10 paragraphs of abstract prose with zero concrete pipeline YAML, commit SHA, image digest, scan output, or rollout command (`docs/review-contract.md:128`: missing worked example for a key skill). (b) The entire teaching body (lines 1–339) contains no code/YAML blocks at all. (c) Three technical terms are used without ever being explained: `expand-and-contract database migrations` (line 218, repeated in Quiz Q8 line 337), `SAST` (line 292), and `OIDC` (line 611).
- **Learner-visible effect:** Learners in a prerequisites track meet jargon (`SAST`, `OIDC`, `expand-and-contract`) they cannot decode from the lesson and jump from pure prose straight into writing GitHub Actions YAML without seeing a worked example of pipeline syntax or digest promotion.
- **Smallest repair:** Ground the Worked Example in one compact, concrete pipeline snippet/trace (showing commit SHA → image digest → scan/sign → promotion), define `expand-and-contract`, `SAST`, and `OIDC` concisely where first introduced (or remove unexplained mentions), and ensure prose connects directly to concrete examples.

#### M8 — Hands-On Exercise fails Lab Rubric (11/25) and `docs/labs/README.md` proof/verification/cleanup requirements
- **Lines:** 340–692 (especially 342, 386–428, 505–507, 532–533, 621–647, 685–691)
- **What is wrong:**
  1. **No runnable proof structure or verification/cleanup (`docs/labs/README.md`, `docs/review-contract.md:97`):** `lab_proof.py inventory` detects only 1 `bash` block (Task 1's solution at line 390) out of 10 blocks because Tasks 4 and 5 bury runnable commands inline in numbered bullets (lines 505, 506, 532). Task 1's bash block runs `git add package-lock.json` without adding/committing `app.js`, `package.json`, or `Dockerfile`. There is no prerequisites list (`git`, `docker`, `node`/`npm`, Docker socket access), no cleanup section (to delete `my-pipeline-lab/` and local images), and no proof file in `scripts/labs/proofs/`.
  2. **Pedagogical lab failures (L1–L5):** Prescriptive recipe steps (L1=3), flat-to-declining difficulty ending in a 1-line timeout edit (L2=2), no learner prediction/diagnosis tied to lab artifacts (L3=2), solution-only `<details>` with zero tiered hints or troubleshooting guidance (L4=2), and no generalization/transfer challenge (L5=2).
- **Learner-visible effect:** Learners cannot verify their YAML or recover from local environment errors without jumping straight to full solutions, leave stray directories/images behind, get no progressive challenge, and the page cannot be mechanically proved by the shared lab harness.
- **Smallest repair:** Redesign the exercise with explicit local prerequisites, fenced runnable `bash` blocks (for harness compatibility via `lab_proof.py`), a real local verification step (e.g., validating workflow YAML and running a real unit test + container build + scan + remediation + cleanup), tiered hints (concept → approach → troubleshooting) separate from solutions, a genuinely harder capstone/diagnostic step (not a 1-line timeout), and an explicit transfer reflection or challenge.

#### M9 — BLOAT, cross-section repetition, orphaned `kubectl` boilerplate, and unreferenced prerequisites
- **Lines:** 13, 35, 97, 103–107, 115–119, 132–143, 161, 216, 237–260, 285–295
- **What is wrong:**
  1. **Orphaned boilerplate (line 35):** Promises `"every runnable command in this module uses the full kubectl binary name"`, yet the page has **zero** runnable `kubectl` commands (only a mocked `echo` string at line 616).
  2. **Repetition/bloat (`docs/review-contract.md:126`):** "Build once, promote the same immutable artifact" is repeated ~8 times (lines 97, 103–107, 117, 161, 239, 243, 291, 305); lines 115–119 repeat the same evidence-chain takeaway across three closing paragraphs; push vs pull GitOps is re-explained twice (lines 136–138 and 216); and `Patterns & Anti-Patterns` duplicates `Common Mistakes` (e.g., lines 243–244 vs 291–292).
  3. **Unreferenced prerequisites (line 13 vs lines 132–143, 216):** Lists `Module 1.1: Infrastructure as Code` and `Module 1.2: GitOps` as prerequisites, yet re-explains IaC and GitOps pull delivery from scratch without citing what learners already covered there.
- **Learner-visible effect:** Readers wade through repetitive conceptual restatements and an inapplicable `kubectl` notice instead of getting concrete new mechanics that build cleanly on Modules 1.1 and 1.2.
- **Smallest repair:** Delete the inapplicable `kubectl` sentence on line 35; explicitly bridge from Module 1.1 (IaC desired state/plans) and Module 1.2 (GitOps pull reconciliation) instead of re-teaching them; deduplicate Patterns/Anti-Patterns against Common Mistakes; and tighten repeated "build once" paragraphs into one clear explanation backed by a concrete example.

---

### 8. Non-Material Nits

- **N1 (Lines 9, 13, 17):** Banner places colons inside bold (`**Complexity:**`, `**Prerequisites:**`) instead of outside (`**Complexity**:`, `**Prerequisites**:` per `docs/quality-rubric.md:27` and `agents_extensions/claude/rules/module-quality.md:53`), and line 17 uses `## Learning Outcomes` instead of `## What You'll Be Able to Do` (both accepted by `verify_module.py`).
- **N2 (Line 66):** The restaurant kitchen analogy maps pipeline hierarchy cleanly but omits where the analogy breaks down (e.g., software artifacts are copied immutably across environments, whereas dishes are consumed once; `module-quality.md:64`).
- **N3 (Lines 282–283):** `CruiseControl` (2001) and `Flickr: 10+ Deploys a Day` (2009) are present in `## Sources` (lines 698–699) but lack inline links in the `Did You Know?` bullets (unlike line 280's DORA link).
- **N4 (Lines 455–469, 578–618, 634–644):** Workflow YAML uses 0-space sequence indentation under `steps:` (valid YAML, though `module-quality.md:58` prefers 2-space indent), omits an explicit `permissions:` block despite line 190 emphasizing permission review, and Task 7's snippet truncates the file (`# ...rest of steps...`) while leaving `deploy-to-production` without a timeout.
- **N5 (Lines 50, 124, 197, 229, 652, 661, 670, 679):** Every `<summary>` label repeats the generic string `Check your prediction` instead of a descriptive per-case summary.

---

### 9. Learning Outcome Coverage (Taught and Practised)

**Summary:** **No — not every stated learning outcome is adequately taught and practised.** Only LO1 is both taught and assessed with light practice; LO2, LO3, LO4, and LO5 each have concrete teaching, practice, or alignment gaps.

| # | Stated Learning Outcome (lines 21–25) | Taught in Body? | Practised? | Assessed (Quiz)? | Verdict |
|---|---|---|---|---|---|
| **LO1** | Differentiate Continuous Integration, Continuous Delivery, and Continuous Deployment by analyzing release scenarios and identifying where automation stops. | **Yes** (lines 37–60, with two contrasted release scenarios on line 58). | **Partially** (in-body prompt 1 at lines 47–54; mocked `environment: production` YAML gate in Task 6, unexecuted). | **Yes** (Quiz Q1, lines 298–301). | Taught and assessed; practice is light/mocked. |
| **LO2** | Architect a multi-stage container-native pipeline that builds, tests, scans, signs, stores, and deploys one immutable artifact. | **Partially / flawed** (conceptual stages at lines 62–120, 144–177, but zero concrete code for digest capture, SBOM, signing, or registry storage, and Mermaid/prose put signing *before* push at lines 156–161). | **No / contradicted** (exercise builds and locally scans only; has **no tests**, **no signing**, **no SBOM**, **no registry push**, mocks deployment on a second runner with an unpushed mutable `:test` tag, and switches to floating `node:22-alpine`). | **Partially** (Quiz Q2 immutable build-once; Q7 signed-digest admission mismatch; no SBOM or multi-stage pipeline design question). | **Not delivered** — key mechanics untaught and contradicted in practice. |
| **LO3** | Evaluate the trade-offs between GitHub Actions, GitLab CI, Jenkins, and Tekton for Kubernetes-native delivery workflows. | **Partially / flawed** (lines 178–193 compare all four, but with undated volatile claims/clichés and no concrete non-GitHub-Actions examples). | **Partially** (in-body prompt 3 at lines 194–201 compares Tekton vs GitHub Actions only; **GitLab CI and Jenkins are never practised**). | **Narrowly** (Quiz Q4 at lines 313–316 identifies Tekton CRDs/Pods; GitLab CI and Jenkins are never assessed). | **Incomplete** — GitLab CI and Jenkins are never practised or evaluated. |
| **LO4** | Compare Kubernetes deployment strategies and GitOps pull-based delivery against traditional push-based cluster deployment. | **Yes** (lines 136–138, 205–225, 270–271, though push vs pull repeats without linking prerequisite Module 1.2 and `expand-and-contract` on line 218 is unexplained). | **Partially** (in-body prompt 4 at lines 226–233 compares blue-green vs canary; **GitOps pull vs push is not practised** — Task 6 only simulates push-based `kubectl set image`). | **Yes** (Quiz Q3 canary vs rolling, Q5 pull GitOps vs push, Q8 rolling update schema migration). | Taught and assessed; GitOps pull vs push not practised. |
| **LO5** | Diagnose pipeline failures and optimize delivery performance using caching, timeouts, immutable tags, and earlier security gates. | **Partially** (Common Mistakes table lines 285–295 covers the four optimizations briefly, but failure diagnosis gets one 6-sentence paragraph at line 276 with no worked trace, and caching mechanics are thin). | **Defectively** (Task 2's npm caching is a broken no-op with a false comment; Task 4–5 practise one Trivy failure/fix; Task 7 adds an untested `timeout-minutes: 15`; **immutable tags are contradicted**; multi-layer failure diagnosis is not practised). | **Partially** (Quiz Q6 lockfile caching; Q7 admission diagnosis; timeouts and earlier security gates are unassessed). | **Not delivered** — thin diagnosis teaching, defective caching/tag practice, partial assessment. |
