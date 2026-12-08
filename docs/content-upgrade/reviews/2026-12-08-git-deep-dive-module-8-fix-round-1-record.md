# Git Deep Dive 8 source fix round 1

GPT-6.2 Sol (OpenAI, Codex) re-verified 155 of 205 claims after the fix-1 repair; 50 carried from round 1. The combined set has 196 supported, 8 unsupported and 1 contradicted claims, and 76 of 77 premise judgments supported (1 contradicted). Three claims flipped against their round-1 verdicts; Gemini 4 Neon High (Google) adjudicated GDD8-002 and GDD8-082 as supported and GDD8-130 as unsupported. The changed-line census reported 2 material omissions, so the source receipt builder exited 1 with `material_omissions` (`retryable: false`). The round produced no receipt for the ledger check. Round 1 had 42 negatives; this round has 9 claim negatives, 1 premise negative and 2 omissions. [Combined verdicts](2026-12-08-git-deep-dive-module-8-fix-round-1-source-verdicts.json)

## Frozen inputs

Repair PR #4535 landed the page at `959e979a93b39749ebe2d3aecdf064af50353d34`: blob `64deb4e0cf2eacbd984d8ac271524af9d47d775e`, SHA-256 `56cb43f79532a84636638543940710765bf9f242843b7305731e700b21f3056a`, 669 lines. Claude Opus 5.5 (Anthropic) authored the repair and both seeds. [Repair record](2026-12-08-git-deep-dive-module-8-fix1-repair.md) · [Repair PR](https://github.com/kube-dojo/kube-dojo.github.io/pull/4535)

This round's seed (SHA-256 `2c12864926e6880133371bc0bd71775b0bd76a24d6f213849dc6ff3c6b5d19e2`, 205 claims, 16 guidance) differs from the repair PR's seed in its lab evidence: after the merge, the main-push lab run [48169708977](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48169708977/job/147844051868) (job 147844051868, checkout `959e979a`, conclusion success, 10 of 10 blocks) tested the landed page and proof bytes (proof SHA-256 `ba56347b9664d76dae4196d28f49b342ce2b8fec15456ea2c4f01ca0a4ae3089`). Its artifact 16222712911 (digest `sha256:612e4bd5288930330c7a45d3bcbd5c0a795d6d8109cc04e670da38a8e785b147`) is bound as `lab_run` stdout evidence for GDD8-172 (statements b9s1, b9s3 and b9s4) and for the Task 5 commit count GDD8-191 (b8s9), which the reseed split from its explanation GDD8-193. The parent seed is round 1's (SHA-256 `4720c0e8a0d3e3668ef5a58e51ad9a84144ca5a32520434b4e611e9ce62c5111`) and the prior set is round 1's verdicts (SHA-256 `854f2fac4e33fc9c2f4babfab49578dd54d4fd2933044523ca9329c33ad3fec8`).

Main's packet builder produced packet SHA-256 `1f8f8db6eadc39f6f022a7599669370da7224dccfda1a4514f4d4933dc9ab6bc` with a `changed` census scope over lines 26–293, 300–349, 557–621 and 631–651. It carried 50 claims and re-verified 155: 7 added, 48 touched, 86 affected, 13 source_changed and 1 prior_disputed; GDD8-018, 104, 175 and 177 left with their text. The 13 reduced batch packets sat in one unpublished commit, `aea7444784b43e39ed7015af692d63449bfeff5e`, and `batch` reported no coverage gap. The page bytes did not change after the repair, so the guidance editorial record and its approval of all 16 guidance claims carry unchanged (page SHA-256 equal). [Guidance editorial](2026-12-08-git-deep-dive-module-8-fix1-guidance-editorial.json)

## Validated batches

All accepted replies came from GPT-6.2 Sol (OpenAI) on Codex at high effort, read-only, pinned to the unpublished packet commit; the dispatch records name the model and Codex records no resolved model. At most two batches ran at once, and no launch started above a 1-minute load of 16. Five attempts produced no accepted reply and were rerun as new attempts: `b07a` and `b07b` copied the `gitmodules.adoc` digest with altered characters (the third prompt named its repeated segment); `b12a` exceeded the 24 KiB reply limit (`reply_too_long`); `b12b` was cancelled 12 seconds after launch because its prompt lacked the lab-claim instruction; and `b13a` omitted the `lab_observation` field on the `lab_run` claim (`lab_run_scope_mismatch`). Every rejected attempt that returned judgments gave the same claim verdicts as its accepted rerun.

