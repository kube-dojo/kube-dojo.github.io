# Editorial baseline for Zero to Terminal 0.9

- The page on `main` at `e21215085a6bb1cbce4199526f84f0ddbd1ba090` had blob `46f4f922886127b039ebea079050d7c582b1ad5d` and SHA-256 `cbf5eaec850273bcf127efb58ea4e86974213542f6a7ad972b3cb7b5c88574ac`. The branch head reviewed for this call was `03905a237f9502e5992aeaab1e809a094deb98c4`, whose only change was the first two paragraphs of this record; the lesson there is byte-identical to `main`.
- Task `turn-kd-27-ztt09fix-ed1`, nonce `b06377bb8f8d4e83a47000d2597e3599`, read-only, finished `2026-12-05T17:08:23Z` with status `done` (694 s).
- Grok 4.7 High (`grok-4.7-high`, xAI, Cursor, high effort) was selected by `closeout_cli resolve-reviewer` with the Anthropic author family and the OpenAI page-author family excluded (`--author-model claude-opus-5-5 --subject-family openai`). Claude Opus 5.5 (Anthropic) authors the repair. The page's earlier authors are OpenAI (Codex, #3793 and #3819) plus one mechanical Anthropic commit (c96b38854).
- Editorial verdict `NEEDS_CHANGES`. Module 32/40 (every dimension 4), lab 17/25 (L1, L2 and L4 at 3), four material findings and three nits. See the [repair record](2026-12-05-zero-to-terminal-module-0.9-source-repair.md) for dispositions.
- The sealed result SHA-256 is `34c184a52b4736a62a049081dcf27bc5d39ceecfb5796dc9a436d93cb707636f`. This copy is the reply text from that result with the reviewer's working-directory path redacted and trailing whitespace trimmed.

## Verbatim reply

**NEEDS_CHANGES.** The module scores **32/40** and the lab scores **17/25**. Every module dimension is 4, so the sum floor fails. The lab floor fails because L1, L2, and L4 are 3. The concrete repair is the wrong practice directory, the undated Kubernetes minor, and the unverified Homebrew installer line.

## 1. Pin verification and provenance

Reviewer: Grok 4.7, family xAI, harness Cursor. Outside the OpenAI author family and the Anthropic mechanical-edit family. Editorial diagnosis only. Timestamp of the pin check: `date -u` → `Sat Dec 5 04:57:12 PM UTC 2026`. Later command checks: `Sat Dec 5 05:06:20 PM UTC 2026`.

Commands and results, cwd `<review worktree>`:

| Command | Result |
|---|---|
| `git rev-parse HEAD` | `03905a237f9502e5992aeaab1e809a094deb98c4` |
| `git rev-parse HEAD:src/content/docs/prerequisites/zero-to-terminal/module-0.9-software-and-packages.md` | `46f4f922886127b039ebea079050d7c582b1ad5d` |
| `sha256sum` of that page | `cbf5eaec850273bcf127efb58ea4e86974213542f6a7ad972b3cb7b5c88574ac` |
| `wc -l` | 723 |
| `git rev-parse origin/main` | `e21215085a6bb1cbce4199526f84f0ddbd1ba090` |
| blob of the page at `origin/main` | `46f4f922886127b039ebea079050d7c582b1ad5d` |
| `git diff --stat origin/main -- <page>` | empty |

The pin matches. The page bytes match `origin/main`. I read all 723 lines.

Authorship from `git show -s --format=%B`:

