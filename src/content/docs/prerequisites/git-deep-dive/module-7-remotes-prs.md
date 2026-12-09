---
title: "Module 7: Professional Collaboration — Remotes and PRs"
description: "Diagnose remote-tracking state, contribute through a fork, replace a reviewed branch with an explicit lease, and sign and squash a pull request's commits."
slug: prerequisites/git-deep-dive/module-7-remotes-prs
revision_pending: false
sidebar:
  order: 7
---

> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 90–120 minutes (planning estimate for reading, practice and quiz)
>
> **Prerequisites**: [Module 6: The Digital Detective — Troubleshooting and Search](../module-6-troubleshooting/). The exercise uses Bash, Git and `ssh-keygen` from OpenSSH. It needs no network access and no hosting account.

---

## Learning Outcomes

1. **Diagnose** differences between a local branch, its remote-tracking branch and the branch the remote currently has before you integrate or rewrite work.
2. **Implement** a fork-and-pull workflow with an `origin` remote for your fork and an `upstream` remote for the project.
3. **Evaluate** when to replace a pushed branch with `--force-with-lease` and a saved expected tip, and recover when Git refuses the push.
4. **Split** a pull request's work into commits by staging paths or hunks, and explain what a squash merge keeps and loses.
5. **Implement** Conventional Commits messages and SSH-signed commits that Git can verify locally.

## Why This Module Matters

**Hypothetical scenario.** A contributor rebases a review branch, sees a rejected push and retries with `--force`. A teammate had pushed a fix to the same branch an hour earlier, and the forced update removes it from the branch tip. Nothing in that story requires an unusual Git failure. The contributor trusted an old record of the remote and used a push that skips Git's checks.

Collaboration in Git involves several repositories, each with its own references. Your clone keeps a record of where another repository's branches pointed the last time it communicated with that repository. The other repository's branches can move after that, for example when someone pushes to it.

## 1. Remote-Tracking Branches Are a Local Record

A remote-tracking branch is a ref that follows changes from another repository. It typically looks like `refs/remotes/origin/main`, which Git usually shortens to `origin/main`. `git fetch` updates remote-tracking branches. When a push updates a branch on the remote and the remote's fetch configuration maps that branch to a remote-tracking branch, Git updates that remote-tracking branch too. Committing on local `main` does not move `origin/main`, because a commit updates the current branch.

```mermaid
flowchart TD
    subgraph LocalRepo [Your repository]
        direction TB
        subgraph LocalBranches [Local branches refs/heads/]
            L_main["main"]
            L_feat["feature/add-redis"]
        end
        subgraph TrackingBranches [Remote-tracking branches refs/remotes/origin/]
            T_main["origin/main"]
            T_feat["origin/feature/add-redis"]
        end
        TrackingBranches -- "git merge or git rebase" --> LocalBranches
    end

    subgraph RemoteRepo [Remote repository origin]
        R_main["main"]
        R_feat["feature/add-redis"]
    end

    RemoteRepo -- "git fetch" --> TrackingBranches
    LocalBranches -- "git push" --> RemoteRepo
    LocalBranches -.->|"a push can also record the pushed tip"| TrackingBranches
```

The fetch configuration of a remote says which branches to copy and where to record them. `git clone` creates a configuration like this one:

```ini
[remote "origin"]
	url = https://example.com/project.git
	fetch = +refs/heads/*:refs/remotes/origin/*
```

The left side, `refs/heads/*`, matches every branch on the remote. The right side records each one under `refs/remotes/origin/`. A leading `+` lets fetch update a ref even when the update is not a fast-forward.

To ask the remote directly, run `git ls-remote`. It lists references available in the remote repository with their IDs; for a branch, that ID is the branch's commit. It does not change your remote-tracking branches.

```bash
git remote -v
git ls-remote origin refs/heads/main
git rev-parse origin/main
```

`git remote -v` prints each remote's name with its fetch and push URLs. If the commit IDs from the last two commands differ, the remote has moved since your repository last recorded it.

**Pause and predict.** You are on local `main` and run `git commit`. Which of `main` and `origin/main` moves?

<details>
<summary>Check your prediction</summary>

Only `main` moves. `git commit` points the current branch at the new commit. `origin/main` stays at the commit your repository last recorded for `origin`, during a fetch or a successful push.

</details>

`git status` compares your branch with its upstream, which for a cloned branch is a remote-tracking branch such as `origin/main`. A message like "Your branch is ahead of 'origin/main' by 1 commit." therefore describes your record of the remote. `git fetch --prune` also removes remote-tracking references for branches that no longer exist on the remote.

## 2. Fetch, Then Choose How to Integrate

`git fetch` downloads the objects you do not have and updates your remote-tracking branches. It does not modify your working directory. Integration is a separate step that you choose.

