# Git Deep Dive 3 source verification round 1

The source receipt builder returned `material_omissions`. The verifier supported 92 of 115 claims, marked 22 unsupported, and marked one contradicted. Four advice premises had negative verdicts. The whole-page census found two omissions. There were zero unreadable judgments. [Combined verdicts](2026-12-08-git-deep-dive-module-3-round1-source-verdicts.json)

## Frozen inputs and checks

Preparation PR #4422 landed at `d24ac6e4e6b99fc4a154003045b6b25353160ca5`. The English lesson has Git blob `eb33e7dfcf851844e28fd0a19156c898f1b906a0` and SHA-256 `c87addd040a5edd589086a5ce612f46b0391876fcd39c97ad8b1e0b7dbecfc74`. GPT-6.2 Sol (OpenAI, Codex) prepared the lesson and the seed. The seed contains 115 claims, including 27 advice entries, with 38 upstream captures and five Git snapshots. The runner replayed all 38 retained upstream captures. [Preparation PR](https://github.com/kube-dojo/kube-dojo.github.io/pull/4422) · [Preparation record](2026-12-08-git-deep-dive-module-3-source-repair.md) · [Canonical seed](../../citation-seeds/prerequisites-git-deep-dive-module-3-interactive-rebasing.json)

The seed SHA-256 is `c9bef48d6c5e1cc68f4173c3bebd850d98a7ba3d8b260269ab9639a6fafffade`. Main's `build_source_receipt packet` reproduced SHA-256 `96552fb14741e342e34da455883fb65000bfefd69703791342f74428d498080f`. All ten reduced packets shared unpublished Git pin `64fc55ea45c8d7ebeefc21306f57788302b1a223`. The first packet included the whole-page census. [Source receipt procedure](../source-receipt-procedure.md)

Gemini 4 Neon High's final editorial review approved the page bytes at `c69f1fd3dc4a705f84155cd8dd08532e63de38d8`. The reply recorded 36/40 for the lesson, 22/25 for the lab, and 27/27 guidance approvals. Its SHA-256 is `1a2797b754c49fde2269715e505c51b5d44f484434a1604819e35d53b924496d`. The guidance editorial record has SHA-256 `0a88750bffbcb4509573328b517e7c3587aabb98c0caa4c9533e6214e812d0b4`. [Preparation PR](https://github.com/kube-dojo/kube-dojo.github.io/pull/4422)

The original main-push lab run was cancelled. Main-push run `47968943896`, job `147149896371`, concluded `success` at `319405667f761f3a27ca3225fc0779356c1597be`. The sealed artifact `16128351159` matched the landed page and proof bytes and recorded 10 passing blocks on Git 2.56.1. The runner verified all 112 exercise statements and 56 verification statements, including both expected conflict outcomes. The proof SHA-256 is `8c9ce3b32aaa65e14c037b43dcfc86bf6dcb128dc3142095ee9369e6affebb3c`. The seed contains upstream and Git candidates. [Cancelled run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47968241811) · [Successful lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47968943896/job/147149896371)

The lesson returned HTTP 200 on the deployed head `319405667f761f3a27ca3225fc0779356c1597be` at `2026-12-08T02:29:35.462460Z`. All five smoke checks passed against the active successful Pages deployment, whose head carried the frozen page bytes. The HTML SHA-256 is `2d79799fb3410b84b0c57e2c50a242d63e21df9fe16c21a849315d74d52faece`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47968943760) · [Deployed smoke](2026-12-08-git-deep-dive-module-3-round1-deployed-smoke.json)

## Validated batches

All batches used `claude-opus-5-5` through native Claude Code, attested by its provider stream. Concurrency stayed at one. The runner validated packet bindings, assigned claim IDs, and literal source quotations before counting each reply.

