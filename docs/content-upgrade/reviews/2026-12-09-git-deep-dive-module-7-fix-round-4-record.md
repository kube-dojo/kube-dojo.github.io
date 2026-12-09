# Git Deep Dive 7 source fix round 4

GPT-6.2 Sol (OpenAI, Codex) re-verified 43 claims after the fix-4 repair, and 139 judgments carried from fix round 3. Of 182 claims, 181 are supported, 1 unsupported and 0 contradicted. The changed-context census found 0 omissions. All 67 judged advice premises were supported. One claim flipped (GDD7-130, supported in fix round 3, unsupported in batch 2) and was adjudicated supported. All 27 `lab_run` claims are supported, and GDD7-120, GDD7-137, GDD7-160, GDD7-162, GDD7-166, unsupported in fix round 3, are now supported, each with changed sources or text. The source receipt builder refused the round with `claim_verdict`: first refusing `GDD7-079` (`retryable: false`). No receipt was written. [Combined verdicts](2026-12-09-git-deep-dive-module-7-fix-round-4-source-verdicts.json)

## Frozen inputs

The repair landed in [PR #4580](https://github.com/kube-dojo/kube-dojo.github.io/pull/4580) at `f87ae8264b6cf93a2bd0ad307c84c5f40648ca16`. The English lesson has SHA-256 `51cc1aa5e697e2f1e9c14cf6243b12193fddea89ef88915339cabcbe6ec34af1` (698 lines, blob `567f52fc7424fe254d4c1586f4a18355c3691cee`) and its lab proof SHA-256 is `db33e732a44585df8fc2be8e27bdf5e991302b420460e947f8782233dddf7b02`. Claude Opus 5.5 (Anthropic) prepared and repaired the page and wrote the seeds. [Repair record](2026-12-09-git-deep-dive-module-7-fix-4-repair.md)

After landing, the main-push lab job ([run 48252899360, job 148127410236](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48252899360/job/148127410236)) concluded `success` at `f87ae826`, with artifact `16260906305` (`sha256:241ebc38d7e0e9cfd5a2907e86767488956a3267eacdf57f1a36e363c597a56e`); its index names both digests above and all ten blocks PASS. The fix-round seed, committed here at the canonical path, binds 27 `lab_run` claims from that artifact, as the repair record's class table planned: GDD7-160 to the Task 3 no-upstream check, new GDD7-168 ("so `-d` refuses.") to the Task 5 refusal's stderr, GDD7-162 to the Task 5 compound's stdout, GDD7-137 additionally to the new check that the commit before `HEAD` has no `NOTES.md`, and GDD7-166 to the lease push's stderr. Its SHA-256 is `b143ce7fb5a63a55aa1e65d46f20a11aa54b4dce6c3f3a016bbdbb5ea69a8853`: 182 claims, 16 of them advice, 102 sources. [Canonical seed](../../citation-seeds/prerequisites-git-deep-dive-module-7-remotes-prs.json)

Main's `build_source_receipt packet` used the fix-round-3 parent seed SHA-256 `d68b3df8c21df51b609ddb1d4686bb067dc85d95d9a1715d08590f8b3fcf9271` and the [fix-round-3 verdicts](2026-12-09-git-deep-dive-module-7-fix-round-3-source-verdicts.json) SHA-256 `52c597caa8a716c15038700371ccd76a3d25518c0893392e2002d30be4dbbe63`. The packet SHA-256 is `bf8deab64070220a5e4c54bab1a8fd9eff5cf052eeeb1b2d5ae94902e2f659fd`. It carries 139 judgments and re-verifies 43 claims: 30 `source_changed`, 9 `affected`, 3 `touched`, 1 `added`. No claim was removed. Fix round 3 reported no omission, so the census scope is `changed`: lines 287 to 314 and 609 to 649. The builder's plan made 4 reduced packets (three of 12 claims and one of 7) on unpublished Git pin `538a5acc42b2df2c738254c2e3ae5ade805ee4e5`; batch 1 carried the census. [Fix round 3 record](2026-12-09-git-deep-dive-module-7-fix-round-3-record.md) · [Source receipt procedure](../source-receipt-procedure.md)

Gemini 4 Neon High's third editorial of the repair (task `turn-kd-38-gdd7fix4-ed3`) approved these page bytes with 36/40 for the lesson, 22/25 for the lab and 16 of 16 guidance claims. [Editorial](2026-12-09-git-deep-dive-module-7-fix-4-editorial.md) · [Guidance editorial record](2026-12-09-git-deep-dive-module-7-fix-4-guidance-editorial.json)

The lesson returned HTTP 200 at `2026-12-09T08:11:45.959503+00:00` from the active successful Pages deployment at head `f23e906248378e2e9f14dade74b7b4e547c4af7e`, which contains these page bytes. All 4 smoke checks passed. The HTML SHA-256 is `5a90d1cd7980ce9d49df81873e3cf62282ff7ef5240d95f5ba02b74e62f348d6`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48254349405) · [Deployed smoke](2026-12-09-git-deep-dive-module-7-fix-round-4-deployed-smoke.json)

