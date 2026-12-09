---
title: "Module 8: Efficiency at Scale — Sparse Checkout and LFS"
description: "Choose between sparse checkout, shallow and partial clones, Git LFS, submodules and subtrees, and repository maintenance, and practise each on local repositories."
revision_pending: false
sidebar:
  order: 8
---
> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 90–120 minutes (planning estimate for reading, practice and quiz)
>
> **Prerequisites**: [Module 7: Professional Collaboration — Remotes and PRs](../module-7-remotes-prs/)

---

## Learning Outcomes

By the end of this module, you will be able to:

* **Implement** a cone-mode sparse checkout that keeps chosen service directories in your working tree while the repository keeps every path's history.
* **Compare** shallow clones and partial clones for automated jobs, choosing by the history a job reads and the fetches it may trigger later.
* **Configure** Git LFS tracking so that matching binary files are committed as small pointer files, and explain what a clone needs to get the real content.
* **Evaluate** the trade-offs between Git submodules and Git subtrees when one repository includes files from another.
* **Diagnose** a slow local repository and choose between `git gc`, a commit-graph and scheduled maintenance.

## Why This Module Matters

**Hypothetical scenario.** A platform team keeps every service's configuration in one repository. Over time the repository gains hundreds of service directories, years of history and packaged chart archives. Developers wait for checkouts they do not need, automated jobs download history they never read, and each archive version with new content adds another large object to the history that a full clone transfers.

Nothing in that story is a Git defect. A large repository has several different kinds of weight: the files in your working tree, the commit history, the file contents of old versions, large binary files and the shape of the local object database. Sparse checkout limits the working tree, a shallow clone limits history depth, a partial clone defers object downloads, Git LFS moves large file contents out of the Git history, and maintenance commands keep the local database efficient.

## Core Content: The Working Tree and Sparse Checkout

By default, `git clone` does two things. It copies the repository, and it checks out a branch, which writes the files of one commit into your working tree. Sparse checkout changes only the second part. In the words of the manual, it changes "the working tree from having all tracked files present to only having a subset of those files."

The subset is chosen "by providing a list of directories in cone mode (the default), or by providing a list of patterns in non-cone mode." In cone mode, naming a directory includes all files under it at any depth, the files immediately inside each of its parent directories and the files at the top level. The manual explains the cost of the alternative: non-cone patterns make commands that update the working tree, such as pull, merge, switch and checkout, "require O(N*M) pattern matches, where N is the number of patterns and M is the number of paths in the index," and the manual says "we do not recommend using it."

```mermaid
graph TD
    PR["platform-repo/"]
    GIT[".git/ <br> All commits and paths"]
    RD["README.md <br> Top-level file: present"]
    CA["cluster-addons/ <br> Not in the working tree"]
    SVC["services/ <br> Parent of the cone"]
    PG["payment-gateway/ <br> In the cone: present"]
    DEP["app.yaml"]
    INV["inventory-api/ <br> Not in the working tree"]
    UA["user-auth/ <br> Not in the working tree"]

    PR --> GIT
    PR --> RD
    PR --> CA
    PR --> SVC
    SVC --> PG
    PG --> DEP
    SVC --> INV
    SVC --> UA

    classDef hidden stroke-dasharray: 5 5, color: #555, fill: #f9f9f9, stroke: #ccc
    class CA,INV,UA hidden;
```

Git records which tracked files to leave out with the skip-worktree bit in the index. The repository itself is unchanged: commits, trees and file contents for every path stay in `.git`, and `git ls-tree -r HEAD` still lists files that are absent from your working tree. Sparse checkout is therefore not access control. Anyone with the clone can read the hidden paths' history.

You can start a sparse checkout during the clone or in an existing clone. `git clone --sparse` starts with "only files in the toplevel directory initially being present." `git sparse-checkout set` then names the directories to populate, `add` adds more, `list` shows the current directories and `disable` restores all files.

```bash
# Illustrative: <url> is your repository's address.
git clone --sparse <url> platform-repo
cd platform-repo
git sparse-checkout set services/payment-gateway
git sparse-checkout add services/user-auth
git sparse-checkout list
git sparse-checkout disable
```

The Git 2.56.1 manual calls `git sparse-checkout init` a "Deprecated command that behaves like `set` with no specified paths."

Other commands also change their behaviour inside a sparse checkout. The manual names two: "switching branches will not update paths outside the sparse-checkout directories/patterns, and `git commit -a` will not record paths outside the sparse-checkout directories/patterns as deleted."

**Pause and predict:** Your sparse checkout contains only `services/payment-gateway`. A teammate's commit that changed `services/inventory-api` arrives when you pull. You then edit a file in your cone and run `git commit -a -m "update"`. Does your commit undo or delete the teammate's change?

<details>
<summary>Check your prediction</summary>

