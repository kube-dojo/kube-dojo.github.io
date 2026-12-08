# Git Deep Dive 9 source-round preparation (#2278)

## Baseline and scope

The 926-line English lesson on main at the 2026-12-08 probe has SHA-256 `de39a695cf679c08a921880367c2f6aa0f04e5188e482ea7ee43fc47eb52607d`. The canonical seed path was absent. Grok 4.7 (xAI, Grok CLI, high effort) is the author of this preparation. [Standing scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

The lesson follows Module 8 of Git Deep Dive. The repair keeps five outcomes and narrows three of them, as the cut table records. The task ends at preparation for the first source round. No source round and no verifier batch run in this change.

The repaired page is 543 lines, SHA-256 `3733736b74052f639a9882fa7d7ade2efa941f0dcc16c28d10cba29712d143cc`, Git blob `4b8f63ca45281ea114be35d24eacb60fa44aefac`, bound at commit `0620d43b014947bae5fc87c7b2c2ab1774580bde`. Against the 926-line page the diff is 356 insertions and 739 deletions. The drop is the sample scripts, the duplicate prediction cards, the patterns tables, the Kubernetes and GitOps prose, and claims the baseline editorial showed were false. It is not a cut of the five outcomes. Each outcome is still taught, and the exercise still practises it.

## Outcomes kept, and where they narrowed

| Baseline outcome | Repaired outcome | What changed |
| --- | --- | --- |
| Design client-side hooks that validate code quality and prevent sensitive data exposure. | Design a client-side `pre-commit` that reads staged blobs and exits non-zero, so `git commit` aborts before it creates a commit. | YAML lint, Gitleaks, TruffleHog and Kubernetes secret-management advice are cut. They had no source on the page. The exercise still rejects a named token and a blob larger than 1048576 bytes, and it still aborts the commit. |
| Implement Conventional Commits enforcement with `commit-msg`. | Implement a `commit-msg` hook that checks the first line against a named subset of Conventional Commits 1.0.0. | The old hook called a closed type list "the specification." The page now states the specification's type, scope, body and footer rules, and labels the exercise pattern as narrower. The exercise rejects `WIP: fixing stuff` and accepts `docs: record an empty note`. |
| Evaluate when and how to use rerere for repeated conflicts. | Evaluate `rerere.enabled`: record one resolution, replay it, and see that Git still leaves the index to add. | Kept and sharpened. The false "forget after `git reset --hard`" claim and the "silently auto-resolves" diagram are cut. `forget` is taught and practised while the conflict is current. |
| Compare global configuration, wrapper frameworks and template directories. | Compare `$GIT_DIR/hooks`, `core.hooksPath`, `init.templateDir` and `git hook` configuration. | Wrapper frameworks (the pre-commit framework, Husky) are not described. Aliases and global configuration stay in Part 7, because the course index still names them and the exercise records `alias.st`. The exercise practises the template copy. Quiz question 6 asks which setting copies into a new repository and which points an existing repository at a hooks directory. |
| Diagnose a hook by file name, permissions, exit codes, staged content and environment. | Diagnose a hook that did not run, by name, executable bit, exit status, staged content and the repository Git selected. | Kept. The page no longer treats a non-zero exit as one rule for every hook name. The exercise renames the hook, clears the executable bit, and uses `--no-verify`. Setup clears Git's local environment variables. |

## Baseline editorial

Gemini 4 Neon High (Google, native AGY, high effort, read-only) returned `NEEDS_CHANGES` on the 926-line bytes. Teaching scored 23/40 (D1–D8: 3, 3, 2, 3, 3, 3, 3, 3) and the lab 11/25 (L1–L5: 2, 3, 2, 2, 2). The verbatim reply is in [the baseline editorial record](2026-12-08-git-deep-dive-module-9-baseline-editorial.md). Task `turn-kd-38-gdd9prep-ed1`, nonce `b6db96f6430a47c6bdfeb2583af296e9`, pinned head `5fca40103edb1b336e78a122af14d303e496d525`, finished 2026-12-08T21:13:48Z, reply SHA-256 `32c02f70d23c4d27f6247e10e3d75950f61bf20ced98f0d9c20cd1e70c45a5a1`.

| Finding | Disposition |
| --- | --- |
| 1. `git rerere forget` after `git reset --hard` was said to drop the recorded resolution. | Fixed. `forget` is quoted from `git-rerere` as applying to current conflicts. The exercise runs it while the rebase is stopped. |
| 2. The diagram said rerere silently auto-resolves, and `git diff` was the check for the replayed file. | Fixed. The page says the replay writes the worktree file and leaves the index alone unless `rerere.autoUpdate` is true. The exercise prints `unmerged:` from `git diff --name-only --diff-filter=U` and then adds the path. |
| 3. The exercise failed without a Git identity, wrote `~/.gitconfig` and `~/.git-templates`, and left inherited `GIT_DIR` in force. | Fixed. Setup unsets `git rev-parse --local-env-vars`, uses a temporary directory, points `GIT_CONFIG_GLOBAL` at a file in that directory, sets a lab identity, and the checks fail if the global file is not that lab file. |
| 4. Sample hooks were unsafe under `set -eu` and over-claimed the Conventional Commits specification. | Fixed. The exercise hooks start with `set -eu`. `commit-msg` requires `$1`. The first-line pattern is labelled as the exercise's subset. The `pre-push` script is removed; Part 4 states the manual's parameters, the stdin line, the delete form and the all-zeroes object name, and says the exercise does not push. |
| 5. `--no-verify` was "many hooks," server hooks were mixed with forge controls, and `core.hooksPath` was missing. | Fixed. The decision table names the bypass for each hook. Part 5 limits server hooks to `git-receive-pack` and says the lesson does not state what a hosting service runs. `core.hooksPath`, including `/dev/null`, is taught. |
| 6. Citation gate: orphan ConfigMaps link, missing manuals, unsourced third-party tools and unsourced output strings. | Fixed. Sources are the Git 2.56.1 tag and Conventional Commits 1.0.0. Rerere lines are quoted from `rerere.c` at that tag. Third-party scanners, linters, hook managers, Kubernetes and GitOps controllers are removed. |
| 7. Four transfer cards repeated the in-body prompts, and the "Write … before you continue" lines sat after the reveal. | Fixed. Those cards and lines are removed. The quiz is six questions and does not repeat a pause prompt. |
| 8. The exercise did not practise Conventional Commits, the configuration comparison, or two diagnosis modes, and hints were the answer. | Fixed for the repaired outcomes. Task 5 practises the first-line check. Setup practises `init.templateDir`. Tasks 3 and 4 practise `--no-verify`, a renamed hook and a missing executable bit. Each task states what the check line means before the block that produces it. |
| 9. Advice and trade-offs had no "Lesson advice" label. | Fixed. Remaining recommendations use that label. The decision table and the Common Mistakes advice column are guidance claims. |
| 10. Promotional description, a placeholder prerequisite, an ungrounded time line, and a next-module sentence that paraphrased Module 10. | Fixed. The description states the mechanisms. The prerequisite is Module 8's title and route. The time line matches the course index and is marked a planning estimate in [the metadata record](2026-12-08-git-deep-dive-module-9-metadata.md). The next-module line is Module 10's title and route only. |

Baseline nits: the `yamllint` line-number mismatch, the giveaway sentence, the Task 6 `yamllint` mention and the mismatched regex comment go away with the cut scripts. Configuration keys use the manual's camel case (`rerere.autoUpdate`, `init.templateDir`). Setup exports `GIT_EDITOR=true` so `git rebase --continue` does not open an editor. The suggestion to use `git cat-file -s` is declined: the hook that the proof runs measures the staged blob with `git show` and `wc -c`, and the proof checks that a 2097152-byte blob aborts the commit.

## Cuts and outcome effect

| Baseline lines | Change | Effect on outcomes |
| --- | --- | --- |
| L1–16 | Description rewritten. Prerequisite names Module 8. The banner next-module link is removed. Time stays 100–140 minutes and is labelled a planning estimate. | None. Metadata matches the course index title and time. |
| L18–28 | Five outcomes rewritten as the table above. | Outcomes 1, 2 and 4 narrowed. Outcomes 3 and 5 kept and sharpened. None removed. |
| L30–40 | The Kubernetes 1.35 and GitOps scenario is cut. The remaining scenario is a staged line and a `WIP` message. | The cheap-local-check point of outcomes 1 and 2 stays. |
| L42–90 | The workstation diagram and the unlabelled speed and coaching paragraphs are cut. Part 1 states the hooks directory, `core.hooksPath`, the working-directory rule, the push-receive exception, the exported Git variables and the executable-bit rule. | Outcome 5's environment facts are taught here. |
| L92–235 | The `yamllint` and secret-scanner `pre-commit`, the Deployment sample and the GUI-output claim are cut. Part 2 teaches reading the stage 0 blob and shows the exercise hook as text. | Outcome 1 no longer teaches YAML lint or a third-party scanner. It still teaches the abort-before-commit check the exercise runs. |
| L236–295 | The "strictly enforces the specification" script is cut. Part 3 quotes the 1.0.0 summary and then states the narrower first-line pattern. | Outcome 2 narrowed, as the outcome table says, and still practised. |
| L296–326 | The `pre-push` script is cut. Part 4 states the manual's two parameters, the stdin line, the delete form and the all-zeroes name. | No outcome required a push. The bypass for `pre-push` stays in the decision table. |
| L327–441 | The silent-resolve diagram, the forget-after-reset claim and the sample commit hash are cut. Part 6 states recording, replay, the index rule, `rerere.autoUpdate`, `forget` on current conflicts, retention and the `rerere.c` strings. | Outcome 3 kept. |
| L442–475 | The alias catalog, the nuke alias and the onboarding advice are cut. `alias.st`, the rule that an alias hiding a real command is ignored, `git reset --soft` and `--hard`, and `GIT_CONFIG_GLOBAL` stay. | Aliases and global configuration remain taught. They are not a separate outcome. |
| L476–506 | Wrapper-framework prose and the home-directory template recipe are cut. Part 7 compares the four Git mechanisms and says this page does not describe a separately installed hook manager. | Outcome 4 narrowed from frameworks to the four Git mechanisms. |
| L508–545 | Patterns, anti-patterns and the old decision sequence are cut. One labelled decision table remains. | None. The table is how outcome 4 and the hook choice are compared. |
| L547–564 | Did You Know becomes three sourced notes. Common Mistakes is seven rows with a Lesson advice column. | None. |
| L566–616 | The old quiz, including the IDE `PATH` question that contradicted an unsourced sentence, is replaced by six questions. | Each repaired outcome is asked at least once. |
| L617–908 | Tasks that wrote `~/.git-templates` and `~/git-hooks-lab`, the Jira stretch task and cards A–D are cut. Setup plus six tasks run in one temporary directory. | Outcomes 1–5 are each practised, with outcome 4 practised as the template copy and assessed for `core.hooksPath` in quiz question 6. |
| L910–926 | ConfigMaps, unpinned homepages and the Module 10 paraphrase are cut. Sources are Git 2.56.1 and Conventional Commits 1.0.0. The next-module line is the title and the route. | None. |

One source line was added after the first repair commit: Git 2.56.1 `git-rebase`, because the exercise's `git rebase --continue` is documented there. That addition is why the page is 543 lines rather than 542. Block start lines in the lab proof did not move.

## Lab decision and proof

Lab execution applies. The exercise is Bash and Git in one temporary directory: a `project` repository created with `init.templateDir`, and a second `rerere-lab` repository created from an empty template so the commit-msg hook is absent. `scripts/labs/proofs/gdd-9-hooks-rerere.json` binds page SHA-256 `3733736b74052f639a9882fa7d7ade2efa941f0dcc16c28d10cba29712d143cc`. The proof file's SHA-256 is `1bf83aa961589425390c968ec676fe52b3eddf189015c87fc73d34544fe70fbe`. A local `scripts/labs/lab_proof.py check` and `run` passed 7 of 7 blocks and 101 of 101 statements, shell exit 0, in 3 seconds, with GNU bash 5.3.9. The harness table does not print a Git version. `git --version` on this host at 2026-12-08T21:34:32Z printed `git version 2.53.0`. The cited manuals are the 2.56.1 tag. The proof file is not a citation candidate. The pull request's hosted "Lab proofs on kind" run is the run of record for the merged bytes.

## Final lesson metadata

The metadata values and their basis are fixed in [the metadata record](2026-12-08-git-deep-dive-module-9-metadata.md), which the seed cites for frontmatter and banner claims. The course index row for Module 9 is unchanged: the title matches, the time is 100–140 min, and the topic cell "Hooks, rerere, aliases, team config" still matches Part 7.

## Seed and source-round hand-off

The canonical seed is `docs/citation-seeds/prerequisites-git-deep-dive-module-9-hooks-rerere.json`, SHA-256 `b8220fa27e392d526a327f5abee93c114f014cfeb2a93e3967f1528e1c4c6878`. It binds the 543-line page. It holds 139 claims: 116 factual and 23 `author_guidance` claims with 31 premises. Kinds are 5 internal, 118 external and 16 mixed. It has 23 sources: 18 captures (Git files at tag `v2.56.1` and Conventional Commits 1.0.0) and 5 repository files (this page, the metadata record, the course index, Module 8 and Module 10). The page is a candidate only for exercise-owned strings. No guidance premise cites the page. No lab-proof file is a candidate.

The packet built by main's `scripts.quality.build_source_receipt packet` exited 0. It reported no literal gap, no link gap and no waiver. Before the pull request, `validate_positive_evidence` was replayed on all 31 premises against a quote present in a captured candidate that is not the page: 31 passed and 0 failed.

The author omission census covers the final page. Every non-blank line outside headings, table header rows, fences and disclosure labels lies inside a claim, and that line's text occurs in the claim. The census found 0 uncovered lines and 0 partial lines.

The round plan has 12 batches of at most 12 claims, in claim order. Batch 1 also checks the whole-page omission census. `lab_run` claims are not in this seed. Exercise steps cite the upstream manuals. A later round may add `lab_run` evidence only from a hosted run whose artifact is on main.

## Final editorial

Recorded after the confirmation call on these page bytes. This section is updated in a later commit if that call returns a verdict; a page change after that would reseed and rerun the lab proof in the same pull request.
