---
title: "Module 0.5: Editing Files"
slug: prerequisites/zero-to-terminal/module-0.5-editing-files
revision_pending: false
sidebar:
  order: 6
---
> **Complexity**: `[MEDIUM]` - Long-form practice: type what you see, save, verify, and run a tiny script
>
> **Time to Complete**: Estimate 80–100 minutes for reading and practice; individual times vary.
>
> **Prerequisites**: [Module 0.4 - Files and Directories](../module-0.4-files-and-directories/), which builds on [Module 0.3 - First Terminal Commands](../module-0.3-first-commands/)

---

## What You'll Be Able to Do

By the end of this module you will have practiced the full editing loop that appears in everyday terminal work: open a file, change it deliberately, save it, verify it, and use it as input to another command. These outcomes are written as practical skills because editing files is not a trivia topic; it is a coordination skill between your keyboard, the shell, the filesystem, and the programs that later read what you wrote.

- **Create and edit** plain text files using `nano` from the terminal without depending on a graphical editor.
- **Implement and verify** a simple Bash script that combines multiple commands into one repeatable file.
- **Diagnose and fix** a missing owner execute bit when a script cannot run directly.
- **Compare and choose** between `nano`, `vim`, `cat`, and other file-viewing approaches for a specific editing situation.

## Why This Module Matters

Hypothetical scenario: you are connected to a training Linux host over a terminal, and a practice service refuses to start because its configuration file has one misspelled setting. There is no desktop editor on that host, and copying the file back to your laptop would add several chances to edit the wrong copy. The practical question is not whether you are a "terminal person"; the question is whether you can open the right file, make the smallest safe change, save it, and prove that the file now contains what you intended.

In the previous terminal modules, you created empty files with `touch` and inspected directories with commands such as `ls` and `pwd`. Empty files are like blank order tickets in a restaurant kitchen: they reserve a place, but they do not tell anyone what to cook. Real systems use text files for shell scripts, package lists, service configuration, environment files, documentation notes, and eventually Kubernetes manifests. Once text becomes the instruction layer for a system, editing it safely becomes an operations skill rather than a typing exercise.

This lesson starts with `nano`: you can type into a buffer and use the displayed commands to save and exit. You will also compare it with `vim` and file viewers.

## Why Terminal Editing Exists

Graphical editors are excellent when you are working on your own laptop, especially for large projects with many files, search panels, and language-aware helpers. Servers and cloud environments are different. They often run without a graphical interface, and remote access normally gives you a shell prompt rather than a desktop. When the only available interface is text, a terminal editor is the small reliable tool that lets you repair a configuration file, create a script, or inspect a note without installing an entire desktop stack.

An editor works on a buffer, the copy it holds open for editing. Pass a filename to `nano` to open it. Nano loads the existing text into the buffer. Writing out the buffer saves those changes to the file.

The same filename can exist in several directories or on several machines. Before you edit, identify which path you are about to change. After you save, check the contents at that path.

Here is the basic editing loop you will practice throughout this module. The loop is intentionally small because a small loop is easier to trust under pressure, and it scales from a three-line training note to a production configuration review. The same structure also appears later when you edit Kubernetes YAML: open, change, save, validate, and only then apply the result to the system.

```text
+--------------------+      +--------------------+      +--------------------+
|  Open the file      | ---> |  Edit the buffer    | ---> |  Save to disk      |
|  nano hello.txt     |      |  type, move, cut    |      |  Ctrl+O, Enter     |
+--------------------+      +--------------------+      +--------------------+
           ^                                                       |
           |                                                       v
+--------------------+      +--------------------+      +--------------------+
|  Adjust if needed   | <--- |  Verify the file    | <--- |  Exit the editor   |
|  reopen with nano   |      |  cat hello.txt      |      |  Ctrl+X            |
+--------------------+      +--------------------+      +--------------------+
```

Pause and predict: if you open an existing `hello.txt`, type three lines in `nano`, but close the terminal window before saving, which copy does a later `cat hello.txt` command read: the unsaved editor buffer or the file already stored on disk? Commit to an answer before revealing the explanation.

<details>
<summary>Check your prediction</summary>

