---
title: "Module 6: The Digital Detective — Troubleshooting and Search"
description: "Use Git search, blame, and bisection to investigate configuration changes and test a historical regression."
slug: prerequisites/git-deep-dive/module-6-troubleshooting
sidebar:
  order: 6
revision_pending: false
---

> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 90–120 minutes (planning estimate for reading and practice)
>
> **Prerequisites**: [Module 5: Multi-Tasking Mastery - Worktrees and Stashing](../module-5-worktrees-stashing/). The exercise uses Bash, Git and shell utilities in a disposable local repository. The command references use Git 2.56.1.

## Learning Outcomes

- **Diagnose** a regression boundary in a selected range with `git bisect run` and a deterministic classifier.
- **Evaluate** line attribution across whitespace-only rewrites, whole-file renames and copied blocks with `git blame`.
- **Compare** historical diff search, snapshot search and filtered history to choose a query for an incident.
- **Design** an audit trail for a manifest path that identifies recorded authors, timestamps, files and patches for comparison with deployment and review records.
- **Save** a reproducible investigation record with anchors, commands, classification results and the verified boundary.

## Why This Module Matters

Suppose a release check for a service reports a changed port declaration. The previous tagged release passed the same check, and there are several commits between the releases. Finding the change involves three separate questions. Which commit first fails the rule in the range you tested? Where did the current line come from? Was the revision with that change deployed? The exercise gives you evidence for the first two questions and asks what evidence would settle the third.

## Section 1. Find a boundary with `git bisect`

In the lab's linear history, the inputs are a commit that passes a specific test and a descendant that fails it. `git bisect` selects a commit between them and normally checks it out. A `good` or `bad` classification narrows the search. Git selects later candidates from the ancestry graph, so the sequence need not follow commit dates.

In this example, the test marks C4 bad and its parent C3 good. Those adjacent results identify C4 as the first bad commit on the displayed linear history.

```mermaid
flowchart TD
    subgraph S1 [Test C4]
        direction LR
        C1[C1 good] --- C2[C2] --- C3[C3] --- C4{C4 test} --- C5[C5] --- C6[C6] --- C7[C7 bad]
    end
    subgraph S2 [C4 failed, test C3]
        direction LR
        C1b[C1 good] --- C2b[C2] --- C3b{C3 test} --- C4b[C4 bad]
    end
    S1 -->|Bad| S2
    S2 -->|Good| R[C4 is first bad]
```

| Command | Role in the search |
| --- | --- |
| `git bisect start` | Begin a bisection session. |
| `git bisect bad <revision>` | Mark the revision where the target behavior fails. |
| `git bisect good <revision>` | Mark a revision where the target behavior passes. |
| `git bisect skip` | Leave the selected revision unclassified. If it is adjacent to the transition, Git may report several possible first bad commits. |
| `git bisect log` | Print the recorded classifications and commands. |
| `git bisect reset` | End the session and normally return to the checkout where it started. |

After a successful search, `HEAD` may still point to the last tested commit. That commit can be good, as C3 is in the example. In an unambiguous default run the printed first bad commit and `refs/bisect/bad` identify the boundary. When skips leave several candidates, the command prints the candidate list and exits unsuccessfully. The bad ref alone does not capture that uncertainty.

Bisection finds a transition in the history and classifications you supplied. A fix followed by a reintroduction breaks the assumption of a single good-to-bad transition. A merge can also change the result of the test compared with its parents. `git bisect start --first-parent` restricts the search to first-parent history when following merges into an integration branch.

**Lesson advice.** Choose anchors with observed results for the same test. On a shared repository, inspect or preserve local changes before starting. Check the reported boundary and relevant parents with the original test before describing the transition.

**Pause and predict.** On a linear history, the single untestable revision lies immediately before the first revision you can confirm fails. Which revisions could have introduced the failure?

<details>
<summary>Check your prediction</summary>

The skipped revision and the confirmed bad revision are both possible boundaries if the parent of the skipped revision is known good. `git bisect skip` records missing classification. **Lesson advice.** Report the ambiguity until a different test can classify the skipped revision.

</details>

## Section 2. Automate the classifier with `git bisect run`

`git bisect run <command>` invokes the command and uses its status to classify the selected commit. The classifier in the lab searches the checked-out manifest for one exact declaration. Every invocation answers the same question about its current checkout.

