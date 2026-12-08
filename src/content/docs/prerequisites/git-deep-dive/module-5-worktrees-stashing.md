---
title: "Module 5: Multi-Tasking Mastery - Worktrees and Stashing"
prerequisites: "Module 4 of Git Deep Dive"
next_module: "[Module 6: The Digital Detective — Troubleshooting and Search](../module-6-troubleshooting/)"
revision_pending: false
sidebar:
  order: 5
---

> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 80–110 minutes (unmeasured planning estimate for reading and local practice)
>
> **Prerequisites**: [Module 4: The Safety Net — Undo and Recovery](../module-4-undo-recovery/)

---

## Learning Outcomes

- Create and use a linked worktree while leaving unfinished work in the original checkout.
- Diagnose a missing or moved worktree and choose among remove, repair, prune and lock.
- Choose among a branch switch, a stash, a worktree and a separate clone based on the state each one shares.
- Inspect and restore a selected stash, including untracked files and staged changes, and recover a stash on its original base after a conflict.
- Plan an interruption workflow and verify that the hotfix and the original edits stayed separate.

## Why This Module Matters

**Hypothetical scenario.** You have staged an image change for a fleet manager and created a draft release note. A bug in the current production image needs a patch. The release manager asks you to base the fix on the production branch and show which image you committed. Your original edits need to survive the interruption.

A branch names a commit through a ref. Switching branches updates the index and working tree for the target branch. Git can carry compatible local changes across a switch and refuses when the switch would lose local changes. A second branch name alone gives you no second directory. [Git switch reference](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-switch.adoc)

A stash records local changes for later replay. A linked worktree gives you another directory and index while sharing the repository. [Git stash reference](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-stash.adoc) · [Git worktree reference](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-worktree.adoc)

## What a Linked Worktree Shares

Each linked worktree has its own files, index and `HEAD`. A linked worktree's `.git` file points to its administrative directory in the common repository. Objects and ordinary refs, including local branch refs and `refs/stash`, are shared. Some refs, such as `refs/bisect`, are worktree-specific.

```text
Working files + index + HEAD        Working files + index + HEAD
         feature checkout                    hotfix checkout
                 \                              /
                  shared objects and branch refs
```

In the fleet-manager case, the feature checkout can hold a staged edit of `release.env` while the hotfix checkout starts at committed `main`. `git worktree add -b hotfix/image-patch ../hotfix main` creates both the new branch and the checkout at that starting point. `git diff --cached` in each directory compares that directory's index with its `HEAD`.

**Pause and predict**. You already have `feature/upgrade` checked out. What happens if you try to add a second worktree for the same branch? Write your prediction before opening the answer.

<details>
<summary>Check the branch constraint</summary>

Ordinary `git worktree add` refuses the second checkout. The branch ref is shared even though the two indexes would be separate. A new named branch gives the second directory its own ref. A detached worktree checks out a commit directly.

</details>

## Diagnose the Worktree Record

`git worktree list` describes registered worktrees. It reports their paths, checked-out revisions and branches or detached state. The list can include a record whose directory is missing.

**Lesson advice**. Check the directory and its Git status before choosing a cleanup command. A missing path might point to files you moved or to a removable drive you can reconnect.

| What you found | Tool behavior |
| --- | --- |
| A clean linked checkout you finished using | `git worktree remove` removes the checkout and its administrative data. Removing the checkout leaves its branch. Ordinary removal refuses a checkout with tracked modifications or untracked files. |
| A checkout moving to a new path | `git worktree move <old-path> <new-path>` moves a linked checkout and updates its registration. |
| A linked directory already moved outside Git | From the main checkout, `git worktree repair <new-path>` reconnects the moved directory. |
| A deleted linked checkout with stale metadata | `git worktree prune -n -v` previews eligible removals. `git worktree prune` removes eligible administrative records. An expiration setting controls when missing entries become eligible. The command operates on the registration. |
| A portable checkout that may be temporarily unavailable | `git worktree lock --reason <reason> <path>` protects the record against pruning and prevents ordinary moves and removals. `git worktree list -v` displays the lock reason. `git worktree unlock <path>` lifts the lock. |

## Save and Restore Selected Changes

`git stash push` saves tracked changes in the working tree and index and rolls them back to `HEAD`. By default an untracked draft stays in the directory. `-u` includes untracked files in the stash and removes them from the working tree. `-a` also saves and removes ignored files. With `-m`, the stash entry carries a message. The newest entry is `stash@{0}`, and `stash@{1}` identifies the one before it.

