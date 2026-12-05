---
title: "Module 0.2: What is a Terminal?"
slug: prerequisites/zero-to-terminal/module-0.2-what-is-a-terminal
sidebar:
  order: 3
revision_pending: false
---
> **Complexity**: `[MEDIUM]` - Long-form foundational read for absolute beginners
>
> **Time to Complete**: 90–120 minutes (long-form beginner read + hands-on prompts)
>
> **Prerequisites**: None.

---

## What You'll Be Able to Do

A terminal displays text and accepts input. A shell is the program that reads and runs commands you enter in a terminal. The prompt is the text the shell shows when it is ready for more input.

After this module, you will be able to perform these beginner terminal tasks and explain the reasoning behind each one:

- **Compare** graphical interfaces and terminal interfaces, then choose the better tool for a beginner engineering task.
- **Open** a terminal on your chosen operating system and **diagnose** the prompt in the shell you use.
- **Run** your shell's text and date commands, plus `whoami` and `hostname`, then **interpret** the output.
- **Debug** common beginner terminal problems, including copied prompt symbols, command typos, incomplete quotes, and long-running commands.

---

## Why This Module Matters

Hypothetical scenario: you are following a Kubernetes setup guide, and the first instruction says to open a terminal and run a command. If the terminal feels mysterious, the guide stops being a guide and becomes a wall. You might not know whether to type the `$` symbol, whether the command has already run, why the cursor moved to a new line, or how to cancel something that is printing too much output.

[Module 0.1](../module-0.1-what-is-a-computer/) introduced the operating system and the programs it runs. The terminal gives you a way to ask those programs for information.

## GUI and Terminal: Two Interfaces, Different Strengths

A GUI, or Graphical User Interface, gives you icons, windows, buttons, menus, and other visual indicators. You act on these controls with a pointing device, such as a mouse, instead of typing command names.

A GUI window can hold content such as a web page, an email message, or a drawing, and a dashboard can show data over time as a graph. Menus and dialogs can also show available choices without requiring you to remember command names. These features can be useful for visual work and exploring an unfamiliar application.

In a terminal session, type a command and press Enter to submit it to the shell. A command might print a response, change a file, or start a program.

Here is the smallest possible picture of a prompt waiting for input, shown by itself so you can focus on the signal:

```text
$
```

In this example, the shell uses a single `$` to show it is ready.

Choose according to the task. A GUI can help with visual inspection and discovery; a terminal can help you write down and repeat commands, work remotely, or automate a sequence. You can use both in the same workflow.

A command is text that can be saved in a note or script, reviewed, and run again. A script is a text file containing commands. Before repeating a command, check that its effects and target are still appropriate.

| Interface | Strong At | Weak At | Beginner Signal |
|---|---|---|---|
| GUI | Visual inspection, discovery, drag-and-drop work, dashboards | Repeating many exact steps, documenting every click, remote text-only servers | You mostly click visible controls |
| Terminal | Precise commands, automation, remote access, repeatable troubleshooting | Visual editing, first-time exploration, tasks where pictures carry the meaning | You type a command and read text output |

Pause and predict: if you had to rename hundreds of files the same way, which interface would you choose, and why?

<details>
<summary>Choose an interface for a uniform rename</summary>

Choose the terminal for a uniform rename. A shell loop can apply one naming rule to each file. Check the proposed names and any existing files before renaming.

</details>

> **Illustration only — do not run this yet**
>
> This loop can rename real `.txt` files and overwrite existing `backup_*.txt` files. Read it to see where the naming rule goes.

```text
for f in *.txt; do mv "$f" "backup_$f"; done
```

## Opening the Terminal and Reading the Prompt

Open a terminal and find its prompt.

