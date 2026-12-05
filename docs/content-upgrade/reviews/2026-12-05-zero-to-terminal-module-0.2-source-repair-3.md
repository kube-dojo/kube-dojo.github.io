# Source repair 3: prerequisites/zero-to-terminal/module-0.2-what-is-a-terminal.md

This is the repair record for the round-3 negatives of Zero to Terminal 0.2 (#2278) and the defect class the round-3 record names. Page blob `f2f3c2fa1f3edf48891f51d223aea3da28f7adf0` (SHA-256 `7930d30a…`) becomes blob `184d4ab7c4f31903b87033afc2485cd665c06dfc`, SHA-256 `f7a7b0ab482fdd18d1fe50b26026dd1ba4dc3f49c563bb3677fc4ccbf0c5509a`. Repair author: `claude-opus-5-5` (anthropic), task `turn-kd-26-ztt02fix4`. Page author of record in the seed: `gpt-6.2-sol` (openai), unchanged.

## Parent evidence

Round 3 ([record](2026-12-05-zero-to-terminal-module-0.2-round3-source-round.md), verdicts [`…-round3-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.2-round3-source-verdicts.json)) is complete: 172 SUPPORTED and 4 UNSUPPORTED, 0 omissions, with the three verdict flips adjudicated. Its receipt was refused with `claim_verdict`, not `verdict_flip`, so it is the prior set for the next fix round (procedure section 3). The new seed declares parent seed `sha256:5eb1c2aaa493219517d3c2403b1ff57d7ee7f10e8cb7b42c4f22c638548cdc72` and parent page `sha256:7930d30a…`.

## The defect class

All four negatives are learner advice or compound comparisons whose captured sources document mechanisms, not the recommended practice or every listed facet. The repair applies one rule to every member: each sentence either states behavior that a captured source supports, or is plainly a recommendation that asserts no unsourced fact. A plain recommendation carries no inventory claim, as lines 299, 307 and 316 already did in round 3 (whose whole-page omission census reported none). The next fix round's census of the changed ranges checks that independently.

## Dispositions of the round-3 negatives and the changed siblings

Line numbers are those of the repaired page; "base" is the round-3 page.

| Item | Base line | Finding | Disposition |
|---|---|---|---|
| T02-014 | 57 | GUI row: no source for "documenting every click" or "remote text-only servers"; the batch verifier also rejected "drag-and-drop work" | Narrowed (57) to "Visual inspection, discovery, dashboards \| Repeating many exact steps, scripting". "Scripting" is the facet Wikipedia states ("icons and dialog boxes are usually harder for users to script"), which the adjudicator distinguished from "documenting every click". Candidates unchanged. |
| T02-015 | 58 | Terminal row: no source for "repeatable troubleshooting"; the batch verifier also rejected "Visual editing" | Narrowed (58) to "Precise commands, automation, remote access \| First-time exploration, tasks where pictures carry the meaning". Every remaining facet is one both the batch verifier and the adjudicator found supported (MDN, Wikipedia, OpenSSH, Grafana). Candidates unchanged. |
| T02-089 | 301 | No source for the error's first line naming the command, the four error categories, or keeping the message visible | Rephrased (301) as a plain recommendation: read the whole message before clearing the screen or typing another command; copy the exact message into your notes before searching for it or asking about it. It asserts no fact, so T02-089 leaves the inventory. |
| T02-090 | 305 | Four practice rules that no source states | Cut. Its rules stay taught elsewhere: wait for the prompt (120, 285), copy the message (301), check what a command will act on (299), use information-only commands first (312), and check which session you are in (190, 314). T02-090 leaves the inventory. |
| Sibling | 303 | "Changing the command name, quotes, and current directory together leaves several possible explanations for a different result" asserted a consequence with no claim | Sentence removed (303). The one-change-per-attempt procedure stays as a plain recommendation. |
| Sibling | 313 | Benefit cell "It turns output into feedback instead of noise" asserted an effect with no claim | Narrowed (311) to "You have an expectation to compare with the output", which restates the pattern of line 307 and asserts nothing outside it. |

## Material cuts and their effect on the stated outcomes

| Cut | Base line | Effect on the four outcomes (lines 22-25) |
|---|---|---|
| GUI row: "drag-and-drop work", "documenting every click", "remote text-only servers" | 57 | Outcome 1 (compare and choose) keeps the table with three strengths, two weaknesses and the signal per row. Remote work stays a terminal strength (58), in line 51 and in Question 5 (398). |
| Terminal row: "repeatable troubleshooting", "Visual editing" | 58 | Outcome 1: repetition stays as "automation", in line 53 and in the "Repeating the same file operation" row (332); visual work stays as "tasks where pictures carry the meaning" and the "Drawing an architecture diagram" row (329). |
| Error-evidence paragraph: the first-line rule, the four error categories, "gives you something specific to search or ask about" | 301 | Outcome 4 (debug beginner problems) keeps the error-reading skill at 293-297, Question 6 and Transcript C, which name the command the shell tried to find. The generic error taxonomy is lost; the outcome names prompt symbols, typos, incomplete quotes and long-running commands, not that taxonomy. |
| The "prefer a reversible next step" paragraph | 305 | None: its three concrete rules remain at the lines named above. The general maxim is lost. |
| One-change rationale sentence | 303 | None: the procedure stays. |
| Benefit cell of "Predict before pressing Enter" | 313 | None: the pattern and its use (307) stay. |

## Class census (whole page)

Search, at the repaired page (112 hits) and at base `780fa9af` (114 hits), with `git grep -n -i -E` and this pattern: the words `better|best|strong at|weak at|instead of|rather than|prefer|avoid|useful|helps?|lets? you|gives? you|works|turns|choose|should|check|confirm|record|keep|compare|predict|reason|why it|what goes wrong|alternative|habit|rule|practice|pattern|try|take note|type only|read each|read the inner|inspect|safe`, or a table row of three or more cells that starts with a capital letter. A full read of the page added line 205 and line 301 (whose new wording has none of the search words). A scripted check confirms that every hit has exactly one group below.

| Group | Lines at the repaired page (claims) | Disposition |
|---|---|---|
| A. Round-3 negatives | 57 (T02-014), 58 (T02-015), 301 (was T02-089), base 305 (T02-090, cut) | Fixed, table above. |
| B. Unclaimed sentences that asserted an unsourced fact | 303, 311 | Fixed, table above. |
| C. Plain recommendations, no factual assertion, no claim | 110 ("Take note of what your own prompt looks like"), 126, 201, 279 (last sentence), 299, 307, 316, 424 (after T02-129's sentence) | Kept unchanged: each tells the learner what to do and asserts no fact. 201, 307 and 316 are siblings the round-3 record named. |
| D. Advice or comparison whose factual part has a captured external source, SUPPORTED in round 3 | 39 (T02-008), 51 (T02-011, T02-099), 53 (T02-012), 65 (T02-016), 71 (T02-018), 100 (T02-029), 118 (T02-037), 120 (T02-038), 170 (T02-049), 180 (T02-051, T02-167), 190 (T02-053), 197 (T02-054), 205 (T02-057), 229 (T02-065), 263 (T02-075), 265 (T02-076), 285 (T02-084), 287 (T02-085), 312 (T02-091), 314 (T02-093), 320 (T02-095), 322 (T02-097), 328-333 (T02-100 to T02-105), 344 (T02-107), 354-361 (T02-112 to T02-119), 370 (T02-121), 377 (T02-122, T02-169), 384 (T02-123), 391 (T02-124), 398 (T02-125), 433 (T02-130), 454 (T02-132), 475 (T02-136), 491 (T02-140), 514 (T02-146), 535 (T02-148), 569 (T02-154), 579 (T02-171) | Kept: each states behavior a captured source supports, per its round-3 verdict. 312, 314, 320 and 322 are siblings the round-3 record named (base 314, 316, 322, 324). Members inside the two changed ranges (35-76 and 281-323) are re-verified in the fix round. |
| E. Advice resting on the page itself, SUPPORTED in round 3 | 283 (T02-083), 313 (T02-092), 321 (T02-096) | Kept. These cite the page, so every fix round re-verifies them. 283's "because their effects vary" restates line 41 (T02-009, captured support). 313 and 321 are siblings the round-3 record named (base 315, 323); 321's consequence is definitional (memorizing commands without their meaning leaves the command, option and argument roles unlearned) and its alternative points to the page's own worked examples. |
| Not members | 22, 33, 37, 55, 60, 63, 146, 192, 243-247, 251, 309, 318, 326, 335, 338, 352, 365, 368, 382, 389, 396, 403, 410, 420, 428, 437, 440, 445, 451, 458, 479, 482, 495, 498, 518, 526, 532, 539, 548, 566, 574, 589, 590, 592, 632 | Outcomes (22), definitions and mechanisms (33, 37, 146, 251), table headers (55, 309, 318, 326, 352), the ASCII diagram (243-247), prediction prompts, questions and `<summary>` lines, exercise scenarios and task instructions, code lines, success criteria and the next-module line. None recommends a practice or compares tools. |

## Inventory and fix-round packet

- Seed `docs/citation-seeds/prerequisites-zero-to-terminal-module-0.2-what-is-a-terminal.json`: SHA-256 `5e97720d961cae9b2be07850db388b1a32a24294bbe4bfbf98c8a64a0023acd6`, 174 claims, 86 sources, bound to the repaired page (blob `184d4ab7…`, `sha256:f7a7b0ab…`). Its `parent` records seed `sha256:5eb1c2aa…` and page `sha256:7930d30a…`. Built with `--parent-seed` through the redacting builder and TruffleHog 3.99.0 (release archive SHA-256 equal to the Fleet workflow pin `e35ae3fd…`); no source needed a redaction. The builder inputs (the round-3 claim proposals and the 84 retained captures) first rebuilt main's seed exactly, apart from `page_commit` and the Module 0.3 blob that T02-164 cites (0.3 changed on main since).
- Only T02-014 and T02-015 changed text; no claim changed candidates. T02-089 and T02-090 were removed (their old text is no longer on the page).
- Scratch packet against the round-3 verdicts, exit 0, with the `candidate_coverage_gap` check: census scope `changed`, changed ranges 35-76 and 281-323, removed IDs T02-089 and T02-090, 51 claims re-verified (2 `touched`, 33 `source_changed`, 16 `affected`) and 123 carried. That is 5 batches. The `source_changed` claims are the claims that cite the page itself (its blob changed) and T02-164 (the Module 0.3 blob).

## Lab proof

`scripts/labs/proofs/ztt-0.2-what-is-a-terminal.json` is regenerated for the new bytes (SHA-256 `a7772aea42b16ef7ad66be5470a1ad66705872e3faf66d819eb324676a2dc397`). The 12 hands-on blocks are unchanged: only their line numbers (each 2 lower) and the page SHA-256 moved, and every run, skip reason, expectation and verify command is carried over. `lab_proof.py check` binds it to `sha256:f7a7b0ab…`, and a local `lab_proof.py run` passed all 3 required blocks. The PR's "Lab proofs on kind" run is the lab evidence of record.

## Editorial call 5

One whole-page call at the final bytes ([record](2026-12-05-zero-to-terminal-module-0.2-editorial-call5.md)): `grok-4.7-high` (xai), resolver-picked outside openai and anthropic, task `turn-kd-26-ztt02fix4-ed1`, head `75fd078b`. Verdict `APPROVE_WITH_NITS`: module 34/40 and lab 21/25, every dimension at least 4, no material findings. Its two nits are call 4's nits 1 ("builtin", 357) and 2 ("after a fix", 344); with call 3's nit 8 (`[MEDIUM]`, line 8) they are not on lines this repair changes, so they stay carried. Owner: claude-cto. The call also found one locator slip in this record (the session row is 314, not 312), fixed above.
