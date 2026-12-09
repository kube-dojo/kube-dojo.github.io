# Modern DevOps 1.6 fix-1 editorial 2 (#2278)

- Reviewer: gemini-4-neon-high (Google), agent agy, effort high, mode read-only
- Task: `turn-kd-40-md16fix1-ed2`, parent `turn-kd-40-md16fix1`
- Pinned head: `2eb25ccf9fd7bace746811b333ee891b1ed08397` on branch `claude/turn-kd-40-md16fix1`
- Started 2026-12-09T13:44:44Z, finished 2026-12-09T13:49:28Z
- Run nonce: `7871d4bb6bd444bfb07a592583ca3f60`
- Prompt SHA-256: `27895998fa888b2f133ebf7c66fdfd635b59d46d070a0f689b60437b3d25fe66`
- Raw result SHA-256: `75b8e3c7095443939a899e129a279a94bd5aaf02b181a40ce4f4dbda73a5d334` (the bytes below the next heading, unchanged)
- Page at that head: 922 lines, SHA-256 `597655b43769200339a25fc7575f4cfc31b51c02f1b34a2d4b6566afe719d0ab`
- Purpose: the confirmation editorial after editorial 1's material finding and review round 1 changed the page.
- Verdict: PASS. Module 34/40 (D1 5, D2 4, D3 4, D4 4, D5 5, D6 4, D7 4, D8 4), lab 22/25 (L1 4, L2 5, L3 5, L4 4, L5 4), clauses 1-5 PASS, guidance 25 of 25 APPROVE, no material finding; four nits.

## Verbatim reply

## Verification Header

