# Modern DevOps 1.3 fix-3 repair

Recorded 2026-12-10T01:27:09Z.

The repaired page is [Module 1.3](../../../src/content/docs/prerequisites/modern-devops/module-1.3-cicd-pipelines.md). Its Git blob is `8b9bf67e03907ee91698e84f03b2b55ff649d2a8` and its SHA-256 is `2d3029cb9e1615e2970a26771f5cc8cf1d5235859c9ac7f83ef3f788724c42cd`, committed at `b8bd61e0eccdf9fdd36f9ad5660d53630d9c7c3b`. The [seed](../../citation-seeds/prerequisites-modern-devops-module-1.3-cicd-pipelines.json) proposes 299 claims against 28 source snapshots. Its SHA-256 is `053ae51dec33a78c00decfadc643fb3492d6430324bdae166cd3cb818261c8f8`. The parent inventory is the fix-2 seed `6e46c217f6b09e6cfb64b85eefc53ee18ac7b5719a4d1dbbf0aa48b5e0b4f9d5` and the parent page digest `sha256:38daa87cab88c9aa1409e8cf3b65690a584e4e43cd52f0513fe3d38e29fa2013`. The prior verdict set is the [fix-round-2 verdicts](2026-12-10-modern-devops-module-1.3-fix-round-2-source-verdicts.json), SHA-256 `c0a18e358da8655c7310ffae70e5b50b3c0dc22968f6756672ea45f8048e3816`.

The scratch packet exited 0. It added no coverage waiver. Of 299 claims, 188 carry and 111 reopen: 55 `source_changed`, 12 `touched`, 9 `added`, 30 `affected`, 4 `guidance_label_changed`, and 1 `requested`. Nothing was removed. Census scope is `page`, because the prior set is not coverage-complete. Changed ranges are lines 135–171, 182–195, 200–265, and 586–600. Batch 1 holds the first changed lines and owns the whole-page census. Every batch packet names those changed ranges. There are 10 batches, at most 12 claims each.

All 21 external sources rebuilt from the retained captures of the earlier fix-1 set. No seed source lacked a retained capture, so none was captured again.

The [lab proof](../../../scripts/labs/proofs/md-1.3-cicd-pipelines.json) binds this page digest. Its SHA-256 is `942c332d40fdd3d2d2872ad453e32606565af4b296ea7b4fc5f772ea3fb20692`. Its six Bash blocks are unchanged. A hosted lab run on this head has not been recorded yet.

Grok 4.7 (xAI) authored the page repair and the seed. The source verifier remains Claude Opus 5.5 (Anthropic), outside the author family. The editorial seat is the same model and family as that verifier, and it is outside the author family. This file is not that editorial.

## Class table

Class A is an imperative or a recommendation inside a factual claim, with no lesson-advice label. Class B is two decisions joined in one sentence. The census rows are the same classes on the rest of the page.

