# Git Deep Dive 8 source fix round 2

GPT-6.2 Sol (OpenAI, Codex) re-verified 88 of 205 claims after the fix-2 repair; 117 carried from fix round 1. The combined set has 201 supported, 4 unsupported and 0 contradicted claims, and 76 of 77 premise judgments supported (1 contradicted). The whole-page census reported no omission. None of the 63 re-verified claims with unchanged text and sources changed polarity against its fix-round-1 verdict, so no adjudication was needed; the 7 claims that did change polarity (GDD8-077, 094, G08, 130, 182 and 189 to supported, GDD8-G15 to unsupported) were re-verified because their text or sources changed. The source receipt builder exited 1 with `claim_verdict` (`retryable: false`, first named claim GDD8-055), so the round produced no receipt for the ledger check. Fix round 1 had 9 claim negatives, 1 premise negative and 2 omissions; this round has 4 claim negatives, 1 premise negative and no omission. [Combined verdicts](2026-12-09-git-deep-dive-module-8-fix-round-2-source-verdicts.json)

## Frozen inputs

Repair PR #4547 landed the page at `31971158f5a78601f64a34c5eb812ec991ce18da`: SHA-256 `fbd31d91aad462d634f13ff291fa6e882613a96af79689d61810b411524460cb`, 669 lines. Claude Opus 5.5 (Anthropic) authored the repair and both seeds. [Repair record](2026-12-09-git-deep-dive-module-8-fix2-repair.md) · [Repair PR](https://github.com/kube-dojo/kube-dojo.github.io/pull/4547)

This round's seed (SHA-256 `e985997918a5850087a6fed28358935ea9ccb92aeb03decd28481041851e4734`, 205 claims, 16 guidance) differs from the repair PR's seed in its lab evidence and in three advice premises:

- Lab evidence. The main-push run for the repair merge was superseded by the next push to `main` (`c4c023a0`, the Git Deep Dive 7 repair), whose run tested the same Git Deep Dive 8 page and proof bytes: [run 48198123579](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48198123579/job/147947459833) (job 147947459833, checkout `c4c023a0`, conclusion success, 10 of 10 blocks, Git 2.56.1, proof SHA-256 `4a2e344a6131f1b0d161193d884d934dd62883d5438aaf41d50e7bb762d478d8`). Its artifact 16237395326 (digest `sha256:6c23695dc8b58099de5730b28c64fadca265c3f5c3918f27162ea6befe62d4d3`) is bound as `lab_run` stdout evidence for GDD8-169 (block 9, statements 1–4), GDD8-172 (block 9, statements 1, 3 and 4), GDD8-181 (block 7, statements 2–4), GDD8-182 (block 9, statements 3 and 4) and GDD8-191 (block 8, statement 9). The seed binds `page_commit` `c4c023a0`, the tested checkout. GDD8-181 also cites statement 3, the `submodule update --init` run, because the packet's literal coverage check requires a candidate holding `--init`.
- Premises. A first verifier pin (`7ff0fe2f`, seed SHA-256 `981c0b07015984225e9cbe902f25284763f922d911cb80325114e018660453c6`, packet SHA-256 `c8aa7f7712a2feb319e1de83ec68dd9c92d84dc9537de723ac0a2283f0c8ddf4`) ran batch 1 as task `turn-kd-38-gdd8fix2-b01a` (run nonce `3ee0213273cd43c3becd044e17aaefb3`): 12 supported, and its census reported two omissions, quoted below. Batches 2 and 3 on that pin were cancelled before they replied. The reseed added the premises the census named, GDD8-G06 P5 (citing the git-status manual) and GDD8-G15 P4 (citing the git-rev-list manual and its options), and GDD8-G16 P4 for its "background schedule" assertion; every batch then ran again on a new pin.

> Line 279: The advice assumes working-tree size can drive slow git status and that reducing the paths status inspects can help. GDD8-G06 lists the working-tree reduction but omits the status-specific premise.

> Line 340: The release-job advice says listing commits and tags needs no old file contents. GDD8-G15 lists premises on depth, tag cloning and blob filtering but omits this claim about listing behavior.

The parent seed is fix round 1's (SHA-256 `2c12864926e6880133371bc0bd71775b0bd76a24d6f213849dc6ff3c6b5d19e2`) and the prior set is fix round 1's verdicts (SHA-256 `46adcdea80d2a5de32fc34585cf840744dfe401d05c7c849f5c00875a2c92083`).

Main's packet builder produced packet SHA-256 `e2691ddd253995523dcd6048e20c19c13f8f5b33b4becab4ddde873b19185919`. The prior set records `coverage_complete: false` (its two omissions), so `lineage()` set `census_scope` to `page`: batch 1 censused the whole page. Changed context ranges: lines 92–204, 300–349 and 631–641. It carried 117 claims and re-verified 88: 61 affected, 17 source_changed, 8 touched and 2 prior_disputed. GDD8-007 and GDD8-186 are source_changed because the Module 7 and Module 9 page blobs changed on `main`; the titles they cite did not. The 8 reduced batch packets sat in one unpublished commit, `0d91a68bc2bd454c073ff591e15a7b5d2c0dfc37`, and `batch` reported no coverage gap. The page bytes did not change after the repair, so the fix-2 guidance editorial record and its approval of all 16 guidance claims carry unchanged (page SHA-256 equal). [Guidance editorial](2026-12-09-git-deep-dive-module-8-fix2-guidance-editorial.json)

## Validated batches

