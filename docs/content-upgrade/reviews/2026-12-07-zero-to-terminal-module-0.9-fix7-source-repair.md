# Software and Packages repair for fix round 1

The [full source round](2026-12-06-zero-to-terminal-module-0.9-fix6-full-source-round.md) found nine unsupported claims and six material omissions. This repair binds narrower statements to the existing sources, backs lesson descriptions with the sections they describe, and preserves both the Ubuntu/Debian and macOS practice paths. GPT-6.2 Sol (OpenAI, Codex) prepared the repair under the [single-page exception on #2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627).

## Lesson metadata

The declared title is **Module 0.9: Software and Packages**, also used by Module 0.8's Next Module link. The declared slug is `prerequisites/zero-to-terminal/module-0.9-software-and-packages`, the target of Module 0.10's prerequisite link. The lesson retains `revision_pending: false`, the frontmatter setting read by the title component to decide whether to show the revision banner. The source and acceptance work is tracked in the review record.

The complexity remains `[MEDIUM]` for this long-form foundational read for absolute beginners. The prerequisites are file navigation and basic networking. The lesson starts with executables and installation, then asks learners to compare platform commands, inspect dependencies, and diagnose package output without a recipe. The body marker is authoritative under the project rubric.

The 80–100 minute planning estimate retains the range listed in the track index. It budgets 60–80 minutes for reading and quiz, including the predictions and worked examples, plus 20 minutes for the hands-on exercise from the lab time listed in the lesson. The estimate describes a learner schedule. No learner timing study was performed.

## Full-round findings

| Finding | Repair and evidence |
| --- | --- |
| S09-001, S09-126 | Keep the declared title and route. The previous module names “Module 0.9: Software and Packages”. The next module links to `/prerequisites/zero-to-terminal/module-0.9-software-and-packages/`. |
| S09-127 | Bind the declared value to the repair record and the frontmatter reader. The title component evaluates `revision_pending === true`. |
| S09-134, S09-003 | Bind the complexity to the rubric and the scope above. The rubric says the “body marker is the single source of truth”. The existing time label names reading and hands-on practice. Its claim cites the planning basis above and the track index. |
| S09-039 | Scope the query to APT and installed packages on Debian and Ubuntu. dpkg-query(1) describes the “installed package status database”. apt(8) documents available versions and `apt-cache` says “depends shows a listing of each dependency a package has”. |
| S09-048 | Name APT in the sentence and use apt(8) with deb-control(5) and apt-get(8). The apt(8) install entry says it can “select versions from this release for dependencies of this package”. apt-get(8) states that it retrieves and installs the packages required by the named packages. |
| S09-090 | Make the row about Kubernetes. The Linux guide lists install methods, links to the macOS and Windows guides, and says “You must use a kubectl version that is within one minor version difference of your cluster”. |
| S09-144 | Give the learner a condition to check, “When the tool appears in the package catalog for your machine”. The earlier examples identify the respective OS paths. apt(8) and the Homebrew manual document the operations. |
| O01 | Claim the lesson description against its source code, package manager, privilege, dependency, and package operations sections. |
| O02 | Claim the exercise progression against Tasks 1–6, including the two sets of hints and the simulated transcripts. |
| O03 | Ask the learner to record the results on the machine used for practice. The exercise gives the two OS paths. |
| O04 | Ask the learner to check refresh output for errors before installing. The APT case cites apt-get(8), which says “Fail the update command if any error occured, even a transient one”. |
| O05 | Keep the three-question exercise and point to the earlier commands. The claim cites the three prompts and the search, list and version examples. |
| O06 | Claim the first hint against both package-manager manuals, head(1) and htop(1). The Homebrew manual says “List all installed formulae and casks” and “Perform a substring search of cask tokens and formula names for text”. head(1) specifies “print the first NUM lines” and htop(1) says “Output version information and exit”. |

## Class census

The page and all 192 parent claim spans were searched for the seven finding classes. The review also covers table cells, solutions, and hints whose material statements can be missed by a heading scan.

| Class | Members and disposition |
| --- | --- |
| Metadata | Lines 2–16 contain the frontmatter, complexity and estimate. Bind title, slug, revision marker, complexity and estimate as above. The sidebar order and Killercoda frontmatter retain their sibling, scenario and repository evidence. The two prerequisite links retain their page targets. |
| Scope | The generic package and database descriptions on lines 33, 35, 110, 112 and 133 now name the managers their sources support. Narrow lines 197, 337, 414, 422 and 446 to Debian or APT and line 400 to Kubernetes. The comparison at 121–131, command summaries at 385–387 and 399, and quiz at 428 already have sources for each manager they name. |
| Command evidence | The dependency claim at 176 adds apt(8). The install plan and privilege cases at 121, 148, 182, 408, 498, 518 and 524 use the APT docs and implementation that cover `apt`. The update and simulation examples at 283, 411, 446, 466, 480, 492 and 691 distinguish `apt` from `apt-get`. The Task 2 confirmation option and Task 1 scripting-counterpart claim bind both commands' evidence. |
| Inference or advice | Lines 26, 385, 401, 422 and 701 align the platform or exercise choice to documented examples. The other Patterns, Alternatives and Common Mistakes rows at 386–414 ground decisions in catalog refresh, metadata lookup, path resolution, privilege, installation simulation, and upgrade or removal behavior. The setup, quiz, and cleanup instructions use the same sourced premises or specify the learner's choice and success criteria. |
| Lesson and exercise descriptions | Add claims at lines 37, 148, 458, 566, and 642. The outcomes at 24–29, OS examples at 131, and practice descriptions already present in the seed cite the portions of the lesson they describe. |
| Exercise conditions and results | Lines 460 and 480 give actions and cite the exercise or manual. The root-shell branch at 486 and the Task 5 success condition at 636 cite the exercise. Existing evidence covers the example workspace at 251–257, simulation at 492–498, the tree output at 544–555, diagnostic outcomes at 691–695, and the cleanup check at 721. The unused-folder direction at 536 is a learner instruction. |
| Command behavior omissions | Add evidence for Task 3's install plan at 524 and the Task 4 hint at 574. The corresponding examples at 353–369, Task 4 output at 600, and Task 5 hint and solution at 610–636 already have command evidence. The text at 560 uses the exercise's expected missing-directory case to distinguish an error from a missing executable. |

## Editorial review dispositions

The first pinned editorial review scored the module 34/40 and practice 22/25, with every dimension at least 4. It withheld approval over two pre-existing teaching gaps. The coordinator approved the following corrections and one confirmation on the revised bytes.

| Class | Page-wide census and disposition |
| --- | --- |
| Recall before teaching (`ED-ZTT09-01`) | At 371, introduce `brew deps htop` before Task 5 asks macOS learners to choose dependency inspection commands (606 and 610, revealed at 628). The Homebrew manual says the command displays “actual runtime dependencies” for installed formulae. Task 4 uses the search examples at 311–321 and the list, pipe, and version examples at 353–369. Task 5 uses the earlier `brew outdated` example at 277–280 and metadata examples at 339–375. Task 6 transfers those skills to new inputs. The command recipes and hints stay in place. |
| An unexplained command in an example or summary (`ED-ZTT09-02`) | At 402, use the commands learners saw at 353–363, `apt list --installed` and `brew list`. At 283, identify `apt-get update` as the script-friendly catalog refresh when it first appears. The apt(8) manual says scripts “should prefer using these commands”, referring to apt-get(8) and apt-cache(8). The other summaries name commands already explained in the privilege, package operations and metadata sections. The introductory platform table gives each command's install purpose. The tree examples, version checks and simulation each explain the flag or purpose before asking the learner to use it. |