No. Your commit starts from the current commit, which already contains the teammate's change. `git commit -a` records your modified tracked files, and the manual says it does not record paths outside the sparse checkout as deleted, so the hidden files keep their committed content.

</details>

**Lesson advice.** Keep to `git sparse-checkout set` and `add` with directory names, and widen the cone or run `disable` before a change that edits paths outside it. The manual recommends cone mode, which the `set` and `add` subcommands use by default.

## Core Content: Shallow and Partial Clones

Sparse checkout limits the working tree, not the download. Git's partial clone design notes say that during clone and fetch operations "Git downloads the complete contents and history of the repository." Two clone options reduce the download in different ways.

A shallow clone truncates history. `git clone --depth=<depth>` creates "a 'shallow' clone with a history truncated to the specified number of commits," and it "Implies `--single-branch`" unless you pass `--no-single-branch`. `--shallow-since=<date>` truncates by date instead. Git's glossary describes the result as "an incomplete history" in which Git is told "to pretend that these commits do not have the parents." Commands that read older history, such as `git blame` or a merge-base computation, therefore see only the fetched commits. If the source repository is complete, `git fetch --unshallow` converts a shallow repository into a complete one later.

```bash
# Illustrative: fetch only the newest commit of the default branch.
git clone --depth=1 <url> ci-checkout
```

A partial clone keeps all commits but leaves some objects out. `git clone --filter=blob:none` "will filter out all blobs (file contents) until needed by Git." The form `--filter=tree:<depth>` omits all blobs and trees whose depth from the root tree is at least `<depth>`, so `--filter=tree:0` omits every tree and blob until Git needs them. A checkout still needs the current files, so Git fetches the trees and blobs it needs during the checkout. Later commands that need other missing objects, such as a diff against an old commit, fetch them on demand from the remote. Git's partial clone design notes state the consequence: "Use of partial clone requires that the user be online and the origin remote or other promisor remotes be available for on-demand fetching of missing objects."

```mermaid
graph TD
    A[Full clone] -->|All commits, trees and blobs| B(.git database)
    D[Shallow clone, --depth=1] -->|Newest commit with its trees and blobs| E(.git database)
    G[Blobless partial clone] -->|All commits and trees| H(.git database)
    H -.->|Fetch on demand| I(Blobs a command needs)
```

```bash
# Illustrative: all commits and trees, file contents when needed.
git clone --filter=blob:none <url> ci-checkout
# Illustrative: all commits; trees and file contents when needed.
git clone --filter=tree:0 <url> ci-checkout
```

The server must support filtering. A Git server allows it with `uploadpack.allowFilter`. When a server does not support filtering, the Git client prints the warning `filtering not recognized by server, ignoring` and the fetch continues without the filter. A plain local path is a special case: `git clone` then copies the repository directly and prints `warning: --depth is ignored in local clones; use file:// instead.`, and the same warning for `--filter`. The exercise uses a `file://` URL for that reason.

**Pause and predict:** You run `git clone --filter=blob:none`, check out the default branch, then run `git diff HEAD~5 -- some/path` on a file that changed five commits ago. What does the local repository already have, and what might it still need?

<details>
<summary>Check your prediction</summary>

It has every commit and tree, so Git can find the version of the path at `HEAD~5`, and it has the blobs of the checked-out files. If the clone lacks that older version's blob, Git fetches it from the remote before showing the diff. Partial clone requires that remote to be available for that fetch, so a job that needs the missing blob must still be able to reach the remote after the clone.

</details>

Partial clone and sparse checkout combine well because they limit different things. The clone filter decides which objects are downloaded up front, and sparse checkout decides which paths are written to the working tree. `git clone --filter=blob:none --sparse <url>` downloads commits and trees, then checks out only the top-level files, so the checkouts that follow request blobs only for the files your cone includes.

**Lesson advice.** Choose a clone shape per job by the history the job reads. A job that inspects only the current files can try `--filter=blob:none` or `--filter=tree:0`. A job that reads history needs the commits, so prefer a blobless clone to `--depth=1`, and check whether it fetches many old blobs. Record the choice next to the job's configuration so the next change to the job revisits it.

**Pause and predict:** A security scanner compares access rules across the last six months of history. Which clone shape would you test first, and what would it still fetch from the remote during the scan?

<details>
<summary>Check your prediction</summary>

A depth-one shallow clone lacks the history the scanner reads. A blobless partial clone keeps all commits and trees and fetches old file contents on demand when the scanner reads them.

</details>

## Core Content: Git LFS for Large Binary Files

Git stores every committed version of a file as a blob, and a full clone transfers the blobs of every commit it fetches. A packaged chart archive, a disk image or a database dump that changes several times leaves each committed version in history, even after a later commit deletes the file.

Git LFS (Large File Storage) is a command-line extension to Git with its own releases. This section follows its documentation at release v3.8.1. Its specification describes the idea: "instead of writing large blobs to a Git repository, only a pointer file is written." For a non-empty file, the pointer file is a short text file whose first line is the specification version, followed by the content's SHA-256 object ID and its size in bytes:

