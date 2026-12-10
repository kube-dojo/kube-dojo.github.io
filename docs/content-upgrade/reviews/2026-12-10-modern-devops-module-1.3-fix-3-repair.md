# Modern DevOps 1.3 fix-3 repair

Recorded 2026-12-10T01:27:09Z. Updated 2026-12-10T01:52:52Z after editorial 1.

The repaired page is [Module 1.3](../../../src/content/docs/prerequisites/modern-devops/module-1.3-cicd-pipelines.md). Its Git blob is `1122f57e171f465ac060c623902c7d0e34938764` and its SHA-256 is `7d656b23f4796c1aa2e7808bae4f35aba413f32643fb31a2ee0a6e4f0721b430`, committed at `4321f0b22731f49f63cbf68d460d175ed11cc272`. The [seed](../../citation-seeds/prerequisites-modern-devops-module-1.3-cicd-pipelines.json) proposes 299 claims against 28 source snapshots. Its SHA-256 is `4832846e26105d949bd7ba240cc91376175852bfa558c467df106f02b5d9f469`. The parent inventory is the fix-2 seed `6e46c217f6b09e6cfb64b85eefc53ee18ac7b5719a4d1dbbf0aa48b5e0b4f9d5` and the parent page digest `sha256:38daa87cab88c9aa1409e8cf3b65690a584e4e43cd52f0513fe3d38e29fa2013`. The prior verdict set is the [fix-round-2 verdicts](2026-12-10-modern-devops-module-1.3-fix-round-2-source-verdicts.json), SHA-256 `c0a18e358da8655c7310ffae70e5b50b3c0dc22968f6756672ea45f8048e3816`.

The scratch packet exited 0. It added no coverage waiver. Of 299 claims, 154 carry and 145 reopen: 55 `source_changed`, 18 `touched`, 9 `added`, 56 `affected`, 6 `guidance_label_changed`, and 1 `requested` (MD13-G009). Nothing was removed. Census scope is `page`, because the prior set is not coverage-complete. Changed ranges are lines 56–177, 188–201, 206–271, and 592–606. The builder puts the whole-page census on batch 1. Every batch packet names those changed ranges. There are 25 batches, at most 12 claims each. The fix-round packet must pass `--reverify MD13-G009`.

All 21 external sources rebuilt from the retained captures of the earlier fix-1 set. No seed source lacked a retained capture, so none was captured again.

The [lab proof](../../../scripts/labs/proofs/md-1.3-cicd-pipelines.json) binds this page digest. Its SHA-256 is `55e247314a4be5949d97e057a26a7551de7a68c31965af7a44834ef7825766a3`. Its six Bash blocks are unchanged. A hosted lab run on this head has not been recorded yet.

Editorial 1, task `turn-kd-41-md13fix3-ed1`, scored the previous pin `a53f9295b99a248f59357e7191036d89c5cb741f` (page SHA-256 `2d3029cb9e1615e2970a26771f5cc8cf1d5235859c9ac7f83ef3f788724c42cd`) and returned REVISE. Module sum 31/40 with D7 at 3. Lab sum 21/25. All 17 guidance claims were approved. The record is [editorial 1](2026-12-10-modern-devops-module-1.3-fix-3-editorial-1.md). The floor fix below is the response. It is not an approval of the final bytes.

Grok 4.7 (xAI) authored the page repair and the seed. The source verifier remains Claude Opus 5.5 (Anthropic), outside the author family. The editorial seat is the same model and family as that verifier, and it is outside the author family. This file is not that editorial.

## Class table

Class A is an imperative or a recommendation inside a factual claim, with no lesson-advice label. Class B is two decisions joined in one sentence. The census rows are the same classes on the rest of the page.

