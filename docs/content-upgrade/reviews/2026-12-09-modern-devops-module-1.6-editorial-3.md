# Modern DevOps 1.6 editorial 3 (#2278)

This call judged the 791-line head `305cf95ae29225ef88a3684a54fa4ed2de8fad0e`. It is not an approval. Verdict `NEEDS_CHANGES`. Module sum 28/40. Lab sum 17/25. The repair after this call replaces those bytes. Local paths in the reply are `[redacted]`.

- Task: `turn-kd-39-md16prep-ed3`
- Reviewer model: `gemini-4-neon-high`
- Agent: `agy`
- Mode: read-only
- Pinned head: `305cf95ae29225ef88a3684a54fa4ed2de8fad0e`
- Started: `2026-12-09T06:26:46.482606+00:00`
- Finished: `2026-12-09T06:33:16.296748+00:00`
- Return code: 0
- Prompt SHA-256: `3655084da33cfe4b0128f13f3ff281f740cc9c9e97d39c3ae567373c8acb53a8`
- Reply SHA-256: `fd24c875ee347e93b322eb8acf8e25f09bb86197123f9424f55fe89e3c80ac6d`

## Reply

### Verification Record

- **Repository checkout:** commit `305cf95ae29225ef88a3684a54fa4ed2de8fad0e` (worktree branch `agy/turn-kd-39-md16prep-ed3`; `grok/turn-kd-39-md16prep` and `origin/grok/turn-kd-39-md16prep` point to the same commit)
- **Target page:** [module-1.6-devsecops.md]([redacted])
- **Page SHA-256:** `8a385b8e6df5809e8027f74f177475a8013ed320cf07637e49bce7471e913b18` (matches expected)
- **Line count:** `791` (matches expected)
- **Complexity marker:** `` `[MEDIUM]` `` ([line 9]([redacted]))
- **UTC time read:** `2026-12-09T06:27:07Z` (`Wed Dec 9 06:27:07 AM UTC 2026`)
- **Citation Gate (editorial check, not a source verdict):** Pass — 21 specific primary URLs in `## Sources` (lines 765–787), no unsourced war stories (hypotheticals labelled at lines 25 and 353).

**Repaired-spots check:**
- **Image pull policy before quiz:** Fixed — taught at lines 73 and 79 before Q1 (lines 305–313).
- **No reading an unstored Pod after enforce rejection:** Fixed — lines 166, 297, 459, 532–534, and 601 direct learners to ReplicaSet/events rather than describing an unstored Pod, **but** line 601 introduces an over-broad converse claim (`"If no Pod exists, enforce rejected it"` — see `MD16-G018` / `ED-M1`).
- **Moved tag not described as restarting a running container:** Fixed — lines 71–81 and 305–311 separate tag moves from container launch (minor qualifier nit in `MD16-G003` / `MD16-G013`).
- **`docker inspect` container ID field not claimed:** Fixed — lines 359, 399, 696, and 724 make no claim that `docker inspect` documents a container ID field.
- **Six diagrams remain, each node follows a page sentence:** **Partially fixed** — all six Mermaid fences remain (lines 35–40, 42–50, 54–67, 174–183, 258–265, 267–278) and nodes track page sentences, **but** five diagrams appear *before* the prose/table that teaches their concepts (`ED-M3`), Diagram 6 puts Kyverno/Gatekeeper solely under `"Before a violating Pod is stored"`, and `MD16-G002`/`MD16-G008` omit premises for multiple diagram nodes.
- **Snapshot table has one axis (project, tag, job at that tag):** Fixed — lines 280–288 use `Project | Tag | Job at that tag`.
- **Lesson advice labelled; Next Module is title and route only:** Fixed — lesson advice is labelled throughout (`**Lesson advice.**` or table column at line 294); lines 789–791 contain only `[Module 0.1: Cluster Setup](/k8s/cka/part0-environment/module-0.1-cluster-setup/)`.

---

## 1. Verdict and Score Tables

**Verdict: `NEEDS_CHANGES`**