```text
version https://git-lfs.github.com/spec/v1
oid sha256:4d7a214614ab2935c943f9e0ff69d22eadbb8f32b1258daaa5e2ca24d17e2393
size 12345
```

The specification requires pointer files to be "less than 1024 bytes in size." Git LFS works through Git's filter mechanism. When you stage a matching non-empty file, the LFS clean filter stores the content locally under `.git/lfs/objects/` and gives Git the pointer to commit. When you push, the LFS pre-push hook uploads the content to the Git LFS server. When Git checks out a pointer, the smudge filter writes the real content to the working tree, downloading it from the server if it is not stored locally.

```mermaid
flowchart TD
    subgraph WT [Your working tree]
        A2["chart-0.1.0.tgz <br> real content"]
    end

    subgraph DB [Your repository]
        B2["Blob: pointer file<br>version, oid, size"]
        L["Local LFS object store<br>real content"]
    end

    subgraph RS [Remote]
        C1["Git remote<br>stores the pointer"]
        C2["LFS server<br>stores the content"]
    end

    A2 -->|git add: clean filter| B2
    A2 -->|git add: clean filter| L
    B2 -->|git push| C1
    L -.->|pre-push hook uploads| C2
```

`git lfs install` sets up the "lfs" clean and smudge filters in your global Git configuration and installs a pre-push hook in the current repository. With `--local`, it sets the filters in the repository's own configuration instead. `git lfs track` writes a pattern to `.gitattributes`:

```bash
# Illustrative: run inside a repository.
git lfs install
git lfs track "*.tgz"
git add .gitattributes
git commit -m "Track chart archives with Git LFS"
```

For the pattern `*.tgz`, the line Git LFS writes is `*.tgz filter=lfs diff=lfs merge=lfs -text`. The gitattributes manual says attributes "of interest to all users" belong in committed `.gitattributes` files. In a clone where no attributes file sets `filter=lfs` for a path, `git add` stores that file as an ordinary blob. To get the real content, a clone needs a Git LFS client, typically the `git-lfs` command-line tool. A checkout without one can leave the pointer text in place of the file, or fail if the configuration marks the `lfs` filter as required.

A tracking rule applies to files you add from then on. Versions committed earlier stay in history as ordinary blobs. `git lfs migrate import` converts them by rewriting history; the git-lfs manual calls the `import` and `export` modes "generally 'destructive' in the sense that they rewrite your Git history, changing commits and generating new commit SHAs." By default it works only on the checked-out branch and only on files added in commits that do not exist on any remote, so for history you have already pushed, name the branches with `--include-ref` or pass `--everything`. Pass the file pattern with `--include`, such as `--include="*.tgz"`, so that only matching files are converted. It changes only your local repository, so you must force-push every rewritten branch afterwards.

**Pause and predict:** You run `git log -p` on a file tracked by Git LFS. What does the patch show?

<details>
<summary>Check your prediction</summary>

The pointer text. Git history contains the pointer file, so a change from one non-empty version to another shows up as a new `oid` line, and as a new `size` line only when the byte count changes too, not as a change to the binary content.

</details>

**Lesson advice.** Decide which file types go through LFS before the first one is committed, so that converting them later does not require rewriting history.

## Core Content: Submodules and Subtrees

Sometimes a repository needs files that another repository owns, such as shared definitions or a policy bundle. Git offers two ways to include them.

A submodule is a repository inside another repository. The parent records the submodule's URL and path in `.gitmodules` and records the exact commit it uses as an entry in its own tree. The submodule's files are not part of the parent's history. An ordinary clone of the parent does not populate the submodule. Cloning with `--recurse-submodules` populates it, and so does running `git submodule update --init` afterwards; adding `--recursive` also populates nested submodules. By default, `git submodule update` checks out the commit recorded in the parent on a detached `HEAD` in the submodule. If you commit inside a submodule, record that commit in the parent with `git add` and `git commit`, and then push only the parent, the parent's history refers to a submodule commit that no remote of the submodule has. With `push.recurseSubmodules` set to `check`, Git aborts such a push, and with `on-demand` it pushes the changed submodules as well, or aborts if it cannot.

```bash
# Illustrative: add a submodule, then populate one in a fresh clone.
git submodule add <url-of-shared-repo> vendor/shared
git submodule update --init --recursive
```

A subtree copies the other repository's files into a directory of the parent. `git subtree` is maintained in Git's `contrib/subtree` directory, apart from the commands that the main `git` manual lists. Its manual says "Subtrees allow subprojects to be included within a subdirectory of the main project, optionally including the subproject's entire history." With `--squash`, `git subtree add` imports "only a single commit from the subproject, rather than its entire history." An ordinary clone of the parent contains the files, because they are part of its tree. `git subtree pull` and `git subtree push` move changes between the two repositories.

