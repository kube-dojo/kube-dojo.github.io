# Git Deep Dive 9 source fix round 1

After 6 Gemini 4 Neon High adjudications, the 225 final claim verdicts are 215 supported, 9 unsupported, 1 contradicted. Premise judgments were 59 supported, 0 unsupported, 1 contradicted. The whole-page census found 0 material omissions. The receipt builder refused with `claim_verdict`. The first refused item is GDD9-004. [Combined verdicts](2026-12-09-git-deep-dive-module-9-fix-round-1-source-verdicts.json)

## Frozen inputs

The repair landed in [PR #4555](https://github.com/kube-dojo/kube-dojo.github.io/pull/4555) at `b778bb04aeae847de49b4609d47e904d929bcd2d`. Grok 4.7 (xAI) authored the lesson and its seed and made the repair. The English lesson has Git blob `5888a461167f369be0a77fb8a1c88c5a6c139b3d` and SHA-256 `ce3ba35cac33735a2ed5c00e7b9716981faab911eaf45a348097f52204861bd3`. The canonical seed SHA-256 is `9406490c3e0c5175666a0bab9029f6362b8c8b9af14b703cf69891d2d2d7410e`. [Repair record](2026-12-09-git-deep-dive-module-9-fix-1-repair.md) · [Canonical seed](../../citation-seeds/prerequisites-git-deep-dive-module-9-hooks-rerere.json)

Main's builder reproduced packet SHA-256 `0d7eb3e767acf6cbc4e486c2ad9d65bf8eaadfe4c45026ed81a1dfff89b2a719` byte for byte from the repaired seed, parent seed `0971c0ce57de008622ef638b9a8b058a6f4d483b2dd4adef5d9363d747bd737b`, and prior verdicts `34c1c4f06fa454af31b36722e402eb3aebf19097d61429e31025ed06ab9a500a`. It carried 53 judgments, reopened 172 claims and removed 15 prior IDs. Reopened claims by reason: 2 `added`, 73 `affected`, 17 `guidance_label_changed`, 74 `source_changed`, 6 `touched`. The prior omissions required a whole-page census in batch 1. The 15 reduced packets match the repair batch plan. The single unpublished packet commit is `8b70288a431421ed2e19aa4c1b2abe01be049549`. [Round 1 verdicts](2026-12-08-git-deep-dive-module-9-round1-source-verdicts.json)

The existing builder replayed all 22 retained external captures. The seed includes five Git sources and zero hosted lab candidates. The module verifier passed its command-output arithmetic check.

## Editorial, lab, and deployment

Gemini 4 Neon High approved the repaired bytes with scores of 36/40 for the lesson and 22/25 for practice. Every dimension met its floor and the guidance record approved all 26 advice claims. [Final editorial](2026-12-09-git-deep-dive-module-9-fix-1-final-editorial.md) · [Guidance editorial](2026-12-09-git-deep-dive-module-9-fix-1-guidance-editorial.json)

The main-push lab job concluded `success` at `b778bb04aeae847de49b4609d47e904d929bcd2d`. Artifact `16241480121` binds the page digest above and proof SHA-256 `b22d1fae545e27dd61b9e68d89d8defe3d1bf39d5a58ef86f53ea1b8407437cb`. All 9 blocks passed, including 130 lab statements and 31 verification statements. The job summary counts the lab statements. The observation artifact's index counts both. [Lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48208665987/job/147978972622) · [Lab observation artifact](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48208665987/artifacts/16241480121)

The live page returned HTTP 200 at `2026-12-09T03:23:03.074088+00:00` with all 5 exact HTML checks passing. The deployment at `ce7b9d19cadc82883c20ad808d1afbe65c73dd24` contains the repaired page digest. HTML SHA-256 `b28368a56869bc4e73cbdf62b0237f91cf420f20c30f9f181816683807257e60`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48218281581) · [Deployed smoke](2026-12-09-git-deep-dive-module-9-fix-round-1-deployed-smoke.json)

