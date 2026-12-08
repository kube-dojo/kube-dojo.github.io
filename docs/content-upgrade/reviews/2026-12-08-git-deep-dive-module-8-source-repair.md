# Git Deep Dive 8 source-round preparation (#2278)

## Baseline and scope

The 654-line English lesson at main `df356754362248be1c5153973122710d337f5960` has Git blob `1063caff15e6833ad6c8281a47e717d2461c0693` and SHA-256 `8c2b5fb363610a161e57285896e01127e77d5ec0d67aa8eb32ff163a6ca90955`. The canonical seed path is absent at that commit. Claude Opus 5.5 (Anthropic, Claude Code) is the author of this preparation. [Standing scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

The lesson follows Module 7 of Git Deep Dive. The repair keeps its five outcomes: a cone-mode sparse checkout, the choice between shallow and partial clones, Git LFS tracking, the submodule and subtree trade-off, and repository maintenance. The task ends at preparation for the first source round.

## Baseline lab decision

The shared lab inventory finds eight Bash blocks under Hands-On Exercise: the monorepo setup, the separate clone comparison and six task solutions. The exercise asks the learner to run commands, so lab execution applies. A local replay of the eight blocks with Git 2.53.0 and git-lfs 3.7.1 in a temporary directory exited zero only after the replay supplied a Git identity. The setup writes into the current directory, sets no identity, uses the deprecated `git sparse-checkout init`, has no cleanup and checks none of the states the success criteria list.

## Independent baseline editorial

Gemini 4 Neon High (Google, native AGY, high effort) returned `NEEDS_CHANGES` on the main bytes. Teaching scored 24/40 and the lab 12/25. The verbatim reply, provenance and digest are in [the baseline editorial record](2026-12-08-git-deep-dive-module-8-baseline-editorial.md).

| Finding | Disposition |
| --- | --- |
| 1. Deprecated `sparse-checkout init` taught and practised | Fixed. The body and Task 1 use `git clone --sparse` and `git sparse-checkout set`; one sentence quotes the manual's deprecation of `init`. |
| 2. Partial clone plus sparse checkout without `--sparse` | Fixed. The combination paragraph and quiz question 1 use `--filter=blob:none --sparse`. A scratch repository confirmed that the cone's files, including files directly under the parent directory, are the only blobs fetched by the checkouts. |
| 3. `git gc` versus commit-graph premise | Fixed. The body quotes `gc.writeCommitGraph` (default true), the prediction and quiz question 6 say `git gc` writes the commit-graph, `--aggressive` quotes the manual's warning, and `git maintenance start` states registration, the hourly schedule and the `incremental` task schedule. Task 5 shows the commit-graph after `git gc`. |
| 4. `git lfs migrate import` on pushed history | Fixed. The body, the Common Mistakes row and quiz question 4 state the default (checked-out branch, commits not on any remote) and use `--everything` or `--include-ref`. |
| 5. `push.recurseSubmodules check` described as pushing | Fixed. `check` refuses the push and `on-demand` pushes the submodule first. The table no longer says a clone requires `--recurse-submodules`; the detached `HEAD` is stated as the default update mode. |
| 6. Confused `git commit -a` prediction | Fixed. The prediction asks whether the commit undoes or deletes a pulled change and answers with the manual's statement that `commit -a` does not record paths outside the sparse checkout as deleted. |
| 7. Cone inclusion understated | Fixed. The body states the manual's rule: all files under the named directory, files directly inside each parent directory and top-level files. The non-cone row uses the manual's O(N*M) statement. |
| 8. `subtree` called native, `tree:0` and diagram imprecision | Fixed. `git subtree` is described as maintained in `contrib/subtree`; `tree:0` is stated from the rev-list filter text; the shallow node is labelled `--depth=1`. |
| 9. LFS install side effects, 130-byte figure, unscoped server claims | Fixed. `git lfs install` and `--local` follow the v3.8.1 manual, the pointer example and the 1024-byte limit come from the v3.8.1 specification, the 130-byte and 50 MB figures are cut, and server, quota and authentication statements are cut. The lab uses `--local`. |
| 10. Unsourced figures, history and trivia; unpinned sources | Fixed. The Linux kernel figures, the LFS announcement history, the 2 GB limit, the empty-commit item, the 30,000-file scenario, the 2 GB dump scenario and SonarQube are cut. Three Did You Know items now come from the manuals. Sources point at the Git v2.56.1 and git-lfs v3.8.1 tags. |
| 11. Unlabelled advice | Fixed. Advice carries a "Lesson advice" label, and the Common Mistakes column is titled "Lesson advice". |
| 12. Exercise isolation, outputs and outcome coverage | Fixed. The setup clears Git's repository variables, ignores global and system configuration, uses a temporary directory, sets local identities and ends with `git lfs version`; Tasks 1–5 practise all five outcomes, each with a goal, hint, collapsed solution and check; a Cleanup block and a transfer challenge follow. |
| 13. Unexplained lab flags and unshown claims | Fixed. `uploadpack.allowFilter`, `--no-checkout` and the missing-object count are explained before their blocks; the count is shown after the checkout and after the diff; the shallow clone's missing `HEAD~1` is checked by the proof. |
| 14. Prediction devices | Fixed. Cards A–E, every post-reveal "Write X" line and every transition disclaimer are cut. Five in-body predictions remain, and the quiz questions test other situations. |
| 15. Kubernetes detours and repetition | Fixed. The Kubernetes version and `kubectl` sentences are cut. Patterns & Anti-Patterns and the three decision paragraphs become one labelled decision table. |
| 16. Frontmatter, banner and next-module line | Fixed. The description summarises the outcomes, the time is a labelled planning estimate, the prerequisite links Module 7 by title and the next-module line is a title-and-route link. |
| 17. NIT slug, delta wording, `~/Downloads`, local `--filter` | Partly fixed. The `~/Downloads` example and the delta wording are cut, and the local-clone sentence names `--depth` and `--filter`. The `slug` is not added: the file name has no dots, and the route is unchanged. |

## Cuts and outcome effect

| Baseline lines | Change | Effect on outcomes |
| --- | --- | --- |
| L1–12 | Description rewritten, time labelled as a planning estimate, prerequisite linked. | None. |
| L16–24 | Five outcomes kept and reworded; outcome 1 no longer names Kubernetes, outcome 3 names pointer files and outcome 5 names the commit-graph choice. | None; each outcome is now practised in the exercise. |
| L26–32 | Scenario kept as a labelled hypothetical without figures; the Kubernetes version and `kubectl` sentence cut. | None. |
| L34–117 | Sparse checkout explanation and diagram kept and corrected; `init` replaced; the Kubernetes refactor example, the 30,000-file scenario and the "social contract" paragraph cut; one labelled advice paragraph added. | Outcome 1 kept. Publishing team cones is no longer taught. |
| L119–190 | Shallow and partial clone teaching kept and sourced; the `kubectl` paragraph cut; the CI-ownership paragraph becomes labelled advice. | Outcome 2 kept. |
| L192–268 | LFS teaching kept and sourced; size figures, the `~/Downloads` example, the 2 GB dump scenario and quota and retention statements cut; registry and review practice becomes labelled advice. | Outcome 3 kept. LFS server operations (quotas, retention, restore tests) are no longer taught. |
| L270–320 | Submodule and subtree teaching and table kept and corrected; the incident-response paragraph cut; ownership becomes labelled advice. | Outcome 4 kept. Incident runbooks for included repositories are no longer taught. |
| L322–362 | Maintenance teaching kept and corrected; the two diagnosis paragraphs become one labelled advice paragraph. | Outcome 5 kept. |
| L364–373 | Patterns & Anti-Patterns cut as a duplicate of the decision framework. | None. |
| L374–386 | Four decision paragraphs become one labelled table; the negative-decision notes and the rollout plan shrink to one advice sentence. | None. |
| L388–393 | Four Did You Know items replaced by three sourced items. | None. |
| L395–405 | Seven Common Mistakes rows kept as seven: SonarQube generalised, the `gc` disk-space row replaced by the local-path row, push settings corrected. | None. |
| L407–442 | Seven quiz questions become six; the policy-bundle question duplicated an in-body prediction. | All five outcomes remain assessed. |
| L444–637 | Exercise rewritten as one isolated lab of nine blocks; Cards A–E cut; the separate clone comparison becomes Task 2. | Outcomes 1–5 are each practised (the baseline practised 1–3). |
| L639–654 | Sources pinned to tags; the next-module line is a title-and-route link. | None. |

## Final lesson metadata and exercise

The metadata values and their basis are fixed in [the metadata record](2026-12-08-git-deep-dive-module-8-metadata.md), which the seed cites for frontmatter, banner and exercise-framing claims. The course index is unchanged.

The exercise uses Bash, Git and Git LFS in one temporary directory. The setup creates `seed` with twenty service directories and two commits, and `remote.git`, a bare copy that allows filtered clones. Task 1 makes a sparse clone and selects two services. Task 2 compares a `--depth=1` clone with a blobless partial clone and counts missing objects before and after the checkout and the diff. Task 3 tracks `*.tgz` with `git lfs install --local` and shows the committed pointer. Task 4 adds a submodule and populates it in a fresh clone. Task 5 runs `git gc` and shows the packed objects and the commit-graph. Cleanup removes the directory.

## Lab decision and proof

Lab execution applies. The final inventory has nine required Bash blocks and 71 statements. `scripts/labs/proofs/gdd-8-scale.json` checks the isolated setup, the two seed commits and the filter setting, the sparse working tree and the hidden path in `HEAD`, the shallow and partial commit counts, the missing-object counts 22, 0 and the absent `HEAD~1` in the shallow clone, the `.gitattributes` line, the pointer's first line, its size line and its size under 1024 bytes, the local-only LFS filter, the submodule gitlink and the populated copy, the loose-object count after `git gc` with `git commit-graph verify`, and the removal of the practice directory. A local run with Git 2.53.0 and git-lfs 3.7.1 passed all 71 statements. The hosted runner's preinstalled Git LFS is used; `git lfs version` in the setup records its version, and no LFS server is contacted because nothing is pushed.

## Seed and source-round hand-off

The canonical seed binds the final page bytes. It holds 200 claims, 15 of them labelled `author_guidance` with 40 premises, and 69 sources: 65 captured upstream sources and 4 repository files. Git behaviour is cited from the Documentation and source files at tag `v2.56.1`, Git LFS behaviour from its documentation and source at tag `v3.8.1`, and shell tools from their man pages. No lab-proof file is a candidate. The packet from main's builder exits 0 with no literal or link gap and no waiver. Every guidance premise was replayed against a captured quote with `validate_positive_evidence` before seeding, and every prose quotation on the page was matched against a candidate's text.

The author omission census covers every line of the final page: frontmatter, banner, prose, tables, diagrams, quiz summaries and answers, commands, success criteria, sources and the next-module link. Every non-blank line outside headings, table header and separator rows, fence delimiters and disclosure markup lies inside a claim, and a character-level pass finds no text outside a claim span on those lines. The evidence archive retains the census table.

The round plan has 17 batches of at most 12 claims each, in claim order. Batch 1 also checks the whole-page omission census.
