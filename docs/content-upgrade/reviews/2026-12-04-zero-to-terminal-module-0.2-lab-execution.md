# Lab execution for Zero to Terminal 0.2

The Linux/Bash path of “Your First Terminal Session” ran in an isolated pseudo-terminal. The page was `prerequisites/zero-to-terminal/module-0.2-what-is-a-terminal.md`, blob `e50c86ffbfbf5ef6c6197ad8d88efd2bb896316a`, SHA-256 `2e367f8357bd5de060577045a96650751f3bba9f332079e5eb8634456ade2bf7`. Run `turn-kd-22-ztt02-sol/lab1` used Bash 5.3 in a GNU/Linux session with an empty startup configuration, the C locale and UTC.

The pseudo-terminal accepted actual interactive keystrokes, including Enter and Ctrl+C. Desktop launch shortcuts were outside this headless run. The raw transcript stayed in task scratch. Account, hostname, timestamp and scratch location are redacted.

| Page task | Input or prediction | Expected and observed result |
|---|---|---|
| 1. Identify the prompt | Open interactive Bash in the pseudo-terminal. | An ordinary Bash prompt appeared. Its trailing `$` marked readiness. This prompt omitted the account and hostname. |
| 2. Print text | `echo 'Hello, World!'` | Bash printed exactly `Hello, World!`, with no quote marks, then showed its prompt. |
| 3. Read the clock | `date` | Bash returned to its prompt after one timestamp. The output was `<redacted>`, with an explicit UTC timezone in this environment. A clock reports the time at execution, and the locale and timezone affect its format. |
| 4. Identify the session | `whoami`, then `hostname` | Each command returned one nonempty value and the normal prompt. The account and hostname were `<redacted>`. Together they gave session information absent from the prompt. |
| 5. Compose output | `echo 'I just used the terminal!'`, then `echo "Today is $(date) and I am $(whoami)"` | The first printed the literal message. The second printed `Today is <redacted> and I am <redacted>`. The account matched the standalone `whoami` output. |
| 6. Recover from unfinished input | Enter `echo "practice recovery`, then press Ctrl+C. | The secondary `>` prompt appeared. Ctrl+C discarded the unfinished input and restored the normal prompt. Running the Task 2 command again printed `Hello, World!`. |
| 7. Diagnose the three simulations | Predict the state and next move from each snapshot before checking the answer. | A was incomplete quoted input. Finish the quote or cancel it. B showed continuing output without a new prompt. Try Ctrl+C once and recheck. C had returned to a normal prompt after attempting to run the copied `$` cue. Retry the command without the cue. No transcript commands were executed. |

Bash exited with status 0. The exercise changed no system settings or learner files. Session history was disabled, and the raw transcript lives in disposable scratch. macOS, zsh, WSL and PowerShell alternatives are outside the execution scope and require independent source verification.
