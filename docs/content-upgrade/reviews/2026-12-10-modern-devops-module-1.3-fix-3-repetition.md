# Modern DevOps 1.3 fix-3 repetition repair

Parent inventory is the fix-2 seed `6e46c217f6b09e6cfb64b85eefc53ee18ac7b5719a4d1dbbf0aa48b5e0b4f9d5`, page digest `38daa87cab88c9aa1409e8cf3b65690a584e4e43cd52f0513fe3d38e29fa2013`. Prior verdicts are the fix-round-2 set `c0a18e358da8655c7310ffae70e5b50b3c0dc22968f6756672ea45f8048e3816`. That set has no flips, so it can parent this round. Guidance policy stays `author-guidance-v1` on both sides.

The repaired page is [Module 1.3](../../../src/content/docs/prerequisites/modern-devops/module-1.3-cicd-pipelines.md). Its Git blob is `5ba00abb63136f911510daff1726de07d1dfe468` and its SHA-256 is `771d914ad56fd787c6757657a7e00eaa8841528fed1064e7c9c433faa6211dd4`, committed at `608dbee388d6667c177952f78e4ab45557bbdd86`. The page is still 620 lines. Eight teaching lines differ from `4ccc5bd0fb850df681c4c28077e06d65e63d7791`. Every other teaching line is byte-identical to that head. The [seed](../../citation-seeds/prerequisites-modern-devops-module-1.3-cicd-pipelines.json) proposes 292 claims against 28 source snapshots (21 external, 7 git). Its SHA-256 is `16a27c73b46a99eaabed6b699aa01981f4e3003ebf74f79e56b359bbff896fc6`. All 21 external captures match the retained raw captures from the parent round. No source was recaptured. The scratch packet exited 0. Its SHA-256 is `c33a56ea7501cbfb7fff99da8f5a89caaf55cbb0c12bf1913fca89a511fa57d4`. It reported no literal gap and no unwaived cited-link gap. Recorded 2026-12-10T03:51:40Z.

Lineage against the parent seed and the fix-round-2 verdicts: carried 153, reverified 139. Of the reverified claims, 58 are `source_changed`, 60 are `affected`, 19 are `touched`, and 2 are `added`. None were removed. Census scope is the whole page, because the prior set reported omissions. Changed ranges are lines 31–165, 176–189, 194–251, and 572–584.

The batch plan holds at most 12 reverified claims, in seed order. There are 12 batches. Batch 1 owns the omission census, and its packet names the changed ranges above.

| Batch | Claims |
| --- | --- |
| 1 | MD13-C295, C016, C017, C018, C019, C023, C028, C029, C030, C031, C032, C033 |
| 2 | MD13-C034, G002, C035, C286, C036, C037, C038, C039, C040, C041, C042, C043 |
| 3 | MD13-C044, C045, C046, C047, C048, C049, C050, C054, C055, C056, C057, C058 |
| 4 | MD13-C059, C060, C061, C062, C063, C064, C065, G001, C052, C053, C066, G003 |
| 5 | MD13-C067, C067.2, C067.3, C068, C069, C070, C071, C072, C073, C074, C075, C076 |
| 6 | MD13-G018, C077, C287, G006, C081, C082, C083, C084, C085, C086, C087, C088 |
| 7 | MD13-C089, C090, C092, C093, C094, C095, C096, C097, C098, C099, C100, C101 |
| 8 | MD13-C102, C103, C104, C104.2, C104.3, C104.4, C104.5, C105, C106, C107, C108, C109 |
| 9 | MD13-C111, C120, C122, C123, C127, C134, C135, C136, C137, C140, C142, C152 |
| 10 | MD13-C153, C156, C157, C158, C160, C162, C174, C176, C178, C179, C180, C182 |
| 11 | MD13-C197, C199, C200, C202, C204, C231, C234, C235, C236, C237, C239, C241 |
| 12 | MD13-C253, C254, C255, C256, C257, C260, C263 |

The [lab proof](../../../scripts/labs/proofs/md-1.3-cicd-pipelines.json) binds the new page digest. Its SHA-256 is `88735d7d388676a9940e43354cbbb4d109122b5d754ea4671b58ea407e7b5d56`. Its six Bash blocks are unchanged, at lines 300, 347, 394, 447, 491, and 557. The proof check bound all six. The site-health check reported 0 errors.

Grok 4.7 (xAI) authored the page repair and the seed. The source verifier for the round that follows is Claude Opus 5.5 (Anthropic), outside the author family. The editorial seat is the same model and family as that verifier, and it is outside the author family.

## What editorial 2 required

Editorial 2 returned REVISE. Its closing verdict: "All ten guidance claims are approved. The citation gate passes, and the lab passes at 21/25. The module fails: D7 is 3, so the sum is 31/40, and prediction clause 1 fails at line 574. Lines 141 and 198 are changed lines that repeat a neighbouring fact, and the rubric counts that against engagement."

