# Modern DevOps 1.6 editorial 2 (#2278)

This call judged the 591-line head `ef6810eb23498746dcf42c5affc7dbbfd432d2ff`. It is not an approval. Verdict `NEEDS_CHANGES`. Module sum 22/40. Lab sum 14/25. The class-fix page replaces those bytes. Local paths in the reply are `[redacted]`.

- Task: `turn-kd-39-md16prep-ed2`
- Reviewer model: `gemini-4-neon-high`
- Finished: `2026-12-09T05:54:02.137845+00:00`
- Prompt SHA-256: `a756b3abbd39a8af2ad20db7e81d535f7c0897f72d675570e2def23841bce360`
- Reply SHA-256: `d4a7c48ce401d26b0ca111856a26302799ff53d587a2bf54376d76a3226e87db`

## Reply

### Target Confirmation

- **Repository checkout**: `ef6810eb23498746dcf42c5affc7dbbfd432d2ff` (checked out on worktree branch `agy/turn-kd-39-md16prep-ed2`, pointing at `grok/turn-kd-39-md16prep` / `origin/grok/turn-kd-39-md16prep`; clean working tree via `git status --short --branch`).
- **Page**: [module-1.6-devsecops.md]([redacted])
- **Page SHA-256**: `e66d5daecd9c6cd540ef26b2f21e7bf40c8f07a922b4194427d7b99b045d3735` (matches expected)
- **Line count**: `591` (matches expected)
- **UTC time read**: `2026-12-09T05:46:40Z` (`Wed Dec  9 05:46:40 AM UTC 2026`)
- **Exam pin & proof check**: Matches [kubernetes.yaml]([redacted]) (`1.37`, `kind v0.33.0`, `kubectl v1.37.3`, pinned `kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5`); `.venv/bin/python scripts/labs/lab_proof.py check scripts/labs/proofs/md-1.6-devsecops.json` exited `0` (bound to exact page SHA-256).

---

## 1. Verdict and Score Tables

**Verdict: `NEEDS_CHANGES`**

The page satisfies the Citation Gate ([L565–L587]([redacted])) and technical pin hygiene, but fails both the module rubric (`22/40`, every D < 4) and lab rubric (`14/25`, every L < 4), and has four `MATERIAL` guidance-claim defects (`MD16-G002`, `MD16-G012`, `MD16-G015`, `MD16-G016`).

### Module: Module 1.6: Security Practices (DevSecOps)
**File**: [module-1.6-devsecops.md]([redacted])  
**Lines**: 591  
**Track**: `prerequisites/modern-devops` (`[MEDIUM]`)

#### Module Scores (1–5)
**Pass threshold**: sum >= 33/40 AND every dimension >= 4