- **Checked-out commit:** `2eb25ccf9fd7bace746811b333ee891b1ed08397` (matches PR #4613 target head for `claude/turn-kd-40-md16fix1`; read-only worktree branch `agy/turn-kd-40-md16fix1-ed2` at the same commit)
- **Page:** `src/content/docs/prerequisites/modern-devops/module-1.6-devsecops.md`
- **Page SHA-256:** `597655b43769200339a25fc7575f4cfc31b51c02f1b34a2d4b6566afe719d0ab` (matches expected)
- **Line count:** `922` (matches expected)
- **Complexity marker:** `[MEDIUM]` (L9)
- **Read timestamp (`date -u`):** `Wed Dec  9 01:45:10 PM UTC 2026`
- **Lab proof bind check (`scripts/labs/lab_proof.py check scripts/labs/proofs/md-1.6-devsecops.json`):** exit `0`, bound to `src/content/docs/prerequisites/modern-devops/module-1.6-devsecops.md` (`597655b43769200339a25fc7575f4cfc31b51c02f1b34a2d4b6566afe719d0ab`), 6 required `bash` blocks (`Setup` L455, 5 statements; `Task 1` L528, 2 statements; `Task 2` L585, 2 statements; `Task 3` L661, 2 statements; `Task 4` L732, 2 statements; `Cleanup` L826, 2 statements).

---

## 1. Verdict and Rubric Scores

**Verdict: `PASS`**

The repaired bytes pass the module bar (`34/40`, every D >= 4), the lab bar (`22/25`, every L >= 4), all five Prediction and Transfer clauses, and all 25 `author_guidance` claims (`25/25 APPROVE`, `0 NIT`, `0 MATERIAL`), with Editorial 1's material finding M1 and five of its six nits fixed (N5 intentionally retained for class-8 per-task claim accuracy).

### Module: Module 1.6: Security Practices (DevSecOps)
**File:** `src/content/docs/prerequisites/modern-devops/module-1.6-devsecops.md`
**Lines:** `922`
**Track:** `prerequisites/modern-devops`
**Complexity:** `[MEDIUM]`
**Citation Gate:** Pass (provisional pending fix-round source verification; every body URL appears in `## Sources` L890–918 and the seed, both hypothetical scenarios are labelled at L25 and L440, and lesson advice is explicitly labelled including the release-check paragraph at L308).

#### Module Scores (1–5)

**Pass threshold:** sum >= 33/40 AND every dimension >= 4

| Dimension | Score | Notes |
| --- | --- | --- |
| D1 Learning Outcomes | 5/5 | L15–21 state five measurable Bloom's Level 3–6 action-verb outcomes (`Design`, `Evaluate`, `Implement`, `Compare`, `Debug`), without unverified version pins, and every outcome is taught, practiced, and assessed on the page. |
| D2 Scaffolding | 4/5 | L33–376 progress cleanly from DevSecOps/Shift Left lifecycle framing (placing networking within Runtime at L48 and L55) through distribute, deploy (with Pod Security exemptions at L176), runtime, dated peer tools, risk mapping, and common mistakes, placing worked manifests (L133–152, L232–256, L281–290) before practice. |
| D3 Active Learning | 4/5 | The opening scenario (L25–31), six in-body `Pause and predict` prompts (L60, L74, L154, L178, L220, L294), seven scenario-based quiz items (L378–436), four prediction-first lab tasks (L509–805), and the Compare transfer card (L807–817) keep the learner actively reasoning throughout. |
| D4 Real-World Connection | 4/5 | L35–376 ground every control in accurate Kubernetes defaults, exceptions, and limits—including image-pull credential verification (L72), Pod Security exemptions (L176), RBAC discovery/additive/parallel-authorizer/escalation boundaries (L258), NetworkPolicy node and reply exceptions (L264), and Sealed Secrets offline recovery (L318)—without fabricated incidents or tool advocacy. |
| D5 Assessment Alignment | 5/5 | Every stated outcome maps directly to analysis, evaluation, or design checks across Q1–Q7 (including lifecycle design in Q7, L430–436), fail-closed Tasks 1–4 (L509–805), and the Compare transfer card (L807–817). |
| D6 Cognitive Load | 4/5 | All six protected Mermaid diagrams (L50–56, L190–199, L209–218, L268–277, L320–337, L345–364) follow prose teaching every node, Diagram 1 links networking off Runtime (L55), Diagram 5 drops untaught CLI syntax (L333), and Diagram 6 uses `flowchart LR` (L346) so its eight branches scan cleanly. |
| D7 Engagement | 4/5 | Prose across L23–436 is clear, authoritative, and well-paced, with the RBAC advice broken into seven crisp sentences (L258) and no padded narrative or filler. |
| D8 Practitioner Depth | 4/5 | Meets `[MEDIUM]` practitioner depth with theory before mechanics, concrete tradeoffs and limits (SLSA levels L90–101, RBAC limits L258, NetworkPolicy plugin/existing-connection caveats L262–302), a dated peer tool snapshot with question-based routing (L304–339), an eight-branch risk-to-check map (L341–364), and `## Common Mistakes` (L366–376). |
| **Sum** | **34/40** | **PASS (every D >= 4 and sum >= 33/40).** |

#### Lab Scores (1–5)

**Pass threshold:** sum >= 21/25 AND every dimension >= 4 (scored on `## Hands-On Exercise` through `### Success criteria`, L438–888)

| Dimension | Score | Notes |
| --- | --- | --- |
| L1 Scenario-Based Design | 4/5 | L440–507 frame a concrete private-cluster web-container scenario with isolated kind/kubeconfig setup, pinned `kind v0.33.0` and `kubectl v1.37.3` release links (L446), Docker/node identity guards, and a `Setup complete` marker (L499), asking learners to predict before revealing solutions. |
| L2 Progressive Difficulty | 5/5 | Tasks progress smoothly from bare privileged Pod rejection (L509) to Deployment-vs-Pod comparison with ReplicaSet hash matching (L566), full restricted Deployment controls with `rollout status` (L642), NetworkPolicy + narrow RBAC with JSONPath checks (L713), and a post-admission runtime transfer case (L807). |
| L3 Understanding Over Memorization | 5/5 | Every task requires a prediction before reveal, runs manifest writes and API/JSONPath checks inside fail-closed functions that print success only when every step passes (L528–558, L585–634, L661–705, L732–799), and tests accurate `Egress`-swap (with node/reply exceptions and DNS warning), deleting-`policyTypes`, and `cluster-admin` counterfactuals in Task 4 (L715, L803). |
| L4 Hint & Feedback Quality | 4/5 | Two-tier hints on every task guide learners to the relevant prose rule or verification target without spoiling answers (L513–523, L570–580, L646–656, L717–727), paired with plain fail-closed explanations and diagnostic triage advice (L507, L562, L638, L709, L821). |
| L5 Transfer Potential | 4/5 | Task 4's `What would break` counterfactuals (L803), the Compare/Task-3 transfer card (L807–817), and the verification-limit reminder in `### Success criteria` (L887) generalize the learned checks beyond the lab manifests. |
| **Sum** | **22/25** | **PASS (every L >= 4 and sum >= 21/25).** |

#### Prediction and transfer review

| Field | Evidence |
| --- | --- |
| Reviewed page revision and digest | Commit `2eb25ccf9fd7bace746811b333ee891b1ed08397`, SHA-256 `597655b43769200339a25fc7575f4cfc31b51c02f1b34a2d4b6566afe719d0ab` |
| Card heading and opening outcome or task line | Heading L807 (`### Transfer: match one running-process failure to the snapshot`); opening line L809 (`This transfer case practises the Compare outcome on the restricted Deployment from Task 3: match one failure to the snapshot row whose pinned documentation describes that kind of check.`) — names both Outcome 4 (`Compare`, L20) and Task 3 (L642). |
| Card count and placement (record zero if there are no cards) | 1 card (L807–817), placed after Task 4 (L713–805) and before `### Success criteria` (L881–888), with `### Cleanup` (L819–879) between them. |

| Card | Prompt and reveal lines | Distinct inference, diagnosis, or action | Feedback and rendered disclosure | Disposition and destination of any preserved content |
| --- | --- | --- | --- | --- |
| Transfer: match one running-process failure to the snapshot | Prompt L811; reveal L813–817 | Maps a post-admission shell launch on a running restricted Deployment (with unchanged digest) to runtime vs pre-deploy/admission tool rows; distinct from Q1–Q7 and all six in-body prompts. | Immediately followed by closed `<details><summary>Check your reasoning</summary>` grouping Falco/Kubescape for runtime behavior versus Trivy/KubeLinter/Gatekeeper/Kyverno for pre-deploy/admission checks with reasons. | Keep as written. |

| Clause | Result | Page lines and evidence |
| --- | --- | --- |
| 1. Heading and outcome or task | **Pass** | Dedicated descriptive heading at L807 and opening sentence at L809 explicitly naming the `Compare` outcome (L20) and the restricted Deployment from Task 3 (L642). |
| 2. Distinct reasoning and preserved content | **Pass** | Transfer card (L811–817) and all seven in-body prompts (L25, L60, L74, L154, L178, L220, L294) test distinct conditions from Q1–Q7 with no duplicate decisions. |
| 3. Card and in-body prompt order, feedback and rendered disclosure | **Pass** | Every prompt precedes a closed-by-default `<details>` block with a descriptive `<summary>` and explanatory feedback, keeping answers out of titles, prompts, and summaries (29 balanced `<details>` pairs). |
| 4. Count and placement | **Pass** | 1 card (within 0–4), placed after Task 4 (L805) and before `### Success criteria` (L881). |
| 5. Transition and scope copy | **Pass** | No empty disclaimer transitions; scope statements at L306, L442, L444, L715, and L801 set concrete tool and verification boundaries. |

#### Editorial 1 Disposition & Spot-Check Verification

- **Editorial 1 M1 (Diagram 5, `MD16-G012`):** **Fixed.** L333 drops the untaught `trivy k8s` syntax (`Cluster["Outside these groups: Trivy also lists Kubernetes as a scan target"]`), L327 reflects Gatekeeper's validating/mutating webhook role backed by the newly captured Gatekeeper v3.23.1 `website/docs/intro.md` (cited at L313 and L910), L328 adds the `non-exempt` condition, and `MD16-G012` is reclassified as factual in the seed.
- **Editorial 1 N1 (Risk map layout):** **Fixed.** L346 now uses `flowchart LR`.
- **Editorial 1 N2 (Dense RBAC advice):** **Fixed.** L258 is split into seven clear, accurate sentences that tie `escalate` and `bind` to role/binding create or update permission and separate Role scope, API discovery roles, RBAC additivity, and parallel authorizers.
- **Editorial 1 N3 ("its own heading" node in Diagram 1):** **Fixed.** L48 places networking within the runtime phase after access, compute, and storage, and L55 connects `Runtime -.-> Net["Runtime, networking and security: NetworkPolicy or a service mesh"]`.
- **Editorial 1 N4 (Echo between snapshot intro and advice):** **Fixed.** L306 states the table's peer scope and pinned-documentation framing; L308 is a distinct labelled `**Lesson advice.**` paragraph (`MD16-G026`) telling learners to check the current release because each row describes only the named tag.
- **Editorial 1 N5 (Repeated fail-closed sentences):** **Not removed (intentionally retained per repair record; remains a minor nit).** The stem `"The function returns at the first failed command/check..."` appears at L448, L560, L636, L707, and L801 to keep each per-task verification claim accurate for class 8.
- **Editorial 1 N6 (Missing Kubescape lifecycle-span premise on `MD16-G023`):** **Fixed.** `MD16-G023` adds premise `P9` citing Kubescape's left-to-right development-and-deployment lifecycle span from the captured v4.0.21 README.
- **Spot checks:**
  - *Exercise functions:* Each task (`dso_task1`–`dso_task4`) writes its manifests and stops at the first failed command, printing its success line only when every step succeeds; plain prose explains what each step verifies without forcing a `[MEDIUM]` learner to parse Bash syntax, and the function wrapping does not obscure what the tasks teach.
  - *Risk map (L345–364):* Readable in `flowchart LR`; all eight branches name only concepts taught above L345 and match every risk in the Evaluate outcome (L18), the opening scenario (L25), and the runtime question.
  - *Tool and lifecycle diagrams:* Lifecycle diagram (L50–56) now links `Net` off `Runtime` via a dashed edge and reads clearly; Tool diagram (L320–337) keeps `Cluster` explicitly labelled `"Outside these groups: Trivy also lists Kubernetes as a scan target"`, which reads clearly (minor layout nit noted below).
  - *Kubernetes defaults:* Every answer matches the page's teaching—`imagePullPolicy` defaults including digest-without-tag (`IfNotPresent`) and the v1.35 credential-verification exception (L72, L78, L384); `allowPrivilegeEscalation` unset defaulting to `true` (L123, L392); pod non-isolation and isolated ingress/egress with own-node and reply exceptions (L264, L271–272, L279, L803); `policyTypes` defaulting only when unspecified (L266, L273, L719, L803); and Secrets encoded in base64 and stored unencrypted in etcd by default (L25, L203, L224, L370, L400).
  - *RBAC advice (L258):* Clear, readable, and technically accurate across all seven sentences.
  - *Advice labelling:* All lesson advice is explicitly labelled, including L308 (`MD16-G026`) and the Common Mistakes column header (L368).
  - *Repetition check:* Outside code fences, identical sentence repetition is limited to the ClusterRoleBinding sentence in Q4 quiz feedback (L228, L408) and the separate CNCF incubating attributions for Kyverno and Kubescape (L314, L317); only the per-task fail-closed stem (N1 below) shows mild boilerplate.

---

## 2. Guidance Claims Table (`MD16-G001` – `MD16-G026`, excluding `MD16-G012`)

Every claim ID was read verbatim from `src/content/docs/prerequisites/modern-devops/module-1.6-devsecops.md` and `docs/citation-seeds/prerequisites-modern-devops-module-1.6-devsecops.json`, and every premise was verified against its cited `sources[<ref>].text` in the seed.

| Claim ID | Verdict | Reason |
| --- | --- | --- |
| MD16-G001 | `APPROVE` | All six premises (P1–P6, including baseline privileged disallowance and admission exemptions) appear in the cited captures and directly support digest pinning, `baseline` non-exempt Pod rejection, narrowing Secret list access, and runtime syscall detection (L29). |
| MD16-G002 | `APPROVE` | Premises P1–P3 appear verbatim in the CNCF Shift Left and DevSecOps captures and support placing checks early, keeping checks throughout the lifecycle, and making blocking failures tell developers how to move forward (L58). |
| MD16-G003 | `APPROVE` | Premises P1–P6 appear verbatim in the cited Kubernetes captures and support mapping the three opening risks to distribute, deploy, and runtime access while noting Pod Security Standards sit under runtime compute and apply at Pod creation (L64). |
| MD16-G004 | `APPROVE` | Premise P1 appears verbatim in the Kubernetes images capture and directly supports pinning a digest when the container bits must stay fixed (L80). |
| MD16-G005 | `APPROVE` | Premises P1–P3 appear verbatim in the Kubernetes images and SLSA v1.1 captures and support distinguishing content-hash digests from build provenance and forgeability levels (L86). |
| MD16-G006 | `APPROVE` | Premise P1 appears verbatim in the SLSA v1.1 capture and supports asking which build level a team can meet while naming what even L3 leaves open (L101). |
| MD16-G007 | `APPROVE` | Premises P1–P7 appear verbatim in the cited Kubernetes and Falco captures and support every branch and state node in Diagram 2 (L191–198). |
| MD16-G008 | `APPROVE` | Premises P1–P5 appear verbatim in the PSA, ReplicaSet, and Deployment captures and support sending a bare Pod for visible rejection and checking the ReplicaSet and events before attributing a missing Pod solely to `enforce` (L188). |
| MD16-G009 | `APPROVE` | All eight premises (P1–P8, including API discovery roles, parallel RBAC/ABAC authorizers, and `escalate`/`bind` role-and-binding preconditions) are supported by the Cloud Native Security and RBAC captures and match every sentence of the RBAC advice (L258). |
| MD16-G010 | `APPROVE` | Premises P1–P2 appear verbatim in the `network-policies/` capture and support distinguishing API object read-back from packet enforcement and existing-connection behavior (L302). |
| MD16-G011 | `APPROVE` | All fourteen premises (P1–P14, including etcd encryption, `cluster-admin`, SealedSecrets, CSI Driver, and admission exemptions) are supported by the cited captures and back every branch of the eight-branch risk map (L343–363). |
| MD16-G013 | `APPROVE` | Premises P1–P6 appear verbatim in the cited tool READMEs and support routing security questions to scanner/linter, policy-engine (alongside RBAC), runtime, and Sealed Secrets rows (L339). |
| MD16-G014 | `APPROVE` | Premises P1–P3 appear verbatim in `secrets-good-practices/` and the Sealed Secrets README and support using an external store or SealedSecret instead of committing a base64 Secret manifest (L371). |
| MD16-G015 | `APPROVE` | Premises P1–P2 appear verbatim in the PSA and ReplicaSet captures and directly support checking Pod existence and reading the ReplicaSet after a Deployment apply (L372). |
| MD16-G016 | `APPROVE` | Premises P1–P2 appear verbatim in `network-policies/` and support warning that an unimplemented NetworkPolicy has no effect and existing-connection handling is implementation defined (L374). |
| MD16-G017 | `APPROVE` | Premises P1–P2 appear verbatim in `rbac/` and directly support replacing `cluster-admin` with a Role naming required verbs and resources (L375). |
| MD16-G018 | `APPROVE` | All eleven premises (P1–P11, including Restricted-includes-Baseline, Trivy's Kubernetes target and CVE scanner, and PSA exemptions) are supported by the cited captures and ground every phase of Q7's design answer (L434). |
| MD16-G019 | `APPROVE` | All five premises (P1–P5, including `DOCKER_HOST`/`DOCKER_CONTEXT` overrides and Bash `unset`) are supported by the Docker and Bash captures and back the Setup retry and terminal-preservation advice (L507). |
| MD16-G020 | `APPROVE` | Premise P1 appears verbatim in the PSA capture and supports not running `describe` on a rejected Pod that was never stored (L562). |
| MD16-G021 | `APPROVE` | Premises P1–P3 appear verbatim in the Deployment and PSA captures and support reading namespace events and the ReplicaSet before blaming `enforce` alone for a missing Pod (L638). |
| MD16-G022 | `APPROVE` | Premises P1–P5 appear verbatim in the `kubectl rollout status`, ReplicaSet, Pod lifecycle, images, and Deployment captures and support triaging a rollout timeout across Pod presence, ReplicaSet/events, and `Pending` state (L709). |
| MD16-G023 | `APPROVE` | All eight premises (P1–P5, P7–P9, including Gatekeeper's webhook role in `intro.md` and Kubescape's lifecycle span in P9) are supported by the cited captures and directly ground the Transfer card answer (L815). |
| MD16-G024 | `APPROVE` | All five premises (P1, P3–P6, including `docker ps --no-trunc` and `.ID` in `container/ls/`) are supported by the Docker, kind, and Bash captures and back running cleanup in the setup terminal and recovering the original context on guard failure (L821). |
| MD16-G025 | `APPROVE` | Premise P1 appears verbatim in `network-policies/` and supports reading back the policy object rather than treating an open existing connection as proof the policy is missing (L418). |
| MD16-G026 | `APPROVE` | Premises P1–P2 are supported by the cited source-repair record (`git-object://994c12806ecb5d3ea543c9c15463715bd998f991`) and directly back checking each project's current release because each table row describes only its named tag (L308). |

---

## 3. Material Findings

None.

---

## 4. Non-Material Nits

- **N1 (Editorial 1 N5, retained; L448, L560, L636, L707, L801):** The fail-closed stem `"The function returns at the first failed command/check..."` appears five times across the exercise intro and Tasks 1–4. Intentionally retained to keep each per-task verification claim self-contained for class 8; minor stylistic repetition only.
- **N2 (Terminology consistency; L339 & L815 vs L306, L308 & L809):** Lines 306, 308, and 809 refer to each row's pinned `"documentation"` (matching Gatekeeper's added `intro.md` citation), whereas L339 and L815 still say `"Open the pinned README..."`. Accurate because every row links a pinned README, just a minor wording mismatch.
- **N3 (Standalone Mermaid node; L333):** `Cluster["Outside these groups: Trivy also lists Kubernetes as a scan target"]` in Diagram 5 is intentionally unlinked so Trivy's Kubernetes target is not misassigned to a single phase; clear in text, though unlinked nodes can shift position across Mermaid renderers.
- **N4 (Minor formatting and diagram label; L14 & L191–198):** The horizontal rule (`---`) between the metadata blockquote (L9–13) and `## What You'll Be Able to Do` (L15) is omitted at L14, and Diagram 2 (L191–198, `MD16-G007`) relies on L188's `**Lesson advice.**` lead-in rather than carrying a separate label of its own.

---

## 5. Strengths Worth Keeping

- **Exact, well-qualified Kubernetes defaults and boundaries:** Image pull defaults (including digest-without-tag and v1.35 credential verification, L72), Pod Security exemptions (L176), RBAC limits (discovery roles, additivity, parallel authorizers, and `escalate`/`bind` preconditions, L258), NetworkPolicy node and reply exceptions (L264, L271–272, L803), and Sealed Secrets offline key recovery (L318) are all accurate without overstatement.
- **Fail-closed, readable hands-on lab with bound proof:** Wrapping each task's manifest writes and checks in one fail-closed Bash function (`dso_task1`–`dso_task4`) plus `Setup complete` (L499) and `dso_node_id` guards (L467–473) eliminates silent false passes while keeping the learner-facing prompts, tiered hints, and explanations readable and cleanly bound to `scripts/labs/proofs/md-1.6-devsecops.json`.
- **Clean diagram-to-prose cohesion across all six diagrams:** Moving networking onto a dashed Runtime branch in Diagram 1 (L55), removing untaught CLI syntax from Diagram 5 (L333), and switching the eight-branch risk map in Diagram 6 to `flowchart LR` (L346) make every visual aid accurate and scannable.
- **Durable peer tool snapshot and aligned transfer practice:** `## Security-tool snapshot — as of 2026-12-09` (L304–339) pairs neutral peer rows, pinned documentation links, and a labelled release-check warning (L308) directly with the Clause-1-aligned Transfer card (L807–817).