The first batch 4 reply failed literal quote validation. The first batch 9 reply cited a source outside a claim's candidate list. Both batches used a new attempt on the same packet and pin. The table counts only the validated replies.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | ---: | ---: | ---: | ---: |
| 1 | `8c9f5e0b144d49079c059aa681c44e88` | 12 | 0 | 0 | 2 |
| 2 | `b4c0302e460943fbbf7c0c95aaf959ca` | 10 | 2 | 0 | 0 |
| 3 | `44d0f5256cba4ca6b442bc57111ee163` | 9 | 3 | 0 | 0 |
| 4 | `388b752243034a76903dc1e1ccfd7535` | 11 | 1 | 0 | 0 |
| 5 | `e9b5e13632004ce5ad0fd92934f00fcb` | 11 | 1 | 0 | 0 |
| 6 | `d040afc8e4a4447ebd8170f7d9e89aaa` | 10 | 1 | 1 | 0 |
| 7 | `7657332178b047849be7db7134b0f20c` | 6 | 6 | 0 | 0 |
| 8 | `acaeb24e4ea54f3bb178f83387c3c8c8` | 4 | 8 | 0 | 0 |
| 9 | `2d49d5c2a0a349cfaafc9ef9d228f845` | 12 | 0 | 0 | 0 |
| 10 | `a77fde5c765e4071b986b5c1364d67b1` | 7 | 0 | 0 | 0 |

The combined verdicts have SHA-256 `35821cbdaa13099c04ba1991316b45346761d48aa5b5fd099d89ee6e1f1a5155`. The builder left no receipt for the ledger check. The Prerequisites lead owns the next source repair and the eventual ledger adoption.

## Finding classes

| Class | Meaning | Findings |
| --- | --- | --- |
| Editor launch environment | The sources omit shell assignment scope or Git's file argument for the configured editor. | `GDD3-076` |
| Editor script placement and staging | The sources omit the claimed effect of placing the scripts outside the work tree on an exercise that stages named files. | `GDD3-073` |
| Fixture commit ordering | The number of intervening commits described in the lesson differs from the stated practice fixture. | `GDD3-071` |
| Git editor file arguments | The captured references describe editor selection and omit how Git passes the file to edit. | `GDD3-074`, `GDD3-075`, `GDD3-096` |
| HEAD state at an edit stop | The captured references omit whether HEAD is detached when interactive rebase stops for an edit. | `GDD3-031` |
| Incomplete support for workflow advice | One or more factual premises of labelled workflow advice lack support. | `GDD3-016`, `GDD3-048` |
| Log option definitions | The captured Git log references omit option definitions supplied by included documentation. | `GDD3-016.P1`, `GDD3-048.P1`, `GDD3-069`, `GDD3-091` |
| Message editor behavior | The captured references omit an assertion about whether an operation opens the message editor. | `GDD3-021`, `GDD3-028` |
| Omitted learner outcomes | The omission census found five learner outcomes without a seeded judgment. | `Omission 1` |
| Parent links after branch deletion | The captures omit whether a surviving descendant retains its parent link after deleting the old branch name. | `GDD3-088`, `GDD3-090` |
| Rebase conflict behavior | The captures omit the stated conflict trigger or the contents of the resulting conflict markers. | `GDD3-056`, `GDD3-084`, `GDD3-085`, `GDD3-086` |
| Scope of Git inspection commands | The captured evidence omits the asserted limit on what one inspection command can show. | `GDD3-048.I1` |
| Search exit status | The captures omit an exit-status distinction the exercise uses to reject search errors. | `GDD3-081` |
| Squash merge staging behavior | The captured Git merge reference omits how a squash merge stages changes without making a commit. | `GDD3-089` |
| Status output during rebase | The captured Git status reference omits progress reporting during an interrupted rebase. | `GDD3-016.P2`, `GDD3-033` |
| Transplant troubleshooting and empty commits | The diagnosed extra commit depends on default handling of commits whose changes are already present. | `GDD3-092` |
| Unseeded quiz premise | The quiz question asserts a change in unstaged output before its cited answer establishes the relevant Git state. | `Omission 2` |

## Verifier findings

### Omission 1, OMISSION

Omitted learner outcomes.

> Lines 19-23: '- Turn a fragmented branch into focused commits using interactive rebase actions. - Resolve conflicts across successive replay steps and recognize when to abort. - Plan how to remove a sensitive value from an unpublished branch and respond to possible exposure. - Choose among merge, rebase and rebase with an explicit old and new base. - Move dependent commits onto the replacement for a squash-merged base.' These five Learning Outcomes are material curricular promises to the learner. No selected or census claim covers lines 17-24, so no judgment checks them against the page or the repair record's five preserved outcomes.