| Batch | Task | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-38-gdd8fix1-b01a` | `6ad9e32d0f4b4c41858698023eaf2186` | 12 | 0 | 0 | 2 |
| 2 | `turn-kd-38-gdd8fix1-b02a` | `9a0bc2ec3cd54b3aa6de66ca359445d4` | 12 | 0 | 0 | 0 |
| 3 | `turn-kd-38-gdd8fix1-b03a` | `5e6f239696ec4013b623de6e897a4995` | 12 | 0 | 0 | 0 |
| 4 | `turn-kd-38-gdd8fix1-b04a` | `103069609e9e42fd81af438883fd7adf` | 11 | 1 | 0 | 0 |
| 5 | `turn-kd-38-gdd8fix1-b05a` | `6334de3aadd749d6984ee942518ebbae` | 12 | 0 | 0 | 0 |
| 6 | `turn-kd-38-gdd8fix1-b06a` | `4c1e251177f840079aed076cd819e692` | 10 | 2 | 0 | 0 |
| 7 | `turn-kd-38-gdd8fix1-b07c` | `246652f332494e0287c0fdc3025ba3aa` | 12 | 0 | 0 | 0 |
| 8 | `turn-kd-38-gdd8fix1-b08a` | `c0c32684661a4940a2f8eef395bf1c66` | 11 | 1 | 0 | 0 |
| 9 | `turn-kd-38-gdd8fix1-b09a` | `ebadfc4c0b314fbba305a8c39583d465` | 12 | 0 | 0 | 0 |
| 10 | `turn-kd-38-gdd8fix1-b10a` | `927821bfc0ed439eb8687c3c3947370d` | 11 | 0 | 1 | 0 |
| 11 | `turn-kd-38-gdd8fix1-b11a` | `d602568bb5d54949b00cda3822838e77` | 11 | 1 | 0 | 0 |
| 12 | `turn-kd-38-gdd8fix1-b12c` | `f7398e5762eb444abc33aaa2f7fc9b85` | 10 | 2 | 0 | 0 |
| 13 | `turn-kd-38-gdd8fix1-b13b` | `390d20abae094ed9a58d6ddc2765cb43` | 9 | 2 | 0 | 0 |

The combined verdicts have SHA-256 `46adcdea80d2a5de32fc34585cf840744dfe401d05c7c849f5c00875a2c92083`. Each accepted reply passed the packet binding, coverage, model and literal quotation checks, including the citations on negative judgments and the lab-record locators. `merge-batches` accepted the OpenAI verifier as independent of the Anthropic author. The receipt refusal comes before the capture replay, so a separate run of the builder's `verify_retained` replayed the retained captures: it rebuilt all 68 external sources without error.

## Adjudications

Three re-verified claims kept their claim digest and changed verdict. Each went to a blind adjudication on Gemini 4 Neon High (Google, native AGY, high effort, read-only, same pin), outside the Anthropic author's and the OpenAI verifier's families. The receipt builder refuses `material_omissions` before it checks flips, so the first record head listed only GDD8-082 and GDD8-130; the review of record found that GDD8-002, whose frozen first-block text kept its digest, also changed from its round-1 UNSUPPORTED, and it was adjudicated before this record was finalized. The builder's parent-set guard reports no open flip in the combined verdicts.

| Claim | Round 1 | This round | Adjudication task | Run nonce | Decision |
| --- | --- | --- | --- | --- | --- |
| GDD8-002 | UNSUPPORTED | SUPPORTED | `turn-kd-38-gdd8fix1-adj002a` | `e567f13b15f540c0b8c325ab91b4843c` | SUPPORTED |
| GDD8-082 | SUPPORTED | UNSUPPORTED | `turn-kd-38-gdd8fix1-adj082a` | `4d65c5b44f624e5c9b8b3fae9ed9b3cf` | SUPPORTED |
| GDD8-130 | SUPPORTED | UNSUPPORTED | `turn-kd-38-gdd8fix1-adj130a` | `d20519502dbe4c73a3c6e52af7cd8a5a` | UNSUPPORTED |

## Finding classes

| Class | Meaning | Claims, premises and omissions |
| --- | --- | --- |
| Unseeded learner prompts reported as omissions | The repair reworded two learner prompts and left them out of the inventory, as Git Deep Dive 4 and 6 do with their prompts. The changed-line census reported both as material omissions: the pause-and-predict question about a weekly policy bundle and a quarterly vendor repository, and the transfer challenge built on the Decision Framework. | `omission line 231`, `omission line 633` |
| Fetch condition not established | The answer infers that the older blob is missing because it is not one of the checked-out blobs, but the partial clone design notes allow a server to send more objects than requested, so absence is not established. | `GDD8-055` |
| Git LFS client requirement | Without an LFS client the pointer text passes through only when no required LFS filter is configured; a configured required filter can make the checkout fail instead. | `GDD8-077` |
| Command location evidence | The Git command list supports the absence of `git subtree` from the main manual's lists, but the captures place only the subtree manual under `contrib/subtree`, not the command's implementation. | `GDD8-094` |
| Migration scope for remote-only branches | `--everything` rewrites local refs only, so the advice to migrate and force-push every rewritten branch misses branches that exist only on a remote. | `GDD8-G08`, `GDD8-G08.I3` |
| Empty submodule directory and clone outputs | The captures establish that an ordinary clone does not populate a submodule, but not that it leaves an empty directory at the submodule path, that `git status` then reports nothing to commit, or that the update must run from the top level; and an empty directory with a clean status does not by itself show that the path is a registered submodule. | `GDD8-130`, `GDD8-181` |
| Lab results in `seed` without a lab record | Statements about the `seed` repository after `git gc` that cite manuals but no lab record. GDD8-169: the gc manual describes the commit-graph update as conditional, and the captured configuration leaves its default unresolved for `seed`. GDD8-182: no candidate establishes that `seed` reaches exactly zero loose objects. | `GDD8-169`, `GDD8-182` |
| Command option evidence missing | The Task 5 solution runs every command with `git -C`, and no candidate documents that option. | `GDD8-189` |

## Verifier findings

Each rationale and omission below is the verifier's text, copied verbatim; for GDD8-130 the adjudicator's decision follows the batch verifier's rationale.

### Omissions (batch 1)

> Line 231: The prediction exercise asks learners to choose an inclusion mechanism and give clone instructions for a small policy bundle updated weekly and a large vendor repository updated quarterly.

> Line 633: The transfer challenge asks learners to use a repository they work in and choose a first test from the Decision Framework based on the slowest Git command they run there.

### GDD8-055, UNSUPPORTED

Fetch condition not established. Page line 127.

> The captures support fetching a missing blob, but a server can send extra objects, so the checked-out files alone cannot establish that the older blob is absent. If the patch needs a missing blob, it requires a reachable promisor remote.

### GDD8-077, UNSUPPORTED

Git LFS client requirement. Page line 190.

> The specification supports using an LFS client to retrieve the content. The pointer passes through in a plain Git checkout without a configured LFS filter, but a configured required filter can fail if the client is missing.

### GDD8-094, UNSUPPORTED

Command location evidence. Page line 217.

> The capture places the command’s manual under `contrib/subtree`, and the command inventory supports its omission from the main manual’s generated lists. Where the command implementation is maintained remains unverified.

### GDD8-G08, CONTRADICTED

Migration scope for remote-only branches. Page line 304.

> The steps cover rewritten local branches. They miss affected remote-only branches because --everything updates only local refs.

### GDD8-G08.I3, CONTRADICTED

Migration scope for remote-only branches. Page line 304. Premise: The stated steps also replace archive history on affected remote-only branches.

> Only local refs move, leaving no rewritten branch to push.

### GDD8-130, UNSUPPORTED

Empty submodule directory and clone outputs. Page line 322.

Batch verifier (`turn-kd-38-gdd8fix1-b11a`):

> The commands populate a registered submodule, and the lesson demonstrates one at this path. An empty directory and clean status leave this particular clone's submodule registration unverified.

Adjudicator (`turn-kd-38-gdd8fix1-adj130a`):

> Both captured docs support that `--recurse-submodules` initializes and clones submodules equivalently to `git submodule update --init --recursive`, implying an ordinary clone does not populate them. However, in Question 2's context, neither source states that an ordinary clone leaves an empty directory at the submodule path, that `git status` reports nothing to commit for uninitialized submodules, or that `git submodule update --init --recursive` should be run from the parent's top level.

### GDD8-189, UNSUPPORTED

Command option evidence missing. Page lines 572–580.

> The manuals support the subtree command and other steps. They omit the top-level git -C behavior that makes the configuration, commit, import and count commands target app-subtree from the lab root.

### GDD8-169, UNSUPPORTED

Lab results in `seed` without a lab record. Page line 594.

> The manuals document the counts and file location. The gc manual describes the commit-graph update as conditional, and the captured configuration section leaves the write default unresolved for seed.

### GDD8-181, UNSUPPORTED

Empty submodule directory and clone outputs. Page line 647.

> The manuals explain why the plain clone leaves the submodule unpopulated and how the update checks out the recorded commit with policy.yaml. The candidates do not establish that the plain clone creates the empty vendor/shared directory checked by ls -A.

### GDD8-182, UNSUPPORTED

Lab results in `seed` without a lab record. Page line 649.

> The candidates document loose-object counts, repacking, and default commit-graph writing, but they do not establish that the lab's seed reaches exactly zero loose objects. This claim has no run capture among its own candidates.

## Deployed smoke

The active Pages deployment at `e2784241a3257b2d5d6315298dd1786b1338ee7d` served the repaired lesson with HTTP 200. All 5 expected strings were present, including the new Task 5 heading. The smoke record SHA-256 is `b9b2c3848df36f867894125ed2bb386d045469c35a93007a17d3e6f7b80ed1c1`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48182346183) · [Deployed smoke](2026-12-08-git-deep-dive-module-8-fix-round-1-deployed-smoke.json)

The Prerequisites lead owns the next source repair and any later ledger adoption.
