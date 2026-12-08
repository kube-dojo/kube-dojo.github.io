# Git Deep Dive 7 source verification round 1

GPT-6.2 Sol (OpenAI, Codex) supported 122 of 160 claims, marked 29 unsupported and 9 contradicted. The whole-page census found zero material omissions. Of 78 premise judgments on the 16 guidance claims, 72 were supported, four were unsupported and two were contradicted. The source receipt builder exited 1 with `claim_verdict` and `retryable: false`, first refusing `GDD7-013`. The round produced no receipt for the ledger check. [Combined verdicts](2026-12-08-git-deep-dive-module-7-round1-source-verdicts.json)

## Frozen inputs

Preparation PR #4498 landed the English lesson at `b03a2d55a3ae263ce5541d6b90b6771e833bdfd7`. The page Git blob is `91492e117887844f798b5e30e8841b36c7af9d12`. The page SHA-256 is `9abe769579517d1e205044fe49e885b18d13a7f94ed28f729d75214081b528f5` and the canonical seed SHA-256 is `931a26d453c00e973dea85266d2dcba9bb8ff47fdcb4ac224102e82ab064d82b`. Claude Opus 5.5 (Anthropic) prepared the page and seed. GPT-6.2 Sol reviewed the preparation PR's code and requested changes; it did not author page or seed text. [Preparation PR](https://github.com/kube-dojo/kube-dojo.github.io/pull/4498) · [Canonical seed](../../citation-seeds/prerequisites-git-deep-dive-module-7-remotes-prs.json)

The round baseline `df356754362248be1c5153973122710d337f5960` carried the same page, seed and proof bytes. The preparation archive SHA-256 is `df557df429dc3d919d88aabf9461791b0941b8234b68eacfba80f4a8d28a4244`. All 76 manifest entries verified. The current main builder produced packet SHA-256 `810c3db61fb69cebfd2ab40710e700b785e20371503381aa3349402036340a73`, matching the staged packet byte for byte. The builder's retained-source replay rebuilt all 60 external captures from the archive with no redactions. Four further candidates came from Git blobs. The 14 reduced packets matched the staged batch plan at unpublished commit `4da2dc130c2a79bf54268e56d3ae19b925e71b56`. Batch 1 checked its 12 selected claims and the other 148 census entries against the whole page. No seed premise cites the lesson itself. The local module verifier passed its command-output arithmetic check; it ran after the batches were dispatched, on the same page bytes. [Source receipt procedure](../source-receipt-procedure.md)

## Independent editorial and lab evidence

Gemini 4 Neon High (Google, native AGY) passed the final editorial at `c21775a69b7364f0333fc1cba2111167e8b47d51` with 36/40 for the lesson and 22/25 for the lab, approving all 16 guidance entries. Its sealed reply SHA-256 is `80832b6340bb8fbf32ab97b117d20734227a92a92f83d3ca504d0f81b5e735ea`. The guidance editorial record binds the landed page digest. Its SHA-256 is `288c4adb67353b374b4d775d97a0fcb81f2ca65e2ee5a991c5602c47efb84760`. [Final editorial](2026-12-08-git-deep-dive-module-7-final-editorial.md) · [Guidance editorial](2026-12-08-git-deep-dive-module-7-guidance-editorial.json)

The main-push lab job ran at the preparation merge and passed all 10 required blocks and 85 of 85 learner statements. Its summary names page SHA-256 `9abe769579517d1e205044fe49e885b18d13a7f94ed28f729d75214081b528f5` and proof SHA-256 `5192514979d47841de4eeb9baf6a1f0c54cccbe1fe2362f1d339ad3079fef5d4`. The run's artifact digest is `sha256:94855ce97260292ef44b7607c26eb10129828cee4c045b67d1a0b546c48e1caf`. The frozen seed contains zero `lab_run` candidates. [Main lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48073889657/job/147503624337)

## Validated batches

All accepted replies came from GPT-6.2 Sol (OpenAI) on Codex at high effort, read-only, pinned to the unpublished packet commit. At most two batches ran at once, and one at a time while the host load was above the brief's limit. Three attempts produced no accepted reply. Attempts `b07a` and `b14a` were refused before the provider started because the sandbox could not read GitHub's published address ranges. Attempt `b08a` returned three citations whose `git-fetch.adoc` digest had dropped characters; it was rerun, not repaired. That attempt had judged `GDD7-084` unsupported, and the accepted rerun judged it contradicted.

