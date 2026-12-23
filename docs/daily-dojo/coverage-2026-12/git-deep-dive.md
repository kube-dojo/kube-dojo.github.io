# Coverage tables: Git Deep Dive

Part of the [coverage review](../coverage-review-2026-12.md), which explains the ratings. "Practised in" lists every place that asks the learner for the idea: a unit question, the lesson quiz, a prediction in the text, or the lab. The last column names the unit that is missing, or the present unit that needs one more question. An outcome row lists every unit whose question practises part of it.

## Module 1: The Ghost in the Machine — Git Internals

Pack `git-deep-dive-internals`: 5 units, 4 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Diagnose repository state from `.git`, objects, refs and index** | unit 1, 2, 3 | **partly practised** | |
| Name the wrong layer (working tree, index, objects, refs or `HEAD`) and read it before running a command that changes state. | unit 1; quiz 2, 6; lab | practised |  |
| Each other layer has its own read: `cat-file -t` for a bare hash, `rev-parse` for a branch, `status --branch` for `HEAD`. | lab | **question missing** | unit 1 |
| The real Git directory may be elsewhere (bare repository, linked worktree), and copying working files does not copy history. | nothing | leave in the lesson |  |
| Editing `.git/HEAD` or ref files by hand can bypass reflog entries; use `git branch`, `git switch` or `git update-ref`. | nothing | leave in the lesson |  |
| Start with `git log -- path` and `git show`; use plumbing when all you have is an object ID. | prediction; lab | leave in the lesson |  |
| Recognise detached `HEAD`: a raw commit ID or `branch.head (detached)` instead of `ref: refs/heads/main`. | quiz 3; lab | **question missing** | unit 5 |
| **O2. Compare blobs, trees and commits when reconstructing history** | unit 2, 4 | **partly practised** | |
| A blob holds only content; the filename and mode live in the tree that points at it. | unit 2; quiz 1, 5; lab | practised |  |
| With only a blob ID, find the tree entry that names it, then the commit that points to that tree. | quiz 5 | **question missing** | unit 2 |
| A commit object holds one root tree ID, its parents, author, committer and message, not the files inline. | unit 4; lab | practised |  |
| An annotated tag is an object with tagger and message; a lightweight tag is only a name for a commit. | nothing | leave in the lesson |  |
| **O3. Stage changes with the index and plumbing commands** | unit 3 | **partly practised** | |
| `git commit` records the index, so edits made after `git add` stay out until the file is added again. | unit 3; quiz 2; prediction; lab | practised |  |
| `git diff --staged` compares the index with `HEAD`; `git diff` compares the working tree with the index. | unit 3; quiz 2; prediction; lab | practised |  |
| An empty `git diff` after staging does not mean the next commit is empty. | lab | **question missing** | unit 3 |
| Compute and inspect staged blobs with `git hash-object`, `git ls-files --stage` and `git cat-file -p`. | lab | better in the lab |  |
| With `git add -p` the staged version may match no file you have open, so review the staged diff first. | nothing | leave in the lesson |  |
| **O4. Evaluate content-addressable storage for integrity, efficiency and recovery** | unit 4 | **partly practised** | |
| Identical bytes at two paths share one blob, so moving a file unchanged reuses the blob and writes only new trees. | lab | **question missing** | unit 4 |
| Unchanged subtrees keep their tree IDs, so matching tree IDs normally mean matching directory snapshots. | nothing | leave in the lesson |  |
| A commit names a complete snapshot; packfile deltas are only storage, so any reachable commit gives back the whole file. | quiz 4; prediction; lab | **unit missing** | `snapshots-not-patches` |
| An object ID is computed from content, so commits with identical files still differ when message, parent or dates differ. | unit 4; lab | practised |  |
| A matching ID shows content is intact, not who wrote it, that it was reviewed or that it is right. | lab | **unit missing** | `what-an-id-proves` |
| `git count-objects -v` separates loose, packed and garbage counts; measure before storage work. | nothing | leave in the lesson |  |
| `git restore --staged` changes the index entry only; the blob written by `git add` may still be recoverable. | prediction; lab | **unit missing** | `names-versus-objects` |
| **O5. Design safe recovery for detached `HEAD`, deleted refs and unreachable objects** | unit 5 | **partly practised** | |
| `git push` sends selected refs and objects; it is not a backup of local index, reflogs or unpushed work. | nothing | leave in the lesson |  |
| Detached `HEAD` creates real commits but moves no branch, so name them with a branch or tag before switching. | unit 5; quiz 3; lab | practised |  |
| Deleting a branch removes a name, not its commits; they stay until unreachable objects are pruned. | quiz 7; lab | **unit missing** | `names-versus-objects` |
| In a recovery, inspect reflog and refs, put a branch on suspicious commits, and delay `gc`, prune, repack and `reset --hard`. | quiz 6; lab | **unit missing** | `freeze-evidence-first` |
| Reflog entries expire on configurable terms and are not a backup. | nothing | leave in the lesson |  |
| After protecting the commit, repair narrowly: restore one path or revert before resetting a shared branch. | quiz 6 | leave in the lesson |  |
| `git fsck --no-reflogs` lists commits that only a reflog holds; a missing line does not prove corruption. | lab | better in the lab |  |
| **Serves no stated outcome** | | | |
| During a conflict the index holds several numbered stages of one path. | nothing | leave in the lesson |  |
| Git’s origin, SHA-1 hardening and object headers. | nothing | leave in the lesson |  |

## Module 2: The Art of the Branch — Advanced Merging