`git pull` combines both steps. It runs `git fetch` and then integrates the fetched branch into the current branch. Git 2.56.1 documents four ways to integrate:

| Command | Integration | Result when both sides have new commits |
| --- | --- | --- |
| `git pull --ff-only` | Fast-forward only | Refuses to merge. This is the default when no method is configured. |
| `git pull --rebase` | Runs `git rebase` | Can replay your local commits on the fetched branch. It can skip a commit whose change the fetched branch already has, and it stops if a commit conflicts. |
| `git pull --no-rebase` | Runs `git merge` | When the merge succeeds, creates a merge commit with both histories as parents. The merge can stop instead, for example at a conflict. |
| `git pull --squash` | Runs `git merge --squash` | When the merge succeeds, stages the combined changes without committing. |

The configuration variables `pull.rebase`, `pull.squash` and `pull.ff` set a preferred method. Without one, a pull on a branch that has diverged fails rather than creating a merge commit.

```mermaid
sequenceDiagram
    participant WT as Working tree
    participant LB as Local branch
    participant TB as Remote-tracking branch
    participant RS as Remote repository

    Note over WT, RS: git pull
    LB->>RS: 1. git fetch origin
    RS-->>TB: Download objects and update origin/main
    TB-->>LB: 2. Integrate origin/main (fast-forward by default)
    LB-->>WT: Update files on disk
```

A fast-forward needs no new commit. When your branch is an ancestor of the fetched commit, a merge can move the branch to that existing commit. When both sides have new commits, `git merge` can record the result in a new commit with both tips as parents.

```mermaid
flowchart LR
    subgraph FF [Fast-forward]
        direction LR
        A1((A)) --> B1(("B (main before)")) --> C1(("C (origin/main and main after)"))
    end

    subgraph TM [Merge after divergence]
        direction LR
        A2((A)) --> B2((B)) --> C2(("C (origin/main)"))
        B2 --> D2(("D (your commit)"))
        C2 --> M2(("M (main after merge)"))
        D2 --> M2
    end
```

**Lesson advice.** When the remote may have moved, fetch first and read what arrived, for example with `git log --oneline main..origin/main` when you are on `main`. Then choose a fast-forward, a rebase or a merge. A rebase can give your commits new IDs, so use it on commits that nobody else has built on.

**Pause and predict.** Your working tree has uncommitted edits and you run `git fetch origin`. What happens to the edited files?

<details>
<summary>Check your prediction</summary>

Nothing. Fetch updates remote-tracking branches and does not modify the working directory. Commands such as `git merge`, `git rebase` and `git pull` are the ones that change files.

</details>

## 3. Fork-and-Pull Workflows

Git has its own form of pull request. `git request-pull` prints a request that asks an upstream project to pull changes, summarizes them and says where they can be pulled from.

On GitHub, a pull request is a proposal to merge code changes into a project. In GitHub's fork and pull model, you can fork a repository if you have read access and its owner allows it, although GitHub documents account restrictions that can still prevent a fork. You do not need permission from the upstream repository to push to a fork you created. A fork is a separate repository with its own branches, issues and pull requests.

GitHub's documentation for configuring a fork uses these remote names: `origin` points to your fork and `upstream` points to the original repository.

```bash
git remote add upstream https://github.com/ORIGINAL-OWNER/ORIGINAL-REPOSITORY.git
git remote -v
```

To bring your fork's `main` up to date, fetch from `upstream`, integrate into local `main`, then push to `origin`. GitHub notes that syncing updates only your local copy until you push.

```bash
git fetch upstream
git switch main
git merge --ff-only upstream/main
git log --oneline upstream/main..main
git push origin refs/heads/main:refs/heads/main
```

**Lesson advice.** Use `--ff-only` when your fork's `main` should only follow the project, and check for local-only commits before you push, because a `git push origin refs/heads/main:refs/heads/main` that your fork accepts sets its `main` to your local `main`, local-only commits included. `--ff-only` refuses when the two histories have diverged. When `upstream/main` is already an ancestor of `main`, Git reports "Already up to date." and exits successfully, even if `main` has a commit you made by mistake. `git log --oneline upstream/main..main` lists such commits, and an empty list means `main` has nothing the project lacks.

**Pause and predict.** Your `upstream` remote uses an SSH URL for the project, and your SSH key belongs to a GitHub account with no write access to it. You run `git push upstream main`. What do you expect?

<details>
<summary>Check your prediction</summary>

GitHub refuses the push. Its documentation describes the error "Permission to user/repo denied to other-user" for a key attached to an account that does not have access to the repository. **Lesson advice.** If you have a fork of the project, push to it and open a pull request instead.

</details>

GitHub can also protect a branch. By default, a branch protection rule disables force pushes to the matching branches and prevents their deletion. A rule can additionally require pull request reviews, passing status checks or signed commits before changes reach the branch.

## 4. Replace a Pushed Branch With a Lease

