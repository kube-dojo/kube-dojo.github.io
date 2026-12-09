# Git Deep Dive 10 source verification round 1

GPT-6.2 Sol (OpenAI, Codex) supported 171 of 208 claims, marked 33 unsupported and 4 contradicted. The whole-page census found zero material omissions. Of 121 premise judgments on the 29 guidance claims, 95 were supported, 19 were unsupported and 7 were contradicted. The verifier kept all 29 guidance claims in the guidance class. The source receipt builder exited 1 with `claim_verdict` and `retryable: false`, first refusing `GDD10-012`. The round produced no receipt for the ledger check. [Combined verdicts](2026-12-09-git-deep-dive-module-10-round1-source-verdicts.json)

## Frozen inputs

Preparation PR #4537 landed the English lesson at `284cb9d13d3bdb8b9e99b25e58c589d5e2717fba`. The page Git blob is `b6f483fa3b2c8fdc8ad20416e26a6c6cf75b464a`. The page SHA-256 is `1a1ae34f0c2f593687edcd2b935c4a978a88cc923c41efff49fe371ce328dee0` and the canonical seed SHA-256 is `203b2316f618700cc47e926602a24bdac551076fc10ffb4c9464d9a412bdabf5`; the seed holds 208 claims, 29 of them guidance with 59 author premises. Claude Opus 5.5 (Anthropic) wrote the page and seed. Gemini 4 Neon High (Google) wrote the editorials; neither the editor nor this round's verifier authored page or seed text. [Preparation PR](https://github.com/kube-dojo/kube-dojo.github.io/pull/4537) · [Canonical seed](../../citation-seeds/prerequisites-git-deep-dive-module-10-gitops-bridge.json)

The round baseline `8ab737d98baab235d3626cade93d9df56b6acc7c` carried the same page, seed and lab proof bytes as the preparation merge, and the same builder. The preparation archive SHA-256 is `85629a7be3869eb6389956fad545e543c42efed63fa33fb195a30c1f95562ae7`; all 167 manifest entries verified. The current main builder produced packet SHA-256 `275f1806f0ad4768709ad2aed9855552a83374dc151f17d9f70b16a2c165b077`, matching the archive's packet byte for byte. The packet holds 71 external captures and 6 Git blob candidates; no seed source is the lesson itself. The 18 reduced packets matched the preparation batch plan claim for claim at unpublished commit `7177b9f814cd468a948c338776432fd42c578ad6`. Batch 1 checked its 12 selected claims and the other 196 census entries against the whole page. The local module verifier passed its command-output arithmetic check on the same page bytes before the first batch. [Source receipt procedure](../source-receipt-procedure.md)

## Independent editorial and lab evidence

The guidance editorial record binds the landed page digest and approves all 29 guidance entries; its SHA-256 is `0f4198a5d9f058c35b0f13943bf0432d4578523a44eb9b6e57d5278a2d5f561b`. Gemini 4 Neon High (Google) wrote it in call ed4. [Final editorial](2026-12-08-git-deep-dive-module-10-final-editorial.md) · [Guidance editorial](2026-12-08-git-deep-dive-module-10-guidance-editorial.json)

The main-push lab job ran at the preparation merge and passed all 7 required blocks and 54 of 54 learner statements. Its summary names page SHA-256 `1a1ae34f0c2f593687edcd2b935c4a978a88cc923c41efff49fe371ce328dee0` and proof SHA-256 `c933f6ac0ed5e2418ac0539c202cde3435b9caa65be4e4cb731c7153d4bba841`. The run's artifact digest is `sha256:ad832d5f6222cbf48f5358da9b57351b42bad6b309cb168d833b75218288e5d6`. The frozen seed contains zero `lab_run` candidates, so this round cites the run only as context. [Main lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48180963529/job/147883482569)

## Validated batches

All accepted replies came from GPT-6.2 Sol (OpenAI) on Codex at high effort, read-only, pinned to the unpublished packet commit. At most two batches ran at once, and every launch went out below a 1-minute load of 16 (highest 15.32). Two attempts produced no accepted reply; each was rerun as a new attempt, never repaired. Attempt `b10a` (nonce `82a6337052b242a6a90312aaa2372290`) left out the premise list of guidance claim `GDD10-G19` (`guidance_premises_missing`); its rerun's prompt required a premise list on every guidance judgment. Attempt `b12a` (nonce `89f820e3375846be89c7c4fe70811eb2`) exceeded the 24 KiB reply limit at 27,830 bytes (`reply_too_long`); its rerun carried a stricter length budget. The rejected `b10a` judged `GDD10-094` unsupported, `GDD10-099` contradicted and `GDD10-G17` unsupported, while the accepted `b10b` supported all three. Section 3 adjudication applies only to a fix round: the builder refuses an adjudication packet for this first-round packet (`adjudication requires a fix-round packet built with --prior-verdicts`). These three claims are named here so the fix round re-verifies them. The rejected `b12a` gave the same claim verdicts as `b12b`; only its implied premises for `GDD10-G28` differed. No Grok shadow call ran.