### Module: Module 1.6: Security Practices (DevSecOps)
**File:** [module-1.6-devsecops.md]([redacted])
**Lines:** 791
**Track:** `prerequisites/modern-devops`

### Module Scores (1–5)

**Pass threshold:** sum >= 33/40 AND every dimension >= 4

| Dimension | Score | Line Citation & Reason |
| --- | --- | --- |
| D1 Learning Outcomes | 4/5 | Lines 15–21 state five measurable Bloom's Level 3–6 outcomes (`Design`, `Evaluate`, `Implement`, `Compare`, `Debug`) backed by body sections, though `## Supply-chain levels and attestations` (lines 237–250) maps to no stated outcome. |
| D2 Scaffolding & Structure | 3/5 | Sections lack narrative bridges and links back to prerequisite Modules 1.1–1.5 (line 13), while line 33, three stacked intro diagrams (lines 35–67), pre-table diagrams (lines 258–278), and `CAP_SYS_ADMIN` (line 102) introduce concepts before they are taught. |
| D3 Active Learning | 4/5 | An opening hypothetical (lines 25–31), four closed-disclosure `Pause and predict` prompts (lines 75–83, 134–140, 158–164, 227–233), five scenario quiz items (lines 305–349), and a transfer case (lines 682–692) engage the learner throughout, despite Task 2's spoiled prompt (line 465). |
| D4 Real-World Connection | 4/5 | Passing the Citation Gate (lines 765–787), the page ties concrete Kubernetes and supply-chain failure modes to realistic decisions and `## Common Mistakes` (lines 292–301), though rollout tradeoffs such as `warn`/`audit` staging remain thin. |
| D5 Assessment Alignment | 3/5 | Quiz Q1–Q5 (lines 305–349) and Transfer (lines 682–692) test Level 4 reasoning, but Tasks 1–4 omit concrete specs so learners must paste `<details>` solutions (lines 414–674), Task 2 misses post-ReplicaSet rejection evidence (lines 512–529), and SLSA/in-toto (lines 237–250) goes unassessed. |
| D6 Cognitive Load Management | 3/5 | Compact sections and worked Pod/RBAC manifests (lines 113–132, 189–213) help, but three pre-teaching diagrams (lines 35–67), two pre-table tool diagrams (lines 258–278), and an absent NetworkPolicy YAML example (lines 217–235) violate prerequisite-before-combination and text-diagram integration. |
| D7 Engagement & Motivation | 3/5 | Prose is respectful and hype-free, but missing transitions and residual audit-style/boilerplate phrasing (lines 33, 104, 156, 254, 290, 347, 355, 690) keep it clipped and flat rather than conversational and cohesive. |
| D8 Practitioner Depth (`[MEDIUM]`) | 4/5 | Theory precedes mechanics across controls, paired with comparison tables (lines 89–93, 148–152, 241–246, 280–288), decision guidance (lines 54–67, 290), and `## Common Mistakes` (lines 292–301), though line 601's diagnostic shortcut and thin rollout tradeoffs hold it at 4. |
| **Sum** | **28/40** | **FAIL** (sum < 33/40 and D2, D5, D6, D7 < 4). |

### Lab Scores (1–5) — `## Hands-On Exercise` (lines 351–763)

**Pass threshold:** sum >= 21/25 AND every dimension >= 4

