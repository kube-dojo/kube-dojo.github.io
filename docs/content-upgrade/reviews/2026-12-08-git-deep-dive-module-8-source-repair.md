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

The exercise uses Bash, Git and Git LFS in one temporary directory. The setup creates `seed` with twenty service directories and two commits, and `remote.git`, a bare copy that allows filtered clones. Task 1 makes a sparse clone and selects two services. Task 2 compares a `--depth=1` clone with a blobless partial clone, shows that the shallow clone has no `HEAD~1` and counts missing objects before and after the checkout and the diff. Task 3 tracks `*.tgz` with `git lfs install --local` and shows the committed pointer. Task 4 adds a submodule and populates it in a fresh clone. Task 5 runs `git gc` and shows the packed objects and the commit-graph. Cleanup removes the directory.

## Lab decision and proof

Lab execution applies. The final inventory has nine required Bash blocks and 75 statements. `scripts/labs/proofs/gdd-8-scale.json` checks the isolated setup (repository variables, `CDPATH`, aliases, configuration and attribute isolation), the two seed commits and the filter setting, the sparse working tree and the hidden path in `HEAD`, the shallow and partial commit counts, the missing-object counts 22, 1 and 0 and the shallow clone's `shallow: no HEAD~1` line and absent `HEAD~1`, the `.gitattributes` line, the pointer's first line, its size line and its size under 1024 bytes, the local-only LFS filter, the submodule gitlink and the populated copy, the loose-object count after `git gc` with `git commit-graph verify`, and the removal of the practice directory. A local run with Git 2.53.0 and git-lfs 3.7.1 passed all 75 statements. The hosted runner's preinstalled Git LFS is used; `git lfs version` in the setup records its version, and no LFS server is contacted because nothing is pushed.

## Final editorial and repair

The verbatim replies, provenance and digests of the calls below are in [the final editorial record](2026-12-08-git-deep-dive-module-8-final-editorial.md). A first call at head `e9a026fdd54f00acebf1c64d769910e5a3b0cb1f` (task `turn-kd-37-gdd8prep-ed2`) was cancelled before it replied, because the lab proof at that head still bound earlier page bytes.

Gemini 4 Neon High (Google, native AGY, high effort) reviewed head `711d559f976b02e6c74527dc33c15ccab93468ad` (page SHA-256 `5145b6ea8286687cf67ac5abfa5a4e71831f681fca244f0b930fd924d103f1e1`) as task `turn-kd-37-gdd8prep-ed3`. It returned `NEEDS_CHANGES`. Teaching scored 32/40 (D1–D8: 5, 4, 3, 4, 4, 5, 4, 3) and the lab 21/25 (L1–L5: 4, 4, 5, 4, 4). It ran the proof (71 of 71 statements), approved all 15 guidance claims and found baseline findings 1, 2, 4–10, 12, 15, 16 and 17 resolved.

| Finding | Disposition |
| --- | --- |
| ED3-1 (material). `git maintenance run --scheduled` is not a valid option; the weekly run was not described. | Fixed. The v2.56.1 manual's `start` paragraph says `--scheduled`, but Git 2.53.0 refuses it (`unknown option`); the page now describes hourly, daily and weekly runs of `git maintenance run --schedule=<frequency>`, as the manual's scheduler sections show, and attributes the `incremental` task list to the manual. |
| ED3-2 (material). The Did You Know line said `rev-list --missing=print` lists only missing objects. | Fixed. It lists the objects reachable from `HEAD` and prefixes missing ones with `?`. |
| ED3-3 (material). Pause 6 duplicated quiz question 6; Pause 3 overlapped question 5. | Fixed. Question 6 now asks about a weekly `git gc --aggressive` and answers from the manual with labelled advice for `git maintenance start`. Question 5's answer now turns on commit and tag lookups that need no old file contents. |
| ED3-4 (material). Advice without a label at L77, L140, L190, L275, L316 and L346. | Fixed as a class: L77, L190 and L316 are rewritten descriptively, the advice sentences at L140 and L275 are cut, and the new question 6 answer carries a label (guidance claim GDD8-G16). |
| ED3-5 (nit). The `ls-files` asterisk meaning. | Fixed with the manual's wording: a full object rather than a pointer. |
| ED3-6 (nit). `tree:0` checkout fetches trees too; the learner never saw the shallow clone's missing `HEAD~1`. | Fixed. Task 2 runs `git -C shallow rev-parse --verify -q 'HEAD~1' || echo 'shallow: no HEAD~1'`, and the proof expects that line. |
| ED3-7 (nit). Tools in the banner. | Declined. The first block is frozen with the metadata record, and the exercise introduction names the tools. |