```bash
# Illustrative: import another repository's main branch as a subdirectory.
git subtree add --prefix=vendor/shared --squash <url-of-shared-repo> main
```

| Feature | Submodules | Subtrees |
| :--- | :--- | :--- |
| **What the parent stores** | The submodule's URL in `.gitmodules` and one commit ID in its tree | The files themselves, in its own tree |
| **After an ordinary clone** | Not populated; `git submodule update --init` populates it | Files present |
| **History** | Separate repositories | Imported into the parent, optionally squashed to one commit |
| **Sending changes back** | Commit and push inside the submodule, then update the parent | `git subtree push` |

**Pause and predict:** Your team includes a small shared policy bundle that changes weekly and a large vendor repository that changes quarterly. Which mechanism would you choose for each, and what would your clone instructions need to say?

<details>
<summary>Check your prediction</summary>

**Lesson advice.** A subtree suits the small bundle if every clone should contain it and the parent can carry its files. A submodule suits the large vendor repository if you want to keep its files out of the parent, but then every clone and automated job that needs its files must populate it, for example with `git submodule update --init` or by cloning with `--recurse-submodules`.

</details>

**Lesson advice.** Whichever mechanism you choose, name an owner for updating it: someone who moves the submodule commit or pulls the subtree.

## Core Content: Maintenance and Performance

Git commands that add data, such as `git add` and `git fetch`, write new objects quickly and leave optimization for later. Over time a repository collects loose objects, many small packfiles and commit history that commands must walk.

`git gc` "Runs a number of housekeeping tasks within the current repository, such as compressing file revisions (to reduce disk space and increase performance), removing unreachable objects which may have been created from prior invocations of 'git add', packing refs, pruning reflog, rerere metadata or stale working trees." Its configuration `gc.writeCommitGraph` defaults to true, so a manual `git gc` also rewrites the commit-graph file. Common commands that create objects also run `git gc` automatically when the repository has grown substantially since the last maintenance. `git count-objects -v` shows the number of loose objects and packs before and after.

```bash
# Illustrative: inspect, collect garbage, inspect again.
git count-objects -v
git gc
git count-objects -v
```

`git gc --aggressive` throws away existing deltas and recomputes them. The manual warns: "It's probably not worth it to use this option on a given repository without running tailored performance benchmarks on it."

Git's design notes call the commit-graph file "a supplemental data structure that accelerates commit graph walks", and `core.commitGraph`, true by default, makes Git read it. Git walks the commit graph to list history and to compute merge bases, which `git status` uses, so the file helps commands such as `git log --graph`. `git commit-graph write --reachable` writes one from the commits reachable from all refs, without the rest of `git gc`.

```bash
git commit-graph write --reachable
```

`git maintenance start` registers the repository in your global configuration and sets up background maintenance with the system scheduler. The manual's example of the schedule it writes for cron runs `git maintenance run` with `--schedule=hourly`, `--schedule=daily` and `--schedule=weekly` on each repository listed in `maintenance.repo`. When no strategy is configured, it sets `maintenance.strategy` to `incremental`, whose schedule the manual lists as `commit-graph` and `prefetch` hourly, `loose-objects` and `incremental-repack` daily, and `gc` disabled. The `prefetch` task runs `git fetch` for each remote that `remote.<name>.skipFetchAll` does not exclude, with the fetched refs placed under `refs/prefetch/`, so it downloads new objects without moving your remote-tracking branches.

```bash
# Illustrative: run in a long-lived clone you use every day.
git maintenance start
```

**Pause and predict:** A long-lived clone has tens of thousands of loose objects and no commit-graph file. What does one `git gc` change, and is a separate `git commit-graph write --reachable` still needed?

<details>
<summary>Check your prediction</summary>

`git gc` packs the loose objects and, because `gc.writeCommitGraph` defaults to true, also writes the commit-graph. A separate commit-graph write is not needed after it.

</details>

**Lesson advice.** Name the slow command before choosing a fix. A slow `git status` in a huge working tree points at sparse checkout, a slow history walk at the commit-graph, a slow automated checkout at the clone shape, and a slow first checkout of binary files at LFS downloads.

## Decision Framework

**Lesson advice.** Start with the weight you can measure, try one change on one repository or job, and measure again before rolling it out.

| What is slow or large | First tool to try | Watch for |
| :--- | :--- | :--- |
| Too many files in the working tree | Cone-mode sparse checkout | Changes that need paths outside the cone |
| An automated job that reads only current files | `--filter=blob:none` or `--filter=tree:0` | Server support for filters, on-demand fetches later in the job |
| An automated job that reads history | Blobless partial clone, not `--depth=1` | How many old blobs the job fetches |
| Large binary files that change | Git LFS | A Git LFS client on every clone and runner that needs the content, existing history |
| Files owned by another repository | Submodule to keep them separate, subtree to include them in every clone | Recursive updates for submodules, an owner for subtree pulls |
| A slow long-lived clone | `git gc`, then `git maintenance start` | Measure the slow command before and after |