| Dimension | Score | Line Citation & Reason |
| --- | --- | --- |
| L1 Scenario-Based Design | 3/5 | Line 353 sets a realistic private-cluster hardening scenario, but Tasks 1–4 omit target object names, namespaces, labels, and RBAC requirements from the prompts (lines 414, 465, 540, 607), making the lab prescriptive copy-paste from collapsed solutions. |
| L2 Progressive Difficulty | 4/5 | Tasks progress smoothly from a privileged Pod rejection (Task 1, lines 412–461) to Deployment-vs-Pod admission (Task 2, lines 463–536), multi-control restricted rollout (Task 3, lines 538–603), combined NetworkPolicy/RBAC (Task 4, lines 605–680), and runtime transfer (lines 682–692). |
| L3 Understanding Over Memorization | 3/5 | Prediction prompts and `What would break` (line 678) aim at reasoning, but Task 2 spoils its own prediction (line 465) and never prints ReplicaSet rejection events after waiting (lines 512–529), Task 4's prompt is unanswerable without peeking (line 607), and line 601 gives a false causal rule. |
| L4 Hint & Feedback Quality | 3/5 | Guard and verification error messages are clear (lines 368–400, 448–456, 704–740), but tasks provide only two terse hints that give away the answer in Hint 1 (lines 469, 544, 611) or describe the hidden script instead of guiding problem-solving (lines 424, 550). |
| L5 Transfer Potential | 4/5 | Hardening workflows transfer cleanly beyond kind, Task 4 explains breakage modes (line 678), and `### Transfer` (lines 682–692) tests applying the layered model to a new post-admission runtime shell-spawn scenario. |
| **Sum** | **17/25** | **FAIL** (sum < 21/25 and L1, L3, L4 < 4). |

### Prediction and Transfer Review

| Field | Evidence |
| --- | --- |
| Reviewed page revision and digest | `305cf95ae29225ef88a3684a54fa4ed2de8fad0e` / `8a385b8e6df5809e8027f74f177475a8013ed320cf07637e49bce7471e913b18` |
| Card heading and opening outcome or task line | `### Transfer: match one running-process failure to the snapshot` (line 682); opening line 684 gives task instruction only and omits the stated outcome name. |
| Card count and placement | 1 card (lines 682–692), placed after Task 4 (lines 605–680) and before Cleanup/Success criteria (lines 694–763); plus 1 opening hypothetical (lines 25–31) and 4 in-body prompts (lines 75–83, 134–140, 158–164, 227–233). |

| Card | Prompt and reveal lines | Distinct inference, diagnosis, or action | Feedback and rendered disclosure | Disposition and destination of any preserved content |
| --- | --- | --- | --- | --- |
| Transfer card | Prompt lines 684–686; `<details>` reveal lines 688–692 | Distinct: maps a post-admission running-process shell spawn (unchanged digest) across Falco, Kubescape, and pre-admission tools. | Closed `<details><summary>Check your reasoning</summary>` with clear rationale; no answer leaked in title/summary. | Prior baseline Cards A–D retired; distinct reasoning preserved in in-body prompts, Quiz Q1–Q5, and this card. |

| Clause | Result | Page lines and evidence |
| --- | --- | --- |
| 1. Heading and outcome or task | **Nit** | Heading is dedicated/descriptive (line 682), but line 684 does not explicitly name the stated outcome (`Compare` / `Design`) it practises. |
| 2. Distinct reasoning and preserved content | **Fail (Task 2 overlap)** | The 4 in-body prompts, Q1–Q5, and Transfer card are distinct, **but** Task 2 (line 465) duplicates the exact scenario of line 158 (`enforce=baseline` + privileged Deployment). |
| 3. Card and in-body prompt order, feedback and rendered disclosure | **Fail (Task 2 spoiler)** | All 5 in-body/opening disclosures and the Transfer card keep prompt before closed `<details>`, **but** Task 2 (line 465) reveals its own prediction answer in sentence 2 (`"a Deployment can be stored while its Pod is rejected"`). |
| 4. Count and placement | **Pass** | 1 card (within 0–4), positioned after Task 4 (line 680) and before Success criteria (line 756). |
| 5. Transition and scope copy | **Pass** | No "next section" filler; retained scope boundaries (lines 172, 254, 607) set meaningful task limits. |

---

## 2. Guidance Claims Table (MD16-G001 through MD16-G020)

Evaluated against [2026-12-09-modern-devops-module-1.6-guidance-claims.md]([redacted]) and the cited source snapshots in [prerequisites-modern-devops-module-1.6-devsecops.json]([redacted]).

