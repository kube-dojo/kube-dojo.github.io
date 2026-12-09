# Modern DevOps 1.2 GitOps source verification round 1

The source receipt refused with `claim_verdict`. First refusal: claim MD12-C008 is not SUPPORTED (CONTRADICTED).
Of 83 claims, 62 were supported, 20 unsupported and 1 contradicted. Of 49 judged guidance premises, 41 were supported, 8 unsupported and 0 contradicted. Batch 1 found 0 material omissions. [Combined verdicts](2026-12-09-modern-devops-module-1.2-round1-source-verdicts.json)

## Frozen inputs

The lesson and seed were prepared in [PR #4557](https://github.com/kube-dojo/kube-dojo.github.io/pull/4557) and landed at `30cb1fb8a67ec3aa3eb95bbf174036aef61eb617`. Grok 4.7 (xAI) authored the lesson and seed. The 650-line lesson has Git blob `7f1fb362f33a4965e59f51ef621f3eb6aecc3b0e` and SHA-256 `46770d951fb220a30f8a161bb0d813919dec17e4524aff257d6f7034510f1b53`. The canonical seed SHA-256 is `b9b9e3f9430f31887b330aad3f92ee4b8077d3dba637fb4c86e0b611dc6c208c` and binds 57 sources. [Lesson](../../../src/content/docs/prerequisites/modern-devops/module-1.2-gitops.md) · [Canonical seed](../../citation-seeds/prerequisites-modern-devops-module-1.2-gitops.json)

Main at `1595f8e24a0ab87fe0a7236bf940159d351eb3c6` rebuilt the archived packet byte for byte with `build_source_receipt packet`. Both packet digests are `4814de6d163de1e65105f1d4f389559fa1b13c29d9c7f626209d2a1782bb2839`. The seven reduced packets cover all 83 claims and batch 1 carries the whole-page census. All batches used one unpublished pin `6023e59a26dca9513426ac7ef8103ef87d53323b`. Raw-byte replay succeeded for all 49 external captures with TruffleHog 3.99.0 and re-derived one redaction. [Source receipt procedure](../source-receipt-procedure.md)

Gemini 4 Neon High editorial 6 approved these page bytes with 33/40 for the lesson, 21/25 for the lab and 18 of 18 guidance claims. The editorial decision and page digest are recorded in [PR #4557](https://github.com/kube-dojo/kube-dojo.github.io/pull/4557).

## Lab and deployed evidence

The main-push kind job `147989406777` passed all 6 blocks, and its sealed manifest binds 78 statements at `30cb1fb8a67ec3aa3eb95bbf174036aef61eb617`. The run summary names the frozen page digest and proof SHA-256 `e4c73672ee8da2bb57f4b05089e4a86c05670ab4546d8e18318e79dc9d77cb76`. The frozen seed has zero `lab_run` candidates. [Main-push lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48211737583/job/147989406777)

The live lesson returned HTTP 200 at `2026-12-09T02:35:19.953271+00:00` and passed all 5 HTML checks, including the rendered `kubectl apply` in Quiz 3. The active Pages head `1595f8e24a0ab87fe0a7236bf940159d351eb3c6` contains the same lesson bytes. The HTML SHA-256 is `6410327f8c43a478dc8c2d81a67148255e05c92519c1c0a1af93b1cfdda8d3cf`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48212079322) · [Deployed smoke](2026-12-09-modern-devops-module-1.2-round1-deployed-smoke.json)

## Validated batches

All accepted replies used attested Claude Opus 5.5 (Anthropic), read-only in Claude Code at high effort. The runner checked the model, task ID, nonce, pin, packet binding, claim coverage and every citation, including citations on negative judgments and premises. The checks require a captured candidate URI, the exact digest and a literal single-line quote. At most two batches ran concurrently.

| Batch | Task | Run nonce | Seconds | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-38-md12r1-b01a` | `7bab9eb07d01407995f38dedab67f4f9` | 296.21 | 11 | 0 | 1 | 0 |
| 2 | `turn-kd-38-md12r1-b02a` | `1a35565aa5b542339f1b45b46a9d5676` | 330.981 | 7 | 5 | 0 | 0 |
| 3 | `turn-kd-38-md12r1-b03a` | `6d6242965d71440797bfdbb60980c5d6` | 217.091 | 12 | 0 | 0 | 0 |
| 4 | `turn-kd-38-md12r1-b04a` | `86540136aed145a6be1664674e55197b` | 219.215 | 11 | 1 | 0 | 0 |
| 5 | `turn-kd-38-md12r1-b05b` | `3f8b820ff7a14be2a08b8e7a9e757a77` | 259.939 | 10 | 2 | 0 | 0 |
| 6 | `turn-kd-38-md12r1-b06a` | `9e572bb5f80d4195b5edbf869c2b7d9d` | 430.063 | 5 | 7 | 0 | 0 |
| 7 | `turn-kd-38-md12r1-b07a` | `07ea5bb234084c56ab8ca276c244d498` | 281.871 | 6 | 5 | 0 | 0 |

The combined verdicts have SHA-256 `ab336c1f34997eb448590599d7f0f8ff0b34913a33b55da63ad219e5df806203`.

### Rejected attempts

- `turn-kd-38-md12r1-b05a` (nonce `1281ec0ab14646fb90b00e531ddd06a8`) returned `UNREADABLE` for `MD12-C045`. The capture could be read and held navigation without the changelog body. A new attempt, `b05b`, returned `UNSUPPORTED` on the same packet. The other claim verdicts stayed the same. `UNREADABLE` is outside the procedure’s verdict polarity, so there was no flip to adjudicate.

## Finding classes

| Class | Meaning | Members | Smallest fix |
| --- | --- | --- | --- |
| Snapshot scope and lesson structure | The introduction confines product versions and teaching topics to sections that do not match where they actually appear. | `MD12-C008` | Describe the dated tool examples where they occur and drop the exclusive placement claim. |
| Upstream example provenance | The combined YAML uses documented fields, but the available capture does not show them together as a copied sample. | `MD12-C014` | Label the combined YAML as a lesson adaptation and bind the individual upstream field examples. |
| Ambiguous Argo CD source reference | A Kubernetes admission-controller reference sits immediately before pronouns meant to refer to the Argo CD diffing page. | `MD12-C017` | Name the Argo CD diffing page where the paragraph discusses HPA and ignore examples. |
| Missing candidate for a documented field or definition | The supplied candidates omit the cited drift definition, desired replica behavior or the live Deployment image field used for transfer. | `MD12-C016`, `MD12-C020`, `MD12-G018`, `MD12-G018.P3` | Bind the OpenGitOps glossary and the relevant Kubernetes Deployment or apply sources to the affected claims. |
| Diff suppression and autoscaler ownership | The cited diff settings suppress comparison output. The candidates establish no change to whether sync applies replicas from Git. | `MD12-G002`, `MD12-G002.I1`, `MD12-G007`, `MD12-G007.P3` | Keep the supported advice to omit replicas and remove the unsupported ignore-path alternative from both rows. |
| Lab image and configuration scope | The lesson is the only candidate for digest pinning behavior and the claim about what configuration nginx reads. | `MD12-C044` | Cite Kubernetes image digest behavior and say the lab mounts no custom configuration file. |
| Changelog capture lacks the changelog | The retained GitHub HTML capture contains navigation and omits the changelog text and pinned kubectl version. | `MD12-C045`, `MD12-C060` | Replace the link and capture with a pinned upstream release or raw changelog that contains the v1.37.3 entry. |
| Git wrapper and shell behavior | The relevant candidate lists omit Git -C, shell variable scope or status, or the shell utilities used by the exercise. | `MD12-C046`, `MD12-C047`, `MD12-G015`, `MD12-G015.I2`, `MD12-C052`, `MD12-C055`, `MD12-G017`, `MD12-G017.P4`, `MD12-C064` | Bind the Git, Bash and utility references to the affected command and advice claims. |
| Docker context recovery | The candidates omit how to select a context and how DOCKER_HOST affects context selection and recovery. | `MD12-C046`, `MD12-G015`, `MD12-G015.I1` | Use Docker context and environment precedence docs to make the recovery steps conditional on the cause of the refusal. |
| Version output and runtime identity guards | The candidates omit exact version output and details of the container or daemon IDs used to identify the setup and cleanup context. | `MD12-C047`, `MD12-G017`, `MD12-G017.P2`, `MD12-G017.P3`, `MD12-C057` | Bind version and identity field documentation, and cite relevant sealed main-push observations for exact outputs the lesson reports. |
| Kubernetes object UID | The candidates omit metadata.uid or whether the same Deployment UID survives the in-place changes. | `MD12-C048`, `MD12-C049`, `MD12-C052`, `MD12-C055` | Cite ObjectMeta UID semantics and bind main-push state observations wherever the lesson reports the UID or its preservation. |
| Kind cleanup flag scope | The candidates document --kubeconfig for cluster creation but do not establish its use when deleting a cluster. | `MD12-C057` | Bind the pinned kind delete-cluster command reference for the flag or adjust the command using verified syntax. |
| Default kubectl diff selection | The captured diff reference gives exit codes but omits the exact behavior when KUBECTL_EXTERNAL_DIFF is empty. | `MD12-C064` | Use a documented way to clear the override and bind the pinned kubectl implementation for default diff selection. |

## Verifier findings

The rationales below are the verifier's text, copied verbatim.

### MD12-C008, CONTRADICTED

Snapshot scope and lesson structure. Page line 29.

> No Argo CD or Flux install holds, but 'Product versions ... are only in the dated snapshot' and 'teaching before that snapshot is the OpenGitOps spine and this lesson's own exercise' fail: before the snapshot, line 93 names Argo CD v3.6.4 and teaches its five reasons, and line 123 pins Git 2.56.1, a version absent from the snapshot rows. The exercise sits after the snapshot.

### MD12-C014, UNSUPPORTED

Upstream example provenance. Page line 142.

> The row (line 138) does cover the five topics. But the only candidate is the page itself, which cannot prove its illustrations are samples from upstream pages. Also, the auto_sync capture (not a C014 candidate) shows prune: true and selfHeal: true only in separate samples (lines 55, 91), so the combined YAML at page lines 154-160 is not a verbatim sample.

### MD12-C016, UNSUPPORTED

Missing candidate for a documented field or definition. Page line 79.

> The scale/diff/apply roles and the exercise steps (page lines 421-430) hold. But the claim says drift is 'the glossary's' gap. The OpenGitOps GLOSSARY.md is not among the candidates or in the packet, and the page's own restatement (line 54) is circular. The glossary attribution is unseeded.

### MD12-C017, UNSUPPORTED

Ambiguous Argo CD source reference. Page line 150.

> Every fact is in the captures: OutOfSync reasons, the webhook wording, HPA reordering and both ignore samples on the diffing page (lines 3-12, 24-46). But 'that page' and 'the same page' follow the admission-controllers sentence. That page has no HPA, spec.metrics or replicas sample. As written, the attribution is ambiguous or misdirected.

### MD12-C020, UNSUPPORTED

Missing candidate for a documented field or definition. Page line 85.

> The snapshot does record the warning (page line 148) and the ignore sample (lines 162-171), and both match their sources. But C020's candidates do not say that an apply sending replicas submits the Git value as the Deployment's desired count. Deployment page lines 808-811 would support it, but that page is not a C020 candidate.

### MD12-G002, UNSUPPORTED

Diff suppression and autoscaler ownership. Page line 87.

> Label confirmed at line 87. P1 and P2 are supported. The implied premise I1, that ignoring the path alone resolves ownership, is not established by the candidates, so the advice is not accepted.

### MD12-G002.I1, UNSUPPORTED

Diff suppression and autoscaler ownership. Page line 87.

> The diffing page describes ignoring differences in comparison/OutOfSync status. It does not say a sync stops applying a replicas value that remains in Git, so the advice's alternative remedy is unestablished.

### MD12-G007, UNSUPPORTED

Diff suppression and autoscaler ownership. Page line 210.

> Leaving replicas out is supported. The alternative 'ignore that path' rests on unseeded premise P3: candidates show ignoring affects diffing, not that sync stops applying the Git replicas value. One unresolved premise blocks acceptance.

### MD12-G007.P3, UNSUPPORTED

Diff suppression and autoscaler ownership. Page line 210.

> Added implied premise. The diffing page covers diff/OutOfSync comparison only; no candidate says a sync stops applying an ignored field, so the 'ignore that path' alternative for autoscaler ownership is unestablished.

### MD12-C044, UNSUPPORTED

Lab image and configuration scope. Page lines 256–258.

> The task sequence matches lines 347-522, and the manifest pins the image by digest. Two gaps remain. The only candidate is the lesson, so the external claim that a moved tag cannot change a digest-pinned pull is unsourced. 'Does not read a config file' is unproven: no config is mounted, but nginx's own behaviour is unsourced.

### MD12-C045, UNSUPPORTED

Changelog capture lacks the changelog. Page line 262.

> The candidates support the kind node digest, checksum validation, movable tags with fixed digests, and the :latest advice (line 80). The kubectl v1.37.3 version is unsupported: the CHANGELOG-1.37.md capture is only GitHub navigation, and no candidate contains v1.37.3.

### MD12-C046, UNSUPPORTED

Git wrapper and shell behavior, Docker context recovery. Page lines 264–276.

> Env-var clearing, system/global config skip, kind kubeconfig and namespace creation are documented. Gaps: `gitops_git` runs Git in the repo via `git -C`, which no candidate documents; the hint remedy (select a local Unix-socket context, fresh terminal) for a DOCKER_HOST or endpoint refusal is unsupported, since no candidate documents context selection or that a context fixes DOCKER_HOST.

### MD12-G015, UNSUPPORTED

Git wrapper and shell behavior, Docker context recovery. Page line 266.

> P1 and P2 hold. The remedy itself rests on context selection fixing the refusal (I1) and on terminal-scoped identifiers (I2), which no captured candidate outside the lesson establishes.

### MD12-G015.I1, UNSUPPORTED

Docker context recovery. Page line 266.

> No candidate says how a context is selected or that the no-argument form inspects the current one; DOCKER_HOST interaction is undocumented.

### MD12-G015.I2, UNSUPPORTED

Git wrapper and shell behavior. Page line 266.

> Only the lesson's own code shows this; neither Docker candidate covers shell variable scope, and no bash candidate is seeded for this claim.

### MD12-C047, UNSUPPORTED

Git wrapper and shell behavior, Version output and runtime identity guards. Page lines 282–343.

> Node digest, kind flags, git config keys and shell utilities are documented. Guards rely on undocumented details: `git -C`; `kind version` printing `kind v0.33.0`; `kubectl version --client` printing `Client Version: v1.37.3`; `docker inspect` `.Id` being 64 hex characters. No candidate shows these, so the block's success is unestablished.

### MD12-C048, UNSUPPORTED

Kubernetes object UID. Page lines 349–359.

> Selector/label agreement, separate desired and ready fields, and ready lagging desired (0/3 example) are supported. The hint that the UID is the object identity is not: the API page only names ObjectMeta and no candidate describes metadata.uid.

### MD12-C049, UNSUPPORTED

Kubernetes object UID. Page lines 365–394.

> The image digest, git add/commit, apply, rollout completion and spec/status reads are documented. The script requires `{.metadata.uid}` to be non-empty, but no candidate documents a metadata.uid field, so that check is unestablished.

### MD12-C052, UNSUPPORTED

Git wrapper and shell behavior, Kubernetes object UID. Page lines 420–435.

> Scale, diff exit 1, apply, rollout status and replica reads are documented. The script asserts `{.metadata.uid}` equals the stored UID after apply; no candidate documents metadata.uid or that apply preserves it. Bash `$?` in the else branch is also unseeded.

### MD12-C055, UNSUPPORTED

Git wrapper and shell behavior, Kubernetes object UID. Page lines 459–481.

> sed, mv, git add/commit/revert --no-edit, diff, apply, rollout status and replica reads are documented. The script asserts `{.metadata.uid}` is unchanged after two applies; no candidate documents metadata.uid or its preservation. Bash `$?` in the else branch is also unseeded.

### MD12-G017, UNSUPPORTED

Git wrapper and shell behavior, Version output and runtime identity guards. Page line 528.

> P1 holds, but the inspect container-ID premise, the daemon-ID identity premise and the shell-session premise behind 'setup terminal' are not established by the captured candidates.

### MD12-G017.P2, UNSUPPORTED

Version output and runtime identity guards. Page line 528.

> Inspect accepts a name and --type/--format, but the capture never shows an Id field or that output contains the container ID.

### MD12-G017.P3, UNSUPPORTED

Version output and runtime identity guards. Page line 528.

> Implied by the daemon guard. The info capture shows a sample ID only; it does not say the ID uniquely or stably identifies a daemon.

### MD12-G017.P4, UNSUPPORTED

Git wrapper and shell behavior. Page line 528.

> Implied by 'run cleanup in the setup terminal'. No candidate for this claim covers shell variable scope across terminals; unseeded.

### MD12-C057, UNSUPPORTED

Version output and runtime identity guards, Kind cleanup flag scope. Page lines 530–586.

> Several commands are documented (kubectl delete --ignore-not-found, kind get clusters, rm -r, rmdir), but the inspect capture never documents the `{{.Id}}` field the node guard reads, and kind documents --kubeconfig only for create, not `kind delete cluster --kubeconfig`.

### MD12-G018, UNSUPPORTED

Missing candidate for a documented field or definition. Page line 594.

> P1 and P2 are supported, but the verification premise that the two live image reads show where the commit landed is not established by this claim's candidates.

### MD12-G018.P3, UNSUPPORTED

Missing candidate for a documented field or definition. Page line 594.

> Implied by the verification step. Neither candidate describes reading a Deployment's live image field; the Deployment page is not seeded for this claim.

### MD12-C060, UNSUPPORTED

Changelog capture lacks the changelog. Page lines 608–646.

> Most listed sources match their captures, but the 'Kubernetes v1.37 changelog' capture contains only GitHub navigation, so it does not establish that the link is the v1.37 changelog. Readable, but that list entry is unsupported.

### MD12-C064, UNSUPPORTED

Git wrapper and shell behavior, Default kubectl diff selection. Page lines 505–520.

> diff exit codes, get -o jsonpath, revert --no-edit, add and commit -m are documented, but no candidate establishes that `KUBECTL_EXTERNAL_DIFF=''` falls back to the default diff, which the exit-1 check relies on; sed, mv, grep and test behavior is also unseeded.

## Disposition

The Prerequisites lead owns the repair. Source acceptance stays withheld pending a new round on the repaired claims and seed. The ledger check and LEAD ACCEPT request apply to a passing receipt. The local module verifier reported no arithmetic diagnostic, flagged section order, and reported all 39 live source link fetches failed. The retained captures replayed against the frozen seed. The section-order diagnostic remains with the lesson owner.
