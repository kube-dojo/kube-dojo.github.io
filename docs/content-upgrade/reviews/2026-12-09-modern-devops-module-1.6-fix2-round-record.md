# Modern DevOps 1.6 Security Practices (DevSecOps) source verification, fix round 2

The source receipt refused with `verdict_flip`: claim `MD16-G010` changed verdict at an unchanged claim digest, and no second-family adjudication was possible in this task. Of 170 claims, 165 were supported, 4 unsupported and 1 contradicted. These include 104 carried claims, which keep their fix-round-1 SUPPORTED judgments. Of 160 judged guidance premises, 158 were supported and 2 unsupported. Batch 1 found 0 material omissions in the changed ranges. Fix round 1 had 3 unsupported and 4 contradicted claims. [Combined verdicts](2026-12-09-modern-devops-module-1.6-fix2-round-source-verdicts.json)

## Frozen inputs

The repair landed in [PR #4621](https://github.com/kube-dojo/kube-dojo.github.io/pull/4621) at `2c1cd011a2447ac92aa115ba99a682436c29aa1a`. Claude Opus 5.5 (Anthropic) wrote the lesson, the repair and the seed. The 935-line lesson has Git blob `ef673bdaa5281c7d2152bdb3256da0880ea7637d` and SHA-256 `c2e0cc5ded06de6a2d51f2e948d3a6518944eaa3ccbec396064928d8dbfd9287`. The canonical seed has SHA-256 `5609aea2985dc90fbcdeba17c6d0aca23d838428551825ea88ee2a60bd7ea86d`. It holds 170 claims (156 external, 8 internal, 6 mixed; 25 of them advice) and 66 sources, 56 of them upstream captures. Its parent is the fix-round-1 seed (`236c4e1c90fa245958643d4e722a7dfdade89c67e2ea8d37a6b6f5faa5bbb077`). [Lesson](../../../src/content/docs/prerequisites/modern-devops/module-1.6-devsecops.md) · [Canonical seed](../../citation-seeds/prerequisites-modern-devops-module-1.6-devsecops.json) · [Fix-2 repair record](2026-12-09-modern-devops-module-1.6-fix2-repair.md) · [Fix-round-1 record](2026-12-09-modern-devops-module-1.6-fix1-round-record.md)

Main's `build_source_receipt packet` built the fix-round packet at `2c1cd011`. It used the parent seed and the [fix-round-1 verdicts](2026-12-09-modern-devops-module-1.6-fix1-round-source-verdicts.json) (SHA-256 `00c03592129f1a6fcd571a07a1f781218ddef44067ec45ed04a7bbfa2f93bb9b`) as the prior set. Its SHA-256 is `3adcd5e66b1497e48c30928f00a7db62b8333abbb3e7a57fdfdaaee723b6de62`, byte-identical to the scratch packet built on the repair PR's final head. The packet carries 104 claims and re-verifies 66:

| Reason | Claims |
| --- | ---: |
| `touched` | 11 |
| `source_changed` | 10 |
| `affected` | 40 |
| `guidance_label_changed` | 5 |

The census scope is `changed`, over lines 162–303 and 438–902. The builder's 6 reduced packets (five of 12 claims and one of 6) cover all 66 re-verified claims, and batch 1 carried the census of the changed ranges. All batches used one unpublished pin, `7289c2f534fbeecb24aecf891bde64fb14a18863`, which adds only the reduced packets to `2c1cd011`. The builder's `verify_retained` was run on its own. It rebuilt all 56 upstream sources from the retained raw captures with their original metadata and matched the seed. The one redacted source, the Docker `system info` reference, was re-derived with the pinned Fleet scanner and matched. [Source receipt procedure](../source-receipt-procedure.md)

## Editorial, lab and deployment

The committed [guidance editorial record](2026-12-09-modern-devops-module-1.6-fix2-guidance-editorial.json) (SHA-256 `39173092a21fda88f21204ddba9974846ff96605dd49a1379a7fba878a0286f4`) binds these page bytes (`sha256:c2e0cc5d…`). It rests on GPT-6.2 Sol (OpenAI), task `turn-kd-41-md16fix2-ed7`, which approved all 25 advice claims (18 APPROVE, 7 NIT) and scored the lesson 33/40 and the exercise 21/25, every dimension at least 4 ([editorial 7](2026-12-09-modern-devops-module-1.6-fix2-editorial-7.md)). Gemini Neon was unavailable, so the stream lead ruled the editorials onto Sol. Its family differs from the seed author's (Anthropic), and it is also this round's verifier family. The record was passed to `receipt`, which refused on verdicts before guidance approval mattered.

The lab proof `scripts/labs/proofs/md-1.6-devsecops.json` (SHA-256 `318043bb895b327d3e481946dc1e862cee595bda450b46d35f085e4f795ad76e`) binds to the page digest under main's `lab_proof.py check` and requires 6 Bash blocks of `## Hands-On Exercise`. The main-push run on the repair merge passed: [run 48410128696](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48410128696), job `148683115919` (Lab proofs on kind), head `2c1cd011a2447ac92aa115ba99a682436c29aa1a`, conclusion `success`. Its artifact `lab-run-v1-1-148683115919-2109e0ecd6cd6ef388ddba47a206b19e1896f2d0deaf5800e599d89e51495be3` names the page and proof digests above. The hosted run on the repair PR's final head `2b2e7458` also passed ([run 48404123092](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48404123092)). The seed has no `lab_run` claim, and no judgment in this round rests on observed exercise output.

The live lesson returned HTTP 200 at `2026-12-09T22:02:31.582081+00:00` from the active successful Pages deployment at head `a27e8925fafdf8f0201d253a49ca2b309611b484` ([run 48413810457](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48413810457)), whose page bytes the recorder matched to the committed page. All 5 checks passed: the title, the self-access sentence, the default-RBAC sentence, the Task 1 restart instruction and the next-module link. The HTML SHA-256 is `41d876d4fbc75e9b34bcdf2af4ad79f76676dd6d3cbfd6546b4c3d5f0b7e6e69`. [Deployed smoke](2026-12-09-modern-devops-module-1.6-fix2-round-deployed-smoke.json)

## Validated batches

All accepted replies came from GPT-6.2 Sol (OpenAI) on Codex at high effort, read-only, the one verifier identity of the round, as each dispatch record attests. OpenAI is outside the author's family and is the verifier identity of rounds 1 and fix 1. Every prompt said to read each snapshot digest from the packet field (copy it with jq) and never compose one, and to quote within one source line. Rationales were capped at 80 words, the reply had to be the JSON object only, and the verifier had to check each clause and each premise against that claim's own candidates. The runner checked every reply with the builder's own reply checks: task ID, nonce, pin, attested model, packet binding and claim coverage. It also checked every supplied citation, including those on negative judgments and premises. Each had to be a candidate URI of that claim, carry its exact snapshot digest, and quote literally within one source line and one unredacted stretch.

| Batch | Task | Run nonce | Seconds | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-41-md16fix2-f2b01a` | `e730520c2a36448b9c04c738b06ea33f` | 316.215 | 11 | 1 | 0 | 0 |
| 2 | `turn-kd-41-md16fix2-f2b02a` | `37af545bce93419dafbe6b9dba3b5f73` | 228.694 | 12 | 0 | 0 | 0 |
| 3 | `turn-kd-41-md16fix2-f2b03a` | `4a0b7919919f47b8abdbfed58b5b4c2a` | 447.193 | 10 | 1 | 1 | 0 |
| 4 | `turn-kd-41-md16fix2-f2b04a` | `c22a3ea5fa1d40d189a8a4e70a0585d3` | 384.217 | 12 | 0 | 0 | 0 |
| 5 | `turn-kd-41-md16fix2-f2b05a` | `8605ccd9df2a448e9237b0e0ec167fa6` | 340.964 | 11 | 1 | 0 | 0 |
| 6 | `turn-kd-41-md16fix2-f2b06a` | `8b1ed03ac8a4413481f028568a199aac` | 362.192 | 5 | 1 | 0 | 0 |

Every batch's first attempt was accepted; no attempt was refused or rerun.

The canonical `merge-batches` output has SHA-256 `c4b48d8679bde8908d5fdeaada68d3eea74c0f81406f93fc339d666f4742b67d` and is kept in the task's private evidence archive. The committed copy, SHA-256 `0f891bb7fae777f7e542daf2b1c67e047a8e4f9d396502a8fdc348a2c33fd03c`, omits only each batch's absolute `started_at` and `finished_at` (12 fields): removing those fields from the parsed canonical file gives an object equal to the parsed committed copy. The committed copy differs because this refused set holds an unadjudicated flip and cannot parent a round, so it serves only as evidence. `merge-batches` accepted the OpenAI verifier as independent of the Anthropic author. Of the 10 re-verified advice claims, the verifier judged 9 as advice. It judged `MD16-G007`, the admission diagram at lines 191–198, as factual and SUPPORTED ("The diagram stands on its own after the labelled paragraph"); fix round 1 had judged it as advice. This is the same reading fix round 1 gave the tool diagram `MD16-G012`, which the fix-1 repair reclassified as factual. The re-verified advice carried 44 author premises and 24 implied premises. The combined set holds 160 premise judgments (107 author, 53 implied), and the two negative premises are added ones (`MD16-G008.I1`, `MD16-G010.I1`).

## Verdict flip and receipt

`receipt` was given the 6 accepted attempts, the retained captures, the pinned Fleet scanner, the prior seed and verdicts, and the committed guidance editorial record. It exited 1 with `{"status": "verdict_flip", "retryable": false, "detail": "claims ['MD16-G010'] changed verdict at an unchanged claim digest; record a second-family adjudication"}`. No receipt file was written, so this round has no ledger `check` and no LEAD ACCEPT request.

`MD16-G010` was re-verified as `affected`: its text and candidates are unchanged, and its context changed. Fix round 1 judged it SUPPORTED; this round judged it UNSUPPORTED (rationale below). An adjudicator must come from a family other than the author's (Anthropic) and the flipping verifier's (OpenAI). Gemini Neon was unavailable, and a dry run of a native Grok 4.7 adjudication (task `turn-kd-41-md16fix2-adjg010a`, never launched) was refused at dispatch with `grok_formal_review_off: the catalog does not admit native Grok to formal review`. The stream lead decided (turn-kd-41, 2026-12-09T22:04Z) to record the round as refused with the flip named and no adjudication.

Without an adjudication, these combined verdicts cannot parent a fix round: the builder refuses a prior set that holds an unadjudicated flip, and an adjudication binds the task that ran the round as its parent. **The next Modern DevOps 1.6 round must reseed without a parent and verify the whole page.**

The flip is not the only negative. Even with an adjudication, `receipt` would refuse on claim verdicts: `MD16-G008` (`touched`), `MD16-C087`, `MD16-C103` and `MD16-C113` (each `source_changed`; candidates were added in the repair) are negative at changed claim digests. The capture replay that `receipt` reaches only after the verdict checks was run on its own: `verify_retained` passed on all 56 upstream sources.

## Finding classes

| Class | Meaning | Members | Smallest fix |
| --- | --- | --- | --- |
| Pod Security rule or default without its source (sibling of the Pod Security class of round 1) | Line 188's advice rests on baseline rejecting the privileged Pod of the preceding example, but its candidates are the admission, Deployment and ReplicaSet pages, not the Pod Security Standards. The Task 1 success criterion relies on the dry run succeeding before the label, but no captured source states the lab cluster's admission level for an unlabelled namespace. | `MD16-G008`, `MD16-G008.I1`, `MD16-C113` | Add the Pod Security Standards capture as a candidate of `MD16-G008`, with an author premise quoting its privileged-Pod rule. For `MD16-C113`, cite a captured source that states the admission level an unlabelled namespace gets, or narrow the criterion to what the learner observes (the dry run succeeds) and bind that observation to the main-push lab run as a `lab_run` claim. |
| Read-back advice without a read source (new in fix round 2; the verdict flip) | Line 302's advice says to read the object back to check that the API stored the policy. Its only candidate is the network policies page, which says nothing about reading an object back from the API. | `MD16-G010`, `MD16-G010.I1` | Add the captured `kubectl get` reference as a candidate of `MD16-G010`, with an author premise quoting what `kubectl get` displays, or narrow the advice to what the network policies page states. |
| Fail-closed prose broader than the commands (sibling of class 3 of fix round 1) | Line 448 says Setup removes its new, empty workspace when the cluster list cannot be searched, but a failed `kind get clusters` returns earlier and keeps the workspace; only a name match or a `grep` error reaches the removal. Line 725 says `rollout status` fails when the 180-second timeout ends the watch, but the captured rollout reference gives no exit status for that timeout. | `MD16-C087`, `MD16-C103` | Line 448: name `grep` as the search, for example "if the name is in use or `grep` cannot search the cluster list", and say that a failed `kind get clusters` returns 1 and keeps the workspace. Line 725: cite a captured source that states the nonzero exit on timeout, such as the kubectl rollout status source at the lab's client tag, or say only that the function returns 1 when `rollout status` exits nonzero. |

The three classes cover all 5 negative claims and the 2 negative premises. Two negative claims are advice judged as advice (`MD16-G008`, `MD16-G010`); the other three were judged factual. Two of the three classes are siblings of classes earlier rounds named: the Pod Security class of round 1 asked for the Pod Security Standards source on every Pod Security rule, and class 3 of fix round 1 asked that exercise prose say exactly what each check does. The line-448 sentence is the one editorials 4 to 7 flagged as a nit. The read-back class is new in this round: both earlier verdict sets judged `MD16-G010` SUPPORTED. Lineage reasons, from the packet: `MD16-G008` touched; `MD16-G010` affected (prior SUPPORTED); `MD16-C087`, `MD16-C103` and `MD16-C113` source_changed.

## Verifier findings

The blockquotes retain the verifier's rationales verbatim.

### MD16-G008, UNSUPPORTED

Pod Security rule or default without its source (sibling of the Pod Security class of round 1). Page line 188.

> The label marks advice. The candidates document Pod rejection, workload scope and diagnostic checks, but they omit the baseline rule against privileged Pods needed for the preceding example.

### MD16-G008.I1, UNSUPPORTED

Pod Security rule or default without its source (sibling of the Pod Security class of round 1). Page line 188 (claim MD16-G008). Added premise: Baseline forbids the privileged Pod used in the preceding Deployment example.

> The admission guide names baseline without documenting its privileged-container rule.

### MD16-G010, UNSUPPORTED

Read-back advice without a read source (new in fix round 2; the verdict flip). Page line 302.

> The guide supports the warnings about packet enforcement and existing connections. The captured candidate leaves the API read-back premise unverified.

### MD16-G010.I1, UNSUPPORTED

Read-back advice without a read source (new in fix round 2; the verdict flip). Page line 302 (claim MD16-G010). Added premise: Successfully reading the named NetworkPolicy from the API confirms that the API stored it.

> The guide discusses submission and enforcement. It gives no read-back semantics.

### MD16-C087, CONTRADICTED

Fail-closed prose broader than the commands (sibling of class 3 of fix round 1). Page line 448.

> If kind get clusters fails, Bash takes the early return and leaves the workspace and variables in place. The removal and reset apply only after a successful listing followed by a name match or search error.

### MD16-C103, UNSUPPORTED

Fail-closed prose broader than the commands (sibling of class 3 of fix round 1). Page line 725.

> The manifest and Bash checks match the stated settings and order. The rollout reference says the client timeout ends the watch, but gives no exit status for that timeout, which the function relies on.

### MD16-C113, UNSUPPORTED

Pod Security rule or default without its source (sibling of the Pod Security class of round 1). Page lines 896–901.

> The captures explain the labelled rejection, ReplicaSet naming, rollout, object checks, and kind deletion. The admission code derives defaults from configuration, and the captures do not establish the pinned lab’s pre-label policy needed for the privileged dry run.

## Disposition

The KubeDojo stream lead owns the next repair, and source acceptance stays withheld. The next round reseeds without a parent and verifies the page fully, because this verdict set holds the unadjudicated `MD16-G010` flip. The next seed should also carry `MD16-G007` as a factual claim, as this round's verifier judged it. Each class's smallest fix above is a seed or prose change; any page change rebinds the lab proof and needs a new hosted run and a new guidance editorial record.
