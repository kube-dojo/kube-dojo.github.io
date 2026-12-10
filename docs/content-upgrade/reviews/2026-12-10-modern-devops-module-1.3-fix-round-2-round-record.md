# Modern DevOps 1.3 source verification, fix round 2

The source receipt refused with `material_omissions`. Of 290 claims, 289 are SUPPORTED, 1 is UNSUPPORTED and 0 are CONTRADICTED. Guidance premises are 31 SUPPORTED, 0 UNSUPPORTED and 0 CONTRADICTED. The verifier reported 5 material omissions. This seed has no parent inventory, so the round loaded no prior verdicts and adjudicated nothing. The page stays unaccepted. [Combined verdicts](2026-12-10-modern-devops-module-1.3-fix-round-2-source-verdicts.json)

## Frozen inputs

[PR #4635](https://github.com/kube-dojo/kube-dojo.github.io/pull/4635) merged at `b69fe9c01da0338eb00114a610e32063e06effdf`. Grok 4.7 (xAI) authored the repair and the seed. The lesson has Git blob `d1dfde8e9152019d4073b71a2f01bbb83c9048b6` and SHA-256 `38daa87cab88c9aa1409e8cf3b65690a584e4e43cd52f0513fe3d38e29fa2013`. The [seed](../../citation-seeds/prerequisites-modern-devops-module-1.3-cicd-pipelines.json) has SHA-256 `6e46c217f6b09e6cfb64b85eefc53ee18ac7b5719a4d1dbbf0aa48b5e0b4f9d5`, 290 claims and 28 candidates, and no parent. [Lesson](../../../src/content/docs/prerequisites/modern-devops/module-1.3-cicd-pipelines.md) · [Repair record](2026-12-09-modern-devops-module-1.3-fix-2-repair.md)

The packet SHA-256 is `59f131084bf4f96cb847b56886a64ea4e1b06f00d7b2f6f61896264a9b0f587e`. Every batch used pin `b69fe9c01da0338eb00114a610e32063e06effdf`.

The uncommitted merge keeps absolute batch start and finish times. Its SHA-256 is `e0978bf3ab2d4858fd46e8c63501437a5258ad8ebce26bec336c702d260a8b60` (266385 bytes). The committed verdict file is that object with `started_at` and `finished_at` removed and `duration_s` kept. Its SHA-256 is `c0a18e358da8655c7310ffae70e5b50b3c0dc22968f6756672ea45f8048e3816` (263360 bytes). Parsing both objects found 50 differences. Each difference is `started_at` or `finished_at` on one of the 25 batches, and each of those fields is present only in the uncommitted merge.

## Editorial, hosted execution and publication

[Claude Opus 5.5's editorial](2026-12-09-modern-devops-module-1.3-fix-2-editorial.md) approved this page digest at 33/40 for the lesson and 22/25 for the exercise, with nine of nine advice claims and no material finding. The [guidance record](2026-12-09-modern-devops-module-1.3-fix-2-guidance-editorial.json) has file SHA-256 `51aa750ca951e84ab666c1935ae1cc7435d208368f355876a6672e6b7a988ec2`. The editorial reviewer and the source verifier are both Anthropic. Both are outside the seed author's xAI family. This round does not change the page, so it does not open another editorial.

The proof SHA-256 is `68505e891761a6cead31aed6d808da07672ae626b42fc35e74211093efe7166c`. The main-push lab on the repair merge completed successfully. [Lab proofs on kind](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48430984525) run `48430984525`, job `148757234526`, checkout `b69fe9c01da0338eb00114a610e32063e06effdf`, artifact `16348141725`.

The live lesson returned HTTP 200 at `2026-12-10T00:41:34.133248+00:00` and passed all six exact HTML checks. The served HTML has SHA-256 `b4535185a59dba4831c0ef03411e40f604b547fb6e313d85a0f580403f033eda`. Pages run `48430984566` deployed `b69fe9c01da0338eb00114a610e32063e06effdf`. The smoke file SHA-256 is `f3e55a243189120513fc8162b7786b7008962ea9f47bec99501995782532b860`. [Deployed smoke](2026-12-10-modern-devops-module-1.3-fix-round-2-deployed-smoke.json)

## Validated source batches

Every merged batch used attested Claude Opus 5.5 in read-only Claude Code at high effort. The runner checked the task, nonce, pin, reply digest and packet bindings before merge. Batch 1 carried the whole-page omission census. Later batches returned an empty omission list.

| Batch | Task | Nonce | Seconds | S / U / C | Omissions |
| ---: | --- | --- | ---: | --- | ---: |
| 1 | `turn-kd-41-md13fix2-verify-1-b01` | `25f12267c881478c87b69268bf542244` | 121.502 | 12 S / 0 U / 0 C | 5 |
| 2 | `turn-kd-41-md13fix2-verify-1-b02c` | `d0d71a1751c54bd0b787297bb1ac7051` | 87.138 | 12 S / 0 U / 0 C | 0 |
| 3 | `turn-kd-41-md13fix2-verify-1-b03b` | `e945bbe2a1f94182acab1c0ceb0ba1a5` | 98.478 | 12 S / 0 U / 0 C | 0 |
| 4 | `turn-kd-41-md13fix2-verify-1-b04` | `ff2787042754468588a38d36e0c67e5f` | 83.219 | 12 S / 0 U / 0 C | 0 |
| 5 | `turn-kd-41-md13fix2-verify-1-b05` | `920944107c464894aa33e0091d8f43d3` | 86.208 | 12 S / 0 U / 0 C | 0 |
| 6 | `turn-kd-41-md13fix2-verify-1-b06` | `9f3f901f49bd49239ecb99071ed06e22` | 93.038 | 11 S / 1 U / 0 C | 0 |
| 7 | `turn-kd-41-md13fix2-verify-1-b07c` | `4fc2a7a1f0454059a91c4d79ad0bab60` | 115.175 | 12 S / 0 U / 0 C | 0 |
| 8 | `turn-kd-41-md13fix2-verify-1-b08` | `bd166032afae405eb6b2aa1aa389057d` | 69.938 | 12 S / 0 U / 0 C | 0 |
| 9 | `turn-kd-41-md13fix2-verify-1-b09` | `1223628ec3ab43c8a45d9532444c1cf8` | 72.223 | 12 S / 0 U / 0 C | 0 |
| 10 | `turn-kd-41-md13fix2-verify-1-b10b` | `a4ef2ad25f2b4e07817fc27ea7458264` | 94.411 | 12 S / 0 U / 0 C | 0 |
| 11 | `turn-kd-41-md13fix2-verify-1-b11` | `e7b5ed4583524e9b82795df19f8e559f` | 77.208 | 12 S / 0 U / 0 C | 0 |
| 12 | `turn-kd-41-md13fix2-verify-1-b12` | `38b3fca10b054aac87a110698ceb7fe1` | 65.089 | 12 S / 0 U / 0 C | 0 |
| 13 | `turn-kd-41-md13fix2-verify-1-b13` | `12cfa19b1e7949fa8fba57542f2c5826` | 66.811 | 12 S / 0 U / 0 C | 0 |
| 14 | `turn-kd-41-md13fix2-verify-1-b14` | `477a25ecb6e3450fb028a22d6a05e927` | 63.379 | 12 S / 0 U / 0 C | 0 |
| 15 | `turn-kd-41-md13fix2-verify-1-b15` | `317aa64b12c84e2b94ab1dbab992e2bd` | 59.418 | 12 S / 0 U / 0 C | 0 |
| 16 | `turn-kd-41-md13fix2-verify-1-b16` | `af39728338e84775840dea626b5b8c23` | 94.549 | 12 S / 0 U / 0 C | 0 |
| 17 | `turn-kd-41-md13fix2-verify-1-b17` | `bb9f25769f0a457386dc713269d190d5` | 45.939 | 12 S / 0 U / 0 C | 0 |
| 18 | `turn-kd-41-md13fix2-verify-1-b18` | `29d176b9a87f402c8ae202202e211717` | 89.33 | 12 S / 0 U / 0 C | 0 |
| 19 | `turn-kd-41-md13fix2-verify-1-b19` | `fb470a9a2e924aa1ab5e6d0eee610674` | 52.251 | 12 S / 0 U / 0 C | 0 |
| 20 | `turn-kd-41-md13fix2-verify-1-b20` | `35bb8e3d59724d4bb1506ec34b6f7b33` | 68.195 | 12 S / 0 U / 0 C | 0 |
| 21 | `turn-kd-41-md13fix2-verify-1-b21c` | `629eda6b3f154b8d8842f46b7fee0540` | 85.568 | 12 S / 0 U / 0 C | 0 |
| 22 | `turn-kd-41-md13fix2-verify-1-b22` | `c5c6f9b6392745dfaa236a5eb67a7a73` | 57.801 | 12 S / 0 U / 0 C | 0 |
| 23 | `turn-kd-41-md13fix2-verify-1-b23` | `b6d8a6d6cd9d49929fa5510432037a52` | 60.958 | 12 S / 0 U / 0 C | 0 |
| 24 | `turn-kd-41-md13fix2-verify-1-b24` | `84963e608bbd422cb433aed4de04d00f` | 40.051 | 12 S / 0 U / 0 C | 0 |
| 25 | `turn-kd-41-md13fix2-verify-1-b25` | `b1d7788190c34032abe8b461ad22f327` | 19.94 | 2 S / 0 U / 0 C | 0 |

### Replies that were not merged

Each row below settled `done` on the same pin. None of these replies was edited, and none entered the merged verdict file. A later reply for that batch did.

| Batch | Task | Nonce | Seconds | Reply SHA-256 | Why it was not merged |
| ---: | --- | --- | ---: | --- | --- |
| 2 | `turn-kd-41-md13fix2-verify-1-b02` | `efe605cfb0554da999feff0438983834` | 90.596 | `59bd8892effc7ab92b1d63a72e062514e6b5d986b5e233a240af4beb7c9a8d97` | The judgments array was named `verdicts`. |
| 2 | `turn-kd-41-md13fix2-verify-1-b02b` | `b4a3b71410f2405ea151ad6a5e96dbcf` | 106.015 | `a77987b5a3d55e1777f6576eebaec944011d299a26723cb613f03b3efd8969c9` | The reply was wrapped in a markdown fence. |
| 3 | `turn-kd-41-md13fix2-verify-1-b03` | `bcd581414e7645b18a9f3930828c5e6c` | 107.285 | `92b84e8be341288a24381f792b268af6799601e2e5c1da85261ca3169d1849f0` | The reply was wrapped in a markdown fence. |
| 7 | `turn-kd-41-md13fix2-verify-1-b07` | `9178ecacd0b04f4987c9e6cf79fb262f` | 107.414 | `2198ae11cfef51f5c994c3798088db083ceca573018ae3d7f11c5b562ef0f9d7` | `MD13-G009` declares no premises. The reply added two. |
| 7 | `turn-kd-41-md13fix2-verify-1-b07b` | `35f30a4318d24508ac20436d599cb752` | 106.941 | `d41f63c1ab10ac3b140f5a1d87f8e62b0bef1f2d833a0a40cf009d2d9370c6ea` | The `MD13-C076` rationale was 83 words. |
| 10 | `turn-kd-41-md13fix2-verify-1-b10` | `cb7a365dc2774cb58334f2ec86f8bfc7` | 119.115 | `27d0eeba125135cb7123d601277577942e3c557fdc09620c2f828a92af542174` | Prose preceded the JSON object. |
| 21 | `turn-kd-41-md13fix2-verify-1-b21` | `34341e772044448883836fee9a6d69bd` | 65.209 | `2c3ebbf2b0cc29e0e71196f7bdc9c1e872049e7dac1188962cdfc365f2d3e24d` | The reply had 11 of 12 claims and omitted `MD13-C242`. |
| 21 | `turn-kd-41-md13fix2-verify-1-b21b` | `d12a2d3fc3c341e6908a72af5268f6e0` | 68.055 | `ef7c394ec55300a86b8a72a816b783fdba3597c6424579f9c7a442f9b22742c7` | The reply had 11 of 12 claims and omitted `MD13-C242`. |

## Receipt replay

`receipt` exited 1. It wrote no receipt file. Its diagnostic was:

> {"status": "material_omissions", "retryable": false, "detail": "verifier found omitted or unreviewed material claims"}

`check` on the same judgments exited 1 at `claim_verdict` before reading the ledger:

> {"status": "claim_verdict", "retryable": false, "detail": "claim MD13-C067.2 is not SUPPORTED (UNSUPPORTED)"}

The retained-capture replay matched all 21 external sources in the packet. The live ledger has 52 rows and zero rows for this lesson. A positive overlay and a contradicted control need a receipt, and this round has none.

## Finding classes

| Class | Members | Smallest fix |
| --- | --- | --- |
| `material_omissions` | The five census rows below | Label each sentence as lesson advice and give it a guidance claim, or remove the imperative. This round does not change the page. |
| `claim_verdict` | `MD13-C067.2` | Separate who is running during the update from who fetches the desired state. This round does not change the page. |

## Verifier findings

The rows below retain the verifier's wording.

### Omissions

- Line 141 (inside factual claim MD13-C069): unlabelled advice 'Choose Recreate when an upgrade must not run old and new Pods together, and accept the gap. Do not expect the same gap when a person deletes one Pod.' It is not marked **Lesson advice.** and no guidance claim covers it.
- Line 145 (inside MD13-C071): unlabelled advice 'Choose RollingUpdate when the workload should keep serving on the old Pods while new ones start, and spend the unavailable budget or the surge budget to make the overlap possible.' It is not labelled as lesson advice.
- Line 158 (inside MD13-C076): unlabelled advice 'Set the limit to 0 when you accept that you cannot roll the Pod template back. Leave the default when you still want that history.' It is not labelled as lesson advice.
- Lines 196, 198, 204 and 206 (Common Mistakes, MD13-C092/C093/C096/C097): unlabelled imperatives such as 'Compute the checksum of the file you intend to copy', 'Name a digest, or a tag you mean, before the manifest ships', 'Check where the manifest came from' and 'Use Cosign verification to check a signed image digest'. Each is advice that is not labelled as lesson advice, and no premise-backed guidance claim covers it.
- Line 581 (inside MD13-C257, Transfer answer): unlabelled advice 'Do not pull that tag again and treat it as the promoted image.' It is not labelled as lesson advice.

### MD13-C067.2, UNSUPPORTED

Page lines 137–137. The claim text is "Replacing Pods is a different decision: who is running during the update, and who fetches the desired state." The cited source is the Deployment document, snapshot `sha256:bcc206709737fc3ba4ea04f6dbdc57856a270e3e4e5e5f15f769f4a8bff9aaa2`, quote ".spec.strategy specifies the strategy used to replace old Pods by new ones.", locator "Deployments, Writing a Deployment Spec > Strategy".

> The Deployment docs tie the replacement strategy to which Pods run during an update, so that half is supported. Nothing ties Pod replacement to who fetches desired state. OpenGitOps principle 3 is a separate property about agents pulling declarations. The page itself later says a strategy type does not pull, and that the strategy applies only after a declaration is applied. The sentence merges the two decisions.

Recorded 2026-12-10T00:42:00Z. Acceptance is not requested.