| Member | Where | Disposition |
| --- | --- | --- |
| MD13-C069, MD13-G010 | Recreate paragraph, lines 147 and 149 | Split. Line 147 keeps the Deployment facts, including the manual-delete exception. The choice of Recreate is new advice MD13-G010. The advice points at that paragraph instead of repeating the hand-delete sentence. |
| MD13-C071, MD13-G011 | RollingUpdate paragraph, lines 153 and 155 | Split. Line 153 keeps the two budgets and the refusal when both are 0. The choice of RollingUpdate is new advice MD13-G011. |
| MD13-C076, MD13-G012 | Revision history, lines 168 and 170 | Split. Line 168 states the default as 10 old ReplicaSets and what a rollback restores. It does not also say that all history is kept. Setting 0, or leaving the default, is new advice MD13-G012. |
| MD13-C092, MD13-G013 | Common mistake, lines 208 and 210 | Split. Line 208 states what Task 2 compares. "Compute the checksum" is new advice MD13-G013. |
| MD13-C093, MD13-G014 | Common mistake, lines 212 and 214 | Split. Line 212 states that an omitted tag is `latest` and why that tag is harder to track. Naming a digest or a tag is new advice MD13-G014. |
| MD13-C096, MD13-G015 | Common mistake, lines 220 and 222 | Split. Line 220 states that a supplied manifest submitted to the API is not a pull. Checking the manifest's origin is new advice MD13-G015. |
| MD13-C097, MD13-G016 | Common mistake, lines 224 and 226 | Split. Line 224 states what this exercise compares. Reading Trivy and using Cosign are new advice MD13-G016. Trivy and Cosign are no longer candidates of the factual claim. |
| MD13-C257, MD13-G017 | Transfer answer, lines 601 and 603 | Split. Line 601 states the digest comparison and what the exercise checksum is not. Putting the promoted digest back, and not pulling the tag again, is advice MD13-G017. |
| MD13-C067.2, MD13-C296 | Line 143 | Split. MD13-C067.2 now says only that the replacement strategy decides which Pods run during an update, and its only candidate is the Deployment page. MD13-C296 is the separate sentence that software agents pull desired-state declarations, with the OpenGitOps principles as its only candidate. MD13-C067 keeps "A pipeline can produce an artifact." |
| MD13-C075 | Canary sentence, line 166 | Reworded. The imperative "use multiple Deployments" is now the statement that a canary rollout to a subset of users or servers is multiple Deployments, one for each release, the pattern the Deployment documentation describes. |
| MD13-C069, MD13-C083, MD13-C094, MD13-C109 | StatefulSet clauses on lines 147, 193, 216, and 268 | The Recreate paragraph states the Deployment fact once. The table, the common mistake, and the quiz point back to that paragraph instead of copying the sentence. |
| MD13-C090 | Decision table, line 200 | Reworded. "Promote the digest" is now "The digest is the identity that still matches when the bytes must not change." |
| MD13-C107 | Quiz answer, line 261 | Reworded the same way. The digest is the identity that stays fixed. |
| MD13-C254 | Transfer scenario, line 594 | The heading names the check after Task 4. The setup names outcome 5 and Task 4. It does not state the comparison value. |
| MD13-C033 | Tag paragraph, line 60 | One statement that a digest is immutable, and one statement that an omitted tag means `latest`. The repeated sentences are gone. |
| MD13-C043 | Tool snapshot, lines 88–94 | The same four abbreviation sentences, each in its own paragraph. |
| MD13-C054, MD13-G001 | Jobs and stages, lines 108 and 128 | The GitHub Actions rule stays in the table. The prose and the advice point at that row instead of quoting it again. |

Checked, and not changed:

- The learning outcomes stay. They are ability statements in the opening block. Editing that block would reopen every claim.
- The decision-table canary row and the omitted-tag row already state a fact. They have no imperative.
- MD13-G002, MD13-G003, MD13-G006, MD13-G007, MD13-G008, MD13-G009, MD13-G011, MD13-G012, MD13-G013, MD13-G014, MD13-G015, MD13-G016, MD13-C079, and MD13-C080 keep their sentences. MD13-G001, MD13-G010, and MD13-G017 were shortened so they no longer repeat the table or the paragraph above.
- Exercise steps, predictions, and "Check your result" lines state the exact step. They are not product recommendations. Generalising them would make a universal the exercise does not show.

## Why unchanged advice still reopens

| Member | Reason |
| --- | --- |
| MD13-G009 | Requested. The prior advice label names a line that is now a different advice sentence. MD13-G009 is on line 182. The fix-round packet must request MD13-G009. |
| MD13-C079, MD13-C080, MD13-G006, MD13-G007, MD13-G008 | `guidance_label_changed`. The prior label line no longer contains the label. The sentences are unchanged. |

Fifty-four claims cite this page's blob. Any page edit makes them `source_changed` before a wording check. MD13-C067.2 is the fifty-fifth `source_changed` claim, because its candidate is now only the Deployment page.

## Batch plan

Page order, 12 claims a batch. Identifiers omit the `MD13-` prefix.