| Batch | Task | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-37-gdd7rounds1-b01a` | `bc2f82e2207b4bec9645dce019f2eaf0` | 12 | 0 | 0 | 0 |
| 2 | `turn-kd-37-gdd7rounds1-b02a` | `176ad01360894e138a13964eb0556d26` | 6 | 2 | 4 | 0 |
| 3 | `turn-kd-37-gdd7rounds1-b03a` | `2829d81e23af4117880d3a00aec78c95` | 12 | 0 | 0 | 0 |
| 4 | `turn-kd-37-gdd7rounds1-b04a` | `24e75b16aa8044378e2bc234da8afdda` | 9 | 1 | 2 | 0 |
| 5 | `turn-kd-37-gdd7rounds1-b05a` | `65e1058a82fa4dc4814a88ba7b0b1b2f` | 9 | 2 | 1 | 0 |
| 6 | `turn-kd-37-gdd7rounds1-b06a` | `323235554c89456aadef75a3b1ed7461` | 10 | 2 | 0 | 0 |
| 7 | `turn-kd-37-gdd7rounds1-b07b` | `fe82446ff476461abe9860b0d910e830` | 10 | 1 | 1 | 0 |
| 8 | `turn-kd-37-gdd7rounds1-b08b` | `c13cd8c49b3146f2a7c4b7424d31bace` | 11 | 0 | 1 | 0 |
| 9 | `turn-kd-37-gdd7rounds1-b09a` | `10becd67fcc74bf1bd273969668fe4bf` | 7 | 5 | 0 | 0 |
| 10 | `turn-kd-37-gdd7rounds1-b10a` | `02e5743dba144ea092b959ef26bd528f` | 8 | 4 | 0 | 0 |
| 11 | `turn-kd-37-gdd7rounds1-b11a` | `a99fe3560bdd466b82fc6d534a8e3e75` | 9 | 3 | 0 | 0 |
| 12 | `turn-kd-37-gdd7rounds1-b12a` | `25a47751617842a0b0a3ec2b763e5969` | 9 | 3 | 0 | 0 |
| 13 | `turn-kd-37-gdd7rounds1-b13a` | `a39523c7186449998c8ad35bb68227c5` | 7 | 5 | 0 | 0 |
| 14 | `turn-kd-37-gdd7rounds1-b14b` | `daa384118a944852823cde14d02f05b5` | 3 | 1 | 0 | 0 |

The combined verdicts have SHA-256 `5fe9760737c5fd1a12dd4690b005a87aa03704cc5ab4f5ab89c2c3de1a8c97a9`. Each accepted reply passed the packet binding, coverage and literal quotation checks, including the citations on negative judgments. `merge-batches` accepted the OpenAI verifier as independent of the Anthropic author.

## Finding classes

| Class | Meaning | Claims and premises |
| --- | --- | --- |
| Overgeneralized Git rule | The page states a Git behaviour as universal, and the captured manual or source code names an exception: a rejected or already up-to-date push, a pushed ref without a tracking mapping, a refs/remotes destination that accepts a non-fast-forward without the plus, an annotated tag whose listed ID is the tag object, or a rebase that keeps unchanged commits or keeps the remote tip as an ancestor. | `GDD7-016`, `GDD7-019`, `GDD7-022`, `GDD7-023`, `GDD7-G01`, `GDD7-G01.I3`, `GDD7-052` |
| Overgeneralized GitHub rule | The page states a GitHub rule without an exception GitHub documents: an account restriction can block forking, and rebase and merge drops commits that started empty. | `GDD7-044`, `GDD7-068` |
| Lesson scope and outcome statements | Statements about what the lesson, its outcomes or its exercise cover rest on the metadata record or general documentation, which do not establish the stated scope: commits that each make one change, choosing commands by the layer they change, a section that describes GitHub only, YAML files that are practice data, and an exercise that needs no cluster. | `GDD7-013`, `GDD7-017`, `GDD7-043`, `GDD7-101` |
| Refs, remotes and upstreams as operands | The command or answer depends on which remote, branch or upstream Git selects (an explicit operand, the push defaults, the configured upstream, or the live remote state behind a local record), and the candidates do not establish that selection or that the operands as written name the intended ref. | `GDD7-049`, `GDD7-079`, `GDD7-084`, `GDD7-092`, `GDD7-131` |
| Fork sync with local-only commits | The candidates do not establish whether and what an accepted push to the fork publishes after a fast-forward-only sync. A fast-forward-only sync refuses only when the histories diverge, not whenever the project moves. | `GDD7-G02`, `GDD7-G02.I2`, `GDD7-G10`, `GDD7-G10.I1` |
| Lease refusal message | The manual establishes that a lease mismatch refuses the push, but the captured transport code does not show that a mismatch sets the status printed as stale info. | `GDD7-060` |
| Commit absence versus patch absence | A commit ID that HEAD cannot reach does not show that its change is missing from the files. An equivalent patch may already be present, and a cherry-pick can then come out empty. | `GDD7-094`, `GDD7-G13`, `GDD7-G13.I3` |
| Commit splitting and independent reverts | The sources document staging by path or hunk and reverting a chosen commit. They do not establish that single-purpose commits revert independently when later changes overlap or depend on them, how to split an existing commit (after a plain mixed reset a file the commit added is untracked, so git add -p needs intent-to-add), or how the merge method changes the outcome. | `GDD7-G05`, `GDD7-G05.I2`, `GDD7-095`, `GDD7-G14`, `GDD7-G14.I2` |
| Command option evidence missing from candidates | The command uses an option whose definition is not in the claim's captured candidates: the fetch and diff manuals pull their option lists from uncaptured include files (-q, --quiet), the exact --format invocation is not in the claim's candidates, and the chmod capture does not show the standalone -- delimiter. | `GDD7-103`, `GDD7-116`, `GDD7-128`, `GDD7-132`, `GDD7-141` |
| SSH signing setup and verification | The candidates do not establish the allowed-signers details the page relies on: that an entry accepts the trailing key comment copied from the .pub line, and that a failed verification means the file is missing rather than lacking the signing key. | `GDD7-099`, `GDD7-113` |
| Setup environment | The candidates do not document where a plain git config key/value call writes, so they do not establish that the -C commands set the teammate clone's identity in the isolated exercise. | `GDD7-120` |
| Missing evidence for a stated step or output | The page states an exercise result. The candidates define the terms (G, N, git branch -d, fast-forward) but do not establish the result in this exercise: the revision range that counts two commits, both learner commits verifying as G, the push fast-forwarding the fork's main, or the ancestry a local git merge --squash produces. The frozen seed binds no lab_run observation. | `GDD7-117`, `GDD7-125`, `GDD7-135`, `GDD7-136`, `GDD7-138` |

## Verifier findings

### GDD7-013, UNSUPPORTED

Lesson scope and outcome statements. Page line 23.

> GitHub documents squashing a pull request's individual commits and consolidating their changes, with loss of per-commit information. The candidates do not establish the single-change-per-commit design component of the stated outcome.

### GDD7-016, CONTRADICTED

Overgeneralized Git rule. Page line 30.

> The assertion that the remote changes whenever someone pushes is too broad. A push can be rejected, or the ref can be up to date and require no update.

### GDD7-017, UNSUPPORTED

Lesson scope and outcome statements. Page line 30.

> The metadata lists remote-tracking diagnosis as an outcome, and the manuals document querying and refreshing refs. Those candidates do not establish that the module teaches how to choose commands by the layer they change.

### GDD7-019, CONTRADICTED

Overgeneralized Git rule. Page line 34.

> The claim says every pushed branch gets a local tracking update. The implementation updates the local ref only when it finds a tracking mapping for the pushed ref.

### GDD7-022, CONTRADICTED

Overgeneralized Git rule. Page line 69.

> The claim attributes permission for non-fast-forward updates to the leading plus. For these destinations under refs/remotes/origin/, Git already accepts non-fast-forward updates without it.

### GDD7-023, CONTRADICTED

Overgeneralized Git rule. Page line 71.

> The command queries the remote, and branch results give commit IDs. The unqualified output claim also covers tag refs. In the annotated-tag example the ref's ID identifies the tag object, and the peeled target appears on a separate line.

### GDD7-G01, CONTRADICTED

Overgeneralized Git rule. Page line 139.

> The categorical statement that rebase gives your commits new IDs fails when rebase fast-forwards over unchanged commits.

### GDD7-G01.I3, CONTRADICTED

Overgeneralized Git rule. Page line 139.

> Git documents an option to replay unchanged commits instead of fast-forwarding over them. An ordinary rebase can keep unchanged commit IDs.

### GDD7-043, UNSUPPORTED

Lesson scope and outcome statements. Page line 152.

> The candidate describes GitHub pull requests. It supplies no evidence that the remainder of this lesson section is a GitHub worked example or that all its statements describe GitHub exclusively.

### GDD7-044, CONTRADICTED

Overgeneralized GitHub rule. Page line 154.

> The pull-request snapshot gives a general 'anyone' rule. The forks snapshot says an account restriction can block a signed-in user from forking a public repository, so read access and repository-owner permission alone do not guarantee eligibility.

### GDD7-G02, UNSUPPORTED

Fork sync with local-only commits. Page line 173.

> The candidates establish the fast-forward restriction, the already-up-to-date result, and the log check. They do not establish the implied premise that the following push can publish the local-only commits.

### GDD7-G02.I2, UNSUPPORTED

Fork sync with local-only commits. Page line 173.

> The candidates describe merge and log behavior and where a push would target. They do not establish what history an accepted push publishes.

### GDD7-049, UNSUPPORTED

Refs, remotes and upstreams as operands. Page line 175.

> The snapshot documents the SSH permission refusal. It does not establish that git push upstream main selects the upstream remote and main branch.

### GDD7-052, CONTRADICTED

Overgeneralized Git rule. Page line 188.

> The first sentence matches Git's default ancestry rule. The manual explicitly gives a rebase that keeps the remote tip as an ancestor and succeeds with an ordinary fast-forward push, contradicting the second sentence.

### GDD7-060, UNSUPPORTED

Lease refusal message. Page line 214.

> The manual establishes refusal on a lease mismatch. The transport code prints `stale info` for REF_STATUS_REJECT_STALE. The captured code leaves unverified whether a lease mismatch sets that status.

### GDD7-G05, UNSUPPORTED

Commit splitting and independent reverts. Page line 229.

> The sources establish staging by path or hunk and reverting selected commits. They leave unverified whether a usable, single-purpose commit can be reversed independently of other changes.

### GDD7-G05.I2, UNSUPPORTED

Commit splitting and independent reverts. Page line 229.

> Selecting one commit targets its patch. The cited documentation leaves open whether later changes overlap with or depend on the reverted change.

### GDD7-068, CONTRADICTED

Overgeneralized GitHub rule. Page line 243.

> The merge-commit and squash descriptions agree with the snapshot. The final clause says Rebase and merge adds all of those branch commits individually, but GitHub explicitly drops commits that started empty.

### GDD7-079, UNSUPPORTED

Refs, remotes and upstreams as operands. Page lines 289–307.

> The no-local-commits route calls `git merge --ff-only` without a commit argument. The snapshot specifies the current branch's configured upstream as the merge target. The diagram leaves unstated the condition that this upstream must match the fetched branch the learner intends to integrate.

### GDD7-084, CONTRADICTED

Refs, remotes and upstreams as operands. Page line 315.

> The command leaves the destination and refspec to the push defaults, which can select a different remote or branch. The lease applies to the named ref only if Git selects it for update. The option alone therefore cannot specify the claimed update on origin and to its tracking ref.

### GDD7-G10, UNSUPPORTED

Fork sync with local-only commits. Page line 332.

> A moved project tip can contain the local tip and allow a fast-forward. The sync refusal requires divergence. Publishing the extra commit also depends on the fork accepting the push.

### GDD7-G10.I1, UNSUPPORTED

Fork sync with local-only commits. Page line 332.

> An upstream advance can still be a descendant of the local tip.

### GDD7-092, UNSUPPORTED

Refs, remotes and upstreams as operands. Page line 348.

> Divergence from the local tracking ref does not ensure the live upstream still diverges. Also, the retries omit upstream main and can use a different configured upstream.

### GDD7-094, UNSUPPORTED

Commit absence versus patch absence. Page line 355.

> Amend replaces the old tip. The range shows that the teammate's commit is unreachable from HEAD, but does not establish that its change is missing from the current files.

### GDD7-G13, UNSUPPORTED

Commit absence versus patch absence. Page line 355.

> The candidate texts document cherry-picking and the explicit retry lease. The quiz does not establish that the teammate's patch is absent from the amended branch and will create a new commit.

### GDD7-G13.I3, UNSUPPORTED

Commit absence versus patch absence. Page line 355.

> An absent commit ID does not rule out an equivalent patch already being present. The manual documents that such picks can fail as empty.

### GDD7-095, UNSUPPORTED

Commit splitting and independent reverts. Page line 360.

> The files and reviewer request are hypothetical. The candidate establishes selective staging, but does not establish how to split an existing commit or substantiate the premise that the project's merge method changes the outcome.

### GDD7-G14, UNSUPPORTED

Commit splitting and independent reverts. Page line 362.

> The reset and path-staging advice works for the separate changes described. The broader patch-staging instruction omits the intent-to-add step when a mixed-purpose file was introduced by the original commit. A plain mixed reset leaves that file untracked.

### GDD7-G14.I2, CONTRADICTED

Commit splitting and independent reverts. Page line 362.

> The plain reset restores the parent's index. The split example uses -N so git add -p can find the newly added files.

### GDD7-099, UNSUPPORTED

SSH signing setup and verification. Page line 376.

> The failure does not establish that the allowed signers file is missing. An existing file that omits the signing key produces the documented failure too.

### GDD7-101, UNSUPPORTED

Lesson scope and outcome statements. Page line 382.

> The metadata confirms local bare remotes, no network and no hosting account. The candidates do not establish that the specific YAML files are practice data outside Kubernetes or that the full exercise needs no cluster.

### GDD7-103, UNSUPPORTED

Command option evidence missing from candidates. Page lines 388–413.

> The captured fetch manual delegates option definitions to an uncaptured include. No candidate establishes -q for git fetch -q upstream.

### GDD7-113, UNSUPPORTED

SSH signing setup and verification. Page lines 470–473.

> The printf command copies the complete .pub line from the -C key generation. The candidates do not establish that an allowed-signers entry accepts the trailing key comment after the base64 field.

### GDD7-116, UNSUPPORTED

Command option evidence missing from candidates. Page lines 487–501.

> The candidates document a custom log format with --pretty. The exact --format='%h %G? %s' invocation is missing from this claim's candidates.

### GDD7-117, UNSUPPORTED

Missing evidence for a stated step or output. Page line 508.

> The signature captures explain G and the good-signature message for the configured principal. The candidates do not document the main..HEAD selection needed to substantiate the count of two log entries.

### GDD7-120, UNSUPPORTED

Setup environment. Page lines 516–536.

> The candidates establish the lease comparison and identify the author and committer fields affected by user.name and user.email. They do not document the default write scope of the two bare git config key/value calls, so they do not establish that the -C commands configure the teammate clone's identity in this isolated lab. The -C option establishes the starting directory only.

### GDD7-125, UNSUPPORTED

Missing evidence for a stated step or output. Page line 571.

> The sources establish the history range, new cherry-pick commit, lease condition and GitHub's rejection of an unsigned commit under required signing. They define G and N but do not establish that the exercise's SSH verification setup makes both learner commits report G, including the freshly amended commit. The format distinguishes a valid signature from one with unknown validity or one that cannot be checked.

### GDD7-128, UNSUPPORTED

Command option evidence missing from candidates. Page lines 589–596.

> The captured fetch manual supports fetching a named branch into FETCH_HEAD, but its option list is an unexpanded include. The candidates do not establish -q for git fetch. The documented quiet flags apply to the push and commit commands.

### GDD7-131, UNSUPPORTED

Refs, remotes and upstreams as operands. Page line 614.

> The comparison and its zero status are documented. The deletion invocation as written supplies no branch ref, while the option deletes the refs explicitly listed.

### GDD7-132, UNSUPPORTED

Command option evidence missing from candidates. Page lines 621–636.

> The candidate git-diff snapshot includes a reference to a separate options document without its contents. The selected candidates do not establish the `--quiet` comparison option in the solution.

### GDD7-135, UNSUPPORTED

Missing evidence for a stated step or output. Page line 650.

> The sole candidate documents fast-forwarding the current local branch. It does not establish that the push updated the fork's main by fast-forward in either task.

### GDD7-136, UNSUPPORTED

Missing evidence for a stated step or output. Page line 651.

> The snapshots establish the message format and what G means. They do not establish that Task 2 created two separate signed commits whose signatures both verified as G.

### GDD7-138, UNSUPPORTED

Missing evidence for a stated step or output. Page line 653.

> The branch manual supplies the deletion condition, and GitHub documents the history lost through its own squash method. The latter does not establish the ancestry produced by local `git merge --squash` in Task 4, which is needed to explain the specific refusal in Task 5.

### GDD7-141, UNSUPPORTED

Command option evidence missing from candidates. Page lines 670–675.

> Bash documents the directory change, directory test and success-gated chaining. The chmod capture documents recursive owner-write changes but leaves the standalone -- delimiter in chmod -R -- u+w unverified. The rm capture demonstrates that delimiter for rm.

## Deployed smoke

The active Pages deployment at `20dff4fd072a4299f0254800e353fbe65dcee971` served the reviewed lesson with HTTP 200. All 5 expected strings were present. The smoke record SHA-256 is `b5ec2e773031294f73cc067d54c97a0d07867f34621ec92902b609228ae7c88e`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48107780657) · [Deployed smoke](2026-12-08-git-deep-dive-module-7-round1-deployed-smoke.json)

The Prerequisites lead owns the source repair and any later ledger adoption.
