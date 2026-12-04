---
title: "Module 0.4: Files and Directories"
slug: prerequisites/zero-to-terminal/module-0.4-files-and-directories
revision_pending: false
sidebar:
  order: 5
---
> **Complexity**: `[MEDIUM]` - Long-form foundational read for absolute beginners
>
> **Time to Complete**: 90–120 minutes (long-form beginner read + practice)
>
> **Prerequisites**: [Module 0.3: First Terminal Commands](../module-0.3-first-commands/) — You should be able to open a terminal, run commands such as `echo`, `pwd`, `mkdir`, and `touch`, and read their output. Module 0.3 builds on [Module 0.2: What is a Terminal?](../module-0.2-what-is-a-terminal/), so complete both before starting here.

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Navigate** absolute and relative paths and choose the safer form for a command, script, or troubleshooting session.
- **Read** files with `cat`, `head`, and `tail`, then select the command that fits the size and purpose of the file.
- **Interpret** file permissions from `ls -l` output and diagnose who can read, write, or enter a file or directory.
- **Find** hidden dotfiles and explain what a leading dot does and does not protect.

## Why This Module Matters

When a command reports a file path, you need to know where it starts, how to inspect the file, and whether your account can reach it. These skills apply to notes and project files as well as system logs.

Paths identify files and directories. For example, `tail -n 20 /var/log/syslog` asks for the last twenty lines of a file at an absolute path, if that file exists and you can read it.

Run the Bash blocks when the surrounding instructions ask you to try a command. Sample output and examples with system or example paths are labelled in the text.

## Files, Directories, and the Tree Under Every Command

A **file** is a named container for information stored on your computer. It can hold a grocery list, a shell script, a Kubernetes manifest, a photo, a database page, or a log entry written by a running service. The important beginner idea is that the name is not the whole identity of the file; a file also has contents, a location, ownership, permissions, and timestamps that tell the operating system how the file may be used.

If two directories contain a file named `sauce.txt`, the path tells you which one a command will use.

You will practise on small text files that you create in the walkthrough and exercise.

```text
/                          <-- Root directory
├── home/                  <-- Typical home directories on Linux
│   └── yourname/          <-- YOUR home directory
│       ├── Documents/
│       ├── Downloads/
│       ├── Desktop/
│       └── projects/
├── etc/                   <-- System configuration files
├── var/                   <-- Variable data (logs, databases)
├── tmp/                   <-- Temporary files
└── usr/                   <-- User programs and utilities
```

A **directory** contains entries for files and other directories. A graphical interface often calls it a folder; paths express the relationships between those entries.

The tree starts at `/`, called the root directory. Every absolute path begins there, even if the directory you use every day is much lower in the tree. Home directories commonly live under `/home/` on Linux and `/Users/` on macOS. System configuration often lives under `/etc/`, logs under `/var/log/`, and temporary files under `/tmp/`. For a Kubernetes example, kubeadm writes static Pod manifests under `/etc/kubernetes/manifests/`; `kubectl` uses `~/.kube/config` by default. These are illustrative locations, not directories you need to create for this lesson.

At the start of an unquoted path, Bash expands `~` to your home directory. For example, `~/.kube/config` can expand to `/home/amina/.kube/config` on Linux or `/Users/amina/.kube/config` on macOS. Inside double quotes, `"~/notes.txt"` keeps the `~` literal.

Pause and predict: if two users on the same Linux machine both read `~/.kube/config`, do they read the same file or different files?

<details>
<summary>Check your prediction</summary>

They usually read different files, because `~` expands separately for each user's shell session. One user's `~/.kube/config` might resolve to `/home/amina/.kube/config` while another's resolves to `/home/yourname/.kube/config`, even though both typed the identical command. That is why documentation uses `~` for personal configuration but uses absolute system paths, such as `/etc/kubernetes/manifests/`, for machine-wide configuration.

</details>

## Navigating Without Getting Lost

Recall the [Module 0.3 navigation commands](../module-0.3-first-commands/). `pwd` prints your working directory, `ls` lists its contents, and `cd` changes your location. `cd ..` goes to the parent. `cd -` returns to the previous working directory and prints that destination.

