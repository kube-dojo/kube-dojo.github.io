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
* **Diagnose** a hook that did not run, by its file name, executable bit, exit status, staged content and the repository Git has selected.

## Why This Module Matters

**Hypothetical scenario.** You stage a small text change. Another buffer still holds a line you did not mean to include, and the message you were about to use is `WIP: fixing stuff`. A later check, on a CI runner or on a teammate's clone, can still reject the result. The cheapest moment to look is while the change is only in your index and the commit object does not exist yet.

Git hooks are programs Git runs at named points. The `githooks` manual says they "trigger actions at certain points in git's execution." A `pre-commit` hook that exits non-zero causes `git commit` to abort before creating a commit. A `commit-msg` hook can refuse the commit after it reads the message file. Those two hooks are bypassed by `git commit --no-verify`. They do not replace review or a check that runs on a remote.

Rerere addresses a different cost. The `git-rerere` manual describes a long-lived topic branch that collides with the same upstream lines more than once. After you resolve that conflict by hand, Git can record the resolution and, the next time the same conflict appears, write the recorded result into the working tree. You still inspect the file and update the index.

## Part 1: Where Git runs a hook

By default the hooks directory is `$GIT_DIR/hooks`. `core.hooksPath` points Git at a different directory. The manual's example is `/etc/git/hooks`, so Git looks for `/etc/git/hooks/pre-receive` instead of `$GIT_DIR/hooks/pre-receive`. The path may be absolute or relative. A relative path is relative to the directory where the hooks run.

Before Git invokes a hook, it changes the working directory to the root of the working tree, or to `$GIT_DIR` when the repository is bare. Hooks triggered during a push (`pre-receive`, `update`, `post-receive`, `post-update` and `push-to-checkout`) are the exception: they always run in `$GIT_DIR`.

Git exports `GIT_DIR`, `GIT_WORK_TREE` and related variables so that a Git command inside the hook finds this repository. The manual says that a hook which must run Git in a foreign repository, or in another working tree of the same repository, should clear those variables first. Its example is `unset $(git rev-parse --local-env-vars)`.

A hook with the executable bit unset is ignored. Setting `core.hooksPath` to `/dev/null` disables all hooks. The manual says this "is usually only advisable for expert users and on a per-command basis," using `git -c core.hooksPath=/dev/null ...`.

```mermaid
graph LR
    A["pre-commit"] --> B["prepare-commit-msg"]
    B --> C["commit-msg"]
    C --> D["commit object"]
    D --> E["post-commit"]
```

That drawing is only the `git commit` path. `pre-commit` runs before Git obtains the proposed message, and a non-zero status aborts the commit. `prepare-commit-msg` runs after Git prepares the default message and before the editor. It is not suppressed by `--no-verify`. A non-zero status aborts the commit. The manual says this hook edits the message file and "should not be used as a replacement for the pre-commit hook." `commit-msg` receives the path of the message file. A non-zero status aborts the commit, and `git commit --no-verify` bypasses this hook. `post-commit` runs after the commit exists. The manual says it is "meant primarily for notification, and cannot affect the outcome of `git commit`."

`git commit --no-verify` bypasses `pre-commit` and `commit-msg`. It does not bypass `prepare-commit-msg`. `git push --no-verify` is separate: the `git-push` manual says that with `--no-verify` the pre-push hook "is bypassed completely."

`pre-merge-commit` is invoked by `git merge` after a merge that completed automatically, and `--no-verify` bypasses it. If the merge stops with conflicts, you commit the resolution separately. At that point `pre-merge-commit` does not run, and `pre-commit` does run if it is enabled.

## Part 2: A pre-commit hook that reads the index

`git commit` invokes `pre-commit` with no parameters. The hook below is the one the exercise writes. It is not a Git sample hook. Git's own sample `pre-commit` hook, when enabled, "prevents the introduction of non-ASCII filenames and lines with trailing whitespace."

The exercise lists staged paths with `git diff --cached --name-only --diff-filter=ACM -z`. In the diff manual, `A` is added, `C` is copied and `M` is modified. With `--name-only`, `-z` uses NUL as the output field terminator instead of quoting unusual path characters. The hook does not list deleted paths, because `D` is not in that filter.

