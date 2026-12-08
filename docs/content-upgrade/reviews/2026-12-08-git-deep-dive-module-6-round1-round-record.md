# Git Deep Dive 6 source verification round 1

Claude Opus 5.5 supported 120 of 138 claims and marked 18 unsupported. The whole-page census found zero material omissions, and zero top-level claims were contradicted. Of 112 premise judgments, 105 were supported, six were unsupported, and one was contradicted. The source receipt builder exited 1 with `claim_verdict` and `retryable: false`, first refusing `GDD6-025`. The round produced no receipt for the ledger check. [Combined verdicts](2026-12-08-git-deep-dive-module-6-round1-source-verdicts.json)

## Frozen inputs

Preparation PR #4491 landed the English lesson at `2357cacea15fef173e9cbd652de81476a82ac105`. The page Git blob is `5b8cf13f313f91daa0da6902ac67a8eeb82ab641`. The page SHA-256 is `2ba7e857441d1173b49b6a18e62b7c68ba2e64474add6acdd1b82e02d8aae1ad` and the canonical seed SHA-256 is `e74419003f8e97f4ecf9bc18fbf63108f81f2a665ab929cbbc38f62204b1bf22`. GPT-6.2 Sol (OpenAI, Codex) prepared the page and seed. [Preparation PR](https://github.com/kube-dojo/kube-dojo.github.io/pull/4491) · [Canonical seed](../../citation-seeds/prerequisites-git-deep-dive-module-6-troubleshooting.json)

The round baseline `6e0438171fad746b946889f1ea39c895befde6d8` carried the same page, seed and proof bytes. The preparation archive SHA-256 is `60f2582e8037181ff854781109c01f9552bfdf43e0a1cc4420c8c96622f348af`. All 116 manifest entries verified. The current main builder produced packet SHA-256 `b00e7581acd7e86bc5c3d55b96af1220f68a8faabb1bdde8c3be4a2eed35bebd`, matching the staged packet byte for byte. The runner replayed 43 external captures. Four further candidates came from Git blobs. The reduced packets matched the 12-batch plan at unpublished commit `01b8aa736864dde3edee48beb64ba8a88a74057a`. Batch 1 checked its 12 selected claims and the other 126 census entries against the whole page. The local module verifier passed its command-output arithmetic check. [Source receipt procedure](../source-receipt-procedure.md)

## Independent editorial and lab evidence

Gemini 4 Neon High (Google, native AGY) passed the final editorial at `48345c329613bb7fc20ad43becb1f24ca751f655` with 35/40 for the lesson and 22/25 for the lab. Its reply SHA-256 is `639e99d8eec4b29ce29b92d2c6764b5747076102cd9a8f6820459c34a6c801c0`. The guidance editorial record approves all 35 entries on the landed page digest. Its SHA-256 is `4b2e405448f0d4d8e86003aa1f7db8edcb6e2d5e50b9107a0e8e1c18974ce790`. [Preparation record](2026-12-08-git-deep-dive-module-6-source-repair.md)

The main-push lab job ran at the preparation merge and passed seven required blocks, all 52 learner statements and 43 state assertions in Git 2.56.1. The proof SHA-256 is `8c1cfc781225544c81e72770ba9a5e73f13839437b4f698e72b0e8d66366da97`. The artifact manifest and statement digests verified against the hosted index. Its SHA-256 is `d0b685e050e6f0133a99431e37605e0fca09566a508d7e9b60c9a85b71896589`. The frozen seed contains zero `lab_run` candidates. [Main lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48051356195/job/147434114318) · [Sealed observations](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48051356195/artifacts/16165841128)

## Validated batches

All accepted replies came from Claude Opus 5.5 (Anthropic), attested by the native Claude Code stream. Two batches ran concurrently at the start. The remaining batches ran one at a time. A native launch for batch 5 was refused before task creation. The AGY fallback returned a reply with prose before its JSON, which the builder rejected. A fresh native attempt supplied the valid batch 5 reply.

