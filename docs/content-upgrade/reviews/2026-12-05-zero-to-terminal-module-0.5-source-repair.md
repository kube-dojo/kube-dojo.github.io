# Source repair for Zero to Terminal 0.5

Editing Files prepares terminal beginners to create and verify a text file, write a Bash script, diagnose an execute-permission failure and choose a viewer or editor. This repair prepares the page for its first full source round under #2278.

- Baseline blob `332bab4baba8dd1f046508ed933f7a0a93a509b0`, SHA-256 `eb3eb519e647f72af8d7ce04836596d1ab39fe19ef606be8a7c6bac7e489bea4`.
- Repaired blob `876d8af16f610d0eb372aa506f295b339d7cbfb4`, SHA-256 `9eff105a7db5748478e83c9a161170a43c1dc8e7eb2cbf4bc33da42d248404d7`.
- Author GPT-6.2 Sol (OpenAI, Codex). Baseline verdict Gemini 4 Neon High (Google, AGY), `NEEDS_CHANGES`, 26/40 for the module and 15/25 for the lab. [Baseline review and provenance](2026-12-05-zero-to-terminal-module-0.5-editorial-baseline.md)
- The final editorial call scored these page bytes 33/40 and 21/25, with zero material findings. [Final review and carried nits](2026-12-05-zero-to-terminal-module-0.5-editorial-final.md)

## Findings and effect of the repair

| Baseline finding | Disposition and effect on learner outcomes |
| --- | --- |
| 1. Viewer selection was incomplete and pointed to a later pager lesson. | The verification section reuses 0.4's `head` and `tail` and introduces `less`. A single table compares viewers and editors. The quiz and memo exercise require a choice based on the part of the file the learner needs. |
| 2. Buffer, repeatability, remote checks and tool choice were repeated. | Cut repeated buffer prose and script rationale. Combine the two tool-choice sections and keep separate checks for saved content and working behavior. Keep the wrong-directory example and the remote-host quiz. All four outcomes retain teaching and practice or assessment. |
| 3. Three prediction prompts had duplicate, ambiguous or prematurely revealed answers. | Remove the duplicate remote prompt and put its unfamiliar-hostname condition into the quiz. Give the search prompt one large-file scenario. Ask for the execute-permission prediction before the command. |
| 4. The owner-only permission fix used `chmod +x` without showing the mode change. | Use `chmod u+x` throughout the relevant examples. Read the mode before and after the change and show the owner triplet gaining its execute bit. |
| 5. The `file` command was introduced without explaining its result. | Use the command's manual and show the difference between an ASCII text note and an ELF executable. The page keeps the plain-text editing scope. |
| 6. The third quiz answer gave misleading syntax-error feedback. | Explain that Bash may report the end of the file and that the learner should work back to the opening quote. |
| 7. Cleanup assumed the walkthrough files existed and came before the checklist. | Create an independent practice directory, check the three files made during the exercise, then offer optional cleanup. Walkthrough files are outside this cleanup. |
| 8. Lab steps were prescriptive, and the diagnostic lacked a parsing hint and transfer. | Learners choose a viewer, move a note with search, cut and paste, and draft a dynamic report line. A planted script produces separate access and syntax errors, with a hint for each. The final choice transfers tool selection and verification to a service incident. |

The November 2 review's old syntax and `file` nits are resolved in findings 5 and 6. The earlier modified-buffer correction remains reflected in the illustrative screen. The text now describes the indicator without requiring a particular glyph or browser shortcut. The long-file goal remains in scope. The retained walkthrough and quiz still teach the buffer boundary, the edit and verification loop, interpreter selection and the difference between source text and permission to execute it.

## Lab diagnosis and proof

| Baseline block | Decision for the repaired exercise |
| --- | --- |
| 1 | Run workspace checks separately. The nano session requires a terminal and is skipped. |
| 2 | Memo text for the editor. The shell replay writes the same five lines. |
| 3 | Run the memo read and verify all five lines in order. |
| 4 | Skip illustrative output. The preceding read checks it. |
| 5 | The reopen step is interactive. The shell replay checks the last two lines and writes the edited memo. |
| 6 | Skip the note as a command. The replay verifies its placement under the title. |
| 7 | Run the memo read and verify the edited text. |
| 8 | The report editor requires a terminal. The shell replay writes the same example script. |
| 9 | Preserve the script as editor input. The shell replay writes it to a file before execution. |
| 10 | Run the saved-file read, mode check, permission change and report. Check the report text and file listing. |
| 11 | Skip illustrative output. The report invocation checks stable text while its date and user vary. |
| 12 | Write the broken script as a fixture. Require the initial access error, the syntax error after granting permission, and successful output after repair. |
| 13 | Replace the stdin diagnostic illustration with guidance for the directly executed script. The proof checks the observed error text. |
| 14 | Run location and file-list checks before cleanup. |
| 15 | Remove only the three exercise files. Verify the practice directory is empty. |