| Batch | Claims | Lines | Ids |
| --- | --- | --- | --- |
| 1 | 12 | 2–22 | C001–C012 |
| 2 | 12 | 23–50 | C013, C014, C015, C295, C016–C019, C023, C028, C029, C030 |
| 3 | 12 | 52–80 | C031, C032, C033, C034, G002, C035, C286, C036–C040 |
| 4 | 12 | 82–112 | C041–C050, C054, C055 |
| 5 | 12 | 113–134 | C056–C065, G001, C052 |
| 6 | 12 | 135–155 | C053, C066, G003, C067, C067.2, C296, C068, C069, G010, C070, C071, G011 |
| 7 | 12 | 157–184 | C072–C076, G012, C077, C287, G006, C078, G009, C079 |
| 8 | 12 | 186–204 | C080–C091 |
| 9 | 12 | 208–233 | C092, G013, C093, G014, C094, C095, C096, G015, C097, G016, C098, C099 |
| 10 | 12 | 238–261 | C100–C104.5, C105–C107 |
| 11 | 12 | 266–289 | C108–C110, G007, C111–C118 |
| 12 | 12 | 290–321 | C119–C130 |
| 13 | 12 | 322–350 | C288, C131–C141 |
| 14 | 12 | 352–381 | C142–C153 |
| 15 | 12 | 383–415 | C154–C165 |
| 16 | 12 | 416–439 | C166–C176, C178 |
| 17 | 12 | 443–470 | C179, C180, G008, C181–C185, C289, C186–C188 |
| 18 | 12 | 471–491 | C189–C200 |
| 19 | 12 | 494–517 | C201–C209, C290–C292 |
| 20 | 12 | 518–529 | C293, C210–C213, C217–C223 |
| 21 | 12 | 530–560 | C224, C227, C228, C230–C238 |
| 22 | 12 | 562–584 | C239–C242, C244, C245, C294, C243, C246, C247, C249, C250 |
| 23 | 12 | 585–613 | C252–C257, G017, C258–C262 |
| 24 | 12 | 614–628 | C263–C274 |
| 25 | 11 | 629–642 | C275–C285 |

## New claims

Each premise is an exact substring of its captured source. Where the capture breaks a sentence, the break is kept.

MD13-C296, line 143, factual. "Software agents automatically pull the desired state declarations from the source." Candidate: OpenGitOps principles v1.0.0. No premises.

MD13-G010, line 149. Candidate: the Kubernetes Deployment page.

| ID | Premise |
| --- | --- |
| P1 | All existing Pods are killed before new ones are created when .spec.strategy.type==Recreate. |
| P2 | This will only guarantee Pod termination previous to creation for upgrades. |
| P3 | If you manually delete a Pod, the lifecycle is controlled by the ReplicaSet and the replacement will be created immediately (even if the old Pod is still in a Terminating state). |

P3 breaks after "the" in the capture.

MD13-G011, line 155. Candidate: the Kubernetes Deployment page.

| ID | Premise |
| --- | --- |
| P1 | The Deployment updates Pods in a rolling update fashion (gradually scale down the old ReplicaSets and scale up the new one) when .spec.strategy.type==RollingUpdate. |
| P2 | .spec.strategy.rollingUpdate.maxUnavailable is an optional field that specifies the maximum number of Pods that can be unavailable during the update process. |
| P3 | .spec.strategy.rollingUpdate.maxSurge is an optional field that specifies the maximum number of Pods that can be created over the desired number of Pods. |

P1 breaks after "update". P2 breaks after "number". P3 breaks after "Pods".

MD13-G012, line 170. Candidate: the Kubernetes Deployment page.

| ID | Premise |
| --- | --- |
| P1 | By default, all of the Deployment's rollout history is kept in the system so that you can rollback anytime you want |
| P2 | By default, it is 10. |
| P3 | Explicitly setting this field to 0, will result in cleaning up all the history of your Deployment thus that Deployment will not be able to roll back. |
| P4 | when you roll back to an earlier revision, only the Deployment's Pod template part is rolled back. |

P2 breaks after "default,". P3 breaks after "Deployment". P4 breaks after "is".

MD13-G013, line 210. Candidate: the Debian sha256sum manual. P1 is "Print or check SHA256 (256-bit) checksums."

MD13-G014, line 214. Candidate: the Kubernetes images page.

| ID | Premise |
| --- | --- |
| P1 | If you don't specify a tag, Kubernetes assumes you mean the tag latest. |
| P2 | You should avoid using the :latest tag when deploying containers in production as it is harder to track which version of the image is running and more difficult to roll back properly. |
| P3 | Instead, specify a meaningful tag such as v1.42.0 and/or a digest. |
| P4 | Tags can be moved to point to different images, but digests are fixed. |

P2 breaks after "as" and after "to".

MD13-G015, line 222. Candidate: OpenGitOps principles v1.0.0. P1 is "Software agents automatically pull the desired state declarations from the source."

MD13-G016, line 226. Candidates: the Trivy README at v0.77.0 and the Cosign README at v3.1.6.

| ID | Premise |
| --- | --- |
| P1 | Known vulnerabilities (CVEs) |
| P2 | IaC issues and misconfigurations |
| P3 | Container Signing, Verification and Storage in an OCI registry. |
| P4 | Note that these signed payloads include the digest of the container image |

MD13-G017, line 603. Candidate: the Kubernetes images page. P1 is "Tags can be moved to point to different images, but digests are fixed."

The passing editorial on the final bytes must approve every guidance claim for page digest `sha256:7d656b23f4796c1aa2e7808bae4f35aba413f32643fb31a2ee0a6e4f0721b430`: MD13-G001, G002, G003, G006, G007, G008, G009, G010, G011, G012, G013, G014, G015, G016, G017, C079, and C080.

## What this record does not do

Editorial 1 refused the previous pin. The second editorial of the final bytes has not run. The section-2 round has not started. No verdict in this file is a judgment of these bytes.