For each path, `git show ":$file"` reads the blob in the index. The revisions manual says a colon followed by a path "names a blob object in the index at the given path," and a missing stage number names the stage 0 entry. The hook searches that blob for the exercise token `LAB_FORBIDDEN_TOKEN` and rejects a blob larger than 1048576 bytes. Both limits are the exercise's. They are not Git settings.

```text
#!/bin/bash
set -eu
error=0
while IFS= read -r -d '' file; do
  bytes=$(git show ":$file" | wc -c | tr -d '[:space:]')
  if [ "$bytes" -gt 1048576 ]; then
    printf '%s\n' "FATAL: File $file is larger than 1048576 bytes ($bytes bytes)." >&2
    error=1
  fi
  if git show ":$file" | grep -q 'LAB_FORBIDDEN_TOKEN'; then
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

`set -eu` is the exercise's shell setting for this file. A non-zero exit from the script is what makes `git commit` abort. The messages are the exercise's text, written to standard error on failure.

**Lesson advice.** Read the index blob, not the working-tree file, when the check is about what `git commit` will record. A path can differ between the working tree and the index.

## Part 3: Check the first line of the message

Conventional Commits 1.0.0 says a commit message should be structured as a type, an optional scope, a colon and a description, then an optional body and optional footers. The summary structure is `<type>[optional scope]: <description>`. The specification says a `fix` type "patches a bug" and correlates with PATCH in Semantic Versioning, and a `feat` type "introduces a new feature" and correlates with MINOR. A footer `BREAKING CHANGE:` or a `!` after the type or scope correlates with MAJOR. Types other than `fix` and `feat` are allowed. The summary cites `@commitlint/config-conventional` (the Angular convention) as recommending `build`, `chore`, `ci`, `docs`, `style`, `refactor`, `perf`, `test`, and others. It then says additional types "are not mandated by the Conventional Commits specification." A scope "is contained within parenthesis," and the specification's example is `feat(parser): add ability to parse arrays`.

The exercise hook does not implement that whole specification. It reads the message file, keeps only the first line, and accepts a line that matches this narrower pattern:

* the type is one of `build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor`, `style` or `test` (the two types the specification names, plus the additional types named in that summary, and not `revert`);
* an optional scope is parentheses of lowercase letters, digits and hyphens (the exercise's character rule, which the specification does not state);
* an optional `!`;
* a colon, a space and a description.

A later line, including a `BREAKING CHANGE` footer, is not checked. A merge message does not match this first-line pattern, so the rerere repository in the exercise is created with an empty template directory and does not have this hook.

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

`rerere.autoUpdate` defaults to false. When it is true, rerere "updates the index with the resulting contents after it cleanly resolves conflicts using previously recorded resolutions." The exercise leaves the variable unset, so the replay updates the worktree file and leaves the index unmerged until `git add`.

`git rerere` with no arguments is the usual form. These subcommands are the ones the exercise relies on or names:

| Subcommand | What the manual says |
| --- | --- |
| `git rerere status` | Print paths with conflicts whose resolution rerere will record. |
| `git rerere diff` | Display diffs for the current state of the resolution. Extra arguments go to the system's `diff`. |
| `git rerere forget <pathspec>` | "Reset the conflict resolutions which rerere has recorded for the current conflicts in paths that match `<pathspec>`." |
| `git rerere gc` | Prune unresolved conflicts older than 15 days and resolved conflicts older than 60 days, unless `gc.rerereUnresolved` and `gc.rerereResolved` say otherwise. |

`forget` applies to current conflicts. It is not a command the manual describes for a clean worktree with no conflict in progress.

The English lines Git 2.56.1 prints from `rerere.c` are `Recorded preimage for '%s'` (no period), `Recorded resolution for '%s'.`, `Resolved '%s' using previous resolution.`, `Updated preimage for '%s'` (no period) and `Forgot resolution for '%s'`. The exercise checks those lines. Do not treat a different punctuation as the same message.

**Lesson advice.** After a replay, read the worktree file and run `git diff`, then `git add` the path you accept. `rerere.autoUpdate` is the setting that updates the index on a clean reuse. Leaving it at the default means a replayed file is not staged yet.

## Part 7: The same programs in more than one repository

Four mechanisms in the Git 2.56.1 manuals place hook programs. They do not do the same job.

`$GIT_DIR/hooks` is the default directory. A file there whose name matches a hook, and whose executable bit is set, is the hook Git runs when `core.hooksPath` is unset.

`core.hooksPath` replaces that directory for the repositories that see the setting. The manual calls it useful "where you'd like to centrally configure your Git hooks instead of configuring them on a per-repository basis," and "a more flexible and centralized alternative to having an `init.templateDir` where you've changed default hooks."

`init.templateDir`: "Specify the directory from which templates will be copied." On `git init`, the template directory is the first of these that is set: the `--template` argument, `$GIT_TEMPLATE_DIR`, `init.templateDir`, or the default `/usr/share/git-core/templates`. Files and directories whose names do not start with a dot "will be copied to the `$GIT_DIR` after it is created." Sample hooks in the default template "are all disabled by default." Enabling one means renaming it by removing the `.sample` suffix. The manual describes that copy when `git init` creates `$GIT_DIR`. It does not describe a command that copies the template into a repository that already exists. The exercise sets `init.templateDir` and then runs `git init`, and checks that the new repository's `.git/hooks` contains the two executable files.

`git hook` can run programs named in configuration. `hook.<name>.command` is the program and `hook.<name>.event` is the hook event. The `git-hook` manual says configured hooks run "in the order they are discovered during the config parse," and "the default `<hook-name>` from the hookdir is run last." An event name Git does not recognize is ignored, so a wrapper can store its own events. This lesson does not describe a separately installed hook manager. Those are other programs, with their own releases, and this page does not state what they do.

**Illustrative.** This is the manual's shape for a configured hook, with a path inside a repository instead of a home directory. The exercise does not run these two lines.

```text
git config set hook.check-message.command ./hooks/commit-msg
git config set --append hook.check-message.event commit-msg
```

Aliases are a different kind of customization. An alias such as `co = checkout` is a name for a Git command. The alias manual says "aliases that hide existing Git commands are ignored except for deprecated commands." `st` is not a Git command, so the exercise's `alias.st status` is not ignored for that reason. A shell alias, prefixed with `!`, runs from the top-level directory of the repository, which may not be the current directory.

`git reset --soft`: "Leave your working tree files and the index unchanged." The manual's example of combining commits is `git reset --soft HEAD~5` and then `git commit`. An alias can name that form. The exercise does not define one, because the lab already uses `git reset --hard` to drop a commit it created on purpose. `--hard` overwrites tracked files with the named commit and updates the index.

`git config --global` writes the global configuration file: `~/.gitconfig`, or `$XDG_CONFIG_HOME/git/config` when that file exists and `~/.gitconfig` does not. When `GIT_CONFIG_GLOBAL` is set, Git does not read `$HOME/.gitconfig` or `$XDG_CONFIG_HOME/git/config`. It takes the global configuration from the given file. `GIT_CONFIG_NOSYSTEM` skips the system-wide file. The exercise sets both, points `GIT_CONFIG_GLOBAL` at a file inside a new temporary directory, and checks `git config --global --show-origin` before it writes `init.templateDir`.

The initial branch name, when you do not pass `-b`, "is currently `master`, but this will change to `main` when Git 3.0 is released." `init.defaultBranch` overrides that default. The exercise still passes `git init -b main`, so the branch name does not depend on the default.

**Lesson advice.** Use `core.hooksPath` when repositories that already exist must share one hooks directory. Use `init.templateDir` when you want `git init` to copy hook files into the new `$GIT_DIR`. Use `git hook` configuration when the hookdir script should run after configured commands. Do not point either path at a directory you do not mean to trust: Git will run the executable files it finds there.

## Part 8: When a hook does not run

Check these five facts, in this order, against the manuals above.

1. **Name.** Git runs the file whose name is the hook (`pre-commit`, `commit-msg`, and the others listed in `githooks`). Renaming the file means that hook is not present. The exercise renames `pre-commit` and the commit proceeds.
2. **Executable bit.** "Hooks that don't have the executable bit set are ignored." The exercise clears the bit and the commit proceeds.
3. **Exit status.** For `pre-commit`, `prepare-commit-msg`, `commit-msg`, `pre-merge-commit`, `pre-push`, `pre-receive` and `update`, the manuals above say a non-zero status aborts or refuses the operation they name. `post-commit` and `post-receive` cannot affect that outcome. A non-zero exit is not one rule for every hook name.
4. **Staged content.** `pre-commit` in this lesson reads stage 0 blobs with `git show ":$path"`. A working-tree edit that is not staged is not in that blob.
5. **Repository and directory.** Git has already changed to the work-tree root (or to `$GIT_DIR` for a bare repository, and always to `$GIT_DIR` for the push-receive hooks). `GIT_DIR` and `GIT_WORK_TREE` are exported. A hook that runs Git in another repository has to clear the local Git variables or it will keep using this one.

**Lesson advice.** When a hook seems not to run, check the file name and the executable bit before changing the script. When it runs and the commit still succeeds, check whether the command was `git commit --no-verify` or `git push --no-verify`, and whether the hook you edited is a `post-*` hook that cannot reject the operation.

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
| Copy hook files into a new repository | `init.templateDir` or `--template` | The copy described in the manual happens as `git init` creates `$GIT_DIR`. |
| Share one hooks directory, including existing repositories | `core.hooksPath` | `/dev/null` disables all hooks. |
| Turn every hook off for one command | `git -c core.hooksPath=/dev/null` | The manual limits that advice to expert users and one command. |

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

<details><summary>Question 1. Which commit hooks does git commit --no-verify bypass, and which message hook does it leave in place?</summary>

Answer: It bypasses `pre-commit` and `commit-msg`. `prepare-commit-msg` is not suppressed by `--no-verify`.

</details>

<details><summary>Question 2. pre-commit exists, the commit includes a staged token the hook rejects, and the commit still succeeds. Name two causes this lesson demonstrated or cited.</summary>

Answer: The hook file is not executable, so Git ignores it, or its name is not `pre-commit`. Separately, `git commit --no-verify` bypasses `pre-commit` even when the file is executable. The exercise demonstrates the rename, the missing executable bit and `--no-verify`.

</details>

<details><summary>Question 3. Where do pre-receive and update run?</summary>

Answer: `git-receive-pack` invokes them in the repository that is receiving the push, and those hooks run in `$GIT_DIR`. A non-zero `pre-receive` updates none of the refs. This lesson does not say whether a hosting service runs them.

</details>

<details><summary>Question 4. Rerere writes the recorded resolution into the worktree file. What does the manual say you still do before the resolution is staged?</summary>

Answer: Rerere leaves the index file alone unless `rerere.autoUpdate` is true (the default is false). You run `git diff` or `git diff -c`, then `git add` when you are satisfied.

</details>

<details><summary>Question 5. A teammate says git rerere forget path drops that path's recorded resolution any time you run it. What does the manual say the pathspec applies to?</summary>

Answer: It resets resolutions rerere has recorded for the current conflicts in paths that match the pathspec. The exercise runs it while a rebase is stopped on a conflict.

</details>

<details><summary>Question 6. You want every new repository on your machine to receive two hook files, and you also have repositories that already exist. Which setting copies into a new $GIT_DIR, and which setting points Git at a hooks directory for a repository that already exists?</summary>

Answer: `init.templateDir` (or `--template`, or `$GIT_TEMPLATE_DIR`) is the template `git init` copies into the new `$GIT_DIR`. `core.hooksPath` is the directory Git uses instead of `$GIT_DIR/hooks`, including for a repository that already exists.

</details>

## Hands-On Exercise

**Hypothetical scenario.** You have a new temporary directory and no network. You install two hooks by pointing `init.templateDir` at a template and running `git init`, then you watch the hooks accept one file, reject a token, reject a large file, and skip those checks under `--no-verify`. You rename the hook and clear its executable bit. You reject one first line and accept another. In a second repository, with those hooks absent, you record a rerere resolution and replay it during a rebase.

You need Bash and Git. Open a fresh Bash session and run each block in that same session, in order. Stop if a command fails. The setup clears Git's local environment variables, one name per line, drops aliases, and points Git at configuration files inside the temporary directory. Those changes last until you close the session. `GIT_CONFIG_GLOBAL` is a file in that directory, so `git config --global` in this exercise does not write `$HOME/.gitconfig`.

### Setup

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
error=0
while IFS= read -r -d '' file; do
  bytes=$(git show ":$file" | wc -c | tr -d '[:space:]')
  if [ "$bytes" -gt 1048576 ]; then
    printf '%s\n' "FATAL: File $file is larger than 1048576 bytes ($bytes bytes)." >&2
    error=1
  fi
  if git show ":$file" | grep -q 'LAB_FORBIDDEN_TOKEN'; then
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

```bash
printf '%s\n' 'apiVersion: v1' > clean.yaml
git add clean.yaml
git commit -m 'feat: add the clean manifest'
git config --global alias.st status
git config --global --get alias.st
printf '%s\n' 'check: alias recorded'
```

The hook prints `Pre-commit validation passed.` The commit subject is `feat: add the clean manifest`. `git config --global --get alias.st` prints `status`. The alias manual says that with `st = status`, `git st` is equivalent to `git status`. This exercise records the alias and does not run it.

### Task 2. Reject a token and a large blob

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

The token commit prints `FATAL: Forbidden token identified in secret.sh` and `COMMIT ABORTED: Quality gates failed.` The large-file commit names `huge.bin` and the byte count `2097152`.

### Task 3. Bypass both hooks

```bash
printf '%s\n' 'token=LAB_FORBIDDEN_TOKEN' > secret.sh
git add secret.sh
git commit --no-verify -m 'not a conventional message'
printf '%s\n' 'check: no-verify committed'
git reset --hard HEAD~1
```

`--no-verify` bypasses `pre-commit` and `commit-msg`, so this commit is created with a message the exercise pattern would reject and a blob the token check would reject. `git reset --hard HEAD~1` returns the branch to the previous commit. The manual says `--hard` overwrites tracked files with that commit and updates the index.

### Task 4. A renamed hook and a non-executable hook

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

Both commits succeed. The first has no `pre-commit` file under that name. The second has the file, and the executable bit is unset, so Git ignores it. `chmod +x` restores the bit for the next task. `commit-msg` still runs in this task, and both messages match the exercise pattern, which is why the commits are not rejected for their first line.

### Task 5. Reject one first line and accept another

```bash
if git commit --allow-empty -m 'WIP: fixing stuff'; then
  printf '%s\n' 'check: bad message accepted'
  exit 1
