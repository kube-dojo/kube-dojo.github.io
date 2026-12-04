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

- Page blob `6a151ccd0f1296487510453d1fd800b3642eb3e5` and SHA-256 `042903831c3db79ce41af1ba86eca3397227116c26f8ce66aabb8b6cf801215b`.
- At 22:50 UTC on 2026-12-04, the integrated run passed all 23 Bash blocks and the direct run passed all 11 exercise blocks. Each run started with a fresh disposable home, Bash 5.3.9 without startup files, the C locale and uutils `ls` 0.10.0. Transcripts have SHA-256 `acf749f77a6c566d8dc48c1940e9a263c9f2257e8811d11b1beea42bbe089cf7` and `9390d2f241ff018e9852fdf60896504d208fa28ddb3a205b48f7aa21ed89094c`, respectively.
- Before replaying the repair, two synthetic one-block pages made the runner exit 1. One began with `false && printf …`, and one put `false` on its own line. Both had a successful `printf` on the next line. Both recorded only the failed line and empty output. A separate setup probe pre-created a symbolic link under the exercise workspace name. Setup returned 1 at `mkdir`, never reached `cd`, and left the link and its target file intact.
- The Bash runner checked every command line's status and carried the current and previous working directories between blocks. Separate output assertions checked the same expected lesson results in the two runs.

| Repaired exercise lines | Direct status | Integrated status | Observed result |
| --- | ---: | ---: | --- |
| 447–451 | 0 | 0 | `pwd` showed the newly created recipe workspace. `ls -a` showed `.` and `..`. |
| 464–467 | 0 | 0 | `ls recipes` showed appetizers, desserts and main courses. |
| 480–483 | 0 | 0 | The dotfile appeared in the `-a` listing. Plain `ls` showed only `recipes`. |
| 496–498 | 0 | 0 | Created the three recipe files at the named paths. |
| 511–513 | 0 | 0 | Wrote an ingredient line to each recipe. |
| 526–530 | 0 | 0 | The summary name was absent before writing. `cat` displayed all three ingredient lines. `head` selected bread and `tail` selected coffee. |
| 543–545 | 0 | 0 | The file's listing began with `-` and the directory's with `d`. Both showed the account reported by `id` as owner. |
| 558–563 | 0 | 0 | Visited `desserts`, `recipes`, then `desserts` again. Both `cd -` and the final `pwd` printed the desserts path. |
| 587–588 | 0 | 0 | `pwd` and `ls` confirmed the diagnostic starting point and its `tiramisu.txt` entry. |
| 601 | 0 | 0 | The `tiramisu.txt` entry began with `-`. |
| 630–632 | 0 | 0 | The relative `tail` command printed the coffee line. `pwd` then printed the disposable home. |

The integrated walkthrough also returned home before the relative-path comparison and read the dessert file it created. Direct exercise entry needed no walkthrough artifacts. The shared-account permission case is hypothetical. Hosted playground execution and deployed rendering remain unverified in this record.