## Absolute and Relative Paths

A **path** is a written route to a file or directory. There are two kinds you will use constantly: absolute paths and relative paths. The difference is not academic; it decides whether a command works from anywhere or only from a particular starting directory.

An **absolute path** starts at `/`. If a guide gives you `/var/log/syslog`, the path identifies the same location from your home directory or a project directory. The file still needs to exist and be readable.

```text
/home/yourname/Documents/report.txt
```

A **relative path** starts from your working directory. Its starting point matters whenever you switch folders or run a command from a different terminal session.

```text
Documents/report.txt
```

Return home to compare two paths to the same destination. The absolute path names the whole route from `/`. The relative path starts in your home directory after `cd ~`. In a default Bash session started in `/tmp`, `cd Documents` would look for `/tmp/Documents`.

```bash
cd ~
pwd
```

Example output on Linux:

```text
/home/yourname
```

Example paths — adjust `yourname` and directory names to match your machine:

```text
cd /home/yourname/Documents
cd Documents
```

| Symbol | Meaning | Example |
|--------|---------|---------|
| `/` | Root directory at the start, or path separator between names | `/home/yourname` |
| `~` | Your home directory | `~/Documents` means `/home/yourname/Documents` on many Linux systems |
| `.` | Current directory, or "here" | `./script.sh` means `script.sh` in this directory |
| `..` | Parent directory, or "up one level" | `../Downloads` means go up, then into `Downloads` |

The `.` symbol identifies the current directory. `./script.sh` names a script in that directory explicitly. With a name such as `script.sh`, Bash looks in its configured list of command directories.

If you are in `/home/user/projects/app/src` and need `/home/user/projects/app/README.md`, the relative path `../README.md` goes to the parent directory and names `README.md`.

Example relative path (run only when your current directory is a child of the folder that contains `README.md`):

```text
cat ../README.md
```

Which approach would you choose here and why: an absolute path to `/home/user/projects/app/README.md`, or the relative path `../README.md`? Commit to an answer before opening the reveal.

<details>
<summary>Check your prediction</summary>

In an interactive project session, the relative path is usually faster and clearer. In an automation script that might run from several directories, the absolute path or a path derived from the script's own location is usually safer. The deciding question is whether the starting directory is stable and known, not which form looks shorter on the screen.

</details>

| Situation | Prefer | Why |
|-----------|--------|-----|
| Reading a known system log | Absolute path | The file has a stable machine-wide location |
| Moving inside one project tree | Relative path | Shorter commands reduce noise while context is clear |
| Writing a script for other users | Absolute or derived path | The script should not depend on the caller's current directory |
| Referring to personal configuration | `~` path | The path adapts to each user's home directory |
| Explaining a filesystem concept | Both forms | Comparing them builds the learner's mental map |

## Reading Files Without Flooding Your Terminal

Once you can point to a file, the next skill is choosing how to read it. The beginner temptation is to use one command for everything, but file-reading tools are shaped by file size and purpose. A short note, a long generated report, and a constantly growing log file deserve different commands.

`cat` displays the whole file. Its name comes from "concatenate" because it can join files together, but learners usually meet it first as a way to print a file to the terminal. It is excellent for small files where seeing the entire content is useful, such as a short note, a one-screen configuration snippet, or a tiny example manifest.

Example (create `notes.txt` first, or use any small file you already have):

```text
cat notes.txt
```

```text
This is my first note.
I wrote it in the terminal!
```

The tradeoff is that `cat` does not protect you from enormous output. If a log file has hundreds of thousands of lines, printing all of it can make your terminal hard to use and hide the recent lines you wanted. That is why experienced engineers ask a second question before reading: do I need the whole file, the beginning, or the end?

`head` shows the beginning of a file, ten lines by default. It is useful when the top of a file contains headers, metadata, comments, or the first entries in a report. You can change the number of lines with `-n`, which makes the command predictable and gentle even when the file is large.

```text
head long-file.txt
head -n 5 long-file.txt
```