fi
printf '%s\n' 'check: bad message rejected'
git commit --allow-empty -m 'docs: record an empty note'
printf '%s\n' 'check: good message committed'
```

`WIP: fixing stuff` does not match the exercise pattern, so the hook prints `COMMIT REJECTED: Invalid commit message format.` `docs: record an empty note` matches. `pre-commit` runs before `commit-msg`, so a message that is rejected still comes after `pre-commit` has exited zero. The success line from that hook is `Pre-commit validation passed.`

### Task 6. Record a resolution and replay it

This repository is created with `--template` pointed at an empty directory, so the commit-msg hook from the template is not copied. `rerere.enabled` is set only here. `rerere.autoUpdate` stays unset.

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

The conflicted merge prints `Recorded preimage for 'app-config.yaml'` with no period. The merge commit prints `Recorded resolution for 'app-config.yaml'.` with a period. The rebase prints `Resolved 'app-config.yaml' using previous resolution.` and stops, because the index is still unmerged. `unmerged:app-config.yaml` is that unmerged path. `git rerere forget` then prints `Updated preimage for 'app-config.yaml'` and `Forgot resolution for 'app-config.yaml'`. The last `git add` and `git rebase --continue` finish the rebase. `GIT_EDITOR=true` was set in setup so continue does not open an editor.

**Success Criteria:**

- [ ] `check: global config is the lab file` and `check: hooks executable` both printed.
- [ ] The token commit and the 2097152-byte commit aborted, and `git commit --no-verify` created a commit.
- [ ] The renamed hook and the non-executable hook did not reject the token.
- [ ] `WIP: fixing stuff` was rejected and `docs: record an empty note` was committed.
- [ ] After the rebase stopped, `app-config.yaml` contained `version: "2.0-beta"` and `git diff --diff-filter=U` still listed that path.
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