## Validated batches before adjudication

All accepted batches ran read-only on Claude Code at high effort. The dispatcher attested Claude Opus 5.5 (Anthropic), the round 1 verifier. Each accepted reply passed the packet binding, assigned claim IDs, candidate digests and literal single-line quotations, including citations on negative judgments.

| Batch | Task | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-38-gdd9f1round-b01a` | `40e69dfb4e5340d0823e673ccf2b124a` | 10 | 2 | 0 | 0 |
| 2 | `turn-kd-38-gdd9f1round-b02a` | `0238cf278c3e41c0bcbf9a5f7e563a61` | 12 | 0 | 0 | 0 |
| 3 | `turn-kd-38-gdd9f1round-b03a` | `7ebbf126b3a94fd492a059be83428102` | 12 | 0 | 0 | 0 |
| 4 | `turn-kd-38-gdd9f1round-b04a` | `fb8f0adbff3b4cb3b63ed43bc496228f` | 12 | 0 | 0 | 0 |
| 5 | `turn-kd-38-gdd9f1round-b05a` | `c80dc09996f04b159cad1f8a9d915f00` | 12 | 0 | 0 | 0 |
| 6 | `turn-kd-38-gdd9f1round-b06a` | `d3eb013a9d8048c68955d59a42b68c89` | 11 | 0 | 1 | 0 |
| 7 | `turn-kd-38-gdd9f1round-b07a` | `5f2b5c2411dd4587a4c44874bf50d681` | 11 | 1 | 0 | 0 |
| 8 | `turn-kd-38-gdd9f1round-b08a` | `69a0914c7eac491687c1012e1cb5b4ee` | 11 | 1 | 0 | 0 |
| 9 | `turn-kd-38-gdd9f1round-b09a` | `c9afca98c9304df8a6d5b775e6f034f7` | 10 | 2 | 0 | 0 |
| 10 | `turn-kd-38-gdd9f1round-b10a` | `f22eb8ec5f764723be35713e1a2f4a57` | 10 | 2 | 0 | 0 |
| 11 | `turn-kd-38-gdd9f1round-b11a` | `34836601610f4949bbe2cce4ce51c585` | 11 | 1 | 0 | 0 |
| 12 | `turn-kd-38-gdd9f1round-b12a` | `58290abca61b4e29aced525955b970c9` | 12 | 0 | 0 | 0 |
| 13 | `turn-kd-38-gdd9f1round-b13a` | `93bd257a835f454490dbee87b5b51e8a` | 12 | 0 | 0 | 0 |
| 14 | `turn-kd-38-gdd9f1round-b14a` | `195747c0fd9148a7b33b16b85d9b654c` | 10 | 2 | 0 | 0 |
| 15 | `turn-kd-38-gdd9f1round-b15a` | `7aea16a22fc9420c8b32020a4233d186` | 4 | 0 | 0 | 0 |

## Rejected attempts

None.

## Verdict flips

Each row covers one unchanged claim digest. The Neon adjudication determines the final verdict.

| Claim | Prior verdict | Opus batch verdict | Neon adjudication | Neon task and run nonce |
| --- | --- | --- | --- | --- |
| `GDD9-004` | SUPPORTED | UNSUPPORTED | UNSUPPORTED | `turn-kd-38-gdd9f1round-f004a`, `2f4bb08769084045bb08088e9c92a104` |
| `GDD9-009` | SUPPORTED | UNSUPPORTED | UNSUPPORTED | `turn-kd-38-gdd9f1round-f009a`, `a96dcda6b2a04f4498f7a6007bde65aa` |
| `GDD9-131` | SUPPORTED | UNSUPPORTED | SUPPORTED | `turn-kd-38-gdd9f1round-f131a`, `9236f4b12a764e0cbd79270fca2c5ec5` |
| `GDD9-132` | SUPPORTED | UNSUPPORTED | SUPPORTED | `turn-kd-38-gdd9f1round-f132a`, `a2ac8ce8c20d4999bc8040a73171b38c` |
| `GDD9-142` | SUPPORTED | UNSUPPORTED | UNSUPPORTED | `turn-kd-38-gdd9f1round-f142a`, `3a67bbbfc62f46bca561c8c73a07c979` |
| `GDD9-G09` | SUPPORTED | CONTRADICTED | CONTRADICTED | `turn-kd-38-gdd9f1round-fg09a`, `2d3f38230a0a4c17849f0fac8a31afa1` |

### Opus batch rationales before adjudication

**GDD9-004, UNSUPPORTED.**

> The claim promises what the learner will be able to do. Its only candidate, the githooks manual, describes what hooks are and never addresses learner outcomes, so it cannot support this pedagogical promise.

**GDD9-009, UNSUPPORTED.**

> githooks covers hook names, the executable bit, per-hook exit status and the repository/working directory, but says nothing about staged or index content. That dimension, and why it would explain a non-running hook, lacks support among this claim's candidates.

**GDD9-131, UNSUPPORTED.**

> The executable-bit half is supported, but the sole candidate never states that Git selects a hook by its file name, so the claim that a wrongly named file lets the token commit is unsupported here. The naming rule appears only in git-hook.adoc, not a candidate for this claim.

**GDD9-132, UNSUPPORTED.**

> The title asserts Git looks up a hook by name. githooks gives only the hooks directory glob and per-hook sections; it never states that the file name selects the hook. That rule is in git-hook.adoc, which is not a candidate here.

**GDD9-142, UNSUPPORTED.**

> githooks supports reading the message file and abort on non-zero status, and git-commit that --no-verify bypasses commit-msg. Neither candidate says this hook keeps only the first line; that is the exercise script's behaviour, and no page candidate was supplied for this claim.

**GDD9-G09, CONTRADICTED.**

> Label at line 263. The advice is sound, but declared premise P1 says every hook is tied to one point in a command; reference-transaction contradicts that. P1 blocks acceptance until reworded.

### Neon rationales for the claims restored to supported

**GDD9-131, SUPPORTED.**

> In page context, githooks establishes that git commit invokes the named pre-commit hook (aborting on non-zero exit) and ignores hooks lacking the executable bit, letting the staged token commit; restoring is an exercise instruction.

**GDD9-132, SUPPORTED.**

> In Task 4 context, the hint title refers to Git looking up hooks by name in the hooks directory. githooks(5) specifies $GIT_DIR/hooks/* and lists each invoked hook name, including pre-commit.


## Receipt check

The combined verdicts SHA-256 is `d870ef7f57d1fdc751525186d8fbcf1fccda33a7be017d3d23cb5f4e9f2c0506`.

`receipt` exited 1 with `claim_verdict` and `retryable: false`. The exact refusal was `claim GDD9-004 is not SUPPORTED (UNSUPPORTED)`.

## Finding classes

| Class | Members | Smallest fix |
| --- | --- | --- |
| Learning-outcome introduction | `GDD9-004` | Keep the learning-outcome lead-in on the page and remove its standalone source claim. Retain the individual outcomes and their supporting lesson evidence. |
| Hook diagnosis conflates dispatch and input | `GDD9-009` | Separate hook lookup and eligibility from the exit status and staged input of a hook that runs. Cite the dispatch and index evidence for the corresponding clauses. |
| Advice premise overstates event frequency | `GDD9-G09`, `GDD9-G09.P1` | Scope the premise to the documented hooks this decision framework compares. Account for repeated invocation and name the hooks each bypass option skips. |
| Required Git manual is missing from the claim | `GDD9-093`, `GDD9-103` | Attach the core.hooksPath /dev/null passage to GDD9-093 and the --show-toplevel option definition to GDD9-103. |
| Exercise-specific first-line check lacks code evidence | `GDD9-142` | Attach the committed hook's first-line read and the task text establishing its focus. Keep the Git manual for the hook interface and bypass behavior. |
| Wide-file result is an exercise expectation | `GDD9-113`, `GDD9-119` | Separate the small-token expectation from the under-cap wide-file observation. Qualify the wide-file result or bind the matching hosted lab observation, and cite shell and grep semantics for any general claim about the pipeline. |
| Cleanup ordering | `GDD9-181` | Describe removal followed by the final cleanup assertion, with the exact exercise block as the candidate. |
| Shared hooks path overstates file dispatch | `GDD9-184` | Specify that Git recognizes hook filenames associated with specific events. Attach the manual's lookup rule to the trust example. |

## Verbatim verifier findings

### GDD9-004, UNSUPPORTED

Page line 20.

> Line 20 is an unlabelled internal lead-in to this module's learning outcomes, not an external Git claim. The sole candidate only documents Git hooks and says nothing about this module's outcomes.

### GDD9-009, UNSUPPORTED

Page line 26.

> githooks.adoc documents hook names, executable bit, hook directories/repository environment variables, and per-hook exit status, but never mentions staged content or this five-factor diagnostic for a hook that did not run; exit status applies only when a hook runs.

### GDD9-G09, CONTRADICTED

Page line 263.

> Line 263 carries the Lesson advice label, but declared premise P1 is contradicted by githooks and git-push on both hook invocation multiplicity and --no-verify bypass coverage.

### GDD9-G09.P1, CONTRADICTED

Page line 263.

> githooks lists hooks invoked by multiple commands or multiple times (commit-msg, reference-transaction), and git-push documents --no-verify bypassing pre-push although githooks omits --no-verify under pre-push.

### GDD9-093, UNSUPPORTED

Page line 328.

> Template copying (githooks) and hookdir-last ordering (git-hook) are supported, but no candidate says one command can skip every hook: githooks only says core.hooksPath relocates the hooks directory and git -c sets per-command config. The /dev/null statement in core.adoc is not a candidate for this claim.

### GDD9-103, UNSUPPORTED

Page line 441.

> Config origin, template copying and the executable bit are supported. But the work-tree-root check compares pwd -P with git rev-parse --show-toplevel, and no candidate for this claim defines --show-toplevel; githooks only names the hook directory, leaving that link unevidenced.

### GDD9-113, UNSUPPORTED

Page line 486.

> Aborts for the small token and for the 2 MiB blob follow from the hook code and githooks. No candidate shows that the hook's `git show | grep -F >/dev/null` check, under `set -o pipefail`, reports the token in the 204820-byte NUL-padded file. grep's early exit may make `git show` fail. Hint 3 already expects that the file may be accepted.

### GDD9-119, UNSUPPORTED

Page line 505.

> The small-token abort and the closing conditional follow from the hook code. 'Do the same' tells the learner to expect an abort for the 204820-byte token file, but no candidate shows that the piped `grep -F ... >/dev/null` check reports that token under `set -o pipefail`. An exercise expectation is not an observed result.

### GDD9-142, UNSUPPORTED

Page line 645.

> githooks.adoc confirms commit-msg receives the message file and aborts on non-zero status, and git-commit.adoc confirms --no-verify bypasses it. Neither external candidate states that the hook keeps only the first line (exercise script behavior, not a candidate) or that --no-verify is not the task's point.

### GDD9-181, UNSUPPORTED

Page line 879.

> Line 866 calls the block the check for this goal, and inside it rm -rf runs before the test that prints the final check. Removal therefore precedes the last check rather than following it; the ordering stated is not what the page's own block does.

### GDD9-184, UNSUPPORTED

Page lines 884–886.

> hooksPath, template copying and rerun-safety are supported, and the lab never runs git hook. But Git looks up hooks by name (e.g. pre-receive) at their events; sources do not support that it runs any executable file found in the directory, so the final sentence overgeneralizes.


## Remaining work

The stream lead owns routing the source findings for the next scoped repair. The lesson's acceptance is pending.
