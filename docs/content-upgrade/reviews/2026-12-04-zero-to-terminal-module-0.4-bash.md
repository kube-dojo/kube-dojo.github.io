# Bash diagnosis for Zero to Terminal 0.4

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
