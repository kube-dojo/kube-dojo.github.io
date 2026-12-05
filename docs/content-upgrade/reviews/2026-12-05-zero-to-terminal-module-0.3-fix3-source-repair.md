# Source repair 3: prerequisites/zero-to-terminal/module-0.3-first-commands.md

Repairs FC3-016 (line 52), the one UNSUPPORTED claim in
[the fix-round-2 verdicts](2026-12-05-zero-to-terminal-module-0.3-fix2-round-source-verdicts.json)
(SHA-256 `40845a3ec72d41a64a5c9459e94117b7bc239305e6aeffbc686c595675e4e10f`; 202 claims, 201 SUPPORTED).
That verdict set is the parent for the next section-3 round, which re-verifies only the claims listed
under *Packet* below.

- Repair author: `claude-opus-5-5` (anthropic), task `turn-kd-26-ztt03fix3`, 2026-12-05. Page author of
  record in the seed: `gpt-6.2-sol` (openai), unchanged.
- Page: **unchanged**. Blob `5feddb7ca22e906740c59a21a9bdc0282c1e60e3`, SHA-256
  `758893ed1c71b8ffe34b2f2d9dfa94e10956a64772899125e21c527e962e69f3`. The lab proof
  `scripts/labs/proofs/ztt-0.3-first-commands.json` (SHA-256 `66a3fb48…`), editorial call 5 and the
  fix-2 deployed smoke record all still bind these bytes.
- Seed: reseeded with `--parent-seed` (parent SHA-256
  `08d3d29372d7419db21bc9802cb7ad05d5c3a13a19cb62cb0449896b61ee1476`, equal to the parent verdicts'
  `seed_digest`) through the redacting builder with TruffleHog 3.99.0 (release archive checked against
  the Fleet workflow pin `e35ae3fd…`). New seed SHA-256
  `9d3188cf278b653d5d9beac1000a73601ad51ea8a8a2350cd06004efc3235e40`; 202 claims, 63 sources.
- Packet against the parent, built without a verifier call: 4 claims re-verified, 198 carried, no
  changed page range, census scope `changed`, no `candidate_coverage_gap` refusal.

| Re-verified | Reason | Cause |
|---|---|---|
| FC3-016 | `source_changed` | This repair: new candidates. |
| FC3-002, FC3-005, FC3-191 | `source_changed` | Not this repair. Modules 0.2 and 0.4 were repaired on `main` after the parent seed (blobs `8b6cca3f` to `f2f3c2fa` and `0466d72c` to `0dd82f11`), and the builder binds internal sources at `HEAD`. Checked at the new bytes: titles, slugs and `order: 3` / `order: 5` are unchanged; 0.2 still teaches opening a terminal and typing a command (its outcome 1); 0.4 still covers organizing files and navigating paths (its outcome 1). |

## Option chosen: (b), keep the bytes and attach sources

The builder's own functions show that option (a), rewording line 52, cannot keep the round to FC3-016.
Any edit to line 52 changes the page blob, which 43 claims cite (each becomes `source_changed`), and
the edit's block (lines 37-61) marks FC3-011 to FC3-019 `affected`. With the three drift claims that
is 54 re-verified claims, 53 of them SUPPORTED at the parent: the fix-2 process miss (settled claims
re-opened to verifier variance) at ten times the scale. It would also need a new lab proof binding, a
lab run, an editorial call and a smoke record. Option (b) re-verifies 4.

The sentence as written is supported by the retained text of its new candidate set:

| Part of line 52 | Source passages (retained text) |
|---|---|
| a prompt when the shell is ready | POSIX Shell Command Language, `PS1`: "Each time an interactive shell is ready to read a command…"; bash(1) PROMPTING: "bash displays the primary prompt PS1 when it is ready to read a command". |
| ending in `$` | POSIX: `The default value shall be "$ ".`; bash(1): ```The default value is ``\s-\v\$ ''.``` and `\$ if the effective UID is 0, a #, otherwise a $`. |
| or `%` | zshparam(1), `PS1`: ``The default is `%m%# '.``; zshmisc(1), Shell state: ``%#  A `#' if the shell is running with privileges, a `%' if not.``; Apple Terminal User Guide: "if a user named michael is using the default zsh shell, the prompt appears as: michael@MacBook-Pro ~ %". |
| often | The default prompts of the POSIX shell, Bash and zsh, the Mac's default shell in Apple's guide, all end in `$` or `%` for an ordinary user. The fix-2 verifier accepted the `$` half and named the gap: no candidate documented "zsh default PS1/PROMPT or %# prompt endings". zshparam, zshmisc and the Apple guide now do. |
| the root account in the linked lab may use `#` | bash(1) `\$` (a `#` for effective UID 0); zshmisc `%#` (a `#` with privileges); the lab's `setup.sh`, `step1/verify.sh` and `intro.md` (kept) for the lab's `root` and `ubuntu` accounts. |
| contents depend on shell and configuration | bash(1) PROMPTING; zshmisc EXPANSION OF PROMPT SEQUENCES; Apple: "The prompt you see depends on your Terminal and shell settings". |