**Lesson advice.** Inspect ignored paths before choosing `-a`. An ignored settings file may contain private values. Git saves those file contents in objects and removes the paths from the working tree.

`git stash show -p --include-untracked 'stash@{1}'` displays a patch for the selected entry and includes its saved untracked paths. The index is separate from the file contents. With the default `stash.index` setting, `apply` restores the file changes. `apply --index` also tries to restore the original staging, and conflicts can stop that.

**Pause and predict**. A file has a staged image line and an unstaged comment. After saving the file in a stash, what would you inspect to distinguish recovery of both edits from recovery of their original staging?

<details>
<summary>Check the staging state separately</summary>

`git diff --cached` compares the index with `HEAD`. `git diff` compares the working tree with the index. The staged image line belongs in the cached diff and the unstaged comment belongs in the working-tree diff when the original staging split has been restored.

</details>

`git stash apply` leaves the stash entry available. `git stash pop` drops the entry after a successful application. If a pop conflicts, the entry remains and the checkout can be left with unmerged paths. `git stash branch recovered-feature 'stash@{0}'` starts a new branch at the stash's original base and restores its saved working tree and index. It drops the selected stash reference on success. A raw stash commit ID selects the saved changes without dropping a reflog entry.

## Patterns & Anti-Patterns

**Lesson advice**. During an urgent patch, use a named sibling worktree when you need the original files and index to stay in place. Start it at the commit you intend to patch. Before returning, inspect the hotfix commit and check the original worktree's index and untracked paths. The new directory and index let you check the two tasks separately.

**Lesson advice.** Inspect a stash before applying it, then use `apply` while checking the result. A successful `pop` removes the entry and stash positions can change as entries come and go. Verify the restored files and staging before choosing whether to drop the entry.

**Lesson advice.** Avoid forcing ordinary worktree removal when it refuses a dirty directory. If you are still inside the linked checkout, change back to the main checkout before removing the linked directory. When stash replay conflicts with a different base, open a clean detached worktree and run `git stash branch` there. This lets you inspect the failed replay in the first worktree while recovering the saved index and files in the second.

## Decision Framework

**Lesson advice**. Choose the smallest boundary that preserves the state the next task needs. For the fleet-manager patch, the comparison looks like this.

| Requirement | Choice | What the choice gives you |
| --- | --- | --- |
| The current checkout is clean and you need one branch at a time | Switch branches | One checkout and index updated for the target. |
| You can pause tracked edits and reuse the directory | Name a stash | A saved entry to inspect and restore. Including new files takes an explicit option, and replay can conflict. |
| Both sets of files need to stay open | Add a linked worktree | Separate files, index and `HEAD` with shared objects and ordinary refs. |
| Each task needs its own repository-local refs and configuration | Use a separate clone | A new repository and another checkout. A local clone can still use hard links for objects. |

Worktrees share repository-local configuration by default. With `extensions.worktreeConfig` enabled, `git config --worktree` writes to the selected checkout's configuration file. This gives you a way to vary an applicable setting while still sharing refs.

**Lesson advice**. Treat a running app as a separate boundary. If both tests try to bind the same local address and port, configure separate ports or run the tests separately. Git gives each checkout independent files and an index.

## Quiz

<details>
<summary>Question 1: Two release investigations need different values of the same local branch name. Would two worktrees satisfy that constraint?</summary>

A linked worktree shares ordinary branch refs with the original checkout. A separate clone gives the investigation its own repository-local branch ref. Either checkout has its own index and files.

</details>

<details>
<summary>Question 2: You can find a missing review directory on a drive that is disconnected. What would you do with its Git registration?</summary>

**Lesson advice**. Keep the record and protect it with a worktree lock before the next disconnection. Pruning removes eligible stale administrative files, and locking prevents the portable checkout from being pruned while it is unavailable.

</details>

<details>
<summary>Question 3: Your old stash contains a staged fix, and your current index has unrelated staged changes. Where would you restore the stash to examine its original staging?</summary>

**Lesson advice**. Keep your current changes where they are and use a clean checkout for recovery. `git stash branch` restores the saved working tree and index on a new branch at the stash's original base.

</details>

## Hands-On Exercise: The Mid-Flight Hotfix

