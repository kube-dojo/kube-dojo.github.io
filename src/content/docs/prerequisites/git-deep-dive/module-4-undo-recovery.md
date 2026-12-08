---
title: "Module 4: The Safety Net — Undo and Recovery"
slug: prerequisites/git-deep-dive/module-4-undo-recovery
sidebar:
  order: 4
revision_pending: false
---

> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 100–130 minutes (planning estimate for reading, practice and quiz)
>
> **Prerequisites**: [Module 3: History as a Choice — Interactive Rebasing](../module-3-interactive-rebasing/). You should be able to stage a file, make a commit, switch branches and read `git log --oneline`.

---

## What You'll Be Able to Do

- Choose `git reset --soft`, `--mixed` or `--hard` by predicting what each mode leaves in the working tree and the index.
- Recover commits after an accidental hard reset by reading the reflog and preserving the old tip on a branch.
- Choose `git revert` or `git reset` based on whether a commit has been shared, including the mainline choice for a merge.
- Restore one file from the index or from a commit with `git restore`, and recognize the equivalent `git checkout` path form.
- Copy selected commits to another branch with `git cherry-pick` in dependency order.

## Why This Module Matters

**Hypothetical scenario.** An engineer meant to unstage one file before lunch. Instead they ran `git reset --hard HEAD~3` on a feature branch. Three commits vanished from `git log`, and a new configuration file disappeared from disk. A teammate asks two questions: can the commits be recovered, and should the fix rewrite the branch or add a new commit?

Answering both questions starts with knowing what each command changes. Git's own overview separates three similarly named commands. `git revert` makes a new commit that reverts the changes made by other commits. `git restore` restores files in the working tree from the index or another commit and does not update your branch. `git reset` updates your branch by moving its tip, and it can also restore the index. [Reset, restore and revert](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git.adoc)

Git 2.56.1 is the reference release for the commands and defaults described here.

**Lesson advice.** Try a destructive command such as `git reset --hard`, which can discard uncommitted work, only in a throwaway repository that holds no work you need.

## 1. The Three Trees and `git reset`

