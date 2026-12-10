# Modern DevOps 1.6 Security Practices (DevSecOps) source verification, full round after the fix-3 repair

The source receipt refused with `claim_verdict`. This was a full round with no lineage parent: every one of the 170 claims was verified, and batch 1 checked the whole page for omissions. 165 claims were supported, 2 unsupported and 3 contradicted. Of 164 premise judgments (116 author, 48 implied), 163 were supported and 1 contradicted. Batch 1 found 0 material omissions. Every negative of fix round 2 (`MD16-G008`, `MD16-G010`, `MD16-C087`, `MD16-C103`, `MD16-C113`) is now supported. The new negatives are `MD16-G005`, `MD16-C031`, `MD16-C098`, `MD16-C102` and `MD16-C107`. [Combined verdicts](2026-12-10-modern-devops-module-1.6-fix3-round-source-verdicts.json)

## Frozen inputs

The repair landed in [PR #4638](https://github.com/kube-dojo/kube-dojo.github.io/pull/4638) at `7e7d8aecf5209d82e44acbbf39a993a6f025b579`. That PR replaced the capped [PR #4636](https://github.com/kube-dojo/kube-dojo.github.io/pull/4636) under the CTO's review-cap disposition on #2278. Claude Opus 5.5 (Anthropic) wrote the lesson, the repair and the seed. The 935-line lesson has Git blob `b3f17e4b91380eb68b1ceb2f87cc439fde6ae242` and SHA-256 `9632df817f72ae27dc7b89475a0f4101c8f62d7e924011c2eab3eab038ab2842`. The canonical seed has SHA-256 `4082e82036c9969c7fa0ea560ee6a52f13b4a6d98f4a599553ff5f28b50dd5e6` and no parent. It holds 170 claims (156 external, 8 internal, 6 mixed; 24 of them advice) and 79 sources, 69 of them upstream captures. [Lesson](../../../src/content/docs/prerequisites/modern-devops/module-1.6-devsecops.md) · [Canonical seed](../../citation-seeds/prerequisites-modern-devops-module-1.6-devsecops.json) · [Fix-3 repair record](2026-12-10-modern-devops-module-1.6-fix3-repair.md) · [Fix-round-2 record](2026-12-09-modern-devops-module-1.6-fix2-round-record.md)

Main's `build_source_receipt packet` built the packet at `7e7d8aec` with no prior set. Its SHA-256 is `3a2a340765818f2d1c854279e0ae6ec61de40907176525d85874453655283620`, byte-identical to the scratch packet built on the repair's final head. The builder's 15 batch packets (fourteen of 12 claims and one of 2) cover all 170 claims, and batch 1 carried the whole-page census. All batches used one unpublished pin, `fffd93746f3fcfff2c9d44a6b390a5727e49ad74`, which adds only the batch packets to `7e7d8aec`. The builder's `verify_retained` was run on its own. It rebuilt all 69 upstream sources from the retained raw captures with their original metadata and matched the seed. The one redacted source, the Docker `system info` reference, was re-derived with the pinned scanner and matched. [Source receipt procedure](../source-receipt-procedure.md)

## Editorial, lab and deployment

The committed [guidance editorial record](2026-12-10-modern-devops-module-1.6-fix3-guidance-editorial.json) binds these page bytes (`sha256:9632df81…`). It rests on GPT-6.2 Sol (OpenAI), task `turn-kd-41-md16fix3b-ed1`, which approved all 24 advice claims (17 APPROVE, 7 NIT) and scored the lesson 33/40 and the exercise 21/25, every dimension at least 4 ([editorial 1](2026-12-10-modern-devops-module-1.6-fix3-editorial-1.md)). Its family differs from the seed author's (Anthropic), and it is also this round's verifier family. The record was passed to `receipt`, which refused on claim verdicts before guidance approval mattered.

The lab proof `scripts/labs/proofs/md-1.6-devsecops.json` (SHA-256 `86ff3db09129748332eea3216049d43bbbe7af241d6e519538cc2080ff691b7f`) binds to the page digest under main's `lab_proof.py check` and requires 6 Bash blocks of `## Hands-On Exercise`. The main-push run on the repair merge passed: [run 48449459993](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48449459993), job `148829033777` (Lab proofs on kind), head `7e7d8aecf5209d82e44acbbf39a993a6f025b579`, conclusion `success`. Its artifact `lab-run-v1-1-148829033777-aa741cfbba59a1f19611cbb30a0156b1e35d5a2179ae08e3fe90912bed4b066a` names that checkout and the page and proof digests above. The hosted run on the repair PR's head also passed ([run 48446429404](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48446429404)). The seed has no `lab_run` claim, and no judgment in this round rests on observed exercise output.

The live lesson returned HTTP 200 at `2026-12-10T02:32:30.289834+00:00` from the active successful Pages deployment at head `21ef5d81ee5500ae7210d2b29590f92674498f15` ([run 48454875686](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48454875686)); the page at that head has the SHA-256 above. All 5 checks passed: the title, the repaired line-448 sentence, the self-access sentence, the default-RBAC sentence and the next-module link. The HTML SHA-256 is `835d9e80793f86e410a7383e87d2de2a2e1d3fa43f8d4390c7bcebbc2d0352bc`. [Deployed smoke](2026-12-10-modern-devops-module-1.6-fix3-round-deployed-smoke.json)

## Validated batches

All accepted replies came from GPT-6.2 Sol (OpenAI) on Codex, the one verifier identity of the round, as each dispatch record attests. OpenAI is outside the author's family and is the verifier identity of every earlier round of this page. Every prompt said to read each snapshot digest from the packet field (copy it with jq) and never compose one, and to quote within one source line. Rationales were capped at 80 words, the reply had to be the JSON object only, and the verifier had to copy declared premise IDs and text exactly, give each guidance label as the required object, and check each clause and each premise against that claim's own candidates. The runner checked every reply with the builder's own reply checks: task ID, nonce, attested model, packet binding and claim coverage. The checkout pin is attested separately: each of the 15 attempt records names `fffd93746f3fcfff2c9d44a6b390a5727e49ad74` as its head. It also checked every supplied citation, including those on negative judgments and premises. Each had to be a candidate URI of that claim, carry its exact snapshot digest, and quote literally within one source line and one unredacted stretch.

| Batch | Task | Run nonce | Seconds | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-41-md16fix3b-r3b01a` | `c62b59f7ac804f8db4897561a0e1c89f` | 333.71 | 12 | 0 | 0 | 0 |
| 2 | `turn-kd-41-md16fix3b-r3b02a` | `ff4067e22c914196bdc617cf480352ae` | 245.173 | 12 | 0 | 0 | 0 |
| 3 | `turn-kd-41-md16fix3b-r3b03a` | `e7f5fca3000b4754bf1ff7e1c6143ea1` | 217.545 | 11 | 0 | 1 | 0 |
| 4 | `turn-kd-41-md16fix3b-r3b04a` | `333d3e2de6ab467e817249af82e66a02` | 179.79 | 11 | 0 | 1 | 0 |
| 5 | `turn-kd-41-md16fix3b-r3b05a` | `ed83abb58ef54d69aebccb0c4379ba58` | 271.133 | 12 | 0 | 0 | 0 |
| 6 | `turn-kd-41-md16fix3b-r3b06a` | `bfb51fc343a14b91b486f155dc50f94f` | 271.026 | 12 | 0 | 0 | 0 |
| 7 | `turn-kd-41-md16fix3b-r3b07a` | `9e17ffb76d074599afd7391313e2f75a` | 366.246 | 12 | 0 | 0 | 0 |
| 8 | `turn-kd-41-md16fix3b-r3b08a` | `454ebbffedcd448bb749612e33684bab` | 306.403 | 12 | 0 | 0 | 0 |
| 9 | `turn-kd-41-md16fix3b-r3b09a` | `9659b43e9f5b4549a808d9267b82a537` | 389.226 | 12 | 0 | 0 | 0 |
| 10 | `turn-kd-41-md16fix3b-r3b10a` | `10aa7a7585304083b32e086ea00e74f3` | 489.112 | 12 | 0 | 0 | 0 |
| 11 | `turn-kd-41-md16fix3b-r3b11a` | `310c98ae203a4f0798eb883585caa64f` | 427.411 | 10 | 1 | 1 | 0 |
| 12 | `turn-kd-41-md16fix3b-r3b12a` | `854942b3209840d8a9a530dd0c6b2150` | 468.457 | 11 | 1 | 0 | 0 |
| 13 | `turn-kd-41-md16fix3b-r3b13a` | `38cfe9a1678940e6b0af579144a71547` | 93.314 | 12 | 0 | 0 | 0 |
| 14 | `turn-kd-41-md16fix3b-r3b14a` | `7322e1c0381d447588dadfb2736fac56` | 121.28 | 12 | 0 | 0 | 0 |
| 15 | `turn-kd-41-md16fix3b-r3b15a` | `dedbc6305e934df496beffb9c5f499fe` | 48.846 | 2 | 0 | 0 | 0 |

One accepted attempt per batch entered the merge. Each is attempt `a` of its batch (the task IDs end in `a`), and the task's private evidence archive holds no other attempt.

The canonical `merge-batches` output has SHA-256 `efa8be14979efc86fc4551611fe39afcf3272c74a5c53ccc2d082e0e5b518f69` and is kept in the task's private evidence archive. The committed copy, SHA-256 `f2fd50eda26022477777061f1bdbb6627e23967d7157408206740ab59b520d15`, omits only each batch's absolute `started_at` and `finished_at` (30 fields): removing those fields from the parsed canonical file gives an object equal to the parsed committed copy. `merge-batches` accepted the OpenAI verifier as independent of the Anthropic author. The verifier judged all 24 advice claims as advice; `MD16-G007`, now a factual claim, was judged factual and SUPPORTED.

## Receipt

`receipt` was given the 15 accepted attempts, the retained captures, the pinned scanner and the committed guidance editorial record, with no prior set. It exited 1 with `{"status": "claim_verdict", "retryable": false, "detail": "claim MD16-G005 is not SUPPORTED (CONTRADICTED)"}`. No receipt file was written, so this round has no ledger `check` and no LEAD ACCEPT request. A first full round has no lineage, so no verdict flip can arise. The capture replay that `receipt` reaches only after the verdict checks was run on its own: `verify_retained` passed on all 69 upstream sources.

## Finding classes

| Class | Meaning | Members | Smallest fix |
| --- | --- | --- | --- |
| Advice premise quoted without its qualifier | Line 86's advice says the levels say how hard provenance is to forge. Author premise P3 quotes only "but is trivial to bypass or forge.", which the SLSA levels page says of Build L1; Build L3 places forgery beyond the capabilities of most adversaries. | `MD16-G005`, `MD16-G005.P3` | Seed: restate P3 with its level. In the captured levels page the words sit under "### Build L1: Provenance exists", on their own line after "Can be used to prevent mistakes", so the premise should say that Build L1 provenance is trivial to bypass or forge and cite that section. Add an L3 premise if the advice's "how hard" rests on it. No page change. |
| Rule stated broader than the standard | Line 118 says "Baseline is the level that disallows that field." The Pod Security Standards' Baseline control allows the `privileged` field when it is undefined or false; it disallows a true value. | `MD16-C031` | Page: say that Baseline disallows `privileged: true` (the field may be undefined or false), as the sentence before it already states. |
| Exercise prose broader than the code | Line 653 says the tries are "five seconds apart with no wait after the last". The `sleep 5` runs after each try's Pod lookup, ReplicaSet read and `grep`, so tries are more than five seconds apart, and a failed `sleep` returns 1 before the next try. | `MD16-C098` | Page: say each unmatched try except the last ends with a five-second `sleep`, and that a failed `sleep` returns 1. |
| Runtime behaviour of the pinned image without a source | The Task 3 code (lines 678–722) runs the pinned Alpine nginx image as UID 1000 with the command `sleep 3600`. No captured source shows that image providing an executable `sleep` on `PATH` for that user; the GNU `sleep` manual is not the image's contents. | `MD16-C102` | Seed: cite evidence at the pinned digest that establishes an executable `sleep` on `PATH` that UID 1000 can run (for example the image's build definition or file listing at that digest). Otherwise narrow the claim to what one hosted execution showed, and bind that observation, as a `lab_run` claim, to the matching main-push artifact after a post-merge reseed. |
| Manifest field without a source | The Task 4 code (lines 750–816) writes a standalone ServiceAccount manifest with `apiVersion: v1`. The captures show ServiceAccounts created by manifest but not the API version of the ServiceAccount object. | `MD16-C107` | Seed: capture a source that states a standalone ServiceAccount manifest's `apiVersion: v1`, such as a Kubernetes ServiceAccount page that shows that manifest, and add it as a candidate of `MD16-C107`. |

The five classes cover all 5 negative claims and the 1 negative premise. One negative claim is advice judged as advice (`MD16-G005`); the other four were judged factual. The fix-3 repair changed none of these claims' text; it added candidates to three of them (`MD16-C098`: `kubectl apply`, `sleep` and `cat`; `MD16-C102`: `sleep` and `cat`; `MD16-C107`: `cat`). All five were verified fresh in this full round. Each class has siblings to check before the next round: every author premise quoted as a fragment, every Pod Security rule sentence against the control's allowed values, every timing or retry sentence of the exercise, every claim that relies on what the pinned image contains, and every manifest `apiVersion` against a captured reference.

## Verifier findings

The blockquotes retain the verifier's rationales verbatim.

### MD16-G005, CONTRADICTED

Advice premise quoted without its qualifier. Page line 86.

> The sources support the distinction between image identity and provenance. The declared premise about trivial forgery lacks the L1 qualifier that the lesson table supplies. SLSA describes stronger protection at L2 and L3.

### MD16-G005.P3, CONTRADICTED

Advice premise quoted without its qualifier. Page line 86 (claim MD16-G005). Author premise: but is trivial to bypass or forge.

> Trivial bypass or forgery describes L1. SLSA places L3 forgery beyond the capabilities of most adversaries.

### MD16-C031, CONTRADICTED

Rule stated broader than the standard. Page lines 115–118.

> Baseline permits the privileged field with an explicit false value, contrary to the last sentence's claim that Baseline disallows the field itself. The snapshot supports the other clauses, including the independent HostPath ban and the ability to bypass typical isolation under the Privileged profile.

### MD16-C098, CONTRADICTED

Exercise prose broader than the code. Page line 653.

> The five-second sleep follows the Pod lookup, ReplicaSet lookup and grep, so successive tries are more than five seconds apart. A failed sleep can also return 1 before the next try.

### MD16-C102, UNSUPPORTED

Runtime behaviour of the pinned image without a source. Page lines 678–722.

> The registry snapshot identifies the digest but gives no image contents or execution evidence. The captured GNU sleep manual cannot establish that the pinned Alpine image provides an executable sleep on PATH for UID 1000.

### MD16-C107, UNSUPPORTED

Manifest field without a source. Page lines 750–816.

> The captures document ServiceAccount creation by manifest, but omit the API version of the standalone ServiceAccount manifest used here.

## Disposition

The KubeDojo stream lead owns the next repair, and source acceptance stays withheld. Two classes need a page sentence (`MD16-C031`, `MD16-C098`); three need seed work (`MD16-G005`, `MD16-C102`, `MD16-C107`). Because this verdict set is complete and holds no flip, it can parent a fix round. Any page change rebinds the lab proof and needs a new hosted run and a new guidance editorial record.
