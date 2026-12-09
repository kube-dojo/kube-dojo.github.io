---
title: "Module 9: Automation and Customization — Hooks and Rerere"
description: "Write client-side hooks that inspect staged content and the first line of a commit message, replay a recorded rerere resolution, and diagnose a hook that does not run."
slug: prerequisites/git-deep-dive/module-9-hooks-rerere
revision_pending: false
sidebar:
  order: 9
---

> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 100–140 minutes (planning estimate for reading, practice and quiz)
>
> **Prerequisites**: [Module 8: Efficiency at Scale — Sparse Checkout and LFS](../module-8-scale/)

---

## Learning Outcomes

By the end of this module, you will be able to:

* **Design** a client-side `pre-commit` hook that reads staged blobs and exits non-zero so `git commit` aborts before it creates a commit.
* **Implement** a `commit-msg` hook that checks the first line of the commit message against a named subset of Conventional Commits 1.0.0.
* **Evaluate** `rerere.enabled`: record one conflict resolution, replay it on the same conflict, and see that Git still leaves the index for you to add.
* **Compare** `$GIT_DIR/hooks`, `core.hooksPath`, `init.templateDir` and `git hook` configuration as ways to place the same hook programs.
* **Diagnose** a hook that did not run by its file name, the hooks directory and the executable bit. When a hook does run, use its exit status and the working directory Git selected, and, for this lesson's pre-commit, the stage 0 blob that hook reads.

A paragraph that starts with Lesson advice recommends a choice. The exercise is a repository you can throw away.

## Why This Module Matters

**Hypothetical scenario.** You stage a small text change. Another buffer still holds a line you did not mean to include, and the message you were about to use is `WIP: fixing stuff`. A later check, on a CI runner or on a teammate's clone, can still reject the result.

Git hooks are programs Git runs at named points. The `githooks` manual says they "trigger actions at certain points in git's execution." A `pre-commit` hook that exits non-zero causes `git commit` to abort before creating a commit. A `commit-msg` hook can refuse the commit after it reads the message file. Those two hooks are bypassed by `git commit --no-verify`.

**Lesson advice.** The cheapest moment to look is while the change is only in your index and the commit object does not exist yet. Those two hooks do not replace review or a check that runs on a remote.

Rerere addresses a different cost. The `git-rerere` manual describes a long-lived topic branch that collides with the same upstream lines more than once. After you resolve that conflict by hand, Git can record the resolution and, the next time the same conflict appears, write the recorded result into the working tree. You still inspect the file and update the index.

## Part 1: Where Git runs a hook

By default the hooks directory is `$GIT_DIR/hooks`. `core.hooksPath` points Git at a different directory. The manual's example is `/etc/git/hooks`, so Git looks for `/etc/git/hooks/pre-receive` instead of `$GIT_DIR/hooks/pre-receive`. The path may be absolute or relative. A relative path is relative to the directory where the hooks run.

Before Git invokes a hook, it changes the working directory to the root of the working tree, or to `$GIT_DIR` when the repository is bare. Hooks triggered during a push (`pre-receive`, `update`, `post-receive`, `post-update` and `push-to-checkout`) are the exception: they always run in `$GIT_DIR`.

Git exports `GIT_DIR`, `GIT_WORK_TREE` and related variables so that a Git command inside the hook finds this repository. The manual says that a hook which must run Git in a foreign repository, or in another working tree of the same repository, should clear those variables first. Its example is `unset $(git rev-parse --local-env-vars)`.

A hook with the executable bit unset is ignored. Setting `core.hooksPath` to `/dev/null` disables all hooks. The manual says this "is usually only advisable for expert users and on a per-command basis," using `git -c core.hooksPath=/dev/null ...`.

**Predict.** An executable `pre-commit` sits in `$GIT_DIR/hooks`. You run one commit as `git -c core.hooksPath=/dev/null`. Does that `pre-commit` run?

<details>
<summary>Check this prediction</summary>

Setting `core.hooksPath` to `/dev/null` disables all hooks. That one commit does not run the repository's `pre-commit`.

</details>

```mermaid
graph LR
    A["pre-commit"] --> B["prepare-commit-msg"]
    B --> C["commit-msg"]
    C --> D["commit object"]
    D --> E["post-commit"]
```

The `git commit` hook order in that drawing is `pre-commit`, then `prepare-commit-msg`, then `commit-msg`, then the commit object, then `post-commit`.

That drawing is only the `git commit` path. `pre-commit` runs before Git obtains the proposed message, and a non-zero status aborts the commit. `prepare-commit-msg` runs after Git prepares the default message and before the editor. It is not suppressed by `--no-verify`. A non-zero status aborts the commit. The manual says this hook edits the message file and "should not be used as a replacement for the pre-commit hook." `commit-msg` receives the path of the message file. A non-zero status aborts the commit, and `git commit --no-verify` bypasses this hook. `post-commit` runs after the commit exists. The manual says it is "meant primarily for notification, and cannot affect the outcome of `git commit`."

`git commit --no-verify` bypasses `pre-commit` and `commit-msg`. It does not bypass `prepare-commit-msg`. `git push --no-verify` is separate: the `git-push` manual says that with `--no-verify` the pre-push hook "is bypassed completely."

`pre-merge-commit` is invoked by `git merge` after a merge that completed automatically, and `--no-verify` bypasses it. If the merge stops with conflicts, you commit the resolution separately. At that point `pre-merge-commit` does not run, and `pre-commit` does run if it is enabled.

## Part 2: A pre-commit hook that reads the index

`git commit` invokes `pre-commit` with no parameters. The hook below is the one the exercise writes. It is not a Git sample hook. Git's own sample `pre-commit` hook, when enabled, "prevents the introduction of non-ASCII filenames and lines with trailing whitespace."

The exercise lists staged paths with `git diff --cached --name-only --diff-filter=ACM -z`. In the diff manual, `A` is added, `C` is copied and `M` is modified. With `--name-only`, `-z` uses NUL as the output field terminator instead of quoting unusual path characters. The hook does not list deleted paths, because `D` is not in that filter.

For each path, `git show ":$file"` reads the blob in the index. The revisions manual says a colon followed by a path "names a blob object in the index at the given path," and a missing stage number names the stage 0 entry. The hook searches that blob for the exercise token `LAB_FORBIDDEN_TOKEN` with `grep -F`, and rejects a blob larger than 1048576 bytes. Both limits are the exercise's. They are not Git settings.

