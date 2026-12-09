# Modern DevOps 1.6 source-round preparation, second writer (#2278)

Recorded 2026-12-09T08:56:50Z (`date -u` printed `Wed Dec  9 08:56:50 AM UTC 2026`). This record describes the page this preparation seeds. It replaces the earlier preparation record of the same name from [PR #4584](https://github.com/kube-dojo/kube-dojo.github.io/pull/4584), which described a different candidate page.

Writer: Claude Opus 5.5 (Anthropic), dispatch task `turn-kd-39-md16prep2`, commits carry `X-Agent: claude/turn-kd-39-md16prep2`. The round verifier will be GPT 6.2 Sol (OpenAI), outside Anthropic. [Prerequisites card](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278) · [Standing scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

## Takeover and credit

Lead ruling MD16P-HANDOFF (turn-kd-39) moved the page to this writer after the Grok 4.7 (xAI) preparation in PR #4584 stopped below the editorial floors after four Gemini 4 Neon High editorials (module 25, 22, 28, 30 of 40; lab 9, 14, 17, 19 of 25). That preparation's last commit is `ab798739d4d9bc528b726b5e9487205b3949810c` (817 lines, SHA-256 `34fa5dbdad4c90996f136d7da9c52a1abd15d02f950e274640c339725b531c58`). This preparation starts from those bytes and keeps from them:

- The captured upstream sources, unchanged: the Kubernetes v1.37 pages for images, Pod Security Standards, Pod Security Admission, security context, Secrets good practices, RBAC, network policies, Deployments, ReplicaSets and command and arguments; SLSA v1.1 levels at tag v1.2; the in-toto Attestation Framework v1.2.0; the seven tool READMEs at their pinned tags; the kind, kubectl, Docker, Bash and coreutils references the lab uses.
- The lab design: a private kind cluster with a private kubeconfig, the `dso-baseline` and `dso-restricted` namespaces, the Docker daemon and node identity guards, and the setup and cleanup fences byte for byte.
- The Pod-versus-Deployment admission sequence (Tasks 1 to 3), the worked manifests, the six quiz items, the dated tool table and the transfer card.
- The baseline editorial on main's bytes, [2026-12-09-modern-devops-module-1.6-baseline-editorial.md](2026-12-09-modern-devops-module-1.6-baseline-editorial.md), and the three later editorials that preparation recorded. All are Gemini 4 Neon High calls. The baseline call reviewed main's current bytes (SHA-256 `3927a1a9346cf9b599f02ca81c48de6f94711f417951af196cb12008489095c1`, unchanged on main at this record) and is this preparation's diagnosis of main. The fourth call on Grok's last page is recorded verbatim in [2026-12-09-modern-devops-module-1.6-editorial-4.md](2026-12-09-modern-devops-module-1.6-editorial-4.md); its findings are the open findings this repair answers.

The page on main before both preparations has a mixed authoring history. Its teaching structure (DevSecOps as a feedback system, shift left, the artifact supply chain, hardening, Secrets and identity, network and runtime defenses) is the spine this preparation restores on sourced ground.

## Page metadata

The title is "Module 1.6: Security Practices (DevSecOps)", the published slug is `prerequisites/modern-devops/module-1.6-devsecops`, the sidebar order is 7 (Module 1.5 is order 6) and `revision_pending` is false. The complexity is MEDIUM, one of the tiers in `docs/quality-rubric.md`. The 80–110 minute range comes from the Modern DevOps hub table row for Security Practices (DevSecOps); the banner calls it a planning estimate for reading, setup, practice and cleanup, not a measured duration. The prerequisites are Modules 1.1 to 1.5 of this section, linked by title and route. The next module is the hub's "Module 0.1: Cluster Setup" link, a title and route only.

The tool table heading date, 2026-12-09, is the retrieval date of the seven README captures. Each row is one example of a peer project, not a ranking. The exercise pins its own kind v0.33.0 and kubectl v1.37.3 releases. The exercise does not install the Secrets Store CSI Driver. The NetworkPolicy file in Task 4 copies the documentation's default-deny ingress example; the Pod, Deployment, ServiceAccount, Role and RoleBinding files are lesson adaptations. The transfer card practises the Compare outcome on the restricted Deployment from Task 3: it asks the learner to match one failure to the table row whose README describes that kind of check.

## Lab decision

Applicable. `scripts/labs/lab_proof.py inventory` lists six required Bash blocks in the exercise (Setup, Tasks 1 to 4, Cleanup): 4, 7, 9, 8, 15 and 2 statements. The proof `scripts/labs/proofs/md-1.6-devsecops.json` binds the final page bytes; its page SHA-256 and the hosted "Lab proofs on kind" run on the final head are in the PR body. Setup, Tasks 1 to 3 and Cleanup keep Grok's fence bytes. Task 4 now reads back the stored `policyTypes`, the Role's verbs and resources and the RoleBinding's subject, and the proof's block 5 `verify` and `expect_output` check those three values. This host has no Docker, so the hosted run is the evidence; no local kind cluster was started.

## Editorial-4 findings on Grok's last page

| Finding | Disposition |
| --- | --- |
| M1 Task 4 `policyTypes` | The prompt now asks what replacing `Ingress` with `Egress` would change. The teaching states the network-policies page's default: with no `policyTypes`, `Ingress` is always set and `Egress` only when the policy has egress rules. The answer says the swapped file has the same selector and `policyTypes` as the documented default-deny egress example (no egress for selected pods, ingress isolation unchanged, DNS blocked), and that deleting the field would not lift ingress isolation. The solution checks the stored `policyTypes` (`Ingress`), the Role rule (`get list/pods`) and the RoleBinding subject (`ServiceAccount/dso-reader`) with JSONPath; the proof checks the same three values. The default-deny egress example is not taught before Task 4, so the prompt does not leak its answer. |
| M2 Diagram 2 | Corrected, not cut. The diagram now branches on the object applied: a bare Pod goes to "Was the Pod stored?"; a Deployment can be stored while enforce checks the Pods its controller creates, so only that branch reads the ReplicaSet and events. A stored Pod goes to "can still be Pending: scheduling or image download may come first" (Pod lifecycle page), and only then to Falco observing syscalls once a container runs. The Task 3 advice repeats the Pending point where the learner needs it. |
| M3 repetition | Each cited fact is stated once in teaching. Removed: the second additive sentence, the second no-controller sentence (the prediction answer now gives the reason in other words), the SLSA L1–L3 line before and after the table, the baseline-label repeat in the Task 1 solution, every repeated "Policy violations cause the Pod to be rejected", the repeated moved-tag advice in Q1 and the repeated `cluster-admin` and open-connection advice in Q4 and Q5. The tool advice no longer re-lists every row: it routes by the question asked. The page has 18 `**Lesson advice.**` blocks plus the Common Mistakes advice column, down from 20 blocks, and each says something the neighbouring prose does not. |
| Nit 1 Task 2 hint | Points to the paragraph under the mode table. |
| Nit 2 Diagram 6 boxes and the Kyverno row | The Kyverno row now carries "using admission controls and background scans". Diagram 6's floating boxes are merged into Diagram 5's phase groups; Diagram 6 is now the `policyTypes` flow (see "Diagrams"). |
| Nit 3 unlabelled advice in Task 1 | Labelled. |
| Nit 4 wording of G001 and G011 | Reworded ("Let the namespace's enforce label reject the privileged Pod"; "A NetworkPolicy isolates a direction only when the network plugin implements it"). |
| Nit 5 Falco named before it is introduced | Diagram 1 is now the lifecycle diagram and names no tool. |
| Nit 6 transfer answer grouping | The answer groups the rows under the three questions the prompt asks. |
| Nit 7 truncated premises | Premises are verbatim source sentences; the guidance record lists them in full. |

The baseline editorial's dispositions recorded by the earlier preparation still hold for this page: no Kubernetes 1.35+ claims, no Dockerfile or cosign examples, no invented scanner output or counts, no unsourced incident narrative, specific source URLs, and a staged, proof-bound exercise.

## Outcomes and where they are taught

| Outcome | Teaching | Practice and assessment |
| --- | --- | --- |
| Design a delivery sequence across develop, distribute, deploy and runtime | "Security across the delivery lifecycle" (glossary DevSecOps and Shift Left, the Kubernetes four-phase table, Diagram 1, the phase prediction); the distribute, deploy and runtime sections | Phase prediction; Q7; transfer card |
| Evaluate privileged containers, hostPath, unencrypted or committed Secrets, cluster-admin, default non-isolation | Pod Security Standards; Secrets and access; RBAC; NetworkPolicy | HostPath and Secret-repository predictions; Common Mistakes; Q2–Q5 |
| Implement PSA labels, a NetworkPolicy, a Role and RoleBinding | Pod Security Admission; the RBAC and default-deny manifests | Tasks 1, 3 and 4; success criteria |
| Compare the seven tools by job | The dated tool table and Diagram 5 | Transfer card |
| Debug a privileged Pod and Deployment under baseline, then run a restricted Deployment | Pod Security Admission, Diagram 2 | Tasks 1 to 3; Q2 |

Outcome 1 was widened from "image identity, admission policy, secret handling, supply-chain build levels, and runtime detection where the cited sources say each check can act" to name the four lifecycle phases and threat modelling, which the restored section teaches. Outcome 2 adds Secrets committed as base64 manifests, which the Secrets section now teaches from the good-practices page. No outcome was removed.

## Section map

| Content | Grok's last page | This page | Effect on the outcomes |
| --- | --- | --- | --- |
| DevSecOps as a feedback system, shift left (main lines 37–120) | Cut | Restored as "Security across the delivery lifecycle", from the CNCF glossary entries for DevSecOps and Shift Left and the Kubernetes "Cloud Native Security and Kubernetes" page. Main's cost chart and tool lists stay out (no source); the glossary's "more difficult and expensive to fix" carries the reason. The phase table replaces main's SAST, SCA and DAST stage list. | Outcome 1 gains its phases; threat modelling and code review return as develop-phase practices. |
| Image identity | Kept | Kept, with the `Always` sentence extended by the images page's "resolves the image tag or name to a digest". | None removed. |
| SLSA and in-toto | After NetworkPolicy | Moved next to image identity as the distribute phase. Adds one sentence tying image-signature verification to the deploy phase (Kubernetes page and Kyverno README). | Scaffolding follows the lifecycle order. |
| Pod Security Standards and Admission | Kept | Kept. The Module 1.2 bridge sentence was cut (Prerequisites already link it). The placement advice that restated the opening answer was cut. | None. |
| Secrets and RBAC | Kept | Adds the good-practices page's repository rule (a checked-in base64 manifest is readable by everyone who can read it), a prediction on it, a mistake row and a Q7 step. RBAC is introduced from the Kubernetes runtime-access paragraph and the RBAC definition. | Outcome 2 gains the repository case. |
| NetworkPolicy | Kept | Adds the `policyTypes` paragraph and default; the duplicate sentences are gone. | Task 4 becomes predictable from the teaching. |
| Tool table | Kept | Kept, with a verify-before-relying line; advice routes by question. | None. |
| Module 1.3 bridge sentence | Present | Cut (Prerequisites link it). | None. |

## Diagrams

Main has six Mermaid diagrams; Grok's last page has six; this page has six. Each was corrected, none deleted:

1. Lifecycle (was Grok's image-admission-Secrets-runtime chain; main's traditional-versus-DevSecOps flow): the four Kubernetes phases with each phase's practice, in the table's words.
2. Admission: branches on the object applied and adds the Pending state (editorial 4, M2). After editorial 1 (M1) it follows a new paragraph on Deployments, ReplicaSets and the Pending phase, and names a runtime detector instead of Falco.
3. Secrets: one node per fact, adding the repository node; no duplicate base64 and etcd nodes.
4. "What are you checking?": kept, the NetworkPolicy node reworded, and moved after the tool table under "Matching a risk to its check" so its Falco node follows the table row that introduces Falco (editorial 1, M1).
5. Tool phases: tools grouped by before deploy, at admission and while running, with Kubescape's span drawn across them.
6. `policyTypes`: which direction is isolated for Ingress, Egress or no list, and the no-controller rule (was Grok's floating admission boxes, now merged into 5).

## CLASS-FIRST census

| Class | Members (page) | Disposition |
| --- | --- | --- |
| A quiz, task or teaching answer that states a Kubernetes default | pull policy defaults (image identity, moved-tag answer, Q1); `allowPrivilegeEscalation` unset is true (restricted list, Q2); pods non-isolated by default; `policyTypes` default (NetworkPolicy, Diagram 6, Task 4 answer); Secrets unencrypted by default (Secrets, Diagram 3, Q3); omitted tag is `latest` (image identity, mistakes) | Each checked against its captured sentence; the only wrong one (Grok's Task 4 answer) is replaced. |
| A diagram edge or sentence that equates a stored Pod with a running process | Diagram 2; Task 3 advice; Diagram 4 "after the Pod is running"; Diagram 5 "while a process runs" | Diagram 2 and Task 3 now name the Pending state; the other two speak of a running process, not a stored Pod. |
| A ReplicaSet read offered for every missing Pod | Diagram 2; Deployment advice; Task 2; Task 3 advice; mistakes row | Each is scoped to a Deployment. |
| A diagram node that names a concept or tool before the prose teaches it (editorial 1, M1) | Diagram 1 "chain of trust"; Diagram 2 ReplicaSet, Pending and Falco; the `policyTypes` diagram's egress node; the risk map's Falco node; the other two diagrams | Diagram 1 now uses the table's "digital certificates"; a Deployment, ReplicaSet and Pending paragraph (linking the Deployments and Pod lifecycle pages) and the Deployment advice now precede Diagram 2, which names a runtime detector; the egress isolation sentence is in the NetworkPolicy prose; the risk map moved after the tool table. The Secrets and tool-phase diagrams follow their prose already. |
| A repeated fact | Every sentence over 30 characters appearing twice (script over the page outside fences) | Remaining repeats: the ClusterRoleBinding sentence in teaching and the Q4 answer (feedback on a quiz item) and "The README calls it a CNCF incubating project" in two table rows. |
| An assessment that names or leaks its answer | Six predictions, seven quiz items, four tasks, transfer card | Task 4's swapped-file answer (default-deny egress) is not taught before the task; hints name what to read, not the result. |

## Editorial 1 on this page

[Editorial 1](2026-12-09-modern-devops-module-1.6-prep2-editorial-1.md) (Gemini 4 Neon High, head `921f72680ff1b3fdd5497fe0a0f0f633bf33954f`): NEEDS_CHANGES, module 33/40 with D6 3, lab 22/25, guidance 20 APPROVE and 5 NIT.

| Finding | Disposition |
| --- | --- |
| M1 diagram nodes ahead of their prose; the risk map inside the NetworkPolicy section | Fixed across the class (see the CLASS-FIRST table). |
| M2 transfer opening line | Names the Compare outcome and Task 3's restricted Deployment. |
| N1 tag-and-digest tautology | One clause. |
| N2 Secrets default stated twice | One statement with the etcd remedy. |
| N3 "existing packets" | "traffic to the selected pods". |
| N4 "Check that no Pod exists" | "Check whether any Pod exists". |
| N5 the HostPath list answered the HostPath prediction | The list sentence is cut; the prediction answer and the mistakes row keep the rule. |
| N6 Task 2 second hint named the ReplicaSet | Names "the object the Deployment creates". |
| N7 premise excerpts | G005 P1, G007 (Pending and ReplicaSet premises added) and G012 P8 now quote the fuller source sentences. |

Planned claim inventory, author-side: see the guidance record and the PR body for counts, the packet digest and the batch plan.
