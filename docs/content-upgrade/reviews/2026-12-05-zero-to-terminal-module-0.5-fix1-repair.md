# Editing Files: repair after fix round 1 (#2278)

Fix round 1 ([record](2026-12-05-zero-to-terminal-module-0.5-fix-round-record.md), #4210) left one negative class on four lines. This repair fixes the class and freezes the page for fix round 2. `claude-opus-5-5` (anthropic) wrote the page edits, the proof change, the observation record, the proposal changes, the seed and this record in `turn-kd-26-zttfix5`. The rest of the page and its proposals are by `gpt-6.2-sol` (openai). The seed keeps that author identity, so verifiers and editorial reviewers stay outside both families.

## Parent

- Page blob `0acd3d610094b5acc72712d709906159cbe1f78b`, SHA-256 `18f5a4fd5010435e3ea311de561e3cc7be88f766ddd8da3cf605f29607676b3d`.
- Seed SHA-256 `a3f948f5b487373bf26dd574ae87a8c5c9a850f866f2b4bb9ddd463e28c84482`: 90 claims, 42 sources.
- [Combined verdicts](2026-12-05-zero-to-terminal-module-0.5-fix-round-source-verdicts.json) SHA-256 `0680cdaae01bee7862101647d83c4f3d2d21d3d8bed6d3ea7f0ca801261675e4`: 86 SUPPORTED, 4 UNSUPPORTED, no omissions.

## The negative class

Bash's unterminated-quote diagnostic has no external source among the candidates. That covers its wording ("unexpected EOF while looking for matching"), the line it names, and where the opening quote sits relative to that line. The GNU Bash manual says only that "Bash does not allow unbalanced quotes". The lab proof is an internal record and checked two substrings.

The behaviour itself is real, and the old advice was sound. GNU Bash 5.2.21 (the hosted lab) and 5.3.9 (this host) both print ``./broken-report.sh: line 5: unexpected EOF while looking for matching `"'`` for the lesson's broken script, whose missing quote is on line 3. Only the source was missing.

**Why not capture Bash's source.** The authoritative text for the message is Bash's parser source at a release tag. Only the GNU project hosts are official, and both refused at 2026-12-05T12:34Z:

- `https://www.gnu.org/software/bash/manual/bash.html` timed out after 20 s.
- `parse.y` at tag `bash-5.3` through Savannah's cgit and gitweb returned HTTP 502.

The same hosts failed earlier in the day. A third-party mirror is not an official source. Even a captured `parse.y` would leave the "work back from the named line" advice to inference: the parser reports the line where the string it could not close began. So the page now teaches reading the error from sources and an observation, not from Bash's exact wording.

| Claim | Line | Before | After |
| --- | ---: | --- | --- |
| E05-045 | 321 | "If Bash reports a syntax error, reopen the file with `nano` and inspect the line it names. For an unterminated quote, Bash can report an unexpected EOF (end of file) while looking for the matching quote; look upward from the named line for a quote without a match." | "If Bash reports a syntax error, reopen the file with `nano` and check the quoting. Bash does not allow unbalanced quotes, so look for a quote without a matching closing quote." Candidates: the Bash manual, plus `execve(2)` because the line cites it. Kind `external`. |
| E05-092 | 379 | "If Bash then reports an unexpected EOF while looking for a matching quote, work back from the line it names to find the start of the unclosed string." | Deleted, and the claim is removed. The quiz asks about an access failure (`Permission denied`), and its answer is complete without the sentence. The syntax layer is taught at line 321 and in Part 4. |
| E05-094 | 633 | Hint 2: "If Bash reports an unexpected EOF while looking for a matching quote, work back from the line it names." | "Compare the opening and closing quotes line by line, starting at the top of the script." The hint is now plain advice and asserts nothing about Bash's output, so the claim is removed. The second sentence ("Find the first line where a quoted string begins without a matching closing quote.") is unchanged and was never a claim. |
| E05-085 | 648 | "The error now names the script and a line, and reports an unexpected EOF while looking for a matching quote." | "In this lesson's lab runs, with GNU Bash 5.2 and 5.3, the error was ``./broken-report.sh: line 5: unexpected EOF while looking for matching `"'``, where EOF means end of file. Line 5 is not where the mistake is: the first echo line, line 3, has no closing quote." Candidates: the new [observation record](2026-12-05-zero-to-terminal-module-0.5-broken-script-observations.md), the lab proof, the page, the Bash manual, and `fish-doc(1)` for the gloss ("end-of-file (EOF)"). Kind `mixed`. |

All new external candidates were already retained in the parent seed. No capture was added.

## Class census

Lines are those of the repaired page, which keeps every line number (727 lines).

| Class | Members | Disposition |
| --- | --- | --- |
| Bash quote-diagnostic wording, named line, or quote position as a general Bash fact | Before: 321 E05-045, 379 E05-092, 633 E05-094, 648 E05-085 (all UNSUPPORTED) | As in the table above. After the repair, `git grep -n -i -E 'unexpected EOF\|line it names\|named line\|work back\|look upward\|unterminated' -- src/content/docs/prerequisites/zero-to-terminal/module-0.5-editing-files.md` matches only line 648, the observed output. |
| Related, not members | 631 (Hint 2 summary "Bash started and reported a syntax error"), 653 ("This command adds the closing quote on line three", E05-058, SUPPORTED), 692 (success criterion) | Unchanged. They make no claim about Bash's message text. |
| Related, a different page | 0.2 line 405 ("The error names the command the shell tried to find") | A `command not found` message, not a quote diagnostic. Outside this task. |

Before the repair, a site-wide `git grep -n -i -E 'unexpected EOF|line it names|named line|matching quote|unterminated quote|unclosed (string|quote)' -- src/content/docs` matched this page's four members and 0.2 line 405 ("…already has matching quotes"), which the table lists as a non-member. `-i 'EOF'` also matches "tradeoff" on line 245, which is not a member.

## A second class found while seeding: links missing from line-span candidates

Main's builder checks every link in a re-verified claim's line span against that claim's candidates (#4205). Three claims sit on lines that cite a sibling page their candidates lack. Before the class fix, only E05-003 re-opened: it cites Module 0.4, whose blob changed on `main` since the parent seed (`0dd82f11` to `dcb48824`). E05-004 and E05-030 re-open because the class fix below adds a candidate to each. The builder reported E05-003 when it refused the first packet. A census over all 88 claims with `coverage_gaps` found all three:

| Claim | Line | Missing link | Disposition |
| --- | ---: | --- | --- |
| E05-003 | 12 | `../module-0.3-first-commands/` | The Module 0.3 page joins its candidates. |
| E05-004 | 12 | `../module-0.4-files-and-directories/` | The Module 0.4 page joins its candidates. |
| E05-030 | 195 | `../module-0.4-files-and-directories/#reading-files-without-flooding-your-terminal` | The Module 0.4 page joins its candidates, so its kind becomes `mixed`. |

All three were SUPPORTED. Each now re-verifies with its old candidates plus the page its line cites. The same census over the 0.4 seed found no gap.

## Lab proof and observation

- The proof `scripts/labs/proofs/ztt-0.5-editing-files.json` rebinds to the new page. Every block SHA-256 and page line is unchanged.
- Block 18, statement 3 now expects the exact line ``./broken-report.sh: line 5: unexpected EOF while looking for matching `"'`` instead of the substrings `broken-report.sh: line` and `unexpected EOF while looking for matching`. A later Bash that names another line or rewords the message therefore fails the lab, which flags the page sentence.
- `lab_proof.py run` with a scratch `HOME` passed 25 of 25 statements on GNU Bash 5.3.9. Its proof SHA-256 is `cb07bce18b31a920b2d35676941f23f4dce77bc7e45ce09f65480391303e77d7`.
- The same run with the expectation changed to `line 4` failed block 18 ("failed (exit 2) without the expected text"), so the new check can fail.
- The observation record cites hosted run 47511107655 (GNU Bash 5.2.21, page `18f5a4fd`, identical blocks) and the local run (GNU Bash 5.3.9, page `03ce7a86`).
- On #4214's first head `692b2b4b`, hosted "Lab proofs on kind" run 47520567312 (job 145675775577) passed 25 of 25 statements on GNU Bash 5.2.21 at page `03ce7a86`. Block 18, statement 3 printed the exact expected line.

## Frozen inventory

- Page blob `c6fb3328b0541814a6da2f722fe49388d452cb6c`, SHA-256 `03ce7a8673c8144a0043bf24e08e72c3e0b6431657605fd1b035a99b18e62dac`. Only lines 321, 379, 633 and 648 changed.
- Seed SHA-256 `e087437bfc1c9c0a3afe5422f6203e92961f962ea1758af7cc4da9159b31f5df`, parent `a3f948f5`: 88 claims and 43 sources (36 retained captures and 7 Git objects).
  - TruffleHog 3.99.0 (release archive SHA-256 `e35ae3fd…`) scanned the seed.
  - Every external source is byte-identical to the parent's.
  - The builder rebinds internal paths at HEAD. That covers the page itself, the proof and the siblings 0.4 and 0.6, which changed on `main`. The new observation record (blob `2680c29c`) is also an internal source.
  - Claims changed beyond those rebinds: E05-045 and E05-085 (text and candidates), E05-003, E05-004 and E05-030 (one added candidate each), and E05-092 and E05-094 (removed).
- The section-3 packet (SHA-256 `8924292faf30895bd5857aa2120f0aaea48acba856030ec0871fde9dfdd2ab0b`) passes with no `candidate_coverage_gap` and no waiver. It was built with `--prior-seed` (the parent) and `--prior-verdicts` (the set above).
  - It carries 48 claims and re-verifies 40 in four batches (12, 12, 12 and 4).
  - 20 are `source_changed`: every claim that cites the page's own blob, the proof or a rebound sibling, plus the five changed claims.
  - 18 are `affected` and 2 are `touched`. E05-044 and E05-052 share the edited lines 321 and 379.
  - The census scope is `changed`, with ranges 247-326, 360-417 and 602-674. E05-092 and E05-094 are removed.
  - A shadow census found 0 gaps across the 40 re-verified claims. It strips the page, the proof and the observation record from each claim's candidates. No verifier was called.
- The editorial review at these final bytes is recorded in [2026-12-05-zero-to-terminal-module-0.5-fix1-editorial.md](2026-12-05-zero-to-terminal-module-0.5-fix1-editorial.md): `gemini-4-neon-high`, APPROVE_WITH_NITS, 33/40 and 21/25. It replaces editorial call 5, which reviewed head `9673f481` of #4198 (those page bytes landed on `main` at `fa0af336`) and whose bytes are superseded.

## Owner follow-up

The literal check (#4177) reads single-backtick code spans only. The double-backtick span on line 648 yields no literal, so the observed message is not machine-checked against the candidates. The observation record and the proof contain the exact line, and the verifier reads them. This belongs to the builder's owner, claude-cto.
