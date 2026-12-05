---
title: "Module 0.6: Git Basics — Track Your Work"
slug: prerequisites/zero-to-terminal/module-0.6-git-basics
revision_pending: false
sidebar:
  order: 7
---

> **Complexity**: `[MEDIUM]` - Local Git practice and an offline collaboration exercise
>
> **Time to Complete**: 90–120 minutes
>
> **Prerequisites**: [Module 0.5: Editing Files](../module-0.5-editing-files/)

---

## What You'll Be Able to Do

After completing this module, you will be able to:

- Diagnose repository state by interpreting `git status`, `git diff`, and `git log` output instead of guessing what Git will save.
- Construct focused commits by moving selected file changes from the working directory into the staging area and then into repository history.
- Implement a safe local Git setup with deliberately chosen author identity, a new repository, and an ignore policy for generated files and secrets.
- Compare local and remote repository timelines so you can choose when to clone, push, pull, fetch, or pause for conflict resolution.
- Design a small Git workflow for Kubernetes configuration files that produces reviewable history without leaking credentials or generated artifacts.

## Why This Module Matters

Imagine an operations team that keeps Kubernetes manifests on a shared drive. After an unexpected deployment, two files describe different replica counts. Which one changed, and why? A reviewable Git history lets the team compare the snapshots and find the commit that explains the change.

The decisions start before a commit. Which edits belong together? What should stay on your machine? You will practice making those decisions locally, then compare your history with a teammate's before sharing your work.

## How Git Thinks About Your Files

Git records snapshots, called commits, in a repository on your machine. You can inspect history and commit while offline, then exchange commits with another repository. Three areas help you decide what to save.

```text
+---------------------+       +---------------------+       +---------------------+
|                     |       |                     |       |                     |
|  Working Directory  | ----> |    Staging Area     | ----> |     Repository      |
|  (Your local files) |       | (The loading dock)  |       | (The saved history) |
|                     |       |                     |       |                     |
+---------------------+       +---------------------+       +---------------------+
           |                             |                             |
           |   1. Stage edits            |                             |
           |---------------------------->|                             |
           |                             |   2. Commit staged changes  |
           |                             |---------------------------->|
           |                             |                             |
           |                                                           |
           |<----------------------------------------------------------|
                               3. Restore old versions
```

The working directory is the project folder on disk. Your editor writes to that folder. Run `git status` to see which edits you have staged and which ones remain in the working directory.

The staging area, also called the index, holds the version Git will use in the next commit. You can stage one file and leave another file's edits unstaged. Use that separation to make each commit about one change.

In this lesson's working repository, `.git` holds the local history. A commit records a snapshot, attribution, a message and links to its parent commits. A branch name points to the latest commit on that line of work. `HEAD` usually points to the current branch. In the exercise, that branch is `main`. See the [Git glossary](https://git-scm.com/docs/gitglossary).

Pause and predict: you fixed a database connection bug in `db.py`, but while searching for it you also added temporary print statements to `auth.py` and `api.py`. Which part of Git lets you save only the real fix while keeping the temporary debug code on disk? Decide which area of Git you would use and which exact command moves only the intended file before opening the reveal.

<details>
<summary>Check your prediction</summary>

Stage only the database fix with `git add` and commit. The temporary changes remain unstaged in the working directory.

</details>

## Configure Git and Create a Repository