- `cc299d282` (#3793): `X-Agent: codex/kd-i2278-p09-terra-2` and `X-Agent: codex/kd-i2278-p09-fix-terra-1`
- `7c4bd9c9` (#3819): `X-Agent: codex/kd-wp09-fix-terra-1`
- `c96b38854` (#3980): `X-Agent: claude/cto-47b7-kd4quizhtml-claude`; the message says the quiz rewrite changed markup, not prose words

Verifier, source checks skipped so it would not fetch:

`.venv/bin/python scripts/quality/verify_module.py --skip-source-check --summary <page>`

Result: tier `T1`, `failure_gates: {"structure_order_correct": 1}`, `words_per_outcome` 1094, length flag null, `outcomes_aligned` true. The order gate requires a "Did You Know" heading between "Why This Module Matters" and "Common Mistakes". This page has none (`did_you_know_count` 0), so `did` is null and the order check fails. The rubric does not require that heading. The token aligner credits Quiz 1 for Execute, Compare, and Diagnose together; the outcome map below is the one I use.

**Supported on this host** (`man apt`, apt 3.2.1; `man htop`; `man tree`, tree v2.3.1; `htop --version` → `htop 3.4.1`):

- `apt update` downloads package information and is separate from upgrade.
- `apt upgrade` never removes an installed package; an upgrade that needs a removal is not performed. The man page also says new packages are installed when dependencies require them. The page states the hold-back and does not deny the new-package case.
- `remove` "leaves usually small (modified) user configuration files"; `purge` removes those leftovers and "does not affect any data or configuration stored in your home directory"; `autoremove` removes automatically installed packages that are no longer needed, and the man page says to check that list.
- `man apt` documents `list --upgradeable`. Bash completion and `/usr/share/doc/apt/examples/configure-index` (`apt::cmd::upgradable`) use the page's spelling `--upgradable`. I did not execute `apt list`.
- `htop` has `-V --version`, and interactive `F10, q` quits.
- `tree -L` is "Max display depth". `tree` on a missing `/tmp` path printed `[error opening dir]`, then `0 directories, 0 files`, exit 2.

**Not checked.** I did not run `sudo`, `apt`, `apt-get`, `brew`, `dnf`, `pacman`, or `choco`, and I did not run the page's install, update, or remove commands. The lab is judged as design. `brew` is not installed here. `docs.brew.sh`, `brew.sh`, and GitHub raw returned HTTP 403; WebFetch was rejected. These stay **UNKNOWN**: the formula/cask/Cellar/bottle/tap sentences (lines 114–116), the "no sudo" Homebrew claim (line 156), whether `brew install` upgrades an outdated formula (line 549), `brew update` / `brew upgrade` / `brew search` / `brew info` / `brew uninstall`, the `dnf`/`yum`, `pacman -S`, and `choco install` table cells (lines 128–131), the sudo.ws manual's account of password echo (local `man sudo` is sudo-rs and does not mention echo), the bookworm and noble apt URLs, FHS, Debian Policy, OWASP, and kubernetes.io/docs/tasks/tools. I did not open the Killercoda scenario. The page uses it as an additional option (line 492), not as a source of facts or a required step. I did not render the page, so `<details>` disclosure is judged from source: no `open` attribute.

## 2. Outcome map

Outcomes are the four bullets at lines 26–29. The lead sentence at line 24 matches them.

| Outcome | Teaching | Practice | Assessment | Gap |
|---|---|---|---|---|
| **Execute** installs (26) | Commands and privilege model, lines 119–123, 147–160, 243–268 | Lab Tasks 2–3, lines 514–570; success criterion line 695 | Quiz 1 (452–455) tests the choice of source, not the act of installing. The lab is the performance check. | The worked `tree` result points at the wrong directory (finding E09-M1). |
| **Compare** apt, brew, and dnf (27) | apt vs brew throughout; comparison table lines 125–131; privilege contrast lines 123 and 156–160 | Dual-path lab, lines 494–632; success criterion line 696 | Quiz 2 (458–461) asks what stays the same across apt, brew, and dnf | `dnf` is one table cell. Its command was not verified this turn. apt vs brew is taught. |
| **Evaluate** update and removal (28) | Update vs upgrade, lines 222–226 and 289–322; remove/purge/autoremove, line 331; server caution, lines 315 and 446 | Cleanup, lines 572–574, asks for an explanation before purge or autoremove. Upgrade is described, and the page tells the learner to run it only in a disposable lab. | Quiz 3 (463–466) and Quiz 4 (470–473); success criterion line 697 | Cleanup verification names no command (nit E09-N2). |
| **Diagnose** dependencies (29) | Dependency plan, lines 174–218; metadata commands, lines 363–405 | Task 5 (614–637) and Task 6 (640–690) | Quiz 5 (476–478) and Quiz 6 (481–484); success criteria lines 698 and 701 | Task 5 prints the commands. Task 6 is where the learner has to judge evidence. |

Module 0.4's exercise is `cd ~` then `mkdir kubedojo-recipes` (lines 350–352 of that file), with `recipes/appetizers/bruschetta.txt` and the matching main and dessert files. Module 0.7 creates `~/kubedojo-practice`, stores a downloaded page there, and says the learner may remove it with `rm -r ~/kubedojo-practice`. Module 0.10 lists 0.9 as a prerequisite; its own outcomes are conceptual. Module 0.5 already teaches `PATH`, so line 100 is a reuse, not a first definition.

## 3. Scores

Complexity marker on line 14 is `[MEDIUM]`. Pass needs every D ≥ 4 and a sum ≥ 33/40, and every L ≥ 4 and a sum ≥ 21/25.

| Dimension | Score | Evidence |
|---|---|---|
| D1 Learning Outcomes | 4 | Lines 26–29 use Execute, Compare, Evaluate, and Diagnose. The map above reaches each one. A 5 would need the `tree` result and the `dnf` example to carry the same weight as apt and brew. |
| D2 Scaffolding | 4 | Order is source, packages, privilege, dependencies, operations, metadata, then patterns, quiz, and lab. Bridges at lines 37, 91, 135, and 172. The bridge to Module 0.4 names the wrong directory. |
| D3 Active Learning | 4 | Prediction prompts at lines 93, 164, 208, and 351, each with a closed reveal. Quiz scenarios at 448–486. Task 6 at 640. |
| D4 Real-World Connection | 4 | Labeled hypotheticals at lines 33 and 137. Shared-server and version-skew cases in the quiz and Task 6. Common mistakes at 436–446 tie errors to decisions. |
| D5 Assessment Alignment | 4 | Quizzes ask for a decision and explain why. Task 6 and the success criteria at 693–701 ask the learner to separate observation from hypothesis. Tasks 1–5 are still command execution; that cost is scored on the lab. |
| D6 Cognitive Load | 4 | One idea per section, two labeled diagrams (lines 70–77 and 178–186), worked commands before the lab. apt and brew are repeated as pairs because comparison is an outcome. Verifier length flag is null at 1094 words per outcome. |
| D7 Engagement | 4 | Direct teaching voice, concrete commands, restrained asides. |
| D8 Practitioner Depth | 4 | `[MEDIUM]` band: why before how, patterns and anti-patterns at 413–425, situation table at 427–434, mistakes table at 436–446. Hold-backs, purge, and autoremove are decision points. |
| **Sum** | **32/40** | 4+4+4+4+4+4+4+4 = 32. Every dimension is ≥ 4. The sum floor is 33, so the module floor fails. |

| Dimension | Score | Evidence |
|---|---|---|
| L1 Scenario-Based Design | 3 | Lines 488–491 assign a task list. Tasks 1–5 give the exact command for each OS. The study-group scenario at line 137 is not the lab frame. |
| L2 Progressive Difficulty | 3 | Tasks 1–5 are the same kind of step. Task 6 (640) is a different kind of task, a diagnosis of three transcripts, so the curve jumps. |
| L3 Understanding Over Memorization | 4 | Success criteria 696–701 and Task 6 ask for an explanation. Task 3's note (566–568) separates a missing directory from a bad install. |
| L4 Hint & Feedback Quality | 3 | Each task has one solution note (508, 533, 566, 608, 634, 683). The notes explain the success sign. They are not a concept hint, then an approach hint, then a command hint. |
| L5 Transfer Potential | 4 | Task 6 moves the same habits to a missing `nginx`, a surprising dependency plan, and two `htop` versions. Criterion 696 asks the learner to compare OS command shapes. |
| **Sum** | **17/25** | 3+3+4+3+4 = 17. L1, L2, and L4 are under 4, and the sum is under 21. |

## 4. Prediction-and-transfer checklist

Card count is zero. In-body prompts are at lines 93–105, 164–170, 208–216, and 351–358. Disclosure was checked in source, not in a browser.

| Clause | Result | Evidence |
|---|---|---|
| 1. Heading and outcome or task | PASS | Cards are optional. The page uses none, so the dedicated-heading rule is idle. |
| 2. Distinct reasoning | PASS | The four prompts ask different questions: command lookup, a no-sudo failure, a shared-library conflict, and search-before-install. Quiz 1 (452) is the nearest relative of the fourth prompt; its case is random binaries for `htop`, `tree`, and a Kubernetes client, which is a different decision than a blog-post package name. |
| 3. Prompt before reveal | PASS | Each prompt ends before its `<details>`. Summaries say "Check your prediction" and do not contain the answer. Source has no `open` attribute. |
| 4. Count and placement | PASS | Zero cards is inside the allowed zero-to-four range. The placement rule applies when cards exist. |
| 5. Transition copy | PASS | Line 37 states the learning goal. Line 133 tells the learner which package managers this curriculum uses. Both are scope the learner needs. |

## 5. Material findings

**E09-M1.** Lines 270–286 and 554–557.

> If you completed the earlier file-system exercise, the path below should produce a small recipe-style structure.

The command is `tree ~/kubedojo-practice`. The diagram root is `/home/yourname/kubedojo-practice`, with `recipes/appetizers/bruschetta.txt`. Module 0.4 builds that recipe tree under `~/kubedojo-recipes`. Module 0.7 uses `~/kubedojo-practice` for a downloaded HTML file and tells the learner they may delete it. A learner who still has the 0.7 directory will see that workspace, not the recipe tree. This fails D1 and D2: the worked result for "run `tree`" is the wrong path. Smallest repair: point the command and the diagram at `~/kubedojo-recipes`, or at the workspace name the learner chose in Module 0.4, and say that `~/kubedojo-practice` is the networking workspace. Keep the missing-directory fallback.

**E09-M2.** Lines 33 and 454.

> onboarding to a Kubernetes 1.35+ learning environment
>
> later Kubernetes 1.35+ exercises

`docs/pins/kubernetes.yaml` has `exam_pin.kubernetes_minor: "1.37"` and `verified_date: "2026-11-28"`. "1.35+" is a lower bound that includes 1.37. It is an undated version floor in the prose. The durable-content rule puts that floor in a dated snapshot or cuts it. Smallest repair: delete "1.35+" in both sentences.

**E09-M3.** Lines 228–231.

> the official installer command is published by the Homebrew project.
>
> `/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"`

That string is a volatile remote-execution command woven into the prose, with no date. I could not open Homebrew's docs this turn (HTTP 403; WebFetch rejected), so the claim that this exact command is the current official installer is **UNKNOWN**. Task 1 (lines 502–503) already sends the learner to the official installation documentation. Smallest repair: delete the fenced command and keep that pointer.

**E09-M4.** Lines 488–637.

Tasks 1–5 prescribe the command. Each solution note is a single paragraph. Difficulty stays flat until Task 6. That is why L1, L2, and L4 are 3 and the lab sum is 17/25. Smallest repair that can move those scores: leave Tasks 1–3 as the one worked install; in Tasks 4 and 5, ask the learner to choose the search and inspect commands before showing them, and put a command that works in the note; split each note into what the result means, then a command that produces it.

## 6. Nits

**E09-N1.** Lines 572–574. The cleanup says "After completing the tasks" and sits between Task 3 and Task 4. Tasks 4–6 do not use `tree`, so removing it there does not break them. Move the cleanup to after Task 6, or say "after Task 3".

**E09-N2.** Line 574 says "check the package list to verify the result" and names no command. The Ubuntu list the page teaches is `apt list --installed | head -20` (lines 386 and 580), which shows twenty lines and cannot show that `tree` is gone. Name `apt list --installed tree` or `command -v tree`, and `brew info tree` on macOS.

**E09-N3.** Lines 386 and 580 pipe `apt list` to `head`. `man apt` on this host (apt 3.2.1) says the apt command line is an end-user interface that may change, and that scripts should prefer `apt-get` and `apt-cache`. I did not run the pipe, so any notice text is **UNKNOWN**. One sentence in the Task 4 note can tell the learner to read the package list on standard output if apt also prints a notice.

## 7. Verdict

**NEEDS_CHANGES.**

Module floor: 32/40, every D ≥ 4, sum below 33. Lab floor: 17/25, with L1, L2, and L4 at 3. Material findings: E09-M1, E09-M2, E09-M3, E09-M4. Residual owner: the authoring lane for kube-dojo/kube-dojo.github.io#2278. The hosted lab job has not run; macOS Homebrew behavior and the unopened vendor pages above remain unknown.