### Omission 2, OMISSION

Unseeded quiz premise.

> Line 207: '<summary>Why does the new file from an edit stop disappear from the unstaged diff after you reset to the parent?</summary>' This quiz prompt presupposes a Git behavior, that the file 'disappears from the unstaged diff' after the mixed reset. GDD3-059 (line 209) covers only the index reset and untracked status. No claim covers the presupposition, and it is doubtful: at the edit stop the file is committed, so it was never in the unstaged diff. Whether untracked files are absent from git diff needs its own seeded claim and source.

### GDD3-016, UNSUPPORTED

Incomplete support for workflow advice. Page line 67.

> Labelled advice ('**Advice.**', line 67). P1 and P2 are not established by the captured candidates. The git-log capture leaves its rev-list option include unexpanded, so it contains no graph or topology option. The git-status capture never describes rebase progress. Implied premise I1 is supported. The unresolved P1 and P2 block acceptance.

### GDD3-016.P1, UNSUPPORTED

Log option definitions. Page line 67.

> The git-log capture supports revision ranges ('Show only commits in the specified revision range'). It has no --graph or topology text, because the options appear only as the unexpanded line 'include::rev-list-options.adoc[]'. The graph and topology part is therefore unproven.

### GDD3-016.P2, UNSUPPORTED

Status output during rebase. Page line 67.

> The capture supports the index and working-tree part ('Displays paths that have differences between the index file and the current HEAD commit'). Its only rebase mention says the short-format term 'merge' includes rebases using the merge machinery for unmerged paths. It never says status reports rebase progress or a stopped replay.

### GDD3-021, UNSUPPORTED

Message editor behavior. Page line 78.

> Partly established. The capture supports folding: squash folds the commit into the preceding one, and the suggested message is 'the concatenation of the first commit's message with those identified by "squash" commands'. It never states that squash opens an editor. Editor opening is attributed explicitly only to fixup -c, and fixup -C is defined by its absence. The claim that squash opens the combined message for editing is therefore not proven by the captured text.

### GDD3-028, UNSUPPORTED

Message editor behavior. Page line 98.

> Partly supported: squash and fixup both fold the commit (git-rebase.adoc line 893). The suggested message concatenates squash messages and omits fixup messages (lines 896-898), so the rationale is kept and the earlier message is retained. Gap: no captured candidate says squash opens an editor for the combined message. The manual says only that the message is 'suggested', and it uses the same wording for plain fixup, which does not open an editor. The only editor statements cover fixup -c (line 900) and merge (line 1243). Capture a source that states squash opens the editor.

### GDD3-031, UNSUPPORTED

HEAD state at an edit stop. Page line 110.

> Most of the claim is supported. Edit stops after applying the commit so you can amend (git-rebase.adoc lines 878-881). The default reset mode is --mixed, which leaves the working tree and resets the index (git-reset.adoc lines 33-39). The split steps end with --continue (git-rebase.adoc lines 995-1008). New commits are children of HEAD (git-commit.adoc lines 22-24). Paths unknown to the index show as untracked in git status (git-status.adoc lines 201-202). Gap: no captured candidate says an edit stop leaves a detached HEAD. git-rebase never mentions detached HEAD, and the git-commit, git-reset and git-status mentions are generic and unrelated to rebase stops. Capture a source for that statement or remove it.

### GDD3-033, UNSUPPORTED

Status output during rebase. Page line 116.

> Most of the claim is supported. Rebase replays each commit (git-rebase.adoc line 342) and stops on edit or on merge errors (lines 907-909), so it can stop repeatedly and a later commit can conflict again. Resolve, git add, then --continue is documented (lines 49-55). The index is the content of the next commit (git-add.adoc lines 19-21). Gap: no candidate says git status identifies the current rebase stop. git-status.adoc documents only paths and unmerged entries, noting that 'merge' includes merge-backend rebases (lines 198-207). It never mentions reporting the rebase step or stop reason, such as an edit or exec stop.

### GDD3-048, UNSUPPORTED

Incomplete support for workflow advice. Page line 158.

> Labelled 'Advice.' P2 is supported, but no captured candidate documents that a log graph shows parentage (the git-log capture omits the included rev-list options where --graph is defined), and none states the 'one check cannot tell you both' limitation. Unresolved premises block acceptance.

