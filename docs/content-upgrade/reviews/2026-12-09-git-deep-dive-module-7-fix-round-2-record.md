# Git Deep Dive 7 source fix round 2

GPT-6.2 Sol (OpenAI, Codex) re-verified 94 claims after the fix-2 repair, and 75 judgments carried from fix round 1. Of 169 claims, 165 are supported, 4 unsupported and 0 contradicted. The changed-context census found 0 omissions. All 71 judged advice premises were supported. Four claims flipped and were adjudicated: two supported, two unsupported. The source receipt builder refused the round with `claim_verdict`: first refusing `GDD7-079` (`retryable: false`). No receipt was written. [Combined verdicts](2026-12-09-git-deep-dive-module-7-fix-round-2-source-verdicts.json)

## Frozen inputs

The repair landed in [PR #4545](https://github.com/kube-dojo/kube-dojo.github.io/pull/4545) at `c4c023a097cf7414a25bc9a9d6f1047419410665`. The English lesson has SHA-256 `97d4a9e535c9e79dff69cf482199e340268abc7c94599447e5351a2ea3b6c308` (700 lines) and its lab proof SHA-256 is `a80093d80bd1db394bcce48cb19403ab524efd5a4be4322e2c8f871867459b1f`. Claude Opus 5.5 (Anthropic) prepared and repaired the page and wrote the seeds. [Repair record](2026-12-08-git-deep-dive-module-7-fix-2-repair.md)

After landing, the main-push lab job ([run 48198123579, job 147947459833](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48198123579/job/147947459833)) concluded `success` at `c4c023a0`, with artifact `16237395326`; its index names both digests above and all ten blocks PASS. The fix-round seed, committed here at the canonical path, binds `lab_run` claims from that artifact: GDD7-145 and GDD7-146 again (Task 2 and Task 3 logs), and new GDD7-148 to GDD7-155, which split the Task 1 and Task 3 results and two success criteria into run observations (stdout of the Task 1 `git log`, `git merge --ff-only` and Task 3 inspection; state checks for the empty second log, the fork push, the Task 3 retry and the two Task 2 commits). GDD7-135 is now a state observation of both syncs. GDD7-111, 125, 134 and 136 keep their remaining text as external claims. Its SHA-256 is `c1c9b23f020b1f8d01e50606e39bb4add85b35f06020dad21f55d63db8e95ae9`: 169 claims, 16 of them advice, 86 sources. [Canonical seed](../../citation-seeds/prerequisites-git-deep-dive-module-7-remotes-prs.json)

Main's `build_source_receipt packet` used the fix-round-1 parent seed SHA-256 `a54cd88c7751ae2e209b68b7ef75ba82cc59ab048e8a6f54dc2c194a27d4a3ff` and the [fix-round-1 verdicts](2026-12-08-git-deep-dive-module-7-fix-round-1-source-verdicts.json) SHA-256 `00f3299f0fff1fd0dd4d3885f41d4b7720671616e80c0bde4096bc7053d37ca1`. The packet SHA-256 is `f469b1a2d23dc7e5c8a7b5886334f0020a601df9d1654d46f8a602c11a3bd7da`. It carries 75 judgments and re-verifies 94 claims: 48 `affected`, 16 `source_changed`, 10 `guidance_label_changed`, 8 `touched`, 8 `added`, 4 `prior_disputed`. No claim was removed. Fix round 1 reported no omission, so the census scope is `changed`: lines 186 to 246, 287 to 317, 336 to 379, 421 to 579, 612 to 651. The builder's plan made 8 reduced packets (seven of 12 claims and one of 10) on unpublished Git pin `bf56aef07bd3dc8fbbf3bc566bd1f94a307773f9`; batch 1 carried the census. [Fix round 1 record](2026-12-08-git-deep-dive-module-7-fix-round-1-record.md) · [Source receipt procedure](../source-receipt-procedure.md)

Gemini 4 Neon High's second editorial of the repair (task `turn-kd-38-gdd7fix2-ed2`) approved these page bytes with 36/40 for the lesson, 22/25 for the lab and 16 of 16 guidance claims. [Editorial](2026-12-08-git-deep-dive-module-7-fix-2-editorial.md) · [Guidance editorial record](2026-12-08-git-deep-dive-module-7-fix-2-guidance-editorial.json)

The lesson returned HTTP 200 at `2026-12-09T01:51:57.167290+00:00` from the active successful Pages deployment at head `1e0f361410764581968ba6c56a3d23c0637e87ec`, which contains these page bytes. All five smoke checks passed. The HTML SHA-256 is `411e4fd9823fa41c990928643d5475910a4cdf27603cbddaca02c5e8948e0fa9`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48207558708) · [Deployed smoke](2026-12-09-git-deep-dive-module-7-fix-round-2-deployed-smoke.json)

## Validated batches

Every accepted reply came from `gpt-6.2-sol` (OpenAI) through Codex at high effort, read-only, pinned to the unpublished packet commit: the same verifier identity as round 1 and fix round 1. At most two batches ran at once. Before counting a reply, this task's own validation script (not a builder step) checked the packet bindings, claim coverage and attested model, that every `lab_run` judgment carries its claim's `lab_observation` value, and for every cited source, in judgments and premises alike, that the URI is a candidate of the claim, the snapshot digest equals the packet, the quote is literal and a locator is present. `merge-batches` and `receipt` then applied the builder's own checks; `merge-batches` validates `lab_run` evidence only for supported judgments. All eight first attempts passed the script.

