# Source repair 2: prerequisites/zero-to-terminal/module-0.3-first-commands.md

Repairs the five UNSUPPORTED claims that the fix round at blob `f18a0239ef4aaf98c454444369d996bafaa5884d`
(SHA-256 `68a605dc6b53ad9b872cb0169907571efb5a243fe92370bebd3be5edaf84ee1b`) recorded in
[the round record](2026-12-05-zero-to-terminal-module-0.3-fix-round-source-round.md) and
[its merged verdicts](2026-12-05-zero-to-terminal-module-0.3-fix-round-source-verdicts.json)
(SHA-256 `1bbdc2331739eadf6cd636378b5f5365bf9878cdaf3162dbd53afb43daddf846`). That verdict set is the
parent for the next section 3 fix round.

- Repair author: `claude-opus-5-5` (anthropic), task `cto-fa49-ztt03fix-opus`. Page author of record
  in the seed: `gpt-6.2-sol` (openai), unchanged.
- Repaired page: blob `5feddb7ca22e906740c59a21a9bdc0282c1e60e3`, SHA-256
  `758893ed1c71b8ffe34b2f2d9dfa94e10956a64772899125e21c527e962e69f3`. Only prose lines 324, 331, 354,
  499 and 707 changed; no line was added or removed, and no code block changed.
