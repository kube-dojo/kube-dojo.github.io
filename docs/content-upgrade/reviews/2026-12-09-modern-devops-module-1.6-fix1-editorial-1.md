# Modern DevOps 1.6 fix-1 editorial 1 (#2278)

- Reviewer: gemini-4-neon-high (Google), agent agy, effort high, mode read-only
- Task: `turn-kd-40-md16fix1-ed1`, parent `turn-kd-40-md16fix1`
- Pinned head: `b7a5d17d06d2a4db82ec5692566e608c3d8f1983` on branch `claude/turn-kd-40-md16fix1`
- Started 2026-12-09T13:16:37Z, finished 2026-12-09T13:23:35Z
- Run nonce: `4516cddbb4f24f51b5b82a19eac17f1b`
- Prompt SHA-256: `03507d3a2465891d96641b66b62941b0802ded5670cb03731d44c6b73d549db7`
- Raw result SHA-256: `0dc797853ee8840990eedb10ad1ecdc601f63db90bb420c71ec8a75e2584be9f` (the bytes below the next heading, unchanged)
- Page at that head: 919 lines, SHA-256 `a4ddacb319f4b2c60b051235335926bc72f2f4321d9f7265e557940b340dab27`
- Purpose: the first editorial on the repaired bytes, before review round 1 fixes.
- Verdict: NEEDS_CHANGES. Module 34/40, lab 22/25, guidance 22 APPROVE, 3 NIT, 1 MATERIAL (M1 on MD16-G012); six nits. Dispositions are in the fix-1 repair record.

## Verbatim reply

## Verification Header

- **Checked-out commit:** `b7a5d17d06d2a4db82ec5692566e608c3d8f1983` (matches target commit of branch `claude/turn-kd-40-md16fix1`; read-only checkout branch `agy/turn-kd-40-md16fix1-ed1` at the same commit)
- **Page:** `src/content/docs/prerequisites/modern-devops/module-1.6-devsecops.md`
- **Page SHA-256:** `a4ddacb319f4b2c60b051235335926bc72f2f4321d9f7265e557940b340dab27` (matches expected)
- **Line count:** `919` (matches expected)
- **Read timestamp (`date -u`):** `Wed Dec  9 01:17:01 PM UTC 2026`
- **Lab proof bind check (`scripts/labs/lab_proof.py check scripts/labs/proofs/md-1.6-devsecops.json`):** exit `0`, bound to `src/content/docs/prerequisites/modern-devops/module-1.6-devsecops.md` (`a4ddacb319f4b2c60b051235335926bc72f2f4321d9f7265e557940b340dab27`), 6 required `bash` blocks (5, 3, 3, 3, 6, and 2 statements).

---

## 1. Verdict and Rubric Scores

**Verdict: `NEEDS_CHANGES`**

The lesson and lab clear the numeric rubric floors (`34/40` module, `22/25` lab, all Prediction & Transfer clauses pass, and the thirteen fix-1 repairs substantially improved technical accuracy and fail-closed lab verification), but **`MD16-G012` fails with a material finding (`M1`)**: Diagram 5 (L318–335) states two repaired facts (`Gatekeeper: a validating and mutating webhook` and `for example a trivy k8s cluster scan`) that are absent from its listed seed premises P1–P9, drops unexplained `trivy k8s` syntax into a disconnected floating node never taught in L310, and carries no `**Lesson advice.**` label despite its `author_guidance` class.

