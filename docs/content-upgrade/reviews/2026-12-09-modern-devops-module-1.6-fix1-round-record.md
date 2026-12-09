# Modern DevOps 1.6 Security Practices (DevSecOps) source verification, fix round 1

The source receipt refused with `claim_verdict`. First refusal: claim MD16-G009 is not SUPPORTED (UNSUPPORTED). Of 170 claims, 163 were supported, 3 unsupported and 4 contradicted. These include 16 carried claims, which keep their round-1 SUPPORTED judgments. Of 160 judged guidance premises, 159 were supported and 1 unsupported. Batch 1 found 0 material omissions in the changed ranges. Round 1 had 16 unsupported and 16 contradicted claims. [Combined verdicts](2026-12-09-modern-devops-module-1.6-fix1-round-source-verdicts.json)

## Frozen inputs

The repair landed in [PR #4613](https://github.com/kube-dojo/kube-dojo.github.io/pull/4613) at `de5bbe2cae692f7b8690e47fdb92debd9e218cd4`. Claude Opus 5.5 (Anthropic) wrote the lesson, the repair and the seed. The 922-line lesson has Git blob `e1f38a65c9efab9c2e223ce534cc80f164e1677c` and SHA-256 `d6380ff689d221eef38fbed5a9c2aa633e5996d38cf1aea20c2c23a38f52e876`. The canonical seed has SHA-256 `236c4e1c90fa245958643d4e722a7dfdade89c67e2ea8d37a6b6f5faa5bbb077`. It holds 170 claims (156 external, 8 internal, 6 mixed; 25 of them advice) and 65 sources, 55 of them upstream captures. Its parent is the round-1 seed (`eb1375d37c4e520db56861f171e5d362dea61d18b1dff2265258ff7fc4684a1c`). [Lesson](../../../src/content/docs/prerequisites/modern-devops/module-1.6-devsecops.md) · [Canonical seed](../../citation-seeds/prerequisites-modern-devops-module-1.6-devsecops.json) · [Fix-1 repair record](2026-12-09-modern-devops-module-1.6-fix1-repair.md) · [Round-1 record](2026-12-09-modern-devops-module-1.6-round1-round-record.md)

Main's `build_source_receipt packet` built the fix-round packet at `de5bbe2c`, with the parent seed, the [round-1 verdicts](2026-12-09-modern-devops-module-1.6-round1-source-verdicts.json) (SHA-256 `c9d1e6c85811814f3091031ab756fd34f3cd42f82205a41c64135df1cbf191d5`) as the prior set, and `--reverify MD16-G024`. Its SHA-256 is `424793551f7378f2be3f77484050fd4dd21634fd8c0be7ce4ef895961b8c57aa`, byte-identical to the scratch packet built on the repair PR's final head. The packet carries 16 claims and re-verifies 154:

| Reason | Claims |
| --- | ---: |
| `touched` | 36 |
| `affected` | 84 |
| `source_changed` | 16 |
| `guidance_label_changed` | 13 |
| `added` | 4 |
| `claim_class_changed` | 1 |

`MD16-G024` is among the `source_changed` claims, so the requested re-verification ran. The census scope is `changed`, over lines 15–83 and 162–919. The builder's 13 reduced packets (twelve of 12 claims and one of 10) cover all 154 re-verified claims, and batch 1 carried the census of the changed ranges. All batches used one unpublished pin, `0fff94944a61140ff19e6480938129bfb62dffde`, which adds only the reduced packets to `de5bbe2c`. The builder's `verify_retained` rebuilt all 55 upstream sources from the retained raw captures with their original metadata and matched the seed. The one redacted source, the Docker `system info` reference, was re-derived with the pinned Fleet scanner and matched. [Source receipt procedure](../source-receipt-procedure.md)

## Editorial, lab and deployment

The committed [guidance editorial record](2026-12-09-modern-devops-module-1.6-fix1-guidance-editorial.json) (SHA-256 `ecc15800dee25992bdfe422e278c11d9e3b7d520c3de3358cd8850fb2501a8a0`) binds these page bytes (`sha256:d6380ff6…`). It rests on Gemini 4 Neon High (Google), task `turn-kd-40-md16fix1-ed3`, which approved all 25 advice claims and scored the lesson 34/40 and the exercise 22/25 ([editorial 3](2026-12-09-modern-devops-module-1.6-fix1-editorial-3.md)). It was passed to `receipt`, which refused on verdicts before guidance approval mattered.

The lab proof `scripts/labs/proofs/md-1.6-devsecops.json` (SHA-256 `4e1da94784c3251e934514ba8f7e188d4b1f939840ad5065d81bea29897d8fdc`) binds to the page digest under main's `lab_proof.py check` and requires 6 Bash blocks of `## Hands-On Exercise`. The main-push run on the repair merge passed: [run 48326874161](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48326874161), job `148384285074` (Lab proofs on kind), head `de5bbe2cae692f7b8690e47fdb92debd9e218cd4`, conclusion `success`. The hosted run on the repair PR's final head `12ef3460` also passed ([run 48318809019](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48318809019)). The seed has no `lab_run` claim, and no judgment in this round rests on observed exercise output. The exercise findings below concern what the shown commands do in a learner's shell.

The live lesson returned HTTP 200 at `2026-12-09T15:09:53.520735+00:00` from the active successful Pages deployment at head `de5bbe2cae692f7b8690e47fdb92debd9e218cd4`. All 6 checks passed: the title, the repaired scenario sentence, the new exemption paragraph, the "neither a tag nor a digest" wording, the Task 3 heading and the next-module link. The HTML SHA-256 is `a9ac1feec48663b740e7e0dec520e76599e84793b04204a0a640be0a34590faa`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48326874113) · [Deployed smoke](2026-12-09-modern-devops-module-1.6-fix1-round-deployed-smoke.json)