**Hypothetical scenario.** The production branch names image `fleet-api:v1.0.0`. Your staged feature points at `fleet-api:v1.1.0-rc1`, and `draft.txt` contains your unfinished release note. The urgent patch needs image `fleet-api:v1.0.1` on a separate branch.

**Lesson advice**. Use a fresh Bash session for this exercise. Setup clears inherited repository-specific Git variables in that session. Run the blocks in order and stop at unexpected errors. Work only in the temporary practice repository. The files are sample inputs for a Git exercise.

### Set up the practice repository

```bash
git_local_env=$(git rev-parse --local-env-vars) || exit
while IFS= read -r variable; do
  unset "$variable" || exit
done <<< "$git_local_env"
practice_start=$(pwd -P) || exit
practice_root=$(mktemp -d "${TMPDIR:-/tmp}/gdd5-worktrees.XXXXXXXX") || exit
cd -- "$practice_root" || exit
practice_root=$(pwd -P) || exit
readonly practice_root
git init -b main --template= project || exit
cd -- ./project || exit
git config --local user.name "Practice Learner"
git config --local user.email learner@example.invalid
git config --local commit.gpgSign false
git config --local core.hooksPath /dev/null
git config --local core.excludesFile /dev/null
git config --local stash.index false
printf '%s\n' 'image=fleet-api:v1.0.0' > release.env
printf '%s\n' 'cache.local' > .gitignore
git add release.env .gitignore
git commit -m "Record the production image"
git switch -c feature/upgrade || exit
printf '%s\n' 'image=fleet-api:v1.1.0-rc1' > release.env
git add release.env
printf '%s\n' 'Check startup time before release.' > draft.txt
printf '%s\n' 'Disposable cache' > cache.local
git status --short --ignored
```

### Task 1. Patch the production image in a sibling checkout

You need to keep both feature files in place and patch the production image. Before opening the solution, choose a workspace and starting commit, and write which two checks will show the feature state survived. The hotfix commit should change only the image.

<details>
<summary>Hint: choose the starting point</summary>

**Lesson advice.** Use the production commit as the starting point. The original directory's index is the evidence for the staged feature change.

</details>

<details>
<summary>Hint: choose the command and diagnose removal</summary>

**Lesson advice.** Give `git worktree add` a new branch name and the production starting point. If ordinary removal refuses the checkout, leave it in place and check for tracked or untracked changes from that directory.

</details>

<details>
<summary>Solution: open and verify the hotfix checkout</summary>

```bash
git worktree add -b hotfix/image-patch ../hotfix main
cd -- ../hotfix || exit
git status --short
cat release.env
printf '%s\n' 'image=fleet-api:v1.0.1' > release.env
git add release.env
git commit -m "Patch the production image"
cd -- ../project || exit
git worktree remove ../hotfix
```

</details>

**Lesson advice.** From the original checkout, use the following checks after completing the task. If the hotfix shows the release candidate, recheck its starting commit and staged change. If the feature diff is empty, check your directory and branch.

```bash
git branch --show-current
git show hotfix/image-patch:release.env
git diff --cached
git status --short
```

### Task 2. Reconnect a moved checkout and remove a stale registration

Under the practice root, simulate a review checkout that moved on disk. Decide what would happen if you pruned the missing registration while the files still existed. Then compare that case with an empty checkout that really disappeared.

<details>
<summary>Hint: check what is missing</summary>

**Lesson advice**. Compare the registered path and the actual directory. Git can repair the link to files that still exist. A dry-run prune shows eligible registrations without removing them.

</details>

<details>
<summary>Solution: repair and prune the two cases</summary>

```bash
test "$(pwd -P)" = "$practice_root/project" || exit
git worktree add --detach ../review main
mv -- ../review ../review-moved
git worktree list
git worktree repair ../review-moved
git worktree lock --reason "Simulated portable checkout" ../review-moved
git worktree list -v
```

In the moved-checkout case, compare the recorded paths and find the reason for the lock.

```bash
git worktree unlock ../review-moved
git worktree remove ../review-moved
git worktree add --detach --no-checkout ../stale main || exit
rm -- ../stale/.git
rmdir -- ../stale
git worktree prune -n -v --expire now
git worktree prune --expire now
```

</details>

**Lesson advice.** Compare the registered path before and after repair. In the deleted-checkout case, look for the stale registration in the dry run and check that it is absent after pruning. Run the file deletion only on the exercise's `stale` checkout created with checkout suppressed. For routine removal, use Git so it checks whether the worktree is dirty.