| Batch | Task | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-36-gdd6rounds1-b01a` | `5174ed9e6b874f0fb0a8850bf0d78a7b` | 12 | 0 | 0 | 0 |
| 2 | `turn-kd-36-gdd6rounds1-b02a` | `90e619a71e4e4e43a3d6b10c97bba302` | 12 | 0 | 0 | 0 |
| 3 | `turn-kd-36-gdd6rounds1-b03a` | `6604fe242c0842c28063d7e8221d69ba` | 11 | 1 | 0 | 0 |
| 4 | `turn-kd-36-gdd6rounds1-b04a` | `3c90a240e47748eb9d73ed109813b384` | 11 | 1 | 0 | 0 |
| 5 | `turn-kd-36-gdd6rounds1-b05c` | `2bb787c98a27405d9b2fa570b5039636` | 10 | 2 | 0 | 0 |
| 6 | `turn-kd-36-gdd6rounds1-b06a` | `68b12af8b5a44d3e800017d4a06e1f42` | 8 | 4 | 0 | 0 |
| 7 | `turn-kd-36-gdd6rounds1-b07a` | `d3ab836be0a44b459e35d2708f87499a` | 10 | 2 | 0 | 0 |
| 8 | `turn-kd-36-gdd6rounds1-b08a` | `98da79f2aba74a93a1d0b099906f22e2` | 9 | 3 | 0 | 0 |
| 9 | `turn-kd-36-gdd6rounds1-b09a` | `03a08647741747508037dbdb4317a2a9` | 12 | 0 | 0 | 0 |
| 10 | `turn-kd-36-gdd6rounds1-b10a` | `5dad32f9543d4f59a7875a32f639392c` | 9 | 3 | 0 | 0 |
| 11 | `turn-kd-36-gdd6rounds1-b11a` | `85ecb437d2234d4d8618999d602aadea` | 10 | 2 | 0 | 0 |
| 12 | `turn-kd-36-gdd6rounds1-b12a` | `c033ab293a874ac0ad04932bed288538` | 6 | 0 | 0 | 0 |

The combined verdicts have SHA-256 `ba5d91e6e8ec55c80d2b6b01bf7600687eaa8508f5db50839102261745f78ce9`. Each valid reply passed the packet binding, coverage and literal quotation checks.

## Finding classes

| Class | Meaning | Claims, premises, and omissions |
| --- | --- | --- |
| Bisection history with repeated transitions | The retained sources do not establish the single-transition assumption or what happens after a fix and reintroduction. | `GDD6-025` |
| Blame line-range syntax | The captured blame options include the separate line-range format by reference. The capture omits regex starts and positive offsets. | `GDD6-036` |
| Blame ignore-file errors | The retained sources show why the empty option clears previously read entries. The file parser's open-error and path behavior are missing. | `GDD6-045` |
| Git grep refs as tree operands | Several candidate sets document the tree operand but omit how a tag or branch name resolves to a tree for the command. | `GDD6-050`, `GDD6-G08`, `GDD6-G08.I2`, `GDD6-G14`, `GDD6-G14.I1`, `GDD6-G21`, `GDD6-G21.I1` |
| Git grep fatal exit status | The captured grep implementation shows calls to die but omits their exit status. The no-match status has separate support. | `GDD6-056` |
| Git grep current-directory scope | The source passes the pathspec flag without defining the default search scope below the repository root. | `GDD6-057` |
| Git log format escaping | The pretty-format documentation defines the placeholders but omits how comma-bearing values are emitted. | `GDD6-060` |
| Bisect classifier status and interrupt handling | The cited status range contradicts the declared premise about all statuses above 125. The captured Bash behavior does not establish how the Git parent proceeds after a terminal interrupt. | `GDD6-G19`, `GDD6-G19.P1`, `GDD6-G19.I2` |
| Git init empty template and setup environment | The retained setup references omit the empty --template value and Git’s handling of GIT_CONFIG_PARAMETERS. The example uses these controls when creating the disposable fixture. | `GDD6-069` |
| Git date and author filter inputs | The retained references omit accepted date syntax and offset handling for the fixture dates and audit bounds. The audit query also needs evidence for the anchor at the start of the recorded author name. | `GDD6-070`, `GDD6-G33`, `GDD6-G33.I2`, `GDD6-089` |
| Boundary-check revision and fixture evidence | The retained sources omit first-parent shorthand for the snapshot command. The stated fixture outcomes also lack a bound lab observation in the frozen seed. | `GDD6-083` |
| Fixture path and formatter identity | The repair record describes the sequence but leaves the copy and final rollout paths unspecified. The candidates do not establish which commit last touched prod.env. | `GDD6-G31`, `GDD6-G31.P2`, `GDD6-086` |

## Verifier findings

### GDD6-025, UNSUPPORTED

Bisection history with repeated transitions. Page line 59.

> Partly supported: git-bisect.adoc L28-35 says bisect narrows between supplied good/bad endpoints using your answers, and L378-386 says --first-parent follows only first parents and can identify a merge as introducing a bug while the merged branch had broken commits. No candidate states that bisection assumes a single good-to-bad transition or that a fix followed by a reintroduction breaks that assumption; bisect.c only covers a bad merge base (bug fixed between bad and good), a different case. That sentence is unsourced, so the whole claim is not established.

### GDD6-036, UNSUPPORTED

Blame line-range syntax. Page line 100.

> The regex start (/resources:/, first matching line) and +offset semantics (up to N lines counting the matching line) are defined in line-range-format.adoc, which blame-options.adoc only includes by reference ('include::line-range-format.adoc[]'); that file is not among the captured candidates. git-blame.adoc and blame-options.adoc snapshots do not state regex or +N behavior.

### GDD6-045, UNSUPPORTED

Blame ignore-file errors. Page line 111.

> The later parts are supported: --ignore-rev ignores a named revision, and git log --follow continues a single file's history beyond renames. blame.c build_ignorelist parses each listed file in order and clears the set at "", and the docs say "" clears revs from previously processed files. But no captured source says that an unreadable or absent ignore-revs file makes blame fail. That behavior would be in oidset_parse_file_carefully in oidset.c, which was not captured. The sources also do not say how a configured relative path resolves in an older checkout. So the failure claim and 'must still be readable' are unestablished.

### GDD6-050, UNSUPPORTED

Git grep refs as tree operands. Page line 143.

> git-grep.adoc supports the rest: the default searches tracked files in the work tree, so tracked generated files are included, and --untracked is needed for untracked files. --cached searches index blobs, and <tree> searches blobs in the given trees, not the working tree. But no captured source says that a tag or branch name is accepted as a <tree> argument. gitglossary.adoc was captured only as an include stub with no tree-ish definition, and gitrevisions was not captured.

### GDD6-056, UNSUPPORTED

Git grep fatal exit status. Page line 153.

> Sentence 1 is supported: builtin/grep.c ends with `ret = !hit;`, so no hit returns 1. Sentence 3 follows from searching only the given trees. Sentence 2 is not established. grep.c shows fatal paths calling die(), e.g. `die(_("unable to resolve revision: %s"), arg);`, but no candidate (grep.c, git-grep.adoc, git.adoc) gives die()'s exit status or otherwise shows that a fatal error is distinguishable from status 1. git.adoc's only fatal-error text concerns GIT_EXTERNAL_DIFF exit codes.

### GDD6-057, UNSUPPORTED

Git grep current-directory scope. Page line 155.

> Partly supported. git-grep.adoc says <tree> arguments make grep search blobs in the given trees. grep.c grep_object prefixes each tree's output base with its name and ':', which attributes each hit to one snapshot. The first two sentences are unsupported. No candidate states that a plain search from a subdirectory is limited to that subdirectory. grep.c only passes the flag name PATHSPEC_PREFER_CWD to parse_pathspec, and its effect is not defined in the captured text. --full-name concerns output paths, not scope, so matching vocabulary is insufficient.

### GDD6-G08, UNSUPPORTED

Git grep refs as tree operands. Page line 157.

> P1-P3 and I1 are supported. I2 is unresolved: the advice says to grep a release ref, but no G08 candidate shows that git grep accepts a tag or branch name as its <tree> operand. The only proof is builtin/grep.c grep_object, which is not among this claim's candidate_source_refs.

### GDD6-G08.I2, UNSUPPORTED

Git grep refs as tree operands. Page line 157.

> git-grep.adoc names only <tree> and 'given tree objects'. No G08 candidate (git-grep, git-log, diff-options, git-fetch) states that a ref name such as a release tag is accepted and peeled to its tree.

### GDD6-060, UNSUPPORTED

Git log format escaping. Page line 165.

> Sentences 1-2 are supported by pretty-formats.adoc: `+%H+:: commit hash`, `+%h+:: abbreviated commit hash`, `+%an+:: author name`, `+%aI+:: author date, strict ISO 8601 format`, `+%cI+:: committer date, strict ISO 8601 format`, `+%s+:: subject`. Sentence 3 is not established. No candidate text states that placeholder expansions are emitted without escaping or quoting. The printf-like description and the sample output contain no comma-bearing value, so the negative claim rests on absence of documentation.

### GDD6-G14, UNSUPPORTED

Git grep refs as tree operands. Page line 180.

> P1 is supported, but the advice passes a release ref (tag or branch) where git-grep documents <tree>. The captured gitglossary snapshot is only an include stub, and no candidate states that a ref or commit-ish is accepted as <tree>. I1 is unresolved, so the advice cannot be accepted. Capture glossary-content or gitrevisions tree-ish text.

### GDD6-G14.I1, UNSUPPORTED

Git grep refs as tree operands. Page line 180.

> git-grep speaks only of tree objects; the gitglossary capture contains no glossary content (include stub), and no candidate defines tree-ish or says a tag or commit name resolves to a tree for git grep.

### GDD6-G19, UNSUPPORTED

Bisect classifier status and interrupt handling. Page line 200.

> Using 125 for missing input is supported, and statuses >=128 abort (I1). Declared P1 is contradicted as worded: 126 and 127 are bad, not abort. I2 is unresolved: Ctrl+C signals the whole foreground process group per bash. No candidate shows that git bisect run survives to read the classifier status or start another test.

### GDD6-G19.P1, CONTRADICTED

Bisect classifier status and interrupt handling. Page line 200.

> 125 means skip, but "higher statuses" includes 126 and 127, which the manual classifies as bad (1-127 except 125). Only codes outside that range abort, and builtin/bisect.c aborts on >=128. Restate as 128 or higher.

### GDD6-G19.I2, UNSUPPORTED

Bisect classifier status and interrupt handling. Page line 200.

> The bash candidate says ^C sends SIGINT to every process in the terminal's process group. No candidate describes how git bisect run handles SIGINT. The claim that remapping to 125 would let another test start is unverified.

### GDD6-G21, UNSUPPORTED

Git grep refs as tree operands. Page line 228.

> P1-P3 are supported, but the advice depends on passing a tag name where git grep expects <tree>. No candidate states that a tag resolves to a tree for git grep; the gitglossary capture is only a stub with an unexpanded include::glossary-content.adoc[]. That leaves I1 unresolved.

### GDD6-G21.I1, UNSUPPORTED

Git grep refs as tree operands. Page line 228.

> git-grep.adoc names only <tree>/tree objects and mentions no tags or tree-ish arguments. grep(1) and regex(7) do not apply. The gitglossary capture has no glossary content, so no tree-ish definition is available.

### GDD6-069, UNSUPPORTED

Git init empty template and setup environment. Page lines 261–276.

> Most commands are supported: pwd -P, GIT_CONFIG_GLOBAL=/dev/null, GIT_CONFIG_NOSYSTEM, mktemp -d, mkdir, git init -q/-b, rev-parse --show-toplevel and local config writes. The block also runs `git init ... --template=` with an empty value. git-init.adoc only documents --template=<template-directory> and says that argument selects the template directory. No candidate defines an empty value, and under set -e a failure would abort setup. GIT_CONFIG_PARAMETERS is also undocumented in the candidates, although unsetting it is harmless.

### GDD6-070, UNSUPPORTED

Git date and author filter inputs. Page lines 278–280.

> git.adoc supports the roles of GIT_AUTHOR_DATE and GIT_COMMITTER_DATE as the author and committer dates of new commits, and bash(1) supports positional parameters in functions. Neither documents the value syntax `2025-01-0NT10:00:00+00:00`. git.adoc defers valid formats to git-commit(1), and git-commit.adoc contains only an unexpanded include::date-formats.adoc[]. No candidate establishes that Git accepts this date string.

### GDD6-083, UNSUPPORTED

Boundary-check revision and fixture evidence. Page lines 454–472.

> Most commands are documented in this claim's candidates: the bisect run exit-code rule, refs/bisect/bad after the run, bisect log, reset to the commit checked out before start, rev-parse --verify, --no-pager in git.adoc, the fuller format, branch --show-current, status --porcelain and Bash OR lists. However, the block exports "$boundary^:deployment.yaml" as the parent snapshot and asserts that it passes. No candidate for GDD6-083 defines <rev>^ as the first parent. git-show only shows next~10:path, git-rev-parse.adoc only includes revisions.adoc, and revisions.adoc is not in this claim's candidate_source_refs. The asserted statuses 1 and 0 and the restored main branch and tip are fixture expectations, and no lab_run source is bound.

### GDD6-G31, UNSUPPORTED

Fixture path and formatter identity. Page line 493.

> P2 is not supported by any candidate, so the advice cannot be accepted.

### GDD6-G31.P2, UNSUPPORTED

Fixture path and formatter identity. Page line 493.

> The repair note lists the fixture steps: add a copy, then later indent the copied setting and add a rollout note. It never names prod.env as the file holding the copy, and it does not say which file the later rollout note changes. So no candidate establishes that the last commit touching prod.env is the indentation. The page's setup code shows this, but the lesson cannot be cited as a premise source.

### GDD6-086, UNSUPPORTED

Fixture path and formatter identity. Page lines 501–506.

> The candidates document the command mechanics: -L with numeric, +offset and regex ranges, -w, --ignore-rev, -C given twice, the git log -3 style count limit, path limiting and %H. However, the block stores the latest commit touching prod.env as `formatter` and ignores it as the formatting revision. No candidate establishes that this commit is the indentation commit. The repair note does not name prod.env or say which file the later rollout note changes. This is the same gap as GDD6-G31 P2.

### GDD6-G33, UNSUPPORTED

Git date and author filter inputs. Page line 527.

> P1, P2, P3 and implied I1 are supported, but implied I2 (Git interprets the ISO 8601 bounds with an explicit +00:00 offset as UTC instants) has no candidate evidence, so the 'explicit UTC bounds' part of the advice is unresolved.

### GDD6-G33.I2, UNSUPPORTED

Git date and author filter inputs. Page line 527.

> Candidates only show --since/--until take a <date> parsed by approxidate(); no captured page documents the accepted input syntax or offset handling (date.c or DATE FORMATS not captured), and no lab_run source is bound.

### GDD6-089, UNSUPPORTED

Git date and author filter inputs. Page lines 535–549.

> Most mechanics are documented (--since-as-filter, --until, --author regex, %H/%an/%aI/%cI/%s, --name-status, fuller, --no-pager, branch --show-current, blame -L). Two material behaviours the Task 5 answer relies on are not: (1) that the ISO 8601 bounds with +00:00 are parsed as UTC instants (no date-input syntax in candidates); (2) that '^Lab Learner' anchors at the author name, since rev-list-options says the pattern matches 'author/committer header lines' and the field-stripping in grep.c is not captured. No lab_run observation is bound.

## Deployed smoke

The active Pages deployment at `6e0438171fad746b946889f1ea39c895befde6d8` served the reviewed lesson with HTTP 200. All 5 expected strings were present. The smoke record SHA-256 is `0ada781dad7bd7df0f1137ab041e6e2c1e35baf94dbd8fce9f554117b1f7d854`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48053591313) · [Deployed smoke](2026-12-08-git-deep-dive-module-6-round1-deployed-smoke.json)

The Prerequisites lead owns the source repair and any later ledger adoption.