Usually, `git push` refuses to update a remote branch that is not an ancestor of the commit being pushed. If an amend or a rebase replaced the commit that the remote branch points to, your branch no longer contains that commit, so Git usually refuses an ordinary push.

`--force` disables that check and the checks in `--force-with-lease`. Git's documentation warns that it can cause the remote repository to lose commits. If someone built on your published history while you rebased, a forced push can lose their work.

`--force-with-lease` replaces the remote branch only if its current value is the value you expect. There are two forms:

| Form | What the remote branch must equal |
| --- | --- |
| `--force-with-lease` or `--force-with-lease=<refname>` | Your remote-tracking branch for it |
| `--force-with-lease=<refname>:<expect>` | The commit you name as `<expect>` |

The first form trusts your remote-tracking branch. Git's documentation warns that it interacts badly with anything that runs `git fetch` in the background, such as an editor, because the background fetch moves the remote-tracking branch to commits you never inspected. The second form compares with a value you saved and inspected. Git also documents that, apart from this second form, the lease forms are still experimental.

```bash
# Start on your local feature/helm-migration branch; stop if a command fails.
git fetch origin
expected=$(git rev-parse --verify 'refs/remotes/origin/feature/helm-migration^{commit}')
# Inspect this exact saved tip and compare it with your branch:
git log --oneline "$expected"
git log --oneline HEAD.."$expected"
# After agreeing that this tip may be replaced, rewrite your branch, then:
git push "--force-with-lease=refs/heads/feature/helm-migration:$expected" origin refs/heads/feature/helm-migration:refs/heads/feature/helm-migration
```

`git rev-parse --verify` prints the commit ID or fails. `HEAD.."$expected"` lists commits reachable from the saved tip that your branch does not contain. An empty list means your branch already contains every commit of the saved tip.

When the remote branch no longer equals the saved tip, Git does not update it. If the branch differs from the commit you push, Git reports it as rejected with `stale info`; if it already points to that commit, Git reports it as up to date. **Lesson advice.** Do not switch to `--force`. Run `git fetch --prune origin`, which also removes remote-tracking references that no longer exist on the remote, then save the tip again with the same `git rev-parse --verify` command. If that command fails, stop instead of retrying. Otherwise inspect `HEAD.."$expected"`, bring any commits you lack into your branch and retry with that saved tip.

`--force-if-includes` adds another check to the forms without `<expect>`. It forces the update only if the tip of the remote-tracking branch has been integrated locally. It has no effect when you give an explicit `<expect>`.

**Pause and predict.** What is the difference between `--force-with-lease` without a value and `--force-with-lease=<refname>:<expect>`?

<details>
<summary>Check your prediction</summary>

Without a value, Git compares the remote branch with your remote-tracking branch, which a background fetch can move. With `<expect>`, Git compares with the commit you saved and inspected. In both cases Git does not update a remote branch whose value differs from the expected one.

</details>

## 5. Atomic Commits and Reviewable Pull Requests

**Lesson advice.** Give each commit one purpose and keep the files in a usable state at every commit. Stage by path when files map to separate changes, and use `git add -p` when one file holds changes with different purposes.

`git revert` records a new commit that reverses the changes an earlier commit introduced. `git add -p` lets you choose hunks of the difference between the index and the working tree. For each hunk Git prompts for an answer, such as `y` to stage it, `n` to leave it unstaged or `q` to stop.

```bash
git add -p deployment.yaml
```

After you rewrite a branch in review, `git range-diff` shows the differences between the two versions of the series. It pairs corresponding commits from the old and new ranges.

```bash
git range-diff main old-tip new-tip
```

On GitHub, the merge method decides which commits reach the base branch. **Squash and merge** combines the pull request's commits into one commit. GitHub notes that you lose information about when specific changes were originally made and who authored the squashed commits. GitHub's default **Merge pull request** option instead adds all of the branch's commits to the base branch in a merge commit, and **Rebase and merge** adds them individually without a merge commit, dropping any commit that was empty to begin with.

In Git, `git merge --squash` produces the working tree and index of a merge without making a commit, moving `HEAD` or recording the merge. The commit you then create is a single commit on top of the current branch. The feature branch's tip is not part of that history. When the branch has no upstream, `git branch -d` checks it against `HEAD`, so it refuses to delete the branch as not fully merged, and `git branch -D` deletes it anyway. After a squash merge, `main` holds one commit for the whole pull request, so `git revert` of that commit reverts the changes of the whole pull request.

## 6. Conventional and Signed Commits

Conventional Commits 1.0.0 defines a commit message structure:

```text
<type>[optional scope]: <description>

[optional body]

[optional footer(s)]
```

