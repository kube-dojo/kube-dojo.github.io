---
title: "Module 2: The Art of the Branch — Advanced Merging"
sidebar:
  order: 2
description: "Mastering Git merge strategies, conflict resolution, and branching models for Kubernetes infrastructure."
prerequisites: ["Module 1 (Git Internals)"]
nextModule: "[Module 3: History as a Choice — Interactive Rebasing](../module-3-interactive-rebasing/)"
revision_pending: false
---

> **Complexity**: `[MEDIUM]`
>
> **Planning estimate**: 100–130 minutes for reading and practice; this estimate has not been measured.
>
> **Prerequisites**: Module 1, Git Internals. This module assumes you can read a commit graph, create branches, and commit small changes, but it does not assume you have already handled a production-grade Kubernetes merge conflict under pressure.

---

## What You'll Be Able to Do

- **Diagnose** a merge conflict by identifying the merge base, each side's change and the unmerged index stages.
- **Choose and explain** fast-forward, three-way and octopus merges for a given history.
- **Resolve** a conflict that spans more than one manifest file, then validate the result's schema and the references between the files.
- **Evaluate** GitFlow, GitHub flow and trunk-based development against a platform team's release cadence, supported versions and validation needs.
- **Audit** a completed merge with parent-specific and remerge diffs, and explain how the installed Git version affects strategy names.

## Why This Module Matters

For Kubernetes platform work, merging is more than a repository housekeeping task because the merged text can become the desired state that deployment automation such as Argo CD syncs to a cluster and that Kubernetes controllers then reconcile. A merge that completes without conflicts can still leave a Deployment selector that no longer matches its Pod labels, or a Deployment that references a Secret the Kustomization no longer generates. This module treats merging as an operational design skill: you will inspect graph shape, choose an integration method, resolve conflicts by synthesizing intent, and validate that the resulting manifests still describe a coherent system.

## Core Content

### The Geometry of Integration: Fast-Forward vs. Three-Way Merges

Git uses the commit graph to identify the histories and merge base, then attempts to combine their changes.

**Version note:** the Git strategy, configuration and source links in this lesson point at commit `a018953`, which the `v2.56.0` release tag names. **Lesson advice.** Record your own `git --version` before comparing strategy names.

#### The Fast-Forward Merge

Imagine you are laying bricks to build a straight wall. You stop to take a break. While you are resting, a colleague continues laying bricks starting exactly where you left off, continuing in the exact same straight line. When you return, integrating their new work into your view of the wall requires no complex decisions or architectural changes; you simply walk to the end of their newly laid bricks and consider that the new end of the wall. The analogy stops at the pointer: Git does not copy or rebuild any commits.

This model describes a **fast-forward merge**. It is possible when the current branch tip is an ancestor of the incoming tip. Git moves your current branch pointer forward to the incoming commit, and no merge commit is created.

```bash
git checkout main
git merge --ff-only feature/add-metadata
```

When a fast-forward is possible but you want a merge commit to retain branch context, use `git merge --no-ff`. Divergent histories already need a merge commit. If the incoming tip is already an ancestor of the current tip, Git reports that it is already up to date; `--no-ff` does not create a redundant merge. `git merge --ff-only` permits a fast-forward or an already-up-to-date no-op and refuses a divergent history. Merging an annotated tag that is not stored under `refs/tags/` also suppresses fast-forward by default; to fast-forward to a tagged commit instead, pass `--ff-only` or unwrap the tag with `<tag>^0` (for example, `git merge v1.2.3^0`).

**Lesson advice.** In automation, use `--ff-only` as a guardrail rather than a style preference. If a pipeline expects a deployment branch to stay an ancestor of a reviewed release branch, treat a refused fast-forward as a stop: find out why the merge was refused, for example because the branches have diverged, and make a deliberate integration decision instead of letting automation create a merge commit.

**Pause and predict:** `main` has not moved since `feature/add-metadata` branched from it. Sketch the graph you expect `git log --oneline --graph` to print after the merge above, and mark where each branch name points. Will there be a fork and a merge commit?

<details>
<summary>Check your prediction</summary>

`main` moves to the tip of `feature/add-metadata`, and Git creates no merge commit. The merge adds no fork or join to the graph, and both branch names point at the same commit.

</details>

#### The Three-Way Merge

While your colleague was extending the brick wall, you started building a completely parallel wall right next to it. Now, you need to connect them. A **three-way merge** happens when the history has diverged: both the current branch and the incoming branch share a common ancestor, and both have advanced independently since that point.

```mermaid
gitGraph
   commit id: "D"
   commit id: "E"
   branch feature/rbac
   checkout main
   commit id: "A"
   commit id: "B"
   commit id: "C"
   checkout feature/rbac
   commit id: "F"
   commit id: "G"
   checkout main
   merge feature/rbac id: "H (merge commit)"
```

In this example Git compares the common ancestor `E` with each tip, `C` and `G`, and combines the changes. If the changes can be merged cleanly, the result records a merge commit with both tips as parents.

**Pause and predict:** Both `main` and `feature/rbac` changed the same `subjects` list in a RoleBinding manifest, each adding a different user at the same place. Write down whether you expect Git to combine them or stop, and what would change your answer.

<details>
<summary>Check your prediction</summary>

Different changes to the same lines produce a conflict, so expect Git to stop and ask you to choose. Had both branches added the same user identically, Git would take that change once without a conflict.

</details>

The table summarizes the per-file outcomes from the comparison with the base.

| Change Type | Branch A (main) vs Base | Branch B (feature) vs Base | Git's Action during Merge |
| :--- | :--- | :--- | :--- |
| File added | Not present | Added | File is added |
| File modified | Unchanged | Modified | Modification applied |
| File deleted | Deleted | Unchanged | File remains deleted |
| File modified | Modified (Line 10) | Modified (Line 50) | Often both apply; inspect the result |
| File modified | Different change (Line 20) | Different change (Line 20) | Conflict; identical changes merge |

When Git stops on a text conflict, it can write markers into the file. With `merge.conflictStyle` set to `diff3`, the block also shows the base version. The labels after the markers name the sides.

```text
<<<<<<< HEAD
  FEATURE_MODE: "strict"
||||||| base
  FEATURE_MODE: "standard"
=======
  FEATURE_MODE: "burst"
>>>>>>> feature/scale-api
```

The lines between `<<<<<<<` and `|||||||` are the current side, the lines up to `=======` are the base, and the lines up to `>>>>>>>` are the incoming side. The default `merge` style omits the base section.

### Merge Bases, Strategies, and Git's Internal Engines

Git identifies best common ancestors as merge bases. Start with the following command:

```bash
git merge-base main feature/ingress-update
```

Without `--all`, `git merge-base` prints one best common ancestor. A history with criss-cross merges, where each branch has merged the other, can have more than one best common ancestor, and none is better than the others. Use `git merge-base --all` to list them all. The default strategy, `ort`, can merge several common ancestors into a temporary reference tree before the three-way merge, so the single commit `git merge-base` prints is not necessarily the strategy's reference tree. See [git-merge-base](https://git-scm.com/docs/git-merge-base) for a criss-cross example.