```bash
git worktree list -v
```

### Task 3. Recover staged and untracked work after a conflict

Decide which stash option is needed for the untracked note and what should happen to the ignored cache file. After saving two entries, prove that you can restore the older one in a clean checkout. Then try the newer entry on a branch based on the hotfix and recover both feature files on their original base. Explain what you would inspect between those steps.

<details>
<summary>Hint: distinguish the saved entry from the failed replay</summary>

**Lesson advice**. Check the list after the conflict. A failed pop leaves the entry. Recovery on the saved base belongs in a separate clean checkout so you can still inspect the conflicted one.

</details>

<details>
<summary>Solution: inspect the two entries and recover the draft</summary>

```bash
git stash push -m "Tracked image only"
git status --short
git stash apply --index 'stash@{0}'
git diff --cached
git stash push -u -m "Feature image and draft note"
git status --short --ignored
git stash list
git stash show -p --include-untracked 'stash@{0}'
git stash show -p --include-untracked 'stash@{1}'
git worktree add --detach ../recover main
cd -- ../recover || exit
git stash apply --index 'stash@{1}'
git diff --cached
git status --short
```

**Lesson advice.** Check the staged image in the recovery checkout and look for the untracked note. Use the earlier stash patches to explain the difference between the two entries. Restore the clean exercise baseline before trying the newer entry on the hotfix branch.

```bash
git restore --source=HEAD --staged --worktree release.env
cd -- ../project || exit
git switch -c replay-attempt hotfix/image-patch || exit
```

**Lesson advice.** Compare the hotfix image line with the saved patch. Different edits to the same line can conflict during replay. If Git reports a conflict, check the unmerged path and stash list before recovery.

```bash
git stash pop 'stash@{0}'
git status --short
git stash list
```

**Lesson advice.** Recover the saved state from a clean linked checkout. Inspect the staged image and untracked note before committing.

```bash
cd -- ../recover || exit
git stash branch recovered-feature 'stash@{0}'
git diff --cached
git status --short
cat draft.txt
git stash list
git add draft.txt
git commit -m "Save the recovered feature draft"
cd -- ../project || exit
git worktree remove ../recover
```

</details>

**Lesson advice.** After recovery and commit, inspect the saved branch and the stack. Match entries by message because positions can change after a drop. If a file is missing, compare the selected entry with your earlier patch inspection.

```bash
git show recovered-feature:release.env
git show recovered-feature:draft.txt
git stash list
git status --short
```

### Transfer the workflow

**Hypothetical scenario.** Imagine the release team asks for another urgent patch. Its baseline is a release tag, your feature checkout contains staged and untracked edits, and both test suites start a web server on port 8080. Write a short runbook. Choose a Git workspace, identify the starting commit and define an independent check for each checkout and for the runtime.

<details>
<summary>Compare your runbook with one possible response</summary>

**Lesson advice**. Use a named worktree from the release tag. Keep the original edits in their directory and compare the hotfix commit to the tag. Inspect the feature status and staged diff before you resume. Assign the test servers separate ports so they can run concurrently in this scenario.

</details>

### Success criteria and cleanup

- Use your Task 1 checks to show the image in the hotfix commit and whether the staged feature image changed.
- Compare the registered path before and after repair. Explain why prune applies to the deleted checkout.
- Compare the files in the plain stash and the stash with `-u`. Show what happened to the stash list after the replay and after recovery.
- Explain the port choice in your runbook.

**Lesson advice**. From `project`, run `git worktree list` and confirm that `project` is the only registered checkout. Close any other terminals inside the practice directory. Run the following cleanup only with the temporary root from setup. It removes `project` and then removes the temporary root if it is empty.

```bash
cd -- "$practice_root" &&
  [[ "${practice_root##*/}" == gdd5-worktrees.???????? ]] &&
  test -d project/.git &&
  chmod -R u+w project &&
  rm -r -- project
cd -- "$practice_start" && rmdir -- "$practice_root"
```

## Sources

The Git command references are scoped to [Git 2.56.1](https://github.com/git/git/releases/tag/v2.56.1).

- [Git worktree reference](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-worktree.adoc)
- [Git stash reference](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-stash.adoc)
- [Git clone reference](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-clone.adoc)
- [Git diff reference](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-diff.adoc)
- [Git status reference](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-status.adoc)

## Next Module

[Module 6: The Digital Detective — Troubleshooting and Search](../module-6-troubleshooting/)
