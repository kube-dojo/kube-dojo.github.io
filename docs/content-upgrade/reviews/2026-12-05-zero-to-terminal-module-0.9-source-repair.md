# Source preparation and lab repair for Zero to Terminal 0.9

This repair freezes Zero to Terminal 0.9 "Software and Packages" for its first full source round (#2278), under the repair-first designated approval: one scoped repair PR on today's bytes, then a fresh round with the existing tooling. The page is **not** source-accepted; the round runs in a later task.

## Binding

- Baseline on `main` `e21215085a6bb1cbce4199526f84f0ddbd1ba090`: blob `46f4f922886127b039ebea079050d7c582b1ad5d`, SHA-256 `cbf5eaec850273bcf127efb58ea4e86974213542f6a7ad972b3cb7b5c88574ac`, 723 lines.
- Repaired page: blob `30fe75ff2d036f929007e995b850013141cf09e8`, SHA-256 `aeb3ed2ae12e183cf792942892468139f969d9dd8ec27bc3ec69850315ab57f2`, 748 lines (185 insertions, 160 deletions).
- Lab proof `scripts/labs/proofs/ztt-0.9-software-and-packages.json` (new): blob `c919fb84fc369ac2d3ed382ea1fd785c49ee3a23`, SHA-256 `8c9c7a07537bbcc293b036b3bfe3662a163a37ca112f05c87c566ca6239bf381`.
- Lab workflow `.github/workflows/lab-pilot.yml`: one step, "Remove htop and tree before the lab proofs", under claude-cto's grant for exactly that step (review finding F1).
- Canonical seed `docs/citation-seeds/prerequisites-zero-to-terminal-module-0.9-software-and-packages.json`: SHA-256 `c1a2b624b287b6c1a74ba8a55e752c4dafed2ee5773d1e9e71aa9636d01ca662`, schema version 2, no parent. It replaces the April schema-2 seed, whose 12 claims described an older page. 125 claims (96 external, 13 internal, 16 mixed) and 50 sources: 43 retained upstream captures and 7 Git objects (this page, the 0.4, 0.7, 0.8 and 0.10 pages, the lab proof and `scripts/labs/lab_proof.py`). One capture (`sources.list(5)`) carries a TruffleHog 3.99.0 `URI` redaction of an example credential URL; no claim quotes it.
- Scratch packet built with main's builder (`scripts/quality/build_source_receipt.py` unchanged from `main`, literal check of #4177 and link check of #4205): SHA-256 `423304af411978a2ca3937f778d7d9fe84ac923a0d541b1b0665437d34260312`, exit 0, no `candidate_coverage_gap`, no coverage waiver. No verifier was called.
- Planned round: 11 batches of up to 12 claims (`batch` reports `batch_count` 11); batch 1 carries the whole-page omission census.
- Editorial calls: the [baseline](2026-12-05-zero-to-terminal-module-0.9-editorial-baseline.md) (Grok 4.7 High, `NEEDS_CHANGES`). The final-bytes editorial call runs at the head the review of record approves, with the same family exclusions, and is recorded on the pull request so that the approved head does not move.

Rebuild the packet from the worktree root (the seed binds committed page bytes; the captures directory is in the hand-off archive):

```bash
.venv/bin/python -m scripts.quality.build_source_receipt packet \
  --seed docs/citation-seeds/prerequisites-zero-to-terminal-module-0.9-software-and-packages.json \
  --output "$TMP/packet.json"
```

## Editorial findings and their effect on the outcomes

| Finding | Disposition and learning outcome |
| --- | --- |
| E09-M1. The `tree` example pointed at `~/kubedojo-practice` with a recipe tree, but Module 0.4 builds the recipe tree in `kubedojo-recipes` and Module 0.7 uses `~/kubedojo-practice` for a downloaded page. | The worked example now runs `tree kubedojo-recipes` "from the directory that contains it" (Module 0.4 creates it with `mkdir kubedojo-recipes`), with a matching synthetic outline. The lab no longer depends on any earlier workspace: Task 3 creates `~/kubedojo-tree-practice`, lists it, and the cleanup removes it. The missing-directory case is now its own predicted step on `~/kubedojo-no-such-folder`. The Execute and Diagnose outcomes keep the `tree` practice with a result every learner can reproduce. |
| E09-M2. "Kubernetes 1.35+" appeared twice as an undated version floor. | Both removed. Quiz 1 now says the official documentation states which `kubectl` versions work with a cluster, which the Kubernetes install page states. No outcome depends on a minor version. |
| E09-M3. The inline Homebrew installer command was a volatile remote-execution string the reviewer could not verify. | The fenced command is cut. The paragraph links the Homebrew installation documentation pinned at tag 7.0.19 and says its installer is a script downloaded and run with Bash, so learners copy it only from that page. The caution about piping downloads into a shell stays in the trust paragraph. |
| E09-M4. Tasks 1 to 5 were flat copy-paste with one-paragraph notes (L1, L2, L4 at 3). | The lab is framed as the study-group setup notes from the module's scenario. Tasks 1 to 3 stay worked, with a predicted no-`sudo` error and a predicted missing-folder error. Tasks 4 and 5 state goals and make the learner choose the commands, with a concept hint, a command hint and solution notes. Task 6 gains an evidence-versus-cause hint before its solution. |
| E09-N1. Cleanup sat between Task 3 and Task 4. | Cleanup now follows the success criteria and ends the lab. |
| E09-N2. Cleanup named no verification command. | Ubuntu: `apt list --installed tree` after `sudo apt remove tree`; macOS: `brew list` no longer shows `tree`. |
| E09-N3. Piping `apt` output can print a stability warning. | The metadata section and the Task 4 notes say the warning is expected and why (`apt(8)` script-usage section); the proof requires the warning text. |

## Repairer's own findings (class census)

| Class | Members (baseline lines) | Disposition |
| --- | --- | --- |
| A. Wrong or unstable cross-page state | 270, 273, 279, 557, 568 (`~/kubedojo-practice` recipe tree) | Fixed with E09-M1. `git grep kubedojo-practice` on the repaired page finds nothing. |
| B. Undated volatile versions or tool rosters | 33 and 454 (Kubernetes floor); 128 (`dnf` / `yum`, CentOS); 131 (`choco`); 231 (installer string) | Floor and installer cut; `dnf` row names Fedora and Red Hat Enterprise Linux only; Windows row uses `winget`, Microsoft's own package manager. Synthetic transcript C keeps its labelled htop versions. |
| C. Sources off the citation allowlist or unreachable | Sources list: OWASP (redirects off-allowlist), Ubuntu Server docs, Debian Reference, Debian Policy, FHS, Fedora quick docs, ArchWiki, Chocolatey, sudo.ws, docs.brew.sh; inline link to docs.brew.sh (116) and the bookworm apt page (331) | Replaced with allowlisted primary sources captured for the seed: Debian trixie and Ubuntu noble manual pages, man7.org, Homebrew's own docs in `Homebrew/brew` at tag 7.0.19, Microsoft Learn, CPython and Go docs at release tags, kubernetes.io and Wikipedia for the dnf and pacman distribution facts. The Sources list now names the sources the claims cite. |
| D. Statements the sources do not state | "Engineers use package managers to patch …" (35); the from-source procedure (110); "start services" (162); `apt show` showing the installed version (367); `brew info` field list (377, 628, 636); `head -20` (386, 581); "dependency inspection is a diagnostic skill" paragraph (206); "metadata teaches humility" (411); the apt-requires-root and "before it installs anything" wording (123, 152) | Cut, or reworded to what a captured source or the lab run shows (`apt show` vs `apt-cache policy` and its candidate version; `brew info` "summary of information"; `head -n 20`; the permission error proved in Task 2). |
| E. Command spelling that differs from the manual | `apt list --upgradable` (293) | Now `--upgradeable`, the spelling in `apt(8)`; `apt` accepts both. |
| F. Lab statements the hosted run contradicted | Task 3 "3 directories, 1 file" (first draft) | The run printed `4 directories, 1 file` (tree 2.1.1 counts the named folder). The page now says the summary line ends with `1 file`, and the proof requires `directories, 1 file`. |

### Material cuts and their effect on the stated outcomes

| Cut | Effect |
| --- | --- |
| Inline Homebrew installer command (231) | None on the outcomes; installation stays a pointer to the pinned official page. |
| `choco` row (131) and its source | Compare keeps `apt`, `brew` and `dnf` as stated; Windows learners get `winget` and the WSL path. |
| Theory prediction "what does `apt install tree` print without `sudo`" and its vague reveal (164-170) | Moved into Task 2 as a run step with a reveal that quotes the real error; Execute and Evaluate gain a practised failure. |
| Generic paragraphs (35 second sentence, 206, 411) and the from-source step list (110) | No outcome loses teaching, practice or assessment; the remaining paragraphs carry each point once. |
| `brew info` field list and `apt show` installed-version wording | Diagnose now teaches `apt-cache policy` for installed versus candidate, practised in Task 5 and assessed in Quiz 6. |

The lesson keeps the source-to-binary walkthrough and both diagrams, the comparison table, the privilege and trust sections, the dependency diagram and conflict prediction, the remove, purge and autoremove distinction, every quiz scenario (Quiz 6 now compares two machines instead of restating Task 5), and Task 6's three transcripts.

## Lab proof

### Diagnosis on main

The static inventory (`scripts/labs/lab_proof.py inventory`, scratch `HOME`) of the baseline found 20 fenced blocks in the exercise: 17 one-statement Bash blocks and 3 text transcripts.

| Blocks (baseline lines) | Decision on main bytes |
| --- | --- |
| 1, 3, 6 (499, 519, 545): `sudo apt update`, `sudo apt install htop`, `sudo apt install tree` | Runnable on the hosted Ubuntu runner. |
| 2, 4, 7, 11, 13, 17 (505 … 631): `brew` commands | Skip: macOS path. |
| 5 (531): `htop` | Skip: interactive full-screen program; stdin is closed. |
| 8 (557): `tree ~/kubedojo-practice` | Defect: the result depends on state from Module 0.7, which may have removed it; on a fresh runner it fails. |
| 9, 10, 12, 14-16 | Runnable. |
| 18-20 (647-674) | Skip: synthetic transcripts. |

Page-stated expectations without a runnable check: the no-`sudo` error (164-170), the missing-directory output (270, 568), and the cleanup, which had no fenced command and sat before Task 4 (572-574).

### Repaired proof

The proof binds the repaired page (SHA-256 `aeb3ed2a…`). It has 19 blocks: 10 required (18 statements) and 9 skipped with reasons (5 macOS Homebrew blocks, the interactive `htop` launch, 3 synthetic transcripts). It requires: the strict refresh (`sudo apt update --error-on=any`) to exit 0, with neither `htop` nor `tree` installed at that point; the no-`sudo` install to fail with `Could not open lock file`, `(13: Permission denied)` and `are you root?`; each `sudo apt install` to print `Unpacking` and `Setting up` for its package, and the package to be installed afterwards (`dpkg-query` status `installed`); the practice outline naming `notes`, `recipes`, `desserts` and `tiramisu.txt` and ending `directories, 1 file`; the missing folder to fail with `[error opening dir]` and `0 directories, 0 files`; the depth-limited listing to show `notes`, `recipes` and `directories, 0 files` and, on a read-only rerun, neither `desserts` nor `tiramisu`; the `apt` pipe warning, an `[installed` record and `htop 3.`, each also checked by a read-only rerun of its own command (`apt list --installed | head -n 20`, `htop --version`); `Depends:`, `Suggests:`, `Installed:`, `Candidate:` and `Version table:` from Task 5, likewise checked against `apt-cache depends htop` and `apt-cache policy htop` alone, including a `Packages` source line and the dpkg status line in the version table; and the cleanup to remove the folder, leave `tree` not installed, and leave no `tree/` line in `apt list --installed tree`.

**Install from an absent state (review finding F1).** The GitHub-hosted Ubuntu 24.04 image ships `htop` and `tree`, so the first runs only showed `apt` answering "already the newest version". Under claude-cto's grant for exactly one step, the lab job now purges both packages before the proofs and fails if `dpkg-query` still reports either as installed. No other proof's Hands-On Bash or the CKA 5.1 pilot runs `htop` or `tree` (checked on `main`; the only `tree` matches elsewhere are `git diff-tree` in the ZTT 0.6 proof). The proof then asserts the absent state after Task 1 and requires real installs. In run 47551603130 the purge also removed the image's `ubuntu-server` metapackage, which depends on `htop`; the CKA 5.1 pilot and every other proof passed afterwards. The general fix, declared proof preconditions in `lab_proof.py`, stays with claude-cto (card E).

Hosted runs ("Lab proofs on kind", GitHub-hosted Ubuntu 24.04):

- Run [47546499661](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47546499661) on `9402f10d` (first draft): every required block passed except block 9, which printed `4 directories, 1 file` where the draft expected 3. Class F above.
- The run of record for the final head is cited in the PR and the final result.

The page's install, update and remove commands were not run on the authoring machine (host-change ban); the hosted runner is the execution evidence.

## Review of record, round 1

Sol 6.2 (`gpt-6.2-sol`, OpenAI, Codex), task `turn-kd-27-ztt09fix-rr1`, head `b813618a9737af080abab21aa8de2d04b2ef00ac`, recorded `CHANGES_REQUESTED` (five P2, two P3).

| Finding | Class census | Disposition |
| --- | --- | --- |
| F1 (P2) install blocks pass against preinstalled packages | Members: Task 2 and Task 3 install blocks (proof blocks 4 and 7). The removal path (Cleanup, block 19) is exercised for `tree`. | Residual by the driver's ruling: a runner change is outside this PR's paths and needs its own tool PR (owner claude-cto). Stated plainly under Lab proof; nothing claims more. Round 2 contested this disposition; claude-cto then granted one lab-workflow step, which fixes F1 (see Lab proof). |
| F2 (P2) a refresh can exit 0 after a transient error | Members: the chained upgrade example and Task 1, the two places where the page or proof relies on the refresh's exit status. The other `apt update` examples are followed by reading output, not by a chained command. | Both use `--error-on=any` (documented in the Debian trixie and Ubuntu noble `apt-get` manuals); the theory explains the default; Task 1's notes say an error now fails the command. Claims S09-067, S09-121, S09-122. |
| F3 (P2) installed versus candidate described as "newest offered" | Members: page search for `newest`, `candidate` and `Installed:`; only the Task 5 prompt conflated them (Quiz 6, the metadata section, the hints, the notes and Task 6 already say candidate). | Task 5 asked whether the installed version is the candidate `apt` would install from current sources (claim S09-123); round 2 refined this wording. |
| F4 (P2) `apt-cache depends` described as listing only dependencies | Members: every statement about `apt-cache depends` (metadata section, Task 5 hint, Task 5 notes, Quiz 6 and Task 6 do not describe its output). | Each now says it lists relationships by type, with `Depends:` as requirements and `Suggests:` as optional; the proof requires both labels. Claims S09-082, S09-114, S09-124; round 2 refined the metadata-section wording. |
| F5 (P2) depth example's check passes without a depth limit | Members: proof expectations that a weaker state also satisfies. Block 11 was one; blocks 4 and 7 are F1; block 1 is F2; the others check text only the intended outcome prints. | The example lists the lab's own folder; the proof requires `notes`, `recipes` and `directories, 0 files`, and a read-only rerun must not show `desserts` or `tiramisu`. |
| F6 (P3) macOS list not limited to 20 lines | Members: Task 4's macOS hint. | `brew list \| head -n 20`. |
| F7 (P3) proof counts in this record | Members: the Lab proof summary. | Corrected to 18 required statements and 5 macOS skips. |

## Review of record, round 2

Sol 6.2, task `turn-kd-27-ztt09fix-rr2`, head `6613e0f6ed5a6166bbd59392cca38638f0a43ea0`, recorded `CHANGES_REQUESTED`. F2, F5, F6 and F7 resolved. The reviewer contested F1: "The frozen lab still requires actual installations, and the exact-head run reports zero new installations for both packages. F1 remains open and needs escalation to claude-cto for a runner that can prove the absent-to-installed transition." Escalated through the driver, claude-cto granted one step in `.github/workflows/lab-pilot.yml` that purges both packages before the proofs; the proof now asserts the absent state and the real installs (see Lab proof).

| Finding | Class census | Disposition |
| --- | --- | --- |
| F3 (P2, round 2) the candidate described as coming from current sources | Members: Task 5 prompt and notes; Quiz 6's "their repositories"; Task 6's "repository origins". The metadata section already used the `apt-cache(8)` wording. | The candidate is now "the version APT's policy selects for installation", and the version table "lists each version and where it comes from"; Quiz 6 and Task 6 say "where each version comes from". macOS learners check `brew outdated htop`, which lists `htop` only if a newer version is available. Claims S09-101, S09-114, S09-116, S09-123, S09-125. |
| F4 (P2, round 2) every listed package described as satisfying its relationship | Members: the metadata section (the Task 5 hint and notes already speak of labelled relationships). | `apt-cache depends` "groups the packages related to a package by relationship type", with `Conflicts:` lines naming packages that cannot be installed alongside it (`deb-control(5)`). Claim S09-082. |
| F8 (P2, new) block 14's expected labels can come from a sibling statement | Members: multi-statement proof blocks whose expected text another statement in the block also prints: block 14 (`apt show` prints `Depends:` and `Suggests:`) and block 12 (`apt search` can print `[installed`). Blocks 9 and 19 print their expected text from one statement only. | Read-only `verify` reruns check `apt-cache depends htop`, `apt-cache policy htop`, `apt list --installed \| head -n 20` and `htop --version` each on its own output. |

## Review of record, round 3

Gemini 4 Neon High (`gemini-4-neon-high`, Google, AGY), at risk `critical` with the `infra` profile because the PR now changes the lab workflow; task `turn-kd-27-ztt09fix-rr3`, head `7bc5e985c4b98cc263caaa7c7b9cf1a1d0e908df`, recorded `CHANGES_REQUESTED` with `SECURITY_VERDICT: PASS`. F1 to F8 resolved, including the workflow step's security audit.

| Finding | Class census | Disposition |
| --- | --- | --- |
| F9 (P2) the version-table wording added for F3 had no source and no proof check | Members: every page-stated lab output that no captured source states and the proof did not check. Block 14's version table (Task 5 notes, Quiz 6, Task 6); block 9's `notes`, `recipes` and `desserts` names (Task 3); block 19's "the list shows no installed `tree` entry" (Cleanup). Every other stated output was already an `expect_output`, `expect_failures` or `verify` check. | Block 14 now requires `Version table:` and checks `apt-cache policy htop` alone for that heading, a `Packages` source line and the dpkg status line; block 9 requires the three names; block 19's `verify` requires that `apt list --installed tree` prints no `tree/` line. Claims S09-101, S09-109, S09-114, S09-116 and S09-117 cite the proof. |

## Claim ledger

The 125 claims cover every technical assertion on the page, including table cells, quiz answers, lab notes and the site's own metadata (title, sidebar order, time estimate, prerequisite and next-module links). Claim texts are exact page quotes; `scripts/quality/build_source_receipt.py seed` checked every span. Internal claims cite the committed sibling pages; lab-result claims cite the proof file and `scripts/labs/lab_proof.py`, which defines an expected failure as a non-zero exit that prints the stated text.

### Candidate coverage (literal and link check)

Main's coverage function returns zero gaps. Its literal check reads long flags, field paths and `kubectl`/`kind`/`bash` commands; this page states seven such literals. A shadow pass then checked all 156 inline-code spans in claim texts against each claim's candidates: the 39 not found verbatim are placeholders (`package-name`, `keyword`), the page's own example names (`my-program`, `fmt.Println`) or command forms whose manual documents the subcommand without the program prefix (`apt show` under `apt(8)`'s `show`). The lock-file error text first missed in the proof was added to the proof's expected output.