### GDD3-048.P1, UNSUPPORTED

Log option definitions. Page line 158.

> git-log.adoc only says it shows commit logs; --graph is defined in an uncaptured include. git-rebase.adoc shows a sample git log --graph output but never states that it depicts parent links. Capture rev-list-options or an equivalent --graph definition.

### GDD3-048.I1, UNSUPPORTED

Scope of Git inspection commands. Page line 158.

> No captured source states this limitation. The git-log capture says log accepts diff options to show each commit's changes, so the exclusivity claim needs narrower wording or a source.

### GDD3-056, UNSUPPORTED

Rebase conflict behavior. Page line 188.

> Replay one by one (like cherry-pick), stopping on conflict and git add before --continue are supported. Gap: no captured candidate states the cause that a repeat conflict arises because the commit's expected starting lines differ from the first resolution. git-rebase only says a conflict may occur; its hunk-context text covers the apply backend only, while the merge backend uses full file copies. git-add is silent on causes.

### GDD3-069, UNSUPPORTED

Log option definitions. Page lines 276–277.

> Partly supported. rev-parse emits object names in SHA-1 form, so draft_tip saves the HEAD ID. main..HEAD selects commits reachable from HEAD but not main, and --reverse prints them oldest first. However, no captured candidate documents the --oneline option. The git-log.adoc capture has only an unexpanded include directive for pretty formats, and rev-list-options mentions only --pretty=oneline. The validity and output of --oneline are therefore unverified. Gap: capture the pinned pretty-options documentation that defines --oneline.

### GDD3-071, CONTRADICTED

Fixture commit ordering. Page line 289.

> The Git premise holds: interactive rebase can reorder commits and fold a buried fix into the commit it repairs (git-rebase INTERACTIVE MODE). The fixture contradicts the factual description, however. Lines 252-274 put only one commit (draft configuration) between draft deployment and fix replica count. Only one commit (remove practice value) separates draft service from fix service port. Only two commits come between draft configuration and remove practice value. On the sentence's per-repair reading ("each repair ... between them"), "several unrelated commits" overstates every pair. Gap: state "one or two unrelated commits".

### GDD3-073, UNSUPPORTED

Editor script placement and staging. Page line 303.

> Sentences 1-2 are backed in substance: git.adoc says GIT_SEQUENCE_EDITOR 'overrides the configured Git editor when editing the todo list of an interactive rebase', git-rebase.adoc shows the todo list as one 'pick' line per commit after the upstream (six commits from the page setup) and says 'reword' lets you edit the commit message, and GIT_EDITOR is the editor Git launches. Sentence 3 fails. No candidate shows that placing the scripts in ../, outside the work tree, is what limits staging to application files. The exercise stages only named files with explicit 'git add <file>', so scripts in the repository would not be staged either. The practical effect, untracked scripts not appearing in 'git status --short', is not stated or sourced. The page cannot serve as its own evidence.

### GDD3-074, UNSUPPORTED

Git editor file arguments. Page lines 306–321.