## Did You Know?

* **Depth implies one branch:** `git clone --depth` implies `--single-branch` unless you pass `--no-single-branch`, so by default a `--depth` clone fetches the history of one branch.
* **Pointer size limit:** The Git LFS specification requires pointer files to be less than 1024 bytes, including any extension lines.
* **Missing blobs are visible:** in a blobless partial clone, which has every commit and tree, `git rev-list --objects --missing=print HEAD` prints each blob reachable from `HEAD` that is not downloaded yet with a leading `?`. The exercise counts those lines.

## Common Mistakes

| Mistake | What goes wrong | Lesson advice |
| :--- | :--- | :--- |
| Adding `git lfs track` after archives are already pushed | Earlier versions stay in history as ordinary blobs. | Agree on a plan and make sure every branch to convert exists as a local branch, because `git lfs migrate import --everything` updates only local refs. Run `git lfs migrate import --everything --include="*.tgz"`, check the result, force-push every rewritten branch and tell everyone that the history changed. |
| Recording a new submodule commit in the parent and pushing only the parent | The parent's history refers to a submodule commit that no remote of the submodule has. | Set `push.recurseSubmodules` to `check` or `on-demand`. |
| Using `--depth=1` for a job that reads history | History older than the depth is missing, so blame and merge-base results see only the fetched commits. | Use a blobless partial clone and measure its fetches. |
| Writing non-cone patterns into the sparse-checkout file | Pattern matching scales with patterns times paths. | Use `git sparse-checkout set` and `add` with directories. |
| Treating sparse checkout as access control | The clone holds every path's history. | Keep files that a reader must not see out of every repository that reader can clone. |
| Keeping `.gitattributes` local | Other clones that have no `filter=lfs` rule for those paths add matching files as ordinary blobs. | Commit `.gitattributes` with or before the first matching file. |
| Cloning a local path with `--depth` or `--filter` | Git ignores both options and warns. | Use a `file://` URL. |

## Quiz

<details><summary>Question 1: A job lints every YAML file under manifests/ at the current commit. It reads no history and builds nothing. Which clone shape would you test first, and what would you check?</summary>

Answer: A partial clone with `--filter=tree:0` or `--filter=blob:none` fits, because the job reads only the checked-out files. Adding `--sparse` and then `git sparse-checkout set manifests` means the checkout requests blobs only for that directory and the top-level files. The filter works only if the server supports it; otherwise Git warns `filtering not recognized by server, ignoring`. A later step that needs missing objects fetches them from the remote during the job.

</details>

<details><summary>Question 2: You cloned a repository, and the directory vendor/shared exists but is empty. git status reports nothing to commit. What happened, and how do you fix it?</summary>

Answer: Check with `git submodule status`. If it shows the commit ID for `vendor/shared` prefixed with `-`, `vendor/shared` is a submodule that is not initialized. An ordinary clone does not populate submodules: populate it with `git submodule update --init --recursive`, or clone again with `--recurse-submodules`.

</details>

<details><summary>Question 3: Your sparse checkout contains only services/billing. You fetch and merge main, which changed services/auth. Is the change in your branch, and where is it?</summary>

Answer: Yes. The merge result contains the change, because sparse checkout limits only which files are written to your working tree, and `git ls-tree -r HEAD services/auth`, run from the top level, lists the committed files. The manual notes that a merge can still write paths outside the cone to do its work, for example to show you a conflict.

</details>

<details><summary>Question 4: A chart archive was committed normally six months ago and updated several times. Today the team adds git lfs track "*.tgz". Does a fresh full clone still download the earlier archive versions, and how would you convert them?</summary>

Answer: Yes. The rule affects files added from now on. The earlier versions stay in history as ordinary blobs, and a full clone transfers them. Converting them takes `git lfs migrate import --include="*.tgz"` with `--everything` or `--include-ref`: `--include` limits the conversion to the archives, and the ref option is needed because by default the command skips commits that already exist on a remote. It rewrites history, so you then force-push the rewritten branches to your remotes, a step the manual says to take with care.

</details>

<details><summary>Question 5: A release job writes release notes from the commits between the previous release tag and the newest commit on main. The tag points to a commit far back in main's history. A teammate proposes --depth=1 because the checkout is slow. How do you respond?</summary>

Answer: **Lesson advice.** Decline it. A depth-one clone has only the newest commit, so it lacks the tagged commit and the other commits that the job lists. A blobless partial clone keeps every commit and clones tags by default, and listing commits and tags needs no old file contents, which a blobless clone fetches only on demand.

</details>