| Dimension | Score | Notes |
| --- | --- | --- |
| D1 Learning Outcomes | 3/5 | Uses L3–L6 verbs ([L17–L21]([redacted])), but Design is never taught or assessed as a sequence, `hostPath` ([L56]([redacted])) has no rationale or assessment, Setup applies the PSA labels silently ([L263, L265]([redacted])), and Kubescape is dropped from comparison guidance and transfer ([L154, L549–L553]([redacted])). |
| D2 Scaffolding | 2/5 | Prerequisites are listed ([L13]([redacted])) and PSS precedes PSA ([L43–L93]([redacted])), but there are zero prior-module references, zero narrative bridges between abrupt jumps (e.g., NetworkPolicy to SLSA at [L123–L125]([redacted])), and zero worked YAML examples in [L1–L211]([redacted]) before the exercise. |
| D3 Active Learning | 3/5 | Includes three in-body prediction prompts, a quiz, a lab, and a transfer card, but [L25–L27]([redacted]) reveals its answer inline, [L35–L39]([redacted]) tests untaught `IfNotPresent` defaulting, [L85]([redacted]) duplicates Task 2 ([L314]([redacted])), [L115]([redacted]) is immediate recall of [L107]([redacted]), and seven prompts/questions ask "What does the [X] page say?". |
| D4 Real-World Connection | 3/5 | Meets the citation gate ([L565–L587]([redacted])) and names real mechanics (workload-vs-pod enforce [L81]([redacted]), unencrypted etcd [L97]([redacted]), missing CNI [L107]([redacted])), but stays at generic doc-rule restatements without concrete rollout tradeoffs, tool tradeoffs, or explaining why `nginx` fails Restricted ([L214, L406]([redacted])). |
| D5 Assessment Alignment | 3/5 | Q2 ([L178]([redacted])) and Q4 ([L194]([redacted])) apply rules well, but Q1 ([L168–L174]([redacted])) tests `imagePullPolicy: Always` and creation-time defaulting never taught in [L33]([redacted]), Design/`hostPath`/Kubescape go unassessed, and the lab is copy-paste execution. |
| D6 Cognitive Load | 3/5 | H2 sections and tables are well-chunked, but zero worked YAML examples precede seven lab manifests, key terms (`hostPath` [L56]([redacted]), `seccomp` [L63]([redacted]), capabilities [L64]([redacted]), `CRDs` [L147]([redacted]), `ServiceAccount` [L446]([redacted])) are left unexplained, and Cleanup dumps 49 uncollapsed lines of Bash ([L494–L543]([redacted])). |
| D7 Engagement | 2/5 | Flat citation-audit prose repeats "the page says/sets/applies" across 26 lines (including attributing Kubernetes behavior to "the page" at [L39, L89, L172]([redacted])) and leaks internal citation-review disclaimers into learner copy ([L29, L83, L136, L216]([redacted])). |
| D8 Practitioner Depth | 3/5 | (`[MEDIUM]`) Includes Common Mistakes ([L156–L164]([redacted])) and a tool snapshot with brief routing ([L140–L154]([redacted])), but lacks dedicated patterns with rationale, omits tradeoff comparisons among overlapping tools (e.g., Gatekeeper vs Kyverno, Trivy vs KubeLinter vs Kubescape), and states rules without explaining the mechanical *why*. |
| **Sum** | **22/40** | Fails both per-dimension floor (>= 4) and sum floor (>= 33/40). |

#### Lab Scores (1–5) (`## Hands-On Exercise`, [L212–L563]([redacted]))
**Pass threshold**: sum >= 21/25 AND every dimension >= 4

| Dimension | Score | Notes |
| --- | --- | --- |
| L1 Scenario-Based Design | 3/5 | Sets up a brief web-container scenario ([L214]([redacted])), but Tasks 1–4 are prescriptive copy-paste `<details>` blocks with Setup pre-labeling both namespaces ([L262–L265]([redacted])) and replacing the server with `sleep 3600` ([L296, L342, L406]([redacted])). |
| L2 Progressive Difficulty | 3/5 | Concepts progress across Tasks 1–3 ([L275–L421]([redacted])), but Task 4 ([L423–L488]([redacted])) does not integrate with Task 3's workload, every task requires the same copy-paste effort, and there is no stretch challenge. |
| L3 Understanding Over Memorization | 3/5 | Prediction prompts precede each task and Tasks 1–3 check admission/rollout outcomes, but Task 2 never inspects ReplicaSet events ([L348–L364]([redacted])), Task 4 checks only YAML strings ([L481–L483]([redacted])), no "what would break if you changed X?" prompts exist, and [L419]([redacted]) misleads on enforce debugging. |
| L4 Hint & Feedback Quality | 2/5 | Uncollapsed plain-text `**Hint.**` and `**Next hint.**` lines sit directly below every task prompt and spoil the predictions outright in Tasks 3 and 4 ([L375, L427]([redacted])), with no tiered disclosure and broken timeout troubleshooting at [L419]([redacted]). |
| L5 Transfer Potential | 3/5 | Includes one tool-matching `### Transfer` card ([L545–L555]([redacted])), but places it after Cleanup, omits Kubescape despite its `"runtime security"` row ([L151]([redacted])), and neither generalizes the practiced Kubernetes controls nor poses an open-ended transfer challenge. |
| **Sum** | **14/25** | Fails both per-dimension floor (>= 4) and sum floor (>= 21/25). |