| Member | Where | Disposition |
| --- | --- | --- |
| MD13-C069, MD13-G010 | Recreate paragraph, lines 141 and 143 | Split. Line 141 keeps the Deployment facts, including the manual-delete exception. The choice of Recreate, and the warning not to expect that gap on a hand delete, is new advice MD13-G010. |
| MD13-C071, MD13-G011 | RollingUpdate paragraph, lines 147 and 149 | Split. Line 147 keeps the two budgets and the refusal when both are 0. The choice of RollingUpdate is new advice MD13-G011. |
| MD13-C076, MD13-G012 | Revision history, lines 162 and 164 | Split. Line 162 keeps the limit, the default, and what a rollback restores. Setting 0, or leaving the default, is new advice MD13-G012. |
| MD13-C092, MD13-G013 | Common mistake, lines 202 and 204 | Split. Line 202 states what Task 2 compares. "Compute the checksum" is new advice MD13-G013. |
| MD13-C093, MD13-G014 | Common mistake, lines 206 and 208 | Split. Line 206 states that an omitted tag is `latest` and why that tag is harder to track. Naming a digest or a tag is new advice MD13-G014. |
| MD13-C096, MD13-G015 | Common mistake, lines 214 and 216 | Split. Line 214 states that a supplied manifest submitted to the API is not a pull. Checking the manifest's origin is new advice MD13-G015. |
| MD13-C097, MD13-G016 | Common mistake, lines 218 and 220 | Split. Line 218 states what this exercise compares. Reading Trivy and using Cosign are new advice MD13-G016. Trivy and Cosign are no longer candidates of the factual claim. |
| MD13-C257, MD13-G017 | Transfer answer, lines 595 and 597 | Split. Line 595 states the digest comparison and what the exercise checksum is not. "Do not pull that tag again" is new advice MD13-G017. |
| MD13-C067.2, MD13-C296 | Line 137 | Split. MD13-C067.2 now says only that the replacement strategy decides which Pods run during an update, and its only candidate is the Deployment page. MD13-C296 is the separate sentence that software agents pull desired-state declarations, with the OpenGitOps principles as its only candidate. MD13-C067 keeps "A pipeline can produce an artifact." |
| MD13-C075 | Canary sentence, line 160 | Reworded. The imperative "use multiple Deployments" is now the statement that a canary rollout to a subset of users or servers is multiple Deployments, one for each release, the pattern the Deployment documentation describes. |
| MD13-C069, MD13-C083, MD13-C094, MD13-C109 | StatefulSet clauses on lines 141, 187, 210, and 262 | Reworded. "Consider a StatefulSet" is now the statement that the Deployment documentation names a StatefulSet for an "at most" guarantee for Pods. |
| MD13-C090 | Decision table, line 194 | Reworded. "Promote the digest" is now "The digest is the identity that still matches when the bytes must not change." |
| MD13-C107 | Quiz answer, line 255 | Reworded the same way. The digest is the identity that stays fixed. |
| MD13-C254 | Transfer scenario, line 588 | Reworded. "Use the image digest" is now "The comparison value is the image digest." |

Checked, and not changed:

- The learning outcomes stay. They are ability statements in the opening block. Editing that block would reopen every claim.
- The `:latest` paraphrase beside the labelled digest advice stays. That advice is already MD13-G002.
- The decision-table canary row and the omitted-tag row already state a fact. They have no imperative.
- "You change that by modifying the revision history limit" stays on line 162. It describes the field. The choice to set 0 or leave the default is MD13-G012.
- Existing labelled advice is byte-identical. Inserted lines moved MD13-G006, MD13-G009, MD13-C079, MD13-C080, MD13-G007, and MD13-G008.
- Exercise steps, predictions, and "Check your result" lines state the exact step. They are not product recommendations. Generalising them would make a universal the exercise does not show.

## Why unchanged advice still reopens

| Member | Reason |
| --- | --- |
| MD13-G009 | Requested. The prior advice label names line 170. That line is now MD13-G006. MD13-G009 itself is on line 176. The fix-round packet must request MD13-G009 so the new judgment records line 176. |
| MD13-C079, MD13-C080, MD13-G007, MD13-G008 | `guidance_label_changed`. The prior label line no longer contains the label. The sentences are unchanged. |
| MD13-G006 | `affected`. Its sentence is unchanged and now sits inside a changed range. Its prior label line is the new MD13-G012. |

Fifty-four claims cite this page's blob. Any page edit makes them `source_changed` before a wording check. MD13-C067.2 is the fifty-fifth `source_changed` claim, because its candidate is now only the Deployment page.

## Batch plan

| Batch | Claims | Lines | Ids |
| --- | --- | --- | --- |
| 1 | 12 | 29–139 | MD13-C295, C028, C030, C031, C032, C286, C040, C066, C067, C067.2, C296, C068 |
| 2 | 12 | 141–166 | MD13-C069, G010, C070, C071, G011, C072, C073, C074, C075, C076, G012, C077 |
| 3 | 12 | 168–191 | MD13-C287, G006, G009, C079, C080, C081, C082, C083, C084, C085, C086, C087 |
| 4 | 12 | 192–218 | MD13-C088, C089, C090, C092, G013, C093, G014, C094, C095, C096, G015, C097 |
| 5 | 12 | 220–246 | MD13-G016, C098, C099, C100, C101, C102, C103, C104, C104.2, C104.3, C104.4, C104.5 |
| 6 | 12 | 248–324 | MD13-C105, C106, C107, C108, C109, G007, C111, C120, C122, C123, C127, C134 |
| 7 | 12 | 328–400 | MD13-C135, C136, C137, C140, C142, C152, C153, C156, C157, C158, C160, C162 |
| 8 | 12 | 422–497 | MD13-C174, C176, C178, C179, C180, G008, C182, C197, C199, C200, C202, C204 |
| 9 | 12 | 532–595 | MD13-C231, C234, C235, C236, C237, C239, C241, C253, C254, C255, C256, C257 |
| 10 | 3 | 597–608 | MD13-G017, C260, C263 |