## Validated batches

Every accepted reply came from `gpt-6.2-sol` (OpenAI) through Codex at high effort, read-only, pinned to the unpublished packet commit: the same verifier identity as round 1 and fix rounds 1 to 3. At most two batches ran at once. Before counting a reply, this task's own validation script (not a builder step) checked the packet bindings, claim coverage and attested model, that every `lab_run` judgment carries its claim's `lab_observation` value, that no quote holds a temporary path, and for every cited source, in judgments and premises alike, that the URI is a candidate of the claim, the snapshot digest equals the packet, the quote is literal and a locator is present. All four first attempts passed. `merge-batches` and `receipt` then applied the builder's own checks.

| Batch | Task | Run nonce | Seconds | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-38-gdd7fix4-b01a` | `bbe5f55fd4cf4a0b9eaf9d4f98125a0a` | 442 | 11 | 1 | 0 | 0 |
| 2 | `turn-kd-38-gdd7fix4-b02a` | `835427a4ce20425aad11e48984dbe43b` | 328 | 11 | 1 | 0 | 0 |
| 3 | `turn-kd-38-gdd7fix4-b03a` | `1b8c9d73435c4c81884e6d30a11ff0dd` | 133 | 12 | 0 | 0 | 0 |
| 4 | `turn-kd-38-gdd7fix4-b04a` | `2a2f0d45609f478aac9ba843fb5b77b5` | 109 | 7 | 0 | 0 | 0 |

## Adjudicated flip

GDD7-130, the Task 5 goal, kept its claim digest (re-verified as `affected`) but changed from supported in fix round 3 to unsupported in batch 2. It was adjudicated blind, one claim per packet, by Gemini 4 Neon High (Google) on AGY, outside the author's and the verifier's families; its verdict replaces the batch verdict.

| Claim | Fix round 3 | Fix round 4 (Sol) | Adjudication | Task, run nonce |
| --- | --- | --- | --- | --- |
| GDD7-130 | SUPPORTED | UNSUPPORTED | SUPPORTED | `turn-kd-38-gdd7fix4-adj-130a`, `daccc0a8c2ea48a28a24b1f96cb756b7` |

The batch rationale, verbatim: "The manuals cover the requested operations and show how to compare two commits. They do not establish the lab-specific assertion that local main already has the same files as feat/web-tier before deletion."

## Receipt and ledger check

`merge-batches` wrote the combined verdicts with SHA-256 `0efc5792137cd27f6d441e9ba5cdde3f545108ebe6863510b37ed2e4bce9334a` from the 4 batch attempts and the adjudication. `receipt` with the retained captures and the guidance editorial record exited 1 with `claim_verdict` (first refusing `GDD7-079` (`retryable: false`)), so no receipt exists and there is nothing for `check` to verify. The builder's `verify_retained` replayed the seed's external captures from the retained archive: ok, 66 external sources, none redacted. The builder verified the hosted lab run, attempt, job, artifact digest and both file digests when it wrote the seed. No ledger row is committed.

## Finding classes

| Class | Meaning | Claims |
| --- | --- | --- |
| Diagram step not established | A decision-diagram step states a rule that no candidate states: "Agree with collaborators before replacing the saved tip" (the step before the lease push) has no candidate that sets a rule to consult collaborators; the candidates explain explicit leases and the risks of rewriting shared history. | `GDD7-079` |

## Verifier findings

### GDD7-079, UNSUPPORTED

Diagram step not established. Page lines 289–304.

> The candidates explain explicit leases and the risks of rewriting shared history. No candidate establishes the rule at line 303 to consult collaborators before replacing the saved tip.

The Prerequisites lead owns the next source repair and any later ledger adoption.
