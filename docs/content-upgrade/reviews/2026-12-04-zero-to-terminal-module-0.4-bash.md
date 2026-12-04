# Bash diagnosis and repair for Zero to Terminal 0.4

## Original page

- Commit `fa3bf04d7a5bf66fd33061781a4664959fb91881`, page blob `f2583a394c8ea8055129a28ee0c873c4335aadcc` and SHA-256 `37db6e4c696f5697d04b46f98bb9e6eebcd6bad3cf8faf57011a0547b20c1bfc`.
- Ubuntu 26.04.1 LTS, x86-64, Bash 5.3.9, C locale, and a fresh disposable home with a `Documents` directory. Run recorded at 22:20 UTC on 2026-12-04.
- Each fenced block ran in a separate Bash process with the current and previous working directories carried forward. The runner checked the status of each complete command line before evaluating the next one. Its two probes returned 1 for `false && printf …` and for `false` before a successful `printf`. Both probes stopped before the later line and produced empty output.
- The integrated run passed the exit-status check for 26 of 26 Bash blocks, including every one of the nine exercise blocks. At line 182 the output was `/`, while the page showed a home directory at line 186. The integrated transcript SHA-256 is `860a5e95ecfcbae464c24b4c730723bf9881f9432f565698f82b4355f4eb3406`.
- Direct exercise entry failed the setup's prose check because the listing at lines 656–657 contained only `Documents` besides `.` and `..`. A separate replay of the literal fences beyond that check in the disposable home reached `tail` at line 731. It returned 1 because the exercise never created the desserts file. The direct transcript SHA-256 is `745e975968752474b6afc9a71d8a43d59c4d7eeea0b7aa963ebf51bec308e57f`.

| Original exercise lines | Integrated status | Observed result |
| --- | ---: | --- |
| 656–657 | 0 | Listed the owned workspace, the practice dotfile, `recipes`, and `shopping-list.txt`. |
| 667–668 | 0 | Created the appetizer and main-course directories. |
| 681–682 | 0 | Printed the workspace and listed `recipes` and `shopping-list.txt`. |
| 701–702 | 0 | Created the two recipe files. |
| 715–716 | 0 | Wrote an ingredient line to each file. |
| 729–731 | 0 | Printed the three ingredient lines separately. The direct replay returned 1 on the dessert read. |
| 737–740 | 0 | Built a three-line summary. `cat` printed all three lines, `head` printed bread, and `tail` printed coffee. |
| 753–754 | 0 | The file's listing began with `-` and the directory's with `d`. |
| 767–774 | 0 | Visited desserts, its parent, desserts again, and the disposable home. |

## Repaired page

- Page blob `a58f98cce381c07840b306d2185bb388ad4b82ad` and SHA-256 `b035396d43efb1cf1e1f4b74d603ad7b663c497a86703b58e97cc9cd12a6f8bb`.
- At 23:36 UTC on 2026-12-04, the integrated run passed all 23 Bash blocks and the direct run passed all 11 exercise blocks. Each run started with a fresh disposable home, Bash 5.3.9 without startup files, the C locale and uutils `ls` 0.10.0. Transcripts have SHA-256 `b20cd618fc8aa7cbd12b018ebd799473a8780fb81bc17593d2dbf0c22768e680` and `29e5f1d7f937a5301c080bc26c8e5a8a7d6ce81321338412f095040c46d5160d`, respectively.
- Before replaying the repair, two synthetic one-block pages made the runner exit 1. One began with `false && printf …`, and one put `false` on its own line. Both had a successful `printf` on the next line. Both recorded only the failed line and empty output. A separate setup probe pre-created a symbolic link under the exercise workspace name. Setup returned 1 at `mkdir`, never reached `cd`, and left the link and its target file intact.
- The Bash runner checked every command line's status and carried the current and previous working directories between blocks. Separate output assertions checked the same expected lesson results in the two runs.

| Repaired exercise lines | Direct status | Integrated status | Observed result |
| --- | ---: | ---: | --- |
| 451–455 | 0 | 0 | `pwd` showed the newly created recipe workspace. `ls -a` showed `.` and `..`. |
| 468–471 | 0 | 0 | `ls recipes` showed appetizers, desserts and main courses. |
| 484–487 | 0 | 0 | The dotfile appeared in the `-a` listing. Plain `ls` showed only `recipes`. |
| 500–502 | 0 | 0 | Created the three recipe files at the named paths. |
| 515–517 | 0 | 0 | Wrote an ingredient line to each recipe. |
| 530–534 | 0 | 0 | The summary name was absent before writing. `cat` displayed all three ingredient lines. `head` selected bread and `tail` selected coffee. |
| 547–549 | 0 | 0 | The file's listing began with `-` and the directory's with `d`. Both showed the account reported by `id` as owner. |
| 562–567 | 0 | 0 | Visited `desserts`, `recipes`, then `desserts` again. Both `cd -` and the final `pwd` printed the desserts path. |
| 591–592 | 0 | 0 | `pwd` and `ls` confirmed the diagnostic starting point and its `tiramisu.txt` entry. |
| 605 | 0 | 0 | The `tiramisu.txt` entry began with `-`. |
| 634–636 | 0 | 0 | The relative `tail` command printed the coffee line. `pwd` then printed the disposable home. |

The integrated walkthrough also returned home before the relative-path comparison and read the dessert file it created. Direct exercise entry needed no walkthrough artifacts. The shared-account permission case is hypothetical. Hosted playground execution and deployed rendering remain unverified in this record.

## Shared harness replay on the host

The shared `scripts/labs/lab_proof.py` runner from `f362ff0dde8dc9f15404b62b38f6a3aa546e5568` returned 1 for both repository controls, including the failed AND list followed by a successful command on the same line. On the repaired page it passed 39 of 39 statements across all 11 exercise blocks in a fresh disposable home. The local proof SHA-256 is `0b992fd351aa08b0e24eab4896020e2dd9894c05b1d71d8bc5199359d37468f8` and the summary SHA-256 is `a290fd2c41db2da8319339fb4fc851d373aba2bf99415f0622dc67c4987be6e7`. The proof and summary are retained with the task evidence. The hosted lab proof workflow has no committed proof file for this page.
