# Git Deep Dive 7 source fix round 3

GPT-6.2 Sol (OpenAI, Codex) re-verified 57 claims after the fix-3 repair, and 124 judgments carried from fix round 2. Of 181 claims, 175 are supported, 6 unsupported and 0 contradicted. The changed-context census found 0 omissions. All 67 judged advice premises were supported. The flip guard found no open flip (no claim with an unchanged claim digest changed verdict against fix round 2), so nothing needed adjudication; with changed sources, GDD7-129, 132 and 135 went from unsupported to supported, and GDD7-120 and 137 from supported to unsupported. The source receipt builder refused the round with `claim_verdict`: first refusing `GDD7-079` (`retryable: false`). No receipt was written. [Combined verdicts](2026-12-09-git-deep-dive-module-7-fix-round-3-source-verdicts.json)

## Frozen inputs

The repair landed in [PR #4569](https://github.com/kube-dojo/kube-dojo.github.io/pull/4569) at `7c6e4f5e8b277c7f41aba0205c8c28bb81f9ec66`. The English lesson has SHA-256 `fffdf43fb25c65959eb03993edd67312227ec4f3d0758fb6d6f3b1e324a31f36` (698 lines, blob `8322adaadba101df79bf3b57f0c7eea1a1e592f3`) and its lab proof SHA-256 is `91bc92902b39c45d28bd9c6b9dfc931811f8bb3c38fd6ef1866834f2e43f5e98`. Claude Opus 5.5 (Anthropic) prepared and repaired the page and wrote the seeds. [Repair record](2026-12-09-git-deep-dive-module-7-fix-3-repair.md)

After landing, the main-push lab job ([run 48231697497, job 148059269248](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48231697497/job/148059269248)) concluded `success` at `7c6e4f5e`, with artifact `16250773133` (`sha256:be801c431176d1389f8cdeffbefdea2e65a66e613cc11d1c6d7fb8f2f7c8999b`); its index names both digests above and all ten blocks PASS. The fix-round seed, committed here at the canonical path, binds 26 `lab_run` claims from that artifact: the fix-round-2 run claims (GDD7-135, 145, 146 and 148 to 155, with GDD7-135 now citing the new checks that the fork's `main` equals the project's `main` after Tasks 1 and 5), the Setup `git remote -v` and Task 2 results (GDD7-104, 117 and new 158), the Task 4 result (GDD7-129 and new 159), the Task 1 prediction check (new GDD7-156 and 157), the Task 5 result (new GDD7-160 to 162, 164 and 165), the Task 3 criterion (GDD7-137 and new 166) and the Task 5 criterion (new 167). The explanatory parts of those sentences (GDD7-107, 133, 138 and new 163) stay external claims. Its SHA-256 is `d68b3df8c21df51b609ddb1d4686bb067dc85d95d9a1715d08590f8b3fcf9271`: 181 claims, 16 of them advice, 100 sources. [Canonical seed](../../citation-seeds/prerequisites-git-deep-dive-module-7-remotes-prs.json)

Main's `build_source_receipt packet` used the fix-round-2 parent seed SHA-256 `c1c9b23f020b1f8d01e50606e39bb4add85b35f06020dad21f55d63db8e95ae9` and the [fix-round-2 verdicts](2026-12-09-git-deep-dive-module-7-fix-round-2-source-verdicts.json) SHA-256 `f16639c96e174e7d942b2b73fa2b88a4fde243bb0e350359b72c97e6f44dd69c`. The packet SHA-256 is `09349cd3c220e3566e254c86804e12859f68c4c9549eda97c021906cc82333b0`. It carries 124 judgments and re-verifies 57 claims: 21 `source_changed`, 12 `added`, 11 `guidance_label_changed`, 9 `affected`, 4 `touched`. No claim was removed. GDD7-144 is `source_changed` because the builder rebinds path candidates at `HEAD`, and Module 8's page changed on `main` after the parent seed. Fix round 2 reported no omission, so the census scope is `changed`: lines 287 to 314 and 609 to 657. The builder's plan made 5 reduced packets (four of 12 claims and one of 9) on unpublished Git pin `1710ce90a1f13c276c729671e608f8be877ff3ab`; batch 1 carried the census. [Fix round 2 record](2026-12-09-git-deep-dive-module-7-fix-round-2-record.md) · [Source receipt procedure](../source-receipt-procedure.md)

Gemini 4 Neon High's editorial of the repair (task `turn-kd-38-gdd7fix3-ed1`) approved these page bytes with 36/40 for the lesson, 22/25 for the lab and 16 of 16 guidance claims; the repair's review rounds changed only lab verification commands after it. [Editorial](2026-12-09-git-deep-dive-module-7-fix-3-editorial.md) · [Guidance editorial record](2026-12-09-git-deep-dive-module-7-fix-3-guidance-editorial.json)

The lesson returned HTTP 200 at `2026-12-09T05:49:24.073319+00:00` from the active successful Pages deployment at head `cff4ca5c31a2a8116b77c851236d63264759da00`, which contains these page bytes. All 4 smoke checks passed. The HTML SHA-256 is `043a4b9a1df0d6fcf33b4234f1045f2cc2b661eb714368794d71de5c823c7d3f`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48236757040) · [Deployed smoke](2026-12-09-git-deep-dive-module-7-fix-round-3-deployed-smoke.json)

## Validated batches