The repaired proof has 23 blocks, with 16 required and seven skipped. The shared harness passed 25 of 25 required statements locally. The proof SHA-256 is `61560b8566c35922ec2d21e72963c7193f212a38d93a8b0169f80cd60cd3d378`. A separate local GNU nano 8.7.1 terminal check observed save and discard, and verified that search, cut and paste moved the kitchen note below the title. The PR's Lab proofs on kind run supplies the hosted shell evidence. Its run ID and matching page and proof digests will be recorded on the PR.

The legacy module verifier reports a missing “Did You Know?” section on the baseline. The editorial reviewer attributed this to the #3744 migration and found the existing sections in order. The local verifier's optional `requests` dependency is absent, so source reachability is checked through the capture tool.

## Candidate-source literal check

The four misses in the first draft were `ls -a`, two occurrences of `ls -l` and the example operand in `file filename`. The GNU Coreutils FAQ supplies the two listing forms. The file-type explanation now names `file` without relying on an example operand. Source links for the old nano materials were replaced with the captured Debian 7.2 manual pages after the prior URLs timed out.

The [canonical seed](../../citation-seeds/prerequisites-zero-to-terminal-module-0.5-editing-files.json) has SHA-256 `fde77967b3c16cb886a4e711e5a9af4a449dbb7965957df413430b624f83f48a`. It binds 83 claims and 37 sources, including 30 raw external captures. The planned round is seven batches at up to 12 claims per batch. The table records 73 matching claim–literal pairs, five site metadata or link waivers, and zero unexplained misses.

