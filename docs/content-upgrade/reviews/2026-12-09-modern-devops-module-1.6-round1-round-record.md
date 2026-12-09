# Modern DevOps 1.6 Security Practices (DevSecOps) source verification round 1

The source receipt refused with `claim_verdict`. First refusal: claim MD16-C007 is not SUPPORTED (UNSUPPORTED). Of 166 claims, 134 were supported, 16 unsupported and 16 contradicted. Of 139 judged guidance premises, 127 were supported, 8 unsupported and 4 contradicted. Batch 1 found 0 material omissions. [Combined verdicts](2026-12-09-modern-devops-module-1.6-round1-source-verdicts.json)

## Frozen inputs

The lesson and seed were prepared in [PR #4592](https://github.com/kube-dojo/kube-dojo.github.io/pull/4592) and landed at `52b23b7701b30883746a1a3bc65ae760890136b8`. Claude Opus 5.5 (Anthropic) wrote the lesson and the seed, taking over an earlier Grok draft. The 887-line lesson has Git blob `c49b91a3e2ce33e3f174e3124f5fe0c8c3802368` and SHA-256 `2c4090baf36d1b07a95ef41d1c943122d64dae8b68d2b6b2b8c2ef44d9da6dbf`. The canonical seed SHA-256 is `eb1375d37c4e520db56861f171e5d362dea61d18b1dff2265258ff7fc4684a1c`: 166 claims (153 external, 7 internal, 6 mixed; 25 of them advice) and 61 sources, 51 of them upstream captures. Both are unchanged on main at `6fe542e9a5716503d85be7aed3f83434c7a720bd`. [Lesson](../../../src/content/docs/prerequisites/modern-devops/module-1.6-devsecops.md) · [Canonical seed](../../citation-seeds/prerequisites-modern-devops-module-1.6-devsecops.json) · [Source repair record](2026-12-09-modern-devops-module-1.6-source-repair.md)

Main's `build_source_receipt packet` rebuilt the archived preparation packet byte for byte: both have SHA-256 `9012d977a36d2a37723cd17b6020168121883f03d34e6438a940e898fdbaa4d1`. The builder's fourteen reduced packets (thirteen of 12 claims and one of 10) match the preparation's batch plan claim for claim and cover all 166 claims; batch 1 carried the whole-page census of the other 154. All batches used one unpublished pin, `844e37474d775f4e0eca231f167139ac1a882c61`, which holds only the reduced packets. The builder's `verify_retained` rebuilt all 51 upstream sources from the retained raw captures with their original metadata and matched the seed. One source, the Docker `system info` reference, carries a redaction; it was re-derived with the pinned Fleet scanner and matched. [Source receipt procedure](../source-receipt-procedure.md)

## Editorial, lab and deployment

The committed guidance editorial record binds these page bytes (`sha256:2c4090ba…`): Gemini 4 Neon High (Google), task `turn-kd-39-md16prep2-ed3`, approved all 25 advice claims; that editorial scored the lesson 34/40 and the exercise 22/25. It was passed to `receipt`, which refused on verdicts before guidance approval mattered. No new editorial record is built in this round. [Guidance editorial record](2026-12-09-modern-devops-module-1.6-guidance-editorial.json) · [Editorial 3](2026-12-09-modern-devops-module-1.6-prep2-editorial-3.md)

The lab proof `scripts/labs/proofs/md-1.6-devsecops.json` (SHA-256 `87de4841b6600f3b2c7b8a12423e57703ef4520f1ea44a859f00cd24286e35ac`) binds to the page digest under main's `lab_proof.py check` and requires 6 Bash blocks of `## Hands-On Exercise`. The hosted run on the preparation head passed ([run 48274082890](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48274082890), head `cb8b96d01158a2f86dd3c1046ea6b12422dbdde2`). The main-push run on the preparation merge also passed: [run 48278951215](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48278951215), job `148216056985` (Lab proofs on kind), head `52b23b7701b30883746a1a3bc65ae760890136b8`, conclusion `success`. The seed has no `lab_run` claim, and no judgment in this round rests on observed exercise output; the exercise findings below concern what the shown commands do in a learner's shell.

The live lesson returned HTTP 200 at `2026-12-09T10:39:37.798080+00:00` from the active successful Pages deployment at head `6d702eb4b9d99331cb719082ddcd5b71be5200a9`, which serves the same lesson bytes. All 4 checks passed: the title, the hypothetical scenario's opening, the Task 3 heading and the next-module link. The HTML SHA-256 is `ed0fcd9e76a50b3801c2e89ba90d7e6ca289d4902b35a208689a06a360196e2b`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48280435030) · [Deployed smoke](2026-12-09-modern-devops-module-1.6-round1-deployed-smoke.json)

## Validated batches

All accepted replies came from GPT-6.2 Sol (OpenAI) on Codex at high effort, read-only, the one verifier identity of the round, as each dispatch record attests. OpenAI is outside the author's family. At most two batches ran at once, every launch went out below a 1-minute load of 16 (highest 15.84), and the inbox had no pending message before any launch. Every prompt said to read each snapshot digest from the packet field, to quote within one source line, to keep rationales to at most 80 words and to reply with the JSON object only. The runner checked the task ID, nonce, pin, attested model, packet binding and claim coverage with the builder's own reply checks, and every supplied citation, including those on negative judgments and premises: a candidate URI of that claim, its exact snapshot digest and a literal quote within one source line and one unredacted stretch.

| Batch | Task | Run nonce | Seconds | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-40-md16r1-b01b` | `a65fdbdb4f584d98a5f7f8fac63c1b16` | 305.832 | 9 | 3 | 0 | 0 |
| 2 | `turn-kd-40-md16r1-b02a` | `39f3c409ffc14227a601c9677bdc6771` | 327.724 | 9 | 2 | 1 | 0 |
| 3 | `turn-kd-40-md16r1-b03b` | `428c7faff90e4eb4b38115db38a38bd2` | 248.491 | 11 | 1 | 0 | 0 |
| 4 | `turn-kd-40-md16r1-b04a` | `7237e3ccbc72469da4cef3e9f54851fd` | 250.127 | 10 | 2 | 0 | 0 |
| 5 | `turn-kd-40-md16r1-b05a` | `ace43cadd2c24513ab2c20ff4a738e59` | 444.7 | 11 | 0 | 1 | 0 |
| 6 | `turn-kd-40-md16r1-b06a` | `c532d99d6c474647bea5c62e0e07505e` | 251.086 | 8 | 1 | 3 | 0 |
| 7 | `turn-kd-40-md16r1-b07a` | `4ce31fba29e343e49822b942cc35a6c0` | 251.911 | 10 | 1 | 1 | 0 |
| 8 | `turn-kd-40-md16r1-b08a` | `752cf1c9bfbd40e9996efe0e82f2c8de` | 235.662 | 12 | 0 | 0 | 0 |
| 9 | `turn-kd-40-md16r1-b09a` | `2bebbf57ad78405b87a1d4f479ad03cb` | 314.259 | 9 | 2 | 1 | 0 |
| 10 | `turn-kd-40-md16r1-b10a` | `de2b27949279456082c4c7bce0e9eeaf` | 279.031 | 6 | 0 | 6 | 0 |
| 11 | `turn-kd-40-md16r1-b11a` | `2ae29b662c3e4674a0efe8144193a4e4` | 361.502 | 8 | 1 | 3 | 0 |
| 12 | `turn-kd-40-md16r1-b12c` | `36043904a95d47c5a81b1c44a70c0ce9` | 385.507 | 9 | 3 | 0 | 0 |
| 13 | `turn-kd-40-md16r1-b13a` | `34243572d5bd4766b7a13bdc46ec5bf9` | 114.052 | 12 | 0 | 0 | 0 |
| 14 | `turn-kd-40-md16r1-b14a` | `82a6a7fa05d54b6b8b42c3123b1cc274` | 100.832 | 10 | 0 | 0 | 0 |


Four attempts were refused and rerun as new attempts; none entered the merge:

| Attempt | Task | Run nonce | Refusal | Cause |
| --- | --- | --- | --- | --- |
| Batch 1 a | `turn-kd-40-md16r1-b01a` | `986780c821004eba8fc59f007aa431b0` | `reply_too_long` | 31,149 bytes, mostly `additional_sources` citations |
| Batch 3 a | `turn-kd-40-md16r1-b03a` | `5c66c08fffbc41f2a3b338043eb7e2f6` | `reply_too_long` | 28,774 bytes, same cause |
| Batch 12 a | `turn-kd-40-md16r1-b12a` | `65ed7906af2648179dc1ac435d6886d6` | `guidance_premise_evidence` | the MD16-G024 premise I2 quote crossed a `[redacted:…]` marker and added an ellipsis |
| Batch 12 b | `turn-kd-40-md16r1-b12b` | `2732c66efd9546cbb8e2ff001953ba14` | `reply_too_long` | 27,010 bytes; MD16-G023 alone carried 13 premises in total (6 added) |

After the first two, the prompt gained a hard length budget (fewest sources, short quotes and locators); after batch 12 a, a rule never to quote across a redaction marker; after batch 12 b, a rule to group closely related implied premises while judging every material assertion. Each later attempt used the prompt as it stood at launch. Three launch tries were refused by a release hold and retried; they produced no attempt.

The refused attempts are not counted. Compared with its accepted rerun, each one differs as follows:
- **Claim verdicts and verifier classes:** these match in every pair but one. Batch 12 a judged MD16-G024 UNSUPPORTED on an added premise that the Docker `inspect` `.Id` template returns the node container's ID; batches 12 b and 12 c judged it SUPPORTED. The accepted batch 12 c also finds, under MD16-C112, that the Docker `inspect` capture omits the `.Id` key. Section 3 adjudication is not available on a first-round packet: `batch --adjudicate MD16-G024` exited 1 with `refused: adjudication requires a fix-round packet built with --prior-verdicts`. The fix round should pass `--reverify MD16-G024`.
- **Wording and citations:** no claim rationale is identical in any pair. Claims whose cited URI and quote sets are identical (locators not compared): 0 of 12 for 1 a and 1 b, 1 for 3 a and 3 b, 7 for 12 a and 12 c, and 5 for 12 b and 12 c.
- **Added premises:** every rerun rewords and regroups them; the author premises are the same in each attempt. Counts below are total premises, with added premises in brackets. MD16-G001: 8 (4) in 1 a, 7 (3) in 1 b. MD16-G005: 6 (3) in 3 a, 5 (2) in 3 b. MD16-G023: 14 (7) in 12 a, 13 (6) in 12 b, 10 (3) in 12 c (12 c ran after the grouping rule). MD16-G024: 9 (4), 9 (4) and 8 (3).
- **Negative premises:** the total per claim is unchanged in each pair except MD16-G024 (1 in 12 a, 0 in 12 b and 12 c). In batch 3, MD16-G004's two implied assertions keep their verdicts under swapped IDs and new wording.
- **Omissions:** batch 1 a reported one omission, at page line 253: the advice assumes no other authorization grant gives the pipeline identity more permissions. Batch 1 b reported none, and the same gap appears in the accepted MD16-G009 findings.

The combined verdicts have SHA-256 `c9d1e6c85811814f3091031ab756fd34f3cd42f82205a41c64135df1cbf191d5`. `merge-batches` accepted the OpenAI verifier as independent of the Anthropic author. The verifier confirmed 23 of the 25 advice claims as advice and judged two as factual: MD16-G007 (supported) and the snapshot diagram MD16-G012 (unsupported), because neither carries an advice label. It judged all 84 author premises of the confirmed advice and added 55 implied premises. One negative premise is the author's (MD16-G004.P2); the other 11 are added ones.

## Receipt

`receipt`, given the 14 accepted attempts, the retained captures and the committed guidance editorial record, exited 1 with `{"status": "claim_verdict", "retryable": false, "detail": "claim MD16-C007 is not SUPPORTED (UNSUPPORTED)"}`. No receipt file was written, so there is no ledger `check` and no LEAD ACCEPT request in this round.

## Finding classes

| Class | Meaning | Members | Smallest fix |
| --- | --- | --- | --- |
| Pod Security level rule outside the admission candidate | The claim or premise needs the Pod Security Standards rule that a privileged container violates the Baseline (and Restricted) level, but its only candidate is the admission page, which leaves each level's requirements to the Standards. `MD16-G018` also fails on its late-scan premise. | `MD16-C040`, `MD16-C041`, `MD16-G001`, `MD16-G001.I1`, `MD16-G018`, `MD16-G018.I1` | Add the already-seeded Pod Security Standards page as a candidate of these claims, beside the admission page that names the exemptions. `MD16-G018` also needs its late-scan premise fixed (`MD16-G018.I3`, runtime class below). |
| Image pull rule stated without its condition | The page states when the kubelet pulls an image without the guide's conditions: a digest reference with no policy defaults to `IfNotPresent`, every launch pulls only under `Always`, and a local image can still need a pull for credential verification. It also says a moved tag causes no restart, which the guide does not state. | `MD16-C021`, `MD16-G004`, `MD16-G004.P2`, `MD16-G004.I1` | In `MD16-C021`, add the digest default (`IfNotPresent`) to the omitted-tag rule and the credential-verification exception to the local-copy rule. In `MD16-G004`, tie the pull at every launch to `Always`, and drop the restart sentence or bind a captured source that states it. |
| RBAC reach beyond the Role | The advice says a leaked pipeline credential can do only what its Role names. Default discovery permissions, other bindings and authorizers, and escalation-capable grants can give it more. | `MD16-G009`, `MD16-G009.I2`, `MD16-G009.I4` | Say the Role limits what this binding grants; that the account still holds default discovery permissions and anything other bindings or authorizers grant; and that the Role must not include escalation-capable permissions (the seeded RBAC page's privilege-escalation section). Drop "can do only those things". |
| NetworkPolicy isolation stated too absolutely | The egress text and diagram say an isolated Pod sends only what egress rules allow, though the guide also allows a Pod's traffic to its own node; the Task 4 hint applies the unspecified-`policyTypes` default to a direction that an explicit list leaves out. | `MD16-C051`, `MD16-C053`, `MD16-C105` | Add the own-node exception to the egress sentence (`MD16-C051`) and the egress diagram branch (`MD16-C053`). Reword the hint (`MD16-C105`): an explicit list isolates only the directions it names, and the default applies only when `policyTypes` is unspecified. |
| Risk tied to a control or phase the source places elsewhere | The page links a risk to a control or phase the source assigns differently: narrowing list access offered as the stop for unencrypted storage, NetworkPolicy drawn under Runtime while the source lists it under networking and security, and a risk map that claims every lesson risk but has no encryption-at-rest check. `MD16-G011` also fails on its Falco process-launch premise. | `MD16-C010`, `MD16-C018`, `MD16-G011`, `MD16-G011.I4` | Make the scenario question (`MD16-C010`) ask which check stops API list exposure, and name encryption at rest as the separate storage control. Move NetworkPolicy out of the diagram's Runtime node (`MD16-C018`) to the place the source uses. In `MD16-G011`, add an encryption-at-rest row or limit the map to the scenario's three risks, and fix `MD16-G011.I3` (runtime class below). |
| Runtime and late-phase detection without a stating source | The page says what a later-phase or running-cluster check can see (a problem earlier checks miss, a process launch, a vulnerability in a deployed component) or puts Trivy's Kubernetes target before deploy; the candidates do not state it, or the Trivy README shows a scan of an existing cluster. `MD16-G012` was judged factual because the diagram has no advice label. | `MD16-G002`, `MD16-G002.I1`, `MD16-G011.I3`, `MD16-G012`, `MD16-G018.I3` | `MD16-G002`: bind a captured statement that a runtime check sees behaviour earlier phases cannot, or drop that clause. `MD16-G011.I3`: reword the map's runtime item to an event the pinned Falco README names (syscalls), or capture a pinned Falco rules source that names process spawning. `MD16-G012`: move Trivy's Kubernetes target out of the before-deploy group. `MD16-G018.I3`: add the seeded Trivy README as a candidate and limit the late-scan clause to what it states (Kubernetes as a scan target, a `trivy k8s` cluster scan, known vulnerabilities as a scanner), or drop the late-scan clause. |
| Gatekeeper admission timing not in the pinned README | The page places Gatekeeper's checks at admission; the pinned Gatekeeper README describes constraints and policy CRDs without saying when they are evaluated. | `MD16-C111`, `MD16-G023`, `MD16-G023.I3` | Capture a pinned Gatekeeper source that states its admission-webhook role and add it as a candidate of these claims, or describe Gatekeeper only as the README does. |
| Exercise checks continue after a failed check | In a pasted default Bash session a failed check prints its message and the block runs on to its success line; a failed Pod lookup with empty output counts as absence, any ReplicaSet in the namespace satisfies the check, and the reads after a timed-out wait still run. | `MD16-C092`, `MD16-C093`, `MD16-C097`, `MD16-C098`, `MD16-C102`, `MD16-C107` | Make each verification block fail closed: test the Pod lookup's exit status apart from its output, select the Deployment's own ReplicaSet, stop the block at the first failed check (and the wait loop without a final sleep) so the success line prints only when every check passed, then describe that behaviour in `MD16-C093` and `MD16-C098` and rerun the lab proof on the changed blocks. |
| Exercise prose that the commands or shell contradict | The text describing setup, verification or retry says something the commands or the shell do not do: you pass the namespace on each command, the verification reads events and then checks Pods, and a fresh terminal clears an environment override. The ReplicaSet query `MD16-C096` describes also accepts any ReplicaSet in the namespace. | `MD16-C087`, `MD16-C096`, `MD16-G019`, `MD16-G019.I2` | `MD16-C087`: say the namespace comes from each manifest or from the command's argument. `MD16-C096`: describe the real order (a Pod check before each ReplicaSet check, the events read after the loop) and select the Deployment's own ReplicaSet. `MD16-G019`: tell the learner to unset `DOCKER_HOST` and select a local context before starting again. |
| Tool output or image content with no captured source | An exercise statement relies on an exact tool output, template field, flag or image content that no candidate states: kind's version output, the Docker fields the guards read (including `.Id`), `kind delete cluster` with `--kubeconfig`, `sleep` in the pinned nginx image and its default command. `MD16-C088` also lets Setup succeed when the first namespace creation fails. | `MD16-C088`, `MD16-C101`, `MD16-C112` | For each dependency, bind a captured source that states it (capture one where the seeded captures lack it), or replace it with a documented check that keeps the same protection; never drop a guard. This covers kind's version output (`MD16-C088`); the local Docker endpoint check (`MD16-C088`); the recorded daemon ID and node container `.Id` checks that stop cleanup on a different daemon or node (`MD16-C088`, `MD16-C112`); and `--kubeconfig` on the cluster deletion, which confines kind's kubeconfig edits to the lab file, while `--name` selects the cluster to delete (`MD16-C112`). For `MD16-C101`, bind a source for the pinned image's contents and default command (its Dockerfile at the tag), or drop the default-server sentence and run a command a capture shows the image provides. `MD16-C088` also needs Setup to stop when either namespace creation fails. |
| Version claim without release evidence | The outcome says the work uses the Kubernetes v1.37 documentation, but the RBAC page capture carries no release identifier and the repository pin names the exam target. | `MD16-C007` | Drop the version from the outcome, or capture a version-bound v1.37 RBAC documentation page and cite it; the seeded v1.37.3 RBAC API types file dates a source file, not the documentation page. |
| Unlabelled instruction | An imperative sentence in the snapshot introduction is not labelled as lesson advice, and no candidate states it. | `MD16-C059` | Label the release-check sentence as lesson advice with its premise, or reword it as a statement of the table's date. |
| Sealed Secrets decryption exception omitted | The row says nobody but the target cluster's controller can decrypt a SealedSecret; the README's recovery section documents offline decryption with a backed-up sealing private key. | `MD16-C066` | Add the backed-up private key exception, for example: only a holder of the controller's sealing private key can decrypt it. |

The thirteen classes cover all 32 negative claims and all 12 negative premises. Eight negative claims are advice judged as advice (MD16-G001, MD16-G002, MD16-G004, MD16-G009, MD16-G011, MD16-G018, MD16-G019 and MD16-G023); the other 24, including MD16-G012, were judged factual.

## Verifier findings

The blockquotes retain the verifier's rationales verbatim.

### MD16-C007, UNSUPPORTED

Version claim without release evidence. Page line 19.

> The references document all three controls. Admission identifies v1.37 and NetworkPolicy discusses it. The RBAC capture's version remains unverified because it has no release identifier and the internal pin specifies an exam target.

### MD16-C010, UNSUPPORTED

Risk tied to a control or phase the source places elsewhere. Page line 25.

> The sources document the three observations. The closing question implies that narrowing list access addresses unencrypted storage. The Secrets guide assigns list restrictions to API exposure and encryption at rest to storage.

### MD16-G001, UNSUPPORTED

Pod Security level rule outside the admission candidate. Page line 29.

> The page explicitly labels this as advice. Rejection depends on the selected enforce level prohibiting privileged Pods. That premise remains unverified in this claim's candidates.

### MD16-G001.I1, UNSUPPORTED

Pod Security level rule outside the admission candidate. Page line 29 (claim MD16-G001). Added premise: This Pod creation request is subject to a namespace enforce level that disallows privileged containers, with no applicable exemption.

> The admission page lists selectable levels and exemptions and refers readers to the Standards for level-specific requirements.

### MD16-C018, UNSUPPORTED

Risk tied to a control or phase the source places elsewhere. Page lines 49–52.

> The source supports the phase order and the controls for development, distribution, deployment, and runtime access, compute, and storage. It presents NetworkPolicy under Networking and security, leaving the diagram's assignment of NetworkPolicy to Runtime unverified.

### MD16-G002, UNSUPPORTED

Runtime and late-phase detection without a stating source. Page line 55.

> The glossaries support earlier checks, ongoing testing, and actionable policy feedback. They leave unresolved the premise that some problems are observable only in later phases.

### MD16-G002.I1, UNSUPPORTED

Runtime and late-phase detection without a stating source. Page line 55 (claim MD16-G002). Added premise: Some security problems cannot be observed by earlier-phase checks and become observable in later phases.

> The glossary discusses late discovery, leaving the asserted difference in what earlier and later checks can observe unverified.

### MD16-C021, CONTRADICTED

Image pull rule stated without its condition. Page line 69.

> When the policy is omitted, the digest-specific default is IfNotPresent even for a tagless digest reference. The claim's local-presence rule is also too broad because the same source documents credential-verification cases that require pulling an image again even when it is present.

### MD16-G004, UNSUPPORTED

Image pull rule stated without its condition. Page line 77.

> The guide supports pinning and describes when Kubernetes checks for pulls. The every-launch premise omits the Always condition, and the captured guide leaves the restart assertion unstated.

### MD16-G004.P2, CONTRADICTED

Image pull rule stated without its condition. Page line 77 (claim MD16-G004). Author premise: every time the kubelet launches a container, the kubelet requests the container runtime to pull the image.

> Every launch requests a pull under Always, while IfNotPresent skips the pull when the image is already local.

### MD16-G004.I1, UNSUPPORTED

Image pull rule stated without its condition. Page line 77 (claim MD16-G004). Added premise: Moving a registry tag alone does not trigger a restart or an image pull for the running workload.

> The guide describes mixed versions following a registry tag change and leaves restart behavior unstated.

### MD16-C040, UNSUPPORTED

Pod Security level rule outside the admission candidate. Page line 173.

> The captured source supports the Baseline enforce label and establishes that enforce checks the resulting Pods. The question presupposes that setting privileged to true violates Baseline, and the capture refers readers elsewhere for the requirements of each level.

### MD16-C041, UNSUPPORTED

Pod Security level rule outside the admission candidate. Page line 177.

> The capture establishes that enforce applies to the resulting Pods and that audit and warn apply to workload resources. Rejection of these particular Pods requires the Baseline rule for privileged containers, which the captured admission page leaves to the Pod Security Standards.

### MD16-G009, CONTRADICTED

RBAC reach beyond the Role. Page line 253.

> A dedicated account and narrow grants follow the reference’s guidance. A stolen credential can still use default discovery permissions and any other effective grants.

### MD16-G009.I2, CONTRADICTED

RBAC reach beyond the Role. Page line 253 (claim MD16-G009). Added premise: A dedicated account with a narrow Role and no direct cluster-admin binding has no other effective API grants.

> Default discovery and parallel authorizers can grant access outside the Role.

### MD16-G009.I4, UNSUPPORTED

RBAC reach beyond the Role. Page line 253 (claim MD16-G009). Added premise: The pipeline’s permitted actions cannot themselves be used to acquire broader privileges.

> The pipeline’s grants are unspecified. The reference shows how some permissions can lead to wider access.

### MD16-C051, CONTRADICTED

NetworkPolicy isolation stated too absolutely. Page line 259.

> Lines 30–55 support independent directional isolation, the selection criteria and additive rules. The egress sentence makes rule matches exhaustive, but the same guide also allows traffic from a Pod to its own node.

### MD16-C053, CONTRADICTED

NetworkPolicy isolation stated too absolutely. Page lines 264–271.

> The guide supports the selection, defaulting and plugin branches. The egress branch wrongly makes egress rule matches exhaustive because traffic to the resident node remains allowed.

### MD16-G011, CONTRADICTED

Risk tied to a control or phase the source places elsewhere. Page lines 335–349.

> The label is explicit and all eight author premises have support. The map leaves out risks taught elsewhere in the lesson, including unencrypted Secret storage in etcd, and the Falco snapshot supports syscall observation without establishing process-start coverage.

### MD16-G011.I3, UNSUPPORTED

Runtime and late-phase detection without a stating source. Page lines 335–349 (claim MD16-G011). Added premise: Falco can observe a process launch in an already-running Pod.

> The pinned README describes rule-based syscall observation without specifying process-start events or the rules needed to observe them.

### MD16-G011.I4, CONTRADICTED

Risk tied to a control or phase the source places elsewhere. Page lines 335–349 (claim MD16-G011). Added premise: The map includes a corresponding check for each risk covered in the lesson.

> Page lines 198 and 208 cover unencrypted storage in etcd, and the map gives no encryption-at-rest check.

### MD16-C059, UNSUPPORTED

Unlabelled instruction. Page line 301.

> The preparation record supports the retrieval date, peer examples and separate exercise pins. No listed candidate states the unlabelled instruction to verify every project's current release before relying on a row.

### MD16-C066, CONTRADICTED

Sealed Secrets decryption exception omitted. Page line 311.

> The README describes public storage and normal controller decryption. Its recovery section explicitly documents offline decryption with a backed-up sealing private key, an exception to the row's claim that nobody else can recover the Secret.

### MD16-G012, UNSUPPORTED

Runtime and late-phase detection without a stating source. Page lines 314–328.

> The diagram has no advice label. It groups Trivy's Kubernetes target under pre-deployment artifact inspection, while the README lists Kubernetes as a target and illustrates scanning an existing cluster.

### MD16-G018, UNSUPPORTED

Pod Security level rule outside the admission candidate. Page line 420.

> The captured sources establish early checks and continued runtime controls. The privileged-container restriction for the selected policy level and the coverage of the proposed late scan remain unverified.

### MD16-G018.I1, UNSUPPORTED

Pod Security level rule outside the admission candidate. Page line 420 (claim MD16-G018). Added premise: An incoming non-exempt Pod requesting a privileged container violates the baseline and restricted Pod Security levels.

> The admission capture names the levels and refers elsewhere for their field restrictions.

### MD16-G018.I3, UNSUPPORTED

Runtime and late-phase detection without a stating source. Page line 420 (claim MD16-G018). Added premise: Scanning the running cluster after release can detect vulnerabilities in deployed components.

> The captured Kubernetes guidance discusses runtime monitoring generally and assigns artifact vulnerability scanning to distribution.

### MD16-C087, CONTRADICTED

Exercise prose that the commands or shell contradict. Page line 434.

> The wrapper passes a kubeconfig and context. Several apply calls take the namespace from the manifest, for example page lines 511 and 522, and kubectl create namespace takes the new namespace as a resource name.

### MD16-C088, UNSUPPORTED

Tool output or image content with no captured source. Page lines 441–480.

> The captures document the kind options and kubectl's client-version output. The exact kind version output and the Docker inspect field and format required by the guards remain unverified. Setup can also return success if the first namespace creation fails and the second succeeds.

### MD16-G019, CONTRADICTED

Exercise prose that the commands or shell contradict. Page line 485.

> The retry instructions leave out Docker environment overrides. Setup rejects any set DOCKER_HOST before checking the context, and a fresh terminal can inherit it. Keeping the original shell preserves cleanup state.

### MD16-G019.I2, CONTRADICTED

Exercise prose that the commands or shell contradict. Page line 485 (claim MD16-G019). Added premise: Selecting a local context and opening a fresh terminal clears any environment override that triggered the refusal.

> A new Bash invocation can inherit an exported override, leaving the setup guard's refusal in effect.

### MD16-C092, CONTRADICTED

Exercise checks continue after a failed check. Page lines 506–531.

> The commands perform the intended reads, but default Bash continues after either false branch. A failed Pod lookup can also leave an empty name, and the final echo can report absence and exit successfully despite these failures.

### MD16-C093, CONTRADICTED

Exercise checks continue after a failed check. Page line 534.

> Baseline disallows the field value. In the shown Bash session, either failed check can emit an error and still reach the success message, and the name check treats an unsuccessful lookup with empty output as absence.

### MD16-C096, CONTRADICTED

Exercise prose that the commands or shell contradict. Page line 552.

> The loop checks Pods with app=dso-insecure before each ReplicaSet check. The events read follows the loop, and the script performs no Pod check after that read. The ReplicaSet query accepts any ReplicaSet name in the namespace.

### MD16-C097, CONTRADICTED

Exercise checks continue after a failed check. Page lines 559–607.

> The absence function ignores the Pod lookup's exit status and accepts any ReplicaSet name in the namespace. The later reads also run after a failed function, so the block can finish successfully despite failed verification.

### MD16-C098, CONTRADICTED

Exercise checks continue after a failed check. Page line 610.

> An empty result from a failed Pod lookup can trigger success when any ReplicaSet is listed. The event and ReplicaSet reads run after the function even if it times out. On timeout, the loop sleeps after its twelfth poll.

### MD16-C101, UNSUPPORTED

Tool output or image content with no captured source. Page line 628.

> The candidate establishes the command override. The availability of `sleep` in the pinned nginx image and the image's default server command lack evidence in the capture.

### MD16-C102, CONTRADICTED

Exercise checks continue after a failed check. Page lines 635–674.

> With Bash's default settings, the empty-result branch logs the failure and continues to `echo "stored "`. That final command returns success even though the required Pod name was missing.

### MD16-C105, CONTRADICTED

NetworkPolicy isolation stated too absolutely. Page line 689.

> An explicit `Egress`-only list leaves ingress isolation unchanged. The paragraph's default rule applies when no `policyTypes` are specified, with `Ingress` set and `Egress` added only if egress rules exist.

### MD16-C107, CONTRADICTED

Exercise checks continue after a failed check. Page lines 702–764.

> Each mismatch branch runs `false`, then the pasted sequence continues in default Bash. The final `echo` can return success even when all three read-back checks reported mismatches.

### MD16-C111, UNSUPPORTED

Gatekeeper admission timing not in the pinned README. Page line 777.

> The shell and digest are scenario givens. The Gatekeeper README lists policy CRDs and links to legacy OPA admission material. The captured text leaves the timing of the pinned Gatekeeper release's checks unstated, so it cannot establish the full mapping asked for.

### MD16-G023, UNSUPPORTED

Gatekeeper admission timing not in the pinned README. Page line 781.

> The pinned Gatekeeper README describes constraints and leaves their admission timing unstated.

### MD16-G023.I3, UNSUPPORTED

Gatekeeper admission timing not in the pinned README. Page line 781 (claim MD16-G023). Added premise: Gatekeeper's constraints can act at Pod admission.

> The constraints section leaves their evaluation timing unstated.

### MD16-C112, UNSUPPORTED

Tool output or image content with no captured source. Page lines 792–842.

> The pinned kind guide documents named deletion and shows --kubeconfig for creation only. The Docker inspect capture documents templates but omits the exact container .Id key. These gaps leave the full cleanup fence unsupported.

## Disposition

The Prerequisites lead owns the repair. Source acceptance stays withheld until a fix round verifies the repaired claims and seed; that round should also re-verify MD16-G024. Exercise fixes change the page digest, so the lab proof must be rebound and rerun on the repaired page. The ledger check and LEAD ACCEPT request apply to a passing receipt.