Pack `git-deep-dive-advanced-merging`: 4 units, 7 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Diagnose a conflict from merge base, each side's change and index stages** | unit 2 | **partly practised** | |
| Git compares each side with the base: a one-sided change applies, different changes to the same lines conflict, identical changes merge. | prediction; lab | **unit missing** | `what-will-conflict` |
| Find the merge base by tracing both branches back to the first commit they share, not to the newest branch point. | quiz 6; prediction; lab | **unit missing** | `find-the-merge-base` |
| Criss-cross history can have several merge bases, which `ort` combines into a temporary tree. | nothing | leave in the lesson |  |
| In a marker block the current side comes first, the base follows `\|\|\|\|\|\|\|`, and the incoming side follows `=======`. | lab | **unit missing** | `read-conflict-markers` |
| Stage 1 is the base, stage 2 the current side, stage 3 the incoming side; `git show :N:file` prints each whole file. | unit 2; quiz 3; lab | practised |  |
| A missing stage names the conflict: no stage 3 means the incoming side deleted the file, no stage 1 means both added it. | quiz 3 | **question missing** | unit 2 |
| **O2. Choose and explain fast-forward, three-way and octopus merges** | unit 1 | **partly practised** | |
| When the current tip is an ancestor of the incoming tip, Git only moves the branch pointer and makes no merge commit. | unit 1; prediction; lab | practised |  |
| Once both branches have advanced, `--ff-only` refuses, and a plain clean merge records a commit with both tips as parents. | lab | **question missing** | unit 1 |
| `--no-ff` keeps a merge commit although a fast-forward was possible. | nothing | leave in the lesson |  |
| `git merge --abort` returns to the pre-merge state, but uncommitted changes from before the merge may not survive. | prediction; lab | better in the lab |  |
| Use an octopus merge only for several independent branches that combine automatically; it refuses complex conflicts. | prediction; lab | **unit missing** | `octopus-or-pairwise` |
| When an octopus fails, abort and merge the topics one at a time on an integration branch, validating after each. | prediction; lab | **unit missing** | `octopus-or-pairwise` |
| A conflict in the last octopus head leaves a merge in progress; in an earlier head Git gives up and restores the start. | prediction; lab | better in the lab |  |
| Merge commit, squash and rebase keep different history: both parents, one commit, or replayed commits with new IDs. | nothing | leave in the lesson |  |
| An old merge base alone does not predict conflicts; inspect the base-to-branch diff, then compare a merge with selected cherry-picks. | quiz 6 | leave in the lesson |  |
| **O3. Resolve a multi-file conflict, then validate schema and references** | unit 3 | **partly practised** | |
| Resolve by working out what each side intended and writing a result that keeps both intents. | lab | better in the lab |  |
| `git add` clears the unmerged stages even if markers remain, so run `git diff --check` and `git ls-files -u` around it. | lab | better in the lab |  |
| `git checkout --ours file` takes the whole current-side file and drops incoming edits outside the disputed hunk too. | quiz 4 | **unit missing** | `how-much-ours-keeps` |
| `-s ours` keeps only the current tree for the whole merge; `-X ours` favours the current side in conflicting hunks only. | quiz 2 | **unit missing** | `how-much-ours-keeps` |
| Rendering both files exposes a reference to a Secret nothing generates; a schema check passes it because it checks objects one by one. | unit 3; lab | practised |  |
| Neither rendering nor a schema check proves that the object exists or is accepted; that needs the target cluster. | quiz 4; lab | **question missing** | unit 3 |
| A merge without conflicts can still be wrong: selector and Pod labels changed in different hunks no longer match. | lab | **unit missing** | `clean-merge-can-be-wrong` |
| Kustomize details: `labels` against `commonLabels`, immutable selectors and hash suffixes on generated Secret names. | nothing | leave in the lesson |  |
| **O4. Evaluate branching models against cadence, supported versions and validation** | no unit | **no unit question** | |
| Pick the branching model by cadence and supported versions: maintained versions need release branches, continuous delivery favours a trunk or GitHub flow. | quiz 5; prediction | **unit missing** | `pick-a-branching-model` |
| Every maintained release branch needs an owner and a defined route that carries fixes to the other branches. | quiz 5 | **unit missing** | `pick-a-branching-model` |
| A GitOps controller deploys the revision it tracks, so merging to `main` need not deploy anything. | nothing | leave in the lesson |  |
| Which merge methods GitHub and GitLab offer. | nothing | leave in the lesson |  |
| **O5. Audit a merge with parent-specific and remerge diffs; know version effects on strategy names** | unit 4 | **partly practised** | |
| `git show --remerge-diff` shows how a conflict was settled by comparing the re-created merge with the recorded result. | unit 4; quiz 4; lab | practised |  |
| An empty default `git show` on a merge does not mean nothing was decided: it omits hunks taken unchanged from one parent. | unit 4; lab | practised |  |
| `--diff-merges=separate` compares the result with each parent, which shows what one branch's change lost. | quiz 4; lab | **question missing** | unit 4 |
| `ort` is the default strategy, and from Git 2.50 `recursive` is another name for it. | lab | leave in the lesson |  |
| **Serves no stated outcome** | | | |
| Cherry-pick, `pull --rebase` and `log --merges` as alternatives and audit helpers. | quiz 1, 6 | leave in the lesson |  |
| `rerere` reuses recorded resolutions, and a reused result still needs review. | nothing | leave in the lesson |  |

## Module 3: History as a Choice — Interactive Rebasing

