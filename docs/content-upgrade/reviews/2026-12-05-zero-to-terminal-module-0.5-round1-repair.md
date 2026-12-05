# Round-1 repair for Zero to Terminal 0.5 "Editing Files"

Source round 1 ([record](2026-12-05-zero-to-terminal-module-0.5-round1-source-round.md), #2278) refused the page with 63 SUPPORTED, 20 UNSUPPORTED and 5 omissions. This repair fixes or dispositions every negative and omission, together with the other members of their classes on the whole page. It freezes the page and a reseeded inventory for the first section-3 fix round of the [source receipt procedure](../source-receipt-procedure.md).

## Binding

| | Before | After |
| --- | --- | --- |
| Page blob | `876d8af16f610d0eb372aa506f295b339d7cbfb4` | `3b711cc8ba326aa6ba162632659a2fb199a6d870` |
| Page SHA-256 | `9eff105a7db5748478e83c9a161170a43c1dc8e7eb2cbf4bc33da42d248404d7` | `7a5575a979d58c639da1af70cf84db5baf12bf63f40a60284dc9d0101acc0a98` |
| Seed SHA-256 | `fde77967b3c16cb886a4e711e5a9af4a449dbb7965957df413430b624f83f48a` | `2fdcde46cf0097d4757738a44cd4b0f5b508239bed67f6cb41fe7f7fb373d1be` |
| Claims, sources | 83, 37 | 84, 40 |
| Lab proof SHA-256 | `61560b8566c35922ec2d21e72963c7193f212a38d93a8b0169f80cd60cd3d378` | `6e88aa6eafc02713a17ecd57c8e092dec2e02919af9aaf4492d04c65b671f9b1` |

The new seed names the round-1 seed as its parent. The page edits and the fix-round claim proposals are by Claude Opus 5.5 (Anthropic). The rest of the page and its original proposals are by GPT-6.2 Sol (OpenAI), and the seed keeps that page author, as the 0.2 fix seeds do. Verifiers, adjudicators and editorial reviewers for this page must therefore come from outside both the OpenAI and the Anthropic families.

## Scratch packet (no verifier call)

`build_source_receipt packet` with `--prior-seed` (the round-1 seed) and `--prior-verdicts` (the [round-1 verdicts](2026-12-05-zero-to-terminal-module-0.5-round1-source-verdicts.json)) exits 0. It reports no `candidate_coverage_gap` and needs no waiver.

- 84 claims: 19 carried, 65 re-verified, in 6 batches. The census scope is the whole page, because round 1 reported omissions.
- Re-verified by reason: 23 `source_changed`, 27 `affected`, 12 `touched` and 3 `added`.
- `source_changed` includes the claims that cite the page itself and the claims that cite the lab proof. It also includes the claims that cite modules 0.4 and 0.6, which were repaired on main after round 1 (#4189, #4195).
- Removed: E05-008 and E05-014. Their text is no longer on the page.

## Class census

The member search covered the whole page, not only the named claims. Line numbers are those of the repaired page. A dash in the claim column means a sentence that no claim covers.

### A. nano key bindings, screen text and prompts

The manuals already admitted, Debian bookworm nano 7.2 `nano(1)` and `nanorc(5)`, define the functions (`writeout`, `exit`, `whereis`), the control-key notation, the two help lines, `--saveonexit` and the modified markers of `--stateflags` and `--minibar`. They do not list the default key for each function. The upstream cheatsheet and manual that do list them could not be captured: during authoring, nano-editor.org and www.gnu.org accepted no connections from the capture environment (connect timeouts from 09:18 to 09:35 UTC), and Savannah cgit returned HTTP 502. Each member is therefore narrowed to the admitted manuals. The concrete keys are tied to the labeled example screen.

| Line | Claim | Member | Disposition |
| ---: | --- | --- | --- |
| 46 | - | Loop diagram keys (Ctrl+O, Enter; Ctrl+X) | Kept. They are the example screen's keys. Lines 117-123 teach reading keys from the screen. |
| 102 | E05-088 (new) | The screen is illustrative, and the menu varies | Narrowed: options and nanorc settings can change the key bindings and hide the help lines (`nano(1)`, `nanorc(5)`). The unsourced "versions" and "terminal width" are cut. |
| 104-115, 139-149 | - | Illustrative screens | Kept, labeled illustrative at line 102. |
| 117 | E05-018 | The bottom menu shows Write Out and Exit | Narrowed: the two help lines show some important commands, and `^G` help lists all of them. Find Write Out, which writes the buffer to disk, and Exit. |
| 119 | E05-019 | Caret notation | Kept. The sentence that followed it is cut as a class D member. |
| 123 | E05-020 | `^O` saves the file | Narrowed: `^O` is Write Out as the example screen labels it, and Write Out writes the buffer to a file (`nanorc(5)`, page). |
| 137 | E05-025 | Modified indicator near the top | Narrowed: the example shows `Modified`, and `--stateflags` or `--minibar` mark a modified buffer with a star or an asterisk (`nano(1)`, page). |
| 151 | E05-026 | Ctrl+O asks to confirm the file name | Narrowed: Write Out (Ctrl+O in the example screen) asks for the file name (`nanorc(5)`, page). |
| 157-160 | - | "File Name to Write" prompt | Now labeled "Illustrative prompt". |
| 163 | E05-027 | The indicator clears after Enter, and the learner is still inside nano | Narrowed: saving and exiting are separate commands, Write Out and Exit. The indicator clause is cut. |
| 165 | E05-028 | The exit prompt's three choices | Narrowed: nano normally asks whether to save unsaved changes before it exits (`nano(1)` and `nanorc(5)`, `saveonexit`). |
| 171-177 | - | "Save modified buffer?" prompt | Kept, already labeled illustrative. `nanorc(5)` names the Yes/No/All/Cancel question. |
| 209, 274 | - | "Save with Ctrl+O ... exit with Ctrl+X" | Kept as instructions that use the example screen's keys. |
| 234 | E05-035 | Search shortcut labeled Where Is | Narrowed: nano's search command, Where Is (`^W` in the example screen) (`nanorc(5)` `whereis`, page). |
| 334 | E05-078 | Visible save and exit shortcuts | Narrowed: type into the buffer and use the commands in the help lines (`nano(1)`). |
| 356 | E05-089 (new) | Omission: nano writes only when told to; `Y` saves | Narrowed and claimed: typed changes stay in the buffer, and the file changes only when the buffer is written out. The fix cell names Write Out and the save question. |
| 365, 372 | - | Quiz: "used Ctrl+O and confirmed the filename" | Kept as diagnosis steps that use the example keys. |
| 393 | - | Quiz: "visible shortcuts guide saving and exiting" | Narrowed in the same way as E05-078. |

### B. `ls -l` mode layout

| Line | Claim | Member | Disposition |
| ---: | --- | --- | --- |
| 285 | E05-041 | Inspect the mode with `ls -l` | Candidate added: POSIX `ls` (`-l` long format and its file mode field). It was already captured, and E05-073 cites it. |
| 289 | E05-042 | The owner triplet comes first after the file type | Candidate added: POSIX `ls`. |
| 379 | E05-052 | Quiz: inspect the mode with `ls -l` | Candidate added: POSIX `ls`. |
| 297 | E05-073 | Before and after triplets | Already SUPPORTED by POSIX `ls`. |
| 292-294, 571-572, 643-644 | - | `ls -l` and `chmod u+x` code | Commands. The lab proof runs lines 571-572 and 643-644. |
| 358, 640 | - | "Check the shebang and `ls -l`" and "Inspect the mode after the access failure" | Recommendations backed by the same POSIX `ls` entry. |

### C. Command behavior or a message with no admitted source

| Line | Claim | Member | Disposition |
| ---: | --- | --- | --- |
| old 83 | E05-014 | `cat` on a missing file; nano creates the file on write-out | Cut with its prediction block. No admitted source states `cat`'s error for a missing operand. See cut 1. |
| 92 | E05-016 | `ls -a` shows only `.` and `..` | Candidates added: POSIX `ls` (`-a` writes all entries, and `-A` excludes dot and dot-dot), POSIX `mkdir()` (a new directory is empty) and POSIX XBD 3.119, Empty Directory. |
| 274 | E05-087 (new) | A saved script is not necessarily executable | Claimed with `open(2)` and `execve(2)`. |
| 321 | E05-045 | Bash reports the end of the file for an unterminated quote | Narrowed to the observed message: an unexpected EOF while looking for the matching quote, on a named line. Candidate added: the lab proof. |
| 379 | - | Quiz: "an unmatched quote at the end of the file" | Rephrased to the observed message. |
| 633 | - | Hint 2: Bash reaches the end of the file while looking for a matching quote | Kept. It matches the observed message. |
| 648 | E05-085 | The error names the script and says "unexpected end of file" | Narrowed: the error names the script and a line, and reports an unexpected EOF while looking for a matching quote. The lab proof now asserts `broken-report.sh: line` and `unexpected EOF while looking for matching`. Bash 5.2 (CI) and Bash 5.3 (local) both print these. Only 5.2 adds "syntax error: unexpected end of file". |
| 653 | E05-058 | `sed` address `3` and the `$` anchor | Candidates added: POSIX `sed` (a decimal address counts input lines, and each line enters the pattern space without its newline), POSIX XBD 9.3.8 (`$` anchors the end of a BRE) and the lab proof. Lab blocks 19-20 show the repaired line. |
| 697 | E05-059 | `rm` and the desktop trash | Narrowed to "`rm` removes each file you name" (GNU `rm`). The trash clause is cut. See cut 3. |

### D. General statements with no source

The class covers factual generalizations about how systems, tools or people behave. The search grepped for often, usually, normally, many, most, common, always, never, every, typically, generally, conventions and by default. Lines 29 and 215 and the first sentence of line 35 are motivation and framing ("Real systems use text files ...", "Graphical editors are excellent ...", "a subtle class of mistakes"). They are kept.

| Line | Claim | Member | Disposition |
| ---: | --- | --- | --- |
| 35 | - | Servers "often" run without a graphical interface; remote access "normally" gives a shell | Rephrased as a condition: "When the only available interface is a shell prompt, for example on a remote server". |
| 39 | E05-008 | The same filename can exist in several directories or machines | Rephrased as a recommendation (identify the machine and path). Claim removed. |
| old 41 | - | "The same structure also appears later when you edit Kubernetes YAML" | Cut. |
| 61 | E05-009 | "prevents a common surprise ... graphical editor with autosave" | Cut. The first sentence of E05-009 is kept. |
| 119 | E05-019 | "This notation appears in many terminal programs, logs, and manuals" | Cut. |
| 251 | E05-037 | "The filename labels the file for readers" | Cut. |
| 358 | E05-051 | File extensions are human conventions | Narrowed: direct execution needs execute permission and a runnable format, such as a first line starting with `#!` (`execve(2)`). |
| 372 | - | Quiz: "Terminal programs often use this notation because it is compact" | Cut. |
| 414 | E05-048 | "prevent a common remote-work mistake" | Rephrased: "help you avoid changing a file ... on the wrong host or in the wrong directory". |

### E. External statement backed only by an internal record

| Line | Claim | Member | Disposition |
| ---: | --- | --- | --- |
| 94 | E05-017 | A command named `nano` can launch Pico | Rewritten to a sourced reason: a bare command name runs whatever Bash's command lookup finds, so the name alone does not identify the editor (Bash manual). The internal review-note candidate is dropped. |

Siblings: E05-045 and E05-058 cited the page itself for external behavior. They now also cite the lab proof and upstream manuals (class C).

### Omissions (round-1 census)

| Line | Statement | Disposition |
| ---: | --- | --- |
| 80 | Playground link and its description | Claimed in E05-072, extended to the link sentence, kind `mixed`: `su(1)` and module 0.4, which offers the same playground route. The characterization "plain" is dropped. |
| 102 | The nano menu varies | E05-088 (class A). |
| old 252 | YAML indentation changes a manifest's meaning | Cut, together with the YAML and Kubernetes pointers at old lines 41 and 346. Line 339 is now a plain recommendation to run the program's own configuration check. |
| 274 | New files are not executable by default, as a security feature | The "security feature" sentence is cut. The remaining sentence is claimed as E05-087. |
| 356 | Common Mistakes row: save semantics | E05-089 (class A). |

## Material cuts and their effect on the outcomes

1. The `cat`-on-a-missing-file prediction (old lines 78-85). The page has one prediction prompt fewer. The nano-versus-`cat` roles stay taught at line 76, in the viewer table and in the quiz.
2. The Pico example. The GNU nano check stays, now with a sourced reason.
3. The `rm` trash clause. The cleanup safety steps stay: `pwd` and `ls -l` first, named files only, no wildcard or recursive removal.
4. The YAML and Kubernetes forward pointers. They lie outside the four stated outcomes.
5. The exit prompt's three choices and the disappearing modified indicator. Learners are told to read the question, and the illustrative prompt is kept.

All four outcomes keep their teaching, practice and assessment: create and edit with nano, implement and verify a script, fix a missing owner execute bit, and choose among nano, Vim, `cat` and viewers.

## Lab proof and checks

- `lab_proof.py check` binds the new page bytes, and every block decision is unchanged. Block 18 now asserts the script name and line plus `unexpected EOF while looking for matching`.
- A local `lab_proof.py run` on GNU Bash 5.3.9 passed 25 of 25 statements. The Lab proofs on kind run of this PR provides the hosted evidence on Bash 5.2.
- `verify_module` reports T1 with only `structure_order_correct` failing (no "Did You Know?" section). Main's bytes fail the same way. The editorial review earlier attributed this to the #3744 migration.
- `check_site_health.py` reports no errors.

## Next

The section-3 fix round reseeds nothing further. It runs `packet` with this seed, `--prior-seed` set to the round-1 seed and `--prior-verdicts` set to the round-1 verdicts. It dispatches 6 batches with a page-wide census, and its verifiers come from outside OpenAI and Anthropic. The retained captures for this seed are in the task archive. Once nano-editor.org can be captured, a later round can restore the plain key statements (for example, "`^O` saves the file") with the cheatsheet as their source.