`tail` shows the end of a file, also ten lines by default. For logs that append entries in time order, that is where the newest events appear.

```text
tail log-file.txt
tail -n 20 log-file.txt
```

Think about it: you need to check the last few lines of a log file that is 10,000 lines long. Would you use a command that shows the whole file, or one that shows just the end? Commit to an answer before opening the reveal.

<details>
<summary>Check your prediction</summary>

`tail` is designed for this situation because it lets you focus on the newest events without scrolling through everything that happened earlier. Printing all 10,000 lines with `cat` would bury the few recent lines you actually need and make your terminal hard to use in the process.

</details>

| Tool | Best For | Avoid When | Example Use |
|------|----------|------------|-------------|
| `cat` | Small files where the whole content matters | Large logs or generated output | Read a short note or tiny config file |
| `head` | File headers, first records, initial comments | Recent log errors near the bottom | Check the first lines of a CSV or report |
| `tail` | Recent log events and appended files | Understanding the full structure of a file | Inspect the newest system log lines |

Configuration and logs can contain sensitive data. Use the practice files below. For a real kubeconfig, `ls -l ~/.kube/config` can show the entry's permissions without printing any file contents.

## Creating Directories, Files, and Hidden Configuration

### Create Your Disposable Workspace First

Run the examples in Bash as an ordinary user. You can use a Linux terminal or the [Ubuntu playground](https://killercoda.com/playgrounds/scenario/ubuntu). If the playground starts as root and has an `ubuntu` account, switch with `su - ubuntu`. For every file-changing example below, use a new directory that you create solely for this lesson and keep under your exclusive control.

Run these commands **one line at a time**. Stop after any `mkdir` or `cd` error, before any file-writing command. If the name already exists, including as a symbolic link to another path, choose an unused name such as `kubedojo-practice-2` and substitute it in the walkthrough. Plain `mkdir` requires a new name. `mkdir -p` can accept a directory that is already there.

```bash
cd ~
mkdir kubedojo-practice
cd kubedojo-practice
pwd
ls -a
```

Continue only when `pwd` identifies the directory you just created and `ls -a` shows only `.` and `..`. Keep this terminal in the workspace through the examples and hands-on tasks. If you lose track of its ownership or contents, stop and create a new workspace using the same procedure; do not reuse an unfamiliar directory or delete it to make the instructions work.

```bash
mkdir recipes
```

```bash
mkdir -p recipes/italian/pasta
```

```bash
touch shopping-list.txt
```

Recall the [creation commands from Module 0.3](../module-0.3-first-commands/). Inside your own workspace, `mkdir -p` can create any missing parent directories. `touch` creates an empty file at a new path. For an existing file it normally updates access and modification times and leaves its contents intact.

Names beginning with a dot do not appear in a plain `ls` listing. In your owned workspace, create a disposable example, then compare the listings:

```bash
touch .practice-hidden
ls
```

```text
recipes    shopping-list.txt
```

```bash
ls -a
```

```text
.   ..   .practice-hidden   recipes   shopping-list.txt
```

Some tools use dot-prefixed names for configuration; `kubectl`'s default `~/.kube/config` is one example. You can recognize such paths without opening real credentials for this exercise.

Hidden does not mean secret. A dotfile is hidden from default directory listings, but any user with enough filesystem permission can still read it. This distinction matters for files such as `.env`, `.ssh/config`, or `~/.kube/config`, because naming a file with a leading dot does not protect credentials. Protection comes from permissions, careful sharing, and not printing sensitive content where it does not belong.

Pause and predict: if plain `ls` does not show `.practice-hidden`, can you address it directly when you have permission?

<details>
<summary>Check your prediction</summary>

Yes, if the file exists and you have access: the leading dot affects the default listing, not the name used in the path. Addressing the file directly does not depend on whether plain `ls` displayed it.

Try `ls -l .practice-hidden` in your workspace to inspect the entry directly.

</details>

## Reading Permission Strings from `ls -l`

Find the entry type, the owner and the group before deciding what your account can do. The two example rows below are entries from a longer `ls -l` listing, which can begin with a `total` line. In each entry, the account name after the link count is the owner, and the next name is the group.

```text
drwxr-x---  2 amina recipe-team 4096 Mar 23 10:00 recipes
-rw-r-----  1 amina recipe-team  220 Mar 23 08:30 notes.txt
```

The first character tells you the type. `d` means directory, `-` means regular file, and `l` means symbolic link. The next nine characters give three permission sets in order: owner, group, and others. For the ordinary permission check, use a single set. If you own the entry, use the owner bits. Otherwise, use the group bits if you belong to the entry's group. All other accounts use the others bits.

For example, `id` might print `uid=1001(sam) gid=1001(sam) groups=1001(sam),1200(recipe-team)`. Sam belongs to `recipe-team` and Amina owns both entries. Sam uses the middle three bits. Those bits allow Sam to enter `recipes` and read `notes.txt` when the path's parent directories are also traversable. They do not allow Sam to write to the file.

```text
-  rw-  r--  r--
|  |    |    |
|  |    |    └── Others (everyone else) permissions
|  |    └── Group permissions
|  └── Owner account permissions
└── File type (- = file, d = directory)
```

| Letter | Permission | For Files | For Directories |
|--------|-----------|-----------|-----------------|
| `r` | Read | Can see the contents | Can list what's inside |
| `w` | Write | Permits writing the contents | Works with `x` to permit adding or removing entries |
| `x` | Execute | Permits execution if the file is a runnable program | Permits finding a known name and traversing the directory |
| `-` | No permission | Cannot do that action | Cannot do that action |

Directory `r` lets you list names. Directory `x` lets you enter the directory or look up a name inside it. Opening a file requires `x` on every parent directory and `r` on the file for the ordinary permission check. Adding or removing names normally needs `w` and `x` on their containing directory.

Here are just the mode and name from a file entry:

```text
-rw-r--r--  notes.txt
```

In this example, the first `-` says `notes.txt` is a regular file. The owner segment `rw-` means the owner can read and write but not execute it as a program. The group segment `r--` means group members can read but not write. The others segment `r--` means everyone else with access to the path can also read it.

Here are the same fields from a directory entry:

```text
drwxr-xr-x  Desktop
```

In this directory example, `d` says the entry is a directory. The owner has `rwx`, so the owner can list it, add or remove entries, and enter it. Group and others have `r-x`, so they can list and enter it but cannot add or remove files there. This is a common shape for directories that should be visible but not writable by everyone.

| Permission String | Plain-English Reading | Common Interpretation |
|-------------------|-----------------------|-----------------------|
| `-rw-r--r--` | Owner can read and write; group and others can read | Normal non-secret text file |
| `-rw-------` | Owner can read and write; group and others have no ordinary access permissions | Sensitive personal file |
| `drwxr-xr-x` | Owner controls directory; others can list and enter | Common user-visible directory |
| `drwx------` | Owner alone can list, write, and enter | Private directory such as some key stores |
| `-rwxr-xr-x` | Owner can run and edit; others can run and read | Executable script or program |

These examples assume ordinary permission checks. On a shared machine, an administrator can help explain other controls that affect access.

```bash
ls -l shopping-list.txt
ls -ld recipes
```

The `-d` option in the second command is worth noticing. Without it, `ls -l recipes` lists the contents of the `recipes` directory. With `-d`, it lists the directory entry itself, including permissions on the directory. When diagnosing why you cannot enter or write to a directory, `ls -ld` is often the clearer command.

## Worked Example: Trace the Path Before You Touch the File

Before running a command, identify its starting directory, target, and effect. This matters particularly when it creates or replaces a file.

From the walkthrough workspace, check your location before adding a `desserts` directory under the existing `recipes` directory. The relative path starts in your workspace. If you type the workspace name again at the start of the path, you can create a second tree inside the first. Stop on any error before writing the recipe.

```bash
pwd
mkdir -p recipes/desserts
```

```bash
touch recipes/desserts/tiramisu.txt
```

With Bash's default redirection settings, `>` creates the target or replaces its contents; a customized shell may instead refuse an overwrite. Here, `echo 'Ingredients: coffee, mascarpone, ladyfingers, cocoa' > recipes/desserts/tiramisu.txt` replaces only your disposable recipe. On a real configuration file, the same redirect can destroy settings, so check the destination before running it.

```bash
echo 'Ingredients: coffee, mascarpone, ladyfingers, cocoa' > recipes/desserts/tiramisu.txt
```

Pause and predict: if `tiramisu.txt` already contains three lines and you run the redirect command above, how many ingredient lines will remain afterward? Commit to a number before opening the reveal.

<details>
<summary>Check your prediction</summary>

Exactly one line remains, because `>` replaces the file's entire content with the command's output. The three previous lines are gone the moment the redirect runs, no matter how much work went into them. Later terminal modules will introduce append redirection and editors, but the safe habit begins here: know whether a command reads, creates, replaces, or only changes metadata before you press Enter.

</details>

Before running a command, ask what it will change. Use `pwd` and `ls` to confirm your starting directory and intended destination before a write.

| Command | Main Effect | Risk Level for Beginner Practice |
|---------|-------------|----------------------------------|
| `pwd` | Reads current working directory | Very low because it changes nothing |
| `ls` | Reads directory entries | Very low because it changes nothing |
| `cd` | Changes shell location | Low because it does not edit files |
| `cat` | Prints file contents | Low, but be careful with secrets |
| `head` | Prints the beginning of a file | Low, with the same secret caution |
| `tail` | Prints the end of a file | Low, especially useful for logs |
| `mkdir -p` | Creates missing directories | Moderate because it changes the tree |
| `touch` | Creates an empty file or updates timestamp | Moderate because it changes metadata |
| `>` | Redirects output, replacing existing contents under Bash's default settings | High because it can destroy existing content |

### Check a path one component at a time

For `recipes/desserts/tiramisu.txt`, check your starting directory with `pwd`. List `recipes`, then `recipes/desserts`, then read the file you just wrote. If a listing fails, stop and inspect that path component before going further.

```bash
pwd
ls recipes
ls recipes/desserts
cat recipes/desserts/tiramisu.txt
```

`No such file or directory` can mean a missing parent or filename. For `Permission denied`, use `ls -ld` on each parent you can reach and `ls -l` on the file when you can reach it. Compare the parent directories' execute bits and the final file's read bit for your permission class.

## Did You Know?

Some Linux paths expose system interfaces. `/dev/null` is a device special file and `/proc` is a filesystem that presents process and system information. Ordinary file paths use the same path rules, though the entry type and the way you read it can differ.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Trying to `cd` into a regular file | The path exists, so the beginner assumes it can be entered like a folder | Use `cat`, `head`, or `tail` for files; use `cd` only for directories |
| Forgetting the space between command and path | The shell reads the joined text as one word | Put a space before the argument, as in `cd Documents` |
| Using backslashes `\` between directory names | Bash treats an unquoted backslash as an escape | Use forward slashes, as in `/home/you/Documents` |
| Creating a file when a program expects a directory | `touch` and `mkdir` both create names, but the resulting object type differs | Use `mkdir` for containers and `touch` for empty files, then confirm with `ls -l` |
| Getting lost in nested directories | Relative paths stop matching the learner's mental model | Run `pwd`, list nearby files with `ls`, or return home with `cd ~` before continuing |
| Missing a hidden configuration file | Plain `ls` intentionally hides names that start with a dot | Run `ls -a` or address the file directly, such as `cat ~/.bashrc` |
| Printing a huge log with `cat` | `cat` is remembered as the file-reading command, so it gets used for every file size | Use `tail -n 20` for recent log entries or `head -n 20` for the beginning |
| Misreading directory execute permission | The letter `x` sounds like "run," which is confusing for directories | Remember that `x` on a directory means you can enter or traverse it |

## Quiz

<details>
<summary>Question 1: From the same directory, <code>ls ~/notes.txt</code> finds your note and <code>ls &quot;~/notes.txt&quot;</code> reports a missing file. What changed?</summary>

Bash expands the first path to a name under your home directory. The double quotes in the second command keep `~` literal. The second command therefore looks for a directory named `~` in your working directory.

</details>

<details>
<summary>Question 2: You have two projects, each with a <code>config</code> directory. You need to inspect only the second project's configuration. Why can <code>ls config</code> appear to work while showing the wrong files? How can the command name the second project regardless of your location?</summary>

From either project, `ls config` can succeed because both have that name. Check your working directory with `pwd`. For a command that should work from either project, give `ls` the absolute path to the second project's `config` directory.

</details>

<details>
<summary>Question 3: Your teammate needs to confirm whether a known <code>.env</code> file exists and who owns it during a screen share. Which command would you use to show just those details?</summary>

From the project directory, `ls -ld .env` reports the owner of the named entry without displaying its contents. A leading dot only affects default name listings.

</details>

<details>
<summary>Question 4: A file is owned by Amina and belongs to <code>recipe-team</code>. Its mode is <code>-r--rw----</code>. Amina also belongs to <code>recipe-team</code>. Under the ordinary permission check, can Amina write the file?</summary>

Amina owns the file, so the first triplet `r--` applies. It grants read access only. The middle triplet applies to non-owners who belong to `recipe-team`.

</details>

<details>
<summary>Question 5: A report has thousands of rows. The instructions describe its columns in the first two lines. Which command displays the column notes with the least output?</summary>

Use `head -n 2` with the report's path. It reads the requested lines from the beginning. `tail -n 2` would show the end, and `cat` would print the whole report.

</details>

<details>
<summary>Question 6: A directory has mode <code>drwxr-----</code>. You belong to its group and another account owns it. You can list the entry names. Why does opening a known file inside it still fail under the ordinary permission check?</summary>

Your `r--` group bits allow listing names. Looking up the file requires `x` on the directory. Use `ls -ld` on the directory itself to check those bits.

</details>

## Hands-On Exercise: Building Your First Directory Structure

You are preparing a small recipe directory to share. Build it in a fresh workspace, then use its files to check a handoff note that lists the first and last recipes. Try each task before opening its solution.

### Setup

Start here in Bash as an ordinary user, even if you skipped the examples. Create a fresh `kubedojo-recipes` directory in your home. Use the same one-line-at-a-time rule as the [walkthrough setup](#create-your-disposable-workspace-first). If any line fails, stop. If the name already exists, choose an unused name for your own workspace and use it in the remaining instructions.

```bash
cd ~
mkdir kubedojo-recipes
cd kubedojo-recipes
pwd
ls -a
```

Continue after `pwd` shows the directory you just created and `ls -a` shows only `.` and `..`.

### Tasks

1. **Create the project directories.** Start with the empty workspace. How can you create `recipes/appetizers`, `recipes/main-courses` and `recipes/desserts` when their common parent is missing?

<details>
<summary>Solution notes for task 1</summary>

```bash
mkdir -p recipes/appetizers
mkdir -p recipes/main-courses
mkdir -p recipes/desserts
ls recipes
```

The first command also creates `recipes`. All three categories should appear when you list `recipes`.

</details>

2. **Check a hidden draft.** In your workspace, create an empty file called `.draft-menu`. Predict which of `ls` and `ls -a` will show its name.

<details>
<summary>Solution notes for task 2</summary>

```bash
pwd
touch .draft-menu
ls
ls -a
```

The `pwd` output should identify your workspace before you create the draft. Plain `ls` shows `recipes`. The `-a` listing also shows `.draft-menu` because it includes names that start with a dot.

</details>

3. **Place one empty recipe file in each category.** Put `bruschetta.txt` in appetizers, `pasta-carbonara.txt` in main courses, and `tiramisu.txt` in desserts. Use paths relative to your workspace.

<details>
<summary>Solution notes for task 3</summary>

```bash
touch recipes/appetizers/bruschetta.txt
touch recipes/main-courses/pasta-carbonara.txt
touch recipes/desserts/tiramisu.txt
```

Each path is relative to your chosen workspace, which is why it starts with `recipes/` instead of `/home/...`. If one command fails with "No such file or directory," inspect the directory names with `ls recipes` and check for a spelling mismatch.

</details>

4. **Write one ingredient line in each recipe.** Explain how you will send text to a file. Predict where the text would appear if you omitted the redirect.

<details>
<summary>Solution notes for task 4</summary>

```bash
echo 'Ingredients: bread, tomatoes, basil, olive oil' > recipes/appetizers/bruschetta.txt
echo 'Ingredients: pasta, eggs, pancetta, parmesan' > recipes/main-courses/pasta-carbonara.txt
echo 'Ingredients: coffee, mascarpone, ladyfingers, cocoa' > recipes/desserts/tiramisu.txt
```

With `>`, the shell directs `echo` output to the named file. Without the redirect, `echo` normally prints to your terminal.

</details>

5. **Check the handoff note.** Create `recipe-summary.txt` with the appetizer, main course, and dessert lines in that order. Choose one command to show all three lines and two commands to check just the first and last lines. If the note grew to thousands of lines and you needed only the newest entry at the end, which command would keep the output to one line? From your workspace, use `ls -a` before creating the summary. If that filename already exists, stop before writing.

<details>
<summary>Solution notes for task 5</summary>

```bash
ls -a
cat recipes/appetizers/bruschetta.txt recipes/main-courses/pasta-carbonara.txt recipes/desserts/tiramisu.txt > recipe-summary.txt
cat recipe-summary.txt
head -n 1 recipe-summary.txt
tail -n 1 recipe-summary.txt
```

The first `cat` combines the files in the given order. The second displays all three lines. `head -n 1` displays the bread line and `tail -n 1` displays the coffee line. As new lines accumulate, `tail -n 1` still prints a single line from the end.

</details>

6. **Inspect permissions on a file and a directory.** Find the owner of `bruschetta.txt` and the permission string on `recipes` itself. Which character identifies each entry's type? Use `id` to check which permission class applies to your account.

<details>
<summary>Solution notes for task 6</summary>

```bash
ls -l recipes/appetizers/bruschetta.txt
ls -ld recipes
id
```

The file entry begins with `-`. The directory entry begins with `d`. Compare the first account name after the link count with your account in `id`. If the names match, read the first triplet of permission bits. Use the other triplets to explain how access would differ for a non-owner.

</details>

7. **Recover your location.** From the workspace, enter `recipes/desserts`. Go up one level, then return to the previous directory without typing its name again. Predict what each `pwd` will print.

<details>
<summary>Solution notes for task 7</summary>

```bash
cd recipes/desserts
pwd
cd ..
pwd
cd -
pwd
```

The first `pwd` prints the path to `recipes/desserts`. The second prints its parent, `recipes`. Both `cd -` and the final `pwd` print the path to `recipes/desserts`.

</details>

### Diagnostic Challenge: Three Failures, No Recipe

Use the path and permission checks to locate each failure. Write down what you would inspect and what result would explain each symptom before opening its solution.

**Symptom 1.** After task 7, `cat recipes/appetizers/bruschetta.txt` reports `No such file or directory`. Which directory did the command look for first, and where?

<details>
<summary>Hint for the missing path</summary>

Check your starting point before inspecting a filename.

</details>

<details>
<summary>Solution for symptom 1</summary>

```bash
pwd
ls
```

You are in `recipes/desserts`, where there is no subdirectory named `recipes`. To reach the appetizer file from here, first go up to `recipes` with `..`, then name `appetizers/bruschetta.txt`.

</details>

**Symptom 2.** A teammate at the project root ran `cd recipes/desserts/tiramisu.txt` and got `Not a directory`. Find the evidence that explains the failure.

<details>
<summary>Solution for symptom 2</summary>

```bash
ls -ld tiramisu.txt
```

From `desserts`, this checks the same entry. Its mode starts with `-`, so the target is a regular file. Your teammate can run `cd recipes/desserts` to enter the parent directory.

</details>

**Symptom 3.** In a hypothetical shared project, `cat recipes/bread.txt` returns `Permission denied`. What could you compare to decide which bits apply, and who can arrange access?

<details>
<summary>Hint for the access check</summary>

First compare the account and group names. Suppose `ls -l recipes/bread.txt` shows `-rw-r----- 1 amina recipe-team 46 Mar 23 08:30 recipes/bread.txt` and `id` shows `uid=1001(sam) gid=1001(sam) groups=1001(sam)`. Which permission set applies to Sam?

</details>

<details>
<summary>Solution for symptom 3</summary>

Sam uses the others bits `---`, which grant no read access. `ls -ld recipes` would also let Sam check the directory's execute bits. Ask the owner or an authorized administrator to arrange access.

</details>

**Transfer.** While still in `recipes/desserts`, read just the last line of `recipe-summary.txt` without changing directories. Write down what would break if you ran that same command from `recipes`. Try it from `desserts` before opening the solution.

<details>
<summary>Solution to the transfer task</summary>

```bash
tail -n 1 ../../recipe-summary.txt
cd ~
pwd
```

The first `..` reaches `recipes` and the second reaches the workspace. The output is the coffee ingredient line. From `recipes`, two `..` components would take you up to your home directory instead. The last two commands return you home and show your location.

</details>

### Success Criteria

You've completed this exercise when you can:

- [ ] Build the three-category recipe tree in your own workspace and verify its location.
- [ ] Choose a command for the whole summary, its first line, or its last line, and explain the choice if the summary grows.
- [ ] Find the hidden draft and explain what controls access to it.
- [ ] Identify the owner and group for a file and directory, then use `id` to explain whose permission bits apply.
- [ ] Diagnose a missing path component, a file used as a directory, or missing access by naming the evidence that distinguishes the failure.
- [ ] Read the last recipe line from `desserts` using a relative path, then return to your home directory.

### Finish Your Practice

You may keep your recipe files. For optional cleanup, follow the final workspace cleanup in [Module 0.3, Step 8](../module-0.3-first-commands/#step-8-clean-up). Use the exact name you created in this exercise in place of `kubedojo-first-commands`. Inspect the folder first and stop if its contents or ownership are unfamiliar. If you also did the walkthrough, it has its own separate folder and needs the same check.

## Sources

- [Linux open(2): access and file-creation errors](https://man7.org/linux/man-pages/man2/open.2.html)
- [Linux id(1): user and group information](https://man7.org/linux/man-pages/man1/id.1.html)
- [Linux symlink(7): symbolic links](https://man7.org/linux/man-pages/man7/symlink.7.html)
- [Bash manual: tilde expansion, command search and redirection](https://man7.org/linux/man-pages/man1/bash.1.html)
- [Linux unlink(2): directory access and removal restrictions](https://man7.org/linux/man-pages/man2/unlink.2.html)
- [Linux capabilities(7): privileged access checks](https://man7.org/linux/man-pages/man7/capabilities.7.html)
- [Linux proc(5): process and system information](https://man7.org/linux/man-pages/man5/proc.5.html)
- [POSIX ls: listings, hidden names and permission output](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/ls.html)
- [POSIX head: reading the beginning of a file](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/head.html)
- [POSIX tail: reading the end of a file](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/tail.html)
- [POSIX mkdir: directory creation](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/mkdir.html)
- [POSIX touch: creating files and changing timestamps](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/touch.html)
- [Linux null(4): device special files](https://man7.org/linux/man-pages/man4/null.4.html)
- [Linux inode(7): entry types and permission bits](https://man7.org/linux/man-pages/man7/inode.7.html)
- [kubectl config reference](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_config)
- [kubeadm implementation details](https://kubernetes.io/docs/reference/setup-tools/kubeadm/implementation-details/)
- [Apple: filesystem and home-directory locations](https://developer.apple.com/library/archive/documentation/FileManagement/Conceptual/FileSystemProgrammingGuide/FileSystemOverview/FileSystemOverview.html)
- [Linux path resolution: parent search and permission checks](https://man7.org/linux/man-pages/man7/path_resolution.7.html)
- [Logging Architecture](https://kubernetes.io/docs/concepts/cluster-administration/logging/)

## Next Module

**Next Module**: [Module 0.5: Editing Files](../module-0.5-editing-files/) — Learn how to put real content inside files using a terminal text editor.