Pack `git-deep-dive-interactive-rebasing`: 6 units, 4 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Turn a fragmented branch into focused commits with interactive rebase** | unit 1, 2, 3 | **partly practised** | |
| Rewording an old commit gives that commit and every later commit on the branch a new ID. | unit 1; prediction | practised |  |
| The plan lists the oldest commit first, the reverse of `git log`, and `fixup` folds into the line above it. | lab | **question missing** | unit 2 |
| Read a plan: `reword` and `pick` keep a commit, `fixup` merges it into the previous one, `drop` leaves it out. | unit 2; lab | practised |  |
| `squash` keeps the folded commit's message for editing; `fixup` throws it away. | unit 2; prediction | practised |  |
| Deleting a line from the plan silently omits that commit, just as `drop` does openly. | nothing | **question missing** | unit 2 |
| Fold a repair into the commit it completes, but keep a change separate when it would be reviewed or reverted by itself. | quiz 1; lab | **unit missing** | `choose-commit-boundaries` |
| After a rewrite meant to keep the content, diff the old tip against the new one: any output is a lost or changed edit. | lab | **unit missing** | `compare-with-the-old-tip` |
| `git commit --fixup=<target>` with `--autosquash` places the correction after its target by itself. | lab | better in the lab |  |
| `exec` runs a check inside the replay and stops it on failure. | lab | leave in the lesson |  |
| To split at an `edit` stop, reset to the parent first; commits made without the reset are added after the original. | unit 3; lab | practised |  |
| `git reset HEAD~1` keeps the paused commit's new files on disk as untracked files. | unit 3; quiz 5; lab | practised |  |
| **O2. Resolve conflicts across replay steps and know when to abort** | unit 4 | **partly practised** | |
| Check branch, range and a clean `git status` before starting a rebase. | quiz 6; lab | better in the lab |  |
| A rebase can stop again in the same file, because the next commit is replayed onto your resolution. | unit 4; quiz 2; lab | practised |  |
| Resolve each stop to the result of the commit being applied, not to the final state of the branch. | lab | **unit missing** | `resolve-for-this-step` |
| During a rebase `ours` is the new base plus replayed work and `theirs` is your own commit, the reverse of a merge. | nothing | **unit missing** | `ours-and-theirs-in-a-rebase` |
| On the wrong branch or range, use `git rebase --abort`, which restores the starting point, then check before retrying. | unit 4; quiz 6 | practised |  |
| `--skip` leaves the current patch out, so use it only for a checked redundant patch; `--edit-todo` changes the remaining plan. | nothing | **question missing** | unit 4 |
| After a finished rebase that lost work, find the old tip in `git reflog` and save it as a branch. | quiz 6 | leave in the lesson |  |
| **O3. Plan removal of a sensitive value and respond to exposure** | unit 5 | **practised** | |
| Revoke or rotate an exposed credential first; cleaning history comes second. | unit 5; quiz 3 | practised |  |
| A later deletion leaves the value in earlier commits; fold the removal into the introducing commit and check every surviving snapshot. | unit 5; quiz 3; lab | practised |  |
| A rewrite can leave the old objects reachable through a reflog or another ref, and shared copies need the host's procedure. | nothing | leave in the lesson |  |
| **O4. Choose among merge, rebase and rebase with explicit old and new base** | unit 1, 6 | **practised** | |
| When somebody builds on the branch, merge `main` into it; rebase only commits that nobody depends on. | unit 1; quiz 7; lab | practised |  |
| Push an agreed rewrite with an explicit expected tip, because a background fetch can defeat a bare lease. | nothing | leave in the lesson |  |
| By default a rebase omits merge commits from the replay; `--rebase-merges` recreates them. | nothing | leave in the lesson |  |
| After a squash merge `main` has the changes but not the old commits, so a plain rebase would replay them again. | unit 6; quiz 7; lab | practised |  |
| **O5. Move dependent commits onto the replacement of a squash-merged base** | unit 6 | **practised** | |
| `git rebase --onto` takes the new base, then the old upstream to exclude, then the branch to move. | unit 6; lab | practised |  |
| When the old branch name is gone, the boundary is the parent of the first dependent commit. | unit 6; quiz 4; lab | practised |  |
| After a transplant, check with the graph and a diff against the new base that only the dependent change remains. | lab | better in the lab |  |
| **Serves no stated outcome** | | | |
| `rerere` can reuse a recorded resolution, which still needs review. | nothing | leave in the lesson |  |
| Settings such as `rebase.autoSquash`, `updateRefs`, `autoStash` and `missingCommitsCheck` change what a plain rebase does. | nothing | leave in the lesson |  |

## Module 4: The Safety Net — Undo and Recovery

Pack `git-deep-dive-undo-recovery`: 5 units, 4 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Choose soft, mixed or hard reset by predicting index and working tree** | unit 1 | **partly practised** | |
| `git reset --soft` moves only the branch, so the removed commit's changes stay staged for a new commit. | unit 1; quiz 1; prediction; lab | practised |  |
| `git reset --mixed`, the default, keeps the files but empties the staging, which suits splitting a commit. | lab (Task 1 prediction) | **question missing** | unit 1 |
| `git reset --hard` also overwrites tracked files, so uncommitted edits to them are gone. | quiz 2; lab | **question missing** | unit 1 |
| After a mixed reset, edits staged after the commit lose their staging, and a file with two versions keeps only the working one. | lab | better in the lab |  |
| Before a hard reset, inspect with `git status` and `git diff`, and stash or commit what matters, including untracked and ignored files. | nothing | leave in the lesson |  |
| **O2. Recover commits with the reflog and a branch at the old tip** | unit 2 | **partly practised** | |
| In the reflog, the entry just below `reset: moving to` is the tip from before the reset. | unit 2; quiz 4; lab | practised |  |
| Put a branch at the old tip first and compare before moving the current branch again. | unit 2; quiz 4; lab | practised |  |
| A recovery adds its own reflog entry, so older entries move down one number. | prediction; lab | leave in the lesson |  |
| The reflog holds committed positions of this repository only, for a limited time: no uncommitted files, nothing from another clone. | quiz 6 | **unit missing** | `what-the-reflog-cannot-return` |
| A deleted branch loses its own reflog, but the `HEAD` reflog can still name its tip, so the branch can be recreated. | quiz 6 | **unit missing** | `recover-a-deleted-branch` |
| Default expiry periods for reflog entries and unreachable objects. | nothing | leave in the lesson |  |
| **O3. Choose revert or reset by whether a commit is shared, with the mainline for a merge** | unit 3 | **partly practised** | |
| Use `git revert` for a commit that others already have, and `git reset` only for local commits. | unit 3; quiz 3, 7; prediction; lab | practised |  |
| `git revert -m 1` keeps the first parent, the branch's previous tip; check `^1` and `^2` before choosing. | unit 3; quiz 3; lab | practised |  |
| After a merge was reverted, merging the same branch again adds nothing; revert the revert to bring the work back. | quiz 3; lab | **unit missing** | `bring-back-a-reverted-merge` |
| A conflicting revert or cherry-pick is finished with `--continue` or undone with `--abort`. | nothing | leave in the lesson |  |
| **O4. Restore one file from index or commit; recognise the checkout path form** | unit 4 | **partly practised** | |
| To fix one file use `git restore`, which leaves the branch and other files alone; `git reset --hard` hits every tracked file. | quiz 2 | **unit missing** | `which-undo-tool` |
| A restore without `--staged` writes only the working tree, so the next commit still records what was staged. | unit 4; prediction; lab | practised |  |
| Plain `git restore file` copies from the index, not from `HEAD`, and overwrites the working edit. | quiz 2; lab | **question missing** | unit 4 |
| `git restore --staged file` takes the file out of the next commit and leaves the working edit in place. | lab | **question missing** | unit 4 |
| `git checkout HEAD -- file` replaces both the staged and the working version. | nothing | **question missing** | unit 4 |
| Find a deleted file's deleting commit with `git log -- path`, then restore from that commit's parent. | nothing | leave in the lesson |  |
| Put `--` before a path so that `git checkout` does not take the name for a branch. | nothing | leave in the lesson |  |
| **O5. Copy selected commits with cherry-pick in dependency order** | unit 5 | **practised** | |
| Cherry-pick copies only the named commit's change, so pick a commit it builds on first. | unit 5; quiz 5; prediction; lab | practised |  |
| List what the target lacks with `git log --reverse target..source`, then pick from that list. | lab | better in the lab |  |
| `--cherry-mark` marks commits whose change the other side already has. | nothing | leave in the lesson |  |
| **Serves no stated outcome** | | | |
| Revert subjects, `cherry-pick -x` and restoring index and working tree together. | nothing | leave in the lesson |  |