| Exit status | Git's interpretation |
| --- | --- |
| `0` | Good |
| `1` through `127`, except `125` | Bad, subject to the executable-error check below |
| `125` | Skip |
| `128` or higher | Abort the run |

Git 2.56.1 checks the first `126` or `127` result by running the command on a known-good revision. If it gets the same status on that revision, it rejects the run. The ordinary classification still treats these statuses as bad. For example, a test script may fail to start because its executable is missing. That failure does not answer a question about application behavior.

**Lesson advice.** Keep the classifier outside the repository so the historical checkouts do not replace it. Preflight the same command against both anchors and an error case. Map a confirmed target failure to bad and a revision that cannot run the target test to skip.

**Lesson advice.** Put checks for prerequisites before the target assertion. Pass through an unexpected executable or signal status. If the test environment itself becomes unusable for the whole run, abort and fix it before restarting.

Suppose a historical build fails before it runs a routing test. Returning `1` would classify that revision as bad for routing. Returning `125` records the lack of a routing result. Testing a live endpoint unrelated to the selected checkout would also fail to classify that checkout's artifact.

**Lesson advice.** Save the bisect log before resetting. If you recorded a wrong mark, edit that mark out of a copy of the log, reset and use `git bisect replay <file>`. Retest the selected revision before recording a new mark. Replay reconstructs the recorded search state.

## Section 3. Read line history with `git blame`

`git blame` annotates the lines in a file with the revision and author that last modified them. It follows whole-file renames. Attribution gives you a commit to inspect for context.

| Option | What to look for |
| --- | --- |
| `-L 45,50` | Limit the annotation to lines 45 through 50, inclusive. |
| `-L '/resources:/',+10` | Annotate up to ten lines starting at the first matching line. The matching line counts as one. |
| `-w` | Ignore whitespace differences when comparing a parent's version with a child's. |
| `-M` | Also look for moved or copied lines within the file. |
| `-C` | Also look for moves or copies from other files modified in the same commit. |
| `-C -C` | Also look for copies from other files when the target file was created. |
| `-C -C -C` | Try the broader copy search across commits. |
| `--ignore-rev <revision>` | Ignore a named revision during attribution. Git may assign an affected line to an earlier revision that changed that line or nearby lines. |
| `--ignore-revs-file <file>` | Read ignored revisions from a file. A repository can configure `blame.ignoreRevsFile` for repeated use. |

The default lower bound is 20 alphanumeric characters for `-M` and 40 for `-C`. A short copied line may fall below the threshold. In ordinary blame output a caret marks a boundary commit. With ignored revisions, Git can also report lines it could not attribute.

A configured `blame.ignoreRevsFile` can fail when the file is absent in an older checkout. `--ignore-revs-file ""` clears previously read entries, so the earlier files must still be readable. With no stale file setting, `--ignore-rev <revision>` selects an explicit revision to ignore. For a single whole-file rename, `git log --follow -- <path>` can show the history beyond that rename.

**Pause and predict.** A new file was created with a line copied from an existing file. A later commit indented it, and ordinary blame points to that later commit. What would you compare to find the copy and the earlier source?

<details>
<summary>Check your prediction</summary>

**Lesson advice.** Compare plain blame with `git blame -w`, then add `-C -C` if the line was copied when its file was created. Inspect the patch and source path. Treat the attributed commit as a lead when explaining why the setting exists.

</details>

## Section 4. Search changes with pickaxe queries

`git log -S` selects changes that alter the number of occurrences of a string in a file. A setting that was added and later removed can produce two matches even when the current snapshot has neither occurrence. The default `-S` argument is a literal string. `--pickaxe-regex` makes it an extended regular expression.

`git log -G` selects changes with added or removed lines that match an extended regular expression. If a patch replaces `containerPort: 80` with `containerPort: 8080`, the count of `containerPort` in the file stays the same. A `-G` pattern for the port declaration can still match the patch. Unchanged context lines do not select a patch.

Pickaxe operates on the history and paths selected by the log query. With no revision argument, the log starts at `HEAD`. A string introduced only in a merge can escape a default pickaxe query because the merge diff is off by default. `--diff-merges=first-parent` compares a merge with its first parent, and `--all` adds all refs under `refs/` and `HEAD` as starting points. Reflog-only and otherwise unreachable commits need a different starting point.