<details><summary>Question 6: A teammate proposes a weekly git gc --aggressive on every developer's long-lived clone to keep them fast. What does the gc manual say about --aggressive, and what would you propose instead?</summary>

Answer: `--aggressive` throws away existing deltas and recomputes them, which takes much more time, and the manual says it is "probably not worth it" without tailored performance benchmarks. **Lesson advice.** Propose `git maintenance start` instead: its background schedule updates the commit-graph and packs loose objects without anyone waiting on a full `git gc`.

</details>

## Hands-On Exercise

**Hypothetical scenario.** You join a team whose repository has twenty service directories. You check out only the two services you work on, compare clone shapes for an automated job, store a chart archive through Git LFS, include a shared repository as a submodule and clean up the local database. Every repository is local, so you need no network access or hosting account. The YAML files are practice text.

You need Bash, Git and Git LFS. The setup ends with `git lfs version`; if that command fails, install Git LFS and run the setup again in a new session.

### Setup

Open a fresh Bash session and run each block in that same session, in order. Stop if a command fails. The setup removes the session's aliases, clears Git's repository variables and the variables that change how `cd` and `git diff` behave, makes Git ignore your global and system settings and attribute files, and works in a new temporary directory. These changes last until you close the session. It creates `seed` with two commits, then `remote.git`, a bare copy that stands in for the server. Setting `uploadpack.allowFilter` to `true` lets `remote.git` serve filtered clones.

```bash
git_local_env=$(git rev-parse --local-env-vars) || exit
while IFS= read -r variable; do
  unset "$variable" || exit
done <<< "$git_local_env"
unalias -a
unset CDPATH GIT_EXTERNAL_DIFF GIT_DIFF_OPTS
export GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null GIT_ATTR_NOSYSTEM=1 LC_ALL=C
lab_parent=$(pwd -P) || exit
lab_root=$(mktemp -d) || exit
export XDG_CONFIG_HOME="$lab_root/xdg-config"
cd -- "$lab_root" || exit
git init -q -b main seed
git -C seed config user.name 'Lab Learner'
git -C seed config user.email learner@example.invalid
for i in {1..20}; do mkdir -p "seed/services/service-$i" && printf 'name: service-%s\nreplicas: 1\n' "$i" > "seed/services/service-$i/app.yaml"; done
printf '%s\n' 'Practice monorepo.' > seed/README.md
git -C seed add .
git -C seed commit -q -m 'Add twenty practice services'
printf '%s\n' 'name: service-7' 'replicas: 3' > seed/services/service-7/app.yaml
git -C seed commit -q -am 'Scale service-7 to three replicas'
git clone -q --bare seed remote.git
git -C remote.git config uploadpack.allowFilter true
git -C remote.git rev-list --count main
git lfs version
```

`git rev-list --count main` prints `2`, the number of commits, and `git lfs version` prints the installed Git LFS version.

### Task 1. Check out only your services

Your goal: clone `remote.git` into `mono` with only the top-level files present, then populate `services/service-4` and `services/service-12`. Show that `services/service-7` is absent from the working tree but present in `HEAD`. Write your commands before you open the hint or solution.

<details>
<summary>Hint</summary>

Use `git clone --sparse`, then `git sparse-checkout set` with two directories. `git ls-tree -r --name-only HEAD <path>` lists committed files.

</details>

<details>
<summary>Solution for Task 1</summary>

```bash
git clone -q --sparse "$lab_root/remote.git" mono
cd -- "$lab_root/mono"
ls
git sparse-checkout set services/service-4 services/service-12
git sparse-checkout list
ls services
git ls-tree -r --name-only HEAD services/service-7
```

</details>

<details>
<summary>Check your result</summary>

The first `ls` shows only `README.md`. `git sparse-checkout list` prints `services/service-12` and `services/service-4`, and `ls services` prints `service-12` and `service-4`. `git ls-tree` prints `services/service-7/app.yaml`, a file that is in the commit but not in your working tree.

</details>

### Task 2. Compare a shallow and a partial clone

This block makes a shallow clone and a blobless partial clone, both through a `file://` URL. `--no-checkout` skips the checkout. In this blobless clone, `git rev-list --objects --missing=print HEAD` lists the objects reachable from `HEAD` and prints each missing blob with a leading `?`; `grep '^?'` keeps those lines and `wc -l` counts them. Predict the two commit counts and whether the partial clone can show the change to `service-7`.

```bash
cd -- "$lab_root"
git clone -q --depth=1 "file://$lab_root/remote.git" shallow
git -C shallow rev-list --count HEAD
git clone -q --filter=blob:none --no-checkout "file://$lab_root/remote.git" partial
git -C partial rev-list --count HEAD
git -C partial rev-list --objects --missing=print HEAD | grep '^?' | wc -l
git -C shallow rev-parse --verify -q 'HEAD~1' || echo 'shallow: no HEAD~1'
```