Pro Git explains reset through three collections of files that Git manages. `HEAD` is the last commit snapshot and the next parent. The index is the proposed next commit snapshot. The working directory is a sandbox where you try changes before you stage and commit them. [Reset Demystified](https://git-scm.com/book/en/v2/Git-Tools-Reset-Demystified)

```mermaid
graph LR
    WD["Working directory<br>(sandbox)"] -- "git add" --> SA["Index<br>(proposed next commit)"]
    SA -- "git commit" --> HEAD["HEAD<br>(last commit, next parent)"]

    Hard["--hard: move the branch, then update<br>the index and working tree"] -.-> WD
    Mixed["--mixed: move the branch,<br>then update the index"] -.-> SA
    Soft["--soft: move the branch only"] -.-> HEAD
```

`git reset <mode> <commit>` sets the current branch head to the named commit. Depending on the mode, it also updates the index, the working directory or both. Before it moves the branch, Git sets `ORIG_HEAD` to the old tip. The default mode is `--mixed`. [Git 2.56.1: reset](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-reset.adoc)

| Mode | Branch tip | Index | Working tree |
| --- | --- | --- | --- |
| `--soft` | Moves to the target | Unchanged | Unchanged |
| `--mixed` (default) | Moves to the target | Updated to match the target, so nothing is staged | Unchanged |
| `--hard` | Moves to the target | Updated to match the target | Tracked files overwritten to match the target; tracked files absent from the target are removed; untracked files may be overwritten |

**Soft reset.** `git reset --soft HEAD~1` leaves the index unchanged. If nothing was staged before the reset, the index matched the last commit, so the changes that commit introduced now show as staged against the new tip. The reset manual gives a related example: with no staged changes, `git reset --soft HEAD~5` followed by `git commit` combines the last five commits into one. [Git 2.56.1: reset](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-reset.adoc)

```bash
# Illustrative: uncommit the last commit and keep its changes staged
git reset --soft HEAD~1
git add configmap.yaml
git commit -m "Deploy backend with its configuration"
```

**Pause and predict:** Your last commit changed some files, and nothing is staged now. You run `git reset --soft HEAD~1` and then `git commit -m "Same thing"`. How does the new commit compare with the one you removed?

<details>
<summary>Check your prediction</summary>

It records the same tree. With nothing staged, the index matched the removed commit, and the soft reset left the index unchanged. Its commit ID differs whenever any commit metadata differs, such as the message or the commit timestamp. A commit object stores its tree, parent, author, committer and message, so a change to any of them produces a different object. [Git objects](https://git-scm.com/book/en/v2/Git-Internals-Git-Objects)

</details>

**Mixed reset.** `git reset HEAD~1` is the same as `git reset --mixed HEAD~1`. It moves the branch and updates the index to the target, so nothing is staged. The working tree keeps your files. Suppose they still hold the versions the removed commit recorded. Files that the commit modified then show as unstaged modifications. Files that it added are no longer in the index, so they become untracked: `git status` lists them unless an ignore rule matches them, and `git add --force` stages a file that an ignore rule matches. You can then stage and commit the changes in smaller groups. [Git 2.56.1: reset](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-reset.adoc) · [Git 2.56.1: status](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-status.adoc) · [Git 2.56.1: add](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-add.adoc)

```bash
# Illustrative: split one commit into two
git reset HEAD~1
git add deployment.yaml
git commit -m "Configure backend deployment"
git add configmap.yaml
git commit -m "Add backend configuration"
```

**Hard reset.** `git reset --hard <commit>` overwrites tracked files and directories with the version from the target commit. Tracked files that do not exist in the target are removed. Untracked files can also be overwritten. The revert manual warns that this alternative discards uncommitted changes in your working directory. [Git 2.56.1: reset](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-reset.adoc) · [Git 2.56.1: revert](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-revert.adoc)

**Lesson advice.** Before a hard reset, run `git status` and `git diff`; `git status --ignored` also lists files that an ignore rule matches. Keep valuable tracked and untracked work with `git stash --include-untracked` or a commit on a branch. `--include-untracked` skips ignored files, so save a valuable ignored file with `git stash --all` or copy it outside the working tree first. [Git 2.56.1: stash](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-stash.adoc) · [Git 2.56.1: status](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-status.adoc)

## 2. `git reflog`: Finding Where a Branch Used to Point

A reset moves a branch reference. The commits it moved away from are no longer in `git log` for that branch, but the commit objects stay in the repository until garbage collection prunes unreachable objects. `git gc` keeps objects that reflogs still reference. [Git 2.56.1: gc](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-gc.adoc)

A reflog records when the tip of a branch or another reference was updated in the local repository. The `HEAD` reflog also records branch switching. In a repository with a working directory, Git keeps reflogs by default through `core.logAllRefUpdates`. `git reflog` shows the `HEAD` reflog by default, and `HEAD@{2}` means where `HEAD` was two moves ago. [Git 2.56.1: reflog](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-reflog.adoc) · [Git 2.56.1: core configuration](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/config/core.adoc)

```text
Illustrative reflog after a hard reset (placeholders for IDs):
<id-1> HEAD@{0}: reset: moving to HEAD~3
<id-2> HEAD@{1}: commit: Set HPA CPU threshold
<id-3> HEAD@{2}: commit: Add HPA manifest
<id-4> HEAD@{3}: commit: Increase replicas to 3
```

Read `HEAD@{0}` as the newest entry. Each larger number is one earlier position. The ID on each line is the commit `HEAD` pointed to after that move. In the example, `HEAD@{1}` is the tip just before the reset. Git writes `reset: moving to <target>` for a reset, `checkout: moving from <old> to <new>` when `HEAD` switches branches, and starts a commit entry with `commit`. [Git 2.56.1: reset source](https://raw.githubusercontent.com/git/git/v2.56.1/builtin/reset.c) · [Git 2.56.1: checkout source](https://raw.githubusercontent.com/git/git/v2.56.1/builtin/checkout.c) · [Git 2.56.1: commit source](https://raw.githubusercontent.com/git/git/v2.56.1/builtin/commit.c)

You have three ways to use the old tip. You can reset the current branch back to it. You can create a new branch at it with `git branch <name> <commit>`, which leaves the current branch where it is. Or you can apply one lost commit to the current branch with `git cherry-pick`, which records a new commit. [Git 2.56.1: branch](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-branch.adoc) · [Git 2.56.1: cherry-pick](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-cherry-pick.adoc)

```bash
# Illustrative: preserve the old tip first, then move the branch back to it
git reflog -4
git branch rescue/scaling 'HEAD@{1}'
git log --oneline -3 rescue/scaling
git reset --hard rescue/scaling
```

**Lesson advice.** When you notice a destructive mistake, stop making changes and read the reflog. Create a rescue branch at the commit you want before any further repair. The branch keeps the commit reachable while you inspect it, and a reflog entry can expire.

**Pause and predict:** After `git reset --hard rescue/scaling`, what does the top line of `git reflog` record?

<details>
<summary>Check your prediction</summary>

A new `HEAD@{0}` entry with the message `reset: moving to rescue/scaling`. The earlier entries move down by one position. The reflog adds the recovery as another move rather than removing the mistake.

</details>

Reflogs have limits. `git gc` prunes old reflog entries: `git reflog expire` removes entries older than `gc.reflogExpire` (default 90 days). It removes entries that are not reachable from the current tip sooner, after `gc.reflogExpireUnreachable` (default 30 days). When `git gc` prunes, it keeps unreachable objects newer than the `gc.pruneExpire` grace period, two weeks by default. Deleting a branch with `git branch -d` or `-D` also deletes that branch's reflog, although the `HEAD` reflog can still list commits you made while on it. [Git 2.56.1: gc configuration](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/config/gc.adoc) · [Git 2.56.1: branch](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-branch.adoc)

## 3. `git revert`: A New Commit That Undoes Another

`git reset` changes which commit a branch points to, so it changes the branch's history. The rebase manual warns that rewriting a branch that others have based work on forces everyone downstream to fix their history by hand. `git revert` instead records a new commit that reverses the changes an earlier commit introduced. It undoes the data but not the history: the original commit stays, and the branch moves forward. It requires a clean working tree. [Git 2.56.1: revert](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-revert.adoc) · [Reset, restore and revert](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git.adoc) · [Git 2.56.1: rebase](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-rebase.adoc) · [Git faulty merge guide](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/howto/revert-a-faulty-merge.adoc)

```mermaid
graph LR
    A["Commit A<br>Add Deployment"] --> B["Commit B (bad)<br>Change ingress"]
    B --> C["Commit C<br>Revert of B"]
```

```bash
# Illustrative: reverse one published commit
git revert <bad-commit>
```

By default, a new revert commit gets the subject `Revert "<original subject>"`, and its message body names the reverted commit in a line that starts `This reverts commit`. One case differs: when the original subject starts with `Revert "` but not with `Revert "Revert "`, the new subject starts with `Reapply "` instead. The revert manual recommends adding an explanation of why you reverted. If later commits changed the same lines, the revert can stop with conflicts. You resolve and stage them, then run `git revert --continue`, or run `git revert --abort` to return to the state before the operation. [Git 2.56.1: revert](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-revert.adoc) · [Git 2.56.1: sequencer options](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/sequencer.adoc) · [Git 2.56.1: sequencer source](https://raw.githubusercontent.com/git/git/v2.56.1/sequencer.c)

**Lesson advice.** Use `git revert` for a commit that others have fetched or that a shared branch contains. Keep `git reset` for local commits nobody else has. Before either command, start from a clean working tree.

**Pause and predict:** You run `git revert <bad-commit>` on `main`. What will `git log --oneline` show at the top?

<details>
<summary>Check your prediction</summary>

A new commit whose subject starts with `Revert "` and the bad commit's subject. If the bad commit was itself a revert, the subject can start with `Reapply "` instead. The bad commit stays below it. The branch has moved forward by one commit instead of backward.

</details>

**Reverting a merge.** A merge commit has more than one parent, so Git cannot know which side to keep. `git revert -m <parent-number> <merge>` names the mainline parent, counted from 1, and reverses the change relative to that parent. When you run `git merge topic`, the first parent of the new merge commit is the previous `HEAD` and the second is the tip of the merged branch. `<merge>^1` and `<merge>^2` name those parents. [Git 2.56.1: revert](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-revert.adoc) · [Pro Git: Advanced Merging](https://git-scm.com/book/en/v2/Git-Tools-Advanced-Merging) · [Git 2.56.1: revisions](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/revisions.adoc)

```bash
# Illustrative: check both parents, then keep parent 1
git log --oneline -1 '<merge>^1'
git log --oneline -1 '<merge>^2'
git revert -m 1 <merge>
```

Reverting a merge declares that you will never want the tree changes the merge brought in. Later merges only bring in changes from commits that are not ancestors of the reverted merge. Merging the same unchanged branch again therefore adds nothing. To bring the work back, the faulty-merge guide describes reverting the revert. [Git 2.56.1: revert](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-revert.adoc) · [Git faulty merge guide](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/howto/revert-a-faulty-merge.adoc)

## 4. File-Level Recovery: `git restore` and `git checkout`

`git restore` restores paths in the working tree from a source without moving the branch. Without options it restores the working tree from the index. With `--staged` it restores the index, from `HEAD` by default. `--source=<tree>` names another source, such as a commit. If a path is tracked but does not exist in the source, restore removes it to match. [Git 2.56.1: restore](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-restore.adoc)

Consider one file in three versions: `HEAD` has `replicas: 1`, the index has a staged `replicas: 2`, and the working tree has an unstaged `replicas: 3`.

| Command | Index afterward | Working tree afterward |
| --- | --- | --- |
| `git restore statefulset.yaml` | `replicas: 2` | `replicas: 2` (copied from the index) |
| `git restore --source=HEAD statefulset.yaml` | `replicas: 2` | `replicas: 1` |
| `git restore --staged statefulset.yaml` | `replicas: 1` (copied from `HEAD`) | `replicas: 3` |
| `git checkout HEAD -- statefulset.yaml` | `replicas: 1` | `replicas: 1` |

The `git checkout <tree-ish> -- <pathspec>` form replaces the files with the version from the given commit and also adds them to the index. Without a commit, `git checkout -- <pathspec>` copies from the index. Git treats an ambiguous argument as a branch or commit, and `--` marks the following arguments as paths. [Git 2.56.1: checkout](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-checkout.adoc)

**Pause and predict:** Starting from the three versions above, you run `git restore --source=HEAD statefulset.yaml` and then `git commit -m "Reset replicas"`. Which replica count does the new commit record?

<details>
<summary>Check your prediction</summary>

`replicas: 2`. A commit records the current contents of the index, and restoring from `HEAD` changed only the working tree. The working file still says `replicas: 1`, so `git status` would then show it as modified against the new commit. [Git 2.56.1: commit](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-commit.adoc) · [Git 2.56.1: restore](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-restore.adoc)

</details>

**Recovering a deleted file.** `git log -- <path>` lists commits that changed a path even after the file is gone from the current snapshot, and `--name-status` shows `D` for a deletion. `<commit>^` names the commit's first parent, and `<commit>:<path>` names a file as it was in that commit. [Git 2.56.1: log](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-log.adoc) · [Git 2.56.1: diff options](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/diff-options.adoc) · [Git 2.56.1: revisions](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/revisions.adoc)

```bash
# Illustrative: find the deleting commit, inspect the parent's copy, restore it
git log --oneline --name-status -- dashboard.json
git show <deleting-commit>^:dashboard.json
git restore --source=<deleting-commit>^ dashboard.json
```

Without `--staged`, that restore writes only the working tree, so the recovered file is not staged until you `git add` it. [Git 2.56.1: restore](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-restore.adoc)

**Lesson advice.** Say the source and the destination before you run a file-level command, for example "restore `statefulset.yaml` from `HEAD` into the working tree." If you cannot, inspect `git status`, `git diff` and `git diff --staged` first.

## 5. `git cherry-pick`: Copying Selected Commits

`git cherry-pick <commit>` applies the change an existing commit introduces and records a new commit on the current branch. It requires a clean working tree. Given several commits, it applies them one at a time and records a new commit for each one it applies. When the current branch tip is not the original commit's parent, as in the diagram below, the new commit has a different parent from the original, so it is a different commit object with a different ID. [Git 2.56.1: cherry-pick](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-cherry-pick.adoc) · [Git objects](https://git-scm.com/book/en/v2/Git-Internals-Git-Objects)

```mermaid
graph LR
    subgraph feature-x[Branch: feature-x]
        A["A"] --> B["B"]
        B --> C["C (security fix)"]
    end

    subgraph main[Branch: main]
        D["D"] --> E["E"]
        E --> C_prime["C' (same change, new commit)"]
    end

    C -. "cherry-pick C" .-> C_prime
```

```bash
# Illustrative: copy one fix from feature-x onto main
git switch main
git cherry-pick <fix-commit>
```

When a change does not apply cleanly, cherry-pick stops. The branch stays at the last commit it made, `CHERRY_PICK_HEAD` names the commit being applied, and clean paths are updated. For each conflicting path, the index records up to three versions. Where text edits conflict, Git can show the conflicting area in the working tree file between conflict markers; other unmerged paths, such as binary files and file deletions, can have no markers. You resolve and stage the files, then run `git cherry-pick --continue`. `git cherry-pick --abort` returns to the state before the operation. If a commit that changes files applies cleanly but leaves the current branch's files unchanged, the pick stops by default so you can examine it. [Git 2.56.1: cherry-pick](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-cherry-pick.adoc) · [Git 2.56.1: sequencer options](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/sequencer.adoc) · [Git 2.56.1: merge](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-merge.adoc) · [Git 2.56.1: add](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-add.adoc)

```bash
# Illustrative: after resolving a conflict in deployment.yaml
git add deployment.yaml
git cherry-pick --continue
```

**Lesson advice.** When you need several commits, apply each one after the commits it builds on. Cherry-pick applies the change each commit introduces relative to its parent, so a later commit can modify a file that only an earlier commit adds. `git log --oneline --topo-order --reverse <target>..<source>` lists the source branch's commits that the target lacks, with no commit shown before its parents. Before copying, `git log --oneline --left-right --cherry-mark <target>...<source>` marks commits that already have an equivalent change on the other side with `=`. [Git 2.56.1: log](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-log.adoc) · [Git 2.56.1: revision list options](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/rev-list-options.adoc) · [Git 2.56.1: revisions](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/revisions.adoc)

**Pause and predict:** A clean cherry-pick of one commit from `feature-x` onto `main` finishes. What does `git log --oneline -3` on `main` show?

<details>
<summary>Check your prediction</summary>

The new commit appears first, with its abbreviated ID and the picked commit's title line, then the two commits that were already at the top of `main`. None of the other `feature-x` commits appear, because cherry-pick copies only the changes of the commits you name.

</details>

## Decision Framework

**Lesson advice.** Classify the problem before you choose a command. The tree below summarizes the choices from sections 1 to 5.

```text
Need to undo or recover?
|
+-- Only one file or its staged state is wrong?
|   +-- git restore (or git checkout <commit> -- <path>)
|
+-- The bad commit is already shared?
|   +-- git revert (with -m <parent> for a merge)
|
+-- Committed work disappeared locally?
|   +-- git reflog, then a rescue branch; reset or cherry-pick from it
|
+-- The last local commit is shaped wrong?
|   +-- Keep the staged snapshot: git reset --soft
|   +-- Keep the files, unstage them: git reset --mixed
|   +-- Discard tracked changes too: git reset --hard, after inspection
|
+-- One commit belongs on another branch?
    +-- git cherry-pick on the target branch, oldest commit first
```

**Lesson advice.** For shared incident work, write down the command and the reason before running it, such as "shared `main`: revert the bad ingress commit, do not reset." The note lets the team check the choice before history changes.

## Did You Know?

1. **One restore can fix both places.** `git restore --staged --worktree <path>` restores the index and the working tree together. With `--staged` and no `--source`, the content comes from `HEAD`. [Git 2.56.1: restore](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-restore.adoc)
2. **Stash can take untracked files too.** `git stash --include-untracked` (`-u`) also stashes untracked files and then cleans them from the working tree. Files that an ignore rule matches need `--all` instead. [Git 2.56.1: stash](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-stash.adoc)
3. **Repeated reverts get long subjects.** Reverting a revert produces a subject starting `Reapply "`, and repeating the cycle nests the quotes. The revert manual suggests rewording such subjects. [Git 2.56.1: revert](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-revert.adoc)
4. **`git reset <path>` is the opposite of `git add <path>`.** It updates only the index and is equivalent to `git restore --staged <path>`. [Git 2.56.1: reset](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-reset.adoc)
5. **A cherry-pick can say where it came from.** `git cherry-pick -x` appends a line `(cherry picked from commit ...)` to the message, for picks without conflicts. The manual suggests it when picking between two public branches, not from a private branch. [Git 2.56.1: cherry-pick](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-cherry-pick.adoc)

## Common Mistakes

| Mistake | What happens | Lesson advice |
| --- | --- | --- |
| Running `git reset --hard` to "clean up" uncommitted work | Uncommitted changes to tracked files are discarded, and untracked files can be overwritten. | Inspect `git status`, `git status --ignored` and `git diff` first. Keep work with `git stash --include-untracked` or a commit, and use `git stash --all` for a valuable ignored file. |
| Resetting a branch that others have based work on | Rewriting it forces them to fix their history by hand. | Use `git revert` on shared branches. |
| Assuming a deleted branch is gone | `git branch -D` deletes the branch and its reflog, but the `HEAD` reflog can still list its commits. | Search `git reflog` for the old tip and recreate the branch with `git branch <name> <commit>`. |
| Cherry-picking a change the target already made in another commit | If the commit applies cleanly and leaves the files unchanged, the pick stops by default. | Compare first with `git log --left-right --cherry-mark <target>...<source>`. |
| Treating the reflog as a backup | A reflog records updates in the local repository, and its entries expire. | Commit the work you need to keep and push it to a remote repository; a push sends commits, not uncommitted or untracked files. |
| Running `git checkout <name>` to restore a file | When the name is ambiguous, Git treats it as a branch or commit. | Use `git restore`, or put `--` before the path. |
| Running `git revert -m 1` without checking parents | The command reverses the change relative to the parent you name. | Inspect `<merge>^1` and `<merge>^2` before choosing. |

## Quiz

<details>
<summary>Question 1: You committed three files but forgot a ConfigMap that belongs in the same commit. You want to keep the three files staged, add the ConfigMap and commit again. Which reset do you use?</summary>

`git reset --soft HEAD~1`. A soft reset leaves the index unchanged, so the three files stay staged. Adding `configmap.yaml` and committing then records all four files in one commit. A mixed reset would also keep the files, but it would update the index to the parent, so you would stage all four files again.

</details>

<details>
<summary>Question 2: You want only <code>deployment.yaml</code> to match your last commit, leaving other files alone. The file has no staged changes. Which command?</summary>

`git restore --source=HEAD deployment.yaml` copies the committed version into the working tree without moving the branch or changing the index. Because nothing is staged, `git restore deployment.yaml`, which copies from the index, has the same effect here. `git reset --hard` would affect every tracked file.

</details>

<details>
<summary>Question 3: A merge on a shared branch introduced a broken database migration, and other teams have already pulled the branch. What do you do?</summary>

**Lesson advice.** Check the merge parents, then run `git revert -m 1 <merge>` if parent 1 is the branch's previous tip. Revert records a new commit, so the branch moves forward and no one's history is rewritten. `-m` is required because a merge commit has more than one parent. Plan how the work returns: merging the same unchanged branch again adds nothing.

</details>

<details>
<summary>Question 4: On a branch with no merge commits, you meant to unstage files but typed <code>git reset --hard HEAD~2</code>. The branch's last two commits are now missing from <code>git log</code>. How do you recover them?</summary>

The entry just below `reset: moving to HEAD~2` in `git reflog` names the old tip, which still exists as an object. **Lesson advice.** Create a branch there with `git branch rescue/<name> <commit>` and inspect it, then reset the current branch to it with `git reset --hard rescue/<name>`.

</details>

<details>
<summary>Question 5: A feature branch has five commits, and the third fixes a memory leak that <code>main</code> needs now. The rest is unfinished. How do you move the fix?</summary>

**Lesson advice.** Switch to `main` and run `git cherry-pick <fix-commit>`. It records a new commit with the fix's changes and leaves the feature branch unchanged. If the fix depends on an earlier commit, cherry-pick that commit first.

</details>

<details>
<summary>Question 6: You deleted <code>feature-ingress</code> with <code>git branch -D</code> and then remembered it held unmerged commits. Can the reflog help?</summary>

Possibly. The branch's own reflog was deleted with the branch, but the `HEAD` reflog can still list commits you made or checked out on it. If you find the old tip there, `git branch feature-ingress <commit>` recreates the branch without moving the current one. Uncommitted files from that branch are not part of any commit, so a branch cannot bring them back.

</details>

<details>
<summary>Question 7: A teammate proposes <code>git reset --hard</code> on <code>main</code> to remove a pushed and reviewed ingress commit. How do you respond?</summary>

**Lesson advice.** Decline and use `git revert <bad-commit>`. Resetting the shared branch rewrites history that others have based work on, which forces them to fix their history by hand. A revert adds a commit that undoes the change, and the branch moves forward.

</details>

## Hands-On Exercise

**Hypothetical scenario.** You will build a small repository, destroy a feature branch with a hard reset, recover it, copy two approved commits to `main`, untangle three versions of one file and revert a merge. All files are practice data in a temporary directory.

### Setup

Use Bash and Git; Git 2.56.1 is the reference release. Open a fresh Bash session and run the setup in full. Stop if a command fails. In this session, the setup first unsets each Git environment variable that `git rev-parse --local-env-vars` lists as local to a repository, so that an inherited `GIT_DIR` or `GIT_WORK_TREE` cannot point Git at another repository. It then ignores your global and system Git settings and creates the practice repository in a new temporary directory.

```bash
if ! git_local_env=$(git rev-parse --local-env-vars); then
  printf '%s\n' 'Could not list the Git repository variables.' >&2
  exit 1
fi
while IFS= read -r git_variable; do
  unset "$git_variable"
done <<< "$git_local_env"
export GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null LC_ALL=C
practice_parent=$(pwd -P)
if ! practice_root=$(mktemp -d) ||
   ! git init -b main "$practice_root/recovery" ||
   ! cd "$practice_root/recovery"; then
  printf '%s\n' 'Could not open the practice repository.' >&2
  exit 1
fi
readonly practice_parent practice_root
git config --local user.name 'KubeDojo Learner'
git config --local user.email learner@example.invalid
printf '%s\n' 'apiVersion: apps/v1' > deployment.yaml
git add deployment.yaml
git commit -m 'Add base deployment'
git switch -c feature-scaling
printf '%s\n' 'replicas: 3' >> deployment.yaml
git commit -am 'Increase replicas to 3'
printf '%s\n' 'apiVersion: autoscaling/v2' 'kind: HorizontalPodAutoscaler' > hpa.yaml
git add hpa.yaml
git commit -m 'Add HPA manifest'
printf '%s\n' 'cpu: 80%' >> hpa.yaml
git commit -am 'Set HPA CPU threshold'
git log --oneline --reverse main..HEAD
```

The log lists the three feature commits, oldest first: `Increase replicas to 3`, `Add HPA manifest` and `Set HPA CPU threshold`.

### Task 1. Reshape the last commit with soft and mixed resets

Undo the last commit twice, once with each mode, and recommit it with the same message. Before you run the block, predict what `git status --short` prints after each reset.

```bash
git reset --soft HEAD~1
git status --short
git commit -m 'Set HPA CPU threshold'
git reset HEAD~1
git status --short
git add hpa.yaml
git commit -m 'Set HPA CPU threshold'
git log --oneline --reverse main..HEAD
```

<details>
<summary>Check your prediction</summary>

After the soft reset, `git status --short` prints `M  hpa.yaml`: the `M` in the first column means the change is staged in the index. After the mixed reset, it prints ` M hpa.yaml`: the `M` in the second column means the change is only in the working tree, so you stage it again before committing. In the short format, the first column is the index and the second is the working tree. The log still lists the same three subjects. [Git 2.56.1: status](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-status.adoc)

</details>

### Task 2. Lose the branch, then recover it

Reset the feature branch back three commits, as if you had typed the wrong command. Then look at what normal history shows.

```bash
git reset --hard HEAD~3
git log --oneline
ls
```

`git log` now shows only `Add base deployment`, and `ls` lists only `deployment.yaml`: `hpa.yaml` was tracked and is absent from the target commit, so the reset removed it.

Find the lost tip without guessing a hash, preserve it on a branch named `rescue/scaling` and move `feature-scaling` back to it.

<details><summary>Hint</summary>Read the newest reflog entries. The one just before the reset is the old tip; confirm its message before you use it.</details>

<details>
<summary>Solution for Task 2</summary>

```bash
git reflog -4
git branch rescue/scaling 'HEAD@{1}'
git log --oneline -1 rescue/scaling
git reset --hard rescue/scaling
cat hpa.yaml
```

`HEAD@{1}` is the entry `commit: Set HPA CPU threshold`. The rescue branch points at it, so `git log --oneline -1 rescue/scaling` shows that subject. After the second reset, `hpa.yaml` is back with its three lines, and `git reflog -1` would show `reset: moving to rescue/scaling`.

</details>

### Task 3. Copy the two approved commits to `main`

Your lead approves the two HPA commits for `main` but not the replica change. Copy only those two, oldest first, and leave `feature-scaling` unchanged.

<details><summary>Hint</summary>List the commits that <code>main</code> lacks, oldest first, and name the two HPA commits relative to the branch tip.</details>

<details>
<summary>Solution for Task 3</summary>

```bash
git switch main
git log --oneline --reverse main..feature-scaling
git cherry-pick feature-scaling~1
git cherry-pick feature-scaling
git log --oneline
git show main:deployment.yaml
```

`feature-scaling~1` is `Add HPA manifest` and `feature-scaling` is `Set HPA CPU threshold`. `main` now has three commits, with the two HPA subjects on top of `Add base deployment`. `deployment.yaml` on `main` still has only `apiVersion: apps/v1`.

</details>

### Task 4. Untangle three versions of one file

Create a file whose committed, staged and working versions differ. Then predict each restore before you run it.

```bash
printf '%s\n' 'replicas: 1' > statefulset.yaml
git add statefulset.yaml
git commit -m 'Add statefulset with one replica'
printf '%s\n' 'replicas: 2' > statefulset.yaml
git add statefulset.yaml
printf '%s\n' 'replicas: 3' > statefulset.yaml
git show HEAD:statefulset.yaml
git show :statefulset.yaml
cat statefulset.yaml
```

The three commands print `replicas: 1` (the commit), `replicas: 2` (the index) and `replicas: 3` (the working tree). The `:statefulset.yaml` form names the file's entry in the index.

Predict the working file after `git restore statefulset.yaml`, after `git restore --source=HEAD statefulset.yaml`, and the status after `git restore --staged statefulset.yaml`.

<details>
<summary>Solution for Task 4</summary>

```bash
git restore statefulset.yaml
cat statefulset.yaml
git restore --source=HEAD statefulset.yaml
cat statefulset.yaml
git show :statefulset.yaml
git restore --staged statefulset.yaml
git status --short
```

The plain restore copies the index into the working tree, so the file shows `replicas: 2`. Restoring from `HEAD` writes `replicas: 1` into the working tree, while the index still holds `replicas: 2`. Restoring the index from `HEAD` then matches all three versions, so `git status --short` prints nothing.

</details>

### Task 5. Revert a merge on `main`

Treat `main` as shared from now on. Merge a small feature, then reverse it without rewriting `main`.

```bash
git switch -c feature-probe
printf '%s\n' 'readinessProbe: /ready' > probe.yaml
git add probe.yaml
git commit -m 'Add readiness probe'
git switch main
git merge --no-ff -m 'Merge feature-probe' feature-probe
git log --oneline -1 'HEAD^1'
git log --oneline -1 'HEAD^2'
```

Parent 1 is `Add statefulset with one replica`, the previous tip of `main`. Parent 2 is `Add readiness probe`. Choose the mainline parent, revert the merge with the default message, and then try merging `feature-probe` again. Predict whether `probe.yaml` comes back.

<details>
<summary>Solution for Task 5</summary>

```bash
git revert --no-edit -m 1 HEAD
git log -1 --format=%s
test ! -e probe.yaml
git merge feature-probe
test ! -e probe.yaml
```

The revert commit's subject is `Revert "Merge feature-probe"`, and `probe.yaml` is gone. Merging the unchanged branch again prints `Already up to date.` because its commit is already an ancestor of `main`, so `probe.yaml` stays absent. To bring the probe back, you would revert this revert commit.

</details>

### Transfer

In another disposable repository, a local commit combines two changes. After that commit, you staged one more edit and left another edit only in the working tree. You want to split the commit and keep both later edits. Which reset mode keeps the working-tree edit, and what happens to the staged edit? If an older tip looks useful but you want to compare it before moving your branch, do you create a rescue branch or reset immediately?

<details>
<summary>Check your reasoning</summary>

A mixed reset updates the index to the target and leaves the working tree alone. The working-tree edit survives. The staged edit is no longer staged, and if the working file also contained a later edit to the same file, only that working version remains. **Lesson advice.** If both versions matter, save them first, for example with `git stash`. A rescue branch at the older tip keeps it without moving your current branch, so you can compare before you reset.

</details>

### Success Criteria

- [ ] You predicted both `git status --short` results in Task 1 and can say which column changed and why.
- [ ] You recovered `feature-scaling` from the reflog and can point to the entry you used.
- [ ] `main` has the two HPA commits, and `deployment.yaml` on `main` has no `replicas: 3` line.
- [ ] You predicted each restore in Task 4 before running it and can explain which location each command changed.
- [ ] You reverted the merge with the parent you chose and can explain why merging the same branch again added nothing.

### Cleanup

This block returns to your starting directory, makes the practice files writable and removes them. Making them writable avoids confirmation prompts on read-only Git objects in an interactive terminal. To keep the files, skip the block and note the path in `practice_root`.

```bash
cd "$practice_parent" &&
  test -d "$practice_root/recovery/.git" &&
  chmod -R -- u+w "$practice_root" &&
  rm -r -- "$practice_root"
```

## Sources

- [Git 2.56.1: reset, restore and revert overview](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git.adoc)
- [Git 2.56.1: reset](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-reset.adoc)
- [Git 2.56.1: reflog](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-reflog.adoc)
- [Git 2.56.1: gc configuration](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/config/gc.adoc)
- [Git 2.56.1: revert](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-revert.adoc)
- [Git 2.56.1: faulty merge guide](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/howto/revert-a-faulty-merge.adoc)
- [Git 2.56.1: restore](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-restore.adoc)
- [Git 2.56.1: checkout](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-checkout.adoc)
- [Git 2.56.1: cherry-pick](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-cherry-pick.adoc)
- [Pro Git: Reset Demystified](https://git-scm.com/book/en/v2/Git-Tools-Reset-Demystified)

## Next Module

[Module 5: Multi-Tasking Mastery - Worktrees and Stashing](../module-5-worktrees-stashing/)
