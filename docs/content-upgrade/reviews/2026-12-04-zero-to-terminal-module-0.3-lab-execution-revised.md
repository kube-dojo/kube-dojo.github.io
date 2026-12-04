# Bash execution for Zero to Terminal 0.3

- Page blob `8356f9d7aec27058f9ecd6a342a939ad0edcb2e9` and SHA-256 `35a8206466e0bc938f3b9b4298720b45df3d69d84d1d5b3006b4d73413f49648`.
- Both runs started and finished at 20:43:39 UTC on 2026-12-04. The environment was Ubuntu 26.04 on x86-64, Bash 5.3.9, GNU coreutils 9.7 and GNU grep 3.12, with a fresh temporary home for each run, no shell startup files, the C locale and `TERM=xterm`.
- The integrated run passed 40 of 40 Bash blocks from workspace creation through cleanup. Its transcript SHA-256 is `fb3f5e9cd7b12d4eb18d41bb624d01c940e3466a8f63ed5019c08b9fad01b168`. The exercise-only run passed 21 of 21 blocks, including the two workspace setup blocks. Its transcript SHA-256 is `b9adaddd5ac3934c942f5119fbeda9ff927d164de4799cf85ba6b43ac0bb8634`.

The runner extracted the fences from the page and evaluated one complete shell line at a time in Bash, keeping directory state between blocks. It captured each line's status and pipeline statuses before running the next line. A block passed only after every line returned its expected status and the applicable output or file checks passed. Before either run, a block containing `false && printf ...` followed by a successful command returned 1. Neither the chain tail nor the next line ran.

The same workspace check caught a collision on the original page. After the walkthrough, the exercise's first `mkdir -p` would have reused its existing `restaurant` tree. On the repaired page the walkthrough used `sample-cafe`, which survived the exercise cleanup.

## Exercise blocks

The block result was 0 in both runs for every row. The table calls out the two expected command statuses of 1.

| Page lines | Observed result |
| --- | --- |
| 216, 220 | Returned home, then plain `mkdir` created the unused workspace. |
| 502–504 | `ls -ld` showed a directory and `pwd` showed the new workspace. |
| 521–525 | All five directory creation commands succeeded. |
| 534–541 | The runner counted eight regular, empty exercise files. |
| 555–557 | The three listings showed the nested directories. The last listed `grill.txt` and `oven.txt`. |
| 578 | `ice-cream.txt` moved to `prep-area` and disappeared from the freezer. |
| 585 | `prep-area` listed `chopping-board.txt` and `ice-cream.txt`. |
| 608–610 | The original and backup appeared in the listing and `cmp` found equal bytes. |
| 621–622 | `cd` succeeded. The intended wrong-path `touch` returned 1 and reported `No such file or directory`. |
| 628 | `touch olive-oil.txt` succeeded in the kitchen. |
| 657–658 | `pwd` showed the kitchen and `ls` showed the new file and the two subdirectories. |
| 668–670 | `cd ..` reached the restaurant directory. The pantry listed `flour.txt` and `sugar.txt`. |
| 676 | The move put `olive-oil.txt` in the pantry and removed the kitchen entry. |
| 684–685 | The pantry listed all three files. The kitchen listed only its two subdirectories. |
| 697–698 | The transfer command from the dining room printed `../storage/pantry/sugar.txt`. |
| 711–715 | Both directory checks and the recursive listing succeeded. The tree contained 11 regular files and zero symbolic links. |
| 719 | Recursive removal succeeded. A separate path check confirmed `restaurant` was absent. |
| 725 | `ls` returned 0 and `grep` returned 1 with empty output. |
| 745–747 | The workspace listing showed the remaining walkthrough files in the integrated run. The exercise-only workspace was empty. |
| 751 | The final optional cleanup removed the disposable workspace from the temporary home. |

## Additional checks

- Each remaining walkthrough block returned 0. The blocks began at lines 232, 241, 247, 255, 263, 269, 277, 283, 295, 301, 309, 317, 337, 349, 363, 375, 383, 389 and 397. The listings showed both menu files after the copy. The text filter printed `Wednesday: pasta with marinara`, and the history filter found the fixture's earlier directory commands.
- A separate fixture confirmed that `ls -ld` marks a symbolic link with a leading `l` and shows its target after `->`. The alternative move from the kitchen preserved the file's bytes and removed the source name.
- The hosted Killercoda exercise and native macOS execution remain for the acceptance cycle.
