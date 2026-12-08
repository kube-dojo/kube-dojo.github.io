# Git Deep Dive 2 source fix round 4

The source receipt builder refused issuance with `material_omissions` (`retryable: false`). GPT-6.2 Sol, the verifier of round 1 and fix rounds 1 to 3, re-verified 68 of the 229 claims, and 161 judgments carried forward. Combined, all 229 claims are supported and no guidance premise is negative, but the omission census of the changed lines found one factual assertion that no claim covers, so the set's coverage is incomplete. That is 1 negative in 1 class, down from 6 in fix round 3. No verdict flipped. [Combined verdicts](2026-12-08-git-deep-dive-module-2-fix-round-4-source-verdicts.json)

## Frozen inputs

The fix-4 repair landed in [PR #4520](https://github.com/kube-dojo/kube-dojo.github.io/pull/4520) as `b50d5fb5593a7fcce3440a8f9ed005a6fb878a56`. The English lesson has Git blob `14923f263a472a8cd4c119b2b46088d503f43335`, SHA-256 `52ecbe130c48111ae1632b8004e5e317d7f929bfcefe985bbf140840387698c0` and 963 lines. The canonical seed SHA-256 is `52b9b4615e040f15d6e7a00b0278550b4ae18b01a0a5f6526f8aa33f1da3770d`. It holds 229 claims, 39 of them guidance, against 86 sources. Claude Opus 5.5 (Anthropic) authored the seed and the repair. [Repair record](2026-12-08-git-deep-dive-module-2-fix-4-repair.md) · [Canonical seed](../../citation-seeds/prerequisites-git-deep-dive-module-2-advanced-merging.json)

Main's builder produced packet SHA-256 `05cf7f31e62b22f66653883b0c124790ffbc6d14c1aa0bf14e78b9757e40fb60` from that seed, which equals the scratch packet built before the merge. It used parent seed `1e90ed9b5460f85572df623ac7d86b3edd5456b2685070941ab637f5195df9e2` and prior verdicts `39f3c18c33924fd3cd9741bf9af899640a758dfb86770f28c69b8d84f488d99f` ([fix round 3 verdicts](2026-12-08-git-deep-dive-module-2-fix-round-3-source-verdicts.json)), without `--full-census`. The packet carries 161 judgments and re-verifies 68 claims: 58 `affected`, 8 `touched` and 2 `source_changed`. No claim is removed. The census scope is `changed`, because the prior set is coverage-complete, with changed ranges at lines 63-117, 160-298 and 405-450. The 6 reduced packets, five of 12 claims and one of 8, shared the unpublished Git pin `cb7bb183f0828bd1b14a7c18cc5c0787f6cc32e2`, whose parent is the merge commit.

## Editorial, lab, and deployment

Gemini 4 Neon High approved these page bytes in read-only task `turn-kd-37-gdd2fix4-ed2`. It scored 36/40 for the lesson and 22/25 for practice, with every score at least 4, and approved all 39 guidance claims. The [guidance editorial record](2026-12-08-git-deep-dive-module-2-fix-4-guidance-editorial.json) binds the page digest above and names those 39 claims. Combined with the carried judgments, the verifier judged exactly those 39 claims as advice, so the record matches the verifier-confirmed advice set.

The **Lab proofs on kind** run `48121276377` concluded `success` on the push of the merge to `main`: job `147672212154`, attempt 1, at `b50d5fb5593a7fcce3440a8f9ed005a6fb878a56`. Its artifact `16195064313` (`sha256:08363b5aede0134dabd54e703e1e076a037c0991b091a1e4b840fd578cf9bffe`) comes from the run whose report shows the page SHA-256 above, proof `scripts/labs/proofs/gdd-2-advanced-merging.json` with SHA-256 `0653f1fc2b7f642e6cea312fed2710ecd5e6844a93149f97e82e12e29d52c2c9`, all 15 blocks `PASS` and 87 of 87 statements finished. No claim cites the run. [Lab run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48121276377)

The deployed page matched the frozen digest and returned HTTP 200 from Pages run `48122524999` at `2026-12-08T18:02:47Z`. All six HTML checks passed on deployed head `ad8f499fec184377c21c88a32ea59d9749bd3286`, which carries the page unchanged. The checks cover the title, the restored `zdiff3` qualifier, the workflow's scope sentence, the shortened table cell, the new-SHAs sentence and the next-module link. The HTML SHA-256 is `bb42e65d66240385eff6aa0966374ad355bb28636b8404aaf299fdb28ba524bc`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48122524999) · [Deployed smoke](2026-12-08-git-deep-dive-module-2-fix-round-4-deployed-smoke.json)

## Validated batches

Every batch ran on the Codex route as `gpt-6.2-sol` (OpenAI), the verifier identity of round 1 and fix rounds 1 to 3, at high effort in read-only mode: each dispatch record names that model (the Codex wait records carry no separate resolved-model field), and `merge-batches` bound it as each batch's verifier identity. Every batch was pinned to the commit above, with at most two in flight. Each accepted attempt passed the frozen packet binding, claim coverage, candidate, snapshot digest and literal quote checks, for positive and negative citations alike.

| Batch | Attempt | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | a | `2bdeb9f2df1845bd986ec275cb5114c7` | 12 | 0 | 0 | 1 |
| 2 | a | `c882dbfa496b43e791edc2b605d3e4d8` | 12 | 0 | 0 | 0 |
| 3 | b | `4b2b169670a646cc89947a4d1ab0e9e4` | 12 | 0 | 0 | 0 |
| 4 | a | `67bdfe46dc22406cbd5ef8defb3e1490` | 12 | 0 | 0 | 0 |
| 5 | a | `96c7225bcc9f469bb11fda26a39bb3d8` | 12 | 0 | 0 | 0 |
| 6 | a | `151275cb441b40bbb278c9417a4083dd` | 8 | 0 | 0 | 0 |

One attempt was rejected and rerun as a new attempt. Batch 3 attempt a (`5e5d8f9501064896a1298bb8341589dc`) cited the Kubernetes Deployment page's snapshot digest for GDD2-060-P4 with two characters missing from a repeated segment, and the builder refused it (`guidance_premise_evidence`). Attempt b added a line that named the repeated segment and asked for a character-by-character comparison with the extracted digest. Every batch prompt asked for each digest to be extracted from the packet with `jq` and for a reply under 16 KiB with rationales of at most 80 words.

## Verdict flips and adjudication

No verdict flipped. Four claims moved from UNSUPPORTED in fix round 3 to SUPPORTED (GDD2-070, 107, 113 and 233), but the repair changed each claim's digest (three `touched`, one `source_changed`), so none is a flip. Every other re-verified claim was SUPPORTED in fix round 3 and is SUPPORTED now. No adjudication was needed.

## Receipt and ledger check

The combined verdicts have SHA-256 `26f78841f52c18bb009603a2181561975845078e7308960c8e2f961d2d0c5b76`. The receipt builder exited 1 with `{"status": "material_omissions", "retryable": false, "detail": "verifier found omitted or unreviewed material claims"}` and wrote no receipt. Its inputs were the seed, the packet, the retained captures, the guidance editorial, the prior seed and verdicts, and the 6 accepted batch attempts. The builder refuses before it replays captures, so the runner called `verify_retained` separately, and all 81 external captures replayed. No source carries a redaction. With no receipt, the runner gave `check` this round's combined verdicts and the retained captures. It exited 1 with `refused: 'author'`: every claim verdict passed its validation, and `check` then read the receipt's `author` field, which a verdict set does not have. The ledger's `pages` section on `main` has no row for this lesson, so a future passing receipt would still meet `live ledger needs exactly one page row` on a direct `check`.

## Finding classes

| Class | Meaning | Claims and premises |
| --- | --- | --- |
| Tool named in labelled advice without a premise for it | The census found a factual assertion hidden in labelled advice that no claim or premise covers. The patterns table's layered-validation row (line 422, part of GDD2-107) lists Helm output among the inputs that rendering, a schema check and server-side checks handle, but GDD2-107's rendering premise and candidates cover only Kustomize. Nothing establishes that Helm output is Kubernetes manifests the same checks can consume. The phrase predates every source round of this lesson, and fix round 3's whole-page census did not report it. | `Omission 1` |

Line 422 is the only place the lesson names Helm. Every negative of fix round 3 is now supported: GDD2-070, GDD2-107 with its premises, GDD2-113, and GDD2-233 with its premises. GDD2-021, which fix round 3 decided SUPPORTED after adjudication and which the repair narrowed (P1), is supported again.

## Verifier rationales

The omission below is copied verbatim from the combined verdicts file.

### Omission 1, OMISSION

Tool named in labelled advice without a premise for it.

> Lines 422-422: "Helm output" in the layered-validation row assumes Helm output can be Kubernetes manifests that the same schema and server-side checks can consume. The recorded rendering premise names only Kustomize.

## Residual

The lesson stays unaccepted. The next step is a fix-5 repair of this 1 omission, for example by cutting "Helm output" from line 422 or by giving GDD2-107 a premise and a captured source for rendered Helm output, with a fix round 5 on its landed bytes. turn-kd-37 decides its dispatch.