### Module: Module 1.6: Security Practices (DevSecOps)
**File:** `src/content/docs/prerequisites/modern-devops/module-1.6-devsecops.md`
**Lines:** `919`
**Track:** `prerequisites/modern-devops`
**Complexity:** `[MEDIUM]`
**Citation Gate:** Pass (provisional pending source-round verifier; 27 body URLs match 27 `## Sources` URLs at L887–916 with zero orphans, hypothetical scenarios are labelled at L25 and L438, and all prose advice is labelled `**Lesson advice.**`; see `M1` for Diagram 5's unlabelled `author_guidance` claim and missing premises).

#### Module Scores (1–5)

**Pass threshold:** sum >= 33/40 AND every dimension >= 4

| Dimension | Score | Notes |
| --- | --- | --- |
| D1 Learning Outcomes | 5/5 | L15–21 state five measurable Bloom's Level 3–6 action-verb outcomes (`Design`, `Evaluate`, `Implement`, `Compare`, `Debug`), each taught, practiced, and assessed without the unsourced version claim removed at L19. |
| D2 Scaffolding | 4/5 | L25–375 progress cleanly from lifecycle phases through image identity, SLSA/in-toto provenance, Pod Security Standards and Admission, Secrets/RBAC, and NetworkPolicy to the peer tool snapshot, risk map, and common mistakes, placing worked manifests (L133–152, L230–254, L279–288) before lab practice. |
| D3 Active Learning | 4/5 | The opening scenario (L25–31), six in-body `Pause and predict` prompts (L60–298), seven scenario-based quiz items (L376–434), four prediction-first lab tasks (L506–802), and one transfer card (L804–814) sustain active reasoning throughout. |
| D4 Real-World Connection | 4/5 | L35–375 anchor controls in real Kubernetes defaults and edge cases—including v1.35 credential verification (L72), additive RBAC and escalation verbs (L256), NetworkPolicy node traffic (L262), and Sealed Secrets offline recovery (L316)—alongside a neutral dated peer tool table (L302–316). |
| D5 Assessment Alignment | 5/5 | Every stated outcome maps directly to analysis, evaluation, implementation, comparison, or design assessment across Q1–Q7 (L376–434), fail-closed API/JSONPath lab tasks (L506–802), and the Compare transfer card (L804–814). |
| D6 Cognitive Load | 4/5 | Chunking, worked manifests before practice, and five of six Mermaid diagrams align well with prose, though Diagram 5's floating `trivy k8s` node (L331, `M1`), the 8-branch `flowchart TD` risk map (L343–362, `N1`), and dense RBAC advice (L256, `N2`) add localized load. |
| D7 Engagement | 4/5 | Tone across L23–434 is direct, authoritative, and free of padding or vendor hype, with only minor boilerplate repetition across the four lab verification explanations (`N5`) and a meta-editorial node label in Diagram 1 (`N3`). |
| D8 Practitioner Depth | 4/5 | Meets `[MEDIUM]` practitioner depth with theory before mechanics, honest control boundaries and tradeoffs (L72, L88–101, L174–186, L256, L260–300, L308–316), risk-to-check mapping (L339–362), and `## Common Mistakes` (L364–375). |
| **Sum** | **34/40** | **Rubric floor met (every D >= 4 and sum >= 33/40); blocked by material finding `M1`.** |

#### Lab Scores (1–5)

**Pass threshold:** sum >= 21/25 AND every dimension >= 4 (scored on `## Hands-On Exercise` through `### Success criteria`, L436–885)

| Dimension | Score | Notes |
| --- | --- | --- |
| L1 Scenario-Based Design | 4/5 | L438–504 build a concrete private-cluster web-container scenario with isolated kind/kubeconfig setup, pinned release links (`kind v0.33.0`, `kubectl v1.37.3`, L444), Docker/node guards, and prediction-first tasks before collapsed solutions. |
| L2 Progressive Difficulty | 5/5 | Tasks progress smoothly from bare privileged Pod rejection (L506) to Deployment-vs-Pod comparison (L563), full restricted Deployment controls (L639), NetworkPolicy + narrow RBAC with JSONPath checks (L710), and a post-admission transfer case (L804). |
| L3 Understanding Over Memorization | 5/5 | Every task pairs a pre-reveal prediction with fail-closed API verification (`dso_task1`–`dso_task4` at L539–554, L605–630, L688–701, L772–795, including Deployment-owned ReplicaSet matching at L616–620) and unspoiled `Egress`-swap, DNS, omitted-`policyTypes`, and `cluster-admin` counterfactuals (L712, L800). |
| L4 Hint & Feedback Quality | 4/5 | Two-tier hints on every task (L510–520, L567–577, L643–653, L714–724) accurately match execution order without spoiling answers, paired with clear failure-triage and Docker-context recovery guidance (L504, L559, L635, L706, L818). |
| L5 Transfer Potential | 4/5 | Task 4's `What would break` counterfactuals (L800), the Compare/Task-3 transfer card (L804–814), and the verification-limit reminder in `### Success criteria` (L884) generalize skills beyond the lab manifests. |
| **Sum** | **22/25** | **PASS (every L >= 4 and sum >= 21/25).** |

#### Prediction and transfer review

| Field | Evidence |
| --- | --- |
| Reviewed page revision and digest | Commit `b7a5d17d06d2a4db82ec5692566e608c3d8f1983`, SHA-256 `a4ddacb319f4b2c60b051235335926bc72f2f4321d9f7265e557940b340dab27` |
| Card heading and opening outcome or task line | Heading L804 (`### Transfer: match one running-process failure to the snapshot`); opening sentence L806 (`This transfer case practises the Compare outcome on the restricted Deployment from Task 3: match one failure to the snapshot row whose README describes that kind of check.`) — names Outcome 4 (`Compare`, L20) and Task 3 (L639). |
| Card count and placement (record zero if there are no cards) | 1 card (L804–814), placed after Task 4 (L710–802) and before `### Success criteria` (L878–885), with `### Cleanup` (L816–876) between them. |

| Card | Prompt and reveal lines | Distinct inference, diagnosis, or action | Feedback and rendered disclosure | Disposition and destination of any preserved content |
| --- | --- | --- | --- | --- |
| Transfer: match one running-process failure to the snapshot | Prompt L808; reveal L810–814 | Matches an unexpected post-admission shell in Task 3's running restricted Deployment (with unchanged digest) to runtime vs pre-deploy/admission tool rows; distinct from Q1–Q7 and all in-body prompts. | Immediately followed by closed `<details><summary>Check your reasoning</summary>` grouping rows cleanly by each question asked and explaining why runtime behavior maps to the first two rows. | Keep as written. |

| Clause | Result | Page lines and evidence |
| --- | --- | --- |
| 1. Heading and outcome or task | **Pass** | Dedicated descriptive heading at L804 and opening line at L806 naming both Outcome 4 (`Compare`, L20) and Task 3 (L639). |
| 2. Distinct reasoning and preserved content | **Pass** | Transfer card (L808–814) and seven in-body prompts (L25, L60, L74, L154, L176, L218, L292) test distinct scenario conditions from Q1–Q7. |
| 3. Card and in-body prompt order, feedback and rendered disclosure | **Pass** | Complete prompts precede closed-by-default `<details>` blocks with descriptive `<summary>` text and explanatory feedback; answers stay out of titles, prompts, and summaries. |
| 4. Count and placement | **Pass** | 1 card (within 0–4), placed after Task 4 (L802) and before `### Success criteria` (L878). |
| 5. Transition and scope copy | **Pass** | No empty disclaimer transitions; scope statements at L304, L440, L442, L712, and L798 establish concrete tool and verification boundaries. |

#### Spot-check summary

- **Exercise functions (`dso_task1`–`dso_task4`, L446, L525–798):** Each function stops at the first failed command and prints its success line only when every check passes; manifests stay at the top level outside the functions, so wrapping does not hide what each Kubernetes step teaches, though repeating the fail-closed sentence across all four solutions adds mild boilerplate (`N5`).
- **Risk map (L339–362):** All eight branches name only concepts taught above L339, with zero forward references; however, eight long-labeled siblings in `flowchart TD` compress horizontally in docs-width layouts (`N1`).
- **Tool diagram (L318–335) and lifecycle diagram (L50–56):** The lifecycle diagram's unlinked `Net` node is clear in context of L48, with a slightly meta-editorial label (`N3`); the tool diagram's unlinked `Cluster` node (`trivy k8s cluster scan`, L331) introduces unexplained CLI syntax never taught in L310 and lacks supporting premises in `MD16-G012` (`M1`).
- **Kubernetes defaults across teaching and answers:** Pull policy and v1.35 credential-verification exception (L70–72, L78, L374, L382), `allowPrivilegeEscalation` default `true` (L123, L390), pod non-isolation and own-node exception (L262, L269–270, L352, L360, L800), `policyTypes` defaulting (L264, L271, L716, L800), and unencrypted etcd Secret storage (L25, L201, L210–211, L349, L357, L368, L398) all match consistently.
- **RBAC advice (L256):** Factually accurate against the cited RBAC capture, but packing five RBAC mechanisms into one 94-word paragraph—three of them (`escalate`/`bind`, API discovery roles, parallel authorizers) absent from L226–228—creates a noticeable cognitive-load spike (`N2`).
- **Advice labelling:** All prose advice paragraphs—including the new release-check paragraph at L306 (above the tool table) and L337 (below it)—carry `**Lesson advice.**`, and Common Mistakes rows sit under the `Lesson advice` column header (L366); only the two Mermaid-only `author_guidance` claims (`MD16-G007`, L189–196; `MD16-G012`, L319–334) lack an advice label (`M1` notes `MD16-G012`).
- **Repetition/boilerplate:** No factual double-teaching in the core sections; minor immediate echo between L304 and L306 (`N4`) and repeated fail-closed phrasing across L446/L557/L633/L704/L798 (`N5`).

---

## 2. Guidance Claims Table (`MD16-G001` – `MD16-G026`)

Every claim ID (`claim_class: "author_guidance"`) in `docs/citation-seeds/prerequisites-modern-devops-module-1.6-devsecops.json` was read in full alongside its page lines and verified premise by premise against `sources[<ref>].text` (`22 APPROVE`, `3 NIT`, `1 MATERIAL`).

| Claim ID | Verdict | Reason |
| --- | --- | --- |
| MD16-G001 | `APPROVE` | All five premises (including new P5 from `pod-security-standards/`) match their captured sources and support digest pinning, `baseline` enforcement, narrowing Secret list access, and runtime syscall detection (L29). |
| MD16-G002 | `APPROVE` | All three CNCF Shift Left and DevSecOps glossary premises match their captures verbatim and support early plus lifecycle-wide checks with actionable failure messages (L58). |
| MD16-G003 | `APPROVE` | All six Kubernetes premises match their captures verbatim and support mapping the three opening risks to distribute, deploy, and runtime access while noting PSS's runtime-compute placement and admission-time enforcement (L64). |
| MD16-G004 | `APPROVE` | P1 matches `images/` verbatim and cleanly supports pinning a digest now that the unsupported restart sentence and unconditional pull premise are removed (L80). |
| MD16-G005 | `APPROVE` | All three `images/` and SLSA v1.1 premises match their captures verbatim and support contrasting content hashes with build provenance and forgery resistance (L86). |
| MD16-G006 | `APPROVE` | P1 matches SLSA v1.1 `levels.md` verbatim and supports naming what each build level leaves open, including that L3 speaks of most rather than every adversary (L101). |
| MD16-G007 | `APPROVE` | All seven Kubernetes and Falco premises match their captures verbatim and support every branch and state transition in Diagram 2 (L189–196). |
| MD16-G008 | `APPROVE` | All five PSA, ReplicaSet, and Deployment premises match their captures verbatim and support sending a bare Pod for visible rejection and checking the ReplicaSet and events before blaming `enforce` alone (L186). |
| MD16-G009 | `NIT` | All eight Cloud Native Security and RBAC premises match their captures and support the advice, though one 94-word paragraph compresses `escalate` with `bind` and introduces three RBAC terms not yet taught in L226–228 (L256). |
| MD16-G010 | `APPROVE` | Both `network-policies/` premises match their capture verbatim and support reading the object back without treating that read as packet-level proof or expecting existing connections to close (L300). |
| MD16-G011 | `APPROVE` | All thirteen premises (including P9–P13 for etcd encryption, `cluster-admin`, Role rules, SealedSecret, and CSI external stores) match their eight cited captures and support all eight branches of the risk map (L341–361). |
| MD16-G012 | `MATERIAL` | Diagram 5 states two repaired facts unsupported by its listed premises P1–P9 (`Gatekeeper: a validating and mutating webhook` at L325 while P3 still quotes constraints, and `for example a trivy k8s cluster scan` at L331 while P1 lists only targets), adds untaught `trivy k8s` syntax in an unlinked node, and carries no advice label (L319–334). |
| MD16-G013 | `APPROVE` | All six premises match their cited tool READMEs verbatim and support choosing a snapshot row by the security question while keeping RBAC separate from policy engines (L337). |
| MD16-G014 | `APPROVE` | All three `secrets-good-practices/` and Sealed Secrets premises match their captures verbatim and support external stores or SealedSecrets over committed base64 manifests (L369). |
| MD16-G015 | `APPROVE` | Both PSA and ReplicaSet premises match their captures verbatim and support checking whether any Pod exists and reading the ReplicaSet after a Deployment apply (L370). |
| MD16-G016 | `APPROVE` | Both `network-policies/` premises match their capture verbatim and support warning against assuming every NetworkPolicy changes packets or closes existing connections (L372). |
| MD16-G017 | `APPROVE` | Both RBAC premises match their capture verbatim and support naming specific verbs and resources in a Role instead of binding `cluster-admin` (L373). |
| MD16-G018 | `APPROVE` | All ten premises (including P7–P10 from `pod-security-standards/` and Trivy's README) match their seven cited captures and support the Q7 multi-phase Shift Left design and late cluster scan (L432). |
| MD16-G019 | `APPROVE` | All five Docker contexts, `docker system info`, and Bash premises match their captures and support unsetting `DOCKER_HOST` and `DOCKER_CONTEXT`, switching to a local Unix-socket context, and keeping the setup terminal (L504). |
| MD16-G020 | `APPROVE` | P1 matches `pod-security-admission/` verbatim and directly supports not running `describe` on a rejected Pod that was never stored (L559). |
| MD16-G021 | `APPROVE` | All three Deployment and PSA premises match their captures verbatim and support reading namespace events and the ReplicaSet before naming `enforce` as the sole cause of a missing Pod (L635). |
| MD16-G022 | `APPROVE` | All five `kubectl rollout status`, ReplicaSet, Pod lifecycle, images, and Deployment premises match their captures verbatim and support triaging a rollout timeout across Pod presence, ReplicaSet/events, and `Pending` state (L706). |
| MD16-G023 | `NIT` | All seven premises match their captures (including new P8 from Gatekeeper `intro.md`), though P3 omits Kubescape's lifecycle-span phrase (`across the entire development and deployment lifecycle`) cited in L812. |
| MD16-G024 | `APPROVE` | All five Docker, kind, and Bash premises (including new P6 from `docker container ls`) match their captures and support running cleanup in the setup terminal and recovering the original context on a daemon or container ID mismatch (L818). |
| MD16-G025 | `APPROVE` | P1 matches `network-policies/` verbatim and supports reading the policy object back rather than treating an open existing connection as proof the policy is missing (L416). |
| MD16-G026 | `NIT` | Both premises match the cited prep2 repair record and support checking current releases, though saying "describes the README only at the tag it names" slightly understates L311, which also cites Gatekeeper's `website/docs/intro.md` at `v3.23.1` (L306). |

---

## 3. Material Findings

### M1 — Diagram 5 (`MD16-G012`) premises out of sync with repaired text, plus untaught `trivy k8s` syntax in an unlinked node

- **Lines:** `src/content/docs/prerequisites/modern-devops/module-1.6-devsecops.md` L318–335 (specifically L325 and L331) and `docs/citation-seeds/prerequisites-modern-devops-module-1.6-devsecops.json` (`MD16-G012`).
- **Quote:**
  - L325: `Policy["Gatekeeper: a validating and mutating webhook. Kyverno: admission controls"]`
  - L331: `Cluster["Trivy: Kubernetes as a scan target, for example a trivy k8s cluster scan"]`
- **Why this fails:**
  1. In the seed, `MD16-G012` is an `author_guidance` claim whose premises P1–P9 were not updated after fix-1 changed L325 and L331: P3 still quotes Gatekeeper's README `"constraints"` bullet rather than the newly captured `gatekeeper/v3.23.1/website/docs/intro.md` webhook sentence, and P1 lists only Trivy's five target names without the `trivy k8s --report summary cluster` example from Trivy's README. The advice therefore states two concrete facts unsupported by its own premises.
  2. For a learner, L331 drops a CLI command (`trivy k8s cluster scan`) that is never introduced in the Trivy table row (L310) or anywhere in preceding prose, inside a floating node completely disconnected from the `Before --> Admission --> Running` pipeline (unlike `Span`, which uses dashed edges to show its relationship to the stages).
  3. Because Diagram 5 has no `**Lesson advice.**` lead-in, a source-round verifier treats it as a factual claim rather than guidance (as occurred in round 1).
- **Smallest correction:**
  1. In Diagram 5 (L331), drop the untaught CLI syntax (`for example a trivy k8s cluster scan`) or mention `trivy k8s` in L310 first, and clarify how the `Cluster` node relates to the pipeline (e.g., `Cluster["Trivy: also scans a Kubernetes cluster"]` linked with a dashed edge `-.-> Running`, or add a one-line `**Lesson advice.**` intro above L318 explaining that the three stages map the snapshot rows and Trivy also scans live Kubernetes clusters).
  2. In `MD16-G012`'s seed `premises`, replace or supplement P3 with the `gatekeeper/v3.23.1/website/docs/intro.md` webhook sentence (`Gatekeeper is a validating and mutating webhook that enforces CRD-based policies.`), and if `trivy k8s` is kept in L331, add a premise quoting Trivy's README `trivy k8s --report summary cluster` example.

---

## 4. Non-Material Nits

- **N1 — Risk map width in `flowchart TD` (L343–362):** All eight branches are accurate and grounded in preceding sections, but fanning eight wide text boxes horizontally in `flowchart TD` crowds labels at standard documentation widths; changing `flowchart TD` to `flowchart LR` stacks the eight branches vertically for much easier reading.
- **N2 — RBAC advice density and unintroduced terms (L256, `MD16-G009`):** L256 packs five RBAC concepts into one 94-word paragraph and introduces `escalate`/`bind` verbs, API discovery roles, and parallel authorizers without mentioning them in L226–228; splitting L256 into two crisp sentences (or briefly noting additive permissions and escalation prevention in L226) and distinguishing `escalate` (specifying unheld permissions when creating/updating a Role/ClusterRole) from `bind` would improve `[MEDIUM]` readability.
- **N3 — Meta-editorial node label in Diagram 1 (L55):** `Net["Networking and security, its own heading: NetworkPolicy or a service mesh"]` mirrors L48 accurately, though `"its own heading"` reads like an upstream-page layout note; `"Networking and security (separate section): NetworkPolicy or a service mesh"` reads more naturally for a learner.
- **N4 — Tool snapshot intro echo and Gatekeeper `intro.md` phrasing (L304, L306, `MD16-G026`):** L304 (`describes the project's README at the tag shown`) and L306 (`describes the README only at the tag it names`) echo each other across consecutive lines and omit that L311 also cites Gatekeeper's `website/docs/intro.md` at `v3.23.1`; referring to `"the linked documentation at the tag shown"` (and tightening the echo) keeps L304–306 aligned with L311.
- **N5 — Repeated verification boilerplate across Tasks 1–4 (L446, L557, L633, L704, L798):** L446 already establishes once that every verification function returns at the first failed check and prints its last line only when every check passed; repeating `"The function returns at the first failed [check/command]"` in all four task solutions (especially standalone in L633) is mild boilerplate that can be trimmed to each task's specific checks.
- **N6 — Minor premise completeness in `MD16-G023` (L812):** P3 quotes `hardening, posture management, and runtime security` without Kubescape's `across the entire development and deployment lifecycle` clause that L812 references (`across development and deployment`), even though that phrase is present in the cited `kubescape/v4.0.21/README.md` capture.

---

## 5. Strengths Worth Keeping

- **Fail-closed, readable lab verification (`dso_task1`–`dso_task4`, L525–796):** Wrapping verification commands in per-task functions fixes every round-1 masked-failure bug while keeping all YAML manifests cleanly at the top level outside the functions, separating lookup exit status from output, matching the Deployment's own `[DEPLOYMENT-NAME]-[HASH]` ReplicaSet in Task 2 (L616–620), and keeping the lab proof cleanly bound.
- **High-precision Kubernetes defaults and exceptions:** The repaired v1.35 image pull credential-verification exception (L72), NetworkPolicy own-node egress exception (L262, L270), `policyTypes` explicit-list vs omitted-field distinction (L264, L716, L800), Sealed Secrets offline backup-key exception (L316), and opening-scenario separation of Secret list access from etcd encryption at rest (L25, L29) are accurate and consistent from body through quiz and lab.
- **Complete outcome-to-assessment and risk-map coverage:** All five Bloom's Level 3–6 outcomes map cleanly to Q1–Q7, Tasks 1–4, and the Clause-1-aligned Transfer card (L804–814), and the expanded 8-branch risk map (L339–362) now covers every risk named in the Evaluate outcome and opening scenario without introducing forward references.
- **Clean Docker/kind recovery and safety guards:** Replacing unsourced `docker inspect` with documented `docker ps -a --no-trunc` exact-row matching (`dso_node_id`, L465–471), guarding namespace creation in Setup (L495–496), and updating L504 to instruct unsetting `DOCKER_HOST` and `DOCKER_CONTEXT` make the lab resilient and safe on a learner's workstation.
