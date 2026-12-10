# Modern DevOps 1.3 fix-3 repair

Parent inventory is the fix-2 seed `6e46c217f6b09e6cfb64b85eefc53ee18ac7b5719a4d1dbbf0aa48b5e0b4f9d5`, page digest `38daa87cab88c9aa1409e8cf3b65690a584e4e43cd52f0513fe3d38e29fa2013`. Prior verdicts are the fix-round-2 set `c0a18e358da8655c7310ffae70e5b50b3c0dc22968f6756672ea45f8048e3816`. That set has no flips, so it can parent this round. Guidance policy stays `author-guidance-v1` on both sides.

The repaired page is [Module 1.3](../../../src/content/docs/prerequisites/modern-devops/module-1.3-cicd-pipelines.md). Its Git blob is `aa0b7c712eb6955a1e424af96f0252882fe4e834` and its SHA-256 is `3c9de5a10203f79a7fcad38aed7642c05f6c42e62e74fa215d70f38652c3ca95`, committed at `511b84974ee7f6e25b283bd20bf3feb392a926a7`. The page is still 620 lines. The [seed](../../citation-seeds/prerequisites-modern-devops-module-1.3-cicd-pipelines.json) proposes 292 claims against 28 source snapshots. Its SHA-256 is `3f9ca308a81a2c036fabf6f4809cd1db7b7312bf5dc0c41ddb08ebbe727efdb3`. All 21 external captures match the retained raw captures from the parent round. No source was recaptured. The scratch packet exited 0. Its SHA-256 is `93d382b89cbdc5c474cb7a5e7322cba8e9c2901b1e1743f3ef2c945f76f392f4`. It reported no literal gap and no unwaived cited-link gap. Recorded 2026-12-10T03:07:04Z.

Lineage against the parent seed and the fix-round-2 verdicts: carried 159, reverified 133. Of the reverified claims, 56 are `source_changed`, 59 are `affected`, 16 are `touched`, and 2 are `added`. None were removed. Census scope is the whole page, because the prior set reported omissions. Changed ranges are lines 56–165, 176–189, 194–251, and 572–584.

The batch plan holds at most 12 reverified claims, in seed order. There are 12 batches. Batch 1 owns the omission census, and its packet names the changed ranges above.

| Batch | Claims |
| --- | --- |
| 1 | MD13-C295, C028, C030, C031, C032, C033, C034, G002, C035, C286, C036, C037 |
| 2 | MD13-C038, C039, C040, C041, C042, C043, C044, C045, C046, C047, C048, C049 |
| 3 | MD13-C050, C054, C055, C056, C057, C058, C059, C060, C061, C062, C063, C064 |
| 4 | MD13-C065, G001, C052, C053, C066, G003, C067, C067.2, C067.3, C068, C069, C070 |
| 5 | MD13-C071, C072, C073, C074, C075, C076, G018, C077, C287, G006, C081, C082 |
| 6 | MD13-C083, C084, C085, C086, C087, C088, C089, C090, C092, C093, C094, C095 |
| 7 | MD13-C096, C097, C098, C099, C100, C101, C102, C103, C104, C104.2, C104.3, C104.4 |
| 8 | MD13-C104.5, C105, C106, C107, C108, C109, C111, C120, C122, C123, C127, C134 |
| 9 | MD13-C135, C136, C137, C140, C142, C152, C153, C156, C157, C158, C160, C162 |
| 10 | MD13-C174, C176, C178, C179, C180, C182, C197, C199, C200, C202, C204, C231 |
| 11 | MD13-C234, C235, C236, C237, C239, C241, C253, C254, C255, C256, C257, C260 |
| 12 | MD13-C263 |

The [lab proof](../../../scripts/labs/proofs/md-1.3-cicd-pipelines.json) binds the new page digest. Its SHA-256 is `35c7903a7dd667df92161464a09589fd447f505f2557dadd60f0be12c189fcb3`. Its six Bash blocks are unchanged, at lines 300, 347, 394, 447, 491, and 557. The proof check bound all six. The site-health check reported 0 errors.

Grok 4.7 (xAI) authored the page repair and the seed. The source verifier for the round that follows is Claude Opus 5.5 (Anthropic), outside the author family. The editorial seat is the same model and family as that verifier, and it is outside the author family. The second editorial has run on these bytes and returned REVISE. Its record is [editorial 2](2026-12-10-modern-devops-module-1.3-fix-3-editorial-2.md). The floors are not met.

## Class census

Class A is an imperative or a recommendation that is not labelled as lesson advice. Class B is two decisions merged in one sentence. Class C is a tool relation stated backwards, or a label the captured source does not give. Each row was changed in place. No row adds a second sentence that restates the neighbouring fact.

