# Source preparation and lab repair for Zero to Terminal 0.6

- Baseline blob `f8afd0e4f4a816d8dacf1cf3bffb6dd7b1c2bf2e`, SHA-256 `b3e5039d7a4155a9a1b828d3db66b436473b230fe942b9bf27c3413b37209719`.
- Repaired blob `31a6d6ae49d1c83eea8addab6da7620cb9be7fa0`, SHA-256 `fab72723f18ffcc61fb3fd796e3e02b787bde309b2e69135962c7d494c41fceb`.
- The [baseline review](2026-12-05-zero-to-terminal-module-0.6-editorial-baseline.md) records the independent editorial diagnosis. The [final editorial record](2026-12-05-zero-to-terminal-module-0.6-editorial-final.md) binds the repaired lesson before the interactive cleanup correction.

## Findings and effects on the outcomes

| Finding | Disposition and learning outcome |
| --- | --- |
| M1. Branch, restore and several ignore and configuration commands appeared after learners needed them. | Define branch and HEAD before setup. Teach staged and working-tree restore before the diagnostic. Explain wildcard, exception and anchor syntax before the optional ignore task. Use status with ignored paths in the final challenge. The token prompt now specifies a staged change to a tracked file. This preserves state diagnosis, focused commits, safe setup and workflow design. |
| M2. Optional ignore exercise left extra untracked files that the next task mixed into an unrelated commit. | The optional exercise checks the exception, then removes only its own test files. The staged-state diagnostic starts clean either way and commits only its ignore rules. The success criteria distinguish the three opening commits from the later required history. Focused commits and ignore practice remain. |
| M3. The remote timeline was a paper diagnostic. | Replace that diagnostic with a local bare remote and a teammate clone. Learners observe a rejected push and a fast-forward-only refusal, compare both sides after fetching, and integrate with a named merge commit. The quiz preserves the decision about an overlapping edit and a real merge conflict. The remote comparison outcome keeps its full scope. |
| M4. Plain pull guidance overgeneralized the behavior of different Git versions. The credential link and identity choice needed clearer instructions. | Teach explicit pull modes and state the role of configuration. The credential response now explains earlier history after untracking and routes history cleanup to the owners. Learners can choose their own fictional commit identity and check the values. Safe setup, diagnosis and collaboration remain. |
| M5. Two shell setups repeated a substantial guard, and the final task lacked concrete verification and cleanup. | Make the Namespace example a read-through and put one guarded setup in the exercise. The final task checks the two changed paths and ignored scratch file. Cleanup follows the success checklist and returns the shell to its starting directory. The working-tree, staging and history examples remain. |
| M6. Three prompts repeated earlier reasoning and the transfer question interrupted the lab. | Remove the repeated clean-status, paper push and staged-edit prompts. The practice card after Task 9 asks about fetching with an unstaged edit and preserving it before integrating. Trim repeated safety and history notes and the advanced credential-rewrite procedure. The remaining examples and feedback cover all five outcomes. |

The lesson retains the scenario quiz, the worked Namespace patch, the distinction between local attribution and remote authorization, the optional ignore exception, and learner choice in the two-commit challenge. It cuts 3,159 words by `wc -w` on the complete Markdown files (11,373 to 8,214), including repetitive explanations and unused reference links. The setup continues to require a learner-controlled practice location. The local remote and teammate clone are created inside that same workspace.

## Lab proof

### Lab diagnosis on main

Baseline page SHA-256 `b3e5039d7a4155a9a1b828d3db66b436473b230fe942b9bf27c3413b37209719`. The inventory found 11 fenced blocks and 27 Bash statements. Task 1's child Bash launch is in prose. The harness already supplies an isolated Bash process.