**Pause and predict.** A patch changes the value `timeout=5` to `timeout=8`. Would a count query for `timeout=` or a line-pattern query for `timeout=[0-9]+` select this patch?

<details>
<summary>Check your prediction</summary>

The `-G` query can select the patch from the removed and added lines. A `-S timeout=` query sees one occurrence on each side.

</details>

**Lesson advice.** After a pickaxe hit, inspect the patch with `git show`. Keep the revision range and path restriction in the investigation record.

## Section 5. Search snapshots with `git grep`

By default, `git grep` searches tracked working-tree files. It includes a tracked generated file and excludes an untracked file. `--cached` selects index blobs instead. A tree argument, such as a tag or branch name, selects that stored snapshot without checking it out.

| Query element | Effect |
| --- | --- |
| `-F` | Match fixed strings. |
| `-n` | Print the matching line number. |
| `--and` | Require both expressions to match on the same line. |
| `--all-match -l` with separate `-e` patterns | List files that match every expression somewhere in the file. |
| `-- <pathspec>` | Limit the search to matching paths. |

Exit status `1` means the search found no matching lines in its scope. A fatal Git error is a different result. An empty search of one tree cannot rule out a match in another tree.

A plain search from a repository subdirectory is scoped to it. Run from the repository root for a whole-tree scan. For two release snapshots, pass the two refs explicitly, as in `git grep -n -e 'containerPort: 80$' v1.0 HEAD -- deployment.yaml`. Each hit belongs to one searched snapshot.

**Lesson advice.** Search the release ref for text that must be present in that release. Search changes with pickaxe when you need the introduction or removal commit. Before interpreting a remote-tracking ref as current, check whether you have fetched the relevant remote.

## Section 6. Build a filtered audit trail

`git log` can combine a revision range, author pattern, date limits and pathspec. `--author` matches a regular expression against the author header. The name is recorded commit metadata. `--name-status` adds paths and change types, and `git show` can display the patch for a selected commit.

Date limits apply to committer timestamps and include commits at the specified bounds. The default log format displays an author date. `git show --no-patch --format=fuller <revision>` shows both dates. `--since-as-filter` visits the whole selected range before filtering by the lower date bound. `--since` can stop traversal at an older commit. The lab includes a commit whose timestamp is older than its parent's.

The placeholders `%h` and `%H` display an abbreviated and a full hash, respectively. `%an`, `%aI`, `%cI` and `%s` display the author name, author date, committer date and subject. Separating them with literal commas does not escape commas in names or subjects.

A path-limited log can omit a merge whose result for the path is the same as a later parent's tree. Suppose a topic commit changes a manifest on December 18, then a merge brings it into the release branch on December 22. An audit of what changed on the release branch on December 22 needs that merge's diff against its first parent.

**Lesson advice.** Fetch the relevant release ref before auditing it. For the changes integrated on December 22, use `git log --first-parent --diff-merges=first-parent --since-as-filter=2025-12-22T00:00:00Z --until=2025-12-22T23:59:59Z --format='%H %an %aI %cI %s' -p origin/release -- deployment.yaml`. This example assumes the first parent is the preceding release-branch tip and that the deployment follows that branch. Compare the selected patch with the deployment's recorded revision.

**Lesson advice.** Record the ref or range, path, date limits and timezone with the command. Inspect both dates if a commit near a boundary surprises you. Compare the candidate diff and recorded author with the deployed revision and the review record before attributing a production outcome.

## Decision Framework

| Investigation question | Lesson advice |
| --- | --- |
| Which commit first fails this repeatable test in the selected range? | Use `git bisect run` and retest the boundary and its parents. |
| Where did this existing line come from? | Start with `git blame -L` and compare attribution with the relevant patch. |
| When did this setting disappear? | Use `git log -S` for a literal count change or `git log -G` for changed lines matching a pattern. |
| Is the text present in the release tree? | Give `git grep` the release ref and the manifest path. |
| Which changes to this directory fall in the audit window? | Use `git log --since-as-filter=<start> --until=<end> --name-status -- <path>` and verify the selected revision range. |

## Did You Know?

- `--pickaxe-all` shows all changes in a selected changeset once a file matches `-S` or `-G`. It can expose accompanying edits in other files.