All accepted replies came from GPT-6.2 Sol (OpenAI) on Codex at high effort, read-only, pinned to the unpublished packet commit; the dispatch records name the model and Codex records no resolved model. At most two batches ran at once, and no launch started at a 1-minute load of 16 or more. One attempt on the new pin produced no accepted reply and was rerun as a new attempt: `b05b` (run nonce `4e002675462f498482331528d469d57a`) rewrote the text of GDD8-G11 premise P1, which the builder refuses as `guidance_premise_mismatch`; its claim verdicts equal those of the accepted rerun `b05c`.

| Batch | Task | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-38-gdd8fix2-b01b` | `80ce06972a76415c93288e6e3cf08133` | 12 | 0 | 0 | 0 |
| 2 | `turn-kd-38-gdd8fix2-b02b` | `7a25d9c896f24407915815c9035d52bc` | 11 | 1 | 0 | 0 |
| 3 | `turn-kd-38-gdd8fix2-b03b` | `aef83d85008d43b1a76ce4ce74dbd52e` | 12 | 0 | 0 | 0 |
| 4 | `turn-kd-38-gdd8fix2-b04b` | `dedcc649bfe547a78856a4ac71e42639` | 12 | 0 | 0 | 0 |
| 5 | `turn-kd-38-gdd8fix2-b05c` | `fc90b6a877d34dc5aeac650f7f537442` | 12 | 0 | 0 | 0 |
| 6 | `turn-kd-38-gdd8fix2-b06b` | `5885579652a44ff091be4cd82d831db7` | 12 | 0 | 0 | 0 |
| 7 | `turn-kd-38-gdd8fix2-b07b` | `5a6754802cf34d4880e810f80a731ba7` | 10 | 2 | 0 | 0 |
| 8 | `turn-kd-38-gdd8fix2-b08b` | `4fca5cf180fe48e6a0c287d13ad4a179` | 3 | 1 | 0 | 0 |

The combined verdicts have SHA-256 `d083288dad906a5aef4da34f1479231d07985c3d6c412f14d541c808ca313e82`. Each accepted reply passed the packet binding, coverage, model and literal quotation checks, including the citations on negative judgments and the lab-record locators. `merge-batches` accepted the OpenAI verifier as independent of the Anthropic author. The builder's parent-set flip guard reports no open flip: each of the 63 re-verified claims with unchanged text and sources (`affected` or `prior_disputed`, the only ones that carry a prior verdict in the lineage) kept its fix-round-1 polarity. The receipt refusal comes before the capture replay, so a separate run of the builder's `verify_retained` replayed the retained captures: it rebuilt all 69 external sources without error.

## Finding classes

| Class | Meaning | Claims and premises |
| --- | --- | --- |
| Network condition with local transport | The answer says a job without network access would fail when the blob is missing, but the prompt names no transport and the lesson's own clones use local `file://` URLs, so the network condition is not established. | `GDD8-055` |
| Empty lab output has no citable quote | A `lab_run` stdout claim needs a quote from the recorded output, and the step it relies on printed nothing: `git gc --quiet` in Task 6 and the pre-update `ls -A` in Task 4. The other steps of both claims are supported by their records. | `GDD8-169`, `GDD8-181` |
| Advice premise stated as a universal | The reseed's premise P4 says `git rev-list` prints the trees and blobs of the listed commits only with `--objects`, but the manual's `--objects-edge` prints them too. The verifier supported the advice itself and its own implied premise that listing the release commits and tag needs no old file contents. | `GDD8-G15`, `GDD8-G15.P4` |

## Verifier findings

Each rationale below is the verifier's text, copied verbatim.

### GDD8-055, UNSUPPORTED

Network condition with local transport. Page line 127.

> The sources support retaining the commit and tree, fetching checkout blobs, and requiring an available promisor remote for a missing historical blob. The prompt leaves the transport unspecified and the lesson also uses local file URLs, so loss of network access alone does not establish that the diff would fail.

### GDD8-G15, UNSUPPORTED

Advice premise stated as a universal. Page line 340.

> The manuals support the advice for main's history. P4 blocks acceptance because the manual documents another option that also prints referenced trees and blobs.

### GDD8-G15.P4, CONTRADICTED

Advice premise stated as a universal. Page line 340. Premise: A commit object records its parents, author, committer, date and top-level tree; git rev-list lists commit objects and prints the trees and blobs the listed commits reference only with --objects.

> The rev-list manual describes --objects-edge as including the --objects output plus excluded commits.

### GDD8-169, UNSUPPORTED

Empty lab output has no citable quote. Page line 594.

> The before and after counts and file-check message appear in stdout. The quiet gc statement's stdout is empty, leaving no admissible stdout quote for that required step.

### GDD8-181, UNSUPPORTED

Empty lab output has no citable quote. Page line 647.

> The update reported a checkout and the next listing printed policy.yaml. The successful pre-update ls -A in block 7 statement 2 captured zero stdout bytes, so the empty-directory observation has no citable excerpt.

## Deployed smoke

The active Pages deployment at `1e0f361410764581968ba6c56a3d23c0637e87ec`, which contains the repair merge, served the repaired lesson with HTTP 200. All 5 expected strings were present, including the narrowed line 127 answer, the local-ref migration advice and the quiz 2 `git submodule status` check. The smoke record SHA-256 is `ce7a5dbbb484ed5aef564599e3b4c188b77795515a216fcdb283070a80e2b338`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48207558708) · [Deployed smoke](2026-12-09-git-deep-dive-module-8-fix-round-2-deployed-smoke.json)

The Prerequisites lead owns the next source repair and any later ledger adoption.