## Validated batches

All accepted replies came from GPT-6.2 Sol (OpenAI) on Codex at high effort, read-only, the one verifier identity of the round, as each dispatch record attests. OpenAI is outside the author's family and is the round-1 verifier identity. At most two batches ran at once, every launch went out under the host load limit, and the inbox had no pending message before any launch. Every prompt said to read each snapshot digest from the packet field and never compose one, and to quote within one source line. Rationales were capped at 80 words, the reply had to be the JSON object only, and the verifier had to check each clause and each premise against that claim's own candidates. The runner checked every reply with the builder's own reply checks: task ID, nonce, pin, attested model, packet binding and claim coverage. It also checked every supplied citation, including those on negative judgments and premises. Each had to be a candidate URI of that claim, carry its exact snapshot digest, and quote literally within one source line and one unredacted stretch.

| Batch | Task | Run nonce | Seconds | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-40-md16fix1-f1b01a` | `212786664f6e45ffa51a69ac98349c85` | 319.905 | 12 | 0 | 0 | 0 |
| 2 | `turn-kd-40-md16fix1-f1b02a` | `5a30dbd670b94c10bebd694d2ab3a4c2` | 263.746 | 12 | 0 | 0 | 0 |
| 3 | `turn-kd-40-md16fix1-f1b03a` | `5bde12ae4b6f45b1b51b32127f037f09` | 324.181 | 12 | 0 | 0 | 0 |
| 4 | `turn-kd-40-md16fix1-f1b04a` | `7d56ac0129fd43ebb5f7ef653cafc762` | 306.022 | 10 | 1 | 1 | 0 |
| 5 | `turn-kd-40-md16fix1-f1b05a` | `d56b25a4a3f44a18b4fdf7a5efc37a25` | 158.818 | 12 | 0 | 0 | 0 |
| 6 | `turn-kd-40-md16fix1-f1b06c` | `f6aac489998845d399ab70b3001da3a2` | 431.367 | 12 | 0 | 0 | 0 |
| 7 | `turn-kd-40-md16fix1-f1b07a` | `c86fced240d344af8697d49980b78598` | 180.31 | 12 | 0 | 0 | 0 |
| 8 | `turn-kd-40-md16fix1-f1b08a` | `205392aabfba4c639b3b6c0f12d915b4` | 404.96 | 11 | 0 | 1 | 0 |
| 9 | `turn-kd-40-md16fix1-f1b09a` | `fe6c326291b64b6b9669bd5dcebadbbf` | 348.254 | 9 | 2 | 1 | 0 |
| 10 | `turn-kd-40-md16fix1-f1b10a` | `621894bc30f4448ea2ac6e1187b115ae` | 404.24 | 11 | 0 | 1 | 0 |
| 11 | `turn-kd-40-md16fix1-f1b11c` | `e0ce24f813544148b06e5eda1fcefadb` | 426.028 | 12 | 0 | 0 | 0 |
| 12 | `turn-kd-40-md16fix1-f1b12a` | `9e9bbb301c8d47fdae23377d5692173b` | 94.698 | 12 | 0 | 0 | 0 |
| 13 | `turn-kd-40-md16fix1-f1b13a` | `acf8a7c8569341f8b7f3494c6c1e33d6` | 84.441 | 10 | 0 | 0 | 0 |

Four attempts were refused and rerun as new attempts; none entered the merge:

| Attempt | Task | Run nonce | Refusal | Cause |
| --- | --- | --- | --- | --- |
| Batch 6 a | `turn-kd-40-md16fix1-f1b06a` | `41d1353a415849b0a4e10c85f0768899` | `reply_too_long` | 25,238 bytes. The batch holds the risk map `MD16-G011` (18 judged premises) and `MD16-G013` (10). |
| Batch 6 b | `turn-kd-40-md16fix1-f1b06b` | `47853cbaa046413bbe53995f35fa2016` | `invalid_reply_binding` | The verifier replied `BLOCKED`: the prompt's 13,000-byte cap was below the 13,091-byte minimum it computed for this batch. |
| Batch 11 a | `turn-kd-40-md16fix1-f1b11a` | `df0840e382414820b100f01707a9c6a3` | `dispatch_cancelled` | No output for about 40 minutes after its last tool call; the runner cancelled it. |
| Batch 11 b | `turn-kd-40-md16fix1-f1b11b` | `476014ff7ae3410e9096e979e6d7532b` | runner validation | An `additional_sources` digest on `MD16-C113` was retyped with characters missing. `merge-batches` admits that citation, but a supplied source must carry the candidate's exact snapshot digest, so the runner refused the attempt. |

Batch 6 c ran under a 23,000-byte cap with shorter rationales and quotes, and replied in 23,003 bytes. Batch 11 c ran with a rule to copy every snapshot digest from a `jq` read of the packet. Each attempt used the prompt as it stood at launch.

The refused attempts are not counted. Batch 6 a and batch 11 b each judged all 12 of their claims SUPPORTED, as did their accepted reruns (6 c and 11 c). Batch 6 b and batch 11 a returned no judgments.

The combined verdicts have SHA-256 `00c03592129f1a6fcd571a07a1f781218ddef44067ec45ed04a7bbfa2f93bb9b`. `merge-batches` accepted the OpenAI verifier as independent of the Anthropic author. The verifier confirmed all 25 advice claims as advice; `MD16-G012`, the tool diagram, is a factual claim in this seed and was judged factual. It judged all 112 author premises of the advice and added 48 implied premises. The one negative premise is an added one (`MD16-G009.I3`).

No verdict flip needed adjudication: five negative claims are `touched` (`MD16-G009`, `MD16-C051`, `MD16-C096`, `MD16-C098`, `MD16-C103`) and two are `source_changed` (`MD16-C087`, `MD16-C097`), so all seven have changed claim digests, and the builder found no unchanged-digest flip. `MD16-G024`, which round 1 could not adjudicate, was re-verified SUPPORTED with 7 premises.

## Receipt

`receipt` was given the 13 accepted attempts, the retained captures, the prior seed and verdicts, and the committed guidance editorial record. It exited 1 with `{"status": "claim_verdict", "retryable": false, "detail": "claim MD16-G009 is not SUPPORTED (UNSUPPORTED)"}`. No receipt file was written, so this round has no ledger `check` and no LEAD ACCEPT request. The capture replay that `receipt` reaches only after the verdict checks was run on its own: `verify_retained` passed on all 55 upstream sources.

## Finding classes

| Class | Meaning | Members | Smallest fix |
| --- | --- | --- | --- |
| Default RBAC grant stated unconditionally | The advice says the pipeline account still has the permissions of the API discovery roles after a narrow RoleBinding; the RBAC reference grants those permissions through default bindings, which an administrator can change. | `MD16-G009`, `MD16-G009.I3` | Scope the sentence to the default policy, for example: under the default RBAC bindings, the account also has the permissions given by API discovery roles. |
| NetworkPolicy isolation lists omit the self-access exception | The isolation sentence lists the only allowed connections for each direction (the node, replies and the applicable rules), but the guide also says a pod cannot block access to itself. | `MD16-C051` | Add the self-access exception to the isolation sentence, and check the diagram, the default-deny text and the Task 4 answer for the same list. |
| Fail-closed prose broader than the commands | The exercise prose says each function returns at the first failed command and prints its last line only when every step passed. The verifier names cases where that does not hold: a kubectl read piped into grep reports only grep's status without `pipefail`; Task 1's apply is expected to fail; Task 2 retries a non-match, treats a grep error like no match, and does not check its first status `echo`. | `MD16-C087`, `MD16-C098`, `MD16-C103` | Read each value into a variable and test the command's own status before grep, so no check depends on pipeline status. Treat a grep error (status 2) as a failure, and make Task 2 return if its first status `echo` fails. Describe what each function does: it returns when a checked command fails, Task 1 requires its apply to fail, and Task 2 retries until a match or twelve tries. |
| ReplicaSet ownership asserted from name and label | Task 2's hint, code and success line say the Deployment created the matching ReplicaSet, but a name in the `[DEPLOYMENT-NAME]-[HASH]` format with an equal `pod-template-hash` label does not show which Deployment created it. | `MD16-C096`, `MD16-C097` | Either check that the ReplicaSet's owner reference names the Deployment, against a captured source that documents it, and then say only that the Deployment controls the ReplicaSet (a Deployment can create or adopt one); or reword the hint, the explanation and the success line to say only that a ReplicaSet in the Deployment's name and hash format exists. |

The four classes cover all 7 negative claims and the 1 negative premise. One negative claim is advice judged as advice (`MD16-G009`); the other six were judged factual. Every negative lies in text the fix-1 repair wrote or rewrote: the RBAC advice, the egress sentence, and the exercise's fail-closed functions and their prose.

## Verifier findings

The blockquotes retain the verifier's rationales verbatim.

### MD16-G009, UNSUPPORTED

Default RBAC grant stated unconditionally. Page line 258.

> The advice assumes API discovery access. The reference documents that grant under default RBAC bindings.

### MD16-G009.I3, UNSUPPORTED

Default RBAC grant stated unconditionally. Page line 258 (claim MD16-G009). Added premise: The pipeline ServiceAccount necessarily retains API discovery permissions after receiving a narrow RoleBinding.

> Discovery grants depend on default bindings, which can be changed.

### MD16-C051, CONTRADICTED

NetworkPolicy isolation lists omit the self-access exception. Page line 264.

> The guide confirms the defaults, selection, node, reply, and union rules. Its self-access exception contradicts the passage's exhaustive connection lists.

### MD16-C087, CONTRADICTED

Fail-closed prose broader than the commands. Page line 448.

> Setup and Cleanup show the routing and identity checks. Task 1 expects apply to fail, Task 2 retries a nonmatch, and Bash can mask an earlier pipeline failure without pipefail. The last lines report passed checks.

### MD16-C096, UNSUPPORTED

ReplicaSet ownership asserted from name and label. Page line 578.

> The order of the Pod, ReplicaSet and event reads matches the code. The name and hash convention describes Deployment-created ReplicaSets, but matching those two fields does not establish that this Deployment created the match.

### MD16-C097, UNSUPPORTED

ReplicaSet ownership asserted from name and label. Page lines 585–633.

> The JSONPath loop and GNU grep back-reference can select a matching row after a Pod list returns empty. The success message says the Deployment created the match, but the code reads no controller ownership or creation evidence.

### MD16-C098, CONTRADICTED

Fail-closed prose broader than the commands. Page line 636.

> A grep error can fall through to another iteration, and a failure of the first status echo also leaves execution running. The sequence of Pod lookup, hash comparison, event and ReplicaSet reads otherwise matches the code, including its ability to match retained ReplicaSets from earlier templates.

### MD16-C103, CONTRADICTED

Fail-closed prose broader than the commands. Page line 707.

> Line 694 guards the whole pipeline. If the namespace get emits a matching line and then returns nonzero, Bash's default pipeline status is grep's, so execution can continue. The rollout reference covers the timeout. The candidates do not include Bash pipeline semantics.

## Disposition

The Prerequisites lead owns the repair, and source acceptance stays withheld until a fix round 2 verifies it. That round carries the supported verdicts of claims whose text and context stay unchanged. Exercise fixes change the page digest, so the lab proof must be rebound and rerun again, and the guidance editorial record must name the new digest.