A census of universals ("all", "every", "only", "never") across the page found two more members, fixed in the same push: `ls -A` lists hidden entries except `.` and `..`, and a full clone transfers the blobs of every commit it fetches.

Gemini 4 Neon High reviewed head `3da07ecaeb841e7b6005d9af8dd8ac2a7641851e` (page SHA-256 `a942bff3fdbf0d158606b0cb15de3e0ae9da3b3b5feb2a61ff8dd645ae0f8fda`) as task `turn-kd-37-gdd8prep-ed4`. It returned `APPROVE` with teaching at 37/40 (D1–D8: 5, 5, 4, 5, 5, 4, 4, 5) and the lab at 22/25 (L1–L5: 5, 4, 5, 4, 4), ran the proof (72 of 72 statements), found every baseline and ED3 finding resolved and approved all 16 guidance claims.

| Finding | Disposition |
| --- | --- |
| ED4-1 (nit). The Task 2 reveal still called the missing-object count "the last command". | Fixed. The reveal names the `rev-list` pipeline's count and says the last command prints `shallow: no HEAD~1`. With the lead's approval of one confirmation call, every prediction reveal and check was compared with a scratch run of its commands; no other member was found. |
| ED4-2 (nit). Weekly `pack-refs` is not listed. | Declined. The v2.56.1 manual's `incremental` schedule list does not include it. |
| ED4-3 (nit). Pause 3 asked "what would you watch" without a direct answer. | Fixed. The question asks what the clone still fetches from the remote, which the reveal answers. |

With the lead's approval of one confirmation call, Gemini 4 Neon High reviewed head `fef528157463b64919a07bb3968ca1dd568ea940` (page SHA-256 `a2ba9fdc5af60eefdcb4d74bb54b946f97e96a635fa5b1d43ab14fce1ad47983`, the bytes before the review of record) as task `turn-kd-37-gdd8prep-ed5`. It returned `APPROVE` with teaching at 37/40 (D1–D8: 5, 5, 4, 4, 5, 5, 4, 5) and the lab at 21/25 (L1–L5: 4, 4, 5, 4, 4), ran the proof (72 of 72 statements), found every baseline, ED3 and ED4 finding resolved or acceptably declined, approved all 16 guidance claims and raised no new finding. The review of record round 1 below then changed the page, so ed5's approval binds earlier bytes.

## Review of record, round 1

GPT-6.2 Sol (OpenAI, native Codex, high effort) reviewed head `73b1fbccc2f8fde6e6779a7ea7de6061f208feba` as task `turn-kd-37-gdd8prep-rv1` and returned `CHANGES_REQUESTED` with five P2 findings and one P3 note. The verdict is recorded on the PR. Each finding was reproduced or checked before the fix, and each class was searched across the page.