- **macOS.** Press Cmd + Space, type Terminal, and press Enter.
- **Linux.** Search your applications for Terminal. On Ubuntu Desktop, you can also press Ctrl + Alt + T.
- **Windows.** Search the Start menu for Windows PowerShell and open it. If you already use the Windows Subsystem for Linux (WSL), select its profile from the arrow next to the plus button in [Windows Terminal](https://learn.microsoft.com/en-us/windows/terminal/).

When a terminal opens on macOS, you might see an informational login message before the prompt, similar to this example:

```text
Last login: Mon Mar 23 10:15:00 on ttys000
yourname@your-mac ~ %
```

In this example, "Last login" is informational and the line ending with `%` is the prompt. A Linux or WSL prompt may end with `$` instead. Prompt content is customizable: it may show a user, machine, or directory, but these details are not guaranteed.

macOS Terminal normally opens zsh. Linux and WSL can run Bash. Follow the examples for the shell you opened.

```text
yourname@yourcomputer ~ $
```

Here is the same prompt broken into parts. Treat it like a map label printed at the edge of your working area. Before you run a command, the prompt helps you check whether you are the expected user, on the expected machine, in the expected location, and looking at a shell that is waiting for input.

| Part | Meaning in this example |
|------|-------------------------|
| `yourname` | Your username on this computer |
| `@` | "at" |
| `yourcomputer` | The name of your computer |
| `~` | Your home directory |
| `$` or `%` | The shell is ready for your command |

PowerShell can use a prompt such as `PS C:\Users\Learner>`. The `>` belongs to the normal prompt here. Take note of what your own prompt looks like.

This curriculum sometimes shows a prompt symbol at the start of an example line to distinguish the prompt from the command:

```text
$ echo "Hello"
```

In that example, `$` is a prompt cue, not part of the command. Type only `echo "Hello"`; copying the prompt symbol can produce an error.

Watch for your usual command prompt to return before typing the next command. If it has not returned, a program may still be running or waiting, or the shell may need more input to finish your line. A continuation prompt is different from the usual prompt: read the preceding command and compare the display before deciding what to do next.

Some commands print a result or an error. Some successful commands print nothing. A returned prompt means you can enter another command.

## Your First Information Commands

These examples print information. Read each command and its output before trying it in your shell.

**Bash or zsh (including in WSL)**

```bash
echo 'Hello, World!'
```

**PowerShell**

```powershell
Write-Output 'Hello, World!'
```

Both print the same text.

```text
Hello, World!
```

An argument is information you give to a command. The single quotes keep `Hello, World!` together without appearing in the output. They also keep `!` literal in interactive zsh.

To see the date and time, use the command for your shell.

**Bash or zsh (including in WSL)**

```bash
date
```

**PowerShell:**

```powershell
Get-Date
```

The [`Get-Date` documentation](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/get-date?view=powershell-7.5) shows a date and time without an explicit time zone. The format depends on your settings.

A Bash session using UTC might display this line.

```text
Mon Mar 23 14:30:00 UTC 2026
```

When comparing timestamps, record the time zone if your display includes it. Check the clock and time zone before comparing two machines.

In either shell, ask which user account is running the shell. Identity affects permissions and ownership.

```shell
whoami
```

On a Unix-like system, the output might be `yourname`. On Windows, it can include a domain and user name, such as `DOMAIN1\learner`.

On a shared or remote system, checking the account helps you determine whether you are working as the intended user. The account can affect permissions and file ownership.

Then ask for the machine name. Both branches use the same command.

```shell
hostname
```

Possible names include `training-vm` and `DESKTOP-EXAMPLE`.

When several terminal windows are open, check which session each uses. Imagine one tab is connected to a practice machine and another to a production server. Prompts can be customized to include environment labels; confirm the session before acting rather than trusting the label alone.

Exercise scenario: you have two terminal windows open during a practice lab. One prompt says `alex@laptop ~ $`, and the other says `alex@training-vm /tmp $`. Which would you use for a command intended only for the training machine, and what part of the prompt supports your decision?

<details>
<summary>Identify the likely training session</summary>

Start with the window labeled `alex@training-vm /tmp $`. Its machine label matches the practice environment. Because prompts are configurable, use `whoami` and `hostname` to check the session before changing anything.

</details>

You can keep a command journal with the command, a short sample of its output, and why you ran it. Avoid sharing private output when you share your notes.

## Command Structure and Quoting

For the simple commands in this lesson, read the command name first. Options modify its behavior, and arguments supply text or other data, such as a file, directory, server name, or URL.

```text
command [options] [arguments]
```

Square brackets in a teaching diagram mean "optional," not something you literally type. A command may have no options, one option, many options, no arguments, or several arguments. The shell identifies the command name and prepares the arguments. The command decides how to read the options and arguments it receives.

Whitespace is part of that structure. The shell normally uses spaces to separate the command name, options, and arguments, which is why quotes matter when one argument contains spaces.

| Part | What It Is |
|------|------------|
| Command | The action to perform |
| Options | Modifiers, often starting with `-` |
| Arguments | Data to act on, such as text or a file |

This Bash example has one command and one argument. Quotes group text into one argument. An unquoted space can separate arguments.

```bash
echo "Hello"
```

The command is `echo`, and the argument it receives is `Hello`. The shell uses the quotes to group the text and removes them before passing the argument.

Options change behavior. This Unix example uses `-u` with the macOS and GNU versions of `date` to request UTC rather than the configured local time. Keep the timezone with a timestamp when comparing records from different systems. PowerShell learners can read this example without running it.

```bash
date -u
```

This command has a name, `date`, and an option, `-u`. Without a date argument, it displays the current time. Other commands take arguments such as a filename or directory.

Some commands offer short and long options. In this example, `-u` is a short option.

The diagram shows the roles in three examples. The shell processes spaces, quotes, and special syntax into pieces for the command.

```text
+----------------------+----------------------+----------------------+
| Command              | Option               | Argument             |
+----------------------+----------------------+----------------------+
| date                 | -u                   |                      |
| echo                 |                      | Hello, World!        |
| hostname             |                      |                      |
+----------------------+----------------------+----------------------+
```

Compare `Hello World` with `"Hello World"`. The first is two words. The second groups the text into one argument. That difference matters when a command expects one filename containing a space.

An opening quote without its closing partner leaves a command unfinished. The shell may show a continuation prompt while it waits for the rest of the text. Here is what unfinished input looks like in Bash.

```bash
echo "This command is missing its closing quote
```

```text
>
```

The `>` in this Bash example signals unfinished input. For an open double quote, zsh can show `dquote>`. In PowerShell, the PSReadLine editor uses `>>` by default for continuation. Compare the new display with your usual prompt. To discard the unfinished line, clear any text selection and press Ctrl+C.

Try one more safe combination. These examples insert command output into a sentence using shell-specific command names. You do not need to master command substitution or subexpressions yet; just notice that terminal commands can be composed.

**Bash or zsh (including in WSL)**

```bash
echo "Today is $(date) and I am $(whoami)"
```

**PowerShell:**

```powershell
Write-Output "Today is $(Get-Date) and I am $(whoami)"
```

The shell runs the command inside each `$()` and inserts its result into the text. PowerShell calls this a [subexpression](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_operators?view=powershell-7.5#subexpression-operator--). Read the inner commands before running a composed command.

## Recovering When the Terminal Feels Stuck

Before correcting a mistake, identify the shell's state and whether a command is still running. The exercises below use information commands and an intentionally unfinished line; inspect unfamiliar commands before running them because their effects vary.

The first recovery habit is to compare the display with the normal prompt you saw when you opened this shell. If that prompt has returned, you can enter another command. If output keeps arriving without it, a command may still be running. If an unfinished quote changes the prompt, the shell is waiting for more input. PowerShell's normal prompt can already end in `>`, so that character alone is not a diagnosis.

In Unix terminals, Ctrl+C usually sends an interrupt to the running command. While you are editing a PowerShell command with PSReadLine's usual bindings, Ctrl+C copies selected text if there is a selection. Clear the selection before trying to cancel. Check for your normal prompt afterward.

```text
Ctrl+C
```

If you are viewing output in `less`, press `q` to quit. Other programs can use different keys. If the terminal application itself freezes, you may need to reopen it.

An error such as `command not found` means the shell could not find a command with the name it read. A typo, a copied prompt symbol, or a missing tool can cause this.

```text
zsh: command not found: echoo
```

Before running a copied command, check for a leading prompt symbol and compare the spelling and quotes with the example. Check what it will act on before making a change.

Recovery also includes preserving useful evidence. If a command prints an error, resist the urge to clear the screen immediately. Read the first line, look for the command name, and notice whether the message is about spelling, permissions, missing files, or incomplete input. Even when you cannot fix the problem yet, keeping the message visible gives you something specific to search, ask about, or compare with documentation.

For this practice, change one thing between attempts. Changing the command name, quotes, and current directory together leaves several possible explanations for a different result. Make one correction, run once, and read the output before choosing the next correction.

Another rule is to prefer a reversible next step when you are uncertain. If you are unsure where you are, ask a question first instead of running an action. If you are unsure what a command printed, copy the message into your notes before clearing it. If you are unsure whether a command is still running, wait briefly and look for the prompt before pressing more keys.

## Patterns & Anti-Patterns

Try the pattern "predict, run, compare": before pressing Enter, state what you expect the command to do; afterward, compare the output with your prediction.

| Pattern | When To Use It | Why It Works |
|---|---|---|
| Predict before pressing Enter | Any new command, even a tiny one | It turns output into feedback instead of noise |
| Use information-only commands first | When learning a new shell or machine | They let you inspect the environment before making changes |
| Keep examples copy-paste runnable | When writing notes or teaching someone else | It provides complete commands without tutorial prompt cues |
| Read the prompt before acting | When multiple terminals or remote systems are open | It offers clues to check against the intended session |

Record the command and relevant output so a teammate can see what the command reported.

| Anti-Pattern | What Goes Wrong | Better Alternative |
|---|---|---|
| Copying the `$` prompt symbol | The shell may treat `$` as unexpected input or produce confusing errors | Copy only the command text after the prompt |
| Memorizing commands without meaning | Command, option, and argument roles remain unclear | Learn those roles in the worked examples |
| Using an alias (another name for a command) in a shared script | The script can fail or run a different command if the alias is unavailable | Use the standard command name |
| Closing the terminal for every mistake | You can discard error messages before inspecting them | Use Ctrl+C or complete the unfinished input when appropriate |

## When You'd Use This vs Alternatives

| Situation | Better Starting Tool | Reason |
|---|---|---|
| Checking which user you are on a server | Terminal | `whoami` gives direct text output that can be copied into notes |
| Drawing an architecture diagram | GUI | Shape, spacing, and visual layout are the actual work |
| Installing a command-line tool in WSL | Terminal | Use the Linux distribution's package manager from its shell |
| Watching a dashboard for traffic spikes | GUI | A time-series chart shows when traffic rises and falls |
| Repeating the same file operation many times | Terminal | A command or script avoids repetitive clicking |
| Exploring an unfamiliar desktop app | GUI | Menus and buttons reveal available actions |

You need to document a settings screen your teammate must recognize and three commands they must repeat. What would you record for each?

<details>
<summary>Choose what to put in the setup notes</summary>

Use a screenshot or describe the relevant controls so your teammate can recognize the screen. Include the exact terminal commands and explain what each does so they can repeat the setup.

</details>

The same decision applies inside a single workflow. You might use a GUI dashboard to notice that an application is unhealthy, then use terminal commands to collect logs, check the current user, record timestamps, and run the exact diagnostic sequence again after a fix. Thinking this way keeps the terminal grounded in practical work instead of treating it as a separate world from the rest of the computer.

## Did You Know?

The [DEC VT100 User Guide](https://vt100.net/docs/vt100-ug/chapter1.html) describes how a hardware terminal sent keystrokes to a computer and displayed what came back. A terminal application provides the interface in software. Windows Terminal can open a PowerShell or WSL session.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---|---|---|
| Typing the `$` symbol from an example | In this lesson's prompt-prefixed example, `$` is a cue rather than command text | Type only the command after the prompt; if you copied it, delete the leading `$` and any following space |
| Forgetting to press Enter | The shell is still waiting for you to submit the line | Press Enter once when the command is complete, then wait for output or the prompt |
| Misspelling `echo` as `echoo` | The shell looks up the name you typed | Check the spelling and rerun the corrected command |
| Changing command capitalization, such as `Echo` instead of `echo` | Bash can resolve that spelling differently | Match the command case shown |
| Forgetting a closing quote | The shell waits for more input; examples include `>` in Bash, `dquote>` in zsh, and PSReadLine's `>>` | Compare with your normal prompt; finish the quote or cancel with Ctrl+C and no text selected |
| Typing a new command while output keeps printing | The previous program may still be using the terminal | If you want it to stop, press Ctrl+C once and wait for the prompt |
| Assuming every terminal window is the same machine | Multiple tabs can connect to different local or remote systems | Confirm which session you opened; compare prompt clues with read-only user and hostname checks |
| Sharing a command that depends on a local alias | Another shell may use the name differently | Use the standard command name |

## Quiz

Test your understanding by answering each scenario before opening the explanation, then compare your reasoning with the detailed answer.

<details>
<summary>Question 1: You are reading output in <code>less</code>. With its default options, Ctrl+C stops what <code>less</code> is doing but leaves you in the viewer. How do you get back to the shell?</summary>

Press `q`. It is the quit key in `less`. Once your usual shell prompt returns, you can enter your next command.

</details>

<details>
<summary>Question 2: You try to echo a paragraph of text, but after pressing Enter the terminal shows <code>&gt;</code> on a new line instead of your normal prompt. What likely happened, and how do you recover?</summary>

Because the prompt changed immediately after your echo command, check for an opening quote without a closing partner. The shell may be waiting for the rest of the text. Finish the quote and press Enter, or press Ctrl+C with no text selected to cancel. Compare the result with your normal prompt; PowerShell's normal prompt can itself end in `>`.

</details>

<details>
<summary>Question 3: You are switching between terminal windows and one prompt says <code>alice@db-primary-main /etc/config $</code>. What can you infer before running anything?</summary>

In this illustration, the labels suggest user `alice`, host `db-primary-main` and directory `/etc/config`. They are reasons to pause before changing anything, not independent proof of location or privilege: the prompt, including `$`, can be customized. Confirm which session you opened and compare its user and hostname checks with your intended training environment before proceeding.

</details>

<details>
<summary>Question 4: You need to record when you performed a server update. How could a shell-appropriate date/time command help, and what else would you check?</summary>

Use `date` in Bash or zsh, or `Get-Date` in PowerShell, to record what that machine's clock reports. Note when you ran the command relative to the update. Before comparing the result with logs, check the clock and the time zone the logs use.

</details>

<details>
<summary>Question 5: Two dashboard charts use different scales. You want to see whether their peaks line up in time. Which interface would you start with, and what would you check?</summary>

Start with the dashboard's graphical view. Use the same time range on both charts and compare the time of each peak. Different vertical scales affect how tall the peaks look.

</details>

<details>
<summary>Question 6: A colleague says GUIs are always better because they are more intuitive. How would you compare GUI and terminal choices without dismissing either one?</summary>

A GUI can make visual controls, diagrams, or charts useful to inspect. A terminal can provide commands to save, repeat, or use on a text-only remote session. Choose based on the task, available tools, and feedback you need; a workflow can use both.

</details>

<details>
<summary>Question 7: In zsh, <code>echoo 'ready'</code> reports <code>command not found: echoo</code>. Which part of the line should you correct?</summary>

Change `echoo` to `echo`. The error names the command the shell tried to find. The quoted argument already has matching quotes.

</details>

<details>
<summary>Question 8: A teammate needs the combined date and account message in PowerShell. Which command names should they use, and what does the text inside <code>$()</code> supply?</summary>

Use `Write-Output` for the message, `Get-Date` for the date and time, and `whoami` for the account. PowerShell evaluates each `$()` expression, then inserts its result into the message.

</details>

## Hands-On Exercise: Your First Terminal Session

### Objective

You have a practice terminal and need to leave a teammate a record of where and when you ran your checks. Collect the account, machine name, and time for your notes. Then recover from an unfinished command and use what you saw to diagnose three simulated terminal transcripts.

### Setup

Choose Bash or zsh on macOS, Linux, or WSL, or choose PowerShell on Windows. Complete the branch for your shell. Try each task before opening its worked example.

### Tasks

1. Open your terminal. Record what your ready prompt looks like and label any parts you recognize.

<details>
<summary>Read the ready prompt</summary>

A Bash or zsh prompt may show an account, a machine, or a directory before `$` or `%`. A PowerShell prompt might show `PS C:\Users\Learner>`, where the path is the current directory. Record only the parts that appear in your own prompt.

</details>

2. Print the label `Terminal check`. Predict which characters you will see before you press Enter. Use the text-printing command for your shell.

<details>
<summary>Print and check the label</summary>

**Bash or zsh (including in WSL)**

```bash
echo 'Terminal check'
```

**PowerShell**

```powershell
Write-Output 'Terminal check'
```

Expect `Terminal check` and a returned prompt. The quotes group the two words into one argument.

</details>

3. Record when you ran the check. Predict which part of the output will tell you the time of day. Use the date example for the shell you opened.

<details>
<summary>Read the date and time</summary>

**Bash or zsh (including in WSL)**

```bash
date
```

**PowerShell**

```powershell
Get-Date
```

Find the time of day in the output. Include the time zone in your note if the command shows it. If the time zone is missing, record that before comparing the timestamp with another machine's.

</details>

4. Check which account and machine produced the output. Predict whether the results will match the labels in your prompt. Use one command for each fact.

<details>
<summary>Check the account and machine</summary>

Run these commands in either branch.

```shell
whoami
hostname
```

Use the first line for the account and the second for the machine. On Windows, `whoami` can show a domain and user together, such as `DOMAIN1\learner`. `hostname` might show `DESKTOP-EXAMPLE`. Check the session you opened if a prompt label and the corresponding result disagree.

</details>

5. Make one line for your note that begins with `Checked at` and includes the date and account. Predict which parts will change the next time you run it. Start with the text command and insert the results of the other commands.

<details>
<summary>Build the record line</summary>

Use the text command for your shell. Put each command that supplies a value inside `$()`.

**Bash or zsh (including in WSL)**

```bash
echo "Checked at $(date) by $(whoami)"
```

**PowerShell**

```powershell
Write-Output "Checked at $(Get-Date) by $(whoami)"
```

The date and time come from the clock. The account comes from `whoami`, so it should match the account you just checked in this session. Keep the separately recorded machine name with the line.

</details>

6. Practice canceling unfinished input. Start a text-printing command with a double quote and leave the quote open. Predict how you can tell the shell is waiting for more input.

<details>
<summary>Recognize and cancel the unfinished line</summary>

**Bash or zsh (including in WSL)**

```bash
echo "practice recovery
```

**PowerShell**

```powershell
Write-Output "practice recovery
```

After you press Enter, look for a continuation prompt. The closing quote is missing, so the line is still unfinished. With no text selected, press Ctrl+C and check that your normal prompt returns.

</details>

7. Diagnose the three simulated transcripts without running their commands. For each one, record the shell state, the clue you used, and your next move before opening the answer key.

Transcript A shows a window where someone tried to echo a sentence about release notes and then pressed Enter:

```text
yourname@your-mac ~ % echo "release notes for today
dquote>
```

Transcript B shows simulated output from a network check that is still producing new lines.

```text
yourname@your-mac ~ % ping example.com
64 bytes from 192.0.2.1: icmp_seq=1 ttl=56 time=12.3 ms
64 bytes from 192.0.2.1: icmp_seq=2 ttl=56 time=11.8 ms
64 bytes from 192.0.2.1: icmp_seq=3 ttl=56 time=12.1 ms
```

Transcript C shows what happened after a lesson command was pasted with its prompt symbol included, along with the shell's reply:

```text
yourname@your-mac ~ % $ echo 'Hello, World!'
zsh: command not found: $
yourname@your-mac ~ %
```

<details>
<summary>Check your diagnosis</summary>

- **A.** `dquote>` in this zsh example indicates the open double quote. Finish the quote or cancel the line, then look for the normal prompt.
- **B.** The check is still printing lines, and the shell has yet to show a new prompt. If you want to stop the check, try Ctrl+C once and confirm that the prompt returns.
- **C.** The error names `$` as the attempted command. The normal prompt on the next line means the shell is ready again. Retype `echo 'Hello, World!'` without the prompt cue.

</details>

Before you use an unfamiliar remote terminal, how would you establish what its ready prompt looks like and confirm which session it belongs to?

<details>
<summary>Apply the same checks to a new session</summary>

Note what the ready prompt looks like. Predict the account and machine you expect. Run `whoami` and `hostname` and compare their output with the intended session before running a command that makes a change.

</details>

### Success Criteria

You've completed this exercise when you can demonstrate each item below without needing to close and reopen the terminal:

- [ ] Open a terminal window on your chosen operating system.
- [ ] Identify at least one part of your prompt, such as username, hostname, directory, `$`, or `%`.
- [ ] Print `Terminal check` with your shell's text command and explain what happened to the quotes.
- [ ] Record the current date and time with the command for your shell.
- [ ] Run `whoami` and `hostname` and connect the output to your current session.
- [ ] Produce the combined record line and explain where the date and account came from.
- [ ] Cancel an unfinished quoted command with Ctrl+C and return to a normal prompt.
- [ ] Explain the clue, shell state, and next move for each simulated transcript.

## Sources

- [Apple termios manual: INTR and SIGINT](https://github.com/apple-oss-distributions/xnu/blob/14e3d835ecf9736db9bf15b7bc859981275e1fc0/bsd/man/man4/termios.4#L466-L478)
- [PowerShell 7.5: Normal and customized prompts](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_prompts?view=powershell-7.5)
- [PSReadLine: AcceptLine and CopyOrCancelLine](https://learn.microsoft.com/en-us/powershell/module/psreadline/about/about_psreadline_functions?view=powershell-7.5)
- [PSReadLine: Configurable continuation prompt and its default](https://learn.microsoft.com/en-us/powershell/module/psreadline/set-psreadlineoption?view=powershell-7.5#-continuationprompt)
- [zsh: Prompt expansion and parser-state markers](https://zsh.sourceforge.io/Doc/Release/Prompt-Expansion.html)
- [zsh: Interactive history expansion, including `!` inside double quotes](https://zsh.sourceforge.io/Doc/Release/Expansion.html#History-Expansion)
- [PowerShell 7.5: Single- and double-quoted strings](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_quoting_rules?view=powershell-7.5)
- [Starting Windows PowerShell](https://learn.microsoft.com/en-us/powershell/scripting/windows-powershell/starting-windows-powershell)
- [Windows Terminal installation and profiles](https://learn.microsoft.com/en-us/windows/terminal/install)
- [PowerShell: aliases](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_aliases)
- [PowerShell: scripts](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_scripts)
- [PSReadLine: command-line editing](https://learn.microsoft.com/en-us/powershell/module/psreadline/about/about_psreadline)
- [Windows Terminal documentation](https://learn.microsoft.com/en-us/windows/terminal/)
- [Windows Subsystem for Linux: Supported tasks](https://learn.microsoft.com/en-us/windows/wsl/about)
- [Ubuntu Desktop: Opening a terminal](https://github.com/ubuntu/ubuntu-desktop-documentation/blob/main/docs/tutorial/the-linux-command-line-for-beginners.md#opening-a-terminal)
- [Windows whoami](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/whoami)
- [Windows hostname](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/hostname)
- [GNU date manual page](https://man7.org/linux/man-pages/man1/date.1.html)
- [GNU whoami manual page](https://man7.org/linux/man-pages/man1/whoami.1.html)
- [Linux hostname manual page](https://manpages.debian.org/trixie/hostname/hostname.1.en.html)
- [Bash manual page: Quoting](https://manpages.debian.org/trixie/bash/bash.1.en.html#QUOTING)
- [Bash manual page: Command substitution](https://manpages.debian.org/trixie/bash/bash.1.en.html#Command_Substitution)
- [PowerShell Get-Date cmdlet](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/get-date?view=powershell-7.5)
- [PowerShell about_Operators: Subexpression operator](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_operators?view=powershell-7.5#subexpression-operator--)
- [Bash manual page: Aliases](https://manpages.debian.org/trixie/bash/bash.1.en.html#ALIASES)
- [Bash manual page: Command execution](https://manpages.debian.org/trixie/bash/bash.1.en.html#COMMAND_EXECUTION)
- [less manual: Commands](https://man7.org/linux/man-pages/man1/less.1.html)
- [Windows user interface controls](https://learn.microsoft.com/en-us/windows/apps/develop/user-interface)
- [Graphical user interface: windows, icons, menus and pointing devices](https://en.wikipedia.org/wiki/Graphical_user_interface)
- [zsh 5.9 manual source: Command execution and the `command not found` message](https://github.com/zsh-users/zsh/blob/zsh-5.9/Doc/Zsh/exec.yo)
- [Grafana: Read changes over time](https://grafana.com/docs/learning-paths/explore-time-series/read-time/)
- [DEC VT100 User Guide: Operating Information](https://vt100.net/docs/vt100-ug/chapter1.html)
- [Command line crash course](https://developer.mozilla.org/en-US/docs/Learn_web_development/Getting_started/Environment_setup/Command_line)

## Next Module

**Next Module**: [Module 0.3: First Terminal Commands](../module-0.3-first-commands/) - Learn how to move from recognizing the terminal into confident command practice.