## Module 5: Multi-Tasking Mastery - Worktrees and Stashing

Pack `git-deep-dive-worktrees-stashing`: 5 units, 4 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Create and use a linked worktree while unfinished work stays put** | unit 1, 3, 5 | **partly practised** | |
| Each linked worktree has its own files, index and `HEAD`, so a staged edit in one does not show in the other. | unit 1; lab | practised |  |
| Start the hotfix worktree at the production commit by naming it in `git worktree add -b`, not at the feature work. | lab | **question missing** | unit 1 |
| Git refuses to check out one branch in two worktrees; use a new branch or a detached checkout. | prediction | leave in the lesson |  |
| **O2. Diagnose a missing or moved worktree; choose remove, repair, prune or lock** | unit 2 | **partly practised** | |
| A checkout moved outside Git still has its files, so use `git worktree repair` with the new path, not prune. | unit 2; lab | practised |  |
| Lock the record of a checkout on a removable drive, so that pruning cannot remove it while it is away. | quiz 2; lab | **question missing** | unit 2 |
| Prune only when the checkout is really gone, after a `-n -v` preview; it removes the record, not files. | unit 2; lab | practised |  |
| `git worktree remove` deletes a finished checkout but keeps its branch, and a refusal means it still holds unsaved work. | lab | **unit missing** | `remove-a-finished-worktree` |
| `git worktree move` relocates a checkout and updates its record. | nothing | leave in the lesson |  |
| **O3. Choose switch, stash, worktree or clone by the state each shares** | unit 4 | **partly practised** | |
| `git switch` with local edits either carries them to the target branch or refuses; it never sets them aside. | nothing | **unit missing** | `switch-with-local-edits` |
| Switch when the checkout is clean, stash to pause and reuse the directory, add a worktree when both sets of files must stay open. | lab | **question missing** | unit 4 |
| Worktrees share local branch refs, so two values of one branch name need a separate clone. | unit 4; quiz 1 | practised |  |
| Worktrees share repository configuration unless `extensions.worktreeConfig` is enabled. | nothing | leave in the lesson |  |
| **O4. Inspect and restore a selected stash with untracked and staged work, also after a conflict** | unit 3 | **partly practised** | |
| A plain `git stash push` leaves new untracked files in the directory; `-u` saves and removes them too. | lab | **unit missing** | `what-a-stash-saves` |
| `-a` also stores ignored files in Git objects, which may include private settings. | nothing | leave in the lesson |  |
| Show the patch of the chosen entry, including untracked paths, before applying it. | lab | better in the lab |  |
| `stash@{0}` is always the newest entry, so numbers shift after a push, pop or drop; match entries by message. | lab | **unit missing** | `what-happens-to-the-entry` |
| `git stash apply` keeps the entry; `git stash pop` drops it once it applied cleanly. | lab | **unit missing** | `what-happens-to-the-entry` |
| When a pop conflicts, the entry stays on the stash list, so the work is not lost. | lab | **question missing** | unit 3 |
| A plain apply brings back file changes but not the staging; add `--index` to try to restore what was staged. | prediction; lab | **question missing** | unit 3 |
| After a failed replay, run `git stash branch` in a clean linked checkout to restore files and staging on the original base. | unit 3; quiz 3; lab | practised |  |
| **O5. Plan an interruption and verify hotfix and original edits stayed separate** | unit 1, 5 | **partly practised** | |
| Separate worktrees do not separate running apps: two test servers on one port still collide. | lab | leave in the lesson |  |
| `git show hotfix:release.env` reads the committed file from any checkout, unlike `cat`, which reads working files. | unit 5; lab | practised |  |
| Before resuming, check the original checkout with `git diff --cached` for staged edits and `git status --short` for untracked drafts. | lab | **question missing** | unit 5 |

## Module 6: The Digital Detective — Troubleshooting and Search