## Common Mistakes

| What you observed | Lesson advice |
| --- | --- |
| The command prints several possible first bad commits. | Save the candidate list and the bisect log. Classify the skipped revisions before reporting a single boundary. |
| A copied line is still attributed to the copy commit. | Check the copy threshold and compare the suspected source with the patch. |
| A default path log omits an in-window merge. | Check the selected range and compare the merge with its first parent for an integration audit. |

## Quiz

<details>
<summary><strong>Question 1</strong>. One older revision has no input file for your classifier. Later you interrupt a slow test with Ctrl+C. Should these two events have the same effect on bisection?</summary>

**Answer. Lesson advice.** Use `125` for the revision with the missing input. Preserve the interrupt status so Git aborts the run. Mapping both events to `125` would turn a request to stop into a skipped revision and allow another test to start.

</details>

<details>
<summary><strong>Question 2</strong>. A setting exists on the release branch but the default pickaxe query returns no hits. You learn that the setting was added during a merge resolution. What comparison could find the addition?</summary>

**Answer.** A pickaxe query with `--diff-merges=first-parent` compares the merge result with the first parent. When that parent is the preceding release tip, the comparison can expose the setting added by the merge. The default query omits merge diffs.

</details>

<details>
<summary><strong>Question 3</strong>. A commit moves a manifest to a different directory while leaving the entire file's contents identical. Should blame attribute its lines to that commit? How could you inspect the file's history across the move?</summary>

**Answer. Lesson advice.** Start with plain `git blame` on the new path. It follows whole-file renames, so an unchanged line can still point to its earlier commit. Use `git log --follow -- <path>` for the history of the single renamed file and inspect the change that moved it.

</details>

<details>
<summary><strong>Question 4</strong>. A classifier reads a rendered manifest cached at the failing tip. It gives the same answer when you run it at the known-good tag. What check exposed the flaw, and what input should change as Git moves between revisions?</summary>

**Answer.** Preflighting identical code at opposite anchors exposed the shared input. Rendering the manifest from each selected checkout lets the classifier observe the revision's own artifact.

</details>

<details>
<summary><strong>Question 5</strong>. The working tree may differ from the tagged release. How can you check the tag for a declaration without switching branches?</summary>

**Answer. Lesson advice.** Pass the tag to `git grep`, as in `git grep -n -e 'containerPort: 80$' v1.0 -- deployment.yaml`. The query searches the tag's stored tree.

</details>

<details>
<summary><strong>Question 6</strong>. A commit's displayed author date is inside your audit window but its committer date is outside. Which date controls the query?</summary>

**Answer.** Git's log date filters use the committer date. `--format=fuller` can display both dates for inspection.

</details>

<details>
<summary><strong>Question 7</strong>. A patch explains why a manifest fails the lab's port assertion. What would you need before linking the change to a live incident?</summary>

**Answer. Lesson advice.** Identify the deployed revision and the rendered configuration, then check whether the runtime symptom follows the change. The lab assertion compares one line of manifest text.

</details>

## Hands-On Exercise: The Case of the Broken Manifest

The release rule for this fixture is a text assertion. The selected `deployment.yaml` contains a port declaration whose value should be exactly `80`. Find the boundary, trace a copied configuration line and write an audit entry for the manifest change. You will work with local files.

### Setup

Start a fresh Bash and wait for its prompt before continuing. Use this same shell through Cleanup.

```bash
bash --noprofile --norc
```

**Lesson advice.** If setup exits the child Bash, stop there. Start a new child after diagnosing the error.