| Batch | Task | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-38-gdd10r1-b01a` | `c618bb05ae8d473c9bdc950bdfb05cfa` | 11 | 1 | 0 | 0 |
| 2 | `turn-kd-38-gdd10r1-b02a` | `8779490be25a49a48c2db518a13e2908` | 10 | 2 | 0 | 0 |
| 3 | `turn-kd-38-gdd10r1-b03a` | `4e1af1e860664e5faf0a75808f217f83` | 11 | 1 | 0 | 0 |
| 4 | `turn-kd-38-gdd10r1-b04a` | `cf82256fe1524ff69e3041e4fe4efeaf` | 9 | 3 | 0 | 0 |
| 5 | `turn-kd-38-gdd10r1-b05a` | `c879cf5a8c744875af3b3265eb21d728` | 11 | 1 | 0 | 0 |
| 6 | `turn-kd-38-gdd10r1-b06a` | `570c094e1aa24218b604d5362f38fe21` | 9 | 3 | 0 | 0 |
| 7 | `turn-kd-38-gdd10r1-b07a` | `8aa64a8c548f4d26bab26c4663377a7e` | 9 | 2 | 1 | 0 |
| 8 | `turn-kd-38-gdd10r1-b08a` | `36341e40bb8a48f984dfdb22aa504095` | 6 | 6 | 0 | 0 |
| 9 | `turn-kd-38-gdd10r1-b09a` | `236b9ad664bf4f5d98df79b7a5b736c9` | 10 | 2 | 0 | 0 |
| 10 | `turn-kd-38-gdd10r1-b10b` | `d726fd001a064781a321325a6f5b1508` | 9 | 2 | 1 | 0 |
| 11 | `turn-kd-38-gdd10r1-b11a` | `cd80a0646ea049b682c02276b6c67eac` | 6 | 4 | 2 | 0 |
| 12 | `turn-kd-38-gdd10r1-b12b` | `be6297f33b7e46db8d2fa4f54fe3bb59` | 11 | 1 | 0 | 0 |
| 13 | `turn-kd-38-gdd10r1-b13a` | `ad89d81ca51947b1a927cd802e7c8aa1` | 12 | 0 | 0 | 0 |
| 14 | `turn-kd-38-gdd10r1-b14a` | `4c3aeeb315ed4f49bb7bade5cf4e6ed2` | 9 | 3 | 0 | 0 |
| 15 | `turn-kd-38-gdd10r1-b15a` | `5d8f48dc282c4c2aa9eee0fa7f9f32d7` | 10 | 2 | 0 | 0 |
| 16 | `turn-kd-38-gdd10r1-b16a` | `a44f75d47c9a479a906c2b19dde99db8` | 12 | 0 | 0 | 0 |
| 17 | `turn-kd-38-gdd10r1-b17a` | `9d32ae78f9ff4202867a7e8051aeee3b` | 12 | 0 | 0 | 0 |
| 18 | `turn-kd-38-gdd10r1-b18a` | `6bf211fd07ae45d68a04bea4bd118323` | 4 | 0 | 0 | 0 |

The combined verdicts have SHA-256 `36c569e5e8893100543d8cddb9f91021bf86a62b85d5f160cd8af2ce478d89e7`; a second merge of the same 18 attempts into a new file gave the same bytes. Each accepted reply passed the packet binding, coverage, attested model and literal quotation checks, including the citations on negative judgments. `merge-batches` accepted the OpenAI verifier as independent of the Anthropic author.

## Finding classes

The 37 negative claims and 26 negative premises fall into 14 classes. Each member is in exactly one class. The smallest fix prefers, in order, a seed-only fix with a captured upstream source, a narrower sentence and a cut.

| Class | Meaning | Smallest fix | Claims and premises |
| --- | --- | --- | --- |
| Hypothetical scenario details | The labelled hypothetical scenario rests only on the lesson metadata record, which gives no account of the migration, the manual edit or the push-only pipeline; and the scenario states only that the repository and the live Deployment disagree and that the job succeeded, so nothing in it says the pipeline logs gave a third answer. | Page and seed: narrow line 28 to the two answers the scenario states, or state in the scenario what the job log showed; leave the labelled scenario setup unseeded as non-factual text, as Git Deep Dive 8 fix 1 did for prompts. | `GDD10-012`, `GDD10-013` |
| Push-pipeline side of the comparison | The candidates document the pull model (the shift from CI deployment access to changes in Git, Git history of the desired state, branch rules, controller service-account RBAC) but not the push side the page compares it with: a Git push webhook that triggers a CI server holding cluster credentials, deployment history split between CI logs and the repository, and CI permissions deciding who can deploy; nor the protected repository's authorization assumptions in the illustration. | Seed: capture upstream text for each push-side statement (a push-triggered CI job that holds cluster credentials and applies manifests; deployment history kept in CI logs; CI permissions deciding who deploys); page: narrow any push-side statement no capture states, and say the illustration's protected repository is the lesson's setup. | `GDD10-076`, `GDD10-077`, `GDD10-079`, `GDD10-081` |
| Shown manifest and command details outside the candidates | The candidates do not establish details of a shown command or manifest: the illustrative kubectl apply leaves its namespace implicit, so nothing shows it applies the same production Deployment that rollout status watches; the production patch's requests fields and quoted CPU quantities go beyond the captured examples, which show only a replica change and a memory limit; and no capture shows the overlay rendering all of the patch's requests and limits. | Three fixes. GDD10-017: give the apply line the same -n production as the rollout line. GDD10-042: capture the Kubernetes resource-management page (requests, limits, CPU units), which the seed does not hold yet. GDD10-045: cite a render that produces those values (none is captured) or narrow the sentence to what the captured examples show (the replica change and inherited image and port). | `GDD10-017`, `GDD10-042`, `GDD10-045` |
| Exercise commands and outputs without lab evidence | The page states what the exercise runs or shows, and the candidates (manuals and the metadata record) do not establish it: that the exercise uses git switch -c from a tag; the default diff output's literal < and > markers; that the edited production patch renders image 1.4.0 with the memory limit; the git tag -v output, both the printed tag and the success message naming the git namespace and learner@example.invalid; and that the exercise's SSH trust setup makes verification succeed. The rev-list capture also leaves its options in an unexpanded include. The frozen seed binds no lab_run candidate, although the main-push lab job passed all 54 statements on these page and proof bytes. | Seed: bind lab_run evidence from the main-push lab run for the landed page and proof bytes to each member, and add the already captured rev-list-options.adoc as a candidate for GDD10-146's ancestry check. | `GDD10-059`, `GDD10-132`, `GDD10-134`, `GDD10-138`, `GDD10-146` |
| Promotion target mapping | The promotion steps leave the release's link to the tested or exercised content unstated: the diagram tags the developer's local HEAD with no stated relation to the commit staging tested; and the challenge's Application points to a frontend overlay in a separate infrastructure repository while the exercise creates v1.0.1 in the local catalog-api repository, so changing the tracked revision alone cannot be shown to promote the hotfix. | Page: tag the commit staging tested by name in the diagram, and name in the challenge the repository and overlay the production Application must track for catalog-api. | `GDD10-053`, `GDD10-141` |
| Statements beyond any candidate | A statement reaches past what any candidate documents: that other forges have their own settings; the snapshot's as-of date, since the release text gives a December day without a year and the captures do not date the combined snapshot; and that the promoting commit names an image tag or digest, since the candidates document deployment from tracked manifests but not image selection. | Three fixes. GDD10-101: add the already captured Kubernetes images page as a candidate. GDD10-092: the date says when the combined snapshot was checked, which no release date establishes; record dated verification of the snapshot's facts or remove the combined as-of date. GDD10-065: cut the other-forges clause. | `GDD10-065`, `GDD10-092`, `GDD10-101` |
| Overgeneralized tool rule | The page states a tool behaviour as universal and the captured source names an exception: an allowed-signers file can trust an SSH certificate authority, so a certificate-backed signer verifies without its own key in the file; an update to another source can trigger an automated sync that overwrites manual edits with self-healing disabled; a retry policy retries a failed sync operation automatically; removing spec.replicas can reset a running Deployment to one replica once during migration, and ignoring replica differences during sync holds only for a resource that already exists (a new resource is applied as Git states it); and an overlay patch to the same field keeps its own value when the base changes. | Page: narrow each sentence to the source's rule (or a trusted certificate authority; live drift alone does not trigger a sync; automated sync does not re-sync the same commit, while a retry policy retries the failed operation; follow the HPA migration steps when removing spec.replicas, and limit the ignore-during-sync alternative to existing resources; a base change reaches each overlay unless the overlay patches that field). | `GDD10-073`, `GDD10-G19`, `GDD10-G19.I1`, `GDD10-G23`, `GDD10-G23.I1`, `GDD10-G24`, `GDD10-G24.I1`, `GDD10-G25`, `GDD10-G25.P2` |
| Hotfix release premises | The hotfix advice rests on a premise the Git sources contradict and one the scenario never states: a tag selects one commit's stored tree, which can exclude changes that were reverted or superseded, not every change in main's history; and nothing establishes that the Ingress fix works independently of the database upgrade. | Page: say a tag on current main releases main's tree at that commit, which includes the upgrade, and state in the scenario that the fix does not depend on the upgrade. | `GDD10-G06`, `GDD10-G06.P2`, `GDD10-G06.I3` |
| Emergency access premises | Advice keeps human write access or a break-glass path for emergencies, and no candidate documents that a direct emergency write path exists or can deliver a change the controller path cannot; the captures cover access separation, auditing and reconciliation of live changes. | Seed: capture an upstream source that documents emergency or break-glass cluster access; otherwise cut the emergency-write premise and keep the reconciliation advice. | `GDD10-G01`, `GDD10-G01.I3`, `GDD10-G10`, `GDD10-G10.I2` |
| Secret delivery premises | Advice says to commit encrypted values or secret-store references and let a controller supply the values, and the candidates do not show a controller resolving Git-tracked references to an external store or a deployment decrypting values committed to Git; the Kubernetes captures cover kubelet retrieval through the CSI driver and encryption at rest in etcd. | Two different fixes, one per claim. GDD10-G16: add the already captured Flux kustomize-controller spec (its SOPS decryption section) as a candidate; it is already a candidate on GDD10-G09, where the decryption premises passed. GDD10-G09: capture an upstream guide for a controller that resolves Git-tracked secret-store references, or narrow the advice to encrypted files. | `GDD10-G09`, `GDD10-G09.I2`, `GDD10-G16`, `GDD10-G16.I1` |
| Environment layout premises | Advice about overlay directories on one branch rests on premises no candidate documents: that a single review shows every environment's difference from the base, that separate Argo CD applications can select different overlay paths on one branch, and that one branch per environment necessarily puts each difference in branch history rather than an overlay patch. | Seed: add the already captured Argo CD application.yaml (its source path field) as a candidate for GDD10-G02; page: narrow the single-review and 'necessarily' wording to what a change review shows. | `GDD10-G02`, `GDD10-G02.I2`, `GDD10-G02.I3`, `GDD10-G18`, `GDD10-G18.I2` |
| Controller status and drift-correction premises | Diagnosis and drift advice relies on controller behaviour outside the captures: that the Argo CD Application resource records sync status and health and exposes errors that diagnose rendering, permission or policy failures; that repeated manual syncs cannot resolve those errors; and that a controller removes an unauthorized Service and restores changed images and limits. | Per premise. GDD10-G15.I2: add the already captured Argo CD auto_sync.md (self-heal restores live changes) as a candidate. GDD10-G15.I1: no capture says which unmanaged resources a controller removes; capture that scope or narrow the unauthorized-Service clause. GDD10-G11.P3 and GDD10-G27.I2: capture the Argo CD application status documentation (sync status, health and operation errors on the Application). GDD10-G27.I3: cut or narrow the repeated-sync premise. | `GDD10-G11`, `GDD10-G11.P3`, `GDD10-G15`, `GDD10-G15.I1`, `GDD10-G15.I2`, `GDD10-G27`, `GDD10-G27.I2`, `GDD10-G27.I3` |
| Signing and credential premises | Advice rests on authorization and identity premises the captures do not establish: the apply reference describes resource mutation and authentication inputs but not the write authorization the command needs; the review rule gates the tracked branch only for actors subject to it; a valid signature shows key validity, not which person made the commit, given separate author and committer fields; and nothing shows that stolen credentials cannot also satisfy the signing requirement. | Seed: capture the Kubernetes authorization (RBAC verbs) page for the apply premise; page: say required reviews bind the actors the rule covers, narrow the signing advice to what verification shows and drop the stolen-credential premise. | `GDD10-G08`, `GDD10-G08.I3`, `GDD10-G08.I4`, `GDD10-G22`, `GDD10-G22.P2` |
| Completeness of production controls | The combined controls protect selected refs and paths but leave gaps the sources name: nothing binds a new release tag to a reviewed commit; dismissing stale approvals is a separate option; repository administrators can edit or delete rulesets despite an empty bypass list; changes to the production Application's tracked revision have no shown review gate; and other production paths and CODEOWNERS itself need their own protection. | Page: narrow the advice to what each listed control does and drop the completeness implication. The sources name controls it can add for GDD10-G28.I3, I5 and I6 (stale-approval dismissal, code-owner review on the production Application's path, protection of CODEOWNERS itself); none binds a new release tag to a reviewed commit (I2) or stops administrators editing rulesets (I4), so those two need narrower wording. | `GDD10-G28`, `GDD10-G28.I2`, `GDD10-G28.I3`, `GDD10-G28.I4`, `GDD10-G28.I5`, `GDD10-G28.I6` |

## Verifier findings

Each rationale below is the verifier's text, copied verbatim.

### GDD10-012, UNSUPPORTED

Hypothetical scenario details. Page line 26.

> The page presents the checkout failure as a hypothetical teaching scenario. The sole candidate records lesson metadata and gives no account of the migration, the manual edit or the push-only pipeline that explains the missing variable in this example.

### GDD10-013, UNSUPPORTED

Hypothetical scenario details. Page line 28.

> The hypothetical setup establishes a mismatch between the repository and the live Deployment. It reports that the deployment job succeeded without specifying a third configuration in the logs. The candidate records lesson metadata and contains no evidence about the example’s logs.

### GDD10-017, UNSUPPORTED

Shown manifest and command details outside the candidates. Page lines 35–37.

> The references document both commands and the namespace flag. The rollout watch explicitly targets production. The apply command leaves its namespace implicit, so the manifest or kubeconfig context would need to establish that the job applies the same frontend Deployment it watches.

### GDD10-G01, UNSUPPORTED

Emergency access premises. Page line 72.

> The captures support separating access, auditing desired-state changes, and reconciling drift. The advice also assumes operators can intervene through direct emergency writes when the normal controller path cannot deliver a needed change. That premise remains unverified by the candidate sources.

### GDD10-G01.I3, UNSUPPORTED

Emergency access premises. Page line 72. Premise: Direct human write access provides a fallback for urgent changes the normal controller path cannot deliver.

> The captures discuss repository access separation, runtime access policies, and alerts to operators. They leave the feasibility of direct emergency intervention unestablished.

### GDD10-042, UNSUPPORTED

Shown manifest and command details outside the candidates. Page lines 125–142.

> The captured examples establish an identity-matched replica change and a memory limit on a named container. The full resource stanza remains unverified, specifically the requests fields and quoted CPU quantities.

### GDD10-045, UNSUPPORTED

Shown manifest and command details outside the candidates. Page line 160.

> The documented render changes replicas, adds a memory limit and retains the base image and port. That supports the replica and inheritance reasoning. Whether all the lesson's CPU and memory requests and limits render as claimed remains unverified.

### GDD10-G02, UNSUPPORTED

Environment layout premises. Page line 164.

> The captures support shared bases, environment-specific overrides and revision selection. The scope of a single review and the ability of separate Argo CD applications to select different paths on the same branch remain unverified.

### GDD10-G02.I2, UNSUPPORTED

Environment layout premises. Page line 164. Premise: Putting the overlays on one branch makes every environment's difference from the base visible in a single review.

> The guide shows where overlay changes live. The scope of a single review remains unverified, including whether it would display existing overrides outside the change under review.

### GDD10-G02.I3, UNSUPPORTED

Environment layout premises. Page line 164. Premise: Separate Argo CD applications can select different overlay directories from the same Git branch.

> The Argo CD capture documents revision selection, and the Kubernetes capture documents the directory layout. Argo CD application source path selection within a shared branch remains unverified.

### GDD10-053, UNSUPPORTED

Promotion target mapping. Page lines 196–209.

> The tag command uses the developer's local `HEAD`. The diagram leaves its relationship to the commit tested in staging unspecified, so the sequence cannot establish that production receives the tested revision.

### GDD10-G06, UNSUPPORTED

Hotfix release premises. Page line 223.

> Branching from the deployed tag supports an isolated hotfix, and deploying the main tag would include the upgrade if it is in the tracked manifests. The premise about every historical change is false, and the fix’s patch compatibility is unspecified.

### GDD10-G06.P2, CONTRADICTED

Hotfix release premises. Page line 223. Premise: A tag names one commit, so a tag on the current main commit includes every change in main's history.

> Git distinguishes the tagged commit’s stored tree from its ancestry. The tag selects that snapshot, which can exclude changes that were reverted or superseded.

### GDD10-G06.I3, UNSUPPORTED

Hotfix release premises. Page line 223. Premise: The proposed Ingress fix is backward compatible and can be deployed independently of the database upgrade.

> The captures explain how to select a release and how to branch. They do not establish that the hypothetical Ingress fix works independently as a compatible patch.

### GDD10-059, UNSUPPORTED

Exercise commands and outputs without lab evidence. Page line 223.

> The Git manual supports branch creation from a start point. The captured exercise metadata identifies Git as a tool but does not document the specific command used in the exercise.

### GDD10-065, UNSUPPORTED

Statements beyond any candidate. Page line 231.

> The GitHub snapshot documents tag and branch targeting, tag protection, and bypass for roles such as repository administrator. It provides no evidence for the statement about settings on other forges.

### GDD10-073, CONTRADICTED

Overgeneralized tool rule. Page line 248.

> Git reads trusted public keys from the named file, and the direct-key case behaves as described. The same section allows a trusted SSH certificate authority entry, so verification can succeed for a certificate-backed signer whose individual key is absent from the file.

### GDD10-G08, UNSUPPORTED

Signing and credential premises. Page line 250.

> The sources establish the review and signature checks. The review rule gates the tracked branch only for actors subject to it. The evidence leaves unresolved whether a valid signature identifies who made the commit and whether the stolen credentials in the advice can also satisfy signing requirements.

### GDD10-G08.I3, UNSUPPORTED

Signing and credential premises. Page line 250. Premise: Validating a commit signature lets readers establish which person made the commit.

> The verification manual establishes signature validity. The author override and separate author and committer fields leave the binding from the signing identity to the person who made the commit unproven.

### GDD10-G08.I4, UNSUPPORTED

Signing and credential premises. Page line 250. Premise: In the stolen-credential case targeted by the advice, the attacker lacks the ability to satisfy the repository's signature requirement.

> The branch protection capture specifies what the signature gate accepts. It does not establish which credentials were stolen, whether they also give access to signing, or whether the attacker can submit a commit with an accepted signature.

### GDD10-076, UNSUPPORTED

Push-pipeline side of the comparison. Page line 252.

> Argo CD documents the pull-side shift from CI deployment access to changes in Git. That source does not establish the push-side webhook and cluster-credential path or the protected repository's authorization assumptions. Those parts of the diagram are illustrative setup choices.

### GDD10-077, UNSUPPORTED

Push-pipeline side of the comparison. Page lines 255–266.

> The sources support the pull controller, optional reviews and signatures, and manifest application, while leaving the illustrated Git push webhook triggering CI unverified.

### GDD10-079, UNSUPPORTED

Push-pipeline side of the comparison. Page line 272.

> The sources establish Git history for desired-state changes and leave unverified how the push pipeline splits deployment history between the repository and CI logs.

### GDD10-081, UNSUPPORTED

Push-pipeline side of the comparison. Page line 274.

> GitHub branch rules and Flux service-account RBAC establish the pull-side limits, while the push pipeline's deployment authorization through CI permissions remains unverified.

### GDD10-G09, UNSUPPORTED

Secret delivery premises. Page line 276.

> The sources support the exposure warning and encrypted-file workflow, while leaving unverified whether a controller can resolve Git-tracked references to an external secret store.

### GDD10-G09.I2, UNSUPPORTED

Secret delivery premises. Page line 276. Premise: A controller can supply secret values by resolving references to an external secret store committed to Git.

> Kubernetes documents retrieval by the kubelet through the CSI driver, leaving controller resolution of Git-tracked external-store references unverified.

### GDD10-G10, UNSUPPORTED

Emergency access premises. Page line 278.

> Argo CD documents both reconciliation paths under automated sync, while the prerequisites for authorized direct emergency edits remain unverified.

### GDD10-G10.I2, UNSUPPORTED

Emergency access premises. Page line 278. Premise: Authorized responders can make direct cluster changes through a break-glass access path.

> The snapshot acknowledges live changes and leaves an authorized emergency access path unverified.

### GDD10-G11, UNSUPPORTED

Controller status and drift-correction premises. Page lines 284–289.

> The sources support revision checks, overlay rendering and Flux conditions, while leaving unverified whether the Argo CD Application resource itself records sync status and health.

### GDD10-G11.P3, UNSUPPORTED

Controller status and drift-correction premises. Page lines 284–289. Premise: Argo CD records an application's sync status and health.

> Core Concepts defines sync status and health and leaves their recording on the Application resource unverified.

### GDD10-G15, UNSUPPORTED

Controller status and drift-correction premises. Page line 305.

> The sources justify preserving HPA replicas but do not establish which unauthorized Services the controller can remove or that it restores changed images and limits.

### GDD10-G15.I1, UNSUPPORTED

Controller status and drift-correction premises. Page line 305. Premise: A GitOps controller can recognize and remove an unauthorized Service as drift.

> The diff guide discusses resources left by disabled pruning without establishing that an unauthorized Service falls within the controller’s pruning scope.

### GDD10-G15.I2, UNSUPPORTED

Controller status and drift-correction premises. Page line 305. Premise: A GitOps controller can restore Git-defined images and resource limits after live changes.

> The diff guide explains how live changes can cause drift without establishing that reconciliation restores these fields.

### GDD10-092, UNSUPPORTED

Statements beyond any candidate. Page line 309.

> The release text gives a December day without a year, and the captured source texts do not date the combined landscape snapshot.

### GDD10-G16, UNSUPPORTED

Secret delivery premises. Page line 328.

> Kubernetes documents repository exposure and external stores, but this candidate gives no evidence that a deployment can consume encrypted values committed to Git.

### GDD10-G16.I1, UNSUPPORTED

Secret delivery premises. Page line 328. Premise: A deployment can use encrypted values committed to Git without exposing plaintext to repository readers.

> The capture discusses encryption at rest in etcd, while the advice relies on decryption of encrypted values sourced from Git.

### GDD10-G18, UNSUPPORTED

Environment layout premises. Page line 330.

> The sources establish reusable overlays and branch tracking but do not establish that one branch per environment necessarily puts differences in branch history instead of patches.

### GDD10-G18.I2, UNSUPPORTED

Environment layout premises. Page line 330. Premise: One branch per environment necessarily puts each environment's difference in branch history instead of an overlay patch.

> Branch tracking selects a manifest revision, while the captures give no requirement about how each branch represents environment differences.

### GDD10-G19, CONTRADICTED

Overgeneralized tool rule. Page line 331.

> Live drift alone does not trigger automated sync by default, but another source change can trigger a sync that overwrites manual edits even with self-healing disabled.

### GDD10-G19.I1, CONTRADICTED

Overgeneralized tool rule. Page line 331. Premise: With self-healing disabled, automated sync cannot overwrite a manual change.

> The note warns that an update to another source can trigger auto-sync with self-healing disabled.

### GDD10-G22, UNSUPPORTED

Signing and credential premises. Page line 334.

> The auto-sync guide supports routine deployment through Git, and the apply reference leaves the claimed cluster write credential requirement unverified.

### GDD10-G22.P2, UNSUPPORTED

Signing and credential premises. Page line 334. Premise: kubectl apply applies a configuration to a resource, which needs credentials that can change the cluster.

> The apply reference describes resource mutation and authentication inputs without establishing the write authorization required by the command.

### GDD10-G23, CONTRADICTED

Overgeneralized tool rule. Page line 335.

> The source distinguishes a fresh automatic sync from retries of a failed operation, which Argo CD can perform when retry is configured.

### GDD10-G23.I1, CONTRADICTED

Overgeneralized tool rule. Page line 335. Premise: A failed attempt cannot be retried automatically on the same inputs within the current sync operation.

> The same guide explicitly allows automatic retries of failed sync operations through the retry policy.

### GDD10-G24, UNSUPPORTED

Overgeneralized tool rule. Page line 336.

> Ignoring replicas during sync works for existing resources, and simply deleting the field can reset the running workload to one replica during migration.

### GDD10-G24.I1, CONTRADICTED

Overgeneralized tool rule. Page line 336. Premise: Removing spec.replicas by itself preserves the current replica count on the next apply of an existing Deployment.

> The HPA guide documents a possible one-time reset to the default of one replica and gives methods to avoid it.

### GDD10-101, UNSUPPORTED

Statements beyond any candidate. Page line 343.

> The candidates establish deployment from tracked manifests and leave image selection by tag or digest undocumented.

### GDD10-G25, CONTRADICTED

Overgeneralized tool rule. Page line 350.

> A staging patch isolates the edit, and the lesson's production memory patch takes precedence over changes to the corresponding base values.

### GDD10-G25.P2, CONTRADICTED

Overgeneralized tool rule. Page line 350. Premise: A base can be used in multiple overlays, so a change to the base reaches every overlay that refers to it.

> Overlays consume the shared base, and an overlay patch to the same field can preserve its own rendered value.

### GDD10-G27, UNSUPPORTED

Controller status and drift-correction premises. Page line 364.

> The captures support status and rendering checks and leave the specific error diagnostics and effect of repeated manual syncs unverified.

### GDD10-G27.I2, UNSUPPORTED

Controller status and drift-correction premises. Page line 364. Premise: The Application exposes errors useful for diagnosing rendering, permission or policy failures.

> The captures describe operation status and an error state without documenting what diagnostic details the Application exposes.

### GDD10-G27.I3, UNSUPPORTED

Controller status and drift-correction premises. Page line 364. Premise: Repeated manual syncs cannot resolve a rendering, permission or policy error.

> The automatic sync rule does not establish how repeated manual syncs behave for the listed failures.

### GDD10-G28, UNSUPPORTED

Completeness of production controls. Page line 378.

> The controls protect selected refs and paths, but leave gaps in release-tag provenance, approval of promotions, and administrators’ ability to change enforcement.

### GDD10-G28.I2, UNSUPPORTED

Completeness of production controls. Page line 378. Premise: The proposed rules ensure every new production release tag points to a commit that passed independent review.

> The tag rules described control ref operations, and the snapshots supply no mechanism that binds a new tag’s target to a reviewed commit.

### GDD10-G28.I3, CONTRADICTED

Completeness of production controls. Page line 378. Premise: The listed branch settings alone ensure approval covers the final content of every production-bound change.

> GitHub makes dismissal of stale approvals a separate option and describes the risk of adding unapproved content.

### GDD10-G28.I4, CONTRADICTED

Completeness of production controls. Page line 378. Premise: An empty bypass list also prevents a repository administrator from unilaterally removing tag enforcement.

> GitHub explicitly gives repository admins and certain custom roles permission to edit or delete rulesets.

### GDD10-G28.I5, UNSUPPORTED

Completeness of production controls. Page line 378. Premise: The controls also require independent approval for every change to the live production Application’s tracked revision.

> Argo CD documents selection of manifests by the configured tag, and the advice leaves changes to that configuration without a demonstrated review gate.

### GDD10-G28.I6, UNSUPPORTED

Completeness of production controls. Page line 378. Premise: The stated protections cover other production-affecting Git paths and preserve the integrity of CODEOWNERS.

> The overlay is only one input, and GitHub separately identifies protection of CODEOWNERS itself as necessary for repository-wide protection.

### GDD10-132, UNSUPPORTED

Exercise commands and outputs without lab evidence. Page line 609.

> The Kustomize example supports the image tag change, and the diff manual identifies normal output as the default. The manual's percent-angle tokens document custom group formats. The default output's literal < and > prefixes are unverified.

### GDD10-134, UNSUPPORTED

Exercise commands and outputs without lab evidence. Page line 615.

> The identifiers and memory limit are lab inputs. The Git and OpenSSH captures support branching, key generation and tag signing and verification. The candidates leave the required render result unverified: the edited production patch must add the limit while preserving the base image.

### GDD10-138, UNSUPPORTED

Exercise commands and outputs without lab evidence. Page line 663.

> The captures support tag verification with the configured SSH key and associate that key with the allowed principal. The claimed output remains unverified, both the printed tag and the success message naming the git namespace and learner@example.invalid.

### GDD10-141, UNSUPPORTED

Promotion target mapping. Page line 677.

> The captured docs support selecting a tag through targetRevision and requiring protected-branch reviews and checks. The shown Application points to a frontend overlay in a separate infrastructure repository, while the exercise creates v1.0.1 in the local catalog-api repository. The challenge leaves the required repository and overlay mapping unspecified, so changing the tracked revision alone cannot be shown to promote the exercise hotfix.

### GDD10-146, UNSUPPORTED

Exercise commands and outputs without lab evidence. Page line 685.

> The Git captures document signed tags, signature verification and ancestry checks, and the exercise describes a single hotfix commit off v1.0.0. The rev-list snapshot leaves its options in an unexpanded include. The candidate snapshots provide no evidence that the exercise's SSH trust configuration makes verification succeed or that the hotfix tag renders image 1.4.0 with the memory limit.

## Deployed smoke

The active Pages deployment at `370490355e46f4ff77308b6716512de2b9ec0234` served the reviewed lesson with HTTP 200. All 5 expected strings were present. The smoke record SHA-256 is `2d30e7289a6881f3f85cc5ca41cee2295d04c4990948b12204a70673de8e1418`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48189428509) · [Deployed smoke](2026-12-09-git-deep-dive-module-10-round1-deployed-smoke.json)

The Prerequisites lead owns the source repair and any later ledger adoption.
