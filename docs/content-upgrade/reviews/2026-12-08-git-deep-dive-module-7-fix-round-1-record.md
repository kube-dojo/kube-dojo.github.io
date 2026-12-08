# Git Deep Dive 7 source fix round 1

GPT-6.2 Sol (OpenAI, Codex) re-verified 143 claims after the fix-1 repair, and 18 judgments carried from round 1. Of 161 claims, 144 are supported, 14 unsupported and 3 contradicted. The changed-context census found 0 omissions. Of the judged advice premises, 62 were supported, 4 unsupported and 2 contradicted. Nine claims flipped and were adjudicated. The source receipt builder refused the round with `claim_verdict`: first refusing `GDD7-G02` (`retryable: false`). No receipt was written. [Combined verdicts](2026-12-08-git-deep-dive-module-7-fix-round-1-source-verdicts.json)

## Frozen inputs

The repair landed in [PR #4528](https://github.com/kube-dojo/kube-dojo.github.io/pull/4528) at `ad55b21072c153020444cfc7be3bac52e3d6e35c`. The English lesson has SHA-256 `b08586cd00651cc00979c840e9617b8aa5dabec87655b260854cde8fd52d48d7` (702 lines) and its lab proof SHA-256 is `36fd58b3afc7b23fb0985598ed9ca4eb1e24aac3bb178fdd6fdcad89a0e13e7d`. Claude Opus 5.5 (Anthropic) prepared and repaired the page and wrote the seeds. [Repair record](2026-12-08-git-deep-dive-module-7-fix-1-repair.md)

The landed seed bound no `lab_run` evidence. After landing, the main-push lab job ([run 48161076874, job 147813844358](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48161076874/job/147813844358)) concluded `success` at `ad55b210`, with artifact `16220227010`. The fix-round seed, committed here at the canonical path, adds two `lab_run` stdout claims from that artifact: GDD7-145 (Task 2's two commits verified with `G`, block 5 statement 11) and GDD7-146 (Task 3's final log, block 7 statement 6). It splits GDD7-125 and GDD7-136 so their remaining text stays external, and adds GDD7-147 for the unsigned-commit explanation. Its SHA-256 is `a54cd88c7751ae2e209b68b7ef75ba82cc59ab048e8a6f54dc2c194a27d4a3ff`: 161 claims, 16 of them advice, 68 sources. [Canonical seed](../../citation-seeds/prerequisites-git-deep-dive-module-7-remotes-prs.json)

Main's `build_source_receipt packet` used the round-1 parent seed SHA-256 `931a26d453c00e973dea85266d2dcba9bb8ff47fdcb4ac224102e82ab064d82b` and the round-1 verdicts SHA-256 `5fe9760737c5fd1a12dd4690b005a87aa03704cc5ab4f5ab89c2c3de1a8c97a9`. The packet SHA-256 is `ba83d84836d2db192b34e0df283432017a5a2c4099bbfd82b94ffcb9a6c9466f`. It carries 18 judgments and re-verifies 143 claims: 65 `affected`, 37 `source_changed`, 34 `touched`, 4 `guidance_label_changed` and 3 `added`; GDD7-017 and GDD7-043 are removed with their text. Round 1 reported no omission, so the census scope is `changed`: lines 18 to 246 and 287 to 683. The builder's plan made 12 reduced packets (11 of 12 claims and one of 11) on unpublished Git pin `2e02b22e5e6697a3e0904cb3fc0a4d34dc7dc9d3`; batch 1 carried the census. [Round 1 record](2026-12-08-git-deep-dive-module-7-round1-round-record.md) · [Source receipt procedure](../source-receipt-procedure.md)

Gemini 4 Neon High's fifth editorial (task `turn-kd-37-gdd7fix1-ed5`) approved the page bytes with 36/40 for the lesson, 22/25 for the lab and 16 of 16 guidance claims. [Final editorial](2026-12-08-git-deep-dive-module-7-fix-1-final-editorial.md) · [Guidance editorial record](2026-12-08-git-deep-dive-module-7-fix-1-guidance-editorial.json)

The lesson returned HTTP 200 at `2026-12-08T22:05:07.869333+00:00` from the active successful Pages deployment at head `b38bf451a4ac9c65f4874aa78ae2dc7a44c24389`. All five smoke checks passed. The HTML SHA-256 is `7661faa8df0e6a607501aebfae518bfd29cf5a4aee2329eccbb5ec96e4accdfa`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48171184502) · [Deployed smoke](2026-12-08-git-deep-dive-module-7-fix-round-1-deployed-smoke.json)

## Validated batches