A `fix` type correlates with a patch release and a `feat` type with a minor release in Semantic Versioning. A `BREAKING CHANGE:` footer, or a `!` after the type or scope as in `feat(api)!:`, marks a breaking change, which correlates with a major release. Other types such as `docs` or `chore` are allowed, but the specification does not mandate them and gives them no implicit effect on the version. Footer tokens use `-` in place of spaces, as in `Acked-by`, with `BREAKING CHANGE` as the exception.

```text
feat(web): run the web service in its own namespace

Move the deployment into the web-tier namespace.

Refs: #1
```

Signing addresses a different question. Git takes the author and committer names and email addresses it records from settings such as `user.name` and `user.email` in your own configuration. A signature ties the commit to a key. Since Git 2.34, SSH keys can sign commits as well as GnuPG keys. The 2.34 release notes warn that the feature does not work with `ssh-keygen` from OpenSSH 8.7.

```bash
git config gpg.format ssh
git config user.signingKey ~/.ssh/id_ed25519
git config gpg.ssh.allowedSignersFile ~/.config/git/allowed_signers
git config commit.gpgSign true
```

With `gpg.format` set to `ssh`, `user.signingKey` can name your private key file, or your public key when the private key is available through `ssh-agent`. Verification needs `gpg.ssh.allowedSignersFile`. Each line of that file lists one or more principals, such as an email address, followed by a public key. When the key is not listed, `git verify-commit` fails. `commit.gpgSign` signs every commit; `git commit -S` signs one.

```bash
git verify-commit HEAD
git log --format='%h %G? %s' main..HEAD
```

The `%G?` placeholder prints `G` for a good signature and `N` for no signature. GitHub marks a commit whose signature it can verify cryptographically as "Verified" or "Partially verified". A GitHub branch that requires signed commits accepts only pushes of commits that are signed and verified.

## Decision Framework

```mermaid
flowchart TD
    S["Does origin already have your checked-out branch?"] -->|No: first push| I
    S -->|Yes| B["git fetch origin"]
    B --> C["Integrate fetched commits"]
    C -->|No local commits| D["git merge --ff-only origin/branch"]
    C -->|Local commits too| E["Inspect branch..origin/branch"]
    E --> K["Save and inspect the tip of origin/branch"]
    K --> L["Does the saved tip have commits you lack?"]
    L -->|Yes| M["Integrate their changes or agree with their author"]
    L -->|No| F["Rebase unshared commits or merge"]
    M --> F
    F --> G["Was the pushed branch rewritten?"]
    G -->|Yes| H["Push with an explicit lease for the saved tip"]
    G -->|No| I["git push origin refs/heads/branch:refs/heads/branch"]
    H --> J["Open or update the pull request"]
    I --> J
    D --> J
```

| Goal | Command | Main effect |
| --- | --- | --- |
| See what the remote has now | `git ls-remote origin` | Prints the remote's references with their IDs |
| Update your record of the remote | `git fetch origin` | Updates remote-tracking branches |
| Follow the project on your fork's `main` | `git merge --ff-only upstream/main` | Can fast-forward the current branch, which should be local `main`, and refuses when the two histories have diverged |
| Publish new commits | `git push origin refs/heads/<branch>:refs/heads/<branch>` | When `origin` accepts it, updates `<branch>` on `origin` and the remote-tracking branch that the fetch configuration maps it to |
| Replace a rewritten branch | `git push --force-with-lease=refs/heads/<branch>:<expect> origin refs/heads/<branch>:refs/heads/<branch>` | When `origin` accepts it, updates `<branch>` on `origin` only if it still equals `<expect>`, and then the remote-tracking branch that the fetch configuration maps it to |
| Compare two versions of a series | `git range-diff <base> <old-tip> <new-tip>` | Compares the commit ranges `<base>..<old-tip>` and `<base>..<new-tip>` |

## Did You Know?

1. When you open a pull request, GitHub creates temporary Git references that point to the pull request's head branch and, when possible, to a simulated merge result.
2. If the `<expect>` value of `--force-with-lease=<refname>:<expect>` is the empty string, Git updates the named ref only if it does not exist yet.
3. A refspec that starts with `^` is a negative refspec. It excludes matching refs from a pattern instead of fetching them.

## Common Mistakes

