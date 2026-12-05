# Source repair: prerequisites/zero-to-terminal/module-0.2-what-is-a-terminal.md

This is the repair record for PR #4165. Page blob `293bf09054426147fde0463de50278147381c2ca` (SHA-256 `0ecbfddd…`) becomes blob `8b6cca3fb3f0585d66c6857ef3a7750d3759d289`, SHA-256 `3007a6fb480abac6f3ff84adf36bd2246a66bee012f7e5e2b314ecb72d449785`. Repair author: `claude-opus-5-5` (anthropic), task `turn-kd-25-ztt02-opus`. Page author of record: `gpt-6.2-sol` (openai).

## Parent evidence

Source round `r2z02v2` (seed `sha256:88462d47…`, 150 claims, 13 batches, verifier `gemini-4-neon-high`, parent task `turn-kd-24-ztt2-sol`) stopped after 9 batches. It had 104 SUPPORTED, 4 UNSUPPORTED (T02-007, T02-008, T02-166, T02-058), 2 material omissions (lines 373 and 415) and 42 claims unjudged. The set is incomplete, so no fix-round carry applies (procedure section 3). The new seed has no parent, and the next round verifies the whole page. The partial attempts are diagnostic evidence only; they never enter a receipt.

## Dispositions

| Item | Line | Finding | Disposition |
|---|---|---|---|
| T02-007 | 37 | No admitted source names "file pickers" or "visual feedback" | Rewritten: icons, windows, buttons, menus and other visual indicators, used with a pointing device instead of typed command names. Candidates: the GUI definition and the Windows UI controls guide. |
| T02-008 | 39 | No source names charts, colors, photos, diagrams or toolbars | Rewritten: a GUI window can hold content such as a web page, an email message or a drawing (GUI definition), a dashboard can show data over time as a graph (Grafana), and menus and dialogs show choices without remembering command names (GUI definition, Windows UI controls). |
| T02-166 | 39 | Duplicate of T02-008 | Removed from the inventory. T02-008 keeps all three candidates. |
| T02-058 | 211 | No source says the shell passes arguments "according to the program's own rules" | Now: the shell identifies the command name and prepares the arguments, and the command decides how to read the options and arguments it receives. |
| Omission | 373 | Ctrl+C leaving `less` running had no claim | Qualified to "With its default options" (less(1) `-K`/`--quit-on-intr`) and added as T02-173. |
| Omission | 415 | A Bash error format was asserted without a source | Quiz 7 now uses the zsh message the zsh manual documents ("command not found: cmd"), added as T02-174. T02-126 gains the zsh manual as a candidate. The Bash source was unavailable: savannah returned HTTP 502 and the GitHub mirror returned 404. |
| Sources | 638-639 | GUI definition and zsh manual were cited as evidence but not listed | Added both (T02-175, T02-176). |
| Review F1 (P1) | 39 | The first rewrite, "A GUI can show images and drawings directly", was still not stated by any candidate (review of record `turn-kd-25-ztt02-opus-ror1`, head `570b01b0`) | Fixed with the GUI definition's window-content statement. T02-125 (line 410, "charts") also gets the Grafana capture as a candidate. |
| Editorial call 2 | - | Blob `7008236d`: APPROVE_WITH_NITS, 33/40 and 21/25, no material findings, 8 nits | Nits carried; see [the call 2 record](2026-12-05-zero-to-terminal-module-0.2-editorial-call2.md). |
| Editorial call 3 | - | Final blob `8b6cca3f`: APPROVE_WITH_NITS, 34/40 and 21/25, no material findings, 9 nits | Nits carried; see [the call 3 record](2026-12-05-zero-to-terminal-module-0.2-editorial-call3.md). |

## Material cuts and their effect on the stated outcomes

| Cut (removed or narrowed) | Line | Effect on the page's outcomes |
|---|---|---|
| Removed "file pickers" and "visual feedback" from the GUI element list | 37 | Outcome 1 (compare GUI and terminal) keeps its basis: GUI controls are still named and contrasted with typed commands. File pickers and visual feedback are not assessed anywhere. No loss. |
| Removed the example "Clicking a browser icon or moving a photo into a folder" | 37 | Replaced by the pointing-device sentence, which makes the same contrast in general terms. Outcome 1 loses one concrete example; the decision table (331-338) and quizzes 5-6 still supply concrete cases. |
| Narrowed "a chart, colors, photos, or a diagram" to window content (a web page, an email message or a drawing) and a dashboard graph over time; removed "toolbars" | 39 | Outcome 1 keeps visual display and discoverability as GUI strengths. "Colors" and "toolbars" were not used later. Charts stay: dashboards at 57, 336 and quiz 5. Diagrams stay at 334 and 410, with the Visio flowchart guide added as their candidate. |
| Narrowed the shell's role: it identifies the command and prepares arguments; it no longer "passes [pieces] according to the program's own rules" | 211 | Outcome 3 (run and interpret commands) is more accurate: the learner now knows the command, not the shell, decides what its options mean. No assessment depended on the old wording. |
| Narrowed quiz 1 to "With its default options" | 373 | Outcome 4 (debug long-running output) is unchanged: the answer is still `q`. The qualifier stops the question from being false for a `less` run with `-K`. |
| Quiz 7 moved from Bash to zsh | 415 | Outcome 4 (debug command typos) is unchanged: the answer is still "correct `echoo` to `echo`". The quiz no longer shows a Bash-specific message. Bash learners still see the shell-neutral `command not found` explanation at 295 and the common-mistakes row at 361. |

## Class-first census

| Class | Members (line) | Result |
|---|---|---|
| GUI capability lists naming items no captured source names | 37, 39 (fixed; 39 fixed again after review F1); 51, 57, 58, 334, 336, 338, 345, 349 (SUPPORTED in r2z02v2); 410 ("diagrams", "charts", unjudged) | 334 and 410 get the Visio flowchart guide ("Flowcharts are diagrams...") as a candidate; 410 also gets the Grafana capture |
| Shell-vs-command role attribution | 211 (fixed); 205, 227, 239 (the shell groups text, removes quotes and splits pieces; correct as written) | 1 fixed |
| Interactive-program key behavior stated without its condition | 373 (fixed); 287 ("usually"), 293, 327, 364 (already qualified) | 1 fixed |
| Shell error-message format | 298, 573 (zsh, zsh manual candidate); 415 (fixed to the documented zsh form) | 1 fixed |

## Inventory

`docs/citation-seeds/prerequisites-zero-to-terminal-module-0.2-what-is-a-terminal.json`: 153 claims and 89 sources, bound to the repaired blob, 13 verifier batches of at most 12 claims. Captures come from the `r2z02v2` evidence, plus the Visio flowchart guide captured by the predecessor's census.
