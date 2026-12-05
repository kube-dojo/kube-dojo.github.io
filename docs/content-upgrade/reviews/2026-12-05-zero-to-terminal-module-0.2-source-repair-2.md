# Source repair 2: prerequisites/zero-to-terminal/module-0.2-what-is-a-terminal.md

This is the repair record for the round-2 negatives of Zero to Terminal 0.2 (#2278). Page blob `8b6cca3fb3f0585d66c6857ef3a7750d3759d289` (SHA-256 `3007a6fb…`) becomes blob `f2f3c2fa1f3edf48891f51d223aea3da28f7adf0`, SHA-256 `7930d30a4abc5827e84ec0a4962dfcabed0209a7c030c7bff1a3951133990638`. Repair author: `claude-opus-5-5` (anthropic), task `cto-fa49-ztt02fix-opus`. Page author of record: `gpt-6.2-sol` (openai).

## Parent evidence

Round 2 ([record](2026-12-05-zero-to-terminal-module-0.2-round2-source-round.md), verdicts [`…-round2-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.2-round2-source-verdicts.json), SHA-256 `30765724…`) is complete: 149 SUPPORTED, 3 UNSUPPORTED, 1 CONTRADICTED and 5 omissions, all from AGY `gemini-4-neon-high` (google). It is the prior set for the next fix round (procedure section 3). The new seed declares parent seed `sha256:e2de4795…`.

## Dispositions

Line numbers are those of the repaired page.

| Item | Old line | Finding | Disposition |
|---|---|---|---|
| T02-098 | 327 | No candidate shows that closing the terminal discards error messages | Row removed (material cut below). No captured source supports the consequence, and the recovery it pointed to stays taught at 263, 287, 360 and in task 6. |
| T02-107 | 349 | No candidate supports "a GUI dashboard to notice that an application is unhealthy" | Now (346): a GUI dashboard shows when server requests rise and fall (Grafana "Read change over time"), then terminal commands collect logs (kubectl quick reference), check the user (whoami), record timestamps (date) and run the same commands again (MDN, bash). One claim with all six candidates. |
| T02-168 | 349 | Same sentence, different candidates: no candidate for collecting logs | Removed from the inventory as a duplicate of T02-107, which now carries the kubectl candidate. |
| T02-172 | 641 | The label "DEC VT100 User Guide: Operating Information" contradicts the captured title | Label is now the captured title, "Digital VT100 User Guide: Operator Information" (629). The in-body link at 350 also says "Digital VT100 User Guide". |
| Omissions | 610, 612-615 | Sources entries assert source content with no covering claim | Class closed: every Sources line now has an inventory claim (census below). |
| Sources class | 610-637, 640, 642 | 30 Sources lines without a claim | 28 new claims (T02-177 to T02-204), each citing that line's capture. Two lines removed: the `about_psreadline` entry (its subject, PSReadLine as the console's command-line editor, is stated by the `about_psreadline_functions` page already listed) and the `less` manual (no longer used, nit 1). |
| Editorial nit 1 | 293, 373-377 | `less` used without being taught | Removed the `less` sentence and Question 1; the remaining questions are renumbered 1-7. Transcript B still covers output that does not return the prompt. |
| Editorial nit 2 | 362 | "Bash can resolve that spelling differently" is vague | Now (359): "Bash looks up the name exactly as typed, so `Echo` is not the `echo` builtin". The reviewer's wording ("does not run `echo`") was not taken: on a case-insensitive filesystem, a PATH search can still find an `echo` program, so the new text claims only what bash(1) states. |
| Editorial nit 3 | 251 | Unquoted and quoted `Hello World` print the same line | Now (251): the command receives two arguments versus one; in Bash, `echo` prints its arguments separated by spaces, so both look the same; the split matters for a filename with a space (bash(1) `echo`). |
| Editorial nit 4 | 71 | The illustration asks the reader to find a rule in untaught syntax | Now (71): the naming rule is `"backup_$f"`, which builds each destination by putting `backup_` before the old name, and the rest of the line can be skipped. |
| Editorial nit 5 | 263 | "PSReadLine" used as a behavior name | First use (263) now says "PSReadLine, the console's command-line editor". Later uses at 287 and 360 keep the name. |
| Editorial nit 6 | 600 | Checklist omits the PowerShell prompt form | Now (590): "…`$`, `%`, or PowerShell's `PS` and `>`". T02-157 gains `about_prompts` as a candidate. |
| Editorial nit 7 | 303 | "compare with documentation" with no help command shown | Now (301): "something specific to search or ask about." |
| Editorial nit 8 | 8 | `[MEDIUM]` tier for an absolute-beginner page | Not changed, per the reviewer's own smallest fix (the rubric treats the tier as a separate follow-up). Module 0.1 uses the same marker. Carried to claude-cto. |
| Editorial nit 9 | 335 | "package manager" unexplained | Now (332): "the Linux distribution's package manager, its tool for installing software" (WSL overview: "Install additional software using your own GNU/Linux distribution package manager"). |
| Census find | 293 | "If the terminal application itself freezes, you may need to reopen it." had no claim and stood alone after nit 1 | Removed (material cut below). |

## Material cuts and their effect on the stated outcomes

| Cut (removed or narrowed) | Old line | Effect on the page's outcomes |
|---|---|---|
| Anti-pattern row "Closing the terminal for every mistake" | 327 | Outcome 4 (debug beginner problems) keeps its recovery steps: Ctrl+C at 287, the unfinished-quote recovery at 263 and 360, task 6 and Question 1. The table keeps three anti-patterns. |
| Line-349 sentence narrowed from "notice that an application is unhealthy" to "see when server requests rise and fall"; the closing sentence ("Thinking this way keeps the terminal grounded…") removed | 349 | Outcome 1 (compare GUI and terminal) keeps the mixed-workflow example. The removed sentence was a summary with no factual content. |
| Question 1 (`less` and `q`) and the `less` sentence | 293, 373-377 | Outcome 4 loses one pager-specific recall item; the reviewer scored it as recall only. Long-running output stays assessed by Transcript B and the common-mistakes row at 361. |
| "If the terminal application itself freezes, you may need to reopen it." | 293 | No outcome depends on it. The lesson's success criteria ask the learner to recover without reopening the terminal. |
| Sources entries `about_psreadline` and the `less` manual | 621, 636 | None: the first duplicates a listed page; the second backed only the removed `less` content. |
| zsh Sources links moved from zsh.sourceforge.io to the zsh 5.9 manual sources on GitHub | 614-615 | None: same manual text at the pinned 5.9 tag, and it is the captured edition. The sourceforge host is not on the capture allowlist. |

## Class-first census

| Class | Members (old line) | Result |
|---|---|---|
| Sources entry without a covering claim | 610-637, 640, 642 (30) | 28 claimed, 2 removed |
| Sources label that does not match the captured page title | 641 (VT100, the reported member); 640 "Grafana: Read changes over time" (title "Read change over time"); 623 "Windows Subsystem for Linux: Supported tasks" (title "What is the Windows Subsystem for Linux?"); 637 "Windows user interface controls" (title "User interface overview"); 622 "Windows Terminal documentation" (title "What is Windows Terminal?"); 629 "Linux hostname manual page" (Debian trixie page) | 6 relabelled to the captured titles. The other labels name the captured title or its section (for example "Bash manual page: Quoting"). |
| Sources link whose URL differs from its capture | 619, 620 (unversioned PowerShell links; captures are `?view=powershell-7.5`); 614, 615 (sourceforge, no capture) | 619 and 620 pinned to the captured view; 614 and 615 moved to the captured GitHub sources. GitHub `blob` links (610, 624, 639) keep their human-readable URL; their captures are the same files from `raw.githubusercontent.com`, as T02-176 was verified in round 2. |
| In-body name of the VT100 guide | 353 | 1 fixed ("Digital") |
| Workflow claims naming an outcome the cited dashboard source does not show | 349 (fixed); 336 "A time-series chart shows when traffic rises and falls" and Question 5 (chart peaks) are SUPPORTED in round 2 | 1 fixed |
| Anti-pattern consequences without a source | 327 (removed); 324, 325, 326 (SUPPORTED in round 2) | 1 removed |

## Inventory and fix-round diff

- Seed `docs/citation-seeds/prerequisites-zero-to-terminal-module-0.2-what-is-a-terminal.json`: 176 claims, 86 sources, bound to the repaired page (blob `f2f3c2fa…`, `sha256:7930d30a…`). Its `parent` records the round-2 seed `sha256:e2de4795…` and the round-2 page `sha256:3007a6fb…`. Built with the redacting builder and TruffleHog 3.99.0 (archive SHA-256 matches the pinned Fleet workflow); no source needed a redaction.
- A trial packet against the round-2 verdicts: census scope `page` (the prior set had omissions), 5 removed IDs (T02-086, T02-098, T02-120, T02-168, T02-173), 136 claims re-verified (28 added, 13 touched, 35 source changed, 60 affected) and 40 carried. That is 12 batches.

## Lab proof

`scripts/labs/proofs/ztt-0.2-what-is-a-terminal.json` is regenerated for the new bytes. The 12 hands-on blocks are unchanged, and only their line numbers and the page SHA-256 moved; every run, skip reason, expectation and verify command is carried over. `lab_proof.py check` binds it to SHA-256 `7930d30a…`. The PR's "Lab proofs on kind" run is the lab evidence.

## Review of record

Round 1 (`gpt-6.2-sol`, openai, task `cto-fa49-ztt02fix-opus-ror1`, head `3bd829cc`): CHANGES_REQUESTED with two P2 findings and one P3, all fixed in the next head.

| Finding | Line | Disposition |
|---|---|---|
| T02-073-bash-echo-scope (P2): the same-output prediction is Bash behavior; PowerShell's `echo` alias emits separate objects | 251 | Fixed: "In Bash, `echo` prints its arguments separated by spaces". Class census: no other new statement predicts shell output without naming the shell (263 names PowerShell, 359 names Bash). |
| T02-018-mv-destination (P2): `mv` into an existing directory keeps the old basename, so the rule builds a destination, not a guaranteed name | 71 | Fixed: "which builds each destination by putting `backup_` before the old name". Class census: line 65 already says "proposed names". |
| repair-record-head-references (P3): stale page digest and VT100 line | record | Fixed: the inventory line names the repaired page and its parent separately; the VT100 label is line 629. |