<details>
<summary>Check your prediction</summary>

The shallow clone counts `1` commit and the partial clone `2`. The `rev-list` pipeline counts the objects the partial clone has not downloaded: `22`, one blob for each of the 21 files in the newest commit and one for the older version of `service-7`. The last command prints `shallow: no HEAD~1`, because the shallow clone has no `HEAD~1`.

</details>

Your goal: check out `main` in `partial`, show the diff of `services/service-7/app.yaml` between the two commits, and count the missing objects after each step.

<details>
<summary>Hint</summary>

`git checkout main` fetches the blobs of the current files. `git diff HEAD~1 HEAD -- <path>` needs the older blob too. Reuse the counting command.

</details>

<details>
<summary>Solution for Task 2</summary>

```bash
git -C partial checkout -q main
git -C partial rev-list --objects --missing=print HEAD | grep '^?' | wc -l
git -C partial diff HEAD~1 HEAD -- services/service-7/app.yaml
git -C partial rev-list --objects --missing=print HEAD | grep '^?' | wc -l
```

</details>

<details>
<summary>Check your result</summary>

After the checkout one object is missing, the older blob of `service-7`. The diff replaces `replicas: 1` with `replicas: 3`, and Git fetches the older blob from `remote.git` to show it, so the last count is `0`. The shallow clone, which has no `HEAD~1`, cannot show this diff.

</details>

### Task 3. Store a chart archive through Git LFS

Your goal: in `mono`, set up Git LFS for this repository only, track `*.tgz`, create a gzip archive `services/service-4/charts/service-4-0.1.0.tgz` that contains `app.yaml`, and commit the archive with `.gitattributes`. Then show what Git stored for the archive.

<details>
<summary>Hint</summary>

`git lfs install --local` configures only this repository. `tar -czf <archive> -C <dir> <file>` creates a gzip archive. `git cat-file -p HEAD:<path>` prints the stored blob.

</details>

<details>
<summary>Solution for Task 3</summary>

```bash
cd -- "$lab_root/mono"
git config user.name 'Lab Learner'
git config user.email learner@example.invalid
git lfs install --local
git lfs track '*.tgz'
cat .gitattributes
mkdir -p services/service-4/charts
tar -czf services/service-4/charts/service-4-0.1.0.tgz -C services/service-4 app.yaml
git add .gitattributes services/service-4/charts/service-4-0.1.0.tgz
git commit -q -m 'Store chart archives through Git LFS'
git cat-file -p HEAD:services/service-4/charts/service-4-0.1.0.tgz
git lfs ls-files
git status --short
```

</details>

<details>
<summary>Check your result</summary>

`.gitattributes` contains `*.tgz filter=lfs diff=lfs merge=lfs -text`. `git cat-file` prints a pointer: a `version https://git-lfs.github.com/spec/v1` line, an `oid sha256:` line and a `size` line. `git lfs ls-files` lists the archive with `*` after the object ID, which marks a full object rather than a pointer. `git status --short` prints nothing.

</details>

### Task 4. Populate a submodule

This block creates a `shared` repository with one policy file and an `app` repository. Git's default policy for the `file` protocol, which covers local paths, is `user`: it keeps commands that clone or fetch without user input, such as submodule initialization, from using that protocol. The commands that add or update a submodule here therefore allow it for that one command with `-c protocol.file.allow=always`.

```bash
cd -- "$lab_root"
git init -q -b main shared
git -C shared config user.name 'Lab Learner'
git -C shared config user.email learner@example.invalid
printf '%s\n' 'require-labels: true' > shared/policy.yaml
git -C shared add policy.yaml
git -C shared commit -q -m 'Add shared policy'
git init -q -b main app
git -C app config user.name 'Lab Learner'
git -C app config user.email learner@example.invalid
git -C app -c protocol.file.allow=always submodule add -q "$lab_root/shared" vendor/shared
git -C app commit -q -m 'Include the shared policy as a submodule'
```

Your goal: clone `app` into `app-copy`, show that `vendor/shared` is empty, then populate it. Predict what the clone contains first.

<details>
<summary>Hint</summary>

`ls -A` also lists hidden entries, except `.` and `..`. `git submodule update --init` populates the submodule; add the same `-c` option.

</details>

<details>
<summary>Solution for Task 4</summary>

```bash
git clone -q app app-copy
ls -A app-copy/vendor/shared | wc -l
git -C app-copy -c protocol.file.allow=always submodule update --init
ls app-copy/vendor/shared
```

</details>

<details>
<summary>Check your result</summary>

The first `ls -A` lists no entries, so `wc -l` prints `0`: the clone has the directory but not the submodule's files. After `git submodule update --init`, `ls` shows `policy.yaml`.

</details>

### Task 5. Include the policy as a subtree