| Mistake | What goes wrong | Lesson advice |
| --- | --- | --- |
| Treating `origin/main` as the remote's current state | It reflects your last fetch or push. | Fetch, or check with `git ls-remote`, before deciding. |
| Expecting `git pull` to merge diverged branches | Without a configured method, the default fast-forward-only pull fails. | Fetch, inspect, then rebase or merge deliberately, or configure `pull.rebase` or `pull.ff`. |
| Pushing a rewritten branch with `--force` | It skips the lease check and can drop commits someone else pushed. | Use `--force-with-lease=<ref>:<expect>` with a saved, inspected tip. |
| Retrying a refused lease with `--force` | The refusal means the remote branch no longer equals the expected tip; it may have moved or been deleted. | Fetch, confirm the branch still exists on `origin`, inspect the new tip and integrate before retrying. |
| Committing on your fork's `main` | On `main`, a later `git merge --ff-only upstream/main` refuses once `upstream/main` has commits yours lacks while yours has a commit it lacks. While `upstream/main` has nothing yours lacks, it reports "Already up to date." and a `git push origin refs/heads/main:refs/heads/main` that your fork accepts publishes your commit. | Keep `main` following `upstream` and work on feature branches. |
| Setting up SSH signing without an allowed signers file | `git verify-commit` cannot verify the signature. | Set `gpg.ssh.allowedSignersFile` to a file listing your principal and public key. |
| Expecting `git branch -d` to accept a squash-merged branch that has no upstream | `-d` then checks the branch against `HEAD`, and the squash commit does not contain the branch tip, so `-d` refuses. | Confirm with `git diff --quiet main <branch>` that `main` has the branch tip's files, then use `git branch -D`. |

## Quiz

<details>
<summary>Question 1: <code>git status</code> says your branch is up to date with <code>origin/main</code>, but a teammate says they pushed ten minutes ago. Which command shows what <code>origin</code> has now, and why can both messages be true?</summary>

Answer: `git ls-remote origin refs/heads/main` lists the remote's current commit for `main`. `git status` compares with `origin/main`, your record from the last fetch or push, so it can report "up to date" after the remote has moved. A fetch would update `origin/main`.

</details>

<details>
<summary>Question 2: Local <code>main</code> has one commit that <code>main</code> on the <code>upstream</code> remote lacks, and that branch has three commits you lack. Nothing in your configuration sets a pull method. What does <code>git pull upstream main</code> do, and what are your options?</summary>

Answer: The pull fetches `main` from `upstream` and then fails, because the default integration is fast-forward only and the branches have diverged. You can rerun it as `git pull --rebase upstream main`, which rebases your local work onto the fetched branch (it can skip your commit if upstream already has its change, and it stops if the commit conflicts), or as `git pull --no-rebase upstream main`, which runs `git merge` and, when the merge succeeds, records a merge commit that joins the two histories.

</details>

<details>
<summary>Question 3: You saved <code>expected</code> from <code>origin/feat/web-tier</code>, amended your commit, and the lease push is refused with <code>stale info</code>. After you fetch and save the new tip as <code>expected</code>, <code>git log --oneline HEAD.."$expected"</code> shows two commits: your pre-amend commit and a teammate's commit. What do you do?</summary>

Answer: The pre-amend commit is the old version of your own work, which the amend replaces. The teammate's commit is not in your branch's history, although your branch could already hold an equivalent change. **Lesson advice.** Bring its change into your branch, for example with `git cherry-pick`, which applies it as a new commit. If your branch already has that change, the cherry-pick stops instead; run `git cherry-pick --skip` to skip that commit. Then rerun the same lease push with the newly saved `expected` as the lease value.

</details>

<details>
<summary>Question 4: A reviewer asks you to split a pull request whose single commit adds a namespace file and changes a deployment file and a typo in the README. How do you restructure it, and what reaches the base branch if the project uses GitHub's Squash and merge?</summary>

Answer: **Lesson advice.** Undo the commit while keeping its changes in the working tree with `git reset -N HEAD~1`. The `-N` marks the namespace file, which the commit added, as intent-to-add, so its contents show as unstaged changes that `git add -p` can stage. Then stage and commit each purpose separately by path, using `git add -p` if a file mixes purposes. Each purpose then has its own commit for review. With Squash and merge, the base branch still receives one commit for the whole pull request.

</details>

<details>
<summary>Question 5: Your pipeline derives versions from Conventional Commits. Which version change does <code>chore(deps): update the base image</code> imply, and which does <code>fix(api)!: remove the v1 endpoint</code> imply?</summary>

Answer: `chore` has no implicit effect on the version. The `!` marks a breaking change, which correlates with a major release, whatever the type.

</details>

<details>
<summary>Question 6: You configured <code>gpg.format ssh</code> and <code>user.signingKey</code> and signed a commit, but you never set <code>gpg.ssh.allowedSignersFile</code>, and <code>git verify-commit HEAD</code> fails. What is missing?</summary>

Answer: A file of allowed signers that lists your public key. When the signing key is not in the file named by `gpg.ssh.allowedSignersFile`, the trust level is `undefined` and `git verify-commit` fails. **Lesson advice.** Set `gpg.ssh.allowedSignersFile` to a file with a line listing your principal, such as your email address, followed by your public key.

</details>

## Hands-On Exercise

**Hypothetical scenario.** You contribute to a small project through a fork. A maintainer updates the project, a teammate pushes to your review branch, and the maintainer squash-merges your pull request. Bare repositories on disk stand in for GitHub, so you need no network access, permissions or hosting account.

### Setup