#### Prediction and Transfer Review

| Field | Evidence |
| --- | --- |
| Reviewed page revision and digest | `ef6810eb23498746dcf42c5affc7dbbfd432d2ff` · `e66d5daecd9c6cd540ef26b2f21e7bf40c8f07a922b4194427d7b99b045d3735` |
| Card heading and opening outcome or task line | `### Transfer` ([L545]([redacted])); `"The Compare outcome asks you to match one failure to the snapshot row whose README describes that kind of check."` ([L547]([redacted])) |
| Card count and placement | 1 card ([L545–L555]([redacted])), placed after Tasks 1–4 and Cleanup ([L490–L543]([redacted])) and before `### Success criteria` ([L557]([redacted])) |

| Card | Prompt and reveal lines | Distinct inference, diagnosis, or action | Feedback and rendered disclosure | Disposition and destination of any preserved content |
| --- | --- | --- | --- | --- |
| Transfer card 1 | Prompt [L549]([redacted]); closed `<details>` reveal [L551–L555]([redacted]) | Distinct from in-body prompts and Q1–Q5 (runtime syscall detection vs pre-admission checks), but omits Kubescape despite [L151]([redacted]) claiming `"runtime security"`. | Closed `<details><summary>Check your reasoning</summary>` with answer kept out of summary; explains why Falco matches and earlier checks do not. | N/A (read-only editorial) |

| Clause | Result | Page lines and evidence |
| --- | --- | --- |
| 1. Heading and outcome or task | PASS (nit) | [L545, L547]([redacted]): names the `Compare` outcome, though `### Transfer` is generic rather than descriptive. |
| 2. Distinct reasoning and preserved content | FAIL | Transfer card ([L549]([redacted])) is distinct from Q1–Q5, but in-body prompt [L85]([redacted]) duplicates Task 2 ([L314]([redacted])) under identical conditions (`enforce=baseline` + privileged Deployment), and [L115]([redacted]) is direct recall of [L107]([redacted]). |
| 3. Card and in-body prompt order, feedback and rendered disclosure | FAIL | Transfer card ([L549–L555]([redacted])) and `Pause and predict` prompts ([L35–L41, L85–L91, L115–L121]([redacted])) use closed `<details>`, but [L25–L27]([redacted]) reveals its answer inline immediately below the question and Tasks 1–4 spoil predictions with uncollapsed hints ([L279, L316, L375, L427]([redacted])). |
| 4. Count and placement | PASS (nit) | 1 card (within 0–4), placed after exercise tasks and before `### Success criteria` ([L545–L557]([redacted])), though placing it after 49 uncollapsed lines of Cleanup ([L490–L543]([redacted])) breaks flow. |
| 5. Transition and scope copy | FAIL | No "next section" disclaiming copy remains, but audit-artifact disclaimers ([L29, L83, L136, L216]([redacted])) do not inform learner decisions or safety boundaries. |

---

## 2. Guidance Claims Table (`MD16-G001`–`MD16-G017`)

Evaluated against [2026-12-09-modern-devops-module-1.6-guidance-claims.md]([redacted]) and the candidate URLs in [prerequisites-modern-devops-module-1.6-devsecops.json]([redacted]).