```text
#!/bin/bash
set -eu
set -o pipefail
error=0
while IFS= read -r -d '' file; do
  bytes=$(git show ":$file" | wc -c | tr -d '[:space:]')
  if [ "$bytes" -gt 1048576 ]; then
    printf '%s\n' "FATAL: File $file is larger than 1048576 bytes ($bytes bytes)." >&2
    error=1
  fi
  if git show ":$file" | grep -F 'LAB_FORBIDDEN_TOKEN' >/dev/null; then
    printf '%s\n' "FATAL: Forbidden token identified in $file" >&2
    error=1
  fi
done < <(git diff --cached --name-only --diff-filter=ACM -z || true)
if [ "$error" -ne 0 ]; then
  printf '%s\n' 'COMMIT ABORTED: Quality gates failed.' >&2
  exit 1
fi
printf '%s\n' 'Pre-commit validation passed.'
exit 0
```

`set -eu` and `set -o pipefail` are the exercise's shell settings for this file. A non-zero exit from the script is what makes `git commit` abort. The messages are the exercise's text, written to standard error on failure.

**Lesson advice.** Read the index blob, not the working-tree file, when the check is about what `git commit` will record. A path can differ between the working tree and the index.

## Part 3: Check the first line of the message

Conventional Commits 1.0.0 says a commit message should be structured as a type, an optional scope, a colon and a description, then an optional body and optional footers. The summary structure is `<type>[optional scope]: <description>`. The specification says a `fix` type "patches a bug" and correlates with PATCH in Semantic Versioning, and a `feat` type "introduces a new feature" and correlates with MINOR. A footer `BREAKING CHANGE:` or a `!` after the type or scope correlates with MAJOR. Types other than `fix` and `feat` are allowed. The summary cites `@commitlint/config-conventional` (the Angular convention) as recommending `build`, `chore`, `ci`, `docs`, `style`, `refactor`, `perf`, `test`, and others. It then says additional types "are not mandated by the Conventional Commits specification." A scope "is contained within parenthesis," and the specification's example is `feat(parser): add ability to parse arrays`.

The exercise hook does not implement that whole specification. It reads the message file, keeps only the first line, and accepts a line that matches this narrower pattern:

