# Git Deep Dive 2 source fix round 3

The source receipt builder refused issuance with `claim_verdict` (`retryable: false`). GPT-6.2 Sol, the verifier of round 1 and fix rounds 1 and 2, re-verified 118 of the 229 claims, and 111 judgments carried forward. Combined, 225 claims are supported and 4 unsupported, 2 guidance premises are negative, and the whole-page census found no omission, so the set's coverage is complete. That is 6 negatives in 3 classes, down from 23 in fix round 2. Of two verdict flips, a blind Gemini 4 Neon High adjudication decided one as SUPPORTED and one as UNSUPPORTED. [Combined verdicts](2026-12-08-git-deep-dive-module-2-fix-round-3-source-verdicts.json)

## Frozen inputs

The fix-3 repair landed in [PR #4508](https://github.com/kube-dojo/kube-dojo.github.io/pull/4508) as `df356754362248be1c5153973122710d337f5960`. The English lesson has Git blob `a2ebf7e1b72cff656ca743551346bcd4948e0f15`, SHA-256 `b33975dd3ca2921a549e87059872edc1743d8c02abbf767336f5fb50f7b467d2` and 963 lines. The canonical seed SHA-256 is `1e90ed9b5460f85572df623ac7d86b3edd5456b2685070941ab637f5195df9e2`. It holds 229 claims, 39 of them guidance, against 86 sources. Claude Opus 5.5 (Anthropic) authored the seed and the repair. [Repair record](2026-12-08-git-deep-dive-module-2-fix-3-repair.md) · [Canonical seed](../../citation-seeds/prerequisites-git-deep-dive-module-2-advanced-merging.json)

Main's builder produced packet SHA-256 `03d0c40265b89addfb04b00d5e39fe9f9d3e0edc19c5c640f926d9d8d91dc300` from that seed, which equals the scratch packet built before the merge. It used parent seed `2f14d1191f5a650a47b1caff7019cba3352dc46654545566d3253c73cc684982` and prior verdicts `f52c5320765203ac94c6ed9225c4dfe528a9f7524f8c9e61383cea3c0cbe4353` ([fix round 2 verdicts](2026-12-08-git-deep-dive-module-2-fix-round-2-source-verdicts.json)), without `--full-census`. The packet carries 111 judgments and re-verifies 118 claims: 84 `affected`, 22 `touched`, 8 `guidance_label_changed`, 2 `source_changed`, 1 `prior_disputed` and 1 `added`. GDD2-222 is removed. The census scope is `page`, because the prior set reported omissions ([procedure section 3](../source-receipt-procedure.md)). The 10 reduced packets, nine of 12 claims and one of 10, shared the unpublished Git pin `17c4f3c2ba6be006bf60caad2e4ec4f1ab87be81`, whose parent is the merge commit.

## Editorial, lab, and deployment

Gemini 4 Neon High approved these page bytes in read-only task `turn-kd-36-gdd2fix3-ed2`. It scored 36/40 for the lesson and 22/25 for practice, with every score at least 4, and approved all 39 guidance claims. The [guidance editorial record](2026-12-08-git-deep-dive-module-2-fix-3-guidance-editorial.json) binds the page digest above and names those 39 claims. In this round the verifier judged exactly those 39 claims as advice, so the record matches the verifier-confirmed advice set.

The **Lab proofs on kind** run `48085416045` concluded `success` on the push of the merge to `main`: job `147556467477`, attempt 1, at `df356754362248be1c5153973122710d337f5960`. Its artifact `16180888629` (`sha256:dc6e692f55abdf444416dec0b857cbd9ba1165da2370848a9d4f68b7db7a84d5`) indexes the page SHA-256 above, proof `scripts/labs/proofs/gdd-2-advanced-merging.json` with SHA-256 `afa8361b85165a328de5c4d281350778848423800a188bd38852eafe63243a36`, and Git 2.56.1. All 15 blocks report `PASS`, with 87 statements and 57 verification statements. No claim cites the run. [Lab run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48085416045)

The deployed page matched the frozen digest and returned HTTP 200 from Pages run `48097641615` at `2026-12-08T15:58:27Z`. All five HTML checks passed on deployed head `090d6ac28a477b9f2fc5c1fa137ce42e48bd4d16`, which carries the page unchanged. The checks cover the title, the trunk-based commit advice, the layered-validation advice line, the Setup step's one-session direction and the next-module link. The HTML SHA-256 is `c42697add48e9abd9e6481d239bacc7e2f630c54ad2b5c1b9b8ae530ddf9fe89`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48097641615) · [Deployed smoke](2026-12-08-git-deep-dive-module-2-fix-round-3-deployed-smoke.json)

## Validated batches

The Codex route attested `gpt-6.2-sol` (OpenAI), the verifier identity of round 1 and fix rounds 1 and 2, at high effort in read-only mode for every batch. Every batch was pinned to the commit above, with at most two in flight. Each accepted attempt passed the frozen packet binding, claim coverage, candidate, snapshot digest and literal quote checks, for positive and negative citations alike.

| Batch | Attempt | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | a | `0dd0df4808c84d99968a8a7ea66727cc` | 11 | 0 | 1 | 0 |
| 2 | c | `bcd1ed8a929743a9aacb67d0c34fda64` | 12 | 0 | 0 | 0 |
| 3 | a | `896a124f760848099ce5b043d3ac253a` | 11 | 0 | 1 | 0 |
| 4 | a | `35bc8c904d0a4382bf9b60f4d562e506` | 12 | 0 | 0 | 0 |
| 5 | b | `ded6c62cc19f47799b8e829f9d36e9fe` | 10 | 2 | 0 | 0 |
| 6 | a | `e3a9669282044a90a2461f7e88bab56f` | 12 | 0 | 0 | 0 |
| 7 | a | `1ac178d3c7414a94a7cb97ccaa4987c1` | 12 | 0 | 0 | 0 |
| 8 | a | `bfd078fb4afb41f9a178f99b0dfe9afd` | 12 | 0 | 0 | 0 |
| 9 | a | `f006cea0a842481aad1a6c078609cdb8` | 12 | 0 | 0 | 0 |
| 10 | a | `704fb86455504b7dbd7e117f95990ed1` | 9 | 1 | 0 | 0 |

Three attempts were rejected and rerun as new attempts. Batch 2 attempt a (`f0b0a6b7d1ff49e8a211d05880727d7c`) and attempt b (`77d8e56a3a2a4c048ef8e72ec4eeed58`) each cited a snapshot digest that differed from the packet's (for GDD2-055 and for GDD2-060-P4); attempt c added an instruction to extract every digest from the packet with `jq` before replying. Batch 5 attempt a (`6e89ebc36db6408d9b2ec97f9b1401d4`) exceeded the 24 KiB reply limit (`reply_too_long`); attempt b added a 16 KiB budget line. The batch 1 GDD2-021 judgment and the batch 3 GDD2-070 judgment are shown as the verifier returned them; the adjudications below replaced both.

## Verdict flips and adjudication

Two re-verified claims kept their fix round 2 claim digest but changed verdict. Each was adjudicated blind, with one claim per packet, by Gemini 4 Neon High (Google) on AGY in read-only mode, pinned to the same commit. Google is outside the author's family and the verifier's.

| Claim | Fix round 2 | Fix round 3 (Sol) | Adjudication | Task, run nonce |
| --- | --- | --- | --- | --- |
| GDD2-021 | SUPPORTED | CONTRADICTED | SUPPORTED | `turn-kd-36-gdd2fix3-adj021`, `f4ccacc2b90342f7b879140660f6e2ff` |
| GDD2-070 | SUPPORTED | CONTRADICTED | UNSUPPORTED | `turn-kd-36-gdd2fix3-adj070`, `40c44ff4ae2343f4a450e7d81bec0836` |

## Receipt and ledger check

The combined verdicts have SHA-256 `39f3c18c33924fd3cd9741bf9af899640a758dfb86770f28c69b8d84f488d99f`. The receipt builder exited 1 with `{"status": "claim_verdict", "retryable": false, "detail": "claim GDD2-070 is not SUPPORTED (UNSUPPORTED)"}` and wrote no receipt. Its inputs were the seed, the packet, the retained captures, the guidance editorial, the prior seed and verdicts, the 10 accepted batch attempts and the two adjudication attempts. No `verdict_flip` remained. The builder refuses before it replays captures, so the runner called `verify_retained` separately, and all 81 external captures replayed. No source carries a redaction. With no receipt, the runner gave `check` this round's combined verdicts and the retained captures. It exited 1 with the same `claim_verdict` detail, because `check` validates the claim verdicts before it reads the ledger. The ledger's `pages` section on `main` has no row for this lesson, so a future passing candidate would still meet `live ledger needs exactly one page row` on a direct `check`.

## Finding classes

| Class | Meaning | Claims and premises |
| --- | --- | --- |
| Configuration behaviour stated without its documented scope | A factual sentence drops a qualifier that the Git configuration reference states. Both candidates say that `zdiff3` removes matching lines from the conflict region only when those lines appear near its beginning or end; the lesson says it moves lines that match on both sides out of the region, without that limit. The batch verdict was CONTRADICTED, a flip from fix round 2's SUPPORTED, and the blind adjudication decided UNSUPPORTED. | `GDD2-070` |
| Implied premise of labelled advice without a candidate that states it | The verifier added a material premise that the advice rests on and that none of the claim's candidates states. GDD2-107's table says short-lived review branches limit divergence without guaranteeing conflict-free merges; the trunk-based introduction does not say such branches can still conflict. GDD2-233's layered-validation advice assumes that Git combines manifest text without checking its Kubernetes meaning; its candidates are the Kustomize task page and the kubeconform README, and neither describes what Git checks during a merge. | `GDD2-107`, `GDD2-107.GDD2-107-P7`, `GDD2-233`, `GDD2-233.GDD2-233-P3` |
| Effect on other users stated beyond the candidates | A factual sentence states a consequence that its candidates do not establish. GitHub's merge-methods page establishes that rebase and merge gives the commits new SHAs, and git-rebase discusses rewriting a shared upstream, but neither establishes that the new identities affect everyone who based work on the pull request's original commits. The claim's digest changed in this repair (its line lost a sentence), so its verdict change from fix round 2's adjudicated SUPPORTED is not a flip and cannot be adjudicated. | `GDD2-113` |

GDD2-233 is the advice label this repair added. GDD2-107 was re-judged whole because the repair rewrote one of its table cells; its new negative premise concerns an unchanged cell. GDD2-070 and GDD2-113 rest on wording the repair did not change; fix round 2 judged both SUPPORTED, GDD2-113 after an adjudication. The census found no omission, so the set's coverage is complete and the next fix round can use the changed-context census.

One supported claim also needs a narrower premise. Review round 2 of PR #4508 found that a merge can end "Already up to date." without a fast-forward or a merge commit. GDD2-021-P1 says `--ff-only` refuses whenever the current branch cannot be fast-forwarded, which misses that case. The verifier contradicted it and the adjudicator decided SUPPORTED, so it is not a negative here, but the next repair should narrow it with the same class.

## Verifier rationales

Each rationale below is copied verbatim from the combined verdicts file. An adjudicated claim shows the adjudicator's rationale, which replaced the batch verdict.

### GDD2-070, UNSUPPORTED

Configuration behaviour stated without its documented scope.

> Both candidate sources establish that merge.conflictStyle controls how conflicted hunks and markers are written and that diff3 includes the base/original text with a ||||||| marker, but neither establishes the unqualified claim that zdiff3 moves lines that match on both sides out of the conflict region. Both Documentation/config/merge.adoc and git-merge (CONFIGURATION -> merge.conflictStyle) explicitly qualify that zdiff3 removes matching lines on the two sides from the conflict region only when those matching lines appear near either the beginning or end of a conflict region, and the git-merge HOW CONFLICTS ARE PRESENTED example illustrates only a matching line at the beginning of a conflict region.

### GDD2-107, UNSUPPORTED

Implied premise of labelled advice without a candidate that states it.

> The trunk guide leaves the short-lived branch conflict caveat unestablished.

### GDD2-107.GDD2-107-P7, UNSUPPORTED

Implied premise of labelled advice without a candidate that states it.

> The trunk guide supports frequent integration but does not establish that short-lived branches can still conflict.

### GDD2-113, UNSUPPORTED

Effect on other users stated beyond the candidates.

> GitHub documents new base-branch SHAs, and git-rebase addresses shared-upstream rewrites. Neither establishes an effect on everyone who based work on the original PR commits.

### GDD2-233, UNSUPPORTED

Implied premise of labelled advice without a candidate that states it.

> The label is present, and the assigned snapshots support the rendering and validation layers. They leave the Git behavior used to motivate those layers unestablished.

### GDD2-233.GDD2-233-P3, UNSUPPORTED

Implied premise of labelled advice without a candidate that states it.

> The Kubernetes Kustomize guide establishes resource rendering, and the kubeconform README establishes schema validation limits. Neither candidate establishes what Git checks during a merge.

## Residual

The lesson stays unaccepted. The next step is a fix-4 repair of these 6 negatives in the 3 classes above, plus the GDD2-021-P1 narrowing, with a fix round 4 on its landed bytes. turn-kd-37 decides its dispatch.
