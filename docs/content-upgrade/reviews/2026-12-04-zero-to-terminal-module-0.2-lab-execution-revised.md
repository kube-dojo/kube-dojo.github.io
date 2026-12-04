# Zero to Terminal 0.2 Bash exercise re-proof

- Page `src/content/docs/prerequisites/zero-to-terminal/module-0.2-what-is-a-terminal.md`
- Git blob `293bf09054426147fde0463de50278147381c2ca`
- SHA-256 `0ecbfddd6c321e1e437809489344086c2c3afba347f29aa1969253b4fe4cdbfb`
- Run time `2026-12-04T20:54:45Z`
- Ubuntu 26.04, GNU Bash 5.3.9(1)-release, C locale, UTC. A local pseudoterminal and a fresh Bash process for each block used the page's Bash or shared shell commands.

The runner checked the exit status after every submitted line and treated each code block as a separate unit. Bash's DEBUG trap detected a failed command before a later command could mask the status. The ERR trap caught failures inside the simple command substitutions. The interrupt case required the continuation prompt, Ctrl+C status 130, and a successful command after recovery.

Before running the page, the runner rejected a false left side of an `&&` chain at block end, with a successful line afterward, and with a successful command on the same line. It rejected a failed substitution hidden by a successful `echo` and refused a compound substitution outside the runner's supported input. A successful `&&` chain passed.

| Exercise block | First command line | Observed result |
| --- | ---: | --- |
| 1. Literal text | 457 | The text matched and the command exited with status 0. |
| 2. Date and time | 478 | The time and time zone matched the UTC fixture. Each command exited with status 0. |
| 3. Account and machine | 499 | The current account and host labels were nonempty. Each command exited with status 0. |
| 4. Combined note | 517 | The line contained the current UTC date and the same account. The command exited with status 0. |
| 5. Unfinished input | 538 | The continuation prompt appeared. Ctrl+C returned status 130 and the next command returned 0. |

**Result.** All five Bash exercise blocks passed. The three simulated transcripts were assessed as display examples. Windows PowerShell behavior has documentation evidence and remains unverified by execution.