Pack `git-deep-dive-troubleshooting`: 4 units, 12 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Diagnose a regression boundary with git bisect run and a deterministic classifier** | unit 1 | **partly practised** | |
| After a finished search `HEAD` may sit on a good commit; the printed first bad commit and `refs/bisect/bad` name the boundary. | lab | **unit missing** | `read-the-bisect-result` |
| A skipped revision next to the transition leaves several possible first bad commits; report all of them. | prediction; lab | **unit missing** | `skip-leaves-candidates` |
| `git bisect start --first-parent` keeps the search on the integration branch's own history. | nothing | leave in the lesson |  |
| Retest the reported boundary and its parent with the original test before describing the transition. | lab | better in the lab |  |
| Preflight the same classifier on both anchors: it must pass the good one and fail the bad one. | quiz 4; lab | **unit missing** | `constant-test-changing-input` |
| The classifier must read the selected checkout's own artifact, not a cached file or an unrelated live endpoint. | quiz 4; lab | **unit missing** | `constant-test-changing-input` |
| Keep the classifier outside the repository so historical checkouts cannot replace it. | lab | **unit missing** | `constant-test-changing-input` |
| Return `1` for a confirmed target failure and `125` for a revision that cannot run the target test. | unit 1; quiz 1; lab | practised |  |
| Abort with `128` or higher when the environment breaks for the whole run, or pass through a signal status such as `130`. | quiz 1; lab | **question missing** | unit 1 |
| Status `126` and `127` count as bad unless a known-good revision gives the same status. | nothing | leave in the lesson |  |
| **O2. Evaluate git blame attribution across whitespace rewrites, renames and copies** | unit 2 | **partly practised** | |
| Use `git blame -w` to look past a commit that only re-indented the line. | unit 2; prediction; lab | practised |  |
| Use `git blame -C -C` when the line was copied from another file as its own file was created. | prediction; lab | **unit missing** | `trace-a-copied-line` |
| A short copied line can fall below the copy threshold, so blame still names the copy commit. | nothing | **unit missing** | `trace-a-copied-line` |
| Blame follows a whole-file rename, so unchanged lines keep their older commit; `git log --follow` shows history across the move. | quiz 3 | **unit missing** | `follow-a-rename` |
| For a known formatter commit that changed more than whitespace, use `--ignore-rev` and check the earlier attribution against its patch. | lab | **unit missing** | `ignore-a-formatter-commit` |
| A missing file in `blame.ignoreRevsFile` makes blame fail. | nothing | leave in the lesson |  |
| **O3. Choose between diff search, snapshot search and filtered history** | unit 3 | **partly practised** | |
| `-S` selects changes in a string's count; `-G` selects changed lines matching a pattern, so only `-G` finds an edited value. | unit 3; prediction; lab | practised |  |
| To learn when a setting disappeared, use `-S` on history: it finds the adding and the removing commit though the tip has neither. | lab | **question missing** | unit 3 |
| A default pickaxe query omits merge diffs; `--diff-merges=first-parent` can find a setting added in a merge resolution. | quiz 2 | **unit missing** | `change-made-in-a-merge` |
| An empty search rules out only what was searched: the default start is `HEAD`, one tree, one path or the current subdirectory. | lab | **unit missing** | `empty-result-has-a-scope` |
| To check a release for text, give `git grep` the tag; without a tree it reads tracked working-tree files. | quiz 5; lab | **question missing** | unit 3 |
| `--and` needs both patterns on one line; `--all-match -l` needs them somewhere in one file. | nothing | leave in the lesson |  |
| **O4. Design an audit trail for a manifest path to compare with deployment records** | unit 4 | **partly practised** | |
| Log date limits read the committer date, not the author date shown by default. | unit 4; quiz 6; lab | practised |  |
| `--since` can stop at the first older commit, while `--since-as-filter` checks the whole range. | lab | **unit missing** | `since-stops-early` |
| To audit what reached a release branch, compare each merge with its first parent; topic commits carry earlier dates. | lab | **unit missing** | `audit-what-was-integrated` |
| Compose an audit query from range, author, path, UTC bounds, both dates and `--name-status`. | lab | better in the lab |  |
| A patch in Git does not show what ran: link it to an incident only through the deployed revision and rendered configuration. | quiz 7; lab | **unit missing** | `history-is-not-deployment` |
| Literal commas in a log format do not escape commas inside names or subjects. | nothing | leave in the lesson |  |
| **O5. Save a reproducible investigation record** | no unit | **no unit question** | |
| Save the bisect log before `git bisect reset`; to undo a wrong mark, edit a copy, reset and replay it. | lab | **unit missing** | `save-then-replay-the-log` |
| Record anchors, commands, statuses, range, path, time zone and boundary so another person can repeat the investigation. | lab | better in the lab |  |

## Module 7: Professional Collaboration — Remotes and PRs