## New claims

Each premise is an exact substring of its captured source. Where the capture breaks a sentence, the break is kept.

MD13-C296, line 137, factual. "Software agents automatically pull the desired state declarations from the source." Candidate: OpenGitOps principles v1.0.0. No premises.

MD13-G010, line 143. Candidate: the Kubernetes Deployment page.

| ID | Premise |
| --- | --- |
| P1 | All existing Pods are killed before new ones are created when .spec.strategy.type==Recreate. |
| P2 | This will only guarantee Pod termination previous to creation for upgrades. |
| P3 | If you manually delete a Pod, the lifecycle is controlled by the ReplicaSet and the replacement will be created immediately (even if the old Pod is still in a Terminating state). |

P3 breaks after "the" in the capture.

MD13-G011, line 149. Candidate: the Kubernetes Deployment page.

| ID | Premise |
| --- | --- |
| P1 | The Deployment updates Pods in a rolling update fashion (gradually scale down the old ReplicaSets and scale up the new one) when .spec.strategy.type==RollingUpdate. |
| P2 | .spec.strategy.rollingUpdate.maxUnavailable is an optional field that specifies the maximum number of Pods that can be unavailable during the update process. |
| P3 | .spec.strategy.rollingUpdate.maxSurge is an optional field that specifies the maximum number of Pods that can be created over the desired number of Pods. |

P1 breaks after "update". P2 breaks after "number". P3 breaks after "Pods".

MD13-G012, line 164. Candidate: the Kubernetes Deployment page.

| ID | Premise |
| --- | --- |
| P1 | By default, all of the Deployment's rollout history is kept in the system so that you can rollback anytime you want |
| P2 | By default, it is 10. |
| P3 | Explicitly setting this field to 0, will result in cleaning up all the history of your Deployment thus that Deployment will not be able to roll back. |
| P4 | when you roll back to an earlier revision, only the Deployment's Pod template part is rolled back. |

P2 breaks after "default,". P3 breaks after "Deployment". P4 breaks after "is".

MD13-G013, line 204. Candidate: the Debian sha256sum manual. P1 is "Print or check SHA256 (256-bit) checksums."

MD13-G014, line 208. Candidate: the Kubernetes images page.

| ID | Premise |
| --- | --- |
| P1 | If you don't specify a tag, Kubernetes assumes you mean the tag latest. |
| P2 | You should avoid using the :latest tag when deploying containers in production as it is harder to track which version of the image is running and more difficult to roll back properly. |
| P3 | Instead, specify a meaningful tag such as v1.42.0 and/or a digest. |
| P4 | Tags can be moved to point to different images, but digests are fixed. |

P2 breaks after "as" and after "to".

MD13-G015, line 216. Candidate: OpenGitOps principles v1.0.0. P1 is "Software agents automatically pull the desired state declarations from the source."

MD13-G016, line 220. Candidates: the Trivy README at v0.77.0 and the Cosign README at v3.1.6.

| ID | Premise |
| --- | --- |
| P1 | Known vulnerabilities (CVEs) |
| P2 | IaC issues and misconfigurations |
| P3 | Container Signing, Verification and Storage in an OCI registry. |
| P4 | Note that these signed payloads include the digest of the container image |

MD13-G017, line 597. Candidate: the Kubernetes images page. P1 is "Tags can be moved to point to different images, but digests are fixed."

The editorial on these bytes must approve every guidance claim for this page digest: MD13-G001, G002, G003, G006, G007, G008, G009, G010, G011, G012, G013, G014, G015, G016, G017, C079, and C080.

## What this record does not do

The editorial review of these bytes has not run. The section-2 round has not started. No verdict in this file is a judgment of these bytes.
