# Git Deep Dive 5 source verification round 1

Claude Opus 5.5 supported 89 of 99 claims and marked 10 unsupported. It found zero contradictions, unreadable judgments or material omissions. It supported 125 of 131 guidance premises and marked six unsupported. The source receipt builder exited 1 with `claim_verdict` and `retryable: false`, first refusing `GDD5-G14`. The round produced no receipt to pass to `check`. [Combined verdicts](2026-12-08-git-deep-dive-module-5-round1-source-verdicts.json)

## Frozen inputs

Preparation PR #4473 landed the 375-line English lesson at `99ecbe6d952fb16db465a9392c666979d77387ef`. Its Git blob is `214d74a14a037512550f41e553d5aeb87c632303` and its SHA-256 is `62020ce9e02d92e7c536b79bd8fa132f9ba1018a057102f8fd61f8b95f489ff8`. The canonical seed SHA-256 is `7f6897351a74fac8faeec18f4f6c7cc84ac938ad1d1884e5ddc46cfcf38c7c17`. GPT-6.2 Sol (OpenAI, Codex) prepared the page and seed. [Preparation PR #4473](https://github.com/kube-dojo/kube-dojo.github.io/pull/4473) · [Canonical seed](../../citation-seeds/prerequisites-git-deep-dive-module-5-worktrees-stashing.json)

The dispatched baseline `789d37815fbc642e5268d5d7f82afaf37f9a9814` carried the same page, seed and lab proof bytes. The preparation archive SHA-256 is `13333fa5556720e56cb203a16d10386541b7323d298f8bceceb9d676f91b2dfc`. Its manifest passed. Main's packet builder produced SHA-256 `d0767d6cb1d356736055d8aec0ce370dc5243391fe9f157e5f49cf066e11468a`, matching the retained packet byte for byte. The runner replayed all 33 upstream captures. The packet also binds five Git snapshots. The nine reduced packets matched the batch plan and shared unpublished commit `ecc6be4332cae23edfacf9e9b030d6efeff064bd`. Batch 1 reviewed the 12 selected claims and the remaining 87 census entries for whole-page omissions. [Source receipt procedure](../source-receipt-procedure.md)

The local module verifier passed its command-output arithmetic check. It reported `structure_order_correct: false`. Its structure rule expects Did You Know and Common Mistakes sections. That result belongs to the Prerequisites lead's editorial follow-up.

## Independent editorial

