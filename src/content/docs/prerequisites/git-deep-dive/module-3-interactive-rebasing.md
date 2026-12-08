---
title: "Module 3: History as a Choice — Interactive Rebasing"
slug: prerequisites/git-deep-dive/module-3-interactive-rebasing
sidebar:
  order: 3
revision_pending: false
---

> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 90–120 minutes (planning estimate for reading, practice and quiz)
>
> **Prerequisites**: Module 1: The Ghost in the Machine — Git Internals in the [Git Deep Dive course index](../), and [Module 2: The Art of the Branch — Advanced Merging](../module-2-advanced-merging/). You should be able to read a branch graph, stage a file and resolve a merge conflict.

---

## Learning Outcomes

- Turn a fragmented branch into focused commits using interactive rebase actions.
- Resolve conflicts across successive replay steps and recognize when to abort.
- Plan how to remove a sensitive value from an unpublished branch and respond to possible exposure.
- Choose among merge, rebase and rebase with an explicit old and new base.
- Move dependent commits onto the replacement for a squash-merged base.

## Why This Module Matters

**Hypothetical scenario.** A reviewer opens a change to an application deployment. One commit adds deployment settings, two later commits repair them, and a configuration commit contains a dummy password that disappears by the branch tip. The final diff looks fine. What would the reviewer see if they examined each commit?