| Batch | Task | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-38-gdd7fix2-b01a` | `e8720878e2d44c9ea2e407a0e8d3ffa1` | 12 | 0 | 0 | 0 |
| 2 | `turn-kd-38-gdd7fix2-b02a` | `b77014e8301b41779392b32ec4684109` | 11 | 1 | 0 | 0 |
| 3 | `turn-kd-38-gdd7fix2-b03a` | `60aecbfdc73141ad86b924a174e6822f` | 12 | 0 | 0 | 0 |
| 4 | `turn-kd-38-gdd7fix2-b04a` | `1f54a74c48524bbbb94787290c7e7c0f` | 12 | 0 | 0 | 0 |
| 5 | `turn-kd-38-gdd7fix2-b05a` | `1087483c237349e5bf96447728c342e9` | 12 | 0 | 0 | 0 |
| 6 | `turn-kd-38-gdd7fix2-b06a` | `e60928bd6b6142c7a0cdc323ab3a8f02` | 12 | 0 | 0 | 0 |
| 7 | `turn-kd-38-gdd7fix2-b07a` | `a7b34f4f9b134193a461bb42949955b4` | 7 | 5 | 0 | 0 |
| 8 | `turn-kd-38-gdd7fix2-b08a` | `d969b187de7746f1be3902ca8f37b3fa` | 10 | 0 | 0 | 0 |

## Adjudicated flips

Four re-verified claims kept their claim digest but changed verdict from fix round 1, all from supported to unsupported. Each was adjudicated blind, one claim per packet, by Gemini 4 Neon High (Google) on AGY, outside the author's and the verifier's families; its verdict replaces the batch verdict.

| Claim | Task | Run nonce | Adjudicated verdict |
| --- | --- | --- | --- |
| `GDD7-129` | `turn-kd-38-gdd7fix2-adj-129a` | `b7f66dbc2e294df6ab9f4ac9622ec0f1` | UNSUPPORTED |
| `GDD7-132` | `turn-kd-38-gdd7fix2-adj-132a` | `2f3f4ec5b158467f8f73e632e2f57094` | UNSUPPORTED |
| `GDD7-133` | `turn-kd-38-gdd7fix2-adj-133a` | `7499ee9a55dc4be89e77c7de4b2b86b9` | SUPPORTED |
| `GDD7-137` | `turn-kd-38-gdd7fix2-adj-137a` | `053564d41c4c4c05a89891502da2698f` | SUPPORTED |

## Receipt and ledger check

`merge-batches` wrote the combined verdicts with SHA-256 `f16639c96e174e7d942b2b73fa2b88a4fde243bb0e350359b72c97e6f44dd69c` from the 8 accepted attempts and the four adjudications. `receipt` with the retained captures and the guidance editorial record exited 1 with `claim_verdict` (first refusing `GDD7-079` (`retryable: false`)), so no receipt exists and there is nothing for `check` to verify. The builder's `verify_retained` replayed the seed's external captures from the retained archive: ok, 64 external sources, none redacted. The builder verified the hosted lab run, attempt, job, artifact digest and both file digests when it wrote the seed. No ledger row is committed.

## Finding classes

| Class | Meaning | Claims |
| --- | --- | --- |
| Diagram step not established | A decision-diagram edge leads to a step whose precondition no candidate states: the fast-forward path goes to opening or updating a pull request without a source that the branch has changes to propose or that a pull request exists. | `GDD7-079` |
| Exercise result without a run record | The page states what an exercise step produced, and no bound `lab_run` observation shows it: the Task 4 result (three staged files, the last log line, one parent ID) has no run observation, and the state checks bound to the fast-forward criterion compare the fork with local `main` but never with the fork's earlier tip. | `GDD7-129`, `GDD7-135` |
| Solution block not fully sourced | The candidates of a whole solution block do not document every command form it uses: `git merge` with a positional commit (only merge-options is a candidate), `git push origin --delete <branch>` argument order, and the exit status `git branch -d` gives when it refuses. | `GDD7-132` |

## Verifier findings

### GDD7-079, UNSUPPORTED

Diagram step not established. Page lines 289–307.

> The fast-forward path goes straight to opening or updating a pull request. The candidates do not establish that its published head has changes to propose against the base or that a pull request exists to update.

### GDD7-129, UNSUPPORTED

Exercise result without a run record. Page line 608.

> The captured Git docs cover general behavior (`--squash` stages merged changes without committing or recording `MERGE_HEAD`, `--short` shows index status in `X`, and `%p` prints abbreviated parent hashes), but do not establish Task 4's lab-output assertions: that three files are staged, that `git log -1` emits the last line, or that the resulting commit has one parent ID. With no `lab_observation` and the lesson not evidence for itself, the claim is unsupported.

### GDD7-132, UNSUPPORTED

Solution block not fully sourced. Page lines 626–641.

> The captured sources do not establish the entire code block. Only merge-options.adoc (not git-merge.adoc) is captured, so no source documents git merge syntax or taking upstream/main as a positional argument. git-push.adoc lists --delete only before <repository>, not git push origin --delete feat/web-tier. git-branch.adoc states -d requires a merged branch but does not state its non-zero exit status for the if/else refusal check.

### GDD7-135, UNSUPPORTED

Exercise result without a run record. Page line 655.

> Both quoted commands exited 0, proving that fork main matched local main at each checkpoint. The state checks lack a comparison against either prior fork tip, so they cannot establish that the fork advanced by fast-forward in both tasks.

The Prerequisites lead owns the next source repair and any later ledger adoption.