| Claim | Literal | Candidate containing it |
| --- | --- | --- |
| S09-064 | `--upgradeable` | https://manpages.debian.org/trixie/apt/apt.8.en.html |
| S09-067 | `--error-on` | https://manpages.debian.org/trixie/apt/apt-get.8.en.html (also the Ubuntu noble apt-get manual) |
| S09-078 | `--installed` | https://manpages.debian.org/trixie/apt/apt.8.en.html |
| S09-081 | `--version` | https://manpages.debian.org/trixie/htop/htop.1.en.html |
| S09-101 | `--version` | https://manpages.debian.org/trixie/bash/bash.1.en.html (also in the htop manual, a candidate) |
| S09-121 | `--error-on` | https://manpages.debian.org/trixie/apt/apt-get.8.en.html |
| S09-122 | `--error-on` | https://manpages.debian.org/trixie/apt/apt-get.8.en.html |

| Claim | Cited link | Candidate with that identity |
| --- | --- | --- |
| S09-004 | /prerequisites/zero-to-terminal/module-0.4-files-and-directories/ | src/content/docs/prerequisites/zero-to-terminal/module-0.4-files-and-directories.md |
| S09-004 | /prerequisites/zero-to-terminal/module-0.7-what-is-networking/ | src/content/docs/prerequisites/zero-to-terminal/module-0.7-what-is-networking.md |
| S09-028 | https://github.com/Homebrew/brew/blob/7.0.19/docs/Formula-Cookbook.md#homebrew-terminology | https://github.com/Homebrew/brew/blob/7.0.19/docs/Formula-Cookbook.md |
| S09-056 | https://github.com/Homebrew/brew/blob/7.0.19/docs/Installation.md | https://github.com/Homebrew/brew/blob/7.0.19/docs/Installation.md |
| S09-070 | https://manpages.debian.org/trixie/apt/apt.8.en.html | https://manpages.debian.org/trixie/apt/apt.8.en.html |
| S09-119 | /prerequisites/zero-to-terminal/module-0.10-what-is-the-cloud/ | src/content/docs/prerequisites/zero-to-terminal/module-0.10-what-is-the-cloud.md |