> Most of the script's mechanics are sourced. bash.1 covers a quoted here-document delimiter ('the lines in the here-document are not expanded'), 'read -r', '${#name[@]}' as the number of array elements, '[[ ]]' and printf. cat.1 says cat reads standard input when no FILE is given. git.adoc says GIT_SEQUENCE_EDITOR edits the todo list, and git-rebase.adoc defines 'reword' and 'fixup'. The page's six-commit setup derives the index mapping: [0] draft deployment, [2] fix replica count, [3] draft service, [5] fix service port, [1] draft configuration, [4] remove practice value. The material gap is that the script reads and rewrites "$1". No captured candidate states that Git invokes the sequence editor with the todo-file path as its first argument. git.adoc and git-rebase.adoc describe only which editor is used, and their sequence.editor/git-var includes are not expanded. So nothing establishes that the script operates on Git's instruction file.

### GDD3-075, UNSUPPORTED

Git editor file arguments. Page lines 323–330.

> bash.1 supports the shell mechanics: a quoted here-document is not expanded, 'read -r' reads a line, case matches patterns in turn, and printf writes formatted output. git.adoc says GIT_EDITOR 'is used by several Git commands when, on interactive mode, an editor is to be launched', and git-rebase.adoc says 'reword' edits a commit's message while plain fixup omits the folded commit's message. The script depends on the message file arriving as "$1" with the commit subject on its first line. No captured candidate states that Git passes the commit-message file path as the editor's first argument. The same unsourced premise as GDD3-074 leaves the script's interaction with Git unestablished.

### GDD3-076, UNSUPPORTED

Editor launch environment. Page lines 332–333.

> chmod.1 supports 'chmod +x' ('The operator + causes the selected file mode bits to be added' with x meaning execute). git.adoc supports the two variables' roles, and git-rebase.adoc supports 'git rebase -i <upstream>'. bash.1 is not a candidate for this claim, so no captured candidate establishes that a 'NAME=value command' prefix places both variables in git rebase's environment for that one command. The run also depends on the scripts receiving the edited file as "$1", which is unsourced (see GDD3-074/075).

### GDD3-081, UNSUPPORTED

Search exit status. Page line 352.

> Most expectations follow from the given premises. The todo folds six commits into two, so --count prints 2 and there are two subjects. The cumulative patches equal draft_tip's tree, and diff-options.adoc says --exit-code exits 0 with no output when nothing differs. The scripts live outside the work tree, so short status is empty. rev-list main..HEAD names both surviving commits, and grep.c returns 1 ('ret = !hit') when nothing matches. The troubleshooting hints follow from git-rebase.adoc's pick/fixup semantics. The clause 'The conditional fails on ... a search error' is unsourced. grep.c reports errors through die() and similar calls, but no candidate gives their exit status. Nothing establishes that a git grep error exits with a status other than 1, so an error could still satisfy 'test "$?" -eq 1'.

### GDD3-084, UNSUPPORTED

Rebase conflict behavior. Page line 380.

> git-rebase.adoc supports one-by-one replay onto the upstream ('Replay the commits, one by one, in order'), stopping 'at the first problematic commit' with conflict markers, then resolving with git add and continuing. Choosing 91, and the point that jumping straight to 92 merges the two increments, are derivable scenario outcomes. The Git-behaviour assertions are not established. No candidate explains when a replayed change conflicts: here an 80->81 edit replayed onto 90, then an 81->82 edit replayed onto 91. Nor does any candidate say the conflict markers present both sides' values (90 and 81). That needs captured merge or conflict-presentation documentation.

### GDD3-085, UNSUPPORTED

Rebase conflict behavior. Page line 387.

> The procedural parts are supported. git-rebase.adoc says a conflicted rebase stops and the conflict is marked resolved with `git add <filename>` before `git rebase --continue`. git-ls-files.adoc defines `-u` as showing unmerged files. git.adoc says GIT_EDITOR overrides the editor. bash defines `:` as "No effect" with status zero. git-rebase.adoc also says the merge backend opens an editor after a conflicted `--continue`, so a no-op editor keeps the message. The first sentence is a factual prediction about Git's merge behavior and remains unsourced. It says replaying 80->81 onto main's 90 and replaying 81->82 onto the chosen 91 both stop with a content conflict. No captured candidate states when overlapping edits to the same line conflict. git-rebase.adoc only says what happens "If there is a merge conflict". git-status.adoc only describes how unmerged paths are reported. The packet has no captured source for the conflict rule (for example git-merge's description of conflicting changes).

### GDD3-086, UNSUPPORTED

Rebase conflict behavior. Page lines 390–403.

> The individual commands are documented in the candidates: `git rebase main`, `git ls-files -u` (unmerged files), `git add` resolving a conflict, `GIT_EDITOR=:` (git.adoc override plus bash's no-op `:`), the `main..HEAD` range, `--reverse` and `git status --short`. Two gaps remain. (1) The sequence only works if both the rebase and the first `--continue` stop on a conflict. No candidate states the merge rule that makes 80->81 over 90 and 81->82 over 91 conflict. (2) The `--oneline` option of `git log` is undefined in the captured text. git-log.adoc and rev-list-options.adoc only reference the uncaptured file (`include::pretty-options.adoc[]`), and rev-list-options mentions `--pretty=oneline`, not the `--oneline` shorthand.

### GDD3-088, UNSUPPORTED

Parent links after branch deletion. Page line 412.

> The claim states that, after the squash merge and `git branch -D old-base`, "The API branch still starts from the old database commit." git-branch.adoc says only that the branch name (and its reflog) is deleted and that `--force` allows deletion "irrespective of its merged status". It does not say the commit survives or that a descendant's parent link is unaffected. The GitHub merge-methods page describes the pull-request "Squash and merge" button, not `git merge --squash`. The captured git-merge.adoc lists `[--squash]` only in the synopsis, because its options come from an uncaptured `include::merge-options.adoc[]`. No candidate establishes the persistence of the old parent.

### GDD3-089, UNSUPPORTED

Squash merge staging behavior. Page lines 415–428.

> Most commands are documented. `git switch -c` creates a branch at the start point. `git add` and `git commit -m` stage and record changes. `git branch -D` is "Shortcut for `--delete --force`" and deletes "irrespective of its merged status". `--graph` and `--all` are defined in rev-list-options. Two gaps remain. (1) The block relies on `git merge --squash old-base` staging the change without creating a commit, so that the next `git commit` records the squash. The captured git-merge.adoc has `--squash` only in its synopsis, and the option text is in the uncaptured merge-options.adoc. (2) `git log --oneline` is undefined in the captured text, which only shows `include::pretty-options.adoc[]`.

### GDD3-090, UNSUPPORTED

Parent links after branch deletion. Page line 436.

> git-rebase.adoc supports the method. `--onto` takes "any valid commit, and not just an existing branch name", so an ID works after the name is gone. Rebase replays only the commits on the branch since it branched off from <upstream>, so using the old tip as <upstream> excludes the database history and `--onto main` sets the destination. The first sentence is a Git-behavior fact: "The old database tip is still the parent of the API change" after the squash merge and branch deletion. The only candidates are git-rebase.adoc and the page itself, and neither independent source states that a commit's parent is the HEAD it was created on or that deleting a branch name leaves that link intact.

### GDD3-091, UNSUPPORTED

Log option definitions. Page lines 444–448.

> Almost all of the block is supported. revisions.adoc says a `^` suffix "means the first parent". git-rev-parse.adoc says object names are output "in SHA-1 form" by default. git-rebase.adoc documents `--onto <newbase>` with `<upstream> <branch>`, as in `git rebase --onto master next topic`. git-log.adoc defines `origin..HEAD` as commits reachable from HEAD but not origin. diff-options.adoc defines `--name-only`, and git-status.adoc defines `--short`. Because old_tip is dependent^, exactly the tip commit is replayed. The remaining gap is that `git log --oneline` is undefined in the captured git-log.adoc and rev-list-options.adoc, which only reference `include::pretty-options.adoc[]`.

### GDD3-092, UNSUPPORTED

Transplant troubleshooting and empty commits. Page line 451.

> The expected results follow from the sources. With old_tip=dependent^, rebase replays the one API commit onto main, so main..HEAD holds one commit. The only path that differs from main is the new api.txt (diff-options `--name-only`), and the short status is empty. The troubleshooting sentence is not supported. It ties a two-commit history to the old boundary the learner chose. git-rebase.adoc says that by default a commit that becomes empty after rebasing "will be dropped. This is the default behavior", and that a commit already having an equivalent in <upstream> is not listed. If main contains the squash commit, a replayed database commit therefore disappears whatever boundary was chosen. No candidate shows the boundary choice alone producing two commits or a database path. Only main lacking the squash commit is supported as a cause.

### GDD3-096, UNSUPPORTED

Git editor file arguments. Page lines 475–482.

> Several parts are supported. git.adoc says GIT_SEQUENCE_EDITOR "overrides the configured Git editor when editing the todo list of an interactive rebase". git-rebase.adoc shows todo lines as `pick <hash> <subject>`, and replacing "pick" with "edit" stops after that commit. bash documents a quoted here-document delimiter (no expansion), and chmod documents the execute bit. The script's core assumption is unsourced: it reads and rewrites the todo list through "$1", that is, it assumes Git invokes the sequence editor with the todo file's path as its first argument. No captured candidate (git.adoc, git-rebase.adoc, bash, cat, chmod) states how the editor command is invoked or what arguments it receives.