**Pause and predict:** Look at the following branch topology. If you are on `main` and run `git merge feature/cache`, which commit is the merge base? Write down the commit letter and both ancestry paths that lead to it.

```mermaid
gitGraph
   commit id: "A"
   commit id: "B"
   branch feature/db
   checkout main
   commit id: "C"
   commit id: "D"
   checkout feature/db
   commit id: "E"
   commit id: "F"
   branch feature/cache
   checkout feature/cache
   commit id: "G"
   commit id: "H"
```

<details>
<summary>Check your prediction</summary>

The merge base is commit `B`. Trace backwards from `main` (commit D) and `feature/cache` (commit H) until their paths intersect. They first meet at `B`, making it the common ancestor used for the three-way merge.

</details>

A merge strategy governs how Git combines the changes. Git provides `ort`, `recursive`, `resolve`, `octopus`, `ours`, and `subtree`.

The [Git merge documentation](https://git-scm.com/docs/git-merge) specifies `ort` as the default strategy when merging a single head and `octopus` for multiple heads, unless a strategy is chosen explicitly. `ort` uses the histogram diff algorithm by default for merge comparisons. `recursive` was a separate implementation through Git 2.49; starting with 2.50, the name is a synonym for `ort`. **Lesson advice.** Check the installed version before comparing strategy behavior, and do not infer a speed or accuracy ranking from the strategy name.

The `resolve` strategy does not handle file renames; `ort` can detect them. `git merge -s ours` records the current tree as the result of the entire merge. In contrast, `git merge -X ours` favors the current side for conflicting hunks while retaining non-conflicting changes from both sides. **Lesson advice.** Review the resulting tree in either case.

#### The Resolution Process

This workflow covers a text conflict that Git leaves with conflict markers. In a modify/delete conflict, Git instead leaves the modified side's version of the file in the working tree, without inline markers.

1. **Identify the Conflict:** Git stops the merge and marks the files as conflicted in the index. Run `git status` to see the list of files that need attention.
2. **Locate the Markers:** For a text conflict, inspect `<<<<<<<`, `=======`, and `>>>>>>>` in the file. For markerless conflicts, use `git status` and `git ls-files -u` to inspect the unmerged paths and stages.
3. **Analyze the Divergence (lesson advice):** Read the lines within the markers. Work out what the `HEAD` version was trying to accomplish and what the incoming branch was attempting to do.
4. **Synthesize the Intent (lesson advice):** Remove the markers and edit the file to preserve the intended changes.
5. **Record the Resolution:** Run `git add <file>` to stage the resolved file, check for remaining unmerged paths, and use `git commit` to record the merge.

### Conflict Resolution in Infrastructure-as-Code: Multi-File Complexity

In a three-way conflict, the index can hold stage 1 (base), stage 2 (current side), and stage 3 (incoming side) for a path; inspect them with `git ls-files -u`. The `ort` strategy also records the tree it initially wrote to the working tree as `AUTO_MERGE`. While you resolve, `git diff AUTO_MERGE` shows the edits you have made since then.

**Worked diagnosis:** Suppose `deployment.yaml` has a text conflict during a two-parent merge. Start with `git status --short`: a `UU` entry means both sides modified the path and Git has not recorded a resolution. Then run `git ls-files -u -- deployment.yaml` to list the unmerged index entries. The stage numbers identify the base and each side, while the object IDs identify the stored file versions.

For a path with all three stages, `git show :1:deployment.yaml` prints the base, `git show :2:deployment.yaml` prints the current side, and `git show :3:deployment.yaml` prints the incoming side. These are whole-file versions, not isolated conflicting lines. **Lesson advice.** Compare each side against the base to understand what changed. For example, the base might request two replicas, the current side three, and the incoming side five.

Not every conflict has all three entries: an add/add conflict has no base for that path, and a delete/modify conflict lacks the deleted side. Choosing `git checkout --ours -- deployment.yaml` selects the entire current-side file, which can discard unrelated incoming edits as well as the disputed hunk. **Lesson advice.** Check `git ls-files -u` before trying to show a stage, and resolve by editing the file deliberately and inspecting the resulting diff rather than taking one side's whole file.

After resolving, `git add deployment.yaml` replaces its unmerged entries with the staged result; rerun `git ls-files -u` to check whether any paths remain unmerged.

The Git merge manual discourages running `git merge` with non-trivial uncommitted changes. If a merge is in progress, `git merge --abort` attempts to reconstruct the pre-merge state; uncommitted changes present when the merge started can make that reconstruction impossible in some cases.

Hypothetical scenario: two teams change the same cache service. The fragments below are illustrative, not complete runnable resources. The image references use a placeholder `example.com` registry, and the password is a dummy value shown in plaintext. **Lesson advice.** Do not store real secrets this way.

`feature/cache-ha` changes `deployment.yaml`:

```yaml
spec:
  replicas: 3
  template:
    spec:
      containers:
      - name: cache
        image: registry.example.com/cache:2.1-hardened
```

and `kustomization.yaml`:

```yaml
resources:
- deployment.yaml
labels:
- pairs:
    high-availability: "true"
  includeTemplates: true
```

`feature/cache-auth` changes the same region of `deployment.yaml`:

```yaml
spec:
  replicas: 1
  template:
    spec:
      containers:
      - name: cache
        image: registry.example.com/cache:2.1
        env:
        - name: CACHE_PASSWORD
          valueFrom:
            secretKeyRef:
              name: cache-secret
              key: password
```

and of `kustomization.yaml`:

```yaml
resources:
- deployment.yaml
secretGenerator:
- name: cache-secret
  literals:
  - password=supersecret
```

When both files conflict, Git lists each one. This output is illustrative; the fragments above do not create the branches or their base:

```text
Auto-merging deployment.yaml
CONFLICT (content): Merge conflict in deployment.yaml
Auto-merging kustomization.yaml
CONFLICT (content): Merge conflict in kustomization.yaml
Automatic merge failed; fix conflicts and then commit the result.
```

In this illustration the teams want three replicas, the hardened image, and the Secret reference together with its generator. The `feature/cache-ha` [`labels` entry](https://kubectl.docs.kubernetes.io/references/kustomize/kustomization/labels/) adds `high-availability: "true"` to object metadata and, through `includeTemplates: true`, to the Pod template; it leaves selectors alone because `includeSelectors` is off by default. Older Kustomizations write such labels with [`commonLabels`, deprecated since Kustomize v5.0.0](https://kubectl.docs.kubernetes.io/references/kustomize/kustomization/commonlabels/), which also adds them to selectors. A Deployment's label selector is immutable in `apps/v1`, so a selector change can make an update fail. **Lesson advice.** When you resolve a conflict in such a file, inspect the rendered selectors and Pod labels.

Illustrative combined `deployment.yaml` fragment:

```yaml
spec:
  replicas: 3
  template:
    spec:
      containers:
      - name: cache
        image: registry.example.com/cache:2.1-hardened
        env:
        - name: CACHE_PASSWORD
          valueFrom:
            secretKeyRef:
              name: cache-secret
              key: password
```

Illustrative combined `kustomization.yaml` fragment:

```yaml
resources:
- deployment.yaml
labels:
- pairs:
    high-availability: "true"
  includeTemplates: true
secretGenerator:
- name: cache-secret
  literals:
  - password=supersecret
```

By default, Kustomize appends a content hash suffix to generated Secret names and replaces a Deployment's reference to the generator's name with the generated name, so compare the rendered Secret name with the Deployment's reference rather than the names in these fragments. In the commands below, `kubectl kustomize` renders the manifests, `kubeconform` validates each object against the Kubernetes schema (with `-strict` disallowing unknown fields or duplicate keys), and `pipefail` makes a failed rendering stop the chain before `git add`. **Lesson advice.** For a complete repository, render and validate before staging; the commands below are illustrative:

```bash
(set -o pipefail; kubectl kustomize . | kubeconform -strict -kubernetes-version 1.37.0 -summary -) &&
  git add deployment.yaml kustomization.yaml &&
  git commit -m "Merge cache-auth, keeping replicas, hardened image and Secret reference"
```

Hypothetical scenario: on `feature/cache-ha`, a platform engineer resolves the Deployment by hand, then runs `git checkout --ours kustomization.yaml`, stages that file and commits the merge. The Deployment now references a Secret that the chosen Kustomization no longer generates. Rendering exposes the missing relationship; a schema check does not, because it validates each object's shape, not references between objects. Neither proves that a referenced Secret exists in the target namespace. **Lesson advice.** Answer those questions in the intended cluster with authorized access, for example by listing the Secret in the target namespace and running a server-side dry run of the rendered objects.

By default, `git show <merge-commit-hash>` uses a dense combined diff for a merge. A combined diff lists files modified from all parents; the dense form also omits hunks where the parents have only two variants and the result picks one of them unchanged. It is therefore not a complete list of changes. `--diff-merges=separate` shows the diff against each parent in turn. `--remerge-diff` handles a two-parent merge differently: it re-creates the merge in a temporary tree, which can contain conflict markers, and compares that tree with the recorded result, so it shows how conflicts were resolved and any other changes made in the merge commit. Neither view records who made an edit or why.

`git mergetool` invokes an external merge tool, selected by configuration or from Git's available defaults. For a custom `mergetool.<tool>.cmd`, Git sets `BASE` (the common base, when available), `LOCAL`, `REMOTE` and `MERGED`. Git's `merge.conflictStyle` controls text markers: `diff3` includes the base, while `zdiff3` also removes matching lines on the two sides from the conflict region when those lines appear near its beginning or end.

Git's `rerere` records and reuses conflict resolutions when enabled with `rerere.enabled`; an existing `rr-cache` directory also enables it by default. Its cache belongs to that repository's Git directory. **Lesson advice.** Reuse is not validation: inspect the result, stage the resolved files if needed, and complete the merge. `rerere.autoUpdate` decides whether a reused resolution is also staged.

### The Octopus Merge: Taming Multiple Branches

An octopus merge combines more than two heads in one merge commit. Git selects the `octopus` strategy by default when merging more than one incoming head. Its documentation says it refuses a complex merge that needs manual resolution and is primarily meant for bundling topic branch heads together.

```mermaid
graph LR
    A((A)) --> B((B))
    B --> C((C: release))

    B --> D((D: ingress))
    B --> E((E: autoscaling))
    B --> F((F: network-policies))

    C --> G((G: Octopus Merge))
    D --> G
    E --> G
    F --> G
```

```bash
git checkout release
git merge feature/ingress feature/autoscaling feature/network-policies
```

**Pause and predict:** Git merges `feature/ingress` and `feature/autoscaling` cleanly, then hits a conflict in `feature/network-policies`, the last head. Write down what you expect for the `release` ref, `MERGE_HEAD`, the index and the working tree. Then change one thing: the conflicting branch is listed first. What changes?

<details>
<summary>Check your prediction</summary>

When the last head conflicts, the octopus strategy stops with the conflict left for hand resolution. The `release` ref does not move, `MERGE_HEAD` lists the three incoming heads, the index holds unmerged entries for the conflicted file, and the cleanly merged changes from the other heads are staged in the index and written to the working tree. When an earlier head conflicts, the strategy reports "Should not be doing an octopus." and gives up. Git then restores the pre-merge state, without `MERGE_HEAD` or unmerged entries.

</details>

**Stop and think:** A failed octopus left a conflict in progress. How would you finish the integration without modifying any topic branch?

<details>
<summary>Check your answer</summary>

Inspect `git status` and the unmerged paths, then run `git merge --abort` to return to the pre-merge state. **Lesson advice.** Create a dedicated integration branch from `release`, merge each topic into it one at a time, resolve and validate after each merge, and review and validate the combined result before it replaces `release`. The topic branches stay unchanged because every merge commit lands on the integration branch.

</details>

### Alternatives to a Merge Commit

Cleaning up unpublished work can help review, but rewriting a shared branch requires coordination with its collaborators. Module 3 teaches interactive rebasing.

If your team rebases unpublished local work, `git pull --rebase origin main` fetches the remote changes and replays your local commits on top of them. Conflicts can still stop the replay, and rebasing does not validate the resulting manifests.

`git cherry-pick <commit>` applies the change a selected commit introduces without merging the entire branch. For a pick that applies without conflicts, `git cherry-pick -x` appends a "(cherry picked from commit ...)" line to the new commit message. `git cherry-pick -n` applies the change to the working tree and index without making a commit. A pick can conflict like a merge.

`git merge --squash` prepares the combined result in the working tree and index without making a commit or recording `MERGE_HEAD`. You then make one ordinary commit; it has a single parent, so the history does not record the merged branch.

To audit how merges shaped a repository, `git log --merges` prints only merge commits (equivalent to `--min-parents=2`), and `git log --no-merges` excludes them (equivalent to `--max-parents=1`).

### Branching Strategies & Platform Configurations

A branching model sets where work is reviewed, integrated and released; a merge strategy combines particular histories. **Lesson advice.** Choose the model around release cadence, supported versions and validation capacity. [Git's own workflow](https://git-scm.com/docs/gitworkflows) uses topic, integration and maintenance branches, while noting that smaller projects rarely need its full process.

> **Stop and think**: Imagine you are advising a new platform team. They have 12 engineers, deploy to production twice a week, and have automated test coverage that sometimes produces false positives. Which branching strategy would you recommend and why? Keep your answer in mind as you read the following models.

#### 1. GitFlow: Release and Development Branches
GitFlow separates a release-history branch from `develop`, where features are integrated. Release branches prepare a version for release, and hotfix branches handle urgent corrections. The [model's author](https://nvie.com/posts/a-successful-git-branching-model/) recommends a simpler workflow for continuous delivery, while retaining GitFlow as an option for explicitly versioned software or multiple supported versions.

- **Tradeoff:** Separate stabilization and maintenance work can help manage releases, but fixes need a clear route back to the other affected branches.

#### 2. GitHub Flow: Branch, Review and Merge
[GitHub flow](https://docs.github.com/en/get-started/using-github/github-flow) gives each change a branch, then uses a pull request for feedback before merging into the default branch. Required checks and review rules depend on repository configuration.

- **Lesson advice.** Give each independent change its own branch, so that reviewers can assess it separately.

#### 3. Trunk-Based Development: Frequent Integration
[Trunk-based development](https://trunkbaseddevelopment.com/) centers development on one shared trunk and avoids long-lived development branches. Teams can commit directly to the trunk or use short-lived feature branches with review. The diagram below illustrates the review-branch variant.

```mermaid
gitGraph
   commit
   branch feature-1
   checkout feature-1
   commit
   checkout main
   merge feature-1
   branch feature-2
   checkout feature-2
   commit
   checkout main
   merge feature-2
   commit
```

- **Lesson advice.** Commit to the shared trunk frequently and keep the shared build working.

For a GitOps repository, the controller's configured revision and sync policy determine which commit it deploys and when. [Argo CD supports branch tracking, tag tracking and commit pinning](https://argo-cd.readthedocs.io/en/stable/user-guide/tracking_strategies/); it does not require `main`. A merge to a branch the Application does not track does not change the manifests it selects, and automatic synchronization is a per-Application setting.

**Worked decision:** In a hypothetical team deploying twice a week, production is pinned to a reviewed commit and QA tracks a release branch. A new commit on `main` does not advance that production pin. **Lesson advice.** Name who promotes the revision, which checks gate promotion and how fixes reach both branches.

<details>
<summary>Compare your recommendation for the 12-engineer team</summary>

**Lesson advice.** Start with GitHub flow or trunk-based development with short-lived review branches. The team deploys one production line twice a week rather than maintaining multiple explicitly versioned releases, so GitFlow's extra release and maintenance branches add coordination work without a matching need. Because automated tests sometimes produce false positives, keep changes small so reviewers can assess each pull request clearly, and define how the team triages flaky tests and gates promotion rather than turning checks off.

</details>

#### Platform Merge Methods

GitHub and GitLab let repository administrators restrict which integration methods a repository accepts. The durable choices are the ones this module teaches: a merge commit that keeps both parents, a squash that records one new commit, and a rebase that replays commits to keep history linear. On GitHub, required status checks and required reviews are branch protection settings, separate from the merge method.

> **Platform snapshot — as of 2026-12. Method names and options change; verify against the vendor documentation before relying on specifics.**

| Platform | Methods offered | Effect worth knowing |
| :--- | :--- | :--- |
| [GitHub](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/about-merge-methods-on-github) | Merge commit, squash and merge, rebase and merge | Rebase and merge creates new commits with new SHAs |
| [GitLab](https://docs.gitlab.com/user/project/merge_requests/methods/) | Merge commit, merge commit with semi-linear history, fast-forward merge | Semi-linear and fast-forward methods require the source branch to be up to date with the target |

## Patterns & Anti-Patterns

**Lesson advice.** Treat every integration as a design decision instead of a keyboard shortcut. The Git command is the last visible action; the real work is deciding whether the affected files need schema validation and which history shape the next incident responder will need.

**Lesson advice.** One useful pattern is frequent integration into a protected trunk. A short-lived review branch can reduce accumulated divergence, although conflict size still depends on which changes overlap.

**Lesson advice.** Another pattern is layered validation after conflict resolution.

Git combines text, `kubectl kustomize` renders resources, and [kubeconform validates schema shape](https://github.com/yannh/kubeconform/blob/v0.8.0/Readme.md#limits-of-kubeconform-validation). A schema pass does not establish that referenced objects exist, that admission accepts the object, or that the workload behaves correctly. Kubeconform downloads schemas from a remote location by default, so a check that needs no cluster can still need the network. **Lesson advice.** Choose the Kubernetes schema version explicitly and record the tool version.

**Lesson advice.** A third pattern is to keep merge commits reviewable and explain any additional changes. Compare each parent and, for a two-parent merge, read the remerge diff alongside the review notes.

**Lesson advice.** The table summarizes when each pattern fits and what it needs as the team grows.

| Pattern | Use When | Why It Works | Scaling Consideration |
| :--- | :--- | :--- | :--- |
| **Short-lived review branches** | Engineers want frequent integration with review before merge. | Limits accumulated divergence. | Use a build server to check commits on review branches and after they land in the trunk. |
| **Layered conflict validation** | The merge touches Kubernetes YAML or Kustomize overlays. | Rendering builds the final objects, a schema check validates each object's shape, and server-side checks cover rules the schema does not. | Record versions and schema sources; run the same checks locally and in CI. |
| **Reviewable merge commits** | A three-way merge needed synthesis. | Parent-specific and remerge comparisons provide complementary views of the result. | Record intent and validation alongside the merge. |
| **Recorded recurring resolutions** | The same branch family repeatedly conflicts during release preparation. | `rerere` can reuse a previously recorded resolution, reducing repeated manual work. | The cache is local to each repository; review every reused result. |

**Lesson advice.** The first anti-pattern to avoid is taking one side's whole file, for example with `git checkout --ours`, under release pressure. Selecting one side's whole file can discard incoming changes outside the disputed hunk. In a hypothetical Deployment conflict, both branches change the image while the security branch also adds a container security context elsewhere in the same file; taking the release branch's whole file discards that context.

**Lesson advice.** The second anti-pattern to avoid is leaving a release branch without an owner or a fix-propagation policy. Missed fixes can leave supported branches inconsistent. In a GitOps repository, compare the branch with the revision the controller tracks, not an assumed `main`.

**Lesson advice.** The third anti-pattern to avoid is treating automatic merge success as proof of semantic correctness. Independent changes to a Deployment's selector and its Pod labels can merge cleanly while leaving those values inconsistent.

## Decision Framework

If your current branch tip is an ancestor of the incoming branch tip, a fast-forward moves the pointer without a merge commit.

**Lesson advice.** In contrast, if an incoming branch has diverged from an old merge base, inspect its intent with `git diff <merge-base>..<branch>` and consider transplanting selected commits onto a fresh branch.

A merge commit records its parents, so the history shows where lines of work were joined. A squash merge creates one commit with a single parent, so the branch's internal commit boundaries are gone, and `git bisect` can only narrow a regression down to that whole commit. GitHub's rebase and merge adds the non-empty commits one by one in a linear history, with new SHAs. **Lesson advice.** Pick the method from how your team debugs incidents, reviews changes and rolls back failed releases.

**Lesson advice.** The table pairs common situations with a starting move and the validation to run on the result.

| Situation | Preferred Move | Why | Validation |
| :--- | :--- | :--- | :--- |
| Current branch is behind and has no unique commits | `git merge --ff-only incoming` | The branch pointer moves without creating a merge commit. | Run the relevant tests or render manifests if the incoming branch was not already validated. |
| Two branches advanced from the same base and changed different files | Normal three-way merge with `ort` | When the changes combine cleanly, Git records both parents. | Review the merge commit and run targeted CI for changed areas. |
| Two branches touched the same Kubernetes manifest | Resolve intent, then validate in layers | Text adjacency cannot establish resource relationships. | Render, validate against the chosen schema version, inspect references, and run server-side checks where you have access. |
| Several independent branches need one release branch | Consider octopus when the changes combine automatically | Octopus refuses merges that need manual resolution of a complex conflict. A conflict at the last head can leave a merge in progress. | Run `git status` after a failure and abort if a merge is still in progress. Then integrate the conflicting branch separately. |
| Old branch has a stale merge base | Inspect intent, then compare merge and selective cherry-pick | Old assumptions may need adaptation; age alone does not predict conflicts. | Review dependencies and test selected changes after replay. |
| Pull request contains noisy local commits | Clean up before review (Module 3) | Reviewers see a coherent story instead of temporary savepoints. | Re-run tests after rewriting, and coordinate with collaborators before force-pushing a branch they share. |

**Lesson advice.** For day-to-day work, start with `git status` to make sure your workspace is clean, inspect the graph with `git log --oneline --graph --decorate --all`, and identify the merge base when the branch has lived longer than a short review cycle. Choose the least surprising integration method that preserves the information your team will need later. After resolution, validate the rendered objects and inspect the merge commit rather than only the final file.

## Did You Know?

1. The name `ort` is an acronym for "Ostensibly Recursive's Twin": it was written to replace the earlier default, `recursive`.
2. `git rerere gc` keeps records of unresolved conflicts for 15 days and resolved ones for 60 days by default; `gc.rerereUnresolved` and `gc.rerereResolved` change those periods.
3. `git merge-base --octopus` computes the best common ancestors of all the commits you give it, in preparation for a merge of more than two heads.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
| :--- | :--- | :--- |
| **Committing unresolved markers** | Markers were staged as ordinary text. | Run `git diff --check` before staging; it reports leftover conflict markers. If a marker was already committed, fix forward; `git merge --abort` cannot undo a completed merge. |
| **Breaking YAML structure** | Deleting only the marker lines keeps both sides' lines inside the block, for example two `replicas` lines. | Read the whole resolved block, then run strict schema validation on the rendered manifests. |
| **Ignoring upstream** | Work diverges without checking how related changes interact. | Inspect the graph and changes, then integrate or rebase according to the team's policy. |
| **Unexplained extra merge changes** | A resolver adds an unrelated fix while combining the branches. | Keep unrelated fixes in separate commits, or explain them in the merge message; a remerge diff shows them to reviewers. |
| **Deleting the wrong side** | Confusing `HEAD` with the incoming branch. | Read the marker labels: `<<<<<<<` opens the current side, `>>>>>>>` closes the incoming side. |

> **Stop and think**: Which failure in the table would matter most in your team's context? Name the review or validation check that would expose it before deployment.

## Quiz

<details>
<summary>Question 1: Your team practices trunk-based development. You have worked on a new Kubernetes network policy for about 4 hours on a local branch. When you push to main, Git rejects it because the remote contains work you do not have. What is the safest sequence of actions?</summary>

**Lesson advice.** Check which branch you are on, whether the worktree is clean and whether anyone shares the commits you would rewrite; a branch that others share may need a merge instead. For unpublished local work under a rebase policy, `git pull --rebase origin main` fetches the remote commits and replays your local commits on top; resolve any conflicts deliberately, then review and validate the result.

</details>

<details>
<summary>Question 2: A release branch and a feature branch both changed one ConfigMap file. The feature branch also changed a Service in another file. A colleague proposes git merge -s ours to keep the release values. What does the merge record, and what would git merge -X ours record instead?</summary>

`-s ours` records the current branch's tree as the whole result, so the Service change from the feature branch is lost even though it did not conflict; only the history shows the branch as merged. `-X ours` runs the normal strategy and resolves only conflicting hunks in favor of the current side, so the Service change and any non-conflicting ConfigMap edits are kept.

</details>

<details>
<summary>Question 3: A merge stops on network-policy.yaml. git status --short shows UD and git ls-files -u lists stages 1 and 2 only. What happened, and how do you decide the result?</summary>

`UD` means the current side modified the file and the incoming side deleted it; there is no stage 3 because the incoming branch has no version. Show `:1:` and `:2:` to see what the current side changed. **Lesson advice.** Decide with the incoming branch's author whether the policy should stay. Use `git add network-policy.yaml` to keep the current version or `git rm network-policy.yaml` to accept the deletion, then validate and commit.

</details>

<details>
<summary>Question 4: A ConfigMap update was lost in a recent deployment. A merge commit connects a feature branch to main. The file changed on both branches, but the feature branch's change is missing from the merge result. What likely happened, and how do you investigate?</summary>

Choosing the current side during conflict resolution is one possible cause. Compare the merge result with each parent and run `git show --remerge-diff` on the merge to see how the conflict was resolved, then check review evidence. `kubectl diff` compares a manifest against the live cluster and needs access to it, so it answers a separate question.

</details>

<details>
<summary>Question 5: Your platform team maintains two released versions of an internal operator and must ship security fixes to both, while continuing work on the next version. Which branching model fits, and what must the team define?</summary>

The need for maintained releases favors GitFlow-style release or maintenance branches, which the model's author retains for explicitly versioned software with multiple supported versions. **Lesson advice.** Define who owns each maintenance branch and how fixes flow from one branch to the others, and keep review and validation gates on every maintained branch. Trunk-based development can also support released versions: the team cuts a release branch from the trunk and cherry-picks fixes from the trunk onto it.

</details>

<details>
<summary>Question 6: You take over an abandoned feature/database-migration branch. git merge-base main feature/database-migration returns a commit from over a year ago. What is the safest way to rescue the work?</summary>

Age alone does not determine conflict size, and cherry-picks can conflict too. **Lesson advice.** Inspect the graph, the base-to-branch diff and current requirements, then compare a merge with cherry-picking the relevant commits onto a new branch, and resolve and test the chosen result before any deployment.

</details>

## Hands-On Exercise

In this local lab you build a small manifest repository, observe a fast-forward, resolve a merge that conflicts in two files, audit the recorded merge, and run an octopus merge that stops in two different ways. It changes no cluster: kubeconform checks the shape of each object, not whether it would work.

Both the kubeconform archive and the schemas kubeconform reads by default come from GitHub, so you need network access to GitHub. The setup downloads kubeconform v0.8.0 into the practice directory.

### Setup

Run this setup and every later block in order, in one Bash session. Setup checks that your installed Git is 2.38 or later, defines a short guard function (`merge_cd`) for the later blocks, and creates a practice repository with a fictional identity, the `diff3` conflict style, Git's default fast-forward rule and no hooks. Record the Git version it prints, and continue when the last line starts with `Setup ready`. If it does not, use the table below the block.

```bash
unset merge_repo &&
  git_names=$(git rev-parse --local-env-vars) && unset $git_names &&
  git_ver=$(git --version) && echo "$git_ver" &&
  { [[ $git_ver =~ ([0-9]+)\.([0-9]+) ]] && (( BASH_REMATCH[1] > 2 || (BASH_REMATCH[1] == 2 && BASH_REMATCH[2] >= 38) )) || { echo "This exercise needs Git 2.38 or later." >&2; false; }; } &&
  merge_cd() { [[ ! -L "$merge_root" && -d "$merge_root" && -O "$merge_root" ]] || { unset merge_root merge_repo; echo "Run the setup block again." >&2; return 1; }; cd -- "$1"; } &&
  merge_root=$(mktemp -d /tmp/gdd-merge.XXXXXX) &&
  git init --initial-branch=main "$merge_root/repo" &&
  cd "$merge_root/repo" &&
  git config --local user.name "Merge practice" &&
  git config --local user.email "practice@example.invalid" &&
  git config --local commit.gpgsign false &&
  git config --local merge.conflictStyle diff3 &&
  git config --local merge.ff true &&
  git config --local core.hooksPath /dev/null &&
  merge_repo=$PWD &&
  echo "Setup ready: $merge_repo"
```

Setup clears Git's repository variables, such as `GIT_DIR`, in this terminal. Left set, they could point these commands at another repository. Each `&&` runs the next command only if the one before it succeeded.

Each later block starts with `merge_cd "${variable:?message}" && {`. If the variable is missing or empty, Bash prints the message and skips the block before calling `merge_cd`. Otherwise `merge_cd` checks that `$merge_root` is still a real directory (not a symbolic link) owned by the current user before changing into the target directory; if that check fails, it clears `merge_root` and `merge_repo`, prints `Run the setup block again.` and skips the commands up to the closing `}`. Cleanup uses the same check before removing `$merge_root`. Stay in this terminal until cleanup: a new terminal does not have these variables. Before you run setup again, run cleanup in this terminal to remove the previous practice directory.

| If you see | What to do |
| --- | --- |
| No `Setup ready` line after setup | Setup stopped early. If it prints `This exercise needs Git 2.38 or later.`, upgrade Git before starting. For another error, fix the cause, then run cleanup and setup. |
| `Run the setup block first` | Setup has not finished in this terminal, or cleanup has started. Run cleanup, then setup and every block after it in order. |
| `Run the setup block again.` | The practice directory is missing, is a symbolic link, or is no longer owned by your account. Both saved paths have been cleared; run setup and every block after it in order. |
| `No practice directory to remove` | This terminal has no saved practice directory, so you can run setup. If you closed the terminal where you ran setup, see Cleanup for how to inspect and remove a leftover `/tmp/gdd-merge.*` directory you own. |
| `No such file or directory` from `cd` | Only the `repo` subdirectory inside `$merge_root` is gone. Run cleanup to remove `$merge_root`, then run setup and every block after it in order. |

Set `kc_platform` to the kubeconform v0.8.0 archive name that matches your operating system and processor: `linux-amd64` (the value below), `linux-arm64`, `darwin-amd64` or `darwin-arm64`. The block downloads that archive and installs kubeconform only if `curl` succeeds and the archive's SHA-256 matches the digest the release page lists for it.

```bash
merge_cd "${merge_repo:?Run the setup block first}" && {
kc_platform=linux-amd64
case "$kc_platform" in
  linux-amd64) kc_expected=9bc2bffbf71f261128533edaf912153948b7ff238f9a531ae6d34466ec287883 ;;
  linux-arm64) kc_expected=1f53fc8e81258197a35e8603054162a5af1de8c5af13746c71ab680d9534ed87 ;;
  darwin-amd64) kc_expected=71dbc87ac9f24099a62b93570e65aa06312ba6ac8aea63b7f86e9d999edf5a92 ;;
  darwin-arm64) kc_expected=f84f4dfbebf4a6b0b230385fa065a39ea35e02608c2b50d025dcf64775a69d67 ;;
  *) kc_expected= ;;
esac
if test -n "$kc_expected" &&
  curl -fsSLo "$merge_root/kubeconform.tar.gz" "https://github.com/yannh/kubeconform/releases/download/v0.8.0/kubeconform-$kc_platform.tar.gz" &&
  { kc_line=$(sha256sum "$merge_root/kubeconform.tar.gz" 2>/dev/null) || kc_line=$(shasum -a 256 "$merge_root/kubeconform.tar.gz"); } &&
  kc_actual=${kc_line%% *} &&
  test "$kc_actual" = "$kc_expected"; then
  mkdir -p "$merge_root/bin" &&
    tar -xzf "$merge_root/kubeconform.tar.gz" -C "$merge_root/bin" kubeconform &&
    "$merge_root/bin/kubeconform" -v
else
  echo "kubeconform was not installed: check kc_platform, your network access to GitHub, and that sha256sum or shasum is installed." >&2
  false
fi
}
```

Continue when this block prints `v0.8.0`. If it reports an error instead, fix the cause and run the block again.

Write and commit the baseline ConfigMap and Deployment:

```bash
merge_cd "${merge_repo:?Run the setup block first}" && {
cat > configmap.yaml <<'EOF' &&
apiVersion: v1
kind: ConfigMap
metadata:
  name: api-settings
data:
  LOG_LEVEL: "info"
  FEATURE_MODE: "standard"
EOF
cat > deployment.yaml <<'EOF' &&
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api-server
spec:
  replicas: 2
  selector:
    matchLabels:
      app: api
  template:
    metadata:
      labels:
        app: api
    spec:
      containers:
      - name: api
        image: nginx:1.27.1
        envFrom:
        - configMapRef:
            name: api-settings
EOF
git add configmap.yaml deployment.yaml &&
git commit -m "chore: add baseline api manifests"
}
```

### Tasks

- [ ] Task 1: Fast-forward `main` to a branch that adds a README, and confirm no merge commit appears.
- [ ] Task 2: Create `feature/harden-api` (three replicas, a readiness probe, strict mode) and `feature/scale-api` (five replicas, burst mode) from `main`.
- [ ] Task 3: Predict which files will conflict, merge `feature/scale-api` into `feature/harden-api`, and diagnose the conflict from the merge base, the status codes, the index stages and the markers.
- [ ] Task 4: Resolve both files to five replicas, the readiness probe and strict mode, validate them, and commit the merge.
- [ ] Task 5: Audit the recorded merge with the default, parent-specific and remerge views, and show that a schema check passes a broken reference.
- [ ] Task 6: Run an octopus merge whose last head conflicts, abort it, then list the conflicting head first and compare the result.

<details>
<summary>Hint 1: Separate the decisions</summary>

Before you look at the markers, what did each branch want for replicas, the probe and `FEATURE_MODE`? A conflicted file can still contain hunks Git merged cleanly.

</details>

<details>
<summary>Hint 2: Locate the conflict</summary>

`git status --short` shows `UU` for each unmerged path that both sides modified. `git ls-files -u` lists the stages, and `git show :2:<file>` and `git show :3:<file>` print each side's whole file.

</details>

<details>
<summary>Hint 3: Check the relationship</summary>

A schema check validates each object alone. Compare the Deployment's `configMapRef` name with the ConfigMap's `metadata.name` yourself.

</details>

#### Task 1 solution: fast-forward

<details>
<summary>Show the Task 1 commands</summary>

```bash
merge_cd "${merge_repo:?Run the setup block first}" && {
git checkout -b feature/readme &&
  printf '# API manifests\n' > README.md &&
  git add README.md &&
  git commit -m "docs: describe the manifests" &&
  git checkout main &&
  git merge --ff-only feature/readme &&
  git log --oneline --graph
}
```

The merge prints `Fast-forward`, and the graph is one straight line of two commits. `main` and `feature/readme` now point at the same commit.

</details>

#### Task 2 solution: two diverging branches

<details>
<summary>Show the Task 2 commands</summary>

```bash
merge_cd "${merge_repo:?Run the setup block first}" && {
git checkout -b feature/harden-api main &&
cat > configmap.yaml <<'EOF' &&
apiVersion: v1
kind: ConfigMap
metadata:
  name: api-settings
data:
  LOG_LEVEL: "info"
  FEATURE_MODE: "strict"
EOF
cat > deployment.yaml <<'EOF' &&
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api-server
spec:
  replicas: 3
  selector:
    matchLabels:
      app: api
  template:
    metadata:
      labels:
        app: api
    spec:
      containers:
      - name: api
        image: nginx:1.27.1
        readinessProbe:
          httpGet:
            path: /
            port: 80
          periodSeconds: 10
        envFrom:
        - configMapRef:
            name: api-settings
EOF
git commit -am "feat: harden api readiness behavior" &&
git checkout -b feature/scale-api main &&
cat > configmap.yaml <<'EOF' &&
apiVersion: v1
kind: ConfigMap
metadata:
  name: api-settings
data:
  LOG_LEVEL: "info"
  FEATURE_MODE: "burst"
EOF
cat > deployment.yaml <<'EOF' &&
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api-server
spec:
  replicas: 5
  selector:
    matchLabels:
      app: api
  template:
    metadata:
      labels:
        app: api
    spec:
      containers:
      - name: api
        image: nginx:1.27.1
        envFrom:
        - configMapRef:
            name: api-settings
EOF
git commit -am "feat: scale api for burst traffic"
}
```

</details>

#### Task 3 solution: merge and diagnose

Before running the merge, predict which files conflict and which change Git can combine on its own.

<details>
<summary>Show the Task 3 commands</summary>

```bash
merge_cd "${merge_repo:?Run the setup block first}" && {
git checkout feature/harden-api &&
  git merge-base HEAD feature/scale-api &&
  git rev-parse main && {
  git merge feature/scale-api
  git status --short
  git ls-files -u
}
}
```

The merge base is the commit `main` points at, because both branches started there. The merge stops and reports a content conflict in `configmap.yaml` and in `deployment.yaml`. Both files show `UU`, and each has stages 1, 2 and 3. Print the replica count in each stage, then the conflicted Deployment:

```bash
merge_cd "${merge_repo:?Run the setup block first}" && {
git show :1:deployment.yaml | grep 'replicas:'
git show :2:deployment.yaml | grep 'replicas:'
git show :3:deployment.yaml | grep 'replicas:'
cat deployment.yaml
}
```

The stages hold two, three and five replicas. In the working file, the `replicas` lines sit inside a `diff3` marker block, while the readiness probe from `feature/harden-api` sits outside the markers: Git merged that hunk cleanly because only one side changed those lines.

</details>

#### Task 4 solution: resolve, validate and commit

<details>
<summary>Show the Task 4 commands</summary>

In this lab, the release owner chooses five replicas for capacity and strict mode because hardening matters more than burst behavior. Write the resolved files and compare the ConfigMap with what Git first wrote:

```bash
merge_cd "${merge_repo:?Run the setup block first}" && {
cat > configmap.yaml <<'EOF' &&
apiVersion: v1
kind: ConfigMap
metadata:
  name: api-settings
data:
  LOG_LEVEL: "info"
  FEATURE_MODE: "strict"
EOF
cat > deployment.yaml <<'EOF' &&
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api-server
spec:
  replicas: 5
  selector:
    matchLabels:
      app: api
  template:
    metadata:
      labels:
        app: api
    spec:
      containers:
      - name: api
        image: nginx:1.27.1
        readinessProbe:
          httpGet:
            path: /
            port: 80
          periodSeconds: 10
        envFrom:
        - configMapRef:
            name: api-settings
EOF
git diff AUTO_MERGE -- configmap.yaml
}
```

`FEATURE_MODE` was the ConfigMap's only conflicting line, so the diff removes the marker lines and the `standard` base and `burst` incoming lines, and keeps `strict`. Validate, compare the reference, then record the merge. The commit runs only if every command before it succeeds:

```bash
merge_cd "${merge_repo:?Run the setup block first}" && {
git diff --check &&
  "$merge_root/bin/kubeconform" -strict -kubernetes-version 1.37.0 -summary configmap.yaml deployment.yaml &&
  grep -Hn 'name: api-settings$' configmap.yaml &&
  grep -Hn 'name: api-settings$' deployment.yaml &&
  git add configmap.yaml deployment.yaml &&
  git ls-files -u &&
  git commit --no-edit &&
  git log -1 --format='%h %p %s'
}
```

`git diff --check` prints nothing, kubeconform reports two valid resources, and both files name `api-settings`. Neither manifest sets a namespace, so they must be applied to the same namespace. After `git add`, `git ls-files -u` prints nothing. `git commit --no-edit` uses Git's prepared merge message, and the new commit lists two parents.

If `kubeconform` fails to download the Kubernetes 1.37.0 schemas from GitHub, the `&&` chain stops before `git add` and `git commit`, leaving your resolved files in place and the merge in progress. Restore network access to GitHub and run this block again, or pass `-schema-location` pointing to a local directory of schemas.

</details>

#### Task 5 solution: audit the merge and test the boundary

<details>
<summary>Show the Task 5 commands</summary>

```bash
merge_cd "${merge_repo:?Run the setup block first}" && {
git show HEAD
git show --diff-merges=separate --stat HEAD
git show --remerge-diff HEAD
}
```

`git show HEAD` prints the commit header with no diff: each resolved hunk matches one of the parents, so the dense combined view omits it. The separate view compares the merge with each parent, and `--stat` lists the changed files with their line counts. The remerge diff compares Git's re-created merge, conflict markers included, with the recorded result, so it shows the marker lines being replaced by the resolution.

Now create, outside the repository, a copy of the Deployment that names a ConfigMap this lab does not define:

```bash
merge_cd "${merge_repo:?Run the setup block first}" && {
sed 's/name: api-settings/name: absent-settings/' deployment.yaml > "$merge_root/missing-reference.yaml" &&
  "$merge_root/bin/kubeconform" -strict -kubernetes-version 1.37.0 -summary "$merge_root/missing-reference.yaml" &&
  grep -n 'name: absent-settings' "$merge_root/missing-reference.yaml"
}
```

kubeconform reports the Deployment as valid: the reference is still a string in the permitted place. Comparing the names exposes the mismatch, and only a target cluster can show whether the object exists there.

</details>

#### Task 6 solution: octopus failure states

<details>
<summary>Show the Task 6 commands</summary>

Create a `release` branch from the merge and three topic branches. Two add notes files; the third changes `LOG_LEVEL`, which `release` also changes:

```bash
merge_cd "${merge_repo:?Run the setup block first}" && {
git branch release &&
  git checkout -b feature/ingress release &&
  printf 'Ingress rules: pending review\n' > ingress-notes.txt &&
  git add ingress-notes.txt &&
  git commit -m "docs: add ingress notes" &&
  git checkout -b feature/autoscaling release &&
  printf 'Autoscaling targets: pending review\n' > autoscaling-notes.txt &&
  git add autoscaling-notes.txt &&
  git commit -m "docs: add autoscaling notes" &&
  git checkout -b feature/log-level release &&
  sed 's/LOG_LEVEL: "info"/LOG_LEVEL: "debug"/' configmap.yaml > configmap.next &&
  mv configmap.next configmap.yaml &&
  git commit -am "chore: raise api log level to debug" &&
  git checkout release &&
  sed 's/LOG_LEVEL: "info"/LOG_LEVEL: "warn"/' configmap.yaml > configmap.next &&
  mv configmap.next configmap.yaml &&
  git commit -am "chore: lower api log level to warn"
}
```

Merge with the conflicting branch last, inspect the state, then abort:

```bash
merge_cd "${merge_repo:?Run the setup block first}" && {
release_before=$(git rev-parse release) && echo "Before: $release_before" && {
  git merge feature/ingress feature/autoscaling feature/log-level
  git rev-parse release
  git status --short
  git merge --abort
  git status --short
}
}
```

The merge stops after `Automatic merge failed; fix conflicts and then commit the result.` The `release` ref still equals `release_before`, `configmap.yaml` shows `UU`, and both notes files are staged as added. After `git merge --abort`, the status is empty. Now list the conflicting branch first:

```bash
merge_cd "${merge_repo:?Run the setup block first}" && {
git merge feature/log-level feature/ingress feature/autoscaling
git status --short
git rev-parse release
}
```

This time the merge prints `Should not be doing an octopus.` and `Merge with strategy octopus failed.` and leaves no merge in progress: the status is empty and `release` has not moved.

</details>

### Success Criteria

- [ ] You checked the `git --version` printed in Setup and stated whether `recursive` names `ort` on that version.
- [ ] You recorded the merge base for Task 3 and explained why it equals the commit `main` points at.
- [ ] You identified both conflicted files from their `UU` status and named what stages 1, 2 and 3 held for `deployment.yaml`.
- [ ] The merge commit has two parents, five replicas, the readiness probe and `FEATURE_MODE: "strict"`, with no unmerged paths left.
- [ ] kubeconform reported both resolved manifests valid, and you explained why it also passed the broken reference in Task 5.
- [ ] You explained why `git show HEAD` printed no diff for the merge and what the remerge diff showed.
- [ ] You described the octopus state after a last-head conflict and after an earlier-head conflict, and how you would integrate the branches pairwise instead.

### Cleanup

Leave the practice directory and remove it:

```bash
merge_cd "${merge_root:?No practice directory to remove}/.." && {
unset merge_repo
rm -rf -- "$merge_root"
test ! -e "$merge_root" && unset merge_root && unset -f merge_cd && echo "Practice workspace removed."
}
```

If you already closed the terminal where you ran setup, `merge_root` is no longer set and cleanup cannot know which directory to remove. To clean up a leftover practice directory from a new terminal, inspect `/tmp/gdd-merge.*` with `ls -ld /tmp/gdd-merge.*`, confirm the owner and path are yours, and remove only that directory.

**Transfer challenge:** Two branches change a Deployment's `spec.selector.matchLabels` and its Pod template labels in different hunks, and the merge completes without a conflict. How do you check the result, and which question still needs a target cluster?

<details>
<summary>Check your answer</summary>

**Lesson advice.** Compare the merged selector with the template labels yourself. The schema accepts string or null values in `matchLabels` and the template labels and does not compare the two maps, while the API server rejects a Deployment whose selector does not match its template labels, so acceptance is the question that needs the target cluster. If the Deployment already runs in a cluster, its selector cannot be changed in `apps/v1`, so a selector edit needs a new Deployment or a planned migration.

</details>

## Sources

- [Git merge documentation](https://git-scm.com/docs/git-merge)
- [Git merge-base documentation](https://git-scm.com/docs/git-merge-base)
- [Git 2.56.0 merge strategies](https://github.com/git/git/blob/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/merge-strategies.adoc)
- [Git 2.50.0 release notes](https://github.com/git/git/blob/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/RelNotes/2.50.0.adoc)
- [Git 2.56.0 octopus strategy implementation](https://github.com/git/git/blob/a018953688f1b10bddf91bff8747068f5f4746a4/git-merge-octopus.sh)
- [Git read-tree: three-way merge rules](https://git-scm.com/docs/git-read-tree)
- [Git index entries and unmerged stages](https://git-scm.com/docs/git-ls-files)
- [Git revisions: index stages and AUTO_MERGE](https://git-scm.com/docs/gitrevisions)
- [Git diff documentation](https://git-scm.com/docs/git-diff)
- [Git show documentation](https://git-scm.com/docs/git-show)
- [Git log documentation](https://git-scm.com/docs/git-log)
- [Git status documentation](https://git-scm.com/docs/git-status)
- [Git checkout documentation](https://git-scm.com/docs/git-checkout)
- [Git add documentation](https://git-scm.com/docs/git-add)
- [Git commit documentation](https://git-scm.com/docs/git-commit)
- [Git init documentation](https://git-scm.com/docs/git-init)
- [Git mergetool manual](https://git-scm.com/docs/git-mergetool)
- [Git rerere documentation](https://git-scm.com/docs/git-rerere)
- Git 2.56.0 configuration: [merge conflict styles](https://github.com/git/git/blob/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/config/merge.adoc), [rerere](https://github.com/git/git/blob/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/config/rerere.adoc), [rerere expiry defaults](https://github.com/git/git/blob/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/config/gc.adoc)
- [Git pull: fetch, then rebase or merge](https://git-scm.com/docs/git-pull)
- [Git cherry-pick documentation](https://git-scm.com/docs/git-cherry-pick)
- [Git workflow manual: topic, integration and maintenance branches](https://git-scm.com/docs/gitworkflows)
- [GitFlow's original model and author's note on applicability](https://nvie.com/posts/a-successful-git-branching-model/)
- [GitHub flow: branch, pull request and merge](https://docs.github.com/en/get-started/using-github/github-flow)
- [Trunk-based development: shared trunk and short-lived branches](https://trunkbaseddevelopment.com/)
- [Argo CD tracking strategies: branches, tags and commit pinning](https://argo-cd.readthedocs.io/en/stable/user-guide/tracking_strategies/)
- [Argo CD automated sync policy](https://argo-cd.readthedocs.io/en/stable/user-guide/auto_sync/)
- [GitHub pull request merge methods](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/about-merge-methods-on-github)
- [GitLab merge request methods](https://docs.gitlab.com/user/project/merge_requests/methods/)
- [Kubeconform v0.8.0: usage and validation limits](https://github.com/yannh/kubeconform/blob/v0.8.0/Readme.md)
- [Kubernetes ConfigMaps and Pods](https://kubernetes.io/docs/concepts/configuration/configmap/)
- [Kubernetes Deployment label selector updates](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)
- [kubectl diff](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_diff/)
- [Managing Kubernetes objects with Kustomize](https://kubernetes.io/docs/tasks/manage-kubernetes-objects/kustomization/)
- [Kustomize labels](https://kubectl.docs.kubernetes.io/references/kustomize/kustomization/labels/)
- [Kustomize commonLabels](https://kubectl.docs.kubernetes.io/references/kustomize/kustomization/commonlabels/)

## Next Module

Continue to [Module 3: History as a Choice — Interactive Rebasing](../module-3-interactive-rebasing/).