| Block | Line | Decision and expected observation |
| --- | ---: | --- |
| 1 | 650 | Required. New practice repository, main branch with no commits, local identity and repository roots matching the new workspace. |
| 2 | 683 | Required. README moves from untracked to staged and the first focused commit contains only that file. |
| 3 | 697 | Skip. YAML to save as a practice fragment. Block 4 writes those bytes. |
| 4 | 712 | Required. Untracked deployment fragment moves into the second commit. |
| 5 | 731 | Skip. Target YAML for a learner's edit. Block 6 supplies the shell equivalent. |
| 6 | 749 | Required. An unstaged diff shows the replica change first. The exact change is staged and committed separately. |
| 7 | 780 | Required. Three intended subjects appear newest first. |
| 8 | 786 | Skip. Illustrative history with sample object IDs. Block 7 supplies real history. |
| 9 | 805 | Required in the proof. Exercise may remain optional for learners. Root audit log and ignore file are untracked. Ordinary and nested logs are ignored. |
| 10 | 833 | Required. The index and working tree have different changes for the deployment. The note and dummy token are untracked. |
| 11 | 873 | Skip. Illustrative diverged history for a paper diagnostic. The baseline offers no executable remote comparison. |

The baseline lacks runnable fences for Task 7's cleanup and Task 8's final checks. Task 7 Challenge 1 expects the planted YAML discarded, scratch paths ignored, intended files committed and status clean. Task 8 expects two focused patches, a scratch note ignored and untracked, and clean status. Task 7 Challenge 2, the remote comparison, currently expects only a written decision. Any interactive editor interface needs its own learner path and a stated skip wherever it appears as a fence.

### Repaired exercise

The [proof](../../../scripts/labs/proofs/ztt-0.6-git-basics.json) binds the updated page at SHA-256 `fab72723f18ffcc61fb3fd796e3e02b787bde309b2e69135962c7d494c41fceb`. Its own SHA-256 is `fde59c44c940163031bac628bf1e90cd2ebd6154398cbb4b8774cd0d5022dfd6`. The updated shell harness passed all 82 required statements across 25 blocks (20 required, five explained skips). A replay omitting both optional Task 6 blocks passed 72 statements. GNU nano 8.7.1 saved the unchanged Task 4 YAML to the same bytes as its shell version. The harness skips the interactive Bash launch, editor session, two YAML samples and illustrative log. Each skip names the corresponding harness behavior where applicable.

The first draft supplied a local tracking ref in the place of a remote argument to pull. The next draft exposed a generated merge subject containing the local remote path. The current exercise tries a fast-forward-only pull with explicit remote and branch operands. It merges the fetched tip with a subject describing the handoff. The lab verifies the refusal and the successful push without changing the project's push checks.

### Interactive cleanup correction