| Member | Line | Disposition |
| --- | --- | --- |
| MD13-C033 | 60 | Class A. The images page's avoid-`:latest` sentence is the one statement of that cost. Digest identity is the one "unique identifier" sentence. The extra immutable, stays-fixed, and stays-on-the-bytes sentences, and the trailing latest sentence, are cut. |
| MD13-C034 | 62 | Class A. The verification rule is attributed to the content-descriptor spec. The sentence does not add a second check. |
| MD13-C043 | 88 | Class C. The sentence points at the scanner row for what the Trivy README lists, including IaC issues and misconfigurations. It does not restate that row. The Module 1.1 citation is dropped. The claim is external. |
| MD13-C066 | 131 | Class A. The line is only the exercise pointer. The digest, Trivy, and Cosign sentences are cut. Lines 62, 128, 129, and 133 already state them. |
| MD13-C067 | 137 | Class B, unchanged fact. The sentence stays "A pipeline can produce an artifact." |
| MD13-C067.2 | 137 | Class B. The claim is only "The replacement strategy decides which Pods run during an update." Its only candidate is the Deployment page. |
| MD13-C067.3 | 137 | Class B, added. "Who fetches the desired state is a separate GitOps property." Its only candidate is OpenGitOps principles v1.0.0. |
| MD13-C069 | 141 | Class A. The choice and the "do not expect" sentence are cut. The at-most fact is "For an at-most guarantee, the Deployment page names a StatefulSet." The same choice is already labelled on line 174. The hand-delete fact stays in this paragraph and on line 200. |
| MD13-C071 | 145 | Class A. The "Choose RollingUpdate" sentence is cut. The same choice is already labelled on line 174. |
| MD13-C075 | 156 | Class A. The canary sentence is what the Deployment page describes: multiple Deployments, one per release, for a subset of users or servers. |
| MD13-C076 | 158 | Class A, fact portion. The paragraph ends at the rollback fact. The choice is MD13-G018 on the same line. |
| MD13-G018 | 158 | Class A, added guidance. `**Lesson advice.**` Set `revisionHistoryLimit` to 0 only when Pod-template rollback is expendable. Premises P1 and P2 are below. The candidate is the Deployment page, outside this lesson. |
| MD13-C083 | 181 | Class A. "Consider a StatefulSet" is now "For an at-most guarantee, the Deployment page names a StatefulSet." |
| MD13-C090 | 188 | Class A. "Promote the digest when the bytes must not change" is cut. The cell keeps that a moved tag can point at different bytes and that a digest stays fixed. The same choice is already labelled on lines 64 and 172. |
| MD13-C092 | 196 | Class A. "Compute the checksum" is cut. The rebuilt file's checksum is compared with the value saved in Task 1. |
| MD13-C093 | 198 | Class A. "Name a digest, or a tag you mean" is cut. That choice is already labelled on line 64. |
| MD13-C094 | 200 | Class A. "The controller to consider" is now what the Deployment page names for an at-most guarantee. |
| MD13-C096 | 204 | Class A. "Check where the manifest came from" and "look for a software agent's automatic read" are cut. Those steps are already labelled on line 164. The paragraph states that a submitted manifest is not an automatic read from the desired-state source. |
| MD13-C097 | 206 | Class A. "Read Trivy" and "Use Cosign" are cut. Those choices are already labelled on line 133 and stated in the scanner table. The paragraph states what this exercise compares. |
| MD13-C107 | 241 | Class A. "Promote the digest" is now "The digest stays fixed, so it is the identity when the bytes must not change." |
| MD13-C109 | 248 | Class A. "The controller to consider" is now what the Deployment page names for an at-most guarantee. |
| MD13-C254 | 574 | Class A, then the Transfer card. The opening names the tag-or-digest outcome and does not state the comparison value. The heading names that outcome. Line 576 asks only what to compare. |
| MD13-C257 | 581 | Class A. "Compare" and "Do not pull that tag again" are cut. The check is the running image's digest against the digest that was promoted. |

Checked, and not members of these classes:

- Lines that already open with `**Lesson advice.**`: 64, 122, 133, 164, 170, 172, 174, 256, and 427. They stay byte-identical.
- Learning outcomes on lines 19–23. They state what the exercise asks the reader to do. They are not advice inside a factual claim.
- The Hands-On procedure: setup, tasks, checks, and cleanup. Those imperatives are the exercise. They were not shortened.
- The snapshot-freshness note on line 86.
- Quiz questions. They ask. They do not recommend.
- Diagrams, the success criteria, and the sources list.

## MD13-G018

The new advice does not restate the default of 10, the cleanup-after-complete fact, or the ReplicaSet ordering. Those stay in the factual paragraph on the same line.

| ID | Premise |
| --- | --- |
| P1 | Setting revisionHistoryLimit to 0 cleans up the Deployment's history, and that Deployment will not be able to roll back. |
| P2 | When you roll back to an earlier revision, only the Deployment's Pod template part is rolled back. |

The candidate is the Deployment page, `https://kubernetes.io/docs/concepts/workloads/controllers/deployment/`.

## Editorial 1

The first editorial, on the earlier page bytes `4bbeb55d311e4509b9c40a21e162c5ba08cd04ccec1b9d0aa3a685e17a8fd1f4`, returned REVISE. Its record is [editorial 1](2026-12-10-modern-devops-module-1.3-fix-3-editorial-1.md). D7 was 3 and the sum was 31/40. Prediction clauses 1 and 3 failed. The bytes in this record are the response to that class: neighbouring facts said twice, and a Transfer card that stated its answer and asked an action the reveal did not answer.

## Editorial 2

The second editorial, on these page bytes, returned REVISE. Its record is [editorial 2](2026-12-10-modern-devops-module-1.3-fix-3-editorial-2.md). D7 was 3 and the sum was 31/40. Prediction clause 1 failed. The floors are not met. This brief does not land these bytes and does not start the next round. No verdict in this file is a judgment of these bytes.