Candidate change for FC3-016 only:

- Removed zshbuiltins(1): the fix-2 verifier found it covers only builtins. It stays in the seed for
  FC3-037 and FC3-113.
- Added zshparam(1) and zshmisc(1) (Debian bookworm `zsh-common`, captured 2026-12-05T08:13Z, body digests
  `sha256:ac178ecc…` and `sha256:2993986f…`), and the Apple Terminal User Guide page already captured
  for FC3-011 (no new capture).
- Kept bash(1), the POSIX shell chapter and the three lab files.

Residual risk: "often" rests on documented defaults, not a usage statistic. If the round still finds
FC3-016 UNSUPPORTED, the fallback is option (a) with this wording, which drops the frequency word and
keeps the macOS case: "When the shell is ready, it displays a prompt: for an ordinary user, Bash's
default prompt ends in `$` and zsh's (the Mac's default shell) in `%`; the root account in the linked
lab may use `#`." Its footprint is the 54-claim round above.

## Candidate-literal pass

Each literal FC3-016 states, checked with the builder's `normalized` and `unredacted_stretches` against
the retained text of its candidates. A one-character literal occurs in many texts, so the third
column gives the passage that states its prompt meaning. None of the eight candidates has a redaction
marker. The builder's `coverage_gaps` reports none for the four re-verified claims; FC3-002, FC3-005
and FC3-191 state no code literal.

| Literal | Candidates containing it | Passage stating the meaning |
|---|---|---|
| `$` | bash(1), POSIX shell chapter, zshparam(1), zshmisc(1), lab `setup.sh`, lab `step1/verify.sh` | bash(1) `\$`: `a #, otherwise a $`; POSIX `PS1` default `"$ "` |
| `%` | bash(1), POSIX shell chapter, zshparam(1), zshmisc(1), Apple Terminal User Guide | zshmisc `%#`: ``a `%' if not``; zshparam default ``The default is `%m%# '.``; Apple `michael@MacBook-Pro ~ %` |
| `#` | bash(1), POSIX shell chapter, zshparam(1), zshmisc(1), lab `setup.sh`, lab `step1/verify.sh`, lab `intro.md` | bash(1) `\$`: `if the effective UID is 0, a #`; zshmisc `%#`: ``A `#' if the shell is running with privileges`` |

## Class-first census

| Class | Members (search at the head) | Disposition |
|---|---|---|
| A. A frequency word whose candidates may not document it (the FC3-016 failure) | `grep -n -i -w -E 'often\|usually\|typically\|commonly\|generally\|most\|many\|frequently\|normally\|common'`: lines 52, 58, 94, 96, 174, 238, 324, 352, 354, 400, 436, 443, 445, 484. | 52 (FC3-016) repaired. 436 is the "Common Mistakes" heading (no claim). The other 12 lines are FC3-018, 028, 029, 046, 062, 089, 097, 098, 113, 132, 134 and 142, all SUPPORTED in the parent verdicts at these bytes and candidates. They are left untouched so they stay carried. |
| B. Prompt symbol or prompt content | ``grep -n -i -E 'prompt\|`[$%#]`'`` plus the example prompt line 55: lines 37, 43, 52, 55, 58, 94, 331, 352, 762. | 52 repaired. 43 (FC3-013), 55 (FC3-017), 58 (FC3-018) and 94 (FC3-028) SUPPORTED at the parent and carried. 331 (FC3-090) and 352 (FC3-097) use "prompt" for a confirmation prompt; 762 (FC3-179) is the bash(1) Sources entry; 37 is the section heading. |
| C. Internal candidates whose file changed on `main` since the parent seed | Every `git-object://` source in the parent seed compared with `git rev-parse HEAD:<path>`: module 0.2 and module 0.4 differ; the page itself, `index.md`, `astro.config.mjs` and `docs/labs-project-plan.md` match. | FC3-002, FC3-005 and FC3-191 rebound at `HEAD` and re-verified in the round (table above). |