Open a fresh Bash session and run each block in that same session, in order. Stop if a command fails. The setup first clears inherited repository-specific Git variables in this session. It then ignores your global and system Git settings and works in a new temporary directory. It creates `upstream.git` for the project, `fork.git` for your fork, a `maintainer` repository and `work`, your clone of the fork.

```bash
git_local_env=$(git rev-parse --local-env-vars) || exit
while IFS= read -r variable; do
  unset "$variable" || exit
done <<< "$git_local_env"
export GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null LC_ALL=C
lab_parent=$(pwd -P)
if ! lab_root=$(mktemp -d) || ! cd "$lab_root"; then
  printf '%s\n' 'Could not create the practice directory.' >&2
  exit 1
fi
readonly lab_parent lab_root
git init -q --bare -b main upstream.git
git init -q --bare -b main fork.git
git init -q -b main maintainer
git -C maintainer config user.name 'Project Maintainer'
git -C maintainer config user.email maintainer@example.invalid
printf '%s\n' 'name: web' 'replicas: 2' > maintainer/deployment.yaml
git -C maintainer add deployment.yaml
git -C maintainer commit -q -m 'feat: add web deployment settings'
git -C maintainer push -q "$lab_root/upstream.git" main
git -C maintainer push -q "$lab_root/fork.git" main
git clone -q "$lab_root/fork.git" work
cd "$lab_root/work"
git config user.name 'Lab Learner'
git config user.email learner@example.invalid
git remote add upstream "$lab_root/upstream.git"
git fetch -q upstream
git remote -v
```

`git remote -v` should list `origin` for `fork.git` and `upstream` for `upstream.git`, each with a fetch and a push line.

### Task 1. Diagnose a stale record and sync your fork

The maintainer pushes a commit to the project. Before you run the block, predict which of its last two commands shows the new commit.

```bash
printf '%s\n' 'Web service settings for the practice project.' > "$lab_root/maintainer/README.md"
git -C "$lab_root/maintainer" add README.md
git -C "$lab_root/maintainer" commit -q -m 'docs: describe the settings'
git -C "$lab_root/maintainer" push -q "$lab_root/upstream.git" main
git rev-parse upstream/main
git ls-remote upstream refs/heads/main
```

<details>
<summary>Check your prediction</summary>

`git rev-parse upstream/main` prints the old commit, your record from the fetch in Setup. `git ls-remote` asks the remote and prints the maintainer's new commit.

</details>

Your goal: refresh your record of `upstream`, list the commits that arrived, move local `main` forward without a merge commit, confirm that `main` has no local-only commits and update `main` on your fork. Write your commands before you open the hint or solution.

<details>
<summary>Hint</summary>

`git log <rev1>..<rev2>` lists the commits reachable from `<rev2>` but not from `<rev1>`. `git merge --ff-only` resolves the merge as a fast-forward when possible.

</details>

<details>
<summary>Solution for Task 1</summary>

```bash
git fetch upstream
git log --oneline main..upstream/main
git merge --ff-only upstream/main
git log --oneline upstream/main..main
git push origin refs/heads/main:refs/heads/main
```

</details>

<details>
<summary>Check your result</summary>

The first `git log` lists `docs: describe the settings`, and the fast-forward moves `main` to it. The second `git log` prints nothing, so `main` has no local-only commits, and the push updates `main` on your fork.

</details>

### Task 2. Make signed, atomic commits

This block creates a practice SSH key and an allowed signers file. The key has no passphrase and exists only for this exercise. The allowed signers line holds the principal, the `namespaces="git"` option, which limits the key to Git signatures, and the key type and key read from the `.pub` file, without the key's comment.

```bash
ssh-keygen -q -t ed25519 -N '' -C 'practice signing key' -f "$lab_root/signing_key"
read -r key_type key_data _ < "$lab_root/signing_key.pub"
printf '%s namespaces="git" %s %s\n' learner@example.invalid "$key_type" "$key_data" > "$lab_root/allowed_signers"
```

Your goal: configure SSH signing for this repository only, using the private key `$lab_root/signing_key` and the allowed signers file. On a new branch `feat/web-tier`, make two signed commits with Conventional Commits messages. The first adds `namespace.yaml` containing `name: web-tier`. The second appends `namespace: web-tier` to `deployment.yaml`. Verify both signatures and push the branch to your fork.

<details>
<summary>Hint</summary>

Set `gpg.format`, `user.signingKey` and `gpg.ssh.allowedSignersFile` with `git config`. `git commit -S` signs one commit, and `%G?` shows each commit's signature status. Stage each file on its own.

</details>

<details>
<summary>Solution for Task 2</summary>

