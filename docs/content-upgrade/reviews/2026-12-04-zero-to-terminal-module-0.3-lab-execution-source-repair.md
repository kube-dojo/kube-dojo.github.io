# Bash exercise replay for Zero to Terminal 0.3

- Page `src/content/docs/prerequisites/zero-to-terminal/module-0.3-first-commands.md`
- Git blob `2f010d84f3406824c51989085e93b790c3c95a9a`
- Page SHA-256 `bc465497ce6d00e3227f6adcaf26021c93e3892a7a5e3f9afed97c17a1300fe8`
- Replay on 2026-12-04 at 22:41 UTC in Ubuntu 26.04, with Bash 5.3.9, the C locale and a fresh disposable home.
- Transcript SHA-256 `34d1372837704fb8f1aeb7d45c48dc6ee5e7fde035522d4693db933745a55d4c`

`scripts/labs/extract_lab_blocks.py` extracted the exercise fences verbatim. The replay evaluated each block and checked its commands before moving onto the next block. Bash kept the working directory and files across blocks. Before the replay, a block with a failing left side of `&&` exited 97. Its right side, the next command on the same line, and the next line did not run. The canary transcript SHA-256 is `112a4c4b9833bfa8e3c648c3d74f66e6a26cda4f37319e024230c2922f08fb4f`.

| First command line | Observed result |
| ---: | --- |
| 216 | Returned to the disposable home. |
| 220 | Created the practice directory. |
| 502 | The workspace listing and `pwd` identified the practice directory. |
| 521 | Created the nested restaurant directories. |
| 534 | Created the empty files at the expected paths. |
| 555 | The last listing showed `grill.txt` and `oven.txt`. |
| 578 | Moved the ice cream file into the prep area. |
| 585 | The prep area contained both named files. The freezer no longer contained `ice-cream.txt`. |
| 608 | Both menu files existed and `cmp` confirmed identical contents. |
| 621 | `cd` succeeded. The deliberately incorrect `touch` returned 1 and reported `No such file or directory`. |
| 628 | Created `olive-oil.txt` in the kitchen. |
| 657 | The listing showed `olive-oil.txt` in the kitchen. |
| 668 | Navigated to the restaurant directory and listed the pantry. |
| 676 | Moved `olive-oil.txt` into the pantry. |
| 684 | The pantry listing included `olive-oil.txt`. The kitchen no longer contained it. |
| 697 | Entered the dining room and found `../storage/pantry/sugar.txt` using a relative path. |
| 711 | Inspected the practice directory and restaurant contents before cleanup. |
| 719 | Removed the disposable restaurant directory. |
| 725 | `ls` returned 0 and `grep` returned 1 with no matches. |
| 745 | Returned home and inspected the remaining workspace. |
| 751 | Removed the empty workspace from the disposable home. |

All 19 exercise blocks and both setup blocks passed. The run covered the locally executed Bash path. Hosted Killercoda and macOS execution remain unverified at this blob.