| Claim | Literal | Candidate containing it or waiver |
| --- | --- | --- |
| E05-001 | Page metadata | Waiver. The sidebar order is repository frontmatter. |
| E05-002 | Page metadata | Waiver. The time is an estimate on this site. |
| E05-003 | Page metadata | Waiver. The prerequisite link resolves through this site's routing. |
| E05-004 | Page metadata | Waiver. The prerequisite link resolves through this site's routing. |
| E05-005 | `ls` | `src/content/docs/prerequisites/zero-to-terminal/module-0.3-first-commands.md` |
| E05-005 | `pwd` | `src/content/docs/prerequisites/zero-to-terminal/module-0.3-first-commands.md` |
| E05-005 | `touch` | `src/content/docs/prerequisites/zero-to-terminal/module-0.3-first-commands.md` |
| E05-006 | `nano` | [manpages.debian.org / nano](https://manpages.debian.org/bookworm/nano/nano.1.en.html) |
| E05-009 | `cat` | [www.gnu.org / cat](https://www.gnu.org/software/coreutils/manual/html_node/cat-invocation.html) |
| E05-010 | `nano` | [manpages.debian.org / nano](https://manpages.debian.org/bookworm/nano/nano.1.en.html) |
| E05-010 | `vim` | [manpages.debian.org / nano](https://manpages.debian.org/bookworm/nano/nano.1.en.html) |
| E05-013 | `cat` | [manpages.debian.org / nano](https://manpages.debian.org/bookworm/nano/nano.1.en.html) |
| E05-013 | `nano` | [manpages.debian.org / nano](https://manpages.debian.org/bookworm/nano/nano.1.en.html) |
| E05-014 | `cat` | [www.gnu.org / cat](https://www.gnu.org/software/coreutils/manual/html_node/cat-invocation.html) |
| E05-015 | `-p` | [pubs.opengroup.org / mkdir](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/mkdir.html) |
| E05-015 | `mkdir` | [pubs.opengroup.org / mkdir](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/mkdir.html) |
| E05-016 | `-a` | [www.gnu.org / ls-faq](https://www.gnu.org/software/coreutils/faq/coreutils-faq.html) |
| E05-016 | `.` | [www.gnu.org / pwd](https://www.gnu.org/software/coreutils/manual/html_node/pwd-invocation.html) |
| E05-016 | `..` | [www.gnu.org / pwd](https://www.gnu.org/software/coreutils/manual/html_node/pwd-invocation.html) |
| E05-016 | `ls` | [www.gnu.org / pwd](https://www.gnu.org/software/coreutils/manual/html_node/pwd-invocation.html) |
| E05-016 | `ls -a` | [www.gnu.org / ls-faq](https://www.gnu.org/software/coreutils/faq/coreutils-faq.html) |
| E05-016 | `pwd` | [www.gnu.org / pwd](https://www.gnu.org/software/coreutils/manual/html_node/pwd-invocation.html) |
| E05-017 | `nano` | [manpages.debian.org / nano](https://manpages.debian.org/bookworm/nano/nano.1.en.html) |
| E05-019 | `^` | [manpages.debian.org / nano](https://manpages.debian.org/bookworm/nano/nano.1.en.html) |
| E05-019 | `^O` | [manpages.debian.org / nano](https://manpages.debian.org/bookworm/nano/nano.1.en.html) |
| E05-019 | `^X` | [manpages.debian.org / nano](https://manpages.debian.org/bookworm/nano/nano.1.en.html) |
| E05-019 | `nano` | [manpages.debian.org / nano](https://manpages.debian.org/bookworm/nano/nano.1.en.html) |
| E05-020 | `^O` | [manpages.debian.org / nano](https://manpages.debian.org/bookworm/nano/nano.1.en.html) |
| E05-021 | `^X` | [manpages.debian.org / nano](https://manpages.debian.org/bookworm/nano/nano.1.en.html) |
| E05-022 | `^K` | [manpages.debian.org / nano](https://manpages.debian.org/bookworm/nano/nano.1.en.html) |
| E05-023 | `^U` | [manpages.debian.org / nano](https://manpages.debian.org/bookworm/nano/nano.1.en.html) |
| E05-024 | `^G` | [manpages.debian.org / nano](https://manpages.debian.org/bookworm/nano/nano.1.en.html) |
| E05-026 | `nano` | [manpages.debian.org / nano](https://manpages.debian.org/bookworm/nano/nano.1.en.html) |
| E05-027 | `nano` | [manpages.debian.org / nano](https://manpages.debian.org/bookworm/nano/nano.1.en.html) |
| E05-028 | `nano` | [manpages.debian.org / nano](https://manpages.debian.org/bookworm/nano/nano.1.en.html) |
| E05-029 | `cat` | [www.gnu.org / cat](https://www.gnu.org/software/coreutils/manual/html_node/cat-invocation.html) |
| E05-030 | `less` | [manpages.debian.org / less](https://manpages.debian.org/bookworm/less/less.1.en.html) |
| E05-031 | `nano` | [manpages.debian.org / nano](https://manpages.debian.org/bookworm/nano/nano.1.en.html) |
| E05-032 | `cat` | [www.gnu.org / pwd](https://www.gnu.org/software/coreutils/manual/html_node/pwd-invocation.html) |
| E05-032 | `hostname` | [www.gnu.org / hostname](https://www.gnu.org/software/inetutils/manual/html_node/hostname-invocation.html) |
| E05-032 | `pwd` | [www.gnu.org / pwd](https://www.gnu.org/software/coreutils/manual/html_node/pwd-invocation.html) |
| E05-033 | `nano` | [manpages.debian.org / nano](https://manpages.debian.org/bookworm/nano/nano.1.en.html) |
| E05-034 | `nano` | [manpages.debian.org / nano](https://manpages.debian.org/bookworm/nano/nano.1.en.html) |
| E05-038 | `#!/bin/bash` | [manpages.ubuntu.com / bash-example](https://manpages.ubuntu.com/manpages/stonking/man1/fish-doc.1.html) |
| E05-039 | `$(command)` | [www.gnu.org / bash](https://www.gnu.org/software/bash/manual/bash.html) |
| E05-039 | `echo` | [www.gnu.org / bash](https://www.gnu.org/software/bash/manual/bash.html) |
| E05-041 | `-l` | [man7.org / open](https://man7.org/linux/man-pages/man2/open.2.html) |
| E05-041 | `ls` | [man7.org / open](https://man7.org/linux/man-pages/man2/open.2.html) |
| E05-041 | `ls -l` | [www.gnu.org / ls-faq](https://www.gnu.org/software/coreutils/faq/coreutils-faq.html) |
| E05-042 | `chmod` | [manpages.ubuntu.com / chmod-owner](https://manpages.ubuntu.com/manpages/tenacious/man1/chmod.1.html) |
| E05-042 | `chmod u+x` | [manpages.ubuntu.com / chmod-owner](https://manpages.ubuntu.com/manpages/tenacious/man1/chmod.1.html) |
| E05-042 | `u` | [www.gnu.org / ls](https://www.gnu.org/software/coreutils/manual/html_node/ls-invocation.html) |
| E05-043 | `./` | [www.gnu.org / bash](https://www.gnu.org/software/bash/manual/bash.html) |
| E05-043 | `PATH` | [www.gnu.org / bash](https://www.gnu.org/software/bash/manual/bash.html) |
| E05-044 | `chmod` | [man7.org / execve](https://man7.org/linux/man-pages/man2/execve.2.html) |
| E05-044 | `noexec` | [man7.org / execve](https://man7.org/linux/man-pages/man2/execve.2.html) |
| E05-048 | `hostname` | [www.gnu.org / hostname](https://www.gnu.org/software/inetutils/manual/html_node/hostname-invocation.html) |
| E05-048 | `pwd` | [www.gnu.org / pwd](https://www.gnu.org/software/coreutils/manual/html_node/pwd-invocation.html) |
| E05-050 | `file` | [manpages.debian.org / file](https://manpages.debian.org/bookworm/file/file.1.en.html) |
| E05-052 | `-l` | [www.gnu.org / ls](https://www.gnu.org/software/coreutils/manual/html_node/ls-invocation.html) |
| E05-052 | `chmod` | [www.gnu.org / ls-faq](https://www.gnu.org/software/coreutils/faq/coreutils-faq.html) |
| E05-052 | `chmod u+x` | [manpages.ubuntu.com / chmod-owner](https://manpages.ubuntu.com/manpages/tenacious/man1/chmod.1.html) |
| E05-052 | `ls` | [www.gnu.org / ls](https://www.gnu.org/software/coreutils/manual/html_node/ls-invocation.html) |
| E05-052 | `ls -l` | [www.gnu.org / ls-faq](https://www.gnu.org/software/coreutils/faq/coreutils-faq.html) |
| E05-052 | `u` | [www.gnu.org / ls](https://www.gnu.org/software/coreutils/manual/html_node/ls-invocation.html) |
| E05-070 | Page metadata | Waiver. This is a link to another lesson and a description of its scope. |
| E05-071 | `head` | [manpages.debian.org / head](https://manpages.debian.org/bookworm/coreutils/head.1.en.html) |
| E05-071 | `tail` | [manpages.debian.org / head](https://manpages.debian.org/bookworm/coreutils/head.1.en.html) |
| E05-072 | `su -` | [man7.org / su](https://man7.org/linux/man-pages/man1/su.1.html) |
| E05-074 | `cat` | [www.gnu.org / cat](https://www.gnu.org/software/coreutils/manual/html_node/cat-invocation.html) |
| E05-074 | `less` | [manpages.debian.org / less](https://manpages.debian.org/bookworm/less/less.1.en.html) |
| E05-074 | `tail` | [manpages.debian.org / tail](https://manpages.debian.org/bookworm/coreutils/tail.1.en.html) |
| E05-075 | `head` | [manpages.debian.org / head](https://manpages.debian.org/bookworm/coreutils/head.1.en.html) |
| E05-075 | `tail` | [manpages.debian.org / head](https://manpages.debian.org/bookworm/coreutils/head.1.en.html) |
| E05-076 | `less` | [manpages.debian.org / less](https://manpages.debian.org/bookworm/less/less.1.en.html) |
| E05-077 | `cat` | [www.gnu.org / cat](https://www.gnu.org/software/coreutils/manual/html_node/cat-invocation.html) |
| E05-078 | `nano` | [manpages.debian.org / nano](https://manpages.debian.org/bookworm/nano/nano.1.en.html) |
| E05-079 | `vim` | [raw.githubusercontent.com / vim](https://raw.githubusercontent.com/vim/vim/master/runtime/doc/intro.txt) |
