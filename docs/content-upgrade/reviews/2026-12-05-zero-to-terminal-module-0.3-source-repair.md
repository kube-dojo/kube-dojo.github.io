# Source repair: prerequisites/zero-to-terminal/module-0.3-first-commands.md

Repair of Zero to Terminal 0.3 "First Terminal Commands" before its fix-round source verification (#2278).

- Page before: blob `bb8ec8b9954245fa462a847b6b95d451dadffd60` (main), SHA-256 `b0b266185dc7566f24e4291cb25047828c15523e1e82de855a027ae218f1dfa0`.
- Page after: blob `f18a0239ef4aaf98c454444369d996bafaa5884d`, SHA-256 `68a605dc6b53ad9b872cb0169907571efb5a243fe92370bebd3be5edaf84ee1b`.
- Seed: `docs/citation-seeds/prerequisites-zero-to-terminal-module-0.3-first-commands.json`, SHA-256 `8540a8f3a5fd00b8cd9d9ea9f199ee3544f173adcf3a1595eece51447cc594bc`, 202 claims, 62 sources. Its parent is the round-1 seed on main (SHA-256 `ced29189d20bd03f200189db88b7cbf109bd02c443afb0401723c26fb693f893`), whose complete verdict set is `2026-12-04-zero-to-terminal-module-0.3-round1-source-verdicts.json` (177 SUPPORTED, 14 UNSUPPORTED). The fix-round packet carries 32 approvals and re-verifies 170 claims in 15 batches, with a whole-page omission census.
- Authors: the five reference replacements and the exercise replay record are by `gpt-6.2-sol` (`turn-kd-24-ztt2-sol`, branch `codex/turn-kd-24-ztt2-sol` at `0d3bca5778f5a7bafe1038a7f1841b248658a8de`). The Step 1 change, the per-block lab proof, the reseed and this record are by `claude-opus-5-5` (`turn-kd-25-ztt0203-opus`).

## Negatives and their dispositions

Round 1 (complete set, page SHA-256 `c3e6fc2b…`) returned 14 UNSUPPORTED claims. A superseded fix-round attempt (`r2z03f`, batch 1 only, diagnostic evidence, never merged) returned FC3-003 UNSUPPORTED and two omissions. Every negative below goes back to an independent verifier in the fix round; none is carried.

| Item | Line now | Finding | Disposition |
|---|---|---|---|
| FC3-002 | 6 | Sidebar order not stated by its source | Candidate sources revised in the seed (`source_changed`); re-verified. |
| FC3-003 | 8 | Lab metadata not fully supported (round 1 and `r2z03f`) | Candidate sources revised in the seed (`source_changed`); re-verified. |
| FC3-004 | 16 | Time to complete not stated by its source | Candidate sources revised (`source_changed`); re-verified. |
| FC3-011 | 39 | "open Terminal from Applications > Utilities" unsupported | Candidate sources revised (`source_changed`); re-verified. |
| FC3-028 | 94 | Windows PowerShell home path unsupported | Candidate sources revised (`source_changed`); re-verified. |
| FC3-051 | 192 | `/tmp` output sample unsupported | Candidate sources revised (`source_changed`); re-verified. |
| FC3-056 | 209 | Dash names and quoting rationale unsupported | Candidate sources revised (`source_changed`); re-verified. |
| FC3-059 | 223 | The cited Ubuntu `mkdir` page was unavailable | Page: the citation now names the POSIX `mkdir` specification and only for the `-p` behavior it documents (narrowed, see material cuts); re-verified. |
| FC3-136 | 447 | Up arrow recalling the previous command unsupported | Candidate sources revised (`source_changed`); re-verified. |
| FC3-179 | 762 | Ubuntu Bash manual URL unavailable | Page: source line now links the Debian `bash(1)` manual page (`touched`); re-verified. |
| FC3-180 | 763 | ncurses `clear` link not matched by the captured copy | Candidate source revised to the captured upstream ncurses manual (`source_changed`); re-verified. |
| FC3-181 | 764 | Lab verifier covers step 1 only | Candidate sources revised (`source_changed`); re-verified. |
| FC3-185 | 768 | Ubuntu `mkdir` URL unavailable | Page: source line now links POSIX `mkdir()` for the existing-entry error; re-verified. |
| FC3-186 | 769 | Ubuntu `rm` URL unavailable | Page: source line now links the Debian `rm(1)` manual page (`touched`); re-verified. |
| Omission (`r2z03f`) | 703-704 | Transfer-challenge commands not in the inventory | Added as FC3-202; re-verified. |
| Omission (`r2z03f`) | 707 | Transfer-challenge answer not in the inventory | Added as FC3-203; re-verified. |
| Lab precondition (this repair) | 495-505 | Step 1 needed the walkthrough's workspace; a learner who skipped the walkthrough, and the per-block lab proof (which runs only the exercise section from an empty home), failed at its first statement `ls -ld ~/kubedojo-first-commands` (exit 2) | Page: Step 1 gives that learner the walkthrough's `cd ~` and `mkdir kubedojo-first-commands` as one command, `mkdir ~/kubedojo-first-commands`, with the same stop rule, and says a renamed workspace replaces the default name in every command below; line 495 points to it. New claims FC3-204 (line 499) and FC3-205 (line 502). |
| Editorial call 3 nits 1, 2, 4 | 499, 738, 748 | Wording of the new Step 1 text, the cleanup sentence and a checklist item did not fit both the walkthrough and the skipped-walkthrough path | Fixed in the page; FC3-176 (line 748) and FC3-204 re-verified. Line 738 is a checklist instruction without a claim. |
| Stale sibling source (this repair) | seed | The candidate seed bound module 0.2 at superseded blob `293bf090`; main now holds `8b6cca3f` | Reseeded against the current 0.2 bytes; every Git source in the seed equals its blob at the branch head. |

## Material cuts and their effect on the stated outcomes

The page states four outcomes (lines 26-29): navigate with `pwd`, `ls` and `cd`; create, copy and move with `mkdir`, `touch`, `cp` and `mv`; delete safely with `rm` and diagnose mistakes; combine commands with pipes and filters.

| Cut | Before | After | Effect on outcomes |
|---|---|---|---|
| Line 223 citation narrowed | "[The `mkdir` manual] explains why ordinary creation reports a collision while `-p` accepts existing directories." | "The [POSIX `mkdir` specification] documents the `-p` option, which accepts existing directories." | None. The collision stop rule itself is unchanged in the same paragraph, and the existing-entry error stays cited through POSIX `mkdir()` in Sources. Only the attribution of the collision explanation to a manual page was dropped. |
| Sources: Ubuntu `mkdir` line replaced | "Existing-path errors and the different behavior of `-p`" | POSIX `mkdir()`: "Errors when a directory entry already exists" | None. The `-p` behavior stays cited through POSIX `mkdir` (utility) in the line above it. |
| Line 748 (FC3-176) narrowed | "The walkthrough's other files still live inside `kubedojo-first-commands`." | "If you did the walkthrough, its other files are still inside `kubedojo-first-commands`." | None. The statement now holds for both learner paths; the cleanup commands and their checks are unchanged. |
| Line 738 checklist item narrowed (no claim) | "You created an unused practice workspace and verified its location before changing files." | "You verified the practice workspace and its location before the restaurant commands." | None. Creating an unused workspace is still taught and required at lines 211-236 and, for a learner who skipped the walkthrough, in Step 1; the checklist no longer asserts it for learners who reuse the walkthrough's workspace, which was false for them. |
| Inventory: FC3-054, FC3-088, FC3-162 absent from the seed | Round-1 claims at lines 213, 334, 645 of the round-1 bytes | Their text is no longer on the page (changed on main before this repair); the builder refuses a removal while the text remains | None from this repair; the round re-censuses the whole page. |

No claim, section, exercise step, checklist item or quiz item was removed or narrowed by this repair beyond the rows above. The check: every changed line of `git diff a2aa9185fc95f137e2692e48bad8b4cea050b917..HEAD -- <page>` (lines 223, 354, 495, 499-505, 738, 748, 762, 768, 769); lines 354, 495, 762 and 769 keep or widen their statement and change only the attribution or the path offered. The Step 1 change adds text; it removes none.

## Class-first census

| Class | Search | Members | Fixed |
|---|---|---|---|
| Unavailable `manpages.ubuntu.com` links | `git grep -n manpages.ubuntu.com -- src/content/docs/prerequisites/zero-to-terminal/` | 0.3: 3 URLs in 5 references (lines 223, 354, 3 Sources lines); 0.2: none; 0.9: 1 (`apt(8)` in Sources, line 707; HTTP 503 on 2026-12-05, as was the old `rm(1)` URL) | All 5 in 0.3 replaced. The 0.9 member is outside this repair's scope (ZTT 0.4+ is a non-goal); it is reported to claude-cto for that page's turn. |
| Lab section depends on state created outside it | Proof run of each ZTT page with a lab proof, from an empty home | 0.2: none (its proof passed on main, run 47468515446); 0.3: Step 1 | Step 1 fixed; the 0.3 proof passes 48 of 48 statements from an empty home. |
| `## Sources` entry with no covering claim (found by the 0.2 source round at 0.2's merged bytes) | Coverage of every non-blank Sources line by a seed claim span | 0.2: 30 of its Sources lines (610-637, 640, 642) have no covering claim in its seed; the 0.2 round's batch 1 reported 5 of them (610, 612-615) as omissions. 0.2 is frozen in this task, so they are reported with that round. 0.3: none, lines 762-773 map to FC3-179..FC3-190 | Nothing to fix in 0.3. |
| Seed Git source bound to a superseded blob | Compare each `git-object://` source in the 0.3 seed with `git rev-parse HEAD:<path>` | 0.3 candidate seed: module 0.2 | Reseeded; all 7 Git sources match. |

## Lab proof

`scripts/labs/proofs/ztt-0.3-first-commands.json` binds page SHA-256 `68a605dc…` and covers the exercise section: 22 fenced blocks, 19 required (48 statements), 3 skipped with reasons (two untagged expected-output fences, and the `ls | grep restaurant` check whose success is grep's exit 1 with no output; block 19's `verify` proves the same state). Expectations come from the page: the deliberate `touch` failure in Step 7 must print `No such file or directory`, and the listings must print the names the page states. A local run of the shared harness from an empty scratch home passed 48 of 48 statements. The PR's **Lab proofs on kind** run is the lab evidence of record.

## Editorial

- Call 2 at the candidate bytes (blob `2f010d84`): APPROVE_WITH_NITS, 33/40 and 21/25, no material findings ([record](2026-12-05-zero-to-terminal-module-0.3-editorial-call2.md)).
- Call 3 after the Step 1 change (blob `39358afa`): APPROVE_WITH_NITS, 33/40 and 21/25, no material findings; nits 1, 2 and 4 fixed ([record](2026-12-05-zero-to-terminal-module-0.3-editorial-call3.md)).
- Call 4 at the final bytes (blob `f18a0239`): APPROVE_WITH_NITS, 33/40 and 21/25, no material findings, 3 carried nits ([record](2026-12-05-zero-to-terminal-module-0.3-editorial-call4.md)).