Every accepted reply came from `gpt-6.2-sol` (OpenAI) through Codex at high effort, read-only, pinned to the unpublished packet commit: the same verifier identity as round 1 and fix rounds 1 and 2. At most two batches ran at once. Before counting a reply, this task's own validation script (not a builder step) checked the packet bindings, claim coverage and attested model, that every `lab_run` judgment carries its claim's `lab_observation` value, that no quote holds a temporary path, and for every cited source, in judgments and premises alike, that the URI is a candidate of the claim, the snapshot digest equals the packet, the quote is literal and a locator is present. `merge-batches` and `receipt` then applied the builder's own checks.

| Batch | Task | Run nonce | Seconds | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-38-gdd7fix3-b01b` | `db86b2c62bd743f48577e96d92c47c35` | 473 | 11 | 1 | 0 | 0 |
| 2 | `turn-kd-38-gdd7fix3-b02a` | `12ddb0408c8a46d6aef6f75d037bb3bc` | 447 | 11 | 1 | 0 | 0 |
| 3 | `turn-kd-38-gdd7fix3-b03a` | `3babdc2852574f59b3b1a54cfa1e9927` | 436 | 11 | 1 | 0 | 0 |
| 4 | `turn-kd-38-gdd7fix3-b04a` | `75e8a8a6b4d34ad7824e080013c13650` | 142 | 12 | 0 | 0 | 0 |
| 5 | `turn-kd-38-gdd7fix3-b05a` | `48b10d7159cd446abd0a9600f892207a` | 139 | 6 | 3 | 0 | 0 |

The first attempt of batch 1 (`turn-kd-38-gdd7fix3-b01a`, run nonce `0066b1c9ee994a89b08ea9aecf5ca842`) was not counted: its reply was 33783 bytes, over the limit, and one quote (`$ git ls-remote origin`) was not literal in its source. It had also judged GDD7-079 unsupported and GDD7-G06 contradicted, through an implied premise about fetching a different branch. The accepted rerun `turn-kd-38-gdd7fix3-b01b` judged GDD7-079 unsupported and GDD7-G06 supported.

## Receipt and ledger check

`merge-batches` wrote the combined verdicts with SHA-256 `52c597caa8a716c15038700371ccd76a3d25518c0893392e2002d30be4dbbe63` from the 5 accepted attempts. `receipt` with the retained captures and the guidance editorial record exited 1 with `claim_verdict` (first refusing `GDD7-079` (`retryable: false`)), so no receipt exists and there is nothing for `check` to verify. The builder's `verify_retained` replayed the seed's external captures from the retained archive: ok, 66 external sources, none redacted. The builder verified the hosted lab run, attempt, job, artifact digest and both file digests when it wrote the seed. No ledger row is committed.

## Finding classes

| Class | Meaning | Claims |
| --- | --- | --- |
| Diagram step not established | A decision-diagram path reaches a step whose precondition no candidate states: after "Integrate their changes or agree with their author", the path continues to rebasing and, when the branch was not rewritten, to an ordinary push, and no candidate supports proceeding on agreement alone while the saved tip holds commits the local branch lacks. | `GDD7-079` |
| Exercise block not fully sourced | A code block's candidates do not document every behaviour it relies on: the Task 3 block's `git commit -S` signing with the SSH format and key configured earlier has only `git-commit.adoc` as a candidate, which documents GPG signing. | `GDD7-120` |
| Run observation narrower than its claim | A `lab_run` claim's text states a cause or condition that its cited observation does not show: that a new commit introduced the teammate's change (the state checks never compare `HEAD` with its parent or the pre-retry branch), that the push without `-u` produced the missing upstream, that `-d` refused because the branch tip is outside the squash commit's history, and that the refused lease was stale (the stdout message prints for any failed push). | `GDD7-137`, `GDD7-160`, `GDD7-162`, `GDD7-166` |

## Verifier findings

### GDD7-079, UNSUPPORTED

Diagram step not established. Page lines 289–304.

> The candidates support integration and the lease, but do not establish proceeding on agreement alone when the saved tip includes commits the local branch lacks.

### GDD7-120, UNSUPPORTED

Exercise block not fully sourced. Page lines 518–538.

> No candidate establishes that `git commit -S` uses the SSH format and key configured earlier. The commit snapshot documents GPG signing.

### GDD7-137, UNSUPPORTED

Run observation narrower than its claim. Page line 655.

> HEAD and the saved tip have matching NOTES.md contents, and the saved tip is outside HEAD's ancestry. The checks never compare HEAD with its parent or with the pre-retry branch, so they cannot show that a new commit introduced the change.

### GDD7-160, UNSUPPORTED

Run observation narrower than its claim. Page line 646.

> The verification exited with status 0, confirming that the local branch exists and its upstream field is empty. The earlier push's omission of `-u` and its role in producing that state remain unverified.

### GDD7-162, UNSUPPORTED

Run observation narrower than its claim. Page line 646.

> The first stdout records the refusal. The deletion message in the second stdout shows that the `then` block ran, which required `git diff --quiet` to return 0. The stdout evidence leaves unverified whether `-d` refused because the branch tip was outside the squash commit's history.

### GDD7-166, UNSUPPORTED

Run observation narrower than its claim. Page line 655.

> The recorded stdout confirms that the explicit lease push failed. The script prints that message for any failed push, so stdout alone leaves the stale lease condition unverified.

The Prerequisites lead owns the next source repair and any later ledger adoption.