Gemini 4 Neon High (Google, native AGY) approved the lesson at `b72d8cc48f876d9d0ac139f77a7f0e42057d6406`. The reply SHA-256 is `3537a9e0be20a96e38f064d438144551aa12df1a06da78c98c20353b4377b1e1`. Its lesson and lab scores were 35/40 and 22/25. The guidance editorial record SHA-256 is `35b9dd1c2ac2b10cca0965d53b99e39b46e46e81ea3daf0ac75c6688b61bf8db`. It approves all 26 guidance entries on the landed page digest. The editorial commit and main have identical page bytes and guidance rows. Preparation updated candidate references for 16 factual rows after editorial review. [Preparation record](2026-12-08-git-deep-dive-module-5-source-repair.md#independent-final-editorial)

## Validated batches

Every accepted batch used one attested verifier, Claude Opus 5.5 (Anthropic, native Claude Code, high effort). Each reply passed the packet binding, claim coverage and literal quotation checks. Concurrency peaked at two, then dropped to one after admission deferred batch 6 during a release hold. Its first bounded retry was admitted. The runner discarded two replies with invalid premise keys, one reply above the size limit and one reply citing a source outside its claim's candidates. Fresh attempts on the same packet replaced all four. The combined verdicts SHA-256 is `da2a046b2b7605490240a0d7e263f2b62724e363d6c6a617ed91372444273b0a`.

| Batch | Task | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-36-gdd5rounds1-b01a` | `b93664ece6fe4b5d94bd8d8c3726ef34` | 12 | 0 | 0 | 0 |
| 2 | `turn-kd-36-gdd5rounds1-b02b` | `fb96c6c18a9d4d0eb952c04d7362c41f` | 12 | 0 | 0 | 0 |
| 3 | `turn-kd-36-gdd5rounds1-b03b` | `9cf6ca48c9d4438dba14c07572ad7737` | 12 | 0 | 0 | 0 |
| 4 | `turn-kd-36-gdd5rounds1-b04b` | `05e467170d9743ca93e968ee801aed98` | 10 | 2 | 0 | 0 |
| 5 | `turn-kd-36-gdd5rounds1-b05b` | `b41519ee11ba499781edb05f0dbc14f9` | 11 | 1 | 0 | 0 |
| 6 | `turn-kd-36-gdd5rounds1-b06a` | `3dc8fc686732443686fbeb48d695ae0d` | 11 | 1 | 0 | 0 |
| 7 | `turn-kd-36-gdd5rounds1-b07a` | `cbe47e6db3fa437c9a4ffdb57c49a539` | 11 | 1 | 0 | 0 |
| 8 | `turn-kd-36-gdd5rounds1-b08a` | `bf88fff7b0824038bcb5d3ecbbc0cdb6` | 7 | 5 | 0 | 0 |
| 9 | `turn-kd-36-gdd5rounds1-b09a` | `a1629d70f2864ec7bdc1be84cee19946` | 3 | 0 | 0 | 0 |

## Finding classes

| Class | Meaning | Claims, premises, and omissions |
| --- | --- | --- |
| Repository environment output format | The setup loop reads one name per line. The retained rev-parse reference lists the names without specifying the delimiter. | `GDD5-G14`, `GDD5-G14.I2`, `GDD5-073` |
| Blob display semantics | The revisions reference identifies the blob at a revision and path. The claim needs a candidate that establishes the content printed by git show. | `GDD5-G17`, `GDD5-G17.I3` |
| Prune expiration date syntax | The captured worktree sources describe the expiration option. The two commands need evidence that its date parser accepts the literal now. | `GDD5-049` |
| Stash conflict scenario evidence | The advice depends on the fixture's distinct edits and on the rule for conflicting edits to the same line. Its retained outside evidence omits both premises. | `GDD5-G22`, `GDD5-G22.I1`, `GDD5-G22.I2` |
| Exercise success criteria evidence | The success criteria assert worktree index isolation, repair and prune behavior, and stash state transitions. Their candidate lists contain lesson and preparation snapshots. Independent technical references are missing. | `GDD5-061`, `GDD5-062`, `GDD5-063` |
| Repository state at cleanup | The cleanup guidance assumes the older stash remains in the Git directory and earlier commands leave zero linked worktrees outside the project. Its retained sources omit those end-state premises. | `GDD5-G26`, `GDD5-G26.I1`, `GDD5-G26.I2` |
| Temporary directory name contract | The cleanup guard expects eight generated characters. The claim needs a source that establishes how mktemp expands the eight-X template. | `GDD5-065` |

## Verifier findings

### GDD5-G14, UNSUPPORTED

Repository environment output format. Page line 139.

> Labelled advice; the claim that setup clears the inherited variables rests on a newline-per-name output format for --local-env-vars that no retained source states.

### GDD5-G14.I2, UNSUPPORTED

Repository environment output format. Page line 139.

> rev-parse(1) says only names are listed, not their delimiter; the line-by-line read loop needs one name per line and no retained source states that, so full clearing is not established.

### GDD5-073, UNSUPPORTED

Repository environment output format. Page lines 144–147.

> Authored code; listing names, here-strings and unset are documented, but the IFS= read loop needs one name per line and git-rev-parse(1) states no delimiter for --local-env-vars.

### GDD5-G17, UNSUPPORTED

Blob display semantics. Page line 208.

> Premise I3 is unsupported: no G17 candidate documents what git show prints for <rev>:<path>.

### GDD5-G17.I3, UNSUPPORTED

Blob display semantics. Page line 208.

> revisions.adoc names the blob but no candidate documents git show output; git-show is not a candidate.

### GDD5-049, UNSUPPORTED

Prune expiration date syntax. Page lines 249–250.

> -n, -v and --expire <time> are documented, but no candidate establishes that the literal value now is an accepted <time> for --expire.

### GDD5-G22, UNSUPPORTED

Stash conflict scenario evidence. Page line 300.

> Declared premises hold, but the fixture values and the same-line conflict rule lack eligible evidence; the pinned fixture is not among this claim's candidates.

### GDD5-G22.I1, UNSUPPORTED

Stash conflict scenario evidence. Page line 300.

> Needs the pinned page fixture, absent from this claim's candidates; the lesson cannot support guidance premises.

### GDD5-G22.I2, UNSUPPORTED

Stash conflict scenario evidence. Page line 300.

> stash.c shows a three-way merge and docs say pop can conflict, but no candidate states that differing same-line edits conflict.

### GDD5-061, UNSUPPORTED

Exercise success criteria evidence. Page line 347.

> The criterion presupposes the hotfix worktree left the original checkout's staged image unchanged, a per-worktree index behavior. Only the lesson itself and the author's repair record are candidates; neither is evidence for Git behavior and lab runs are not authoritative (preparation defect: no Git reference candidate).

### GDD5-062, UNSUPPORTED

Exercise success criteria evidence. Page line 348.

> It asserts a moved checkout needs repair and a deleted one needs prune, which is Git worktree behavior. Only the lesson itself and the author's repair record are candidates; neither is evidence for Git behavior and lab runs are not authoritative (preparation defect: no Git reference candidate).

### GDD5-063, UNSUPPORTED

Exercise success criteria evidence. Page line 349.

> It presupposes the plain and -u stashes saved different files, the pop conflicted and recovery changed the stack, all stash behavior. Only the lesson itself and the author's repair record are candidates; neither is evidence for Git behavior and lab runs are not authoritative (preparation defect: no Git reference candidate).

### GDD5-G26, UNSUPPORTED

Repository state at cleanup. Page line 352.

> The command premises hold, but the claim that cleanup discards the older stash and the whole repository rests on unsupported Git premises.

### GDD5-G26.I1, UNSUPPORTED

Repository state at cleanup. Page line 352.

> No G26 candidate states that stash entries live in the repository's Git directory or that an older entry remains after the conflicted pop and stash branch; gitrepository-layout never mentions stash and git-stash.adoc is not a G26 candidate.

### GDD5-G26.I2, UNSUPPORTED

Repository state at cleanup. Page line 352.

> Whether the earlier git worktree remove and prune commands left no linked checkout outside project is Git behavior; no G26 candidate covers it and lab execution is not authoritative.

### GDD5-065, UNSUPPORTED

Temporary directory name contract. Page lines 355–360.

> The bash, chmod, rm and rmdir candidates support the individual command semantics, but the guard only works if mktemp's eight-X template yields a basename of exactly eight replacement characters; no 065 candidate (mktemp is not one) states this, so the block's effective removal is unestablished.

## Hosted lab and deployed page

The preparation merge's main-push run was cancelled. A later main-push job tested checkout `1574503a0796b72f95ef02553543502eec556501` with the same lesson bytes and proof SHA-256 `9f36c428428ac9efa363ef04a140a182316599640687cc35e6edf6a0d55e13d5`. It logged PASS for 12 of 12 Git Deep Dive 5 blocks and 89 of 89 learner statements finishing. The workflow failed at Zero to Terminal 0.7 block 9 and uploaded zero artifacts. At 09:50 UTC the workflow's main-push run list showed zero subsequent runs. The round has a lab binding gap. The canonical seed contains zero `lab_run` claims. [Cancelled main run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48019953388) · [Main lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48020056258/job/147324038162)

The live lesson returned HTTP 200 on the successful Pages head `3d4bc19658d8ee85e50482e52949814746c1a634`. All five expected strings appeared in the HTML. The smoke record SHA-256 is `ab08f7e6cfc4db8f630baa19730ab3510e88ae78314c233574c3d134c4b56f73`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48021877625) · [Deployed smoke](2026-12-08-git-deep-dive-module-5-round1-deployed-smoke.json)