Your goal: create an `app-subtree` repository with one commit, import the `main` branch of `shared` into `vendor/shared` as a subtree squashed to one commit, then clone `app-subtree` into `app-subtree-copy` and show that the clone already contains `policy.yaml`. Predict how many commits `app-subtree` has afterwards.

<details>
<summary>Hint</summary>

`git commit --allow-empty` makes a first commit without files. Write `git subtree add` as the subtree manual's example does: `--prefix` and `--squash` first, then the repository and the branch.

</details>

<details>
<summary>Solution for Task 5</summary>

```bash
cd -- "$lab_root"
git init -q -b main app-subtree
git -C app-subtree config user.name 'Lab Learner'
git -C app-subtree config user.email learner@example.invalid
git -C app-subtree commit -q --allow-empty -m 'Start the application'
git -C app-subtree subtree add --prefix=vendor/shared --squash "$lab_root/shared" main
git clone -q app-subtree app-subtree-copy
ls app-subtree-copy/vendor/shared
git -C app-subtree rev-list --count HEAD
```

</details>

<details>
<summary>Check your result</summary>

`ls` shows `policy.yaml` in the clone with no submodule command. The commit count is `3`: your first commit, the squashed commit holding the content of `shared` and the merge commit that joins it to your history.

</details>

### Task 6. Clean up the local database

Your goal: in `seed`, show the counts of loose objects and packs, run `git gc`, show the counts again and confirm that a commit-graph file exists.

<details>
<summary>Hint</summary>

`git count-objects -v` prints `count` for loose objects and `packs` for packfiles. Look for `.git/objects/info/commit-graph`.

</details>

<details>
<summary>Solution for Task 6</summary>

```bash
git -C "$lab_root/seed" count-objects -v
git -C "$lab_root/seed" gc --quiet && echo 'gc finished'
git -C "$lab_root/seed" count-objects -v
test -f "$lab_root/seed/.git/objects/info/commit-graph" && echo 'commit-graph present'
```

</details>

<details>
<summary>Check your result</summary>

Before `git gc`, `count` is greater than zero. After it, `count` is `0`, `packs` is `1` and the last line prints `commit-graph present`.

</details>

### Cleanup

This block returns to the directory where you started and removes the practice directory.

```bash
cd -- "$lab_parent" && rm -rf -- "$lab_root"
test ! -e "$lab_root" && echo 'practice directory removed'
```

### Transfer challenge

Pick a repository you work in. Write down the slowest Git command you run there, which weight it stresses and the one change you would test first.

<details>
<summary>Self-check</summary>

Your answer names a command, one weight (working tree, history depth, old file contents, large binaries or the local database) and a tool that addresses that weight, with a measurement before and after.

</details>

### Success Criteria

- [ ] `ls services` in `mono` shows exactly `service-12` and `service-4`, and `git ls-tree` still lists `services/service-7/app.yaml`.
- [ ] The shallow clone counts one commit and the partial clone two, and the missing-object count goes from 22 to 1 to 0.
- [ ] `.gitattributes` contains `*.tgz filter=lfs diff=lfs merge=lfs -text`, and `git cat-file` shows a pointer for the archive.
- [ ] `vendor/shared` in `app-copy` is empty after the clone and contains `policy.yaml` after `git submodule update --init`.
- [ ] `vendor/shared` in `app-subtree-copy` contains `policy.yaml` right after the clone, and `app-subtree` has three commits.
- [ ] `git count-objects -v` in `seed` shows `count: 0` after `git gc`, and the commit-graph file exists.
- [ ] You can explain why sparse checkout limits the working tree but not the repository's history.

## Sources

- [Git 2.56.1: sparse-checkout](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-sparse-checkout.adoc)
- [Git 2.56.1: clone](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-clone.adoc)
- [Git 2.56.1: partial clone design notes](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/technical/partial-clone.adoc)
- [Git 2.56.1: object filters in rev-list options](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/rev-list-options.adoc)
- [Git 2.56.1: submodule](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-submodule.adoc)
- [Git 2.56.1: subtree (contrib)](https://raw.githubusercontent.com/git/git/v2.56.1/contrib/subtree/git-subtree.adoc)
- [Git 2.56.1: gc](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-gc.adoc)
- [Git 2.56.1: commit-graph](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-commit-graph.adoc)
- [Git 2.56.1: maintenance](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-maintenance.adoc)
- [Git LFS v3.8.1: specification](https://raw.githubusercontent.com/git-lfs/git-lfs/v3.8.1/docs/spec.md)
- [Git LFS v3.8.1: track](https://raw.githubusercontent.com/git-lfs/git-lfs/v3.8.1/docs/man/git-lfs-track.adoc)
- [Git LFS v3.8.1: migrate](https://raw.githubusercontent.com/git-lfs/git-lfs/v3.8.1/docs/man/git-lfs-migrate.adoc)

## Next Module

[Module 9: Automation and Customization — Hooks and Rerere](../module-9-hooks-rerere/)