```bash
{
set -e
lab_parent=$(pwd -P)
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_OBJECT_DIRECTORY
unset GIT_COMMON_DIR GIT_CONFIG GIT_CONFIG_COUNT GIT_CONFIG_PARAMETERS
unset GIT_AUTHOR_NAME GIT_AUTHOR_EMAIL GIT_COMMITTER_NAME GIT_COMMITTER_EMAIL
export GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null LC_ALL=C
lab_root=$(mktemp -d "${TMPDIR:-/tmp}/gdd6.XXXXXXXX")
cd "$lab_root"
lab_root=$(pwd -P)
mkdir repo good missing candidate parent evidence
cd repo
git init -q --template= -b main
test "$(git rev-parse --show-toplevel)" = "$lab_root/repo"
git config --local user.name 'Lab Learner'
git config --local user.email learner@example.invalid

fixture_commit() {
  GIT_AUTHOR_DATE="2025-01-01T10:00:00+00:00" \
    GIT_COMMITTER_DATE="2025-01-$1T10:00:00+00:00" git commit -qm "$2"
}

cat > deployment.yaml <<'YAML'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web-server
spec:
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
      - name: web
        image: nginx:1.27.0
        ports:
        - containerPort: 80
YAML
printf '%s\n' 'application_upstream_connection_timeout_milliseconds=5000' > defaults.env
git add deployment.yaml defaults.env
fixture_commit 02 'fixture: baseline'
git tag v1.0

{ printf '# Local overrides\n'; cat defaults.env; } > prod.env
git add prod.env
fixture_commit 03 'fixture: update A'

printf '# legacy-mode\n' >> deployment.yaml
git add deployment.yaml
fixture_commit 04 'fixture: update B'

sed 's/containerPort: 80$/containerPort: 8080/' deployment.yaml > deployment.next
mv deployment.next deployment.yaml
git add deployment.yaml
fixture_commit 05 'fixture: update C'

sed '/^# legacy-mode$/d' deployment.yaml > deployment.next
mv deployment.next deployment.yaml
git add deployment.yaml
fixture_commit 06 'fixture: update D'

sed 's/^/  /' prod.env > prod.next
mv prod.next prod.env
git add prod.env
fixture_commit 02 'fixture: update E'

printf '# Rollout note\n' >> deployment.yaml
git add deployment.yaml
fixture_commit 08 'fixture: update F'
test -z "$(git status --porcelain)"
printf 'Practice repository ready.\n'
set +e
}
```

### Task 1. Compare snapshots and historical changes

Record the tip. Use snapshot searches to check which anchor passes the port assertion. Find the introduction and removal of `legacy-mode`. Predict how a count query for `containerPort` and a line-pattern query differ when you limit them to commits after `v1.0`.

<details>
<summary>Hint 1. Decide what to check</summary>

**Lesson advice.** Decide whether each question concerns a single snapshot or the change between two snapshots.

</details>

<details>
<summary>Hint 2. Choose a query</summary>

**Lesson advice.** Include the end-of-line anchor when checking the declared port. Give the snapshot query a ref. Give the history queries the range `v1.0..HEAD` and the manifest path.

</details>

<details>
<summary>Compare your queries</summary>

```bash
bad_tip=$(git rev-parse HEAD)
git grep -n -e 'containerPort: 80$' v1.0 -- deployment.yaml
git grep -n -e 'containerPort: 8080$' HEAD -- deployment.yaml
if git grep -n -F -e 'legacy-mode' HEAD -- deployment.yaml; then
  exit 1
else
  test "$?" -eq 1
fi
git log --format='%s' -Slegacy-mode v1.0..HEAD -- deployment.yaml
git log --format='%s' -ScontainerPort v1.0..HEAD -- deployment.yaml
git log --format='%s' -G'containerPort:[[:blank:]]*[0-9]+' v1.0..HEAD -- deployment.yaml
```

</details>

In your notes, explain the difference between status `1` from the snapshot search and the empty result from the count-based log query. Compare the two legacy setting commits with the port result.

### Task 2. Preflight a classifier

Design a classifier for the declaration in the fixture. Show how it rejects `8080` and how it treats a missing file. Run the same script against `v1.0`, the saved tip and a directory with no manifest.

<details>
<summary>Hint 1. Decide what to check</summary>

**Lesson advice.** Classify the target assertion separately from the ability to read the test input.

</details>

<details>
<summary>Hint 2. Choose a query</summary>

**Lesson advice.** Read the search's status immediately. A lack of a match and an error require different answers. Export the tagged file with `git show v1.0:deployment.yaml` for preflight.

</details>

<details>
<summary>Compare your classifier</summary>

