# Source preparation and lab repair for Zero to Terminal 0.10

- Baseline on `main` at `b31f0226fff67c45e6171163bc9c089f14349dfe`: blob `04685f5f969e3c89f594908edda1cc28240ec3c8`, SHA-256 `f3165aa4b56f54cb8a0452b8533af86235dbde453f2e82f5a7f2f98db1cf0b25`.
- The last content commits on the page are Codex Terra (OpenAI family) work from #3794 and #3821. This repair is by `claude-opus-5-5` (Anthropic family). Editorial calls are selected outside both families.

## Lab diagnosis on main

`scripts/labs/lab_proof.py inventory` on the baseline bytes found three fenced blocks in `## Hands-On Exercise` and two Bash statements.

| Block | Line | Language | Decision and expected observation |
| --- | ---: | --- | --- |
| 1 | 461 | bash | One `&&` chain. `cd ~`, create `kubedojo-cloud-notes`, enter it, print the working directory, list the empty directory and open `nano cloud-notes.txt`. The chain ends in an interactive editor, which the harness cannot run with stdin closed. The workspace steps can run offline. |
| 2 | 472 | text | Notes template to type into the editor. Not a command. |
| 3 | 500 | bash | `cat cloud-notes.txt`. It needs the file that block 1's editor session saves, so it cannot pass while block 1 is skipped. |

Steps 1 and 2 read live provider pages in a browser. They need no account but they do need the live pages, so a machine cannot check what a learner records there.