The [review of record](https://github.com/kube-dojo/kube-dojo.github.io/pull/4191#issuecomment-7435035537) returned `CHANGES_REQUESTED` on `ff3988757a6c3ac7cf936c50a5bfe146d3faff7d`. Its P2 finding `GIT06-RM-PROMPT` identifies a supported interactive path the old harness did not exercise. The learner could decline the prompts from `rm -r` and still see the starting directory printed, even while the workspace remained. The [earlier hosted job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47498808568/job/145607917003) bound the earlier page and proof and passed 83 statements with stdin closed.

The current block still checks the practice root and project directory before removing anything. It instructs `rm` to skip individual prompts, checks that the workspace path no longer exists, and prints a success message only in that case. The failure path gives a diagnostic and returns a failure status. A terminal replay on Git 2.53.0 produced three write-protection prompts on the prior block and left the workspace after declining them. The updated block removed a fixture with three write-protected Git objects and emitted zero prompts. Running it from outside the practice project preserved the workspace, printed the stop message and exited 1. This correction preserves the exercise outcomes and makes the learner-facing cleanup check reflect actual removal.

Independent confirmation of `GIT06-RM-PROMPT` and the updated page's editorial evidence are pending on the replacement PR. The rejected PR used five charged heads under its five-head budget. Four were editorial calls associated with the reused branch. The handoff archive contains the sealed rejection, published review receipt and terminal proof.

## Candidate-source literal check

The [canonical seed](../../citation-seeds/prerequisites-zero-to-terminal-module-0.6-git-basics.json) has SHA-256 `7d8a958027a7c95307ddb9235b8e1d1480616bb78c3cba582c0beacfe35c1215`. It binds 119 claims and 50 sources. Four sources are Git objects and 46 are retained raw upstream captures. The first source round is planned for 10 batches at up to 12 claims per batch.

The manual pass matched 170 claim–literal pairs and logged five site metadata or link waivers. Eleven initial misses were resolved by adding direct documentation or narrowing command wording. The cleanup claim adds direct GNU and Git references. The #4177 coverage function from revision `4a69509e532188a9a3b80c8b1de178730c9eff43` returned zero gaps on the updated seed and its candidate texts. The matched text establishes candidate coverage. The independent source round will judge factual support.

| Claim | Literal | Candidate containing it or waiver |
| --- | --- | --- |
| G06-001 | Page metadata | Waiver. This is the lesson title from its own frontmatter. |
| G06-002 | Page metadata | Waiver. This is the lesson's own sidebar order. |
| G06-003 | Page metadata | Waiver. This is the lesson's time estimate. |
| G06-004 | Page metadata | Waiver. This is the link to the preceding lesson. |
| G06-008 | `git` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-008 | `git status` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-008 | `status` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-010 | `.git` | [raw.githubusercontent.com / gitrepository-layout](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/gitrepository-layout.adoc) |
| G06-012 | `HEAD` | [raw.githubusercontent.com / git-branch](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-branch.adoc) |
| G06-013 | `add` | [raw.githubusercontent.com / git-add](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-add.adoc) |
| G06-013 | `git` | [raw.githubusercontent.com / git-add](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-add.adoc) |
| G06-013 | `git add` | [raw.githubusercontent.com / git-add](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-add.adoc) |
| G06-019 | `--global` | [raw.githubusercontent.com / git-config](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-config.adoc) |
| G06-019 | `--local` | [raw.githubusercontent.com / git-config](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-config.adoc) |
| G06-019 | `~/.gitconfig` | [raw.githubusercontent.com / git-config](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-config.adoc) |
| G06-020 | `--local` | [raw.githubusercontent.com / git-config](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-config.adoc) |
| G06-020 | `config` | [raw.githubusercontent.com / git-config](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-config.adoc) |
| G06-020 | `git` | [raw.githubusercontent.com / git-config](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-config.adoc) |
| G06-020 | `git config` | [raw.githubusercontent.com / git-config](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-config.adoc) |
| G06-020 | `user.email` | [git-scm.com / git-identity](https://git-scm.com/book/en/v2/Getting-Started-First-Time-Git-Setup) |
| G06-020 | `user.name` | [git-scm.com / git-identity](https://git-scm.com/book/en/v2/Getting-Started-First-Time-Git-Setup) |
| G06-021 | `.git` | [raw.githubusercontent.com / git-init](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-init.adoc) |
| G06-022 | `git` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-022 | `git status` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-022 | `main` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-022 | `status` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-025 | `nano` | [manpages.debian.org / nano](https://manpages.debian.org/bookworm/nano/nano.1.en.html) |
| G06-027 | `add` | [raw.githubusercontent.com / git-add](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-add.adoc) |
| G06-027 | `git` | [raw.githubusercontent.com / git-add](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-add.adoc) |
| G06-027 | `git add` | [raw.githubusercontent.com / git-add](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-add.adoc) |
| G06-033 | `diff` | [raw.githubusercontent.com / git-diff](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-diff.adoc) |
| G06-033 | `git` | [raw.githubusercontent.com / git-diff](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-diff.adoc) |
| G06-033 | `git diff` | [raw.githubusercontent.com / git-diff](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-diff.adoc) |
| G06-034 | `diff` | [raw.githubusercontent.com / git-diff](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-diff.adoc) |
| G06-034 | `git` | [raw.githubusercontent.com / git-diff](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-diff.adoc) |
| G06-034 | `git diff HEAD` | [raw.githubusercontent.com / git-diff](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-diff.adoc) |
| G06-035 | `+` | [raw.githubusercontent.com / git-diff](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-diff.adoc) |
| G06-035 | `+++` | [raw.githubusercontent.com / git-diff-format](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/diff-generate-patch.adoc) |
| G06-035 | `-` | [raw.githubusercontent.com / git-diff](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-diff.adoc) |
| G06-035 | `---` | [raw.githubusercontent.com / git-diff](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-diff.adoc) |
| G06-035 | `@@` | [raw.githubusercontent.com / git-diff-format](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/diff-generate-patch.adoc) |
| G06-039 | `diff` | [raw.githubusercontent.com / git-diff](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-diff.adoc) |
| G06-039 | `git` | [raw.githubusercontent.com / git-diff](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-diff.adoc) |
| G06-039 | `git diff` | [raw.githubusercontent.com / git-diff](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-diff.adoc) |
| G06-040 | `--cached` | [raw.githubusercontent.com / git-diff](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-diff.adoc) |
| G06-040 | `--staged` | [raw.githubusercontent.com / git-diff](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-diff.adoc) |
| G06-040 | `diff` | [raw.githubusercontent.com / git-diff](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-diff.adoc) |
| G06-040 | `git` | [raw.githubusercontent.com / git-diff](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-diff.adoc) |
| G06-040 | `git diff --staged` | `scripts/labs/proofs/ztt-0.6-git-basics.json` |
| G06-041 | `--staged` | [raw.githubusercontent.com / git-restore](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-restore.adoc) |
| G06-041 | `git` | [raw.githubusercontent.com / git-restore](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-restore.adoc) |
| G06-041 | `git restore` | [raw.githubusercontent.com / git-restore](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-restore.adoc) |
| G06-041 | `restore` | [raw.githubusercontent.com / git-restore](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-restore.adoc) |
| G06-042 | `--cached` | [raw.githubusercontent.com / git-rm](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-rm.adoc) |
| G06-042 | `git` | [raw.githubusercontent.com / git-rm](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-rm.adoc) |
| G06-042 | `git rm` | [raw.githubusercontent.com / git-rm](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-rm.adoc) |
| G06-042 | `rm` | [raw.githubusercontent.com / git-rm](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-rm.adoc) |
| G06-043 | `git` | [raw.githubusercontent.com / git-log](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-log.adoc) |
| G06-043 | `git log` | [raw.githubusercontent.com / git-log](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-log.adoc) |
| G06-043 | `log` | [raw.githubusercontent.com / git-log](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-log.adoc) |
| G06-045 | `--oneline` | [git-scm.com / git-log-live](https://git-scm.com/docs/git-log) |
| G06-046 | `git` | [raw.githubusercontent.com / git-log](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-log.adoc) |
| G06-046 | `git log -p` | [raw.githubusercontent.com / git-log](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-log.adoc) |
| G06-046 | `log` | [raw.githubusercontent.com / git-log](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-log.adoc) |
| G06-047 | `--diff-merges` | [raw.githubusercontent.com / git-log](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-log.adoc) |
| G06-047 | `--first-parent` | [raw.githubusercontent.com / git-log](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-log.adoc) |
| G06-049 | `git` | [raw.githubusercontent.com / git-remote](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-remote.adoc) |
| G06-049 | `git remote add` | [raw.githubusercontent.com / git-remote](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-remote.adoc) |
| G06-049 | `origin` | [raw.githubusercontent.com / git-remote](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-remote.adoc) |
| G06-049 | `remote` | [raw.githubusercontent.com / git-remote](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-remote.adoc) |
| G06-050 | `clone` | [raw.githubusercontent.com / git-clone](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-clone.adoc) |
| G06-050 | `git` | [raw.githubusercontent.com / git-clone](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-clone.adoc) |
| G06-050 | `git clone` | [raw.githubusercontent.com / git-clone](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-clone.adoc) |
| G06-050 | `origin` | [raw.githubusercontent.com / git-clone](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-clone.adoc) |
| G06-051 | `-u` | [raw.githubusercontent.com / git-push](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-push.adoc) |
| G06-053 | `origin/main` | [git-scm.com / git-fetch-live](https://git-scm.com/docs/git-fetch) |
| G06-057 | `--ff-only` | [raw.githubusercontent.com / git-pull](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-pull.adoc) |
| G06-057 | `--no-rebase` | [raw.githubusercontent.com / git-pull](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-pull.adoc) |
| G06-057 | `--rebase` | [raw.githubusercontent.com / git-pull](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-pull.adoc) |
| G06-060 | `.gitignore` | [raw.githubusercontent.com / gitignore](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/gitignore.adoc) |
| G06-063 | `--cached` | [raw.githubusercontent.com / git-rm](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-rm.adoc) |
| G06-063 | `git` | [raw.githubusercontent.com / git-rm](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-rm.adoc) |
| G06-063 | `git rm --cached` | [raw.githubusercontent.com / git-rm](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-rm.adoc) |
| G06-063 | `rm` | [raw.githubusercontent.com / git-rm](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-rm.adoc) |
| G06-064 | `!!` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-064 | `--ignored` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-064 | `??` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-064 | `git` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-064 | `git status` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-064 | `status` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-065 | `!` | [raw.githubusercontent.com / gitignore](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/gitignore.adoc) |
| G06-065 | `*.log` | [git-scm.com / git-book-recording](https://git-scm.com/book/en/v2/Git-Basics-Recording-Changes-to-the-Repository) |
| G06-065 | `/` | [raw.githubusercontent.com / gitignore](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/gitignore.adoc) |
| G06-067 | `diff` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-067 | `git` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-067 | `git diff` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-067 | `git status` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-067 | `status` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-073 | `--staged` | [raw.githubusercontent.com / git-diff](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-diff.adoc) |
| G06-073 | `diff` | [raw.githubusercontent.com / git-diff](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-diff.adoc) |
| G06-073 | `git` | [raw.githubusercontent.com / git-diff](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-diff.adoc) |
| G06-073 | `git diff --staged` | `scripts/labs/proofs/ztt-0.6-git-basics.json` |
| G06-074 | `-m` | [raw.githubusercontent.com / git-commit](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-commit.adoc) |
| G06-074 | `commit` | [raw.githubusercontent.com / git-commit](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-commit.adoc) |
| G06-074 | `git` | [raw.githubusercontent.com / git-commit](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-commit.adoc) |
| G06-074 | `git commit` | [raw.githubusercontent.com / git-commit](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-commit.adoc) |
| G06-075 | `fetch` | [raw.githubusercontent.com / git-fetch](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-fetch.adoc) |
| G06-075 | `git` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-075 | `git fetch origin` | [raw.githubusercontent.com / git-fetch](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-fetch.adoc) |
| G06-075 | `git status` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-075 | `status` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-076 | `git` | [raw.githubusercontent.com / git-push](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-push.adoc) |
| G06-076 | `git push` | [raw.githubusercontent.com / git-push](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-push.adoc) |
| G06-076 | `git push -u origin main` | [docs.github.com / git-push-initial](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github) |
| G06-076 | `push` | [raw.githubusercontent.com / git-push](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-push.adoc) |
| G06-077 | `clone` | [raw.githubusercontent.com / git-clone](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-clone.adoc) |
| G06-077 | `git` | [raw.githubusercontent.com / git-init](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-init.adoc) |
| G06-077 | `git clone` | [raw.githubusercontent.com / git-clone](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-clone.adoc) |
| G06-077 | `git init` | [raw.githubusercontent.com / git-init](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-init.adoc) |
| G06-077 | `init` | [raw.githubusercontent.com / git-init](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-init.adoc) |
| G06-084 | `add` | [raw.githubusercontent.com / git-add](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-add.adoc) |
| G06-084 | `commit` | [raw.githubusercontent.com / git-add](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-add.adoc) |
| G06-084 | `git` | [raw.githubusercontent.com / git-add](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-add.adoc) |
| G06-084 | `git add` | [raw.githubusercontent.com / git-add](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-add.adoc) |
| G06-084 | `git commit` | [raw.githubusercontent.com / git-add](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-add.adoc) |
| G06-084 | `git status` | [raw.githubusercontent.com / git-add](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-add.adoc) |
| G06-084 | `status` | [raw.githubusercontent.com / git-add](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-add.adoc) |
| G06-085 | `--cached` | [raw.githubusercontent.com / git-rm](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-rm.adoc) |
| G06-085 | `.gitignore` | [raw.githubusercontent.com / gitignore](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/gitignore.adoc) |
| G06-085 | `git` | [raw.githubusercontent.com / git-rm](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-rm.adoc) |
| G06-085 | `git rm` | [raw.githubusercontent.com / git-rm](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-rm.adoc) |
| G06-085 | `rm` | [raw.githubusercontent.com / git-rm](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-rm.adoc) |
| G06-086 | `--oneline` | [git-scm.com / git-log-live](https://git-scm.com/docs/git-log) |
| G06-086 | `git` | [raw.githubusercontent.com / git-log](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-log.adoc) |
| G06-086 | `git log` | [raw.githubusercontent.com / git-log](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-log.adoc) |
| G06-086 | `log` | [raw.githubusercontent.com / git-log](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-log.adoc) |
| G06-087 | `diff` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-087 | `git` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-087 | `git diff` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-087 | `git status` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-087 | `status` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-088 | `add` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-088 | `git` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-088 | `git add` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-088 | `git status` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-088 | `status` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-089 | `diff` | [raw.githubusercontent.com / git-diff](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-diff.adoc) |
| G06-089 | `git` | [raw.githubusercontent.com / git-diff](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-diff.adoc) |
| G06-089 | `git diff` | [raw.githubusercontent.com / git-diff](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-diff.adoc) |
| G06-090 | `user.email` | [git-scm.com / git-identity](https://git-scm.com/book/en/v2/Getting-Started-First-Time-Git-Setup) |
| G06-090 | `user.name` | [git-scm.com / git-identity](https://git-scm.com/book/en/v2/Getting-Started-First-Time-Git-Setup) |
| G06-091 | `.gitignore` | [raw.githubusercontent.com / gitignore](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/gitignore.adoc) |
| G06-091 | `git` | [raw.githubusercontent.com / gitignore](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/gitignore.adoc) |
| G06-091 | `git status` | [raw.githubusercontent.com / gitignore](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/gitignore.adoc) |
| G06-091 | `status` | [raw.githubusercontent.com / gitignore](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/gitignore.adoc) |
| G06-092 | `.git` | [raw.githubusercontent.com / git](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git.adoc) |
| G06-093 | `add` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-093 | `commit` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-093 | `git` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-093 | `git add` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-093 | `git commit` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-093 | `git status` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-093 | `status` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-094 | `--continue` | [raw.githubusercontent.com / git-rebase](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-rebase.adoc) |
| G06-094 | `git` | [raw.githubusercontent.com / git-rebase](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-rebase.adoc) |
| G06-094 | `git rebase --continue` | [raw.githubusercontent.com / git-rebase](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-rebase.adoc) |
| G06-094 | `rebase` | [raw.githubusercontent.com / git-rebase](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-rebase.adoc) |
| G06-096 | `main` | [raw.githubusercontent.com / git-status](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git-status.adoc) |
| G06-101 | `.gitignore` | [raw.githubusercontent.com / gitignore](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/gitignore.adoc) |
| G06-101 | `audit-trail.log` | `scripts/labs/proofs/ztt-0.6-git-basics.json` |
| G06-107 | `-C` | [raw.githubusercontent.com / git](https://raw.githubusercontent.com/git/git/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/git.adoc) |
| G06-119 | `-f` | [www.gnu.org / rm-manual](https://www.gnu.org/software/coreutils/manual/html_node/rm-invocation.html) |
| G06-119 | `rm` | [www.gnu.org / rm-manual](https://www.gnu.org/software/coreutils/manual/html_node/rm-invocation.html) |
| G06-117 | `exit` | [www.gnu.org / bash-manual](https://www.gnu.org/software/bash/manual/bash.html) |
| G06-118 | Page metadata | Waiver. This is the link to the next lesson. |