Pack `git-deep-dive-remotes-prs`: 5 units, 6 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Diagnose differences between a local branch, its remote-tracking branch and the remote's real branch** | unit 1, 2 | **partly practised** | |
| `origin/main` and `git status` show your last record of the remote; `git ls-remote` asks the remote for its tip now. | unit 1; quiz 1; prediction; lab | practised |  |
| A local commit moves only your branch; `origin/main` moves on a fetch or an accepted push. | prediction | leave in the lesson |  |
| The fetch refspec maps `refs/heads/*` on the remote to `refs/remotes/origin/*`; `+` allows non-fast-forward updates. | nothing | leave in the lesson |  |
| `git fetch --prune` also removes tracking refs for branches deleted on the remote. | nothing | leave in the lesson |  |
| `git fetch` leaves the working tree alone; merge, rebase and pull are the commands that change files. | prediction | leave in the lesson |  |
| When both sides have new commits, rebase only commits nobody has built on; otherwise merge; fast-forward cannot join them. | quiz 2 | **unit missing** | `choose-how-to-integrate` (same idea as in another lesson of this track) |
| With no method configured, `git pull` on a diverged branch fails instead of creating a merge commit. | quiz 2 | leave in the lesson |  |
| **O2. Implement a fork-and-pull workflow with origin and upstream** | unit 2 | **practised** | |
| `origin` is your fork, where you push; `upstream` is the project, where you usually cannot push. | prediction; lab | leave in the lesson |  |
| Sync a fork by fetching `upstream`, fast-forwarding `main`, checking for local-only commits and pushing to `origin`. | lab | better in the lab |  |
| `--ff-only` can say "Already up to date" while `main` has your stray commit; `upstream/main..main` lists it before you push. | unit 2; lab | practised |  |
| GitHub branch protection blocks force pushes and deletion by default and can require reviews, checks or signatures. | lab | leave in the lesson |  |
| **O3. Decide when to replace a pushed branch with an explicit lease, and recover from a refusal** | unit 3 | **partly practised** | |
| Push normally when the remote tip is an ancestor of yours; after an amend or rebase use an explicit lease, never `--force`. | lab | **unit missing** | `choose-the-push-form` |
| With `--force-with-lease=<ref>:<expect>` Git updates the branch only if the server's tip equals the value you saved. | unit 3; quiz 3; prediction; lab | practised |  |
| A lease without a value trusts your remote-tracking branch, so a background fetch can let it overwrite commits you never saw. | prediction; lab | **question missing** | unit 3 |
| After a `stale info` refusal: fetch, save the new tip, inspect it, bring in missing commits, then retry with that tip. | quiz 3; lab | **unit missing** | `recover-from-a-refused-lease` |
| A lease does not check that your branch keeps the saved tip's commits; `HEAD..$expected` lists those you would drop. | quiz 3; lab | **unit missing** | `recover-from-a-refused-lease` |
| `--force-if-includes` adds a check only to lease forms without an explicit value. | nothing | leave in the lesson |  |
| **O4. Split work into commits by path or hunk, and explain what a squash merge keeps and loses** | unit 4 | **partly practised** | |
| In `git add -p`, `y` stages the shown hunk and `n` leaves it in the file, so one file can feed two commits. | unit 4; quiz 4 | practised |  |
| To split one existing commit, undo it with its changes kept, then stage and commit each purpose by path or hunk. | quiz 4 | **unit missing** | `split-an-existing-commit` |
| A squash merge gives the base one commit for the whole pull request; its separate steps, authorship and revert units are lost. | quiz 4; lab | **unit missing** | `what-a-squash-keeps` |
| After a squash the branch tip is not in `main`'s history: `git branch -d` refuses, so compare files before using `-D`. | lab | **unit missing** | `what-a-squash-keeps` |
| GitHub's merge-commit method keeps all branch commits and rebase-and-merge adds them one by one. | nothing | leave in the lesson |  |
| **O5. Write Conventional Commits messages and SSH-signed commits that Git can verify** | unit 5 | **partly practised** | |
| `fix` signals patch and `feat` minor, but `!` or a `BREAKING CHANGE` footer signals major whatever the type. | unit 5; quiz 5; lab | practised |  |
| Types such as `chore` and `docs` have no implicit effect on the version. | quiz 5 | leave in the lesson |  |
| Author name and email come from anyone's own configuration; only a signature ties a commit to a key. | nothing | **unit missing** | `author-is-not-proof` |
| Local verification needs an allowed signers file that lists the principal and public key; signing settings alone are not enough. | quiz 6; lab | **unit missing** | `verify-needs-allowed-signers` |
| Configure `gpg.format`, `user.signingKey` and the signers file, sign with `-S`, and check `%G?`. | lab | better in the lab |  |
| A cherry-picked commit is a new commit, so it shows `N` unless you sign it. | lab | better in the lab |  |
| **Serves no stated outcome** | | | |
| `git range-diff` compares the old and new versions of a rewritten series. | nothing | leave in the lesson |  |

## Module 8: Efficiency at Scale — Sparse Checkout and LFS

Pack `git-deep-dive-scale`: 5 units, 8 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Implement a cone-mode sparse checkout while the repository keeps every path's history** | unit 1, 2 | **partly practised** | |
| Naming a directory in cone mode brings everything under it, the files directly in each parent directory and the top-level files. | unit 1; lab | practised |  |
| Changes to paths outside the cone still arrive in commits and merges, and `git commit -a` does not record hidden files as deleted. | quiz 3; prediction; lab | **unit missing** | `sparse-hides-not-removes` |
| Sparse checkout is not access control: anyone with the clone can read the hidden paths' files and history. | nothing | **unit missing** | `sparse-hides-not-removes` |
| Non-cone patterns make checkouts slower as patterns and paths grow, so give `set` and `add` directory names. | nothing | leave in the lesson |  |
| Start with `git clone --sparse`, then use `set`, `add`, `list` and `disable`. | lab | better in the lab |  |
| **O2. Compare shallow and partial clones for a job by the history it reads and its later fetches** | unit 2 | **partly practised** | |
| Sparse checkout limits the working tree, not the download: a full clone still transfers all contents and history. | unit 2 | practised |  |
| A job that reads history needs a blobless clone, which keeps all commits; a depth-one clone has only the newest commit. | unit 2; quiz 5; prediction; lab | practised |  |
| In a shallow clone `git blame` and merge-base results see only the fetched commits. | nothing | **question missing** | unit 2 |
| A partial clone fetches missing objects when a later command needs them, so the remote must stay reachable after the clone. | quiz 1; prediction; lab | **question missing** | unit 2 |
| For a job that reads only current files in one directory, combine a clone filter with a sparse checkout. | quiz 1 | **unit missing** | `combine-filter-and-sparse` |
| Git ignores a filter that the server does not support, and ignores `--depth` and `--filter` for a plain local path. | quiz 1; lab | leave in the lesson |  |
| `--depth` implies one branch, and `git fetch --unshallow` completes the history later. | nothing | leave in the lesson |  |
| **O3. Configure Git LFS tracking and explain what a clone needs to get real content** | unit 3 | **partly practised** | |
| With LFS, Git's history holds a small pointer with an object ID and size; the content goes to a separate LFS store. | prediction; lab | **unit missing** | `pointer-and-content` |
| A clone needs a Git LFS client to get the content; without one the file may hold pointer text. | nothing | **unit missing** | `pointer-and-content` |
| Commit `.gitattributes` with the first matching file; clones without the rule add such files as ordinary blobs. | lab | **unit missing** | `commit-the-tracking-rule` |
| A tracking rule affects files added from then on; earlier versions stay ordinary blobs that a full clone transfers. | unit 3; quiz 4 | practised |  |
| Converting pushed archives needs `git lfs migrate import` with a named ref or `--everything`, then a force-push of rewritten branches. | quiz 4 | **unit missing** | `convert-pushed-archives` |
| **O4. Evaluate submodules against subtrees** | unit 4 | **partly practised** | |
| Choose a subtree when every ordinary clone must contain the files, a submodule to keep them out of the parent. | unit 4; prediction; lab | practised |  |
| An empty submodule directory after a clone means it is not populated; run `git submodule update --init`. | quiz 2; prediction; lab | **question missing** | unit 4 |
| A submodule stays at the commit the parent records until someone records a new one, so name an owner for updates. | unit 4 | practised |  |
| If you push the parent but not the submodule's new commit, others cannot fetch it; `push.recurseSubmodules` checks this. | nothing | **unit missing** | `push-the-submodule-too` |
| `git subtree add --squash` imports one content commit plus a merge; `pull` and `push` exchange later changes. | lab | better in the lab |  |
| **O5. Diagnose a slow repository and choose between gc, commit-graph and scheduled maintenance** | unit 5 | **partly practised** | |
| Plain `git gc` packs loose objects and writes the commit-graph; `commit-graph write` does only the graph and `--aggressive` rarely pays. | unit 5; quiz 6; prediction; lab | practised |  |
| `git maintenance start` keeps a long-lived clone fast with small background tasks, instead of repeated full or aggressive `gc` runs. | quiz 6 | **unit missing** | `schedule-maintenance` |
| Name the slow command first: slow status points to the working tree, slow history walks to the commit-graph, slow job checkouts to clone shape. | lab | **unit missing** | `match-weight-to-tool` |
| `git count-objects -v` shows loose objects and packs before and after maintenance. | lab | better in the lab |  |
| The `prefetch` task downloads objects without moving your remote-tracking branches. | nothing | leave in the lesson |  |