- Seed: reseeded with `--parent-seed` (parent SHA-256 `8540a8f3a5fd00b8cd9d9ea9f199ee3544f173adcf3a1595eece51447cc594bc`,
  equal to the parent verdicts' `seed_digest`) through the redacting builder with TruffleHog 3.99.0
  (release archive checked against the Fleet workflow pin). New seed SHA-256
  `08d3d29372d7419db21bc9802cb7ad05d5c3a13a19cb62cb0449896b61ee1476`; 202 claims, 61 sources (the stale
  review-record source of FC3-202 is gone).
- Fix-round packet against the parent: 57 claims re-verified (2 `touched`, 46 `source_changed`,
  9 `affected`), 145 carried; census scope `changed` over lines 322-367, 497-518 and 622-709.
  The `source_changed` claims include every claim that cites the page itself, whose blob changed.
- Lab proof `scripts/labs/proofs/ztt-0.3-first-commands.json`: only `page_sha256` changed (line
  numbers and block bytes are unchanged). `lab_proof.py check` binds it; a local run of the shared
  harness from an empty scratch home passed 48 of 48 statements (19 required blocks, 3 skipped).
  Proof SHA-256 `66a3fb48c0fc7213f017b486a87da19008c998077404bbe18f2ffd8eb842aafd`. The PR's
  **Lab proofs on kind** run is the lab evidence of record.

## Dispositions

| Claim | Line | Verdict | Disposition |
|---|---|---|---|
| FC3-089 | 324 | UNSUPPORTED (no source for Windows or other desktops) | Narrowed to the macOS Finder Trash, which the cited Apple guide documents: the Finder moves a deleted item to the Trash, and emptying it normally shows a warning that can be skipped once (Option key) or turned off (Finder settings). "A graphical desktop can give you a safety net" is now an example, not a cross-desktop rule. |
| FC3-090 | 331 | UNSUPPORTED (Recycle Bin, "depends on the application") | Narrowed to the Apple guide's own terms: items moved to the Trash from the Mac remain until the Trash is emptied unless the Finder is set to empty it automatically; Put Back; iCloud Drive items are emptied after 30 days. The `rm` half is unchanged. |
| FC3-098 | 354 | UNSUPPORTED (nothing shows the Ubuntu lab uses GNU `rm`) | "as used in the Ubuntu lab" removed. The root guard is now attributed to the POSIX `rm` specification (an operand that resolves to the root directory is refused) and to GNU `rm`'s default `--preserve-root`; the POSIX `rm` capture is added as a candidate and linked inline. |
| FC3-202 | 703-704 | UNSUPPORTED (no tilde-expansion source; stale replay record) | Page unchanged. Candidates: the Bash manual (Tilde Expansion) and the POSIX Shell Command Language chapter added; the replay record of an older page blob removed. |
| FC3-204 | 499 | UNSUPPORTED (no tilde source; "in one step" overstates `cd ~` plus `mkdir`) | Wording fixed: the command "creates the walkthrough's `kubedojo-first-commands` directory in your home directory, because the shell replaces the leading `~` with your home directory". No equivalence with `cd ~` is claimed. Bash manual and POSIX shell chapter added as candidates. |
| Editorial call 4 nit 2 | 707 | nit | Taken (same reveal as FC3-202): the reveal now answers "No" first, then explains the path from `restaurant` and that `touch` updates the existing file's timestamps. FC3-203's text follows the line; `path_resolution(7)` added to its candidates. |
| Editorial call 4 nit 1 | 402-407 | nit | Carried, not on the repaired lines (owner claude-cto). |
| Editorial call 4 nit 3 | 372-378 | nit | Carried, not on the repaired lines (owner claude-cto). |

### Review of record round 1 (`gpt-6.2-sol`, head `a0fd4134`, CHANGES_REQUESTED)

| Finding | Disposition |
|---|---|
| F1 (P2) line 324 presented turning the warning off as the only way to skip it | Fixed: "normally shows a warning …, although that warning can be skipped once or turned off". Class (a rewritten line stating a safety net more strongly than the Apple guide): lines 324 and 331 re-read against the guide; 331 also tightened to the guide's "remain until you empty the Trash" plus automatic emptying. Lines 354, 499 and 707 make no safety-net claim beyond their sources. |
| F2 (P2) class D census reported no gap while literal misses existed | Fixed: the class D table below lists every re-verified claim with a literal miss and its disposition. Claims FC3-158, 163, 164, 165, 167, 168 and 169 now also cite the page, because their operands are names the page creates (kind `mixed`); FC3-159 gains the POSIX `cd` page. |
| F3 (P2) class B search missed line 52 (FC3-016) and mixed base and head matches | Fixed: class B now searches every `lab` mention at the head and labels the one base-only match. FC3-016 gains the lab's `setup.sh`, `step1/verify.sh` and `intro.md` as candidates, so the verifier can judge the "root account in the linked lab" attribution against the lab's own files. |

### Review of record round 2 (`grok-4.7-high`, head `4a4c156c`, CHANGES_REQUESTED; F1 and F3 resolved)

| Finding | Disposition |
|---|---|
| F2 (P2, still open) class D missed code-line claims with no backticks (FC3-092, 160, 166, 196, 205) | Fixed: the scripted check now also treats every line of a claim that lies inside a code fence or the frontmatter as a literal, and the table below is that re-run (38 claims). FC3-092, 160, 166 and 205 now cite the page (kind `mixed`). Class sweep: after the re-run, the only re-verified claims with a literal miss and no page citation are FC3-097 (`cp -r`, `rm -rf`: command and option letters only, no page-created operand) and FC3-101 (`Ctrl + L`). |
| F4 (P2) class B line list did not match its grep (174, 400, 407, 422 missing) | Fixed: the class B row lists every line `grep -n -i 'lab'` prints at the head, with a disposition for each. |

## Material cuts and their effect on the stated outcomes

| Line | Cut | Effect on the four outcomes |
|---|---|---|
| 324 | The cross-desktop statement ("usually gives you a trash or recycle bin") narrowed to one documented example (macOS Finder). | None. The outcome is safe deletion with `rm`; the contrast with a graphical Trash is kept, with the Mac as the worked example. Windows learners lose the Recycle Bin name only. |
| 331 | "Recycle Bin" and "depends on the application" removed. | None; the reveal still answers the prediction prompt at line 326 (where the item goes, and the safety net `rm` lacks). |
| 354 | "as used in the Ubuntu lab" removed. | None; the warning not to run `rm -rf /` and the limit of the guard stay. |
| 499 | "is the walkthrough's `cd ~` and `mkdir kubedojo-first-commands` in one step" replaced. | None; Step 1 still creates the same workspace for a learner who skipped the walkthrough (lab proof block 1). |

## Class-first census

| Class | Members (search) | Disposition |
|---|---|---|
| A. Cross-desktop Trash or Recycle Bin behaviour stated beyond the cited Apple guide | `grep -n -i 'recycle\|trash'` on the page at the head: lines 324, 326, 331, 340, 423, 440, 466. | 324 and 331 fixed. 326 is a prediction question. 340, 423, 440 and 466 state only what `rm` lacks, SUPPORTED in the parent round (FC3-093, FC3-123, FC3-129, FC3-139). |
| B. Behaviour attributed to the lab environment without a lab source | `grep -n -i 'lab'` on the page at the head: lines 7, 16, 24, 33, 39, 41, 43, 50, 52, 134, 174, 182, 344, 400, 407, 422, 764. Base-only match: 354 (the phrase this PR removes). | 354 fixed (base). 52 (FC3-016): lab files added as candidates. 7 is the frontmatter `lab:` key (no claim of its own; FC3-003 covers the lab metadata from line 8) and 16 is the time estimate (FC3-004). 24, 33, 174 and 344 speak of practice labs in general (24 is the outcomes introduction; 33, FC3-010, is a labelled hypothetical; 174, FC3-046, "many beginner labs begin with `cd ~`", SUPPORTED; 344, FC3-094, a general cleanup habit). 400 and 407 match inside "available" and 422 inside "relabel". 39, 41, 43, 50, 134 and 182 cite the lab's setup, step and verifier files (FC3-011, 012, 013, 015, 038, 048, SUPPORTED). 764 is the Sources list. |
| C. A `~` path without a tilde-expansion candidate (Bash manual or POSIX shell chapter) | Every seed claim whose text contains `~`: FC3-017, 018, 046, 047, 052, 057, 060, 132, 141, 158, 171, 177, 195, 202, 204, 205. | 202 and 204 fixed; the other 14 already had one. |
| C2. A rewritten line stating a safety net more strongly than its source (review F1) | Lines 324, 331, 354, 499, 707. | 324 and 331 fixed; the rest checked against their sources. |

### Class D: literals that no external candidate contains verbatim (#4177 class)

A scripted check compared the literals of the 57 re-verified claims with the text of their
external candidates. Literals are every backticked span and, for a claim without backticks, every
line of it that lies inside a code fence or the frontmatter. 38 claims have at least one miss:
FC3-002, 003, 065, 068, 085, 087, 092, 097, 101, 143, 144, 146, 150, 152, 154, 158, 159, 160, 161,
163, 164, 165, 166, 167, 168, 169, 171, 175, 177, 194, 195, 196, 200, 201, 202, 203, 204, 205.
Each has a disposition below (a claim can have several). None is an unresolved gap; the
independent verifier judges each claim's semantic support in the fix round.

| Disposition | Claims |
|---|---|
| D1. Operand names and paths the page itself creates in earlier steps (`restaurant`, `kitchen`, `storage/pantry/`, `olive-oil.txt`, `sugar.txt`, `flour.txt`, `cooking-stations`, `prep-area`, `chopping-board.txt`, `kubedojo-first-commands`, `sample-cafe`, `menu.txt`, `daily-specials.txt`, `ice-cream.txt`, `my-first-folder`, `restaurant-copy`, and the illustrative project paths at line 258); every one of these claims cites the page, which is the evidence. The page citation was added in this repair for FC3-092, 158, 160, 163, 164, 165, 166, 167, 168, 169 and 205. | FC3-065, 068, 085, 087, 092, 143, 144, 146, 150, 152, 154, 158, 160, 161, 163, 164, 165, 166, 167, 168, 169, 171, 175, 177, 194, 195, 196, 200, 201, 202, 203, 204, 205 |
| D2. Command forms whose command and each option letter are documented separately but never as this exact string (`rm <name>`, `cp -r`, `rm -rf`, `rm -r`, `mkdir -p`, `mkdir ~/<name>`, `ls -ld`, `ls -laR`, `ls <dir>/`, `cd ~`, `touch <name>`, `mv <name> <dir>/`). | FC3-092, 097, 143, 146, 158, 160, 163, 165, 166, 167, 168, 171, 177, 195, 196, 202, 205 |
| D3. `~` paths: Tilde Expansion is in a candidate (Bash manual or POSIX shell chapter). | FC3-158, 171, 177, 195, 202, 205 |
| D4. Frontmatter lines (`order: 4`; lab `id:`, `url:`, `duration:`, `difficulty:`, `environment:`): the page's own frontmatter, its siblings and the Starlight sidebar guide for the order, and the lab's `index.json` for the lab metadata. | FC3-002, 003 |
| D5. Keyboard notation: the page writes `Ctrl + L`; the readline candidate writes the same key as `C-l`. | FC3-101 |
| D6. Illustrative output: `No such file or directory` is introduced with "such as" and the missing-component condition is in `path_resolution(7)`; the placeholder path `/home/yourname/…` and the listing `chopping-board.txt    ice-cream.txt` are example output. | FC3-154, 159, 163 |