| Claim ID | Verdict | Reason |
| --- | --- | --- |
| MD16-G001 | `APPROVE` | All four premises appear on the cited pages and directly support pinning digests, rejecting violating Pods, narrowing Secret list access, and using runtime detection. |
| MD16-G002 | `MATERIAL` | Lines 52 and 58–64 assert facts absent from P1–P6—that enforce leaves a Deployment stored, Baseline forbids privileged containers as well as HostPath, base64 is not encryption, and list access is an API check (RBAC is not even in this claim's refs). |
| MD16-G003 | `NIT` | P1–P3 are on `images/`, but saying unconditionally `"a pull runs when the kubelet launches a container"` omits the `imagePullPolicy` qualifier (`Always` vs `IfNotPresent` just explained on line 79). |
| MD16-G004 | `APPROVE` | P1–P3 are verbatim on the cited admission and ReplicaSet docs and support sending a Pod to force creation failure, checking for no Pod, and reading the ReplicaSet rather than blaming the digest. |
| MD16-G005 | `APPROVE` | P1–P2 are on `rbac/` and directly justify avoiding `cluster-admin` for pipelines in favor of a verb/resource-scoped `Role`. |
| MD16-G006 | `APPROVE` | P1–P2 are verbatim on `network-policies/` and directly justify separating API storage confirmation from packet enforcement and existing-connection closure. |
| MD16-G007 | `APPROVE` | P1–P3 accurately reflect SLSA v1.1 `levels.md` (at tag v1.2) and support evaluating each build level alongside what it does not stop. |
| MD16-G008 | `MATERIAL` | Diagrams at lines 262 and 275–276 state specific facts about Kyverno and OPA Gatekeeper that are completely absent from P1–P5, and place Kyverno cleanup/Gatekeeper solely under `"Before a violating Pod is stored"` despite Kyverno's background scans and Gatekeeper's audit capability. |
| MD16-G009 | `APPROVE` | All seven tool-matching recommendations track P1–P7 accurately on the cited READMEs and RBAC docs, and the README reminder asserts no unsupported fact. |
| MD16-G010 | `APPROVE` | P1–P2 are verbatim on the cited admission and ReplicaSet docs and support checking for no Pod name and inspecting the ReplicaSet after a privileged Deployment apply. |
| MD16-G011 | `APPROVE` | P1–P2 are verbatim on `network-policies/` and directly match the two sentences in the Common Mistakes row. |
| MD16-G012 | `APPROVE` | P1–P2 are on `rbac/` and directly support replacing `cluster-admin` with a scoped `Role`. |
| MD16-G013 | `NIT` | P1–P3 are on `images/`, but P2 omits the `Always` qualifier and `"a pull runs when the kubelet launches a container"` should be qualified by `imagePullPolicy` to stay accurate outside `:latest`. |
| MD16-G014 | `APPROVE` | P1–P2 are verbatim on `rbac/` and directly justify preferring a scoped `Role` over a `cluster-admin` `RoleBinding`. |
| MD16-G015 | `NIT` | P1–P2 are on `network-policies/`, but `"not evidence that every connection has failed"` is garbled wording (an open connection would be misread as the policy failing, not every connection failing). |
| MD16-G016 | `APPROVE` | P1–P3 are supported by Docker contexts, `docker info`, and Bash docs, and justify switching to a local context and keeping the setup terminal's identifiers for cleanup. |
| MD16-G017 | `APPROVE` | P1–P2 are verbatim on `pod-security-admission/` and directly support not describing an unstored Pod after enforce rejection. |
| MD16-G018 | `MATERIAL` | Line 601 asserts the categorical biconditional `"If no Pod exists, enforce rejected it"`, which P1–P4 do not support because other admission, quota, or controller errors can also leave zero Pods. |
| MD16-G019 | `NIT` | P1–P6 match the cited READMEs, but P1 omits `"in real time"` (present in Falco's README) and calling Trivy strictly an `"earlier check"` slightly oversimplifies its live-Kubernetes target from line 282. |
| MD16-G020 | `NIT` | P1–P3 are on the cited Docker/kind docs without claiming a documented container-ID field, though P1–P3 omit the Bash-session and Docker-context premises that ground `"in the setup terminal"` and `"recover the original context"`. |

---

## 3. Material Findings

### ED-M1 — False causal diagnostic claim in Task 3 (`MD16-G018`)
- **Lines:** [601]([redacted])
- **Quote:** `"If the rollout times out, check whether a Pod was stored. If no Pod exists, enforce rejected it: read the ReplicaSet before you change the digest."`
- **Why a learner would be wrong:** Absence of a Pod does not prove Pod Security Admission `enforce` rejected it; ResourceQuotas, LimitRanges, missing ServiceAccounts, validating webhooks, or controller errors also leave zero Pods. Treating zero Pods as automatic proof of `enforce` teaches affirming the consequent.
- **Smallest correction:** Change sentence 2 to: `"If no Pod exists, Pod creation may have been rejected by enforce or another admission check: read the ReplicaSet and namespace events for the rejection reason before changing the digest."` (And add the `Policy violations will cause the pod to be rejected` premise to `MD16-G018`.)

### ED-M2 — Task 2 diagnostic race and missing ReplicaSet inspection
- **Lines:** [512–532]([redacted])
- **Quote:** `dso_kubectl get events -n dso-baseline` (line 512, *before* `dso_insecure_absent` waits for the ReplicaSet at lines 513–529, where `if dso_kubectl get rs -n dso-baseline -o name | grep -q .; then return 0; fi` prints nothing); prose line 532: `"Read the lines kubectl get events prints, and read the ReplicaSet."`
- **Why a learner would be wrong:** Immediately after `kubectl apply`, the Deployment controller may not yet have created the ReplicaSet or attempted Pod creation, so `get events` at line 512 can print nothing and miss the `FailedCreate` PSA rejection event. The script then exits as soon as any ReplicaSet exists without displaying the ReplicaSet or events, so the learner never observes the debugging evidence Outcome 5 promises.
- **Smallest correction:** Move `dso_kubectl get events -n dso-baseline` *after* `dso_insecure_absent` succeeds, and add a read of the ReplicaSet (e.g., `dso_kubectl describe rs -n dso-baseline` or `dso_kubectl get rs -n dso-baseline -o yaml`) after waiting so the learner sees the PSA violation reason.

### ED-M3 — Premature concepts, stacked pre-teaching diagrams, missing NetworkPolicy example, and incomplete diagram premises (`MD16-G002`, `MD16-G008`)
- **Lines:** [33–67]([redacted]), [102]([redacted]), [217–235]([redacted]), [258–278]([redacted])
- **Quotes:**
  - Line 33: `"[Kyverno](...), [OPA Gatekeeper](...), and Kubewarden are separate projects that can enforce policy. The Pod Security Standards list them alphabetically. The Kubernetes project authors aren't responsible for these projects."`
  - Lines 35–67: Three consecutive Mermaid diagrams in `## Why This Module Matters` referencing `Falco`, `syscalls`, `HostPath`, `Baseline`, `Base64`, and `NetworkPolicy` before any are taught.
  - Lines 258–278: Diagrams 5 and 6 placed *before* the snapshot table (lines 280–288) that first defines Trivy, KubeLinter, Kubescape, Gatekeeper, Kyverno, and Falco; Diagram 6 places `Kyverno can validate, mutate, generate, and clean up` and `Gatekeeper instantiates constraints` solely inside `subgraph Prevent ["Before a violating Pod is stored"]`.
  - Line 223: `"The default-deny ingress example selects all pods, lists only Ingress in policyTypes, and does not allow any ingress."` (with no YAML shown until Task 4's collapsed solution at lines 624–633).
  - Line 102: `CAP_SYS_ADMIN` referenced four bullets before Linux capabilities are explained at line 106.
- **Why a learner would be wrong:** Learners hit unfamiliar tools, policy terms, and a 5-branch decision tree before learning the underlying concepts, must imagine NetworkPolicy YAML in working memory until the lab solution, and are led by Diagram 6 to think Kyverno cleanup/Gatekeeper act only before Pod storage (ignoring background scans/audit). In the guidance ledger, `MD16-G002` and `MD16-G008` also omit premises for facts asserted in those blocks.
- **Smallest correction:**
  1. Move line 33 into `## Pod Security Admission` or `## Security-tool snapshot` (after Pod Security Standards are defined) and drop the legal-disclaimer sentence or integrate it cleanly.
  2. Keep only the 4-stage overview diagram (lines 35–40) in `## Why This Module Matters`; move Diagram 2 (lines 42–50) into `## Pod Security Admission` and Diagram 3 (lines 54–67) after `## NetworkPolicy` (or right before `## Common Mistakes`).
  3. Move Diagrams 5 and 6 (lines 258–278) *below* the snapshot table (lines 280–288) and narrow Diagram 6's `Prevent` labels to admission validation/mutation (noting Kyverno background scans / Gatekeeper audit separately or dropping `clean up` from the pre-storage box).
  4. Add the 9-line default-deny ingress YAML manifest to `## NetworkPolicy` (lines 217–235), and move or briefly gloss capabilities before `CAP_SYS_ADMIN` (line 102).
  5. Complete the missing premises in `MD16-G002` (enforce-not-applied-to-workloads, Baseline forbids privileged, base64-not-encryption, digest-only pull, RBAC ref) and `MD16-G008` (Kyverno and Gatekeeper premises).

### ED-M4 — Lab prompts omit task specs, Task 2 spoils its own prediction, and Hint 1 gives away answers
- **Lines:** [414–426]([redacted]), [465–477]([redacted]), [540–552]([redacted]), [607–619]([redacted])
- **Quotes:**
  - Line 465 (Task 2): `"Predict whether dso-baseline stores the Deployment object, and whether it stores a Pod for that Deployment. This is a different object from Task 1: a Deployment can be stored while its Pod is rejected."`
  - Line 607 (Task 4): `"Predict which connections the default-deny ingress example selects, and which permissions the Role names."`
  - Line 611 (Task 4 Hint 1): `"The example lists Ingress only. The Role names get and list on pods."` (similarly Task 2 Hint 1 line 469 and Task 3 Hint 1 line 544 state the full answer directly).
- **Why a learner would be wrong:** Task 2 reveals the answer in the prompt itself and duplicates line 158; Task 4 asks the learner to predict the contents of an unseen Role without specifying what the Role should permit; and omitting concrete names, namespaces, labels, and required permissions from Tasks 1–4 forces learners to open `<details><summary>Solution and verification</summary>` and copy-paste rather than building manifests themselves.
- **Smallest correction:** State the concrete target names, namespace, labels, image digest, and required permissions in each Task prompt so learners can author manifests before expanding the solution; remove `"a Deployment can be stored while its Pod is rejected"` from line 465 and shift Task 2's prompt to predicting *which object holds the rejection evidence*; rewrite Hint 1 across Tasks 1–4 as a conceptual pointer and Hint 2 as a structural/command nudge.

### ED-M5 — Missing narrative bridges, disconnected SLSA/in-toto section, and residual audit-style prose
- **Lines:** [69]([redacted]), [85]([redacted]), [104]([redacted]), [156]([redacted]), [168]([redacted]), [217]([redacted]), [237–254]([redacted]), [290]([redacted]), [347]([redacted]), [690]([redacted])
- **Quotes:**
  - Line 156: `"Readers who are upgrading from a version of Kubernetes that included PodSecurityPolicies are pointed to the migration guide."` (unlinked orphan sentence).
  - Line 254: `"Security-tool release tags used as examples are in this table, as of 2026-12-09. The rows are peers."`
  - Line 347: `"An open connection is not evidence that the policy object is missing, and it is not evidence that every connection has failed."`
  - Lines 237–250: `## Supply-chain levels and attestations` appears abruptly after `## NetworkPolicy`, maps to no stated outcome (lines 17–21), and is never assessed.
- **Why a learner would be wrong:** Disconnected cold-start sections force learners to infer how image identity, admission, Secrets/RBAC, NetworkPolicy, and SLSA connect to Modules 1.1–1.5 and to one another; `"The rows are peers"` and unlinked `"migration guide"` confuse readers; `"every connection has failed"` garbles the NetworkPolicy takeaway; and an unassessed, unmapped SLSA section breaks outcome-to-assessment alignment.
- **Smallest correction:** Add one-sentence narrative bridges between sections (referencing CI/CD 1.3 and GitOps 1.2 where relevant); tie SLSA/in-toto into Outcome 1 (or place it right after `## Image identity` with one quiz question on L1 vs L2/L3 forgery); remove `"The rows are peers."`, link or remove line 156, tighten lines 104, 290, and 690 into natural learner prose, and fix line 347 to `"not evidence that new connections are unblocked"`.

---

## 4. Non-Material Nits

1. **Transfer card Clause 1 (line 684):** Opening line (`"Match one failure to the snapshot row whose README describes that kind of check."`) does not explicitly name the stated outcomes (`Compare` and `Design`) it practises.
2. **Task 4 verification greps vs prose (lines 617, 671–673, 676):** Hint 2 says the stored NetworkPolicy should still list `Ingress`, but line 671 greps only `'name: default-deny-ingress'`; line 676 says the live read checks the RoleBinding for `dso-pod-reader` and `kind: Role`, but line 673 greps only `'kind: Role'` (not `roleRef.name`).
3. **Unqualified pull phrasing (`MD16-G003` line 81, `MD16-G013` line 311):** `"a pull runs when the kubelet launches a container"` should mention `imagePullPolicy` (`Always` vs `IfNotPresent`) so it does not appear to contradict line 79's `IfNotPresent` skip behavior.
4. **Unexplained terms/acronyms (lines 106, 283–284):** `NET_BIND_SERVICE` (line 106), `CRD` (line 283), and `ValidatingAdmissionPolicies` / `MutatingAdmissionPolicies` (line 284) appear without brief plain-English glosses.
5. **Misplaced exercise scope note (line 172):** `"This exercise does not install that driver."` sits inside the Secrets theory section long before `## Hands-On Exercise` is introduced.
6. **Minor guidance premise omissions (`MD16-G019` line 690, `MD16-G020` line 696):** `MD16-G019` P1 omits `"in real time"` (present in Falco's README) and simplifies Trivy as only an `"earlier check"` despite its Kubernetes target on line 282; `MD16-G020` P1–P3 omit the Docker-context and Bash-session premises already present in `candidate_source_refs` / `MD16-G016`.
7. **Repeated advice echoes (lines 79/81, 162/166, 231/235, 309/311, 532/534):** Several `**Lesson advice.**` lines immediately restate the sentence directly above them inside the same disclosure.

---

## 5. Strengths Worth Keeping

- **Precise, hype-free technical facts across core Kubernetes controls:** `imagePullPolicy` creation-time immutability and digest-only pulling (lines 71–73), Baseline vs Restricted fields (lines 95–109), `enforce` on Pods vs `audit`/`warn` on workloads (lines 146–154), Secrets base64/etcd/`list` behavior (line 170), `cluster-admin` RoleBinding vs ClusterRoleBinding blast radius (line 185), and NetworkPolicy implementation-defined existing connections (lines 219–225) are crisp and accurate.
- **Worked Pod and RBAC manifests (lines 113–132, 189–213):** Clean, minimal, pinned-digest examples clearly showing pod-level vs container-level `securityContext` and `Role`/`RoleBinding` wiring.
- **Strong scenario-based Quiz (Q1–Q5, lines 305–349) and Transfer case (lines 682–692):** Every question tests a realistic misconception at Bloom's Level 4 rather than rote flag recall, with clear reasoning in closed disclosures.
- **Defensive, reproducible kind lab hygiene (lines 366–405, 701–751):** Private temp workspace, private kubeconfig/context, pinned kind `v0.33.0`, kubectl `v1.37.3`, node image digest, Docker daemon/node identity guards, and clean teardown protect the learner's host environment.
- **Single-axis Security-tool snapshot table (lines 280–288) and Common Mistakes table (lines 292–301):** Scannable, dated, and grounded in pinned releases without invented CLI output or unverified popularity claims.