```bash
cat > "$lab_root/check-port" <<'BASH'
#!/usr/bin/env bash
if grep -E '^[[:blank:]]*-[[:blank:]]*containerPort:[[:blank:]]*80[[:blank:]]*$' deployment.yaml; then
  exit 0
else
  status=$?
  case $status in
    1) exit 1 ;;
    2) exit 125 ;;
    *) exit "$status" ;;
  esac
fi
BASH
chmod +x "$lab_root/check-port"
git show v1.0:deployment.yaml > "$lab_root/good/deployment.yaml"
good_status=0
(cd "$lab_root/good" && "$lab_root/check-port") || good_status=$?
test "$good_status" -eq 0 || exit 1
bad_status=0
"$lab_root/check-port" || bad_status=$?
test "$bad_status" -eq 1 || exit 1
missing_status=0
(cd "$lab_root/missing" && "$lab_root/check-port") || missing_status=$?
test "$missing_status" -eq 125 || exit 1
printf 'Classifier checks passed.\n'
```

</details>

Record the three statuses and the meaning you assigned to each. In this fixed test, grep status `2` means the input could not be searched. The classifier passes unexpected statuses through.

### Task 3. Find and verify the boundary

Start a bisection with your verified anchors. Let Git run the classifier. Keep the candidate ID and log before resetting. Test the candidate and its parent with the same classifier and inspect the patch.

<details>
<summary>Hint 1. Decide what to check</summary>

**Lesson advice.** Find the place where the same test changes result between a child and its parent. First save the search state so you can explain its result later.

</details>

<details>
<summary>Hint 2. Choose a query</summary>

**Lesson advice.** Take the result from the reported first bad commit. The last tested checkout can differ. The bad ref `refs/bisect/bad` holds the identified bad commit after this unambiguous run.

</details>

<details>
<summary>Compare your boundary check</summary>

```bash
git bisect start
git bisect bad "$bad_tip"
git bisect good v1.0
git bisect run "$lab_root/check-port" || exit 1
boundary=$(git rev-parse --verify refs/bisect/bad)
git bisect log > "$lab_root/evidence/bisect.log"
git show "$boundary:deployment.yaml" > "$lab_root/candidate/deployment.yaml"
git show "$boundary^:deployment.yaml" > "$lab_root/parent/deployment.yaml"
candidate_status=0
(cd "$lab_root/candidate" && "$lab_root/check-port") || candidate_status=$?
test "$candidate_status" -eq 1 || exit 1
parent_status=0
(cd "$lab_root/parent" && "$lab_root/check-port") || parent_status=$?
test "$parent_status" -eq 0 || exit 1
git --no-pager show --format=fuller "$boundary" -- deployment.yaml
git bisect reset
test "$(git branch --show-current)" = main
test "$(git rev-parse HEAD)" = "$bad_tip"
test -z "$(git status --porcelain)"
```

</details>

Record the boundary ID, the two preflight statuses for its snapshots, the patch and the restored branch and tip. Use the results to explain the scope of the boundary.

### Task 4. Trace a current line

Compare the declaration's attribution with the boundary. Then see how the attribution of the timeout setting changes when you ignore whitespace, look for copies or ignore the formatting revision. Which revision does each query identify?

<details>
<summary>Hint 1. Decide what to check</summary>

**Lesson advice.** Choose a comparison for each kind of change. Indenting a line and creating a file from an existing line are two different steps in its history.

</details>

<details>
<summary>Hint 2. Choose a query</summary>

**Lesson advice.** Limit blame to the matching line. Use the last commit that touched `prod.env` as the formatting revision in this fixture. Compare the commit and the filename attributed by the broader copy search.

</details>

<details>
<summary>Compare your attribution checks</summary>

```bash
git blame -L '/containerPort:/',+1 -- deployment.yaml
formatter=$(git log -1 --format='%H' -- prod.env)
git blame -L '/application_upstream_connection_timeout/',+1 -- prod.env
git blame -w -L '/application_upstream_connection_timeout/',+1 -- prod.env
git blame --ignore-rev "$formatter" -L '/application_upstream_connection_timeout/',+1 -- prod.env
git blame -w -C -C -L '/application_upstream_connection_timeout/',+1 -- prod.env
```

</details>

Check the attributed source patches before using these results in your report.

### Task 5. Produce an audit entry

Write an audit query for manifest changes by the fixture author between the start of January 4 and the end of January 6, 2025, UTC. Show author and committer dates, change types and paths. Compare the reported port change with the boundary from Task 3. Assume a separate deployment record would be needed to say what went live.

<details>
<summary>Hint 1. Decide what to check</summary>