Every accepted reply came from `gpt-6.2-sol` (OpenAI) through Codex at high effort, read-only, pinned to the unpublished packet commit: the same verifier identity as round 1. At most two batches ran at once. The runner validated packet bindings, claim coverage, the attested model and every cited source before counting a reply: candidate URI, snapshot digest equal to the packet, literal quote and locator, for judgments and premises alike. Four attempts were not accepted: `b03a` and `b12b` each copied a `git-fetch.adoc` digest with dropped characters, `b12a` exceeded the 24 KiB reply limit, and `b12c` omitted the `lab_observation` confirmation that `merge-batches` requires for a `lab_run` judgment. Each was rerun as a new attempt, never repaired.

| Batch | Task | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-37-gdd7fix1-b01a` | `065e1d8cc5374539b03c539439de40c8` | 12 | 0 | 0 | 0 |
| 2 | `turn-kd-37-gdd7fix1-b02a` | `eb0ee683bf64498aa2a17548ccf8a612` | 11 | 1 | 0 | 0 |
| 3 | `turn-kd-37-gdd7fix1-b03b` | `2ef367174fcd45369f53319706e828d1` | 12 | 0 | 0 | 0 |
| 4 | `turn-kd-37-gdd7fix1-b04a` | `f864a12102a04f809af4291def024cc7` | 11 | 1 | 0 | 0 |
| 5 | `turn-kd-37-gdd7fix1-b05a` | `a9d6015b27b64884acaded859c06588f` | 10 | 1 | 1 | 0 |
| 6 | `turn-kd-37-gdd7fix1-b06a` | `cf77be54b87e4ce9992531b6612908f9` | 9 | 1 | 2 | 0 |
| 7 | `turn-kd-37-gdd7fix1-b07a` | `cb4df9f5287b494b805fb26e0a4d244c` | 11 | 1 | 0 | 0 |
| 8 | `turn-kd-37-gdd7fix1-b08a` | `26d619f9e91a483a9e49eedd84e3dba1` | 11 | 1 | 0 | 0 |
| 9 | `turn-kd-37-gdd7fix1-b09a` | `121410a1e3694f789484f86b90d23a1a` | 9 | 3 | 0 | 0 |
| 10 | `turn-kd-37-gdd7fix1-b10a` | `f443a73e57c74596a36fd87c6ea97b68` | 12 | 0 | 0 | 0 |
| 11 | `turn-kd-37-gdd7fix1-b11a` | `37da8a3b42cb4a9a90e49344ee8e7df2` | 5 | 7 | 0 | 0 |
| 12 | `turn-kd-37-gdd7fix1-b12d` | `6feb85d59d68436894957403a9e33b4c` | 9 | 2 | 0 | 0 |

## Adjudicated flips

Nine re-verified claims kept their claim digest but changed verdict from round 1, all from supported to unsupported. Each was adjudicated blind, one claim per packet, by Gemini 4 Neon High (Google) on AGY, outside the author's and the verifier's families; its verdict replaces the batch verdict.

| Claim | Task | Run nonce | Adjudicated verdict |
| --- | --- | --- | --- |
| `GDD7-025` | `turn-kd-37-gdd7fix1-adj-025a` | `b1df1313f9f0484988dc640c7b326e96` | SUPPORTED |
| `GDD7-089` | `turn-kd-37-gdd7fix1-adj-089a` | `c2aa532f73e9495b8892e3dde8ce545b` | UNSUPPORTED |
| `GDD7-105` | `turn-kd-37-gdd7fix1-adj-105a` | `101c72d608144033b084f1151d580368` | UNSUPPORTED |
| `GDD7-109` | `turn-kd-37-gdd7fix1-adj-109a` | `7302d71a5cfa47c49d6e4ca2a404b673` | UNSUPPORTED |
| `GDD7-111` | `turn-kd-37-gdd7fix1-adj-111a` | `2945ec6107084585a8b57ea75cc2cfbf` | UNSUPPORTED |
| `GDD7-129` | `turn-kd-37-gdd7fix1-adj-129a` | `001d89ea41ea41a7b34cef5f94051c3b` | SUPPORTED |
| `GDD7-133` | `turn-kd-37-gdd7fix1-adj-133a` | `16f26be1686a4237aaaca33a616aeee5` | SUPPORTED |
| `GDD7-134` | `turn-kd-37-gdd7fix1-adj-134a` | `9e596d8d64984db4b3c2e0ebbdabffa6` | UNSUPPORTED |
| `GDD7-137` | `turn-kd-37-gdd7fix1-adj-137a` | `249304e8535043efb3fc5e8a557b7e6a` | SUPPORTED |

## Receipt and ledger check

`merge-batches` wrote the combined verdicts with SHA-256 `00f3299f0fff1fd0dd4d3885f41d4b7720671616e80c0bde4096bc7053d37ca1` from the 12 accepted attempts and the nine adjudications. `receipt` with the retained captures and the guidance editorial record exited 1 with `claim_verdict` (first refusing `GDD7-G02` (`retryable: false`)), so no receipt exists and there is nothing for `check` to verify. The builder's `verify_retained` replayed the seed's external captures from the retained archive: ok, 62 external sources, none redacted. No ledger row is committed.

## Finding classes

| Class | Meaning | Claims and premises |
| --- | --- | --- |
| Narrowed outcome still incomplete | A statement narrowed in the repair still leaves out a case its candidates or Git's behaviour allow: the exit status after "Already up to date." is not stated in the candidates; an `ls-remote` pattern also matches a tag path, hooks or receive settings can refuse a retried lease, and an existence check can see a branch that reappeared after the fetch while the local tracking ref still holds the old value; a fast-forward-only merge also succeeds when the branch is already up to date; a bare `git range-diff` prints nothing without its ranges; and the decision diagram reaches the lease step without a saved tip and can use `origin/branch` without a fetch. | `GDD7-G02`, `GDD7-G02.I1`, `GDD7-G04`, `GDD7-G04.I1`, `GDD7-G04.I4`, `GDD7-G04.I5`, `GDD7-079`, `GDD7-082`, `GDD7-085` |
| Exercise step or result without a run record | The page states what a step does or what the learner sees in the exercise (the maintainer's push, the Task 1 log output and pre-fetch comparison, the Task 3 inspection and accepted retry, the Task 2 and Task 5 results, the success criteria). No candidate records the result in this exercise, and no `lab_run` observation is bound to these claims; some members also lack documentation for a command or behaviour the step relies on (the push, the freshness of a tracking ref, how a local revision such as `upstream/main` resolves, or a command option). | `GDD7-105`, `GDD7-111`, `GDD7-125`, `GDD7-134`, `GDD7-135`, `GDD7-136` |
| Lesson navigation statements | A hint says where the lesson already showed a step ("Section 2 shows", "Reuse the sync from Task 1"); the candidates document the commands but not what the lesson covers. | `GDD7-109`, `GDD7-131` |
| Option or revision syntax not defined in the candidates | The claim uses syntax whose definition is not in its candidates: the `-1` commit limit in `git log`, and `HEAD~1` as the first parent (the reset manual's example uses `HEAD^`). | `GDD7-G14`, `GDD7-G14.I1`, `GDD7-128` |
| Implied reader or review premise | The claim depends on a premise about what a reader can do or infer that the candidates do not state: that a reviewer can read completed commits one change at a time, and that `git status` can report up to date while the remote moved and `ls-remote` changes nothing locally. | `GDD7-G05`, `GDD7-G05.I2`, `GDD7-089` |

## Verifier findings

### GDD7-G02, UNSUPPORTED

Narrowed outcome still incomplete. Page line 173.

> The manual establishes the up-to-date message and early exit. The successful exit status remains unverified.

### GDD7-G02.I1, UNSUPPORTED

Narrowed outcome still incomplete. Page line 173.

> The candidate leaves the status of the early exit unstated.

### GDD7-G04, CONTRADICTED

Narrowed outcome still incomplete. Page line 214.

> Suffix matches can mask the branch's absence. Hooks or receive settings can still reject the push after a fresh lease.

### GDD7-G04.I1, CONTRADICTED

Narrowed outcome still incomplete. Page line 214.

> The suffix pattern also matches refs/tags/refs/heads/topic.

### GDD7-G04.I4, CONTRADICTED

Narrowed outcome still incomplete. Page line 214.

> Server hooks and receive.denyNonFastForwards can refuse an update independently.

### GDD7-G04.I5, UNSUPPORTED

Narrowed outcome still incomplete. Page line 214.

> The branch may reappear after fetch retained an older ref.

### GDD7-G05, UNSUPPORTED

Implied reader or review premise. Page line 229.

> Selective staging is documented. Reviewing completed commits lacks evidence.

### GDD7-G05.I2, UNSUPPORTED

Implied reader or review premise. Page line 229.

> The snapshot documents reviewing the index before committing.

### GDD7-079, UNSUPPORTED

Narrowed outcome still incomplete. Page lines 289–309.

> The fast-forward path can lead to the explicit-lease step through the rewrite decision without saving an expected tip. The path that skips fetch also gives no prerequisite that origin/branch exists locally before it is used for integration.

### GDD7-082, CONTRADICTED

Narrowed outcome still incomplete. Page line 315.

> A divergent main makes the command refuse. If main is ahead and upstream/main is already its ancestor, Git succeeds with “Already up to date.” The table's refusal claim also covers this case.

### GDD7-085, CONTRADICTED

Narrowed outcome still incomplete. Page line 318.

> With range operands, the command prints a comparison. The bare command in the table lacks every required range or revision form, so as written it does not print the stated comparison.

### GDD7-089, UNSUPPORTED

Implied reader or review premise. Page line 341.

> The question presupposes that git status can report a branch up to date with origin/main after a teammate pushed to origin, and that a command shows origin without changing anything locally. git-status.adoc mentions ahead/behind counts relative to an upstream branch but never states that upstream is a stale local record, that git status reports up to date, or why both messages can hold. git-ls-remote.adoc says it displays remote references but never explicitly states it changes nothing locally.

### GDD7-G14, UNSUPPORTED

Option or revision syntax not defined in the candidates. Page line 364.

> The candidates specify HEAD^ for the split and do not establish HEAD~1.

### GDD7-G14.I1, UNSUPPORTED

Option or revision syntax not defined in the candidates. Page line 364.

> The first-parent meaning of HEAD~1 is undocumented here.

### GDD7-105, UNSUPPORTED

Exercise step or result without a run record. Page line 425.

> Line 425 is an exercise setup and prediction prompt presupposing that after a push to upstream.git, only one of git rev-parse upstream/main and git ls-remote upstream refs/heads/main shows the new commit. While git-ls-remote.adoc shows git ls-remote queries a remote for refs and commit IDs, neither candidate covers git push, remote-tracking staleness, or local upstream/main resolution (git-rev-parse.adoc leaves revision rules in an unexpanded include::revisions.adoc[]).

### GDD7-109, UNSUPPORTED

Lesson navigation statements. Page line 448.

> Factual cross-reference claim (no lesson-advice label at line 448). Neither captured Git document establishes what Section 2 or Section 3 of this lesson shows, and the lesson page cannot serve as evidence for its own claims. Moreover, merge-options.adoc only defines `--ff-only` fast-forward-only merge behavior and never mentions syncing a fork. Although revisions.adoc defines two-dot ranges (`r1..r2`), the cited external candidates do not establish the full claim.

### GDD7-111, UNSUPPORTED

Exercise step or result without a run record. Page line 468.

> Captured sources establish two-dot ranges, fast-forward HEAD updates, and refs/heads/main pushes, but not the entire Task 1 result. No git-fetch source is captured to establish that `git fetch upstream` updates stale `upstream/main` to `docs: describe the settings`. Also, `git-log.adoc` leaves `include::pretty-formats.adoc[]` unexpanded and never documents `--oneline` or its commit-subject output, and `git-merge.adoc` leaves `include::merge-options.adoc[]` unexpanded for `--ff-only`.

### GDD7-125, UNSUPPORTED

Exercise step or result without a run record. Page line 578.

> The candidates explain the range and cherry-pick, but do not establish that the inspection listed the teammate's and pre-amend commits or that the fork accepted the retry.

### GDD7-128, UNSUPPORTED

Option or revision syntax not defined in the candidates. Page lines 596–603.

> The last log command uses -1. The candidates show two- and three-commit limits without defining the numeric option or the one-commit form.

### GDD7-131, UNSUPPORTED

Lesson navigation statements. Page line 621.

> The candidates support the quiet diff and remote deletion. They do not establish reuse of Task 1's sync, including its git merge --ff-only step.

### GDD7-134, UNSUPPORTED

Exercise step or result without a run record. Page line 656.

> git-ls-remote.adoc establishes that git ls-remote lists references and commit IDs from a remote repository, and git-rev-parse.adoc describes local repository rev-parse modes (leaving revisions.adoc unexpanded). Neither candidate source establishes that git rev-parse upstream/main reads a stale local remote-tracking ref that stays outdated until git fetch updates it, nor that both commands printed different commits before the fetch in Task 1.

### GDD7-135, UNSUPPORTED

Exercise step or result without a run record. Page line 657.

> The fast-forward definition does not establish that both pushes succeeded or identify the fork's before-and-after tips in Tasks 1 and 5.

### GDD7-136, UNSUPPORTED

Exercise step or result without a run record. Page line 658.

> The candidates document how to stage and commit and define the message format. They lack Task 2 evidence of the two commits, their file changes and their actual messages.

The Prerequisites lead owns the next source repair and any later ledger adoption.