| Claim ID | Verdict | Assessment |
| --- | --- | --- |
| `MD16-G001` | `NIT` | All four premises appear on their cited pages and support the advice, though `"Pin the image"` omits `"by digest"` and `"Reject the Pod"` conflates user configuration of `enforce` with the admission controller's action. |
| `MD16-G002` | `MATERIAL` | Both premises are on the cited admission page, but advising `"read the Pods a controller tried to create"` contradicts P2 because an enforce-rejected Pod is never created or stored (and reading Pods does not cause a create to fail). |
| `MD16-G003` | `APPROVE` | Both premises appear on the cited RBAC page and directly support replacing `cluster-admin` with a scoped Role for a pipeline identity. |
| `MD16-G004` | `APPROVE` | Both premises appear verbatim on the cited NetworkPolicy page and directly support separating API object storage from dataplane enforcement and existing-connection behavior. |
| `MD16-G005` | `APPROVE` | All three premises appear on the cited SLSA v1.1 levels page and accurately support each limitation named in the advice. |
| `MD16-G006` | `NIT` | Each underlying tool fact is on its cited README, but the listed premises omit OS packages (P1) and Kyverno's policy-engine role (P4), and the advice silently omits Kubescape from the snapshot above. |
| `MD16-G007` | `APPROVE` | Both premises appear verbatim on the cited Secrets good-practices page and support configuring encryption at rest in etcd. |
| `MD16-G008` | `NIT` | P1 appears verbatim on the cited admission page, though `"Read the Pod objects"` is imprecise under enforce rejection because no Pod object is created (learners must check Pod absence and ReplicaSet/namespace events). |
| `MD16-G009` | `APPROVE` | Both premises appear on the cited NetworkPolicy page and support the table row without adding unsupported claims. |
| `MD16-G010` | `APPROVE` | Both premises appear on the cited RBAC page and directly support using a least-privilege Role over `cluster-admin`. |
| `MD16-G011` | `APPROVE` | Both premises appear on the cited Kubernetes images page and accurately explain why `:latest` (or an omitted tag) is not a pinned release. |
| `MD16-G012` | `MATERIAL` | P2 only states that updating an object's tag does not update `imagePullPolicy`, which does not support `"Do not describe a moved tag as a restart"` (that follows from the `Always` rule that pulling occurs when the kubelet launches a container). |
| `MD16-G013` | `APPROVE` | Both premises appear on the cited RBAC page and support scoping a CI job with a Role instead of binding `cluster-admin` in a RoleBinding. |
| `MD16-G014` | `NIT` | Both Docker premises appear on their cited pages, though keeping the setup terminal and printed identifiers for cleanup relies on the lab script's Bash session variables rather than P1–P2 alone. |
| `MD16-G015` | `MATERIAL` | Advising `"read the Pod"` immediately before invoking enforce rejection conflicts with P1 because enforce rejects violating Pods before creation, leaving no Pod object to read (learners must inspect ReplicaSet/namespace events first). |
| `MD16-G016` | `MATERIAL` | Premise P2 (`docker inspect can print a container ID`) is not on the cited `docker inspect` reference page, which documents `ID` only as an input selector (`NAME\|ID`) and never documents `.Id` as an output field. |
| `MD16-G017` | `NIT` | All four premises are supported by their cited READMEs, though P3 omits `"static"` (present in KubeLinter's README header) and the answer ignores Kubescape despite [L151]([redacted]) stating `"runtime security"`. |

---

## 3. Material Findings

### MF-1: Misleading enforce-rejection debugging advice (siblings: `MD16-G002`, `MD16-G008`, `MD16-G015`)
- **Lines**: [L93]([redacted]), [L161]([redacted]), [L419]([redacted])
- **Quotes**:
  - L93: `"When you want a create to fail, send a Pod, or read the Pods a controller tried to create."`
  - L161: `"Enforce is not applied to the Deployment. Read the Pod objects."`
  - L419: `"If the rollout times out, read the Pod before you change the digest in the manifest. Enforce rejects a Pod that violates the level."`
- **Why a learner would be wrong**: When Pod Security Admission in `enforce` mode rejects a Deployment's Pod template, no Pod object is ever stored. Telling a learner to `"read the Pod"` (or `"read the Pods a controller tried to create"`) sends them to `kubectl get/describe pod`, which returns no resource, hiding the actual rejection message recorded on the ReplicaSet and namespace events (and L93 also conflates reading Pods with making a create fail).
- **Smallest correction**: Revise L93, L161, and L419 to say: check whether any Pod was created (`get pods`), inspect the ReplicaSet or namespace events when no Pod appears (which is where an `enforce` rejection surfaces), and inspect the Pod only if one was actually admitted.

### MF-2: Untaught `imagePullPolicy` rules in prompts/Quiz Q1, broken `"the page sets"` phrasing, and mismatched `MD16-G012` premise
- **Lines**: [L33]([redacted]), [L35–L39]([redacted]), [L89]([redacted]), [L168–L174]([redacted])
- **Quotes**:
  - L39: `"If you omit \`imagePullPolicy\` and the tag is not \`:latest\`, the page sets \`imagePullPolicy\` to \`IfNotPresent\`"`
  - L89: `"Audit and warn, if you also set those labels, are the modes the page applies to the workload object."`
  - L172: `"If you omit \`imagePullPolicy\`, the images page sets it to \`Always\`... The page sets \`imagePullPolicy\` when the object is first created"`
  - L174: `"Do not describe a moved tag as a restart."`
- **Why a learner would be wrong**: `## Image identity` ([L33]([redacted])) never introduces `imagePullPolicy`, so learners cannot predict `IfNotPresent` ([L39]([redacted])) or answer Q1 ([L168–L174]([redacted])) from what was taught; attributing runtime behavior to `"the page"` is inaccurate; and `MD16-G012` P2 cites tag-update non-mutation of `imagePullPolicy` instead of the `Always` container-launch pull rule that actually explains why a moved registry tag does not restart a running container.
- **Smallest correction**: Add two sentences to [L33]([redacted]) explaining Kubernetes's default `imagePullPolicy` (`Always` for `:latest`/omitted tags on container launch, `IfNotPresent` for other tags, set at creation time), replace `"the page sets/applies"` with `"Kubernetes sets/applies"` at [L39]([redacted]), [L89]([redacted]), and [L172]([redacted]), and update `MD16-G012` P2 to cite the `Always` launch-time pull rule.

### MF-3: Under-explanation — zero worked YAML examples in the body, unexplained security primitives, and missing bridges
- **Lines**: [L13]([redacted]), [L55–L67]([redacted]), [L95–L125]([redacted]), [L147–L152]([redacted]), [L214]([redacted]), [L373]([redacted]), [L446]([redacted])
- **Quotes**:
  - L56: `"HostPath volumes must be forbidden. \`spec.volumes[*].hostPath\` must be undefined."`
  - L63–L64: `"The seccomp profile must be set to \`RuntimeDefault\` or \`Localhost\`."` / `"Containers must drop \`ALL\` capabilities."`
  - L373: `"Predict which restricted fields the manifest must set so a Pod in \`dso-restricted\` can be created."`
- **Why a learner would be wrong**: The teaching body ([L1–L211]([redacted])) contains zero YAML examples and never explains what `hostPath`, seccomp, Linux capabilities, `CRDs`, or `ServiceAccount` do—nor why stock `nginx` cannot run under Restricted without overriding its command with `sleep 3600` ([L214, L406]([redacted])). Learners cannot infer YAML field placement (`spec.securityContext` vs `containers[].securityContext`, `roleRef`, `subjects`) or defend choices in a `[MEDIUM]` design review.
- **Smallest correction**: Add brief mechanical *why* sentences for `hostPath`, seccomp, Linux capabilities, `ServiceAccount`, and why stock `nginx` needs root/port-80 privileges; add two short annotated YAML worked examples in the body (one Restricted `securityContext`, one namespace `Role`/`RoleBinding`); and add one-sentence narrative bridges tying sections together and back to Modules 1.2 (GitOps) and 1.3 (CI/CD).

### MF-4: Stated outcomes misaligned with taught and assessed content (Design, `hostPath`, PSA labels, Kubescape)
- **Lines**: [L17–L20]([redacted]), [L56]([redacted]), [L144–L154]([redacted]), [L262–L265]([redacted]), [L545–L555]([redacted])
- **Quotes**:
  - L17–L20: `"Design a delivery sequence..."` / `"Evaluate ... hostPath volumes..."` / `"Implement Pod Security Admission labels..."` / `"Compare ... Kubescape..."`
  - L151: `"Kubescape ... hardening, posture management, and runtime security across development and deployment."`
- **Why a learner would be wrong**: Outcome 1 (Design) has no integrated pipeline-stage sequence or assessment; `hostPath` is never assessed; PSA labels are executed silently inside `dso_setup` ([L263, L265]([redacted])) rather than implemented by the learner; and Kubescape appears in Outcome 4 and claims `"runtime security"` at [L151]([redacted]) yet disappears from both comparison advice ([L154]([redacted])) and Transfer ([L549–L553]([redacted])), leaving learners unable to distinguish Kubescape from Falco, Trivy, or KubeLinter.
- **Smallest correction**: Add a concise delivery-stage decision/comparison table (stage, target, tradeoffs) covering all seven tools including Kubescape (plus `warn`/`audit` -> `enforce` rollout pattern); have the learner apply the PSA namespace labels in Task 1 instead of burying them in `dso_setup`; and ensure Design and `hostPath` are practiced or assessed (or narrow the outcome bullets to match).

### MF-5: Uncollapsed hints spoil predictions, duplicate/recall prompts, and existence-only Task 4 checks
- **Lines**: [L25–L27]([redacted]), [L85–L91]([redacted]), [L115–L121]([redacted]), [L279–L281]([redacted]), [L316–L318]([redacted]), [L373–L377]([redacted]), [L425–L429]([redacted]), [L481–L483]([redacted])
- **Quotes**:
  - L373 / L375: `"Predict which restricted fields the manifest must set..."` followed immediately in plain text by `"**Hint.** Set \`allowPrivilegeEscalation\` to false, drop \`ALL\`, run as a non-zero user, and set seccomp."`
  - L425 / L427: `"Predict which connections the default-deny ingress example selects, and which permissions the Role names."` followed immediately by `"**Hint.** The example lists \`Ingress\` only. The Role names \`get\` and \`list\` on pods."`
  - L481–L483: `grep -F 'name: default-deny-ingress'` / `grep -F 'pods'` / `grep -F 'kind: Role'`
- **Why a learner would be wrong / fail to learn**: Uncollapsed plain-text hints directly beneath every task prompt (and the inline reveal at [L27]([redacted])) give away the prediction before the learner thinks; [L85]([redacted]) duplicates Task 2 ([L314]([redacted])) and [L115]([redacted]) merely recalls [L107]([redacted]); Task 2 checks Pod absence without inspecting the ReplicaSet rejection event; and Task 4 validates only stored YAML strings with no "what would break if you changed X?" check or stretch challenge.
- **Smallest correction**: Put tiered hints inside closed `<details>` disclosures (concept hint -> component hint), add a `<details>` reveal at [L27]([redacted]), retire or differentiate the duplicate [L85]([redacted])/[L115]([redacted]) prompts, inspect ReplicaSet events in Task 2, and add a "what would break if..." question plus one optional stretch challenge at the end of the lab.

### MF-6: Unsourced guidance premise in `MD16-G016`
- **Lines**: [module-1.6-devsecops.md L492]([redacted]) and [2026-12-09-modern-devops-module-1.6-guidance-claims.md L188]([redacted])
- **Quote**: `| P2 | docker inspect can print a container ID. |` (cited to `https://docs.docker.com/reference/cli/docker/inspect/`)
- **Why a learner / reviewer would be wrong**: The cited `docker inspect` reference page mentions `ID` only as an input selector (`NAME|ID`), never `.Id` as an output field, so P2 is not supported on the cited page.
- **Smallest correction**: Either cite a Docker Engine API/CLI source that documents container `.Id` output, or narrow P2 to what the cited `docker inspect` page states (returning low-level JSON fields on a container using `--type container --format`).

### MF-7: Citation-audit prose style and leaked meta-disclaimers (D7 / BLOAT)
- **Lines**: [L29]([redacted]), [L67]([redacted]), [L83]([redacted]), [L136]([redacted]), [L142]([redacted]), [L168–L204]([redacted]), [L216]([redacted])
- **Quotes**:
  - L29: `"It lists them alphabetically and says the Kubernetes project authors are not responsible for those projects. This lesson cites Kyverno and OPA Gatekeeper again in the snapshot because the learning outcomes name them. It does not cite a Kubewarden release."`
  - L83: `"It does not, on that page, state a removal version for PodSecurityPolicy."`
  - L142: `"These rows are peers. Each sentence is from that tag's README, or from the Pod Security Standards sentence already cited for Kyverno and OPA Gatekeeper."`
  - L216: `"They are not a claim that an upstream sample bundle ships these files together."`
- **Why a learner would be wrong / hindered**: Meta-attribution (`"the page says"` on 26 lines, `"What does the ... page say?"` on 7 prompts/quiz items) and internal audit disclaimers clutter the lesson with review bookkeeping instead of teaching engineering judgment; additionally, L142 inaccurately states that table rows quote the PSS sentence when none of [L146–L152]([redacted]) do.
- **Smallest correction**: Cut the internal audit disclaimers ([L29]([redacted]), [L83]([redacted]), [L136]([redacted]), [L142]([redacted]), [L216]([redacted])), state technical facts directly while keeping inline source links, and frame quiz questions around operational outcomes rather than quoting doc pages.

---

## 4. Non-Material Nits

- **Cleanup deletes `netpol.yaml` in the wrong namespace ([L434–L443]([redacted]), [L477]([redacted]), [L520–L524]([redacted]))**: `netpol.yaml` omits `metadata.namespace` and is applied with `-n dso-restricted` at L477, but `dso_cleanup` deletes it without `-n dso-restricted` at L522 (masked by `--ignore-not-found`; `kind delete cluster` at L525 still removes the cluster).
- **Cleanup block is uncollapsed and interrupts Task 4 -> Transfer ([L490–L555]([redacted]))**: Unlike Setup ([L224–L271]([redacted])), Cleanup dumps 49 raw lines of Bash before `### Transfer`; placing Transfer before Cleanup (still before `### Success criteria`) and collapsing Cleanup in `<details>` improves flow.
- **Generic transfer heading ([L545]([redacted]))**: Rename `### Transfer` to a descriptive heading (e.g., `### Transfer: Matching a Runtime Shell Spawn to the Right Security Check`).
- **Missing inline link ([L214]([redacted]))**: `"the command-and-arguments page"` is referenced in plain text without an inline link, though it appears in `## Sources` at [L575]([redacted]).
- **Guidance premise tidiness**: Tighten `MD16-G001` (`"Pin the image by digest"` / PSA rejects the Pod), add missing README premise details to `MD16-G006` (packages, Kyverno policy engine) and `MD16-G017` (`"static"`), and note the Bash session-variable basis in `MD16-G014`.

---

## 5. Strengths Worth Keeping

- **Accurate version pinning and clean source hygiene** ([L71–L73]([redacted]), [L218]([redacted]), [L244–L259]([redacted]), [L565–L587]([redacted])): Matches the Kubernetes `1.37` exam pin, `kind v0.33.0`, `kubectl v1.37.3`, and exact `kindest/node` digest; pins 21 specific primary-source URLs (no homepages); and labels hypotheticals explicitly ([L25, L214]([redacted])).
- **Safe, isolated lab scaffolding with bound proof** ([L226–L269]([redacted]), [L494–L543]([redacted]), [md-1.6-devsecops.json]([redacted])): Uses a private `kind` cluster, private kubeconfig, local Unix-socket Docker validation, daemon/node ID guards before deletion, and clean proof binding.
- **High-value Kubernetes security edge cases** ([L81]([redacted]), [L97]([redacted]), [L101]([redacted]), [L107–L113]([redacted]), [L194–L208]([redacted])): Accurately highlights subtle production traps—PSA `enforce` applying to Pods rather than Deployments, Secrets `list` access exposing contents, `cluster-admin` scope in a `RoleBinding` vs `ClusterRoleBinding` (Q4 is the strongest quiz item), and NetworkPolicy requiring an implementing CNI plus implementation-defined behavior on existing connections (Q5).
- **Canonical metadata and verified navigation** ([L1–L13]([redacted]), [L589–L591]([redacted])): Canonical `` `[MEDIUM]` `` complexity marker with no frontmatter `complexity:` key, clean frontmatter, and verified working prerequisite and Next Module links.