* the type is one of `build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor`, `style` or `test` (the two types the specification names, plus the additional types named in that summary, and not `revert`);
* an optional scope is parentheses of lowercase letters, digits and hyphens (the exercise's character rule, which the specification does not state);
* an optional `!`;
* a colon, a space and a description.

A later line, including a `BREAKING CHANGE` footer, is not checked. This exercise passes the message with `-m`. The first-line check reads that file. It does not describe a message Git generated for a merge. The rerere repository in the exercise is created with an empty template directory and does not have this hook.

```text
#!/bin/bash
set -eu
message_file=${1:?commit-msg requires the message file path}
message=$(cat -- "$message_file")
first_line=${message%%$'\n'*}
if ! printf '%s\n' "$first_line" | grep -qE '^(build|chore|ci|docs|feat|fix|perf|refactor|style|test)(\([a-z0-9-]+\))?!?: .+'; then
  printf '%s\n' 'COMMIT REJECTED: Invalid commit message format.' >&2
  exit 1
fi
exit 0
```

`commit-msg` takes one parameter, the path of the message file. The hook may edit that file. A non-zero status aborts the commit. `git commit --no-verify` bypasses it. The rejection line above is the exercise's text.

**Lesson advice.** Keep the exercise pattern labelled as a first-line check. Do not describe it as Conventional Commits 1.0.0 itself: the specification allows other type nouns, does not restrict scope characters to lowercase letters, digits and hyphens, and defines a body and footers that this hook ignores.

## Part 4: pre-push on the client

`pre-push` is called by `git push`. It receives two parameters, the name and the location of the destination remote. When the destination is not a named remote, the manual says both values are the same. The list of updates arrives on standard input, one line of the form:

```text
<local-ref> SP <local-object-name> SP <remote-ref> SP <remote-object-name> LF
```

The manual's example command is `git push origin master:foreign`, which would give a line like `refs/heads/master 67890 refs/heads/foreign 12345`, with the full object names. If the remote ref does not exist yet, `<remote-object-name>` is the all-zeroes object name. If a ref is being deleted, `<local-ref>` is `(delete)` and `<local-object-name>` is the all-zeroes object name. A non-zero status aborts the push without pushing anything. The manual says information about the rejection "may be sent to the user by writing to standard error." `git push --no-verify` bypasses this hook completely.

The exercise does not push. The paragraph above is the manual's description, not a second lab.

## Part 5: Hooks in the receiving repository

`pre-receive` and `update` are invoked by `git-receive-pack` when it reacts to `git push` and updates refs in its repository. They run in that receiving repository, in `$GIT_DIR`. `pre-receive` runs once for the receive operation. For each ref it reads a line `<old-oid> SP <new-oid> SP <ref-name> LF`. A non-zero status means none of the refs are updated. `update` runs just before each ref is updated. A zero exit allows that ref to be updated. A non-zero status prevents `git receive-pack` from updating that ref.

`post-receive` also runs from `git-receive-pack`, after the refs are updated. The manual says this hook "does not affect the outcome of `git receive-pack`."

This lesson does not state which of these programs a hosting service runs. The sentences above are the `githooks` manual's account of `git-receive-pack` on the repository that receives the push.

## Part 6: Rerere records one resolution and can replay it

The `git-rerere` manual tells you to set `rerere.enabled` to activate recording. The `rerere.enabled` configuration entry adds a default: rerere "is enabled if there is an `rr-cache` directory under the `$GIT_DIR`," for example because rerere was used in that repository before. Turning the variable off is a separate setting from never having created that directory.

With rerere active, `git merge` invokes `git rerere` when an automerge fails, and `git commit` invokes it when you commit a merge result. You do not have to run `git rerere` yourself for that recording. The manual also says `git rebase` runs `git rerere`.

What gets stored is the conflicted automerge, markers included, and the hand resolution. The manual says rerere "relies on the conflict markers in the file." If the file already contains lines that look like conflict markers, rerere "may fail to record a conflict resolution." The recorded files live under `rr-cache`.

On a later conflict with the same shape, a clean three-way merge of the earlier conflict, the earlier resolution and the current conflict is written to the working-tree file. The manual then says: "`git rerere` leaves the index file alone, so you still need to do the final sanity checks with `git diff` (or `git diff -c`) and `git add` when you are satisfied."

**Predict.** `rerere.enabled` is true and `rerere.autoUpdate` is unset. Git writes a recorded resolution into the worktree file. Is that path staged?

<details>
<summary>Check this prediction</summary>

`git rerere` leaves the index file alone. `rerere.autoUpdate` defaults to false, so the replayed path is not staged until you add it.

</details>

`rerere.autoUpdate` defaults to false. When it is true, rerere "updates the index with the resulting contents after it cleanly resolves conflicts using previously recorded resolutions." The exercise leaves the variable unset, so the replay updates the worktree file and leaves the index unmerged until `git add`.

`git rerere` with no arguments is the usual form. Of these subcommands, the exercise runs `forget`. It does not run `status`, `diff` or `gc`:

| Subcommand | What the manual says |
| --- | --- |
| `git rerere status` | Print paths with conflicts whose resolution rerere will record. |
| `git rerere diff` | Display diffs for the current state of the resolution. Extra arguments go to the system's `diff`. |
| `git rerere forget <pathspec>` | "Reset the conflict resolutions which rerere has recorded for the current conflicts in paths that match `<pathspec>`." |
| `git rerere gc` | Prune unresolved conflicts older than 15 days and resolved conflicts older than 60 days, unless `gc.rerereUnresolved` and `gc.rerereResolved` say otherwise. |

`forget` applies to current conflicts. It is not a command the manual describes for a clean worktree with no conflict in progress.

This lesson checks these English lines from `rerere.c`: `Recorded preimage for '%s'` (no period), `Recorded resolution for '%s'.`, `Resolved '%s' using previous resolution.`, `Updated preimage for '%s'` (no period) and `Forgot resolution for '%s'`.

**Lesson advice.** After a replay, read the worktree file and run `git diff`, then `git add` the path you accept. Do not treat a different punctuation as the same message. `rerere.autoUpdate` is the setting that updates the index on a clean reuse. Leaving it at the default means a replayed file is not staged yet.

## Part 7: The same programs in more than one repository

The `git-hook` manual documents configured hooks beside `$GIT_DIR/hooks`, `core.hooksPath` and `init.templateDir`. Those mechanisms do not do the same job.

`$GIT_DIR/hooks` is the default directory. A file there whose name matches a hook, and whose executable bit is set, is the hook Git runs when `core.hooksPath` is unset.

`core.hooksPath` replaces that directory for the repositories that see the setting. The manual calls it useful "where you'd like to centrally configure your Git hooks instead of configuring them on a per-repository basis," and "a more flexible and centralized alternative to having an `init.templateDir` where you've changed default hooks."

`init.templateDir`: "Specify the directory from which templates will be copied." On `git init`, the template directory is the first of these that is set: the `--template` argument, `$GIT_TEMPLATE_DIR`, `init.templateDir`, or the default `/usr/share/git-core/templates`. Files and directories whose names do not start with a dot "will be copied to the `$GIT_DIR` after it is created." Sample hooks in the default template "are all disabled by default." Enabling one means renaming it by removing the `.sample` suffix. The manual says those files are copied to `$GIT_DIR` after it is created. It also says running `git init` in an existing repository is safe: it will not overwrite things that are already there, and the primary reason for rerunning `git init` is to pick up newly added templates. That rerun still does not replace `core.hooksPath`, which points an existing repository at another hooks directory without copying those files into each `$GIT_DIR`. The exercise sets `init.templateDir` and then runs `git init` in a new directory, and checks that the new repository's `.git/hooks` contains the two executable files.

**Predict.** A repository already exists. You add a hook file under `init.templateDir` and you do not run `git init` again. Does `$GIT_DIR/hooks` gain that file?

<details>
<summary>Check this prediction</summary>

The template copy runs when `git init` creates `$GIT_DIR`. Rerunning `git init` picks up newly added templates and does not overwrite things that are already there. Changing the template directory without `git init` does not copy into a repository that already exists.

</details>

`git hook` can run programs named in configuration. `hook.<name>.command` is the program and `hook.<name>.event` is the hook event. The `git-hook` manual says configured hooks run "in the order they are discovered during the config parse," and "the default `<hook-name>` from the hookdir is run last." An event name Git does not recognize is ignored, so a wrapper can store its own events. This lesson does not describe a separately installed hook manager. Those are other programs, with their own releases, and this page does not state what they do.

**Illustrative.** This is the manual's shape for a configured hook, with a path inside a repository instead of a home directory. This exercise does not run these two lines. Question 6 asks for the order the `git-hook` manual states: configured commands in the order they are discovered during the config parse, and the hookdir script last.

```text
git config set hook.check-message.command ./hooks/commit-msg
git config set --append hook.check-message.event commit-msg
```

Aliases are a different kind of customization. An alias such as `co = checkout` is a name for a Git command. The alias manual says "aliases that hide existing Git commands are ignored except for deprecated commands." `st` is not a Git command, so the exercise's `alias.st status` is not ignored for that reason. A shell alias, prefixed with `!`, runs from the top-level directory of the repository, which may not be the current directory.

`git reset --soft` moves `HEAD` and leaves the index and working tree unchanged. The manual's example combines commits by running `git reset --soft HEAD~5` and then `git commit`. An alias that runs both commands must be a shell alias beginning with `!`. The lab uses `git reset --hard` to drop a commit it created. `--hard` resets the index and working tree to the target commit. It overwrites files and directories from that commit, may overwrite untracked files, and removes tracked files absent from the target.

By default, `git config --global` writes to `~/.gitconfig` or, when only the XDG global file exists, to `$XDG_CONFIG_HOME/git/config`. When `GIT_CONFIG_GLOBAL` names a file, Git reads global settings from that file and `git config --global` writes to it. Setting `GIT_CONFIG_NOSYSTEM` to true skips reading system-wide settings during normal configuration loading. The exercise sets `GIT_CONFIG_NOSYSTEM=1`, points `GIT_CONFIG_GLOBAL` at a file inside a new temporary directory, and checks the origin of `user.name` with `git config --global --show-origin` before setting `init.templateDir`.

When you do not pass `-b`, the initial branch name is the manual's default (currently `master`, but this will change to `main` when Git 3.0 is released). `init.defaultBranch` overrides that default. The exercise still passes `git init -b main`, so the branch name does not depend on the default.

**Lesson advice.** Use `core.hooksPath` when repositories that already exist must share one hooks directory. Use `init.templateDir` when you want `git init` to copy hook files into the new `$GIT_DIR`. Use `git hook` configuration when the hookdir script should run after configured commands. Do not point either path at a directory you do not mean to trust: Git runs the hook file whose name is the event it looks up, and only when that file is executable.

## Part 8: When a hook does not run

**Lesson advice.** The five checks below are this lesson's order, not an order the `githooks` manual requires. Use the name and the executable bit when a hook seems not to run. Use the exit status, the staged input and the repository directory when a hook does run.

1. **Name.** In the hooks directory, Git looks for a file named after the event, such as `pre-commit` or `commit-msg`. In the exercise, moving `pre-commit` to `pre-commit.bak` leaves no file named `pre-commit`. The commit proceeds.
2. **Executable bit.** "Hooks that don't have the executable bit set are ignored." The exercise clears the bit and the commit proceeds.
3. **Exit status.** For `pre-commit`, `prepare-commit-msg`, `commit-msg`, `pre-merge-commit`, `pre-push`, `pre-receive` and `update`, the manuals above say a non-zero status aborts or refuses the operation they name. `post-commit` and `post-receive` cannot affect that outcome. A non-zero exit is not one rule for every hook name.
4. **Staged content.** `pre-commit` in this lesson reads stage 0 blobs with `git show ":$path"`. A working-tree edit that is not staged is not in that blob.
5. **Repository and directory.** Git has already changed to the work-tree root (or to `$GIT_DIR` for a bare repository, and always to `$GIT_DIR` for the push-receive hooks). `GIT_DIR` and `GIT_WORK_TREE` are exported. A hook that runs Git in another repository has to clear the local Git variables or it will keep using this one.

**Lesson advice.** When a hook seems not to run, check the file name and the executable bit before changing the script. `git commit --no-verify` means `pre-commit` and `commit-msg` did not run. It is not a case of those hooks running and still allowing the commit. `git push --no-verify` bypasses `pre-push` during a push, not during a commit. When a hook does run, exits non-zero, and the operation still succeeds, check whether it is `post-commit` or `post-receive`, which cannot affect that outcome.

## Patterns and anti-patterns

**Lesson advice.** Match the mechanism to the moment the manual names. A pattern below is a use the cited manual supports. An anti-pattern is a reading that manual contradicts.

A `pre-commit` pattern is to read the stage 0 blob. The revisions manual says a missing stage number names a stage 0 entry. An edit that is only in the worktree is not that blob.

An anti-pattern is to read a successful `git commit --no-verify` as evidence that `pre-commit` ran and allowed the commit. That option bypasses `pre-commit` and `commit-msg`, so those hooks did not run.

An anti-pattern is to expect `init.templateDir` to change a repository that already exists without another `git init`. Rerunning `git init` picks up newly added templates and does not overwrite things that are already there. For a repository you will not reinitialize, `core.hooksPath` points Git at another hooks directory without copying files into `$GIT_DIR`.

A rerere pattern is to read the worktree file and run `git diff` before `git add`. The manual says `git rerere` leaves the index file alone, and `rerere.autoUpdate` defaults to false. When that variable is true, rerere updates the index after a clean reuse of a recorded resolution.

An anti-pattern is to use `post-commit` or `post-receive` to reject the operation. The manuals say those hooks cannot affect that outcome. For `git commit`, `pre-commit` and `commit-msg` abort the commit on a non-zero exit; for `git-receive-pack`, `pre-receive` and `update` prevent ref updates.

## Decision Framework

**Lesson advice.** Pick the hook whose manual entry matches the moment you care about, and name the bypass that still exists.

| You want | Mechanism | Boundary in the manual |
| --- | --- | --- |
| Inspect staged content before a commit exists | `pre-commit` | `git commit --no-verify` bypasses it. It takes no parameters. |
| Edit or create the default message | `prepare-commit-msg` | Not suppressed by `--no-verify`. The manual says not to use it as a replacement for `pre-commit`. |
| Reject a message file | `commit-msg` | `git commit --no-verify` bypasses it. The parameter is the message-file path. |
| Reject a push from the client | `pre-push` | `git push --no-verify` bypasses it completely. Input lines are on standard input. |
| Reject an update inside the receiving repository | `pre-receive` or `update`, via `git-receive-pack` | These run in the receiving `$GIT_DIR`. This lesson does not say what a hosting service runs. |
| Notice that a commit or a receive finished | `post-commit` or `post-receive` | Neither hook affects that outcome. |
| Reuse one conflict resolution | `rerere.enabled` | The index stays unchanged unless `rerere.autoUpdate` is true. |
| Copy hook files into a new repository | `init.templateDir` or `--template` | Files whose names do not start with a dot are copied to `$GIT_DIR` after it is created. Rerunning `git init` picks up newly added templates and does not overwrite things that are already there. |
| Share one hooks directory, including existing repositories | `core.hooksPath` | `/dev/null` disables all hooks. |
| Turn every hook off for one command | `git -c core.hooksPath=/dev/null` | The manual says this is usually only advisable for expert users and on a per-command basis. |

## Did You Know?

* **`--no-verify` is not every hook.** `git commit --no-verify` bypasses `pre-commit` and `commit-msg`. The `prepare-commit-msg` manual says that hook "is not suppressed by the `--no-verify` option."
* **An `rr-cache` directory turns rerere on.** `rerere.enabled` is enabled by default when `$GIT_DIR/rr-cache` already exists, even though the `git-rerere` manual also tells you to set the variable to activate recording.
* **`/dev/null` is a hooks directory.** `core.hooksPath` set to `/dev/null` disables all hooks. The per-command form is `git -c core.hooksPath=/dev/null ...`.

## Common Mistakes

| Mistake | What the manuals say | Lesson advice |
| --- | --- | --- |
| The hook file is not executable | Hooks without the executable bit are ignored. | Set the bit, or expect Git to skip the file. |
| `git commit --no-verify` was used as a temporary bypass | It bypasses `pre-commit` and `commit-msg`, and it does not suppress `prepare-commit-msg`. | Re-run the commit without `--no-verify` when those two checks should run. |
| A `post-commit` script exits 1 to reject the commit | `post-commit` cannot affect the outcome of `git commit`. | Put a rejecting check in `pre-commit` or `commit-msg`. |
| `git rerere forget` is run with no conflict in progress | `forget` resets resolutions for the current conflicts that match the pathspec. | Run it while that path is an in-progress conflict, as the exercise does. |
| The exercise's first-line pattern is called the Conventional Commits specification | The specification allows other types, a body and footers, and does not define the exercise's scope character set. | Call the pattern the exercise's first-line check. |
| `core.hooksPath` is set and `$GIT_DIR/hooks` is also expected to run | `core.hooksPath` is the directory Git looks in instead of `$GIT_DIR/hooks`. | Use one directory. Configured `git hook` commands are separate, and the hookdir script runs last. |
| `git init` with no `-b` is described as creating `main` | The default name is currently `master` until Git 3.0, overridable with `init.defaultBranch`. | Pass `-b`, or set `init.defaultBranch`, when the name must be `main`. |

## Quiz

<details><summary>Question 1. A commit created with git commit --no-verify contains a token the exercise pre-commit would reject. Which of pre-commit, commit-msg and prepare-commit-msg ran?</summary>

Answer: `pre-commit` and `commit-msg` did not run. `prepare-commit-msg` is not suppressed by `--no-verify`. A successful commit under that option is not evidence that `pre-commit` allowed the token.

</details>

<details><summary>Question 2. pre-commit exists, the commit includes a staged token the hook rejects, and the commit still succeeds. Name two causes this lesson demonstrated or cited.</summary>

Answer: The hook file is not executable, so Git ignores it, or its name is not `pre-commit`. Separately, `git commit --no-verify` bypasses `pre-commit` even when the file is executable. The exercise demonstrates the rename, the missing executable bit and `--no-verify`.

</details>

<details><summary>Question 3. A push sends two ref updates. In the receiving repository, pre-receive exits non-zero. Which refs changed, and where did that hook run?</summary>

Answer: None of the refs changed. `git-receive-pack` runs `pre-receive` in the receiving repository, in `$GIT_DIR`, and a non-zero status means none of the refs are updated. This lesson does not say whether a hosting service runs that hook.

</details>

<details><summary>Question 4. rerere.autoUpdate is true, and a later conflict is a clean reuse of a recorded resolution. What does rerere do to the index?</summary>

Answer: It updates the index with the resulting contents. That is the opposite of the default. When the variable is unset, `git rerere` leaves the index file alone until you add the path.

</details>

<details><summary>Question 5. A teammate says git rerere forget path drops that path's recorded resolution any time you run it. What does the manual say the pathspec applies to?</summary>

Answer: It resets resolutions rerere has recorded for the current conflicts in paths that match the pathspec. The exercise runs it while a rebase is stopped on a conflict.

</details>

<details><summary>Question 6. One command must skip every hook, every new repository must receive hook files, and a configured command must run before the hookdir script. Which mechanism does each job, and what runs last?</summary>

Answer: `git -c core.hooksPath=/dev/null` skips hooks for one command. The manual says that is usually only advisable for expert users and on a per-command basis. `init.templateDir` or `--template` is copied when `git init` creates `$GIT_DIR`, and rerunning `git init` picks up newly added templates without overwriting files that are already there. `hook.<name>.command` with `hook.<name>.event` is the configured command. Configured commands run in the order they are discovered, and the hookdir script runs last. The exercise runs the directory mechanisms and does not run `git hook`.

</details>

## Hands-On Exercise

**Hypothetical scenario.** You have a new temporary directory and no network. A repository you are about to create must refuse a staged token and a staged blob over 1048576 bytes, accept one clean file, and still let you see what `--no-verify`, a renamed hook and a missing executable bit each change. A second repository, with those hooks absent, must record one rerere resolution and replay it. Along the way you compare the hooks directory in `$GIT_DIR` with `core.hooksPath`.

You need Bash and Git. Work in one fresh Bash session. Each task states the goal first. Closed hints come before a closed solution. Write the commands for the goal before you open a hint or the solution. Stop if a command fails. Setup and the cleanup task stay open, because every later check depends on that session. The setup clears Git's local environment variables by unsetting each name that `git rev-parse --local-env-vars` lists (the manual lists names, not values), drops aliases, and points Git at a temporary global configuration file. Those changes last until you close the session. The exercise sets `GIT_CONFIG_GLOBAL` so the global writes go to the lab file, then checks the origin of `user.name` with `git config --global --show-origin`.

### Setup

Goal: isolate this session from your real Git configuration, copy two executable hooks into a new repository with `init.templateDir`, and confirm the shell is at that repository's work tree root.

<details>
<summary>Hint 1. Why the temporary configuration file exists</summary>

The setup sets `GIT_CONFIG_GLOBAL` to a file inside the temporary directory. Git reads global settings from that file, and `git config --global` writes to it.

</details>

<details>
<summary>Hint 2. What a copied hook must have</summary>

`git init` copies template files whose names do not start with a dot into the new `$GIT_DIR`. A hook without the executable bit is ignored. The setup runs `chmod +x` on the template hooks before `git init`.

</details>

The block below is the check for this goal.

```bash
git_local_env=$(git rev-parse --local-env-vars) || exit
while IFS= read -r variable; do
  unset "$variable" || exit
done <<< "$git_local_env"
unalias -a
unset CDPATH GIT_EXTERNAL_DIFF GIT_DIFF_OPTS
lab_root=$(mktemp -d) || exit
export GIT_CONFIG_NOSYSTEM=1
export GIT_CONFIG_GLOBAL="$lab_root/lab.gitconfig"
export GIT_ATTR_NOSYSTEM=1
export XDG_CONFIG_HOME="$lab_root/xdg"
export LC_ALL=C
export GIT_EDITOR=true
export GIT_PAGER=cat
cd -- "$lab_root" || exit
lab_root=$(pwd -P) || exit
git config --global user.name 'Lab Learner'
git config --global user.email learner@example.invalid
git config --global commit.gpgSign false
git config --global init.defaultBranch main
origin=$(git config --global --show-origin --get user.name) || exit
printf '%s\n' "$origin"
case "$origin" in
  file:"$lab_root"/lab.gitconfig*) printf '%s\n' 'check: global config is the lab file' ;;
  *) printf '%s\n' 'check: global config escaped'; exit 1 ;;
esac
mkdir -p "$lab_root/templates/hooks" "$lab_root/empty-template" || exit
cat > "$lab_root/templates/hooks/pre-commit" <<'EOF'
#!/bin/bash
set -eu
set -o pipefail
error=0
while IFS= read -r -d '' file; do
  bytes=$(git show ":$file" | wc -c | tr -d '[:space:]')
  if [ "$bytes" -gt 1048576 ]; then
    printf '%s\n' "FATAL: File $file is larger than 1048576 bytes ($bytes bytes)." >&2
    error=1
  fi
  if git show ":$file" | grep -F 'LAB_FORBIDDEN_TOKEN' >/dev/null; then
    printf '%s\n' "FATAL: Forbidden token identified in $file" >&2
    error=1
  fi
done < <(git diff --cached --name-only --diff-filter=ACM -z || true)
if [ "$error" -ne 0 ]; then
  printf '%s\n' 'COMMIT ABORTED: Quality gates failed.' >&2
  exit 1
fi
printf '%s\n' 'Pre-commit validation passed.'
exit 0
EOF
cat > "$lab_root/templates/hooks/commit-msg" <<'EOF'
#!/bin/bash
set -eu
message_file=${1:?commit-msg requires the message file path}
message=$(cat -- "$message_file")
first_line=${message%%$'\n'*}
if ! printf '%s\n' "$first_line" | grep -qE '^(build|chore|ci|docs|feat|fix|perf|refactor|style|test)(\([a-z0-9-]+\))?!?: .+'; then
  printf '%s\n' 'COMMIT REJECTED: Invalid commit message format.' >&2
  exit 1
fi
exit 0
EOF
chmod +x "$lab_root/templates/hooks/pre-commit" "$lab_root/templates/hooks/commit-msg"
git config --global init.templateDir "$lab_root/templates"
git init -q -b main project
cd -- project || exit
if test "$(git rev-parse --show-toplevel)" = "$(pwd -P)"; then
  printf '%s\n' 'check: work tree root'
else
  printf '%s\n' 'check: work tree root mismatch'
  exit 1
fi
if test -x .git/hooks/pre-commit && test -x .git/hooks/commit-msg; then
  printf '%s\n' 'check: hooks executable'
else
  printf '%s\n' 'check: hooks missing'
  exit 1
fi
```

`check: global config is the lab file` means `git config --global` is using the temporary file. `check: hooks executable` means `git init` copied both hook files from `init.templateDir` and the executable bit is set. `check: work tree root` means the shell is at the root Git will use as the hook working directory for this non-bare repository.

### Task 1. Accept a staged file and record a status alias

Goal: stage one small text file, commit it with a first line the exercise pattern accepts, and record a global alias named `st` for `status`.

<details>
<summary>Hint 1. Which blob pre-commit reads</summary>

`pre-commit` in this exercise reads the stage 0 blob. `git add` is what puts `clean.yaml` into that blob before `git commit`.

</details>

<details>
<summary>Hint 2. Why this first line is accepted</summary>

The exercise pattern accepts a type from its named list, then a colon, a space and a description. `feat: add the clean manifest` is that shape. This exercise records the manual's example `st = status`. The alias manual ignores aliases that hide existing Git commands, except deprecated commands.

</details>

<details>
<summary>Hint 3. If the commit aborts</summary>

`git add` the file, then `git commit -m` with a first line of the form `feat:` plus a description. If you see `FATAL:`, the staged blob failed the exercise hook. Record the alias with `git config --global alias.st status`.

</details>

<details>
<summary>Solution for Task 1</summary>

```bash
printf '%s\n' 'apiVersion: v1' > clean.yaml
git add clean.yaml
git commit -m 'feat: add the clean manifest'
git config --global alias.st status
git config --global --get alias.st
printf '%s\n' 'check: alias recorded'
```

</details>

The hook prints `Pre-commit validation passed.` The commit subject is `feat: add the clean manifest`. `git config --global --get alias.st` prints `status`, confirming the stored value. The alias manual uses `st = status` as an example.

### Task 2. Reject a token and a large blob

Goal: make commits abort for a small staged token and for a staged blob larger than 1048576 bytes. For a staged token in a file that stays under 1048576 bytes, check whether the token check reports a match.

<details>
<summary>Hint 1. What a non-zero pre-commit does</summary>

A non-zero exit from `pre-commit` makes `git commit` abort before it creates a commit. The hook's own lines name the path and, for the large blob, the byte count.

</details>

<details>
<summary>Hint 2. Leave the repository clean for the next task</summary>

After each aborted commit, remove the staged path from the index and delete the worktree file. The last successful commit must still be the clean manifest.

</details>

<details>
<summary>Hint 3. If a token file under the cap is accepted</summary>

Stage the small token file and expect the commit to abort, then remove it from the index and the worktree. For a file that stays under 1048576 bytes and starts with the token, check whether the commit aborts. Expect the commit to abort for a file larger than that cap. If the file under the cap is accepted, the token check did not report a match.

</details>

<details>
<summary>Solution for Task 2</summary>

```bash
printf '%s\n' 'token=LAB_FORBIDDEN_TOKEN' > secret.sh
git add secret.sh
if git commit -m 'feat: add a forbidden token'; then
  printf '%s\n' 'check: secret accepted'
  exit 1
fi
printf '%s\n' 'check: secret rejected'
git rm --cached -q -f secret.sh
rm -f secret.sh
{
  printf '%s\n' 'LAB_FORBIDDEN_TOKEN'
  dd if=/dev/zero bs=1024 count=200 status=none
} > wide.sh
git add wide.sh
if git commit -m 'feat: add a wide token file'; then
  printf '%s\n' 'check: wide token accepted'
  exit 1
fi
printf '%s\n' 'check: wide token rejected'
git rm --cached -q -f wide.sh
rm -f wide.sh
dd if=/dev/zero of=huge.bin bs=1048576 count=2 status=none
git add huge.bin
if git commit -m 'feat: add a large file'; then
  printf '%s\n' 'check: large accepted'
  exit 1
fi
printf '%s\n' 'check: large rejected'
git rm --cached -q -f huge.bin
rm -f huge.bin
```

</details>

The hook's token line is `FATAL: Forbidden token identified in $file`, and a failing check prints `COMMIT ABORTED: Quality gates failed.` The wide file stays under 1048576 bytes, so the size check does not name it. The large-file line names the path and the byte count. The exercise file for that check is 2097152 bytes.

### Task 3. Bypass both hooks

Goal: create one commit that both hooks would have rejected, then return the branch to the previous commit.

<details>
<summary>Hint 1. Which hooks this option skips</summary>

`git commit --no-verify` bypasses `pre-commit` and `commit-msg`. It does not mean those hooks ran and allowed the commit.

</details>

<details>
<summary>Hint 2. How to drop that commit</summary>

`git reset --hard` resets the index and working tree to the target commit. It can overwrite untracked files, so run this step in the disposable repository after creating the test commit.

</details>

<details>
<summary>Hint 3. If the commit is refused</summary>

Pass `--no-verify` on `git commit`, then return to the previous commit with `git reset --hard HEAD~1`. If the commit is refused, that option was not the one this task uses.

</details>

<details>
<summary>Solution for Task 3</summary>

```bash
printf '%s\n' 'token=LAB_FORBIDDEN_TOKEN' > secret.sh
git add secret.sh
git commit --no-verify -m 'not a conventional message'
printf '%s\n' 'check: no-verify committed'
git reset --hard HEAD~1
```

</details>

`--no-verify` bypasses `pre-commit` and `commit-msg`, so the test commit can contain the staged token and the message that fails the exercise pattern. `git reset --hard HEAD~1` returns the branch, index and working tree to the previous commit and removes the tracked `secret.sh` added by the test commit.

### Task 4. A renamed hook and a non-executable hook

Goal: show that a staged token is committed when the hook file has the wrong name, and again when the executable bit is unset. Restore the name and the bit before you finish.

<details>
<summary>Hint 1. The name Git looks up</summary>

Git looks for `pre-commit` in the hooks directory. Moving the file to `pre-commit.bak` leaves no file under the name Git looks up.

</details>

<details>
<summary>Hint 2. The bit Git requires</summary>

Hooks that do not have the executable bit set are ignored. `commit-msg` still runs, so the first line still has to match the exercise pattern.

</details>

<details>
<summary>Hint 3. If the token is still rejected</summary>

Move `pre-commit` aside and create the first test commit. Once it succeeds, run `git reset --hard HEAD~1`. Move the file back, clear the executable bit, and create the second test commit. After it succeeds, run the same reset again to remove the test commit and its token file. Restore the executable bit at the end. If the hook prints `FATAL: Forbidden token`, check the file name and executable bit for that attempt.

</details>

<details>
<summary>Solution for Task 4</summary>

```bash
mv .git/hooks/pre-commit .git/hooks/pre-commit.bak
printf '%s\n' 'token=LAB_FORBIDDEN_TOKEN' > secret.sh
git add secret.sh
git commit -m 'feat: add a token while the hook is renamed'
printf '%s\n' 'check: renamed hook did not run'
git reset --hard HEAD~1
mv .git/hooks/pre-commit.bak .git/hooks/pre-commit
chmod a-x .git/hooks/pre-commit
printf '%s\n' 'token=LAB_FORBIDDEN_TOKEN' > secret.sh
git add secret.sh
git commit -m 'feat: add a token while the hook is not executable'
printf '%s\n' 'check: non-executable hook did not run'
git reset --hard HEAD~1
chmod +x .git/hooks/pre-commit
```

</details>

Both commits succeed. The first has no `pre-commit` file under that name. The second has the file, and the executable bit is unset, so Git ignores it. `chmod +x` adds the execute bit, except where the process umask blocks it, before the next task. `commit-msg` still runs in this task, and both messages match the exercise pattern, which is why the commits are not rejected for their first line.

### Task 5. Reject one first line and accept another

Goal: reject the first line `WIP: fixing stuff`, then accept `docs: record an empty note`, without adding a new file.

<details>
<summary>Hint 1. What commit-msg inspects</summary>

This hook reads the message file and keeps only the first line. A non-zero status aborts the commit. `git commit --no-verify` is not the point of this task.

</details>

<details>
<summary>Hint 2. A commit with the same tree</summary>

The exercise uses `--allow-empty` with both hooks enabled, so `pre-commit` runs first and `commit-msg` runs if `pre-commit` succeeds. The exercise's `commit-msg` checks the first line.

</details>

<details>
<summary>Hint 3. If you see COMMIT REJECTED</summary>

Use `git commit --allow-empty -m` with `WIP: fixing stuff`, then the same form with `docs: record an empty note`. `COMMIT REJECTED` means the first line missed the exercise pattern.

</details>

<details>
<summary>Solution for Task 5</summary>

```bash
if git commit --allow-empty -m 'WIP: fixing stuff'; then
  printf '%s\n' 'check: bad message accepted'
  exit 1
fi
printf '%s\n' 'check: bad message rejected'
git commit --allow-empty -m 'docs: record an empty note'
printf '%s\n' 'check: good message committed'
```

</details>

`WIP: fixing stuff` does not match the exercise pattern, so the hook prints `COMMIT REJECTED: Invalid commit message format.` `docs: record an empty note` matches. `pre-commit` runs before `commit-msg`, so a message that is rejected still comes after `pre-commit` has exited zero. The success line from that hook is `Pre-commit validation passed.`

### Task 6. Staged content, one hooks path, and a hook that cannot reject

Before you run the block, answer this: if `clean.yaml` contains `LAB_FORBIDDEN_TOKEN` only in the worktree, and you do not stage that change, does `pre-commit` reject an empty commit?

<details>
<summary>Check this prediction</summary>

`pre-commit` reads the stage 0 blob. An unstaged edit is not that blob, so the token in the worktree does not abort the commit.

</details>

Goal: confirm an unstaged token does not abort a commit, confirm one command with `core.hooksPath` set to `/dev/null` commits a staged token, confirm a second hooks directory is the one that runs, confirm a `post-commit` that exits non-zero still leaves the commit in place, and confirm the shell is in the repository Git selected.

<details>
<summary>Hint 1. Two different hooks directories</summary>

`$GIT_DIR/hooks` is the default. `core.hooksPath` replaces that directory for the command that sees the setting. `/dev/null` disables all hooks for that command. A second directory is how you see a different `pre-commit` run.

</details>

<details>
<summary>Hint 2. Exit status is not one rule</summary>

`pre-commit` exiting non-zero aborts `git commit` before a commit exists. `post-commit` cannot affect the outcome of `git commit`, so an exit of 1 from that file still leaves the commit. Remove that file before the task ends. The work tree root is the directory Git uses for this non-bare repository.

</details>

<details>
<summary>Hint 3. If the unstaged token is rejected</summary>

Append the token without `git add`, then commit with `--allow-empty`. A later commit sets `core.hooksPath` to `/dev/null` for that command only. The block prints `check: unstaged token rejected` if the first commit command fails. Read Git's error to see what stopped it.

</details>

This exercise does not run `git hook`.

<details>
<summary>Solution for Task 6</summary>

```bash
printf '%s\n' 'token=LAB_FORBIDDEN_TOKEN' >> clean.yaml
if git commit --allow-empty -m 'docs: leave an unstaged token'; then
  printf '%s\n' 'check: unstaged token ignored'
else
  printf '%s\n' 'check: unstaged token rejected'
  exit 1
fi
git checkout -- clean.yaml
printf '%s\n' 'token=LAB_FORBIDDEN_TOKEN' > secret.sh
git add secret.sh
git -c core.hooksPath=/dev/null commit -m 'feat: commit while hooks are disabled'
printf '%s\n' 'check: hooks path disabled'
git reset --hard HEAD~1
mkdir -p "$lab_root/central-hooks"
cat > "$lab_root/central-hooks/pre-commit" <<'EOF'
#!/bin/bash
set -eu
printf '%s\n' 'central pre-commit ran'
exit 0
EOF
chmod +x "$lab_root/central-hooks/pre-commit"
git -c core.hooksPath="$lab_root/central-hooks" commit --allow-empty -m 'docs: use the central hooks directory'
printf '%s\n' 'check: central hooks path ran'
printf '%s\n' '#!/bin/bash' 'set -eu' 'exit 1' > .git/hooks/post-commit
chmod +x .git/hooks/post-commit
git commit --allow-empty -m 'docs: post-commit cannot reject'
printf '%s\n' 'check: post-commit exit ignored'
rm -f .git/hooks/post-commit
top=$(git rev-parse --show-toplevel)
if test "$top" = "$(pwd -P)"; then
  printf '%s\n' 'check: selected repository'
else
  printf '%s\n' 'check: selected repository mismatch'
  exit 1
fi
```

</details>

`check: unstaged token ignored` means the token was only in the worktree. `check: hooks path disabled` means the staged token was committed while `core.hooksPath` was `/dev/null`. `central pre-commit ran` is the script in the second hooks directory. `check: post-commit exit ignored` means the commit exists even though `post-commit` exited 1. `check: selected repository` means the shell is at the work tree root of the repository Git is using. `git checkout` restored `clean.yaml` from the index before the later commits.

### Task 7. Record a resolution and replay it

This repository is created with `--template` pointed at an empty directory, so the commit-msg hook from the template is not copied. `rerere.enabled` is set only here. `rerere.autoUpdate` stays unset.

Goal: record one resolution, replay it on the same conflict during a rebase, and see the path still unmerged until you add it.

<details>
<summary>Hint 1. What replay does not stage</summary>

`git rerere` leaves the index file alone unless `rerere.autoUpdate` is true. This task leaves that variable unset, so a replayed file can show the recorded line and still be unmerged.

</details>

<details>
<summary>Hint 2. When forget applies</summary>

`git rerere forget` resets resolutions for the current conflicts that match the pathspec. Run it while the rebase is stopped on that conflict, then add the path and continue.

</details>

Before this block, write what you expect `git diff --diff-filter=U` to list after the rebase stops. The `U` filter selects unmerged paths. Part 6 predicted the index when `rerere.autoUpdate` is unset.

<details>
<summary>Check this prediction</summary>

The replay can show the recorded line in the worktree while `git diff --diff-filter=U` still lists the path. `rerere.autoUpdate` defaults to false.

</details>

<details>
<summary>Hint 3. Inspect unmerged paths</summary>

After the rebase stops, read the worktree file and `git diff --name-only --diff-filter=U`. Then run `git rerere forget`, `git add`, and `git rebase --continue`. If the rebase has not finished, inspect unmerged paths.

</details>

<details>
<summary>Solution for Task 7</summary>

```bash
cd -- "$lab_root" || exit
git init -q -b main --template="$lab_root/empty-template" rerere-lab
cd -- rerere-lab || exit
git config rerere.enabled true
printf '%s\n' 'version: "1.0"' > app-config.yaml
git add app-config.yaml
git commit -q -m 'Add the initial config'
git checkout -q -b feature
printf '%s\n' 'version: "2.0-beta"' > app-config.yaml
git commit -q -am 'Update the config to beta'
git checkout -q main
printf '%s\n' 'version: "1.1"' > app-config.yaml
git commit -q -am 'Bump the version to 1.1'
if git merge feature; then
  printf '%s\n' 'check: merge succeeded'
  exit 1
fi
printf '%s\n' 'check: merge conflicted'
printf '%s\n' 'version: "2.0-beta"' > app-config.yaml
git add app-config.yaml
git commit -q -m 'Merge feature and keep the beta line'
git reset --hard HEAD~1
git checkout -q feature
if git rebase main; then
  printf '%s\n' 'check: rebase clean'
  exit 1
fi
printf '%s\n' 'check: rebase stopped'
if grep -F 'version: "2.0-beta"' app-config.yaml; then
  printf '%s\n' 'check: replayed beta'
else
  printf '%s\n' 'check: replay missed'
  exit 1
fi
unmerged=$(git diff --name-only --diff-filter=U -- app-config.yaml)
printf '%s\n' "unmerged:${unmerged}"
git rerere forget -- app-config.yaml
printf '%s\n' 'version: "2.0-beta"' > app-config.yaml
git add app-config.yaml
git rebase --continue
printf '%s\n' 'check: rebase continued'
```

</details>

The conflicted merge prints `Recorded preimage for 'app-config.yaml'` with no period. The merge commit prints `Recorded resolution for 'app-config.yaml'.` with a period. The rebase prints `Resolved 'app-config.yaml' using previous resolution.` and stops, because the index is still unmerged. `unmerged:app-config.yaml` is that unmerged path. `git rerere forget` then prints `Updated preimage for 'app-config.yaml'` and `Forgot resolution for 'app-config.yaml'`. The last `git add` and `git rebase --continue` finish the rebase. `GIT_EDITOR=true` was set in setup so continue does not open an editor.

### Task 8. Remove the temporary directory

Goal: the cleanup block leaves the shell in `/` and then removes the temporary directory the setup created.

<details>
<summary>Hint 1. The cleanup block</summary>

The setup created the directory with `mktemp`. The cleanup block changes to `/` and then removes that directory.

</details>

<details>
<summary>Hint 2. What success looks like</summary>

The directory no longer exists afterwards. This exercise does not write `$HOME/.gitconfig`.

</details>

The block below is the check for this goal.

```bash
cd / || exit
rm -rf "$lab_root"
if test ! -d "$lab_root"; then
  printf '%s\n' 'check: lab directory removed'
else
  printf '%s\n' 'check: lab directory remains'
  exit 1
fi
```

This exercise removes the temporary directory and then checks that the directory is gone.

**Reflect.** The same choice applies when the repositories are not this temporary directory. A team keeps three repositories that already exist and will create two more. They want the same hook programs in all five. They will not run `git init` again in the three that already exist. The hooks directory would be maintained by another group. Write which mechanism you would use for the three existing repositories, which mechanism can copy hook files into the two new ones, and what breaks if that shared directory is one you do not trust.

<details>
<summary>Self-check</summary>

For a repository you will not reinitialize, `core.hooksPath` points Git at one hooks directory without copying files into `$GIT_DIR`. `init.templateDir` copies files whose names do not start with a dot when `git init` creates `$GIT_DIR`, and a later `git init` picks up newly added templates without overwriting files that are already there. This exercise does not run `git hook`. If the path is a directory you do not trust, Git runs the hook file whose name is the event it looks up, and only when that file is executable.

</details>

**Success Criteria:**

- [ ] The setup prints `check: global config is the lab file` when the origin is the lab file, and `check: hooks executable` when both hook files are executable.
- [ ] Check that the token commit and the 2097152-byte commit abort, and that `git commit --no-verify` creates a commit. The wide file stays under 1048576 bytes, so the size check does not apply to it.
- [ ] The renamed hook and the non-executable hook did not reject the token.
- [ ] `WIP: fixing stuff` was rejected and `docs: record an empty note` was committed.
- [ ] An unstaged token did not abort a commit, `core.hooksPath=/dev/null` committed a staged token, the second hooks directory printed `central pre-commit ran`, and `post-commit` exiting 1 still left a commit.
- [ ] `check: selected repository` printed, and `check: lab directory removed` printed after the last task.
- [ ] After the rebase stops, check that `app-config.yaml` contains `version: "2.0-beta"` and that `git diff --diff-filter=U` still lists that path.
- [ ] `git rerere forget` printed both the updated-preimage line and the forgot-resolution line, and the rebase then completed.

## Sources

- [Git 2.56.1: githooks](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/githooks.adoc)
- [Git 2.56.1: git-commit](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-commit.adoc)
- [Git 2.56.1: git-push](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-push.adoc)
- [Git 2.56.1: git-init](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-init.adoc)
- [Git 2.56.1: init.* configuration](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/config/init.adoc)
- [Git 2.56.1: core.* configuration](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/config/core.adoc)
- [Git 2.56.1: git-rerere](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-rerere.adoc)
- [Git 2.56.1: rerere.* configuration](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/config/rerere.adoc)
- [Git 2.56.1: rerere.c message strings](https://raw.githubusercontent.com/git/git/v2.56.1/rerere.c)
- [Git 2.56.1: git-hook](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-hook.adoc)
- [Git 2.56.1: alias.* configuration](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/config/alias.adoc)
- [Git 2.56.1: git-reset](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-reset.adoc)
- [Git 2.56.1: revisions](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/revisions.adoc)
- [Git 2.56.1: diff options](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/diff-options.adoc)
- [Git 2.56.1: git configuration](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-config.adoc)
- [Git 2.56.1: environment variables](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git.adoc)
- [Git 2.56.1: git-rebase](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-rebase.adoc)
- [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/)

## Next Module

[Module 10: Bridge to GitOps — The Infrastructure Source](../module-10-gitops-bridge/)