## Module 9: Automation and Customization — Hooks and Rerere

Pack `git-deep-dive-hooks-rerere`: 5 units, 5 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Design a pre-commit hook that reads staged blobs and aborts the commit with a non-zero exit** | unit 1 | **partly practised** | |
| A client-side hook can be bypassed, so it does not replace review or a check on the remote. | nothing | **unit missing** | `no-verify-bypass` |
| `pre-commit` should read `git show :path`, the staged blob, because the working file can differ from what will be committed. | unit 1; prediction; lab | practised |  |
| Loop over staged paths from `git diff --cached` with `-z`, check each blob, collect errors and exit 1. | prediction; lab | better in the lab |  |
| **O2. Implement a commit-msg hook that checks the first line against a named subset** | unit 2 | **practised** | |
| Only `commit-msg` sees the finished message while Git can still stop the commit. | unit 2; lab | practised |  |
| The exercise pattern checks only the first line and a fixed type list; the specification allows other types and footers. | lab | leave in the lesson |  |
| **O3. Evaluate rerere: record a resolution, replay it and stage it yourself** | unit 3 | **partly practised** | |
| With `rerere.autoUpdate` unset, a replay writes the resolution to the working file and leaves the index unmerged. | unit 3; quiz 4; prediction; lab | practised |  |
| After a replay, check with `git diff` that the old choice still fits, then `git add`; `rerere.autoUpdate` would stage it without that review. | quiz 4; lab | **question missing** | unit 3 |
| Drop a wrong recorded resolution with `git rerere forget <path>` while that conflict is in progress, not afterwards. | quiz 5; lab | **unit missing** | `forget-a-wrong-resolution` |
| With rerere on, failed merges, merge commits and rebases record and replay resolutions without a separate command. | lab | better in the lab |  |
| An existing `rr-cache` directory enables rerere by default, and lines that look like conflict markers can stop recording. | nothing | leave in the lesson |  |
| `git rerere status`, `diff` and `gc`, and the exact message strings, are reference material. | lab | leave in the lesson |  |
| **O4. Compare the hooks directory, core.hooksPath, init.templateDir and git hook configuration** | unit 4 | **partly practised** | |
| `git -c core.hooksPath=/dev/null` disables all hooks for one command. | quiz 6; prediction; lab | leave in the lesson |  |
| `core.hooksPath` replaces `$GIT_DIR/hooks`, so a local executable hook with the same name does not run. | unit 4; lab | practised |  |
| `init.templateDir` copies hooks only when `git init` runs; existing repositories need `core.hooksPath` or another `git init`. | quiz 6; prediction; lab | **unit missing** | `template-or-shared-directory` |
| Commands configured with `hook.<name>` run in the order found, and the script in the hooks directory still runs, last. | quiz 6 | **unit missing** | `configured-hooks-run-too` |
| Do not point a hooks path or template at a directory you do not trust, because Git runs what it finds there. | lab | leave in the lesson |  |
| **O5. Diagnose a hook that did not run, or ran with an unexpected result** | unit 1, 2, 4, 5 | **partly practised** | |
| A hook runs from the working tree root, or from `$GIT_DIR` for bare repositories and push-receive hooks, not from your current directory. | lab | **unit missing** | `hook-surroundings` |
| Git exports `GIT_DIR` to a hook, so Git commands aimed at another repository still act on this one until you clear it. | nothing | **unit missing** | `hook-surroundings` |
| `git commit --no-verify` skips `pre-commit` and `commit-msg` but not `prepare-commit-msg`, so its success says nothing about those checks. | quiz 1, 2; lab | **unit missing** | `no-verify-bypass` |
| A failing `post-commit` cannot reject anything: the commit already exists. | unit 2; lab | practised |  |
| Git silently ignores a hook without the executable bit, so a successful commit is no verdict from the script. | unit 5; quiz 2; lab | practised |  |
| The file must be named exactly after the event in the active hooks directory; `pre-commit.bak` or `.sample` never runs. | quiz 2; lab | **question missing** | unit 5 |
| **Serves no stated outcome** | | | |
| `pre-push` can reject a push from the client; it reads one line per ref on standard input. | nothing | leave in the lesson |  |
| In the receiving repository a failing `pre-receive` blocks every ref, while a failing `update` blocks only its own ref. | quiz 3 | leave in the lesson |  |
| After a conflicted merge, `pre-commit` runs on the resolving commit and `pre-merge-commit` does not. | nothing | leave in the lesson |  |
| Aliases, `git reset --soft`, global config paths and the default branch name. | lab | leave in the lesson |  |