```bash
git config gpg.format ssh
git config user.signingKey "$lab_root/signing_key"
git config gpg.ssh.allowedSignersFile "$lab_root/allowed_signers"
git switch -c feat/web-tier
printf '%s\n' 'name: web-tier' > namespace.yaml
git add namespace.yaml
git commit -q -S -m 'feat(web): add web-tier namespace'
printf '%s\n' 'namespace: web-tier' >> deployment.yaml
git add deployment.yaml
git commit -q -S -m 'feat(web): run the deployment in web-tier'
git log --format='%h %G? %s' main..HEAD
git verify-commit HEAD
git push origin refs/heads/feat/web-tier:refs/heads/feat/web-tier
```

</details>

<details>
<summary>Check your result</summary>

`git log` shows two commits, each with `G`. `git verify-commit` exits successfully and reports a good signature for `learner@example.invalid`. On GitHub, you would now open a pull request from this branch of your fork.

</details>

### Task 3. Recover from a refused lease

A reviewer asks for three replicas. This block saves the tip you are about to replace and checks that it holds nothing you lack. Then a teammate clones your fork and pushes a notes file to the same branch, and you amend your commit and push with the saved tip as the lease. Predict what the lease push does.

```bash
git fetch origin
expected=$(git rev-parse --verify 'refs/remotes/origin/feat/web-tier^{commit}')
git log --oneline HEAD.."$expected"
git clone -q "$lab_root/fork.git" "$lab_root/teammate"
git -C "$lab_root/teammate" config user.name 'Team Mate'
git -C "$lab_root/teammate" config user.email teammate@example.invalid
git -C "$lab_root/teammate" switch -q feat/web-tier
printf '%s\n' 'Rollout checks: watch the web pods.' > "$lab_root/teammate/NOTES.md"
git -C "$lab_root/teammate" add NOTES.md
git -C "$lab_root/teammate" commit -q -m 'docs: add rollout notes'
git -C "$lab_root/teammate" push -q origin refs/heads/feat/web-tier:refs/heads/feat/web-tier
printf '%s\n' 'name: web' 'replicas: 3' 'namespace: web-tier' > deployment.yaml
git add deployment.yaml
git commit -q --amend --no-edit -S
if git push "--force-with-lease=refs/heads/feat/web-tier:$expected" origin refs/heads/feat/web-tier:refs/heads/feat/web-tier; then
  printf '%s\n' 'Unexpected: the push was accepted.'
else
  printf '%s\n' 'The lease push was refused, as predicted.'
fi
```

<details>
<summary>Check your prediction</summary>

The first `git log` prints nothing, because at that moment the remote branch holds nothing you lack. The push is refused with `stale info`, because the teammate's push moved the branch away from the saved tip.

</details>

Your goal: fetch, save the new tip, list the commits it has that your branch lacks, bring the teammate's work into your branch and push again with the new saved tip as the lease.

<details>
<summary>Hint</summary>

The new tip is the teammate's commit. Its parent is your pre-amend commit, which your amended commit already replaces, so you need only the tip.

</details>

<details>
<summary>Solution for Task 3</summary>

```bash
git fetch origin
expected=$(git rev-parse --verify 'refs/remotes/origin/feat/web-tier^{commit}')
git log --format='%h %an %s' HEAD.."$expected"
git cherry-pick "$expected"
git push "--force-with-lease=refs/heads/feat/web-tier:$expected" origin refs/heads/feat/web-tier:refs/heads/feat/web-tier
git log --format='%h %G? %an %s' main..HEAD
```

</details>

<details>
<summary>Check your result</summary>

The inspection lists the teammate's `docs: add rollout notes` and your pre-amend commit. The cherry-pick applies the teammate's change as a new commit on your branch, and the second push succeeds. The final log shows your two commits with `G` and the new copy of the teammate's commit with `N`, because you did not sign it. A GitHub branch that requires signed commits would refuse that unsigned commit.

</details>

### Task 4. Squash-merge as the maintainer

Your goal: act as the maintainer in `$lab_root/maintainer`. Fetch `feat/web-tier` from the fork, stage its combined changes as a squash, commit them as one commit with the subject `feat(web): run the web service in its own namespace` and the footer `Refs: #1`, and push `main` to the project. Then show the new commit's parents.

<details>
<summary>Hint</summary>

`git -C` runs a command in another repository. `git merge --squash` stages the changes without committing. A second `-m` on `git commit` adds a separate paragraph, and the `%p` placeholder prints parent IDs.

</details>

<details>
<summary>Solution for Task 4</summary>

```bash
git -C "$lab_root/maintainer" fetch -q "$lab_root/fork.git" feat/web-tier
git -C "$lab_root/maintainer" merge --squash FETCH_HEAD
git -C "$lab_root/maintainer" status --short
git -C "$lab_root/maintainer" commit -q -m 'feat(web): run the web service in its own namespace' -m 'Refs: #1'
git -C "$lab_root/maintainer" push -q "$lab_root/upstream.git" main
git -C "$lab_root/maintainer" log --format='%h %p %s' -1
```