Start by checking that Git is installed. The command manuals in [Sources](#sources) are pinned to Git 2.56. Your installed version, settings or language may change the output you see. If Git is missing, follow the [official installation guide](https://git-scm.com/book/en/v2/Getting-Started-Installing-Git).

```bash
git --version
```

Expected output should include the Git version installed on your machine; the exact number may differ from this example.

```text
git version 2.56.0
```

Before creating commits, configure the identity Git will place into commit metadata. This is not the same thing as authenticating to GitHub during a push. The name and email configured here answer the question, "Who authored this snapshot?" Remote authentication proves an identity; the host's permissions separately decide whether that identity may push. Keeping those concepts separate prevents confusion when a commit succeeds locally but a push later asks for credentials.

First inspect the existing identity without changing it. An unset value may print nothing and return a nonzero status; the disposable repositories below will receive their own local training identity before you commit.

```bash
# Read your configured name
git config --get user.name

# Read your configured email address
git config --get user.email
```

The `--global` flag changes account-wide configuration, usually in `~/.gitconfig`. After initialization, `--local` writes to the current repository. In a real repository, choose which name and email you want in commit metadata. Use `git config` with `--local` to set `user.name` and `user.email` there. See [Git's identity setup](https://git-scm.com/book/en/v2/Getting-Started-First-Time-Git-Setup).

Read the Namespace walkthrough through the history examples without running its commands. The [hands-on exercise](#hands-on-exercise) gives you a separate practice directory and sets a training identity before your first commit.

```bash
git init --initial-branch=main
```

Git creates the repository data in a hidden `.git` directory. The working files and that local history are separate. Treat the directory as Git's data, including when you need to recover from a mistake.

Pause and predict: you initialized an empty folder with `main` as its first branch. What branch and commit count will `git status` report?

<details>
<summary>Read the empty repository status</summary>

In the empty folder you initialized on `main`, with no files and no commits yet, `git status` with default settings and English messages reports that you are on branch `main`, that there are "No commits yet", and that there is "nothing to commit (create/copy files and use \"git add\" to track)". That prediction habit is more valuable than it sounds, because every later Git recovery task starts by comparing expected state with observed state.

</details>

## Build Commits Deliberately

`git status` reports the branch and whether changed files are staged, unstaged or untracked. It is the first check before staging, committing or sharing work.

There is another subtle reason `git status` matters: it teaches you Git's vocabulary in context. "Untracked" means a file is not in the index and is not ignored. "Changes not staged" means the working file differs from its indexed copy. "Changes to be committed" means the index differs from the last commit. Those messages are a compact state report.

In this walkthrough, a Namespace gives you a small file to stage and review. The shell writes the file with a heredoc. You could make the same edit with `nano`, as in [Editing Files](../module-0.5-editing-files/).

```bash
cat << 'EOF' > namespace.yaml
apiVersion: v1
kind: Namespace
metadata:
  name: webapp-prod
EOF
```

The first `git status` shows how Git classifies the new file before staging. Git reports the local state it can see; reporting options and ignore rules affect what appears.

```bash
git status
```

The output should classify the new file as untracked because it exists on disk but is not part of the next snapshot.

```text
On branch main

No commits yet

Untracked files:
  (use "git add <file>..." to include in what will be committed)
	namespace.yaml

nothing added to commit but untracked files present (use "git add" to track)
```

Here, `git add` moves the file's current content into the staging area. If you edit the file again, the later edit stays in the working tree until you stage it too.

```bash
git add namespace.yaml
```

The second `git status` uses different wording. The file has moved from "Untracked files" to "Changes to be committed." That wording tells you the next commit will include the file as it existed when you staged it. The content is staged and has yet to be committed.

```bash
git status
```

The output should now show the file under changes to be committed, which means it is staged.

```text
On branch main

No commits yet

Changes to be committed:
  (use "git rm --cached <file>..." to unstage)
	new file:   namespace.yaml
```

The commit records the staged change with a message that explains the reason for the snapshot. A message like "feat: add production namespace definition" gives a reviewer enough context to decide whether to open the patch. The example uses a short subject prefix to describe the change.

```bash
git commit -m "feat: add production namespace definition"
```

For this first commit, normal output can show a root-commit label, the commit subject, and a change summary with the number of inserted lines. The object ID and output can differ; quiet mode suppresses the summary. See the [Git 2.56 commit documentation](https://github.com/git/git/blob/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-commit.adoc).

```text
[main (root-commit) a1b2c3d] feat: add production namespace definition
 1 file changed, 4 insertions(+)
 create mode 100644 namespace.yaml
```

The status after the commit is clean. With normal untracked-file reporting, a clean status means Git reports no staged or unstaged tracked changes and no non-ignored untracked files. Configured options can hide untracked files, and ignored files can still exist. Clean does not mean the project is correct, secure, or ready for production.

```bash
git status
```

The output should now report a clean working tree because the staged content has been committed.

```text
On branch main
nothing to commit, working tree clean
```

Pause and predict: an engineer adds a real access token to an already tracked YAML file, stages it, and commits it. If they remove the token in a second commit, what remains in the history?

<details>
<summary>Check your prediction</summary>

The earlier commit still contains the token. Stop before pushing and follow the [credential response steps](#credential-response).

</details>

The next example modifies the Namespace by adding a label. Labels can identify and select Kubernetes objects; controllers and tools can use them. The Git workflow remains the same: make the change, inspect the difference, stage only the intended content, and commit a focused snapshot.

```bash
cat << 'EOF' > namespace.yaml
apiVersion: v1
kind: Namespace
metadata:
  name: webapp-prod
  labels:
    environment: production
EOF
```

The diff shows what changed before staging. Plain `git diff` compares working files with the index, showing unstaged changes. Here nothing is staged, so it also reflects the edit since the last commit; `git diff HEAD` compares the working tree with that commit even when changes are staged. The patch helps you decide what belongs in the next snapshot.

```bash
git diff
```

The output should show only the new label lines as additions, with surrounding unchanged YAML for context.

```text
diff --git a/namespace.yaml b/namespace.yaml
index e46b825..8394c41 100644
--- a/namespace.yaml
+++ b/namespace.yaml
@@ -2,3 +2,5 @@ apiVersion: v1
 kind: Namespace
 metadata:
   name: webapp-prod
+  labels:
+    environment: production
```

In the patch, `---` and `+++` name the old and new files. The header beginning with `@@` gives the line ranges. A leading space marks context, `+` marks an added line, and `-` marks a removed line. Git shows a changed line as a removal followed by an addition.

When you review a diff for infrastructure files, read it like a deployment plan, not like a spelling check. An image tag change can select a different image; a replica count change can affect availability. Labels can affect which objects a selector matches. The outcome depends on the workload and its rollout, so inspect what each changed field controls.

Pause and predict: imagine the next diff is an excerpt from `spec.template.spec.containers` in a Deployment. It omits other required fields and is not a complete manifest. Decide whether this is a new field, a deleted field, or a changed value, and describe the possible operational effect before opening the reveal.

```text
@@ -14,3 +14,3 @@
       containers:
       - name: web
-        image: nginx:1.14
+        image: nginx:1.24
```

<details>
<summary>Check your prediction</summary>

The image value changed from `nginx:1.14` to `nginx:1.24`. A Deployment's Pod template specifies the image for its Pods; the result depends on the rollout, registry, and runtime. In a real review, check whether the target image exists and whether the workload was tested. See the [Kubernetes Deployment example](https://v1-35.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/).

</details>

After reviewing the patch, the example stages the Namespace file with `git add`. Plain `git diff` now produces no output because the working files match the index. The example uses `git diff --staged` to compare the index with the last commit. The `--cached` option is equivalent to `--staged`.

```bash
git add namespace.yaml
git diff --staged
```

The staged diff output confirms that the environment label is queued for the next snapshot, while surrounding lines provide contextual reference for reviewers reading the patch:

```text
diff --git a/namespace.yaml b/namespace.yaml
index e46b825..8394c41 100644
--- a/namespace.yaml
+++ b/namespace.yaml
@@ -2,3 +2,5 @@ apiVersion: v1
 kind: Namespace
 metadata:
   name: webapp-prod
+  labels:
+    environment: production
```

```bash
git commit -m "chore: add environment label to namespace"
```

### Unstage or discard a change

For a tracked file, `git restore` with `--staged` resets its staged copy to the last commit and keeps your working file. Plain `git restore` replaces your working file with the staged copy. Inspect the diff first and use plain restore only when you can discard those unstaged edits. To stop tracking a file while keeping the local copy, name it in `git rm` with `--cached` and commit the removal. See [git restore](https://git-scm.com/docs/git-restore) and [git rm](https://git-scm.com/docs/git-rm).

## Inspect History and Diagnose State

Once a repository has more than one commit, history becomes a diagnostic tool. `git log` shows the timeline of snapshots, newest first by default, including commit identifiers, author information, dates, and messages. During troubleshooting, this lets you answer who changed something recently and what explanation they left. During code review, it lets you assess whether the branch history tells a coherent story.

History is most useful when commits are small enough to inspect and messages are specific enough to search. If a branch contains one giant commit that changes namespaces, deployments, scripts, and documentation together, reverting or reviewing it becomes risky because every concern is tangled. If the branch contains focused commits, you can inspect the deployment change separately from the documentation change. Git does not force that discipline, but it rewards it every time you need to reason under pressure.

```bash
git log
```

This illustrative output shows the most recent commit first, followed by the earlier root commit. The hashes, dates and author are examples.

```text
commit 9f8e7d6c5b4a39281716151413121110abcdef12 (HEAD -> main)
Author: KubeDojo Learner <learner@example.invalid>
Date:   Thu Oct 12 10:45:12 2023 -0400

    chore: add environment label to namespace

commit a1b2c3d4e5f60718293a4b5c6d7e8f9012345678
Author: KubeDojo Learner <learner@example.invalid>
Date:   Thu Oct 12 10:15:30 2023 -0400

    feat: add production namespace definition
```

The long hexadecimal strings are commit identifiers. In many repositories they are SHA-1 object names, commonly displayed as long hashes and shortened in user interfaces when the short prefix is unambiguous. You do not need to calculate the hash yourself, but you should recognize it as a precise handle for a snapshot. Saying "the namespace label commit" is helpful in conversation; using the commit identifier is how tools inspect or compare the exact commit.

For daily use, the compact log format is easier to scan. The `--oneline` option shows abbreviated commit identifiers and subjects on one line each. This is often enough when you want to verify that the expected commits exist in the expected order before pushing a branch or asking someone for review.

```bash
git log --oneline
```

The compact output should preserve the same order while reducing each commit to a short identifier and subject.

```text
9f8e7d6 chore: add environment label to namespace
a1b2c3d feat: add production namespace definition
```

You can also use `git log -p` to inspect commit patches. That is useful when the question is not only "When did this change?" but "What exact lines did this commit add or remove?" By default, merge commits do not show a patch; options such as `--diff-merges` or `--first-parent` change how merge differences are shown. As repositories grow, you will learn more targeted history tools, but `status`, `diff`, and `log` already give you a strong diagnostic loop: current state, uncommitted line changes, and committed timeline.

## Work With Remotes Without Losing the Plot

A remote is another repository you can fetch from or push to. It can sit on a hosting service or at a local filesystem path. The exercise uses a local path so you can practice without an account.

```text
+-----------------------+                    +-----------------------+
|                       |                    |                       |
|   Local Repository    |                    |   Remote Repository   |
|   (Your Laptop)       |                    |   (GitHub/GitLab)     |
|                       |                    |                       |
|  commit C (HEAD)      | ==== git push ===> |  commit C             |
|  commit B             |                    |  commit B             |
|  commit A             | <=== git pull ==== |  commit A             |
|                       |                    |                       |
+-----------------------+                    +-----------------------+
```

When you create an empty repository on a hosting platform, the platform gives you a URL. You connect your local repository to that URL with `git remote add`. By convention, the first and primary remote is named `origin`, but the name is just a local nickname. The URL is where data goes; the remote name is how you refer to that URL in commands.

```bash
# Example command (do not run unless you have a real repository URL prepared)
git remote add origin https://github.com/yourusername/k8s-webapp.git
```

If the team already has a repository, use `git clone` with its URL. A usual clone copies the history, checks out the starting branch and names the source `origin`.

Pushing sends local commits to a remote branch. With `-u`, Git records which branch your local branch tracks. That branch is its upstream. Later pulls can use the recorded upstream by default, and pushes may use it depending on configuration. Check the destination before sharing work.

```bash
# Example only: requires your own prepared remote and branch
git push -u origin main
```

Pull combines fetching with integration. First inspect your working state and the remote history. `origin/main` is a local remote-tracking ref: it records the remote branch as of its last update, not a live view of the server. Fetch refreshes it without integrating it into your current branch; the server can move again afterward. These commands illustrate a prepared remote named `origin` with a `main` branch; do not run them against someone else's repository.

```bash
# Example only: requires your own prepared remote and branch
git status
git fetch origin
git log --oneline HEAD..origin/main
git log --oneline origin/main..HEAD
git diff HEAD...origin/main
```

The first log lists commits found by following parents from the fetched tip that are absent from your local history. The second lists local-only commits. A merge base is a best common ancestor of the two tips. A three-dot diff shows what changed on the fetched side since that base. Ahead and behind counts use your local record of the remote, so fetch before relying on them. See [Git's merge-base documentation](https://git-scm.com/docs/git-merge-base).

A fast-forward moves a branch to a descendant commit without creating a merge commit. Histories diverge when each branch has commits missing from the other; integrating them cannot be a fast-forward of either branch. See the [Git glossary](https://git-scm.com/docs/gitglossary).

Choose an integration method with your team. In a pull, `--no-rebase` selects a merge. The `--rebase` option replays your local commits on top of the fetched branch, creating new commit IDs. Keep that option for unshared local work. Use `--ff-only` when you want Git to stop on divergence. In Git 2.56, a plain pull is fast-forward only by default unless configuration such as `pull.rebase` or `pull.ff` chooses another method. See the [Git pull documentation](https://git-scm.com/docs/git-pull).

Git can flag conflicting edits. Your team decides what the result should say. A normal push refuses to replace a shared branch when its tip contains commits missing from the proposed update. Forcing the update can remove a teammate's commit from that branch. Fetch and inspect both histories before choosing how to combine them. See the [Git push documentation](https://git-scm.com/docs/git-push).

Pushing shares a revision. Deployment requires a separate action or automation. To investigate a live change, start with the revision that actually deployed.

## Ignore Noise and Protect Secrets

Real projects generate files that do not belong in version control. Build directories, logs, local cache files, operating system metadata, editor swap files, downloaded dependencies, Terraform state, and private environment files can appear beside source files. Decide which belong in history before staging, and handle any real credential exposure with its owner.

Git handles this with `.gitignore`, a plain text file usually stored at the repository root. Each line is a pattern for files Git should ignore when they are untracked. The "untracked" part is crucial: matching tracked files remain tracked. For a real credential, respond to exposure and inspect history using the [credential response steps](#credential-response); an ignore rule alone does not remove earlier commits.

### Credential response

Stop before sharing a commit that contains a credential. If it was pushed, promptly revoke or rotate it with its provider and follow your incident process. Ask the credential and repository owners to assess exposure and decide whether to clean the history. Untracking a file with `git rm --cached` and committing the removal leaves earlier commits intact. See [GitHub's sensitive-data guidance](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository).

Read this example ignore file. It names local tool output and files intended to stay on one machine.

```bash
cat << 'EOF' > .gitignore
# Ignore operating system generated files
.DS_Store
Thumbs.db

# Ignore local secret and credential files
.env
secret-keys.yaml
kubeconfig-local

# Ignore terraform state files (if we add Infrastructure as Code later)
*.tfstate
*.tfstate.backup
.terraform/
EOF
```

Git normally hides matching untracked files from status. Use `git status` with `--ignored` to see them. In short output, `??` marks an untracked path and `!!` marks an ignored path. For example, `*.log` ignores log files at any depth. A later pattern beginning with `!` makes an exception, and a leading `/` within that pattern anchors it to the directory containing the ignore file. A root ignore file can use those two marks together to allow one file at the top level while still ignoring namesakes in subdirectories. See the [gitignore reference](https://git-scm.com/docs/gitignore).

Pause and predict: with the `.gitignore` file configured above containing `*.tfstate`, `secret-keys.yaml`, and `kubeconfig-local`, which of these three new untracked files would still appear when you run `git status`: `main.tfstate`, `secret-keys.yaml`, or `secret-keys.txt`? Commit to your prediction for each file before opening the reveal.

<details>
<summary>Check your prediction</summary>

Of those three files, only `secret-keys.txt` will show up as untracked under `git status`. The newly created `.gitignore` may also appear if it has not been staged or committed. `main.tfstate` is ignored because it matches the `*.tfstate` wildcard pattern, and `secret-keys.yaml` is ignored because it matches the exact filename pattern. The file `secret-keys.txt` does not match any rule in `.gitignore`, so Git reports it as an untracked candidate ready to be staged.

</details>

## Patterns & Anti-Patterns

Git patterns are useful when they make history easier to review and safer to automate. The common thread is intentionality: stage intentionally, commit one coherent change at a time, and keep generated or sensitive files out of the repository. The anti-patterns below usually come from speed pressure, but they create slower recovery later because the history stops answering operational questions.

| Pattern or Anti-Pattern | When It Appears | Why It Matters | Better Habit |
| :--- | :--- | :--- | :--- |
| Pattern: inspect before staging | Any change to code, YAML, scripts, or docs | You catch accidental edits, debug output, and secrets before they enter history. | Run `git status`, then `git diff`, then stage named files. |
| Pattern: focused commits | A task touches several files for different reasons | Reviewers can understand and revert one logical change without dragging unrelated work along. | Commit the namespace change separately from README edits or local experiments. |
| Pattern: repository-root `.gitignore` | A project has generated files, logs, state files, or local credentials | A committed `.gitignore` shares its rules through every clone, so matching untracked files stay out of each contributor's normal `git status` output. | Review ignore patterns with the same care as build or deployment configuration. |
| Anti-pattern: broad staging by reflex | A learner types `git add .` after every edit | Git may stage files the learner forgot existed, including generated files or local configuration. | Use named files first; use broad staging only after reading status and diff carefully. |
| Anti-pattern: vague commit messages | A branch has messages such as "update" or "fix" | Incident review becomes slower because history no longer explains intent. | Write a short subject that names the operational reason for the snapshot. |
| Anti-pattern: pulling before you inspect | You have local changes and the remote moved | Integration can fail or require a conflict decision. | Check status and preserve work you still need before integrating. See [Git's pre-merge checks](https://github.com/git/git/blob/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-merge.adoc#pre-merge-checks). |

## Decision Framework

When Git feels confusing, choose the next command based on the state you need to inspect or change, not based on a memorized sequence. The same repository may need different commands depending on whether the problem is untracked files, unstaged edits, staged changes, missing remote commits, or a branch that has not been pushed before. This table gives you a beginner decision path that is conservative enough for infrastructure work.

| Situation | Safer First Question | Command to Start With | What You Do Next |
| :--- | :--- | :--- | :--- |
| You edited files and want to know what Git sees | Which tree contains the change? | `git status` | Read whether files are untracked, unstaged, or staged. |
| You want to review exact line changes | What would surprise a reviewer? | `git diff` | Stage only the intended files after reading the patch. |
| You already staged changes but want to inspect staged content | What is in the next snapshot? | `git diff --staged` | Commit if it is correct, or unstage and revise. |
| You want a local save point | Does the staged change have one coherent reason? | `git commit` with `-m` | Write a message that explains the change. |
| You need work from the remote | Has my local branch got uncommitted work? | `git status` then `git fetch origin` | Inspect the fetched ref and choose how to integrate. |
| You need to share local commits | Does the remote have work I lack? | `git push` or explicit `git push -u origin main` | If rejected, inspect the error and fetched history before integrating and retrying. |

Use `git init` when you are starting a brand-new local repository in a directory that does not already have history. Use `git clone` when the project already exists somewhere else and you want your local copy to share that existing history. Use `.gitignore` before local files pile up, especially when a project touches credentials or generated artifacts. Use `git log` when behavior changed and you need a timeline, not when you are trying to inspect uncommitted edits.

The decision framework also helps you avoid destructive commands early in your Git journey. There are commands that rewrite history, discard changes, or remove files from the index, and you will learn some of them later. At this stage, prefer observation commands first. A clean diagnosis with `status`, `diff`, and `log` makes recovery commands safer because you know exactly which state you are trying to change.

## Did You Know?

1. **Git began in 2005.** The Linux kernel community's free BitKeeper arrangement ended, and the project developed a distributed replacement. [Pro Git's history](https://github.com/progit/progit2/blob/a013e3230a1207cfa5ae94d28ba7d2021063c337/book/01-introduction/sections/history.asc) describes the context.
2. **The name is intentionally cheeky.** The [Git project README](https://github.com/git/git/blob/a018953688f1b10bddf91bff8747068f5f4746a4/README.md) includes a playful explanation of the name.
3. **Object identifiers are part of Git's integrity model.** Git supports SHA-1 and SHA-256 repositories; the [Git 2.56 documentation](https://github.com/git/git/blob/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/object-format-disclaimer.adoc) notes they do not currently interoperate.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
| :--- | :--- | :--- |
| Accidentally committing a password or secret | The learner stages broadly without reading `git status` and `git diff`, so a local `.env` or credential file enters the commit. | If pushed, revoke or rotate it and follow the incident process. For local-only history, stop before pushing and follow the [credential response steps](#credential-response); an ignore rule does not remove history. |
| Histories have no common ancestor | The two histories started independently. | Start from a clone of the shared repository. Ask the owner before trying to combine unrelated histories. To add an existing local project to GitHub, create the new repository without a README, license or `.gitignore` file, as [GitHub's import guide](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github) advises. |
| Getting "updates were rejected" during push | The remote branch may have commits the local branch lacks. | Inspect the error, fetch and compare histories, then choose how to integrate before retrying. |
| Writing vague commit messages | A subject names an action such as "update" and leaves the reason hidden. | Write the reason for the change so a teammate can recognize it in the log. |
| Forgetting to stage files before committing | The changes are only in the working directory, and `git commit` without other arguments commits only staged changes. | Run `git status`, stage the intended files with `git add`, and retry the commit. |
| Committing generated or binary artifacts | Build outputs and logs sit beside source files, and the repository has no ignore policy yet. | Use `git rm` with `--cached` to stop tracking each artifact and keep its local copy. Review and commit the cleanup and add a suitable `.gitignore` pattern. See the [history caveat](#credential-response). |
| Adding an ignore rule after a file is already tracked | The learner expects `.gitignore` to override history for committed files. | Use the index-only removal above. Follow [credential response](#credential-response) for a secret. |

## Quiz

<details>
<summary>1. Your team deployed a Kubernetes configuration and behavior changed immediately. You need to identify the recent commits, authors, and messages before deciding what to inspect next. Which Git command gives you the timeline, and why is it the right starting point?</summary>

Use `git log` to inspect local commit IDs, authors, dates, and messages. The `--oneline` option gives a short entry with the commit ID and subject. `git status` describes workspace and index state; plain `git diff` compares working files with the index. To identify a deployed change, start with the actual deployment revision.

</details>

<details>
<summary>2. You modified <code>service.yaml</code> and ran <code>git commit -m "expose port 8080"</code>, but Git said nothing was added to commit. What state did you forget to change, and how should you recover?</summary>

The working edit had not been staged. Run `git status` to confirm, then use `git add` with only the intended file. Inspect the staged patch and retry the commit.

</details>

<details>
<summary>3. You are about to stage <code>configMap.yaml</code>, but you are unsure whether a real database password is still present in the edited lines. What should you inspect before staging, and what decision should follow?</summary>

Run `git diff` before staging so you can inspect the exact unstaged line changes. If the diff contains a real password, do not stage or commit it; remove the secret, replace it with a safe placeholder or external reference, and verify the diff again. `git log` would not help because the risky content is not committed yet. The safest decision is to make the patch clean before it enters the staging area.

</details>

<details>
<summary>4. You cloned a repository and Git refuses to commit because no author identity is configured. Later, <code>git push</code> asks for remote credentials. Why are these different?</summary>

`user.name` and `user.email` supply commit attribution; they do not authenticate a push. Remote credentials authenticate to the host, and the host separately decides whether that identity is authorized to push. For example, [GitHub repository roles](https://docs.github.com/en/organizations/managing-user-access-to-your-organizations-repositories/managing-repository-roles/repository-roles-for-an-organization) distinguish read access from permission to push. A successful local commit does not guarantee the remote will accept a push.

</details>

<details>
<summary>5. You created <code>aws-credentials.json</code> for a local test and never want it committed. What should you do before staging other work, and what limitation must you remember?</summary>

Add the private path to `.gitignore`, then use `git status` to check it is absent from the untracked list. Ignore rules do not untrack a committed file. If it already contains a committed secret, follow [credential response](#credential-response).

</details>

<details>
<summary>6. A learner deletes the hidden <code>.git</code> directory to "reset" a broken project, then runs <code>git status</code>. What happens, and why is this not a safe recovery method?</summary>

Git reports that the directory is not a repository unless a parent directory is itself a Git repository, in which case Git may use that parent instead. The deleted `.git` contained local history and metadata; deleting it is not a safe reset. Start recovery with observation commands and a clear goal, such as unstaging a file or reverting a commit.

</details>

<details>
<summary>7. You and a colleague committed different edits to the same <code>replicas</code> line. Their commit reached the remote first, and your push is rejected. After fetching and inspecting the divergent histories, you choose <code>git pull --no-rebase origin main</code>. What might happen, and how would you resolve it?</summary>

Git may stop with a merge conflict; it cannot choose the operationally correct replica count. Check `git status` for unmerged paths, read the conflict markers, agree on the intended value, remove the markers, and stage the resolved file with `git add`. Inspect the staged resolution and complete the merge with `git commit`, then verify the result before retrying the push. If you chose rebase instead, follow its status instructions and use `git rebase --continue` after staging. If an editor opens during either operation, read and save the message and close it using that editor's instructions. A conflict is not guaranteed for every pair of edits.

</details>

## Hands-On Exercise

You are taking over a small deployment handoff. Build the first three commits, diagnose a messy working tree, and share work with a teammate's copy. The YAML is a practice fragment. Keep it off any cluster, and use only fictional identities and empty dummy credentials.

### Task 1: Initialization

Open a practice directory you control outside any real repository. Start a child Bash so the practice settings stay there. Run this command by itself and wait for its prompt.

```bash
bash --noprofile --norc
```

Decide on a fictional author name and an email ending in `.invalid`. You can substitute them in the setup. Predict what status will say before the first file exists.

- [ ] Fresh practice repository on `main` with no commits.
- [ ] Chosen identity visible in the repository's local configuration.

<details>
<summary>Solution: Task 1</summary>

Paste the entire group into the child Bash. It makes a uniquely named workspace, uses practice-only Git settings, and checks that Git initialized the intended directory. If setup exits without printing the ready message, stop before pasting more commands.

```bash
{
set -e
trap 'printf "%s\n" "STOP: setup failed; do not continue in the parent shell."' EXIT
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_OBJECT_DIRECTORY GIT_COMMON_DIR
unset GIT_CONFIG GIT_CONFIG_COUNT GIT_CONFIG_PARAMETERS GIT_TEMPLATE_DIR
unset GIT_AUTHOR_NAME GIT_AUTHOR_EMAIL GIT_COMMITTER_NAME GIT_COMMITTER_EMAIL EMAIL
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1 LC_ALL=C
practice_parent=$(pwd -P)
practice_root=$(mktemp -d "$practice_parent/git-practice.XXXXXXXX")
mkdir "$practice_root/project"
cd "$practice_root/project"
git init --initial-branch=main
test "$(git rev-parse --show-toplevel)" = "$practice_root/project"
test "$(git rev-parse --absolute-git-dir)" = "$practice_root/project/.git"
git config --local user.name "KubeDojo Learner"
git config --local user.email "learner@example.invalid"
git config --local --get user.name
git config --local --get user.email
git status
printf 'Practice repository ready: %s\n' "$practice_root"
trap - EXIT
set +e
}
```

Status should show `main` and "No commits yet." Keep this child Bash open until cleanup.

</details>

### Task 2: The Initial Commit

Create `README.md` with the text "# KubeDojo Project". Before opening the solution, name the two status categories you expect before and after staging. Which category lets you tell that you are ready to commit?

- [ ] File created with correct content.
- [ ] File added to staging area.
- [ ] Commit successfully created.

<details>
<summary>Hint: look at what the next snapshot includes</summary>

A new file first exists only in your working directory. Find the status section that names the files Git will commit.

</details>

<details>
<summary>Solution: Task 2</summary>

```bash
echo "# KubeDojo Project" > README.md
git status
git add README.md
git status
git diff --staged
git commit -m "docs: add initial readme"
```

Before staging, the README is untracked. After staging, status lists it under changes to be committed and the staged diff shows its single line.

</details>

### Task 3: Simulating Infrastructure Development

Create `deployment.yaml` with the following content. Decide whether this belongs in a new commit or in the README commit, and explain your choice.

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
```

Stage and commit this file with the message "feat: add web deployment skeleton" after confirming that Git reports the file as untracked.

- [ ] File created.
- [ ] Commit successfully created with correct message.

<details>
<summary>Solution: Task 3</summary>

```bash
cat << 'EOF' > deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
EOF

git status
git add deployment.yaml
git commit -m "feat: add web deployment skeleton"
```

</details>

### Task 4: Modifying Existing Files

Open `deployment.yaml` in the editor you used in [Editing Files](../module-0.5-editing-files/) and add this replica setting. Predict the added lines, then inspect the patch before staging.

```bash
nano deployment.yaml
```

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 3
```

Stage and commit the change with the message "fix: set deployment replicas to 3". The solution includes the same edit as a shell-only example.

- [ ] File modified.
- [ ] Diff viewed successfully.
- [ ] Change staged and committed.

<details>
<summary>Solution: Task 4</summary>

```bash
# Modify the file using your preferred editor (nano, vim, or cat override)
cat << 'EOF' > deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 3
EOF

# View the diff
git diff

# Stage and commit
git add deployment.yaml
git commit -m "fix: set deployment replicas to 3"
```

</details>

### Task 5: Reviewing the Timeline

Predict the first and last subjects you should see in a compact history. If a commit is missing, check status for work that still needs to be staged or committed.

- [ ] History command executed.
- [ ] Three distinct commits visible in the output.

<details>
<summary>Solution: Task 5</summary>

```bash
git log --oneline
```

Output should look similar to the following example; the hashes are illustrative:

```text
3b2a1c4 (HEAD -> main) fix: set deployment replicas to 3
9f8e7d6 feat: add web deployment skeleton
1a2b3c4 docs: add initial readme
```

</details>

### Task 6: Bonus Challenge — Advanced Ignore Rules

You are working on a new application that generates numerous log files ending in `.log` across various directories. You want Git to ignore them while allowing the root file `audit-trail.log` to be deliberately tracked as an exception. Create and test the ignore rules.

- [ ] `.gitignore` file created with appropriate wildcard and exclusion rules.
- [ ] Dummy files created to test the rules.
- [ ] `git status` shows `.gitignore` and the root `audit-trail.log` as untracked; the other logs, including `logs/audit-trail.log`, are ignored.
- [ ] The working tree is clean again before Task 7.

<details>
<summary>Hint: check where the exceptional name matches</summary>

Write the general pattern first. Anchor the exception to the root and compare the two files named audit-trail.

</details>

<details>
<summary>Solution: Task 6</summary>

```bash
# Create the .gitignore file
cat << 'EOF' > .gitignore
*.log
!/audit-trail.log
EOF

# Create dummy files
touch app.log
touch database.log
touch audit-trail.log
mkdir -p logs
touch logs/audit-trail.log

# Check status
git status --short --ignored --untracked-files=all
```

Git will show `.gitignore` and the root `audit-trail.log` as untracked files. The other log files, including the nested namesake, are ignored. Remove only the test files and rule you just created.

```bash
rm -- .gitignore app.log database.log audit-trail.log logs/audit-trail.log
rmdir logs
git status --short
```

Short status should be empty. Task 7 starts from the same state whether you did this exercise or skipped it.

</details>

### Task 7: Diagnose a staged edit and a later working edit

The deployment review is on hold. One scratch edit was staged before a second one landed in the working file. Create that state and two untracked dummy files.

```bash
printf '%s\n' "port: 8080" >> deployment.yaml
git add deployment.yaml
printf '%s\n' "  # verify container port" >> deployment.yaml
touch temp-notes.txt incident-token.env
```

Which version would the next commit include? Use status and both diffs to find the difference. Then return to the last committed deployment file, keep both scratch files out of history and commit the relevant ignore rules. Describe what you are discarding before running any restore command.

<details>
<summary>Hint: compare both copies</summary>

Find the file that appears in two sections of status. Which edit is between the index and the last commit? Which edit is between the working file and the index?

</details>

<details>
<summary>Hint: clear the index before restoring the file</summary>

Use the two [restore commands](#unstage-or-discard-a-change) in the order that makes the index match the last commit first. Check the remaining working diff before discarding it.

</details>

<details>
<summary>Solution: inspect, discard, then commit the ignore policy</summary>

```bash
git status
git diff --staged
git diff
```

The staged diff contains the port line. The working diff contains only the later comment. The next commit would use the staged version. The setup created both edits for this drill, so you can discard them after confirming what they are.

```bash
git restore --staged deployment.yaml
git diff -- deployment.yaml
git restore -- deployment.yaml
```

Review and commit only the ignore rules. The leading slash in each rule limits it to this repository's top level.

```bash
printf '%s\n' '/temp-notes.txt' '/incident-token.env' > .gitignore
git add .gitignore
git diff --staged
git commit -m "chore: record practice ignore rules"
git status --short
git status --short --ignored
```

Short status should be empty. With ignored paths shown, the two dummy files each have the ignored marker.

</details>

### Task 8: Compare local and remote history

Start from the clean practice repository. This exercise uses a bare repository, a Git repository without checked-out files, as the shared remote. Both copies live in your practice workspace. The exercise needs neither an account nor a server.

<details>
<summary>Set up the two copies</summary>

Create the shared repository, push your current history, then clone it into a second directory to play the role of a teammate. The `-C` option runs Git from the given directory, so your shell stays in your original practice repository.

```bash
git init --bare --initial-branch=main "$practice_root/shared.git"
git remote add origin "$practice_root/shared.git"
git push -u origin main
git clone "$practice_root/shared.git" "$practice_root/teammate"
git -C "$practice_root/teammate" config --local user.name "Practice Teammate"
git -C "$practice_root/teammate" config --local user.email "teammate@example.invalid"
```

The clone and your local branch now share the same tip.

</details>

Make one commit in your repository and a different commit in the teammate's copy. Push the teammate's change first.

```bash
printf '%s\n' "Plan the next release." > local-plan.txt
git add local-plan.txt
git commit -m "docs: add local release plan"
printf '%s\n' "Record the teammate's handoff." > "$practice_root/teammate/handoff.txt"
git -C "$practice_root/teammate" add handoff.txt
git -C "$practice_root/teammate" commit -m "docs: add teammate handoff"
git -C "$practice_root/teammate" push origin main
```

Predict what happens to your local commit and your working files when you try to push. Then run the push. Expect a rejection and continue to fetch and inspect if Git says the remote has work you lack.

```bash
git push origin main
```

Which commit do you expect each log to show? Will fetching put the handoff file into your working directory?

<details>
<summary>Compare the two tips</summary>

```bash
git fetch origin
git log --oneline HEAD..origin/main
git log --oneline origin/main..HEAD
git diff --stat HEAD...origin/main
git status --short --branch
```

The first log shows the teammate's handoff and the second shows your release plan. The diff reports the handoff file on the fetched side. Status reports one commit ahead and one behind. Fetching updated your record of the remote, while the handoff file is still absent from your working directory.

</details>

Would a fast-forward preserve both commits? Choose an integration method and explain why before opening the solution.

<details>
<summary>Integrate and verify the result</summary>

Both branches have a commit the other lacks. Try a pull that permits only a fast-forward.

```bash
git pull --ff-only origin main
```

Git should refuse to integrate the divergent branches. After confirming that refusal, merge the fetched tip with a message describing the handoff. The changes are to separate files, so they merge without a conflict. In shared work, agree on the approach and pause to discuss any conflict before choosing a result.

```bash
git merge -m "Merge teammate handoff" origin/main
git status --short
git log --oneline --graph -3
git push origin main
git status --short --branch
```

Both files are now in your working tree. The recent history includes the merge and both commits. After the push, the local branch and its remote-tracking ref agree, and status lists no changed files.

</details>

### Task 9: Design your own two-commit workflow

Choose a new replica count. In the deployment file, change the count, then explain your choice in a new line of the README. Put a note to yourself in the ignored scratch file. Before editing, decide what you want each commit to contain and predict the two diffs after you stage just the deployment file.

<details>
<summary>Hint: separate the change from its explanation</summary>

Read the staged diff and the plain diff. The staged patch should contain the new count. The other patch should contain the README explanation.

</details>

<details>
<summary>Worked example: reduce the practice count to two</summary>

This example chooses two replicas and records a reason. Keep your own count and explanation if you completed the task yourself.

```bash
cat << 'YAML' > deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 2
YAML
printf '\nUse two replicas for a smaller practice configuration.\n' >> README.md
printf '%s\n' "Compare the two practice patches." > temp-notes.txt
git add deployment.yaml
git diff --staged
git diff
git commit -m "fix: reduce practice replica count"
git add README.md
git diff --staged
git commit -m "docs: explain practice replica count"
```

</details>

Use these checks for your own result or the example.

```bash
git log -2 --name-only --format='%s'
git status --short --ignored -- temp-notes.txt
git status --short
```

The newest commit should list only the README and the one before it only the deployment file. The scratch path should have the ignored marker. Normal short status should be empty. If a patch includes an unexpected path, inspect it before sharing the history.

### Practice card: fetch with an unstaged edit

Your teammate pushed a new deployment commit. You have no local commit to share, but you have edited the same deployment file in your working directory. Predict what a fetch changes and what you should preserve before trying to integrate. This applies the remote comparison and state diagnosis from Tasks 7 and 8.

<details>
<summary>Check the local edit after fetching</summary>

Fetch updates your local record of the remote. It leaves your current branch and working edit in place. Inspect the patch and save any edit you still need before integrating. Even a fast-forward can stop if the update would overwrite your local work.

</details>

### Success Criteria

- [ ] You can explain the working directory, index and committed history using your practice files.
- [ ] The README, deployment fragment and replica change each have their own focused commit.
- [ ] You used a repository-local identity and verified the scratch paths are ignored.
- [ ] You separated staged and unstaged changes by reading both diffs.
- [ ] You observed a rejected push, identified the commit on each side after fetching and verified that integration kept both.
- [ ] Your last two commits contain one intended file each. Normal short status is clean.

### Cleanup

Finish the success checks before deleting the practice workspace. The guard checks that the current project is inside the directory created in Task 1. The `-f` option lets `rm` remove Git's write-protected object files without individual prompts. Use the block only when you no longer need the three practice repositories.

```bash
printf '%s\n' "$practice_root"
if [[ "$practice_root" == "$practice_parent"/git-practice.* &&
      $(git rev-parse --show-toplevel) == "$practice_root/project" ]] &&
   cd -- "$practice_parent" &&
   rm -r -f -- "$practice_root" &&
   [[ ! -e "$practice_root" && ! -L "$practice_root" ]]; then
  printf 'Practice workspace removed.\n'
  pwd -P
else
  printf '%s\n' 'Cleanup stopped. Check the printed workspace path.' >&2
  false
fi
```

Look for "Practice workspace removed" and confirm your shell is back in the starting practice parent. Type `exit` to leave the child Bash. To keep the exercise for later, skip the cleanup block and exit after noting the workspace path.

## Sources

- Set up a repository with [init](https://github.com/git/git/blob/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-init.adoc) and [config](https://github.com/git/git/blob/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-config.adoc).
- Track and inspect changes with [add](https://github.com/git/git/blob/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-add.adoc), [commit](https://github.com/git/git/blob/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-commit.adoc), [status](https://github.com/git/git/blob/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc), [diff](https://github.com/git/git/blob/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-diff.adoc) and [log](https://github.com/git/git/blob/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-log.adoc).
- Manage the index and local files with [restore](https://github.com/git/git/blob/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-restore.adoc), [rm](https://github.com/git/git/blob/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-rm.adoc) and [gitignore](https://github.com/git/git/blob/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/gitignore.adoc).
- Exchange changes with [clone](https://github.com/git/git/blob/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-clone.adoc), [remote](https://github.com/git/git/blob/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-remote.adoc), [fetch](https://github.com/git/git/blob/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-fetch.adoc), [pull](https://github.com/git/git/blob/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-pull.adoc) and [push](https://github.com/git/git/blob/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-push.adoc).
- Compare Kubernetes [labels](https://v1-35.docs.kubernetes.io/docs/concepts/overview/working-with-objects/labels/) and [Deployments](https://v1-35.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/) when reviewing the practice patches. Read [GitHub's sensitive-data guidance](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository) if a commit exposed a credential.

## Next Module

[Module 0.7: What is Networking?](../module-0.7-what-is-networking/) — Now that you can track files, it is time to understand how computers talk to each other across networks.