## Module 10: Bridge to GitOps — The Infrastructure Source

Pack `git-deep-dive-gitops-bridge`: 4 units, 11 missing.

| Outcome or idea | Practised in | Rating | Unit |
|---|---|---|---|
| **O1. Design an infrastructure repository with a Kustomize base and overlays, and render before deploying** | unit 1 | **partly practised** | |
| A setting for one environment goes into that overlay's patch, not into the base or a copied Deployment. | unit 1; quiz 2; lab | practised |  |
| A rendered overlay has the patch's values for the fields it sets and the base's values for all others. | prediction; lab | **question missing** | unit 1 |
| Write a base and overlays and check each with `kubectl kustomize <dir>`. | lab | better in the lab |  |
| Keep environments as overlay directories on one branch, not as one long-lived branch per environment. | nothing | **unit missing** | `directories-not-branches` |
| Keep manifests in a repository separate from application source, for its own access, a clean history and no CI build loop. | nothing | **unit missing** | `separate-config-repository` |
| **O2. Implement tag-based promotion and cut hotfixes from the deployed tag** | unit 2 | **partly practised** | |
| An application that tracks a branch follows each new commit; one that tracks a tag stays there, which suits production. | lab | **unit missing** | `choose-the-tracked-revision` |
| Pushing a release tag deploys nothing: promotion happens when production's `targetRevision` changes to it. | lab | **question missing** | unit 2 |
| Cut a hotfix from the deployed tag; a new tag on `main` would also release its unvalidated changes. | unit 2; prediction; lab | practised |  |
| Never move a pushed release tag; give the fix a new tag name. | unit 2; quiz 3 | practised |  |
| Roll back by setting `targetRevision` in Git to the earlier tag, not by using the controller's rollback or moving a tag. | quiz 3 | **unit missing** | `roll-back-in-git` |
| Semantic Versioning in release tags lets reviewers read the risk of a change. | nothing | leave in the lesson |  |
| Application manifests can live in Git too, through a parent application that only admins may change. | nothing | leave in the lesson |  |
| Deploying `latest` makes it hard to tell which version runs and to roll back. | nothing | leave in the lesson |  |
| **O3. Diagnose why a live object differs from the repository** | unit 4 | **partly practised** | |
| A manual change to the cluster stays under a push pipeline; Argo CD's automated sync reverts it only with `selfHeal` on. | prediction | **unit missing** | `prune-and-self-heal` |
| Automated sync does not delete resources removed from Git unless `prune` is on; pruning and self-healing are separate settings. | nothing | **unit missing** | `prune-and-self-heal` |
| After a manual live change, commit the intended state to Git or let the controller restore what Git declares. | nothing | **unit missing** | `prune-and-self-heal` |
| A new image in the registry changes nothing until a commit in the tracked revision names it. | unit 4; quiz 1 | practised |  |
| When a live object is stale, first check which revision the controller tracks and whether it contains your change. | unit 4; quiz 4 | practised |  |
| Then render the overlay at that revision, read the controller's own status, and compare the live object last. | quiz 4 | **question missing** | unit 4 |
| Sync status compares live with Git and health says whether the application runs; `OutOfSync` can also appear right after a good sync. | nothing | **unit missing** | `sync-status-is-not-health` |
| When an HPA owns the replica count, remove `spec.replicas` from the manifest, or each apply resets it. | quiz 5 | **unit missing** | `field-owned-by-another-controller` |
| Ignoring a field in the diff does not stop a sync from overwriting it; the sync must respect the ignore rule too. | quiz 5 | **unit missing** | `field-owned-by-another-controller` |
| Argo CD does not retry a failed automatic sync of the same commit and parameters unless a retry policy is set. | nothing | leave in the lesson |  |
| **O4. Evaluate reviews, code owners, protection and signatures as controls, and sign and verify a release tag** | unit 3 | **partly practised** | |
| In GitOps the CI job changes Git and the controller applies, so CI must not keep cluster credentials. | nothing | **unit missing** | `ci-without-cluster-access` |
| Required review stops unapproved merges; a signature shows which trusted key signed; choose the control by the risk. | quiz 6; lab | **unit missing** | `match-control-to-risk` |
| Review rules have gaps: admin bypass, approvals that outlive new commits and an unowned `CODEOWNERS` file. | quiz 6 | **unit missing** | `close-the-review-gaps` |
| Branch protection does not cover tags, so a tag that production tracks needs its own rule, and none checks that it names a reviewed commit. | quiz 6 | **unit missing** | `protect-the-release-tag` |
| The author line can be set to anyone; only a passing check against your allowed signers shows that a trusted key signed. | unit 3; lab | practised |  |
| Create a key and an allowed signers file, sign a tag with `git tag -s` and verify it with `git tag -v`. | lab | better in the lab |  |
| `commit.gpgSign` signs commits but not tags. | nothing | leave in the lesson |  |
| **Serves no stated outcome** | | | |
| The four OpenGitOps principles: declarative, versioned and immutable, pulled automatically, continuously reconciled. | nothing | leave in the lesson |  |
| Base64 in a Secret manifest is not encryption, so commit only encrypted values. | nothing | leave in the lesson |  |
| Releases, maturity levels and default polling intervals of Argo CD and Flux. | nothing | leave in the lesson |  |