</details>

<details>
<summary>Check your result</summary>

`git status --short` lists the three files as staged before the commit. The last line shows one parent ID (`%p`) for the squash commit.

</details>

### Task 5. Sync and clean up the branch

Your goal: bring local `main` and your fork's `main` up to date with the project. Then try `git branch -d feat/web-tier` and predict whether it succeeds. Confirm that `main` has the same files as the branch tip, then delete the branch locally and on your fork, and list the fork's branches.

<details>
<summary>Hint</summary>

Run the fork sync on `main`: fetch `upstream`, run `git merge --ff-only upstream/main`, check `upstream/main..main` for local-only commits and push `main` to `origin`. `git diff --quiet main feat/web-tier` exits with status 0 only when the two commits' files match. `git push origin --delete <branch>` removes that branch on `origin`.

</details>

<details>
<summary>Solution for Task 5</summary>

```bash
git fetch upstream
git switch main
git merge --ff-only upstream/main
git log --oneline upstream/main..main
git push origin refs/heads/main:refs/heads/main
if git branch -d feat/web-tier; then
  printf '%s\n' 'Unexpected: the branch was deleted.'
else
  printf '%s\n' 'git branch -d refused, as predicted.'
fi
git diff --quiet main feat/web-tier
git branch -D feat/web-tier
git push origin --delete feat/web-tier
git ls-remote --heads origin
```

</details>

<details>
<summary>Check your result</summary>

You pushed `feat/web-tier` without `-u`, so it has no upstream, and `git branch -d` checks it against `HEAD`. The squash commit does not contain the branch tip, so `-d` refuses. `git diff --quiet` exits with status 0, so `main` has every file of the branch tip, and `git branch -D` deletes the branch. `git ls-remote --heads origin` lists only `main`.

</details>

### Success Criteria

- [ ] In Task 1 you can explain why `git rev-parse upstream/main` and `git ls-remote` printed different commits before the fetch.
- [ ] Your fork's `main` followed the project by fast-forward in Tasks 1 and 5.
- [ ] Task 2 produced two single-purpose commits with Conventional Commits messages, and both verified with `G`.
- [ ] In Task 3 the stale lease was refused, and after the retry with the newly saved tip your branch holds the teammate's change in a new commit.
- [ ] You can explain why `git branch -d` refused after the squash merge in Task 5 and what the squash merge lost.

### Transfer Challenge

Your editor fetches in the background every few minutes. A teammate sometimes pushes fixes to your review branch. Write the commands you would run before replacing that branch after a rebase, and say which push form you would use and why. Then name one GitHub branch protection behaviour that stops a forced push entirely.

<details>
<summary>Check your reasoning</summary>

**Lesson advice.** Fetch, save the branch's tip with `git rev-parse --verify`, and inspect `HEAD.."$expected"` before you rebase. If the saved tip has teammate commits that your branch lacks, bring their changes into your branch or agree with the teammate first, as in Task 3. The lease only checks that the remote still has the saved tip; it does not check that your branch keeps that tip's changes. Then push with `--force-with-lease=<refname>:<expect>`, because a background fetch can move your remote-tracking branch but not the value you saved. On GitHub, a branch protection rule disables force pushes to the matching branches by default.

</details>

### Cleanup

This block returns to your starting directory, makes the practice files writable and removes them. Making them writable avoids confirmation prompts on read-only files in an interactive terminal. To keep the files, skip the block and note the path in `lab_root`.

```bash
cd "$lab_parent" &&
  test -d "$lab_root/work/.git" &&
  chmod -R u+w "$lab_root" &&
  rm -r -- "$lab_root"
```

## Sources

- [Git 2.56.1: fetch](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-fetch.adoc)
- [Git 2.56.1: pull](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-pull.adoc)
- [Git 2.56.1: push](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-push.adoc)
- [Git 2.56.1: merge](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-merge.adoc)
- [Git 2.56.1: remote-tracking branch in the glossary](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/glossary-content.adoc)
- [Git 2.56.1: signing configuration](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/config/gpg.adoc)
- [Git 2.34.0 release notes](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/RelNotes/2.34.0.adoc)
- [Pro Git: Remote Branches](https://git-scm.com/book/en/v2/Git-Branching-Remote-Branches)
- [GitHub Docs: Pull requests](https://docs.github.com/en/pull-requests/reference/pull-requests)
- [GitHub Docs: Syncing a fork](https://docs.github.com/en/pull-requests/how-tos/work-with-forks/syncing-a-fork)
- [GitHub Docs: About protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)
- [GitHub Docs: About commit signature verification](https://docs.github.com/en/authentication/managing-commit-signature-verification/about-commit-signature-verification)
- [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/)

## Next Module

[Module 8: Efficiency at Scale — Sparse Checkout and LFS](../module-8-scale/)
