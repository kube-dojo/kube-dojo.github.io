# Lab execution receipt for Zero to Terminal 0.3

- Page: `src/content/docs/prerequisites/zero-to-terminal/module-0.3-first-commands.md`
- Page blob: `ac706f53eaeee0e234cb67bc50528ce3d38fd4fd` at `271c7555acba2a82e0ad3058b5bfb7857d4983b1`
- Page digest: `sha256:c3e6fc2b07a5762d667757f4bad5f5690974f3c5b51a33ef2454d0b4dcc1de83`
- Executor: `gpt-6.2-sol` (openai), task `turn-kd-22-ztt03-sol`, run nonce `f74553df569c48169ae2a0f3a4c9b902`, for #2278 and #4098.
- Executed: 2026-12-04, 14:33:50Z to 14:33:51Z.
- Environment: Bash on GNU/Linux, with a new isolated home, no shell startup files, and the C locale. The path is the in-page hands-on exercise, including its workspace prerequisite.

Machine-specific paths, permissions, timestamps and account fields are redacted. File names supplied by the page appear below. Raw command traces stayed in task scratch.

| Page lines | Commands and checks | Expected and observed |
|---|---|---|
| 227–232, 519–520 | `cd ~`, `mkdir kubedojo-first-commands`, `cd ~/kubedojo-first-commands`, `pwd` | Plain `mkdir` succeeded in the new home. `pwd` was `<redacted>/kubedojo-first-commands`. |
| 532–536 | `mkdir -p` for `restaurant/kitchen/prep-area`, `restaurant/kitchen/cooking-stations`, `restaurant/dining-room`, `restaurant/storage/pantry` and `restaurant/storage/freezer` | All five commands succeeded and created the required nested directories. |
| 548–555 | `touch` on the eight exact page paths under the five exercise directories | Eight regular, empty files appeared at those paths. |
| 569–571 | `ls restaurant/`, `ls restaurant/kitchen/`, `ls restaurant/kitchen/cooking-stations/` | The three levels showed the expected directory structure. The final listing showed `grill.txt` and `oven.txt`. |
| 588–609 | Check source and destination, then `mv restaurant/storage/freezer/ice-cream.txt restaurant/kitchen/prep-area/`. List both directories. | `prep-area` contained `chopping-board.txt` and `ice-cream.txt`. The latter was absent from `freezer`. |
| 614–625 | Check both menu paths, then `touch restaurant/practice-menu.txt`, `cp restaurant/practice-menu.txt restaurant/practice-menu-backup.txt`, `ls restaurant/` | Both names were in the listing. An additional byte comparison found the files identical. |
| 630–645 | Check for collisions, then `cd ~/kubedojo-first-commands/restaurant/kitchen`, `touch storage/pantry/olive-oil.txt`, `touch olive-oil.txt`, `pwd`, `ls` | The injected wrong path returned 1 and reported `No such file or directory`. The relative path looked for `storage` under `kitchen`. Creating the bare name succeeded and the listing showed it next to `cooking-stations` and `prep-area`. |
| 664–684 | `cd ..`, `pwd`, `ls storage/pantry/`, `mv kitchen/olive-oil.txt storage/pantry/`, `ls storage/pantry/`, `ls kitchen/` | From `<redacted>/kubedojo-first-commands/restaurant`, the move reached the sibling branch. The pantry then contained `flour.txt`, `olive-oil.txt` and `sugar.txt`. The kitchen contained only its two subdirectories. |
| 694–709 | `cd ~/kubedojo-first-commands`, `pwd`, `ls -laR restaurant`, `rm -r restaurant`, `ls \| grep restaurant` | Before removal, the recursive listing showed the disposable tree and a separate check found no symlinks. Removal succeeded. `ls` succeeded and `grep` returned 1 with empty output, as expected. A separate path check confirmed the directory was absent. |
| 732–737 | `cd ~`, `ls -laR kubedojo-first-commands`, `rm -r kubedojo-first-commands` | The practice workspace had no remaining entries and removal succeeded. A separate check confirmed the workspace was gone. |

The execution met the in-page success criteria. The planned missing-path error and the no-match filter were the only nonzero learner-command results. The alternative move from within the kitchen and the separate hosted Killercoda tasks were outside the declared run. No desktop or hosted scenario execution is claimed.