| Finding | Disposition |
| --- | --- |
| F1. `cd mono` follows an inherited `CDPATH`, so Task 1 could change another checkout. | Fixed as a class: the setup unsets `CDPATH`, and Task 1 changes into `$lab_root/mono` by its absolute path. Every other `cd` in the exercise already used an absolute path. |
| F2. Global and system attribute files survive the setup; a global `*.yaml -diff` rule hides the Task 2 patch. | Fixed as a class of session inputs that change the stated outputs: the setup sets `GIT_ATTR_NOSYSTEM=1` and points `XDG_CONFIG_HOME` inside the lab directory (covering the global attributes and ignore files), unsets `GIT_EXTERNAL_DIFF` and `GIT_DIFF_OPTS`, and runs `unalias -a`. A scratch run under a hostile session (a `CDPATH` decoy checkout named `mono`, global `*.yaml -diff` attributes and `*.yaml` ignore rules, `GIT_EXTERNAL_DIFF`, an `ls -F` alias) printed every stated output and left the decoy untouched. The proof checks the new settings. |
| F3. The missing-object tip overstated what `--missing=print` lists when trees are missing. | Fixed. The Did You Know item and the Task 2 explanation now describe a blobless clone, which has every tree. |
| F4. The migrate answers dropped the file filter. | Fixed in the body and quiz question 4; the Common Mistakes row already used `--include="*.tgz"`. |
| F5. A pointer's `size` line need not change. | Fixed in the `git log -p` prediction and guidance claim GDD8-G03. |
| F6 (P3). The proof did not assert the intermediate count. | Fixed. Block 4 expects the count `1` directly before the diff header. |

With the lead's approval, Gemini 4 Neon High confirmed the fixed bytes at head `732efc548ff36a5bf7db155f7c9091bb363c20ec` (page SHA-256 `9513f2e804ee3d83cd1321fbca6ebd78ade1cdfbeddcacd700641d484b8201dd`, the final page bytes) as task `turn-kd-37-gdd8prep-ed6`. It returned `APPROVE` with teaching at 37/40 (D1–D8: 5, 5, 4, 4, 5, 5, 4, 5) and the lab at 21/25 (L1–L5: 4, 4, 5, 4, 4), found F1–F6 resolved, approved all 16 guidance claims and raised no new finding. The verbatim reply is the final section of [the final editorial record](2026-12-08-git-deep-dive-module-8-final-editorial.md), and [the guidance editorial record](2026-12-08-git-deep-dive-module-8-guidance-editorial.json) lists the approved claim IDs for this page digest. Any further editorial finding goes to the round runner as a recorded residual.

## Review of record, round 2

Gemini 4 Neon High (Google, native AGY, high effort), the resolver's pick for round 2, reviewed head `1b591cbe62ea693b95429cb81f138f3d6bd05794` as task `turn-kd-37-gdd8prep-rv2`. It confirmed F1–F6 fixed, replayed the lab under a hostile session and validated the guidance record against ed6, and returned `CHANGES_REQUESTED` with one P2 finding. The verdict is recorded on the PR.

| Finding | Disposition |
| --- | --- |
| F7. No captured source names `GIT_ATTR_NOSYSTEM` or the system attributes file the setup now ignores. | Fixed in the seed only; the page and proof bytes are unchanged, so the ed6 guidance approval still binds. `attr.c` at tag `v2.56.1` (the system frame is read only when `GIT_ATTR_NOSYSTEM` is unset; the global file defaults to `$XDG_CONFIG_HOME/git/attributes`) and `config/core.adoc` are candidates of the setup prose and setup block claims. A class census then checked every environment variable, long option and dotted configuration key in every claim against that claim's candidates; it found one more member, `protocol.file.allow` in the four Task 4 claims, now sourced from the Git 2.30.6 release notes, which made its default `user`. The census reports no other miss. |

## Seed and source-round hand-off

The canonical seed binds the final page bytes. It holds 202 claims, 16 of them labelled `author_guidance` with 44 premises, and 71 sources: 67 captured upstream sources and 4 repository files. Git behaviour is cited from the Documentation and source files at tag `v2.56.1`, Git LFS behaviour from its documentation and source at tag `v3.8.1`, and shell tools from their man pages. No lab-proof file is a candidate. The packet from main's builder exits 0 with no literal or link gap and no waiver. Every guidance premise was replayed against a captured quote with `validate_positive_evidence` before seeding, and every prose quotation on the page was matched against a candidate's text.

The author omission census covers every line of the final page: frontmatter, banner, prose, tables, diagrams, quiz summaries and answers, commands, success criteria, sources and the next-module link. Every non-blank line outside headings, table header and separator rows, fence delimiters and disclosure markup lies inside a claim, and a character-level pass finds no text outside a claim span on those lines. The evidence archive retains the census table.

The round plan has 17 batches of at most 12 claims each, in claim order. Batch 1 also checks the whole-page omission census.