A negative control (S09-070 given only the Ubuntu apt page) was refused with `candidate_coverage_gap` naming the trixie link. No link or literal waiver is needed. The Killercoda link (line 469) and the frontmatter `lab:` block point at KubeDojo's own scenario; they sit in an instruction and in site configuration, no claim rests on them, and the scenario is not a source.

## Omission census

A character census of the final page (scratch `char_census.py`, archived) marked every character a claim text covers and listed each uncovered run of three or more words outside code fences: 228 runs on 202 lines. Each is one of the kinds below; none states a technical fact that no claim covers.

| Kind | Lines | Disposition |
| --- | --- | --- |
| Frontmatter configuration, section headings and table header rows | 3, 9, 10, 14, every `##`/`###` heading, and the header rows at 125, 390, 396, 404 and 413 | Site configuration (slug, KubeDojo lab scenario URL and duration, complexity label); headings. Title, order, time and links are claimed (S09-001 to S09-004, S09-119). |
| Outcomes, scope and roadmap | 18, 24, 26-29, 37 | Learning objectives and prerequisites, not factual claims. |
| Labelled scenarios and hypotheticals | 33, 137, 194, 198, 202, 384, 465 | Marked "Hypothetical scenario" or "Exercise scenario", or a stated hypothetical (`libfoo`). |
| Analogies, framing and transitions | 35, 43, 49, 51, 63, 79, 91, 110, 116, 123, 133, 152 (first two sentences), 156 (first sentence), 162 (first sentence), 168, 180, 196, 208, 218, 220, 226, 232, 238 (last clause), 250, 256, 294, 302 (first sentence), 310, 322, 342, 358 (clause), 364, 370, 376, 382, 425 | No new fact; each restates a neighbouring claim or frames the next step. |
| Advice and recommendations | 135, 139, 145 (last clause), 154, 156 (last sentence), 162, 164, 244, 275, 300, 316, 332, 334, 338, 352, 386, Patterns/Anti-Patterns/When "Use It When" and "Better Alternative" cells (392-408), Common Mistakes cause and fix cells (415-421), quiz advice (429, 435, 441, 447, 453, 459) | Practice guidance, not product behaviour. Technical cells are claimed (S09-084 to S09-095, S09-120). |
| Prompts, `<summary>` lines, hints, instructions and checklists | 93, 95, 97, 198, 200, 328, 330, 427-457 (questions), 467-720 except the claimed notes | Not factual claims; lab statements are proved by the proof. |
| Interpretations of synthetic transcripts | 691, 693, 695 | Reasoning about labelled simulated output; the command advice is claimed (S09-115, S09-116). |
| Sources list and next-module sentence | 724-744, 748 | References and a transition. |

Changed lines for the Ukrainian mirror (`src/content/docs/uk/prerequisites/zero-to-terminal/module-0.9-software-and-packages.md`, owner claude-cto): every section except the outcomes, the Software section's diagrams and Task 6's transcripts changed; see the PR diff.