The same reply required: put the outcome sentence first at line 574; keep one Recreate-ordering statement and one hand-delete statement at line 141; give line 198 its own consequence instead of copying decision-guide row 187; stop restating table rows 94 and 95 at line 102, and do not let lines 102 and 122 both carry the full GitHub Actions and GitLab rules; drop either line 60's closing digest sentence or line 64's.

## Census

The census reads every sentence against the same line, the neighbouring three lines, and a table row the sentence sits beside. Each pair is merged, pointed at, or kept. No step, diagram, exercise, quiz item, or advice label was cut.

| Pair | Lines | Disposition |
| --- | --- | --- |
| Concrete failure, twice in one sentence | 35 | The gain sentence repeated the glossary's "concrete failure". That sentence is cut. The glossary sentences and the cost of stopping before production stay. |
| Digest is the identity for unchanged bytes | 60, 64 | The identity sentence stays on line 60, where the images page is quoted. Line 64 drops its closing identity sentence and keeps the labelled choice: do not rely on a tag that can move, do not leave the tag off, and name a digest or a tag you mean. |
| Jenkins uses | 90, 96 | Line 90 points at the Jenkins row. The uses stay in that row. The inline README link is removed from line 90. The claim is internal, and its only candidate is this page. |
| GitHub Actions and GitLab rules | 94, 95, 102, 122 | The rules stay in rows 94 and 95. Line 102 points at those rows and at the diagram. Line 122 keeps the advice label, points at the table for the product rules, and keeps the runner sentences, which are the fact the row does not state. The claim on line 102 is internal, and its only candidate is this page. |
| Recreate ordering and the hand delete | 141 | One upgrade statement: old Pods are terminated and removed before any new Pod is created, so the workload has a gap. One hand-delete statement: the ReplicaSet creates the replacement immediately. The StatefulSet sentence stays once. |
| Omitted image tag | 187, 198 | Row 187 stays the decision-guide row: Kubernetes assumes `latest`, and tracking and rollback get harder. Line 198 no longer copies that row. It states the separate consequence: omitting the tag and `imagePullPolicy` sets `imagePullPolicy` to `Always`. |
| Transfer outcome order | 574 | The outcome sentence is first. The scenario sentence stays second, unchanged in content. |

Kept, with the reason:

| Pair | Lines | Why it stays |
| --- | --- | --- |
| Checksum and the Cosign advice | 254, 256 | Line 254 states the exercise setup, including that the checksum is not an OCI digest and not a signature. Line 256 is the labelled advice. It adds that Cosign signs an artifact and can store and check that signature in a registry, and it tells the reader not to call the checksum that signature. Editorial 2 did not cite this pair, and it approved MD13-G007. This intro sits above every Hands-On subsection, so an edit here would mark the nested exercise claims. The wording stays. |
| StatefulSet recaps | 181, 200, 248 | Editorial 2 accepted line 181 as a recap, line 200 because it adds that a hand delete can leave two Pods, and line 248 as the quiz answer. None of these lines is within three lines of line 141. They were not rewritten. |
| Scanner row pointer | 88 | Line 88 already points at the scanner row for what the Trivy README lists, including IaC issues and misconfigurations. Editorial 2 called this an optional nit, not a revise finding. |
| Principle 3 advice and the assessment line | 164, 174 | Editorial 2 called the last sentence of line 174 an optional nit. Line 174 is labelled advice. It is not within three lines of line 164. |
| Tested artifact, restated after the diagram | 35, 45 | Line 45 is outside the three-line window. Its second sentence points at Task 2. |
| Pattern advice on tags and digests | 60, 172 | Line 172 is labelled advice in the Patterns section. It is outside the three-line window. |
| Three stopping points, restated as a pattern | 35–39, 168 | The pattern card is outside the three-line window. It names the handoff the decision guide uses. |

## Prediction clause 1

Quiz answers at lines 213, 220, 227, 234, 241, and 248 already open with the outcome. The transfer card at line 574 now opens with the outcome. The transfer reveal at line 581 opens with the check. No quiz item was reordered.

## Claims whose text changed

Eight claims differ from the seed at `4ccc5bd0fb850df681c4c28077e06d65e63d7791`. Guidance premises are unchanged.

| Claim | Line | Change |
| --- | --- | --- |
| MD13-C017 | 35 | The same-line gain sentence is cut. Kind stays external. |
| MD13-G002 | 64 | The closing digest-identity sentence is cut. The labelled choice stays. Premises P1 and P2 are unchanged. Kind stays external. |
| MD13-C044 | 90 | The line points at the Jenkins row. Kind is internal. The only candidate is this page. |
| MD13-C054 | 102 | The line points at the GitHub Actions row, the GitLab row, and the diagram. Kind is internal. The only candidate is this page. |
| MD13-G001 | 122 | The product rules stay in the table. The runner sentences stay. Premises are unchanged. Kind stays external. |
| MD13-C069 | 141 | One upgrade statement and one hand-delete statement. Kind stays external. |
| MD13-C093 | 198 | The Always pull-policy consequence replaces the copy of row 187. Kind stays external. |
| MD13-C254 | 574 | The two sentences are swapped. Kind stays mixed. |

MD13-G007 on line 256 is unchanged, including premises P1 and P2.
