# Modern DevOps 1.6 source-round preparation, second writer (#2278)

Recorded 2026-12-09T08:56:50Z (`date -u` printed `Wed Dec  9 08:56:50 AM UTC 2026`) and updated through review round 2 at 2026-12-09T09:43:56Z (`date -u` printed `Wed Dec  9 09:43:56 AM UTC 2026`). This record describes the page this preparation seeds. It replaces the earlier preparation record of the same name from [PR #4584](https://github.com/kube-dojo/kube-dojo.github.io/pull/4584), which described a different candidate page.

Writer: Claude Opus 5.5 (Anthropic), dispatch task `turn-kd-39-md16prep2`, commits carry `X-Agent: claude/turn-kd-39-md16prep2`. The round verifier will be GPT 6.2 Sol (OpenAI), outside Anthropic. [Prerequisites card](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278) · [Standing scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

## Takeover and credit

Lead ruling MD16P-HANDOFF (turn-kd-39) moved the page to this writer after the Grok 4.7 (xAI) preparation in PR #4584 stopped below the editorial floors after four Gemini 4 Neon High editorials: the baseline on main's bytes (module 25/40, lab 9/25), then three on its own pages (module 22, 28 and 30 of 40; lab 14, 17 and 19 of 25). That preparation's last commit is `ab798739d4d9bc528b726b5e9487205b3949810c` (817 lines, SHA-256 `34fa5dbdad4c90996f136d7da9c52a1abd15d02f950e274640c339725b531c58`). This preparation starts from those bytes and keeps from them:

- The captured upstream sources, unchanged: the Kubernetes v1.37 pages for images, Pod Security Standards, Pod Security Admission, security context, Secrets good practices, RBAC, network policies, Deployments, ReplicaSets and command and arguments; SLSA v1.1 levels at tag v1.2; the in-toto Attestation Framework v1.2.0; the seven tool READMEs at their pinned tags; the kind, kubectl, Docker, Bash and coreutils references the lab uses. The one exception is the GitHub blob capture of `CHANGELOG-1.37.md`, dropped after review round 1 (see below).
- The lab design: a private kind cluster with a private kubeconfig, the `dso-baseline` and `dso-restricted` namespaces, the Docker daemon and node identity guards, and the setup and cleanup fences byte for byte.
- The Pod-versus-Deployment admission sequence (Tasks 1 to 3), the worked manifests, the six quiz items (Q7 is new), the dated tool table and the transfer card.
- The baseline editorial on main's bytes, [2026-12-09-modern-devops-module-1.6-baseline-editorial.md](2026-12-09-modern-devops-module-1.6-baseline-editorial.md), and the three later editorials on that preparation's pages (editorials 2 and 3 committed by it, editorial 4 recorded here from its evidence archive). All are Gemini 4 Neon High calls. The baseline call reviewed main's current bytes (SHA-256 `3927a1a9346cf9b599f02ca81c48de6f94711f417951af196cb12008489095c1`, unchanged on main at this record) and is this preparation's diagnosis of main. The fourth call on Grok's last page is recorded verbatim in [2026-12-09-modern-devops-module-1.6-editorial-4.md](2026-12-09-modern-devops-module-1.6-editorial-4.md); its findings are the open findings this repair answers.

The page on main before both preparations has a mixed authoring history. Its teaching structure (DevSecOps as a feedback system, shift left, the artifact supply chain, hardening, Secrets and identity, network and runtime defenses) is the spine this preparation restores on sourced ground.

## Page metadata

The title is "Module 1.6: Security Practices (DevSecOps)", the published slug is `prerequisites/modern-devops/module-1.6-devsecops`, the sidebar order is 7 (Module 1.5 is order 6) and `revision_pending` is false. The complexity is MEDIUM, one of the tiers in `docs/quality-rubric.md`. The 80–110 minute range comes from the Modern DevOps hub table row for Security Practices (DevSecOps); the banner calls it a planning estimate for reading, setup, practice and cleanup, not a measured duration. The prerequisites are Modules 1.1 to 1.5 of this section, linked by title and route. The Next Module line links "Module 0.1: Cluster Setup" in the CKA track by title and route only; the Modern DevOps hub has no link of its own after Module 1.6.

The tool table heading date, 2026-12-09, is the retrieval date of the seven README captures. Each row is one example of a peer project, not a ranking. The exercise pins its own kind v0.33.0 and kubectl v1.37.3 releases; both link their GitHub release pages. The exercise does not install the Secrets Store CSI Driver. The NetworkPolicy file in Task 4 copies the documentation's default-deny ingress example; the Pod, Deployment, ServiceAccount, Role and RoleBinding files are lesson adaptations. The transfer card practises the Compare outcome on the restricted Deployment from Task 3: it asks the learner to match one failure to the table row whose README describes that kind of check.

## Lab decision

Applicable. `scripts/labs/lab_proof.py inventory` lists six required Bash blocks in the exercise (Setup, Tasks 1 to 4, Cleanup): 4, 7, 9, 8, 15 and 2 statements. The proof `scripts/labs/proofs/md-1.6-devsecops.json` binds the final page bytes; its page SHA-256 and the hosted "Lab proofs on kind" run on the final head are in the PR body. Setup, Tasks 1 to 3 and Cleanup keep Grok's fence bytes. Task 4 now reads back the stored `policyTypes`, the Role's verbs and resources and the RoleBinding's subject, and the proof's block 5 `verify` and `expect_output` check those three values. No local kind cluster was started; the hosted run is the evidence.

## Editorial-4 findings on Grok's last page

| Finding | Disposition |
| --- | --- |
| M1 Task 4 `policyTypes` | The prompt now asks what replacing `Ingress` with `Egress` would change. The teaching states the network-policies page's default: with no `policyTypes`, `Ingress` is always set and `Egress` only when the policy has egress rules. The answer says the swapped file has the same selector and `policyTypes` as the documented default-deny egress example (no egress for selected pods, ingress isolation unchanged, DNS blocked), and that deleting the field would not lift ingress isolation. The solution checks the stored `policyTypes` (`Ingress`), the Role rule (`get list/pods`) and the RoleBinding subject (`ServiceAccount/dso-reader`) with JSONPath; the proof checks the same three values. The default-deny egress example is not taught before Task 4, so the prompt does not leak its answer. |
| M2 Diagram 2 | Corrected, not cut. The diagram now branches on the object applied: a bare Pod goes to "Was the Pod stored?"; a Deployment can be stored while enforce checks the Pods its controller creates, so only that branch reads the ReplicaSet and events. A stored Pod goes to a Pending node, and only after that to observing syscalls once a container runs. After editorial 1 the nodes read "Pending: waiting to be scheduled or downloading images" and "Once a container runs, a runtime detector can observe its syscalls" (see "Diagrams"). The Task 3 advice repeats the Pending point where the learner needs it. |
| M3 repetition | Each cited fact is stated once in teaching. Removed: the second additive sentence, the second no-controller sentence (the prediction answer now gives the reason in other words), the SLSA L1–L3 line before and after the table, the baseline-label repeat in the Task 1 solution, every repeated "Policy violations cause the Pod to be rejected", the repeated moved-tag advice in Q1 and the repeated `cluster-admin` advice in Q4. Q5's advice now speaks to its own case (read the object back instead of trusting an open connection). The tool advice no longer re-lists every row: it routes by the question asked. The final page has 19 `**Lesson advice.**` blocks plus the Common Mistakes advice column (Grok's last page had 20 blocks): 18 after this repair, and one more introducing the risk map after editorial 1. Each says something the neighbouring prose does not. |
| Nit 1 Task 2 hint | Points to the paragraph under the mode table. |
| Nit 2 the floating boxes of Grok's sixth diagram, and the Kyverno row | The Kyverno row now carries "using admission controls and background scans". The floating boxes now sit in the tool-phases diagram's groups; their old diagram slot holds a new `policyTypes` flow (see "Diagrams"). |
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
| Pod Security Standards and Admission | Kept | Kept. The Module 1.2 bridge sentence was cut (Prerequisites already link it). The placement advice that restated the opening answer was cut. After editorial 1, a paragraph on Deployments, ReplicaSets and the Pending phase precedes the admission diagram. | None removed; Debug gains the Pending state. |
| Secrets and RBAC | Kept | Adds the good-practices page's repository rule (a checked-in base64 manifest is readable by everyone who can read it), a prediction on it, a mistake row and a Q7 step. RBAC is introduced from the Kubernetes runtime-access paragraph and the RBAC definition. | Outcome 2 gains the repository case. |
| NetworkPolicy | Kept | Adds the `policyTypes` paragraph and default, the egress isolation sentence (after editorial 1) and the `policyTypes` diagram; the duplicate sentences are gone. | Task 4 becomes predictable from the teaching. |
| Tool table | Kept | Kept, with a verify-before-relying line; advice routes by question. After editorial 1 the risk map follows it under "Matching a risk to its check". | None. |
| Module 1.3 bridge sentence | Present | Cut (Prerequisites link it). | None. |

## Diagrams

Main has six Mermaid diagrams; Grok's last page has six; this page has six. None was deleted. In the final page's order:

1. Lifecycle, under "Security across the delivery lifecycle" (was Grok's image-admission-Secrets-runtime chain; main's first diagram is the traditional-versus-DevSecOps flow): the four Kubernetes phases, in the phase table's words.
2. Admission, under "Deploy: Pod Security Admission": branches on the object applied (editorial 4, M2). It follows a paragraph on Deployments, ReplicaSets and the Pending phase (editorial 1, M1); its stored-Pod nodes read "Pending: waiting to be scheduled or downloading images" and "Once a container runs, a runtime detector can observe its syscalls".
3. Secrets, under "Runtime: Secrets and access": one node per fact, adding the repository node; no duplicate base64 and etcd nodes.
4. `policyTypes`, under "Runtime: NetworkPolicy" (new; it takes the slot of Grok's floating-boxes diagram): which direction is isolated for Ingress, Egress or no list, and the no-controller rule. The egress sentence above it was added after editorial 1.
5. Tool phases, after the tool table: tools grouped by before deploy, at admission and while running, with Kubescape's span drawn across them; Grok's floating admission boxes now sit in these groups.
6. Risk map ("What are you checking?"), under "Matching a risk to its check" after the tool table: Grok's fourth diagram, its NetworkPolicy node reworded, moved there after editorial 1 so its Falco node follows the table row that introduces Falco.

## CLASS-FIRST census

| Class | Members (page) | Disposition |
| --- | --- | --- |
| A quiz, task or teaching answer that states a Kubernetes default | pull policy defaults (image identity, moved-tag answer, Q1); `allowPrivilegeEscalation` unset is true (restricted list, Q2); pods non-isolated by default; `policyTypes` default (NetworkPolicy prose, the `policyTypes` diagram, Task 4 answer); Secrets unencrypted by default (Secrets, Diagram 3, Q3); omitted tag is `latest` (image identity, mistakes) | Each checked against its captured sentence; the only wrong one (Grok's Task 4 answer) is replaced. |
| A diagram edge or sentence that equates a stored Pod with a running process | The admission diagram; Task 3 advice; the risk map "after the Pod is running"; the tool-phases diagram "While a process runs" | Diagram 2 and Task 3 now name the Pending state; the other two speak of a running process, not a stored Pod. |
| A ReplicaSet read offered for every missing Pod | The admission diagram; Deployment advice; Task 2; Task 3 advice; mistakes row | Each is scoped to a Deployment. |
| A diagram node that names a concept or tool before the prose teaches it (editorial 1, M1) | The lifecycle diagram's "chain of trust"; the admission diagram's ReplicaSet, Pending and Falco; the `policyTypes` diagram's egress node; the risk map's Falco node; the other two diagrams | The lifecycle diagram now uses the table's "digital certificates"; a Deployment, ReplicaSet and Pending paragraph (linking the Deployments and Pod lifecycle pages) and the Deployment advice now precede the admission diagram, which names a runtime detector; the egress isolation sentence is in the NetworkPolicy prose; the risk map moved after the tool table. The Secrets and tool-phase diagrams follow their prose already. |
| A repeated fact | Every sentence over 30 characters appearing twice (script over the page outside fences) | Remaining repeats: the ClusterRoleBinding sentence in teaching and the Q4 answer (feedback on a quiz item) and "The README calls it a CNCF incubating project" in two table rows. |
| An assessment that names or leaks its answer | Six predictions, seven quiz items, four tasks, transfer card | Task 4's swapped-file answer (default-deny egress) is not taught before the task; hints name what to read, not the result. |

## Editorial 1 on this page

[Editorial 1](2026-12-09-modern-devops-module-1.6-prep2-editorial-1.md) (Gemini 4 Neon High, head `921f72680ff1b3fdd5497fe0a0f0f633bf33954f`): NEEDS_CHANGES, module 33/40 with D6 3, lab 22/25, guidance 21 APPROVE and 4 NIT (G005, G007, G012, G015).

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
| N7 premise excerpts | G005 P1 now quotes the hashes sentence and G007 gains the Pending and ReplicaSet premises. G012 P8 was replaced rather than extended at this step; editorial 2 noted it, and the review-round-1 reseed adds the hardening sentence back as P9 (see below). |

## Editorial 2 on this page

[Editorial 2](2026-12-09-modern-devops-module-1.6-prep2-editorial-2.md) (Gemini 4 Neon High, head `6c9f403ccede268669bfdad6ca23e9c915d28c22`): PASS, module 34/40 (every dimension at least 4), lab 22/25, clauses 1–5 PASS, guidance 24 APPROVE and 1 NIT (G012), no material finding. Nits: N1 G012 premise excerpts are now fuller (P1 quotes Trivy's whole target list, P9 restores Kubescape's hardening sentence); N2 premise casing now follows the source ("enforce mode", "Provenance"); N3 (the runtime detector is first named inside the opening answer) is kept, because the opening answer and the admission diagram use the same words.

## Review of record, round 1

Gemini 4 Neon High (Google, native AGY; resolver pick at risk medium), task `turn-kd-39-md16prep2-rv1`, head `6c9f403ccede268669bfdad6ca23e9c915d28c22`: CHANGES_REQUESTED, recorded on the PR. AC-R1 to AC-R4 passed; AC-R5 failed on two record findings.

| Finding | Disposition |
| --- | --- |
| F1 (P2) editorial-1 guidance counts | Fixed: 21 APPROVE and 4 NIT in the editorial-1 record header and in this record. |
| F2 (P2) this record described pre-editorial-1 bytes | Fixed: the M2 row, the advice-block count, the Nit 2 row, the "Diagrams" list and the CLASS-FIRST rows now describe the final page by section and order instead of by stale numbers. Class census: every sentence in this record about the page or another record was rechecked against the final bytes; the Next Module sentence was also wrong (the hub has no link after Module 1.6) and is fixed. |
| F3 (P3) the GitHub blob capture of `CHANGELOG-1.37.md` holds only navigation text | Fixed on the page, not only in the seed: a raw capture of that file at tag v1.37.3 begins with the v1.37.2 entry, so no candidate states a v1.37.3 changelog entry (the class the Modern DevOps 1.2 round refused). The kubectl link in the lab tool line and the Sources line now point to the v1.37.3 release page, which the seed already captured; the changelog candidate is gone from the seed. Editorial 3 then scored the changed bytes (below). |

## Editorial 3 on this page

[Editorial 3](2026-12-09-modern-devops-module-1.6-prep2-editorial-3.md) (Gemini 4 Neon High, head `9863ab7959853ee1ac1b83255cf0c4dd6c64052f`, page SHA-256 `2c4090baf36d1b07a95ef41d1c943122d64dae8b68d2b6b2b8c2ef44d9da6dbf`), the confirmation call after review round 1 changed two page links: PASS, module 34/40 (every dimension at least 4), lab 22/25, clauses 1–5 PASS, guidance 25 APPROVE, no material finding. Its one nit (the runtime detector is first named inside the opening answer) is the editorial-2 N3 nit, kept for the same reason. The guidance editorial record for the receipt, [2026-12-09-modern-devops-module-1.6-guidance-editorial.json](2026-12-09-modern-devops-module-1.6-guidance-editorial.json), lists the 25 claim IDs it approved at that page digest. The page bytes have not changed since.

## Review of record, round 2

Gemini 4 Neon High (Google, native AGY; resolver pick), task `turn-kd-39-md16prep2-rv2`, head `9863ab7959853ee1ac1b83255cf0c4dd6c64052f`: CHANGES_REQUESTED, recorded on the PR. F1, F2 and F3 resolved.

| Finding | Disposition |
| --- | --- |
| F4 (P2) two records named editorial 3 before its record was on the branch | Fixed: the editorial-3 record is committed verbatim, and both sentences now cite its verdict. Class census: every record sentence that names a result was checked against a committed file or the PR body; no other member. |

Planned claim inventory, author-side: see the guidance record and the PR body for counts, the packet digest and the batch plan.