**Lesson advice.** Write the audit question as constraints on path, recorded author and time. Then choose a displayed date for each timestamp the reader needs to inspect.

</details>

<details>
<summary>Hint 2. Choose a query</summary>

**Lesson advice.** Use an author pattern, a manifest path and explicit UTC bounds. Use the full-range date filter because the history includes an older timestamp after newer ones.

</details>

<details>
<summary>Compare your audit query</summary>

```bash
git log --author='^Lab Learner' \
  --since-as-filter='2025-01-04T00:00:00+00:00' \
  --until='2025-01-06T23:59:59+00:00' \
  --format='%H %an author=%aI committer=%cI %s' --name-status \
  v1.0..HEAD -- deployment.yaml > "$lab_root/evidence/audit.log"
cat "$lab_root/evidence/audit.log"
git --no-pager show --format=fuller "$boundary" -- deployment.yaml
{
  printf 'branch=%s\ngood=%s\nbad=%s\nboundary=%s\n' \
    "$(git branch --show-current)" "$(git rev-parse v1.0)" "$bad_tip" "$boundary"
  printf 'anchor statuses: good=%s bad=%s missing=%s\n' "$good_status" "$bad_status" "$missing_status"
  printf 'boundary statuses: candidate=%s parent=%s\n' "$candidate_status" "$parent_status"
  git blame -L '/containerPort:/',+1 -- deployment.yaml
} > "$lab_root/evidence/investigation.txt"
cat "$lab_root/evidence/investigation.txt"
```

</details>

Record the command, interval, ref range, boundary patch and one extra field you would request from a deployment or review record.

### Success Criteria

- [ ] You compared snapshot search, historical diff search and filtered history. You recorded which tool answered each investigation question and what each query searched.
- [ ] You recorded the classifier's results for both anchors and the missing-file case.
- [ ] You saved the bisect log and retested the boundary and its parent with the same classifier.
- [ ] You verified a clean return to the original branch and tip.
- [ ] You compared plain, whitespace-aware and copy-aware attribution with patches, and saved an audit entry with dates, paths and change types.

### Transfer Challenge

A different repository has a passing release tag and a failing tip on a linear segment. You have a confirmed good revision, an untestable revision whose frontend render is unavailable, and a confirmed bad revision, in that order with no commits between them. A formatter later rewrote the template. A topic change has a committer date before the freeze, but its merge into the release branch falls inside the UTC freeze. Sketch your classifier, your attribution query and an audit query for the release branch. Explain the confidence you can claim about the boundary.

<details>
<summary>Check your plan</summary>

**Lesson advice.** Return `125` when the required render is unavailable. In this linear segment, the skipped revision and its confirmed bad child are both possible first bad commits. Report both until a test classifies the skipped revision. Use `-w` for whitespace-only edits. For a known formatter commit that changed other text, compare ordinary blame with `--ignore-rev <formatter>` and inspect the formatter's patch before accepting earlier attribution. In the audit, name the fetched release ref and compare the merge with its first parent. Record the UTC bounds, relevant paths and both dates. Compare with the deployed render before drawing a runtime conclusion.

</details>

### Cleanup

**Lesson advice.** Keep the evidence you need from `bisect.log`, `audit.log` and `investigation.txt` in your notes before removing the practice directory.

```bash
[[ "$(pwd -P)" == "$lab_root/repo" && "$lab_root" == */gdd6.???????? ]] &&
  cd "$lab_parent" &&
  chmod -R u+w -- "$lab_root" &&
  rm -r -- "$lab_root"
```

## Sources

- [Git v2.56.1 release notes](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/RelNotes/2.56.1.adoc)
- [Bisect and classifier statuses](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-bisect.adoc)
- [Bisect command implementation](https://raw.githubusercontent.com/git/git/v2.56.1/builtin/bisect.c)
- [Blame](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-blame.adoc) and [blame options](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/blame-options.adoc)
- [Log](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-log.adoc), [revision filtering](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/rev-list-options.adoc) and [diff options](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/diff-options.adoc)
- [Git grep](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-grep.adoc) and [GNU grep](https://man7.org/linux/man-pages/man1/grep.1.html)

## Next Module

[Module 7: Professional Collaboration - Remotes and PRs](../module-7-remotes-prs/)