A commit identifies a snapshot, its parent or parents, and metadata that includes its message. Deleting a value in a later snapshot leaves the preceding snapshot intact. Editing a message creates a new commit identity, and replayed descendants have new parent identities. That is how interactive rebase can make a review easier and also disrupt somebody who depends on the old commits. [Git objects](https://git-scm.com/book/en/v2/Git-Internals-Git-Objects)

**Advice — the Golden Rule.** Rewrite unpublished commits while they are yours to change. If a colleague, build or release depends on their identities, prefer a merge to integrate upstream changes and agree on any rewrite before proceeding.

**Advice.** If the team has agreed to replace a remote branch, use an explicit expected tip with `--force-with-lease=<ref>:<expect>`. Git refuses the update if the remote ref no longer matches that tip. The form without an explicit expected tip relies on a remote-tracking ref that a background fetch can change. A lease does not move anyone else's local work to the new history. [Git push reference](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-push.adoc)

**Pause and predict.** On a linear branch with five unpublished commits, you reword the oldest. Which commit IDs change?

<details>
<summary>Check the effect on descendants</summary>

All five change. The reworded commit has a new message. Its immediate child now names a different parent, and each later replayed commit inherits that change through its own parent.

</details>

## Choose an Integration Strategy

When two branches have diverged, a true merge creates a commit with the two lines of development as parents. If the branch being updated is an ancestor of the target, an ordinary merge can fast-forward its pointer. A rebase instead selects commits to replay and applies them to a base. The following comparison uses a linear feature branch. By default, rebase omits merge commits and drops clean cherry-picks of upstream commits. The diagrams compare an ordinary merge and rebase with these two linear inputs.

```text
Before:       A---B       main
               \
                C---D     feature

After merge:  A---B-----M feature
               \       /
                C-----D

After rebase: A---B---C'---D' feature
```

| Situation | Suggested approach | Reason |
| --- | --- | --- |
| A teammate has continued work from the feature tip | Merge the upstream branch into the feature branch | The merge preserves the commits your teammate started from. |
| A private branch needs changes from main | Rebase onto main | Rebase applies selected feature commits to the updated base. |
| A private branch has a useful final tree and noisy intermediate commits | Use interactive rebase | The instruction list gives you control over commit boundaries and messages. |
| A dependent branch followed a base that was squash-merged | Rebase with an explicit old boundary and a new base | The boundary excludes the old base commits even when their original IDs are absent from main. |

**Advice.** Before rebasing, inspect the graph and confirm the current branch and range. Check the index and working tree with `git status` and start clean. At a conflict stop, that makes the files changed by the replay easier to identify.

## Build a Replay Plan

On a linear feature branch, `git rebase -i main` opens an instruction list for rewriting the selected commits. For a smaller recent range, `git rebase -i HEAD~5` uses the fifth first-parent ancestor as the base. That ancestor must exist. `--root` includes commits back to the root. Git lists the commits oldest first in the linear case and processes the instructions from the top.

| Action | What Git does |
| --- | --- |
| `pick` | Apply the commit. |
| `reword` | Apply the commit and open its message for editing. |
| `fixup` | Fold the change into the previous result and discard this commit's message. `fixup -c` takes this commit's message and opens it for editing, and `fixup -C` takes it without opening the editor. |
| `squash` | Fold the change into the previous result and open the combined message for editing. |
| `edit` | Apply the commit and stop so you can amend or split it. |
| `drop` | Omit the commit from the replay. |
| `exec` | Run a shell command at that point in the plan. A nonzero exit stops the replay. |

**Advice.** Suppose the first commit adds deployment settings, the second introduces unused debug notes and the third corrects a deployment label. To keep the deployment and its correction together, put the label fix directly after the deployment and mark it as a fixup. Drop the notes only after checking no later commit needs them. Use the actual IDs from Git in place of these illustrative hashes.

```text
reword a1b2c3d Add deployment settings
fixup  b2c3d4e Fix deployment label
drop   c3d4e5f Add debug notes
```

After the replay, expect one commit with the corrected label and your new message. Under the default missing-commit check, deleting an instruction line omits that commit. An explicit `drop` makes the decision visible.

**Pause and predict.** The label fix has a message explaining why clients rely on this label. What changes if you use `squash` for that line instead of `fixup`?

<details>
<summary>Check what happens to the message</summary>

The folded patch is the same. Squash opens the combined message so you can keep the rationale. Plain fixup keeps the earlier message and drops the follow-up message.

</details>

**Advice.** Group changes by what a reviewer should inspect or revert together. Preserve intent in the message. An `exec` check can enforce a property you expect at that point, such as a test that ought to pass after the complete change.

### Fixups for commits you already have

`git commit --fixup=<target>` creates a commit with a `fixup!` message derived from the target. During interactive rebase, `--autosquash` moves the matching instruction after its target and selects the corresponding fold action. This works even when an unrelated commit sits between the target and its fixup.

### Amend or split at an edit stop

With `edit`, Git applies the selected commit and stops with a detached HEAD at that commit. If you want one corrected commit, stage the corrected files and run `git commit --amend`. To split it, `git reset HEAD~1` uses the default mixed reset. It rewinds HEAD and resets the index to the parent while leaving the files in the working tree. Files added by the paused commit become untracked. Use `git status` to see them. Stage and commit one logical change at a time, then run `git rebase --continue`. Making new commits without the reset appends them after the original commit.

**Advice.** Before each replacement commit, read the staged diff with `git diff --cached`. After the split, compare the final tree with the old tip to catch any files you forgot to restage.

## Work Through a Stopped Replay

A rebase applies commits in sequence and can stop more than once. Start with `git status` to identify the current stop. For a conflict, resolve the file for the commit being applied, stage it with `git add` and run `git rebase --continue`. Git uses the resolved index for that replay step. The next commit can touch the same lines and conflict again.

In an ordinary merge from the feature branch, ours is the checked-out feature tree and theirs is the incoming side. During a rebase using the merge backend, ours is the base plus the work already replayed, and theirs is the feature commit being applied. `git ls-files -u` lists the unmerged index entries. To copy a whole-file version to the working tree, use `git checkout --ours -- <file>` for stage 2 or `git checkout --theirs -- <file>` for stage 3, then stage the chosen content. The separate `ours` merge strategy would discard the feature patches during the rebase.

| What you find | Suggested action | Effect |
| --- | --- | --- |
| The patch is needed and the intended result is clear | Resolve, stage and continue | Replay proceeds with the staged resolution. |
| The current patch is redundant and you checked its contents | Use `git rebase --skip` | Git continues without applying the current patch. |
| You are paused and need to change the remaining plan | Open the remaining rebase instructions | You can change the pending actions without altering commits already replayed. |
| The branch or range is wrong, or you no longer trust the plan | Use `git rebase --abort` | Git stops the operation and restores the starting branch or HEAD. |
| An already finished rewrite left out work | Inspect `git reflog` and save the old tip as a recovery branch | The reflog records earlier local ref values while its entries remain available. |

This command opens the remaining plan during an interactive rebase pause.

```text
git rebase --edit-todo
```

**Advice.** If the same conflict recurs, resolve for the intended result of each replayed commit. Git's rerere can record a conflict resolution and reuse it when the same conflict appears again. Review the reused resolution before continuing.

## Treat Sensitive Values as an Exposure Problem

A later deletion can clean the tip while the introducing commit still contains the value. In a private branch, you can amend the introduction at an edit stop or fold a nearby removal into the commit that added the value. Each surviving snapshot that still contains the value remains readable by its commit ID.

**Advice.** If the value is a real credential, revoke or rotate it first. Follow your security process for any suspected exposure. A branch rewrite can leave the old objects in the local repository, reachable through another ref or an unexpired reflog. Shared or multi-branch cleanup requires coordination with repository owners and the host's sensitive-data procedure, which can include a history filter such as `git-filter-repo`. Review the rewritten snapshots separately from handling the exposed credential. [GitHub guidance on sensitive data](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository)

## Transplant a Dependent Branch

Imagine a database change on `old-base` and a dependent API change on `dependent`. A squash merge introduces the database changes as one new commit on `main`, so its tree has the database changes without the old commits as ancestors. Keeping the old tip available gives you a precise exclusion boundary. [GitHub squash merges](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/about-merge-methods-on-github)

```text
       D1---D2 old-base
      /       \
A----+         P dependent
 \
  S main
```

Here, `git rebase --onto main old-base dependent` selects the dependent range after the old base and replays it on main. The three roles are **new base**, **old upstream to exclude** and **branch to move**, in that order. Git switches to the named branch before rebasing. With the last argument omitted it uses the current branch. In this example, only P is selected. If you use D1 as the boundary, D2 enters the range too. A patch in the selected range can become empty when applied to the new base.

If the old branch name is gone, the old tip's commit ID can serve as the boundary. In this graph, P's parent is D2, so D2 is the old upstream.

**Advice.** Inspect the commit graph before and after the move to verify where the dependent branch starts. After the move, compare its tip with the new base using `git diff` to see which file changes remain.

## Did You Know?

**Git 2.56.1 reference.** Setting `rebase.autoSquash` to true makes interactive rebase arrange fixups by default. `--no-autosquash` overrides it. `--update-refs` can move other branches that point at rebased commits, except branches checked out in a worktree. `rebase.updateRefs` can enable that option by default and `--no-update-refs` overrides it.

`rebase.missingCommitsCheck=warn` warns about deleted instruction lines and `error` stops the replay until you correct the plan. With `rebase.autoStash`, Git can temporarily stash local changes and apply them again after rebasing. That final application can conflict. `--rebase-merges` asks Git to recreate merges in the selected range. You may have to redo manual resolutions in those merge commits.

**Advice.** Inspect these settings before assuming a plain interactive rebase will leave your instruction list and other branches alone. [Pinned rebase settings](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/config/rebase.adoc)

## Common Mistakes

| What went wrong | What to inspect |
| --- | --- |
| The rebase finished but one feature vanished | Check which instruction line was deleted or marked as a drop. Inspect the old tip in the reflog before making further changes. |
| An edit stop produced the original big commit and a second commit | To split, reset to the parent at the edit stop so you can restage both parts as replacements. To correct one commit, amend it. |
| The transplanted branch includes a patch from its former base | Compare the first dependent commit's parent with the chosen old upstream. Check both the graph and the resulting diff. |

## Quiz

<details>
<summary>A deployment fix and a documentation fix are both titled “cleanup.” How do you group them?</summary>

**Advice.** Inspect their patches and fold a repair into the commit whose change it completes. If the documentation describes an independent operational decision, keep it in its own commit. Use a message that explains the resulting patch and keep any rationale the reviewer needs.

</details>

<details>
<summary>The first conflict is resolved. Why did the next replay stop in the same file?</summary>

The next commit is replayed onto the result of the completed steps. It can conflict if it changes the same lines as your first resolution in a different way. Git pauses again so you can resolve and stage the file before continuing.

</details>

<details>
<summary>You corrected the tip, but an older commit held a real API token. What do you do first?</summary>

**Advice.** Revoke or rotate the token and follow your incident process. Check where it might have been copied. For an unpublished branch, amend or fold the introducing change and verify each surviving snapshot. Those Git steps address the branch history, while token rotation addresses whether a copy can still grant access.

</details>

<details>
<summary>A squash-merged base branch is gone. Which commit should be the boundary for a private dependent branch?</summary>

The old upstream is the parent of the first dependent commit in the original history. The squash commit contains the combined changes without taking the original commits as ancestors. Selecting the old boundary explicitly keeps those commits out of the proposed replay.

</details>

<details>
<summary>At an edit stop you reset to a parent that lacks a file the paused commit added. Where can you find that file afterward?</summary>

A mixed reset updates the index to match the parent and leaves the working tree alone. The file stays on disk and `git status` lists it as untracked. Staging it puts it in the index for a replacement commit.

</details>

<details>
<summary>You started a rebase on the wrong private branch. How do you recover?</summary>

**Advice.** If the replay is still running, use `git rebase --abort`, then confirm the current branch and inspect its graph and range before you retry. If the replay already finished, inspect the branch reflog for the earlier tip before changing the branch again.

</details>

<details>
<summary>A colleague needs the newest changes from main on a branch they use. How do you choose a merge or rebase?</summary>

**Advice.** Choose a merge when you need to bring in main while preserving commits your colleague already depends on. A rebase replays commits and is appropriate when you can change their identities. An explicit old and new base helps when your goal is to move dependent work without replaying the old base.

</details>

## Hands-On Exercise

**Hypothetical scenario.** You are preparing a small application change for review. The feature branch includes six draft commits that you will consolidate into two. Afterward you will replay two edits that conflict with an upstream decision, then move API work off a squash-merged branch. All files are practice data. The YAML fragments are for reading diffs and need no cluster. Use the supplied dummy string as written.

### Setup

Use Bash and Git. Git 2.56.1 is the reference release for the commands and settings below. If you choose the manual editor path, have a working Git editor. Open a fresh Bash session and run the setup in full. Stop if a command fails. The temporary directory holds the practice files. The setup ignores global and system Git settings in this Bash session.

```bash
git_local_env=$(git rev-parse --local-env-vars) || exit
while IFS= read -r variable; do
  unset "$variable" || exit
done <<< "$git_local_env"
export GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null LC_ALL=C
practice_parent=$(pwd -P)
if ! practice_root=$(mktemp -d) ||
   ! git init -b main "$practice_root/story" ||
   ! cd "$practice_root/story"; then
  printf '%s\n' 'Could not open the practice repository.' >&2
  exit 1
fi
readonly practice_parent practice_root
git config --local user.name 'KubeDojo Learner'
git config --local user.email learner@example.invalid
printf '%s\n' '# Application settings' > README.md
git add README.md
git commit -m 'Add readme'
git switch -c feature/story

printf '%s\n' 'replicas: 2' > deployment.yaml
git add deployment.yaml
git commit -m 'draft deployment'

printf '%s\n' 'password: dojo-only-fixture' > configmap.yaml
git add configmap.yaml
git commit -m 'draft configuration'

printf '%s\n' 'replicas: 3' > deployment.yaml
git add deployment.yaml
git commit -m 'fix replica count'

printf '%s\n' 'port: 80' > service.yaml
git add service.yaml
git commit -m 'draft service'

printf '%s\n' 'database: inventory' > configmap.yaml
git add configmap.yaml
git commit -m 'remove practice value'

printf '%s\n' 'port: 8080' > service.yaml
git add service.yaml
git commit -m 'fix service port'

draft_tip=$(git rev-parse HEAD)
git log --oneline --reverse main..HEAD
```

### Task 1. Prepare two commits for review

Write your planned actions before you open the editor. Put the complete deployment in the first commit and the service and final configuration in the second. Give both commits messages that match their final patches. Keep the final file tree the same and leave the dummy value out of the surviving feature commits.

For the manual path, run `git rebase -i main`. Edit the instructions using the commit IDs Git supplies. Use the equivalent scripted solution below if you need to run the exercise without an editor. Choose one path on the draft branch.

<details>
<summary>Hint 1 — choose the boundaries</summary>

In this draft, one or two other commits separate each repair from the change it finishes. In the new order, each repair follows the change it finishes.

</details>

<details>
<summary>Hint 2 — check the messages</summary>

Use a message-changing action for the first commit in each group and a folding action for the draft fixes. Look in the first group for the commit that changes only the replica count. In the second group, put the configuration cleanup after the draft that added the value.

</details>

<details>
<summary>Scripted solution and explanation</summary>

The sequence editor reads the six original picks and writes the new order to Git's instruction file. The message editor replaces the two draft subjects at their `reword` stops. The scripts live beside the practice repository.

```bash
cat > ../story-sequence <<'EDITOR'
#!/usr/bin/env bash
commits=()
while read -r action hash rest; do
  if [[ $action == pick ]]; then
    commits+=("$hash")
  fi
done < "$1"
test "${#commits[@]}" -eq 6 || exit 1
printf '%s\n' \
  "reword ${commits[0]}" \
  "fixup ${commits[2]}" \
  "reword ${commits[3]}" \
  "fixup ${commits[5]}" \
  "fixup ${commits[1]}" \
  "fixup ${commits[4]}" > "$1"
EDITOR
cat > ../story-message <<'EDITOR'
#!/usr/bin/env bash
read -r subject < "$1" || exit 1
case "$subject" in
  'draft deployment') printf '%s\n' 'Set application replica count' > "$1" ;;
  'draft service') printf '%s\n' 'Configure service port and database' > "$1" ;;
  *) exit 1 ;;
esac
EDITOR
chmod +x ../story-sequence ../story-message
GIT_SEQUENCE_EDITOR=../story-sequence GIT_EDITOR=../story-message git rebase -i main
```

Plain fixup keeps the earlier message. The two rewords give each surviving patch a useful subject. The config addition and its removal land in the same final commit, so there is no intervening surviving feature snapshot with the dummy value.

</details>

```bash
git log --reverse --format=%s main..HEAD
git rev-list --count main..HEAD
git diff --exit-code "$draft_tip" HEAD
if git grep -F -n dojo-only-fixture $(git rev-list main..HEAD); then
  false
else
  test "$?" -eq 1
fi
git status --short
```

Expect two subjects and a count of 2. The diff and short status should be empty. The search should report no matches in the surviving feature snapshots. The conditional accepts exit status 1 from `git grep`, the status for no match. Leaving a repair as a pick in this plan produces an extra commit. A match means at least one surviving snapshot still contains the dummy value.

### Task 2. Resolve two conflicts in order

Two unpublished commits took the service port from 80 to 81 and then to 82. Main moved to 90. For this scenario, keep the team's new port as a baseline and translate the local changes to 91 and then 92. Decide which version belongs in each replayed commit before running the rebase.

```bash
git switch main
printf '%s\n' 80 > port.txt
git add port.txt
git commit -m 'Set original port'
git switch -c feature/port
printf '%s\n' 81 > port.txt
git add port.txt
git commit -m 'Increase port for preview'
printf '%s\n' 82 > port.txt
git add port.txt
git commit -m 'Increase port for release'
git switch main
printf '%s\n' 90 > port.txt
git add port.txt
git commit -m 'Allocate a new port range'
git switch feature/port
```

<details>
<summary>Hints — stage the intended port at each stop</summary>

The first conflict combines main's 90 with the feature commit's 81. Use 91 to express the first increment on the new base. The next commit had expected to change 81 into 82. Git now encounters the 91 you chose. A resolution that jumps directly to 92 loses the distinction between the two changes.

</details>

<details>
<summary>Replay and check the two resolutions</summary>

The first rebase and the first continue below both stop with a conflict. Read the status and the unmerged index at each pause. The editor setting keeps the replayed message for this example. Replace the conflicted content with the intended port, stage it, and continue the replay.

```bash
git rebase main
git status
git ls-files -u
printf '%s\n' 91 > port.txt
git add port.txt
git status
GIT_EDITOR=: git rebase --continue
git status
git ls-files -u
printf '%s\n' 92 > port.txt
git add port.txt
GIT_EDITOR=: git rebase --continue
git log --reverse --oneline main..HEAD
git status --short
```

Expect two replayed commits and a clean state. If you still see an unmerged file after editing, stage the resolution. If Git never stops at the expected conflict, inspect the current branch, base and port changes before editing any file.

</details>

### Task 3. Transplant the API change after a squash merge

Create an old database branch, add API work on top of it and squash-merge the database change into main. Then delete the old branch name to simulate an already cleaned-up review. The API branch still starts from the old database commit. Run the deletion only in this exercise repository.

```bash
git switch main
git switch -c old-base
printf '%s\n' 'database=inventory' > database.txt
git add database.txt
git commit -m 'Set database name'
git switch -c dependent
printf '%s\n' 'endpoint=/inventory' > api.txt
git add api.txt
git commit -m 'Add inventory endpoint'
git switch main
git merge --squash old-base
git commit -m 'Accept database settings'
git branch -D old-base
git log --oneline --graph --all
```

Choose the old boundary and new base. Predict the number of commits and the path in the diff that will remain above main.

<details>
<summary>Hint — find the parent of the first API commit</summary>

The old database tip is still the parent of the API change. Find its ID even though the branch name is gone. Use that tip to exclude the database history from the selection and the branch with the squash commit as the destination.

</details>

<details>
<summary>Transplant and inspect</summary>

```bash
old_tip=$(git rev-parse dependent^)
git rebase --onto main "$old_tip" dependent
git log --oneline main..HEAD
git diff --name-only main HEAD
git status --short
```

Expect one API commit, `api.txt` as the only changed path and an empty short status. The selected range starts after the API commit's old parent. The squash commit supplies the database file on `main`, and the tree diff excludes that file when both tips have the same version.

</details>

### Transfer. Split one change and fold a later correction

A combined commit changes a health check and an operator note. Decide how you would split it if the health check may need a later adjustment while the note is already correct. Use an `edit` stop and choose the files for each replacement commit. Then create a fixup for the health check after the note commit and use autosquash. Predict which commit will contain the corrected health-check path.

<details>
<summary>Hint — keep the two responsibilities independent</summary>

At the edit stop, reset one parent before restaging. Save the health commit's ID before committing the note. The ID tells Git which earlier commit should absorb the check's correction.

</details>

<details>
<summary>Split the commit and check the autosquash result</summary>

```bash
git switch -c feature/health main
printf '%s\n' '/health' > probe.txt
printf '%s\n' 'Check the application before routing requests.' > operator-note.txt
git add probe.txt operator-note.txt
git commit -m 'Add check and note'
cat > ../split-sequence <<'EDITOR'
#!/usr/bin/env bash
read -r action hash rest < "$1" || exit 1
test "$action" = pick || exit 1
printf 'edit %s\n' "$hash" > "$1"
EDITOR
chmod +x ../split-sequence
GIT_SEQUENCE_EDITOR=../split-sequence git rebase -i main
git reset HEAD~1
git status --short
git add probe.txt
git commit -m 'Add health check'
check_tip=$(git rev-parse HEAD)
git add operator-note.txt
git commit -m 'Explain when to check health'
git rebase --continue
```

Now make the correction and inspect where it lands. With autosquash, the `--exec` check runs after the folded health change and again after the note. It tests that the corrected path remains available after each completed change.

```bash
printf '%s\n' '/healthz' > probe.txt
git add probe.txt
git commit --fixup="$check_tip"
GIT_SEQUENCE_EDITOR=: git rebase -i --autosquash --exec 'test "$(cat probe.txt)" = /healthz' main
git log --reverse --format=%s main..HEAD
git rev-list --count main..HEAD
git status --short
```

Expect two commits, with the corrected check in the first and the note in the second. If a third commit with a fixup subject remains, inspect the target of the fixup and whether it is in the selected replay range.

</details>

**Transfer question.** A teammate already based work on your combined commit. Would you publish the split over that branch? Explain which branch you would use for further work and how you would coordinate any rewrite.

<details>
<summary>Check the collaboration decision</summary>

**Advice.** Keep the shared history by default. You can make your follow-up on the shared lineage and show the split on a separate local branch. If you still need to replace the shared history, first agree with the teammate on the new base and how they will move their work.

</details>

### Success Criteria

- [ ] You can explain the two commit boundaries in Task 1 and show that the final files are identical to the draft tip. Neither surviving feature snapshot contains the dummy value.
- [ ] You can show the intermediate 91 and final 92 in Task 2 and explain why you staged a resolution before each continue.
- [ ] The API commit in Task 3 has the squash result as its parent. You can name the old boundary and show that the remaining diff contains only the API change.
- [ ] You can show two focused patches from the transfer and identify where the fixup's file change went. You can explain why the same rewrite is risky on a shared branch.

### Cleanup

This block returns to your starting directory, makes the disposable files writable, and removes them. Making them writable avoids confirmation prompts on read-only files in an interactive terminal. To keep the files, skip the block and exit the practice shell after noting the path in `practice_root`.

```bash
cd "$practice_parent" &&
  test -d "$practice_root/story/.git" &&
  chmod -R -- u+w "$practice_root" &&
  rm -r -- "$practice_root"
```

## Sources

- [Git reference: rebase](https://git-scm.com/docs/git-rebase)
- [Git 2.56.1: interactive rebase, conflicts and splitting commits](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-rebase.adoc)
- [Git 2.56.1: commit and fixup messages](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-commit.adoc)
- [Git 2.56.1: merge](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-merge.adoc)
- [Git 2.56.1: reset](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-reset.adoc)
- [Git 2.56.1: reflog](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-reflog.adoc)
- [Git 2.56.1: recorded resolutions](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-rerere.adoc)

## Next Module

[Module 4: The Safety Net — Undo and Recovery](../module-4-undo-recovery/)