The correct answer is the file on disk, because the shell and `cat` know nothing about the editor's unsaved memory. Thinking this through before the first exercise prevents a common surprise when a terminal editor behaves more literally than a modern graphical editor with autosave.

</details>

## Meet nano Before You Need It

Both `nano` and `vim` run in a terminal. In `nano`, you can open a file and type into its buffer. `vim` uses modes: a key may insert text in one mode and issue a command in another. This lesson uses `nano` for the editing loop.

| nano | vim |
|------|-----|
| Typing enters text into the buffer | Insert mode accepts text ([Vim introduction](https://raw.githubusercontent.com/vim/vim/master/runtime/doc/intro.txt)) |
| Menu shows common shortcuts | Modes distinguish editing from commands |

Choose a tool that fits the task and the environment. This module introduces `nano`; it does not require you to learn Vim's commands.

You will see the same idea when choosing between `nano` and `cat`. `nano` is for changing a file, while `cat` is for printing a file to the terminal. Opening an editor just to look at a file creates unnecessary risk because a stray keystroke can modify the buffer. Printing a file with `cat` when you meant to edit it is harmless but ineffective. The workflow is easier when each command has a clear job in your mind.

What output do you expect from `cat hello.txt` if `hello.txt` does not exist yet? Commit to an answer before revealing the explanation.

<details>
<summary>Check your prediction</summary>

Expect an error because `cat` needs to open the existing file. Nano can create the file when you write out the new buffer.

</details>

## Opening, Editing, Saving, and Exiting

Use a regular user account in your terminal or the [plain Ubuntu playground](https://killercoda.com/playgrounds/scenario/ubuntu). If the playground opens as root and has an ubuntu account, switch with `su -` followed by the account name. If no regular account is available, use another terminal. Keep the walkthrough in a fresh directory you control. The exercise below makes its own directory.

Run these commands **one line at a time**. If `mkdir` or `cd` reports any error, stop before the next command. If the workspace name already exists, leave it untouched and choose an unused name. Use plain `mkdir` here. With `-p`, an existing directory is accepted.

```bash
cd ~
mkdir kubedojo-editing
cd kubedojo-editing
pwd
ls -a
```

Continue only when `pwd` identifies the directory you just created and `ls -a` shows only `.` and `..`. If ownership or contents become uncertain, stop and begin in another fresh workspace. On a repeat run, create a new workspace rather than reopening or removing files from an earlier run.

This lesson assumes **GNU nano**. Check the editor's title banner when it opens: a command named `nano` can launch a different editor, such as Pico, on some machines. If the banner does not identify GNU nano, stop and use a training environment with GNU nano or ask your instructor which command launches it. Do not assume the displayed shortcuts match merely because the command name matches.

Open `hello.txt` in nano. The file does not exist yet. Write out the buffer when you are ready to create it.

```bash
nano hello.txt
```

Your screen will change completely because the terminal is now controlled by `nano` instead of your shell prompt. This simplified GNU nano screen is illustrative; versions, terminal width, and configuration can change the menu. Confirm the GNU nano banner, the filename at the top, the editing area, and the shortcuts at the bottom before typing.

```text
  GNU nano 7.2                    hello.txt







^G Help  ^O Write Out  ^W Where Is  ^K Cut    ^T Execute  ^C Location
^X Exit  ^R Read File  ^\ Replace   ^U Paste  ^J Justify  ^/ Go To Line
```

Use the bottom menu to find Write Out for saving the buffer and Exit for leaving the editor. Read the labels on your own screen when the shortcuts differ from the illustration.

The `^` symbol in that menu means "hold the Ctrl key," not "type a caret character." When `nano` shows `^O`, press Ctrl and O at the same time. When it shows `^X`, press Ctrl and X at the same time. This notation appears in many terminal programs, logs, and manuals, so learning it here pays off outside `nano` as well.

| What You See | What You Press | What It Does |
|-------------|---------------|-------------|
| `^O` | Ctrl + O | Save the file |
| `^X` | Ctrl + X | Exit nano |
| `^K` | Ctrl + K | Cut the current line |
| `^U` | Ctrl + U | Paste a cut line |
| `^G` | Ctrl + G | Show help |

With `nano` open, type the following three lines. Press Enter between lines. After the last period, continue to Write Out.

```text
Welcome to the Kitchen!
Today's special: Learning to edit files.
Chef says: You're doing great.
```

Now look for the indicator near the top that says the buffer has unsaved changes. Its appearance depends on the display options.

```text
  GNU nano 7.2                    hello.txt                     Modified

Welcome to the Kitchen!
Today's special: Learning to edit files.
Chef says: You're doing great.


^G Help  ^O Write Out  ^W Where Is  ^K Cut    ^T Execute  ^C Location
^X Exit  ^R Read File  ^\ Replace   ^U Paste  ^J Justify  ^/ Go To Line
```

To save, press Ctrl+O. `nano` will ask you to confirm the destination filename. In this exercise the suggested filename is already correct, so press Enter. The important habit is to read that filename before confirming, especially when you later edit files from different directories or remote machines.

```text
Ctrl + O
```

```text
File Name to Write: hello.txt
```

After you press Enter, the modified indicator disappears. You are still inside `nano`, so saving and exiting are separate steps. Verify the saved file after exiting.

To leave `nano`, press Ctrl+X. If you changed something after the last save, read the prompt and choose whether to save your changes, discard them, or return to editing.

```text
Ctrl + X
```

Illustrative prompt (the choices may appear in the footer):

```text
Save modified buffer?  Y Yes  N No  ^C Cancel
```

Confirm the destination if you choose to save and nano asks for a filename.

## Verify and Reopen Files Deliberately

Returning to the shell prompt is not the end of an edit. Verification is the habit that turns "I think I saved it" into "the file contains what I intended." The simplest verification command is `cat`, which prints a file's contents to the terminal. The name comes from "concatenate" because the command can join files, but in daily work it is also a fast way to read a short text file.

```bash
cat hello.txt
```

Expected output:

```text
Welcome to the Kitchen!
Today's special: Learning to edit files.
Chef says: You're doing great.
```

For a quick check at one end of a long file, reuse `head` or `tail` from [Files and Directories](../module-0.4-files-and-directories/#reading-files-without-flooding-your-terminal). If you need to move through a long file, `less` is a pager. It displays the file a screen at a time. Press Q to leave it.

To edit an existing file, open it with the same command. `nano` reads the saved content into a new buffer, and you can move around with the arrow keys. Add a new line at the bottom, save, exit, and verify again with `cat`. This repeat-open-save-verify rhythm is more important than the specific kitchen text in the example.

```bash
nano hello.txt
```

Add this line at the bottom of the file:

```text
PS: The pantry is fully stocked.
```

Save with Ctrl+O, press Enter to confirm the filename, and exit with Ctrl+X. Then verify the file again. The result should now include the original three lines and the new fourth line, which proves that you edited the existing file rather than creating a separate note somewhere else.

```bash
cat hello.txt
```

When you work on remote systems, this habit protects you from a subtle class of mistakes: editing the wrong host, the wrong directory, or a temporary copy. A quick `pwd` before editing tells you where you are, and a quick `cat` after editing tells you what landed on disk. If you are connected to a remote host, `hostname` can also confirm which machine you are changing before you touch a sensitive file.

Exercise scenario: imagine you intended to edit a practice file in your owned `~/kubedojo-editing` workspace, but your prompt shows that you are in `/tmp`. Pause and predict: what is the focused fix, and why is typing faster not part of it? Commit to an answer before revealing the explanation.

<details>
<summary>Check your prediction</summary>

The edit might still succeed, yet the file would be in the wrong place for the next command. In that situation, the fix is not to type faster; the fix is to stop, run `pwd`, move to the intended directory, and repeat the edit in the correct location. Rushing only produces the same mistake in less time.

</details>

Verification also helps you catch spelling, punctuation and line-order mistakes before another program reads the file.

## Move Around, Search, Cut, and Paste

Small files can be edited by simply typing at the end, but real configuration files and scripts eventually require movement. In `nano`, the arrow keys move the cursor, Backspace and Delete remove characters, and Enter creates a new line. These controls are intentionally ordinary, which lets you concentrate on file meaning rather than editor mechanics during the first few modules.

`nano` also has simple line-oriented cut and paste commands. Move the cursor to a line you want to move, press Ctrl+K to cut that entire line, move to the destination, and press Ctrl+U to paste it. If you press Ctrl+K multiple times in a row, `nano` stacks the cut lines and pastes them together when you press Ctrl+U. This is useful when reorganizing a small script or moving related configuration lines together.

Use the search shortcut in the bottom menu. In the example screen it is labeled Where Is. Type `special` and press Enter to find that word in the practice file.

You opened a configuration file with several hundred lines and need to find one setting. Would you scroll or search for the full setting name? Decide before opening the explanation.

<details>
<summary>Check your prediction</summary>

Search for the full name. Check the surrounding lines when you land on a match so you can tell an active setting from an example in a comment.

</details>

The tradeoff with cut and paste is that it is easy to move the wrong line if you do not verify the final arrangement. After rearranging lines, read the surrounding text before saving, then save and verify with `cat` or another viewer. In later modules, this same caution applies to YAML indentation, where moving a line to the wrong level can change the meaning of an entire Kubernetes manifest.

## Write Your First Script

A script is a text file that contains commands for the computer to run in sequence. You can think of it as a recipe card for the terminal: instead of typing the same commands one at a time, you write them once, save the file, and run the recipe whenever you need it. The first script in this module is intentionally friendly, but it introduces the same mechanics used by serious automation.

Open a new script file with `nano`. The filename labels the file for readers. Direct execution depends on the file's permissions and the interpreter that can run its contents.

```bash
nano my-first-script.sh
```

The first line, `#!/bin/bash`, is called a shebang. It tells Linux to use Bash to interpret the script when you run the file directly. If you pass the filename to Bash, you choose the interpreter explicitly.

Type the following exactly **inside nano**, not at the shell prompt:

```bash
#!/bin/bash

echo "Welcome to the kitchen!"
echo "Today's date is: $(date)"
echo "You are logged in as: $(whoami)"
echo "Your current directory is: $(pwd)"
echo ""
echo "Great job, chef! Your first script works!"
```

By default, the `echo` command prints its arguments followed by a newline. Inside double quotes, Bash replaces `$(command)` with the command's output. This is called command substitution. The date, user name and working directory can change each time you run the same saved script. The empty message leaves a blank line.

Save with Ctrl+O, press Enter to confirm the filename, and exit with Ctrl+X. At this point the file exists and contains valid shell commands, but it is not necessarily a program the operating system is allowed to execute directly. New files are often created as readable and writable data, not as runnable programs, and that default is a security feature.

Predict what will happen if you run the newly saved script before changing its permissions. Then try it and compare the result with your prediction.

```bash
./my-first-script.sh
```

<details>
<summary>Check your prediction</summary>

A newly saved practice script can lack execute permission. If execution fails with an access error, inspect the mode with `ls -l` before changing anything. Other access restrictions can produce the same error.

</details>

Inspect the mode of your owned practice script. In the first group of three permission characters after the file type, look for execute permission. If it is missing, `chmod u+x` adds execute permission for the owner.

```bash
ls -l my-first-script.sh
chmod u+x my-first-script.sh
ls -l my-first-script.sh
```

Compare the permission string at the start of each listing. In this example the owner's triplet gains an execute bit. The group and other triplets stay the same.

```text
Before: -rw-r--r--
After:  -rwxr--r--
```

Run the script again from the current directory. With `./`, you name a file in that directory. A bare command name instead goes through Bash's command lookup, which searches the directories in `PATH` when the name is neither a function nor a builtin.

```bash
./my-first-script.sh
```

Expected output:

```text
Welcome to the kitchen!
Today's date is: Mon Mar 23 14:30:00 UTC 2026
You are logged in as: yourname
Your current directory is: /home/yourname/kubedojo-editing

Great job, chef! Your first script works!
```

The exact date, username, and workspace path will vary. If execute permission is present but "Permission denied" persists, stop and ask your instructor or administrator to check path access or a filesystem mounted with execution disabled (`noexec`); repeating `chmod` does not fix those causes. The [Linux execve error list](https://man7.org/linux/man-pages/man2/execve.2.html) distinguishes these access failures. If Bash reports a syntax error, reopen the file with `nano` and inspect the reported line. For an unterminated quote, Bash can report the end of the file; look upward for a quote without a match. That is a different layer from permission to start the script.

This small debugging sequence is the beginning of a useful diagnostic habit. First ask whether the file can be executed at all. Then ask whether the selected interpreter can parse it. Then ask whether the commands inside do what you intended. Those are different layers, and separating them prevents the frustrating habit of changing random lines without knowing which layer failed.

When you pass the script to Bash, Bash needs read access to it. Direct execution also needs execute permission and an interpreter. Use the direct form here to practise diagnosing access failures before you debug the script itself.

## Choose a viewer or editor

| Need | Tool | Reason |
|------|------|--------|
| Read a short file | `cat` | Print its contents to the terminal. |
| Read the start or end of a long file | `head` or `tail` | Show just the part you need. |
| Browse a long file | `less` | Move through the text one screen at a time. |
| Change a few lines in the terminal | `nano` | Follow the visible save and exit shortcuts. |
| Make a complex edit with commands you already know | `vim` | Use motions and commands once you know its modes. |

When you are unsure of the file type, pass the filename to `file`. A plain text note might be identified as ASCII text, while a compiled program might be identified as an ELF executable. Edit plain text in this lesson.

After a configuration edit, check the text you saved. For formats such as YAML, a later validation step checks whether the program can read the indentation and other syntax correctly.

## Patterns & Anti-Patterns

Make one meaningful change, save it, exit, and verify the saved file before moving on. This gives you a checkpoint when something goes wrong.

The matching anti-pattern is treating successful editing as proof of correct behavior. Saving a file proves only that bytes were written to disk. It does not prove that a service can parse the file, that a script has permission to run, or that the commands inside the script are correct. That is why every edit should be followed by the smallest verification command that checks the next layer of meaning.

| Situation | Use This Pattern | Avoid This Anti-Pattern |
|-----------|------------------|--------------------------|
| Checking an edit | Read the saved file before using it | Assuming a visible edit was already written to disk |
| Checking a script | Run it and check the result after it saves | Treating a successful save as proof the script works |

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Forgetting to save before exiting | Beginners expect autosave, but `nano` writes only when told to write out | Press Ctrl+O and Enter before Ctrl+X, or answer `Y` carefully when prompted |
| Typing `^O` literally into the file | The caret notation looks like two printable characters if you have not seen terminal shortcuts before | Hold Ctrl and press O; do not type the caret character |
| Assuming `.sh` makes a script executable | File extensions are human conventions, while execute permission is a filesystem mode | Check the shebang and `ls -l`; add a missing owner execute bit and investigate access errors that persist |

## Quiz

<details>
<summary>Your teammate says they saved <code>hello.txt</code>, but <code>cat hello.txt</code> still shows the old version. What should you check first, and why?</summary>

Start by checking whether they actually used Ctrl+O and confirmed the filename before exiting. `nano` can hold unsaved changes in its buffer, and closing or discarding that buffer leaves the file on disk unchanged. If they did save, check `pwd` to confirm they edited and viewed the same directory. The key diagnosis is to separate editor memory, saved file content, and current working directory.

</details>

<details>
<summary>You are editing a crucial configuration file and the nano menu says <code>^O Write Out</code>. You type the characters <code>^O</code> into the file. What went wrong?</summary>

The caret notation represents the Ctrl key, not text that should be typed literally. The correct action is to hold Ctrl and press O at the same time, then press Enter to confirm the filename. Terminal programs often use this notation because it is compact and works in text interfaces. Typing the characters added content to the buffer, so you should remove those characters before saving.

</details>

<details>
<summary>You wrote <code>backup.sh</code>, ran <code>./backup.sh</code>, and received <code>Permission denied</code>. What layer failed, and what is the focused fix?</summary>

The message identifies an access failure. Inspect the mode with `ls -l`. If this is your practice script and the owner's execute bit is missing, use `chmod u+x` with the script's filename and retry. If permission is already present or the failure persists, check the access restrictions described in [Write Your First Script](#write-your-first-script). If Bash then reports an unmatched quote at the end of the file, work back from the reported line to find the start of the unclosed string.

</details>

<details>
<summary>A script starts with <code>echo "Starting backup"</code> and no shebang. It runs with <code>bash backup.sh</code>. How can you make the intended interpreter explicit when running <code>./backup.sh</code>?</summary>

Add `#!/bin/bash` as the first line. Running `bash backup.sh` chooses Bash explicitly. Without a shebang, direct execution may depend on the launcher: Bash can interpret an unrecognized executable file itself, while other launchers may fail. On this Linux training host, the shebang specifies the interpreter for direct execution. After editing, save, verify the first line, and make sure execute permission is present.

</details>

<details>
<summary>You need to make a small terminal edit and have not learned Vim's modes. Would you choose nano or Vim for this lesson, and why?</summary>

Choose nano for this lesson: its visible shortcuts guide saving and exiting, and typing enters text. Vim uses modes, so typing can issue commands instead of inserting text.

</details>

<details>
<summary>You need to read a short service note and then find the latest entry at the end of a long log. Which viewer fits each check?</summary>

Use `cat` for the whole note and `tail` for the end of the log. If you also need to browse earlier parts of the log, use `less`.

</details>

<details>
<summary>You moved lines around with Ctrl+K and Ctrl+U, saved, and now a script prints messages in the wrong order. How should you debug it?</summary>

Reopen the script with `nano` and read the surrounding lines in order, not just the line you remember moving. Cut-and-paste operations can move more than one line if you pressed Ctrl+K repeatedly, so the final arrangement matters. After correcting the order, save and run the script again. This is a content problem rather than a permission problem if the script already starts and prints output.

</details>

<details>
<summary>You are about to edit a practice service configuration on a remote host, but the hostname in your prompt looks unfamiliar. What do you check before editing?</summary>

Run `hostname` to confirm which machine you are connected to, and run `pwd` to confirm the current directory. Those checks are quick and prevent a common remote-work mistake: changing a file successfully, but on the wrong host or in the wrong directory. After editing, verify the saved file with a viewer such as `cat` when the file is short. Safe terminal work depends on confirming context before and after the edit.

</details>

## Hands-On Exercise: Kitchen Memo Board

The kitchen needs an updated memo and a script that prints it at the start of a shift. Create, edit and verify both. Then diagnose a script that cannot run.

Start in a directory you control. Run the lines one at a time and stop if any fails. If the practice directory's name already exists, choose an unused name and use it in both of the first two commands. Inspect the location and entries before you open a practice file.

```bash
mkdir kubedojo-memo-board
cd kubedojo-memo-board
pwd
ls -a
```

Use nano for the editor steps. If you are replaying only the shell checks, use the Ubuntu shell alternatives in each part. A *here-document* passes the lines between its delimiters to cat, and redirection saves them to the named file. Quoting the opening delimiter keeps dollar signs in the text, so Bash expands them later when the saved script runs.

### Part 1: Create and edit a memo

```bash
nano kitchen-memo.txt
```

Type these five lines in nano.

```text
=== KITCHEN MEMO BOARD ===
1. Morning prep starts at 6 AM
2. New menu items arriving Thursday
3. Remember: clean as you go
4. Staff meeting at 3 PM Friday
```

<details>
<summary>Shell replay for the initial memo</summary>

```bash
cat > kitchen-memo.txt <<'MEMO'
=== KITCHEN MEMO BOARD ===
1. Morning prep starts at 6 AM
2. New menu items arriving Thursday
3. Remember: clean as you go
4. Staff meeting at 3 PM Friday
MEMO
```

</details>

Save, exit and verify your work with `cat`.

```bash
cat kitchen-memo.txt
```

You should see all five lines printed exactly as you typed them:

```text
=== KITCHEN MEMO BOARD ===
1. Morning prep starts at 6 AM
2. New menu items arriving Thursday
3. Remember: clean as you go
4. Staff meeting at 3 PM Friday
```

### Part 2: Edit the memo

First, choose a viewer that shows the last two lines of the memo. Check that the reminder and meeting are there. Reopen the memo in nano and add this line at the bottom.

```text
Chef says: great work today, team!
```

Move the new note so it appears immediately below the title. In nano, cut the note's line and use search to find the title. Move to the start of the line below the title before pasting. Save and exit. Check that all six lines are present and that the note appears second.

<details>
<summary>Shell replay for the edited memo</summary>

Use the viewer check and write the completed memo.

```bash
tail -n 2 kitchen-memo.txt
cat > kitchen-memo.txt <<'MEMO'
=== KITCHEN MEMO BOARD ===
Chef says: great work today, team!
1. Morning prep starts at 6 AM
2. New menu items arriving Thursday
3. Remember: clean as you go
4. Staff meeting at 3 PM Friday
MEMO
```

</details>

```bash
cat kitchen-memo.txt
```

### Part 3: Write a report script

Write a report script that prints a heading, the current date and user name, the updated memo and a listing of the workspace. Draft the command that prints the date before reading the example. Which part can stay fixed, and which part has to be evaluated on each run?

```bash
nano kitchen-report.sh
```

Enter your report in nano. If you get stuck, start with the command-substitution example from [Write Your First Script](#write-your-first-script).

<details>
<summary>One working report script</summary>

```text
#!/bin/bash

echo "=== Kitchen Status Report ==="
echo "Date: $(date)"
echo "Chef on duty: $(whoami)"
echo ""
echo "--- Memo Board Contents ---"
cat kitchen-memo.txt
echo ""
echo "--- Files in current directory ---"
ls
echo ""
echo "Report complete. Kitchen is running smoothly!"
```

</details>

<details>
<summary>Shell replay for the report script</summary>

```bash
cat > kitchen-report.sh <<'SCRIPT'
#!/bin/bash

echo "=== Kitchen Status Report ==="
echo "Date: $(date)"
echo "Chef on duty: $(whoami)"
echo ""
echo "--- Memo Board Contents ---"
cat kitchen-memo.txt
echo ""
echo "--- Files in current directory ---"
ls
echo ""
echo "Report complete. Kitchen is running smoothly!"
SCRIPT
```

</details>

Save and exit, then inspect the saved script and its permissions. If direct execution still fails after the owner has execute permission, use the access checks in [Write Your First Script](#write-your-first-script).

```bash
cat kitchen-report.sh
ls -l kitchen-report.sh
chmod u+x kitchen-report.sh
```

Run the saved script from the memo directory.

```bash
./kitchen-report.sh
```

Your output should include the date, user, memo and file listing. The sample script produces this form:

```text
=== Kitchen Status Report ===
Date: Mon Mar 23 14:45:00 UTC 2026
Chef on duty: yourname

--- Memo Board Contents ---
=== KITCHEN MEMO BOARD ===
Chef says: great work today, team!
1. Morning prep starts at 6 AM
2. New menu items arriving Thursday
3. Remember: clean as you go
4. Staff meeting at 3 PM Friday

--- Files in current directory ---
kitchen-memo.txt    kitchen-report.sh

Report complete. Kitchen is running smoothly!
```

### Part 4: Diagnose and fix a broken script

Run the setup below to create a deliberately broken script. Start your diagnosis from what happens when you run it.

```bash
cat > broken-report.sh <<'SCRIPT'
#!/bin/bash

echo "=== Broken Kitchen Report ===
echo "Date: $(date)"
echo "Memo follows:"
cat kitchen-memo.txt
SCRIPT
```

Try to run the saved file. Use the error message to decide whether to inspect permissions, the syntax, or the commands in the script. Fix one layer at a time and run the script again. A successful run prints the heading, date and all six memo lines.

```bash
./broken-report.sh
```

<details>
<summary>Hint 1: the script cannot start</summary>

Check whether the script can start before looking for a problem in its contents.

</details>

<details>
<summary>Hint 2: Bash started and reported a syntax error</summary>

If Bash reaches the end of the file while looking for a matching quote, work back from the reported line. Find the first line where a quoted string begins without a matching closing quote.

</details>

<details>
<summary>Check your diagnosis</summary>

Inspect the mode after the access failure. Add the owner execute bit if it is missing. If access still fails, follow the access checks in [Write Your First Script](#write-your-first-script).

```bash
ls -l broken-report.sh
chmod u+x broken-report.sh
./broken-report.sh
```

When you run the script again, Bash can start. The error now names the script and says there was an unexpected end of file. Add the missing closing quote at the end of the first echo line in nano, save and exit.

<details>
<summary>Shell replay for the repaired line</summary>

This command adds the closing quote on line three.

```bash
sed -i '3s/$/"/' broken-report.sh
```

</details>

Read the saved file and check the repaired line.

```bash
cat broken-report.sh
```

Run the script again. Look for the heading, a date, the memo label and the six memo lines in that order.

```bash
./broken-report.sh
```

</details>

### Apply the workflow to a new file

A teammate reports that a service stopped after an edit. You have a short configuration file and a long log. You need the latest log entries, then you need to fix one known setting in the configuration. Choose a tool for each step and name the check you would make before asking the service to read the saved configuration.

<details>
<summary>Check your tool choices and verification</summary>

Use a viewer for the end of the log. Open the configuration in nano only once you know what to change. Check the saved file and run the service's configuration check if it provides one. The saved text shows what you wrote. The configuration check tests whether the service accepts its syntax.

</details>

### Success criteria

- [ ] You created the memo, verified it, reopened it and checked that the new note appears directly below the title.
- [ ] You wrote `kitchen-report.sh` with a valid `#!/bin/bash` shebang.
- [ ] You checked the script's mode and added the owner execute bit before running it directly.
- [ ] You diagnosed any error by separating directory, save, permission, and script-content problems.
- [ ] You used the errors from `broken-report.sh` to distinguish an access failure from a syntax failure.
- [ ] You repaired those two problems and verified the corrected output by running the script directly.

### Part 5: Clean up

Cleanup is optional. Remove only the training files you created in this run's exclusive workspace. First run `pwd` and `ls -l`, then stop and check that the path and every named file belong to this lesson. If you changed directories, lost track of ownership, or see unexpected entries, do not run `rm`. Read its filenames carefully: it removes files without sending them to a graphical trash folder. Omit any file you did not create; never substitute a wildcard or a recursive removal command.

```bash
pwd
ls -l
```

Only after that check, remove the known disposable files; leave the workspace directory itself in place:

```bash
rm kitchen-memo.txt kitchen-report.sh broken-report.sh
```

## Sources

- [Debian bookworm: GNU nano 7.2 manual page](https://manpages.debian.org/bookworm/nano/nano.1.en.html)
- [Debian bookworm: nano editor functions and settings](https://manpages.debian.org/bookworm/nano/nanorc.5.en.html)
- [Vim Reference Manual: Introduction](https://raw.githubusercontent.com/vim/vim/master/runtime/doc/intro.txt)
- [Bash Reference Manual: Shell Scripts](https://www.gnu.org/software/bash/manual/bash.html#Shell-Scripts)
- [Bash Reference Manual: Command Substitution](https://www.gnu.org/software/bash/manual/bash.html#Command-Substitution)
- [GNU Coreutils manual: cat invocation](https://www.gnu.org/software/coreutils/manual/html_node/cat-invocation.html)
- Debian bookworm manuals: [head](https://manpages.debian.org/bookworm/coreutils/head.1.en.html) and [tail](https://manpages.debian.org/bookworm/coreutils/tail.1.en.html)
- Debian bookworm manuals: [less](https://manpages.debian.org/bookworm/less/less.1.en.html) and [file](https://manpages.debian.org/bookworm/file/file.1.en.html)
- [GNU Coreutils manual: chmod invocation](https://www.gnu.org/software/coreutils/manual/html_node/chmod-invocation.html)
- [Ubuntu manual page: chmod examples](https://manpages.ubuntu.com/manpages/tenacious/man1/chmod.1.html)
- [The Open Group: chmod](https://pubs.opengroup.org/onlinepubs/9699919799/utilities/chmod.html)
- [Linux man-pages: execve](https://man7.org/linux/man-pages/man2/execve.2.html)

## Next Module

[Module 0.6: Git Basics](../module-0.6-git-basics/) teaches you to track edits over time with version control, which is the next step after you can create, change, and verify files from the terminal.
