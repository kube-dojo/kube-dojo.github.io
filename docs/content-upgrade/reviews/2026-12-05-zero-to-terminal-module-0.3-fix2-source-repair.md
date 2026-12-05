# Source repair 2: prerequisites/zero-to-terminal/module-0.3-first-commands.md

Repairs the five UNSUPPORTED claims that the fix round at blob `f18a0239ef4aaf98c454444369d996bafaa5884d`
(SHA-256 `68a605dc6b53ad9b872cb0169907571efb5a243fe92370bebd3be5edaf84ee1b`) recorded in
[the round record](2026-12-05-zero-to-terminal-module-0.3-fix-round-source-round.md) and
[its merged verdicts](2026-12-05-zero-to-terminal-module-0.3-fix-round-source-verdicts.json)
(SHA-256 `1bbdc2331739eadf6cd636378b5f5365bf9878cdaf3162dbd53afb43daddf846`). That verdict set is the
parent for the next section 3 fix round.

- Repair author: `claude-opus-5-5` (anthropic), task `cto-fa49-ztt03fix-opus`. Page author of record
  in the seed: `gpt-6.2-sol` (openai), unchanged.
- Repaired page: blob `c52b94ee36cedf13a24cf9db6125dd83bae0fe2f`, SHA-256
  `4afc5cfecde7c9341697554a5c961bb93ea2c2d40b5535d1847f9117f61a377b`. Only prose lines 324, 331, 354,
  499 and 707 changed; no line was added or removed, and no code block changed.
- Seed: reseeded with `--parent-seed` (parent SHA-256 `8540a8f3a5fd00b8cd9d9ea9f199ee3544f173adcf3a1595eece51447cc594bc`,
  equal to the parent verdicts' `seed_digest`) through the redacting builder with TruffleHog 3.99.0
  (release archive checked against the Fleet workflow pin). New seed SHA-256
  `42ebb7e92412c42f075d2b8320e3e5ec19e49086594c6b49b8ccccfc49367ffa`; 202 claims, 61 sources (the stale
  review-record source of FC3-202 is gone).
- Fix-round packet against the parent: 56 claims re-verified (2 `touched`, 34 `source_changed`,
  20 `affected`), 146 carried; census scope `changed` over lines 322-367, 497-518 and 622-709.
  The 34 `source_changed` claims include every claim that cites the page itself, whose blob changed.
- Lab proof `scripts/labs/proofs/ztt-0.3-first-commands.json`: only `page_sha256` changed (line
  numbers and block bytes are unchanged). `lab_proof.py check` binds it; a local run of the shared
  harness from an empty scratch home passed 48 of 48 statements (19 required blocks, 3 skipped).
  Proof SHA-256 `a14d8df9f2c0a8eb7f278eba5898a3fb76b88de18979835b0b455efe98a3f997`. The PR's
  **Lab proofs on kind** run is the lab evidence of record.

## Dispositions

| Claim | Line | Verdict | Disposition |
|---|---|---|---|
| FC3-089 | 324 | UNSUPPORTED (no source for Windows or other desktops) | Narrowed to the macOS Finder Trash and its emptying warning, which the cited Apple guide documents; "A graphical desktop can give you a safety net" is now an example, not a cross-desktop rule. |
| FC3-090 | 331 | UNSUPPORTED (Recycle Bin, "depends on the application") | Narrowed to the Mac Trash as a holding place, Put Back, and the location-dependent retention (iCloud Drive items emptied after 30 days), all from the Apple guide. The `rm` half is unchanged. |
| FC3-098 | 354 | UNSUPPORTED (nothing shows the Ubuntu lab uses GNU `rm`) | "as used in the Ubuntu lab" removed. The root guard is now attributed to the POSIX `rm` specification (an operand that resolves to the root directory is refused) and to GNU `rm`'s default `--preserve-root`; the POSIX `rm` capture is added as a candidate and linked inline. |
| FC3-202 | 703-704 | UNSUPPORTED (no tilde-expansion source; stale replay record) | Page unchanged. Candidates: the Bash manual (Tilde Expansion) and the POSIX Shell Command Language chapter added; the replay record of an older page blob removed. |
| FC3-204 | 499 | UNSUPPORTED (no tilde source; "in one step" overstates `cd ~` plus `mkdir`) | Wording fixed: the command "creates the walkthrough's `kubedojo-first-commands` directory in your home directory, because the shell replaces the leading `~` with your home directory". No equivalence with `cd ~` is claimed. Bash manual and POSIX shell chapter added as candidates. |
| Editorial call 4 nit 2 | 707 | nit | Taken (same reveal as FC3-202): the reveal now answers "No" first, then explains the path from `restaurant` and that `touch` updates the existing file's timestamps. FC3-203's text follows the line; `path_resolution(7)` added to its candidates. |
| Editorial call 4 nit 1 | 402-407 | nit | Carried, not on the repaired lines (owner claude-cto). |
| Editorial call 4 nit 3 | 372-378 | nit | Carried, not on the repaired lines (owner claude-cto). |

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
| A. Cross-desktop Trash or Recycle Bin behaviour stated beyond the cited Apple guide | `grep -n -i 'recycle\|trash'` on the page: lines 324, 326, 331, 340, 423, 440, 466. | 324 and 331 fixed. 326 is a prediction question. 340, 423, 440 and 466 state only what `rm` lacks, SUPPORTED in the parent round (FC3-093, FC3-123, FC3-129, FC3-139). |
| B. An implementation or behaviour attributed to the lab environment without a lab source | `grep -n -i 'ubuntu lab\|in the lab\|lab uses\|lab image'`: lines 39, 41, 43, 134, 182, 354. | 354 fixed. The others cite the lab's own setup and step files and were SUPPORTED (FC3-011, FC3-012, FC3-013, FC3-038, FC3-048). |
| C. A `~` path without a tilde-expansion candidate (Bash manual or POSIX shell chapter) | Every seed claim whose text contains `~`: FC3-017, 018, 046, 047, 052, 057, 060, 132, 141, 158, 171, 177, 195, 202, 204, 205. | 202 and 204 fixed; the other 14 already had one. |
| D. Missing candidate for a stated literal (#4177 class) | A scripted check of every claim's backticked literals against its external candidates' text. | Every remaining gap is a name the page itself creates (for example `restaurant`, `menu.txt`), a shortcut written differently in the vendor guide, or a combined flag such as `-ld`; each is covered by the page self-citation or was SUPPORTED in the parent round. No external-literal gap remains in the 56 re-verified claims. |
