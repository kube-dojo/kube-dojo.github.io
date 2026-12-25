---
title: "Module 0.3: First Terminal Commands"
slug: prerequisites/zero-to-terminal/module-0.3-first-commands
revision_pending: false
sidebar:
  order: 4
lab:
  id: "prereq-0.3-first-commands"
  url: "https://killercoda.com/kubedojo/scenario/prereq-0.3-first-commands"
  duration: "20 min"
  difficulty: "beginner"
  environment: "ubuntu"
---
> **Complexity**: `[MEDIUM]` - Long-form practice module: follow along and type what you see
>
> **Time to Complete**: 80–100 minutes (read + Killercoda lab)
>
> **Prerequisites**: [Module 0.2: What is a Terminal?](../module-0.2-what-is-a-terminal/) — You should be able to open a terminal and type commands.

---

## What You'll Be Able to Do

After this module, you will be able to practice the following skills in a real terminal session and explain why each command is useful before you rely on it in later labs:

- **Navigate** directory paths with `pwd`, `ls`, and `cd`, then diagnose when a command ran in the wrong place
- **Create** folders and files with `mkdir`, `touch`, `cp`, and `mv`, then compare copy versus move behavior
- **Delete** files safely with `rm` by evaluating risk, confirming targets, and cleaning up only intended paths
- **Combine** command output with pipes and filters to inspect files without opening a graphical app

## Why This Module Matters

Hypothetical scenario: you are following a setup guide for a Kubernetes practice lab, and the guide tells you to create a configuration folder, copy a sample file, rename it, and remove the old version. Those relative paths depend on your current location. If you are in the wrong directory, a command may still succeed, but the file lands somewhere surprising, the copy is not where the next step expects it, or the cleanup command removes a path you meant to keep.

You will practice `pwd`, `ls`, `cd`, `mkdir`, `touch`, `cp`, `mv`, `rm`, and `clear`, then use pipes to connect commands. Check your location and targets before acting, and verify the results.

## Opening Your Terminal and Reading the Prompt

Before we run commands, open a terminal in the environment you are using for this course. On macOS, press `Cmd + Space`, type "Terminal", and press Enter, or open Terminal from Applications > Utilities. On Ubuntu Desktop, `Ctrl + Alt + T` opens a terminal. Other Linux desktops may use different shortcuts. On Windows, use the linked Ubuntu lab or a Linux shell such as Windows Subsystem for Linux for this lesson.

The commands and options in this lesson use a Unix-style shell and utilities, as in the Ubuntu lab. On Windows, use an appropriate Linux environment such as WSL for these examples; native PowerShell has different commands and option conventions. Do not assume that a similar-looking command has the same behavior in another shell.

**In the linked Ubuntu lab:** its task checks look for files in the `ubuntu` account's home when that account exists. If the terminal prompt starts with `root@`, run the following command before starting the lab tasks. It switches to the existing Ubuntu account; your prompt should then start with `ubuntu@`, and `pwd` should show `/home/ubuntu`. This setup step is specific to the linked lab; do not run it in your own local terminal.

```bash
su - ubuntu
pwd
```

The [lab's verifier](https://github.com/kube-dojo/kubedojo-labs/blob/fe6f47c3888ec1b7bc079781242d44e7f99e25ce/prereq-0.3-first-commands/step1/verify.sh) checks the account's home directory. A file created under `/root` will not satisfy that check when it expects `/home/ubuntu`, even if the file contains the right answer. Stay in the Ubuntu account for all three lab tasks. Complete those tasks after the in-page exercise.

When the shell is ready, it displays a prompt, often ending in `$` or `%`; the root account in the linked lab may use `#`. The prompt's contents depend on the shell and its configuration. Read it as an invitation to enter a command, rather than text that must exactly match the example below.

```
username@computername ~ $
```

A prompt may include a user name, computer name, or current directory, but its contents are configurable. In many Unix-style shells, `~` is shorthand for your home directory. Use the prompt as a clue and `pwd` to check the working directory before acting.

Notice that a terminal command is just text followed by Enter. Some commands have flags, which are small options such as `-l` or `-a` that change behavior, and some commands have arguments, which are the files or directories the command should act on. The pattern is not universal, but a useful beginner model is "command, options, target." When a command surprises you later, ask which part of that pattern you may have misread.

## Navigate Directory Paths with `pwd`, `ls`, and `cd`

Your computer organizes files in a tree structure, which means every file and folder has a location relative to a top-level root. A graphical file manager hides much of that structure behind windows and icons, but the terminal asks you to name locations directly. That may feel strict at first, yet the strictness is useful: once you can describe a location as a path, you can automate it, copy it into documentation, and run the same operation on a remote server where no graphical desktop exists.

This macOS-style example shows the relationship between root, home and a user's folders. Linux uses different top-level directory names; the path relationships are the part to follow here.

```
/ (the root -- the building itself)
├── Users/
│   └── yourname/          ← This is your "home directory"
│       ├── Desktop/
│       ├── Documents/
│       ├── Downloads/
│       └── Pictures/
├── Applications/
└── System/
```

In this building analogy, the root directory is the building, your home directory is your private office, and folders such as Desktop or Documents are rooms inside that office. The terminal always has a current working directory, which is the room where relative paths begin. If you say `Documents`, the shell interprets that relative to where you are now; if you say `/Users/yourname/Documents`, you are giving a full path from the building entrance.

The first command is `pwd`, which stands for print working directory. It answers "Where am I?" before you create, copy, move, or delete anything. For example, the wrong directory could lead you to edit the wrong copy of a configuration file.

```bash
pwd
```

The expected output is a full path to your current directory, and yours will differ because your user name and operating system are specific to your machine:

```
/Users/yourname
```

On Linux, the same idea often appears as `/home/yourname`, while a Windows PowerShell prompt may show a path like `C:\Users\yourname`. The exact spelling is less important than the habit: read the output as a location, not as decoration. If you expected to be inside a project folder and `pwd` says you are still in your home directory, stop and navigate before you create files.

The second command is `ls`, which lists what is in the current directory. It is the terminal equivalent of opening a drawer and looking inside. Plain `ls` gives you names, which is often enough when you are checking whether a folder or file exists. Because it acts on your current directory by default, it pairs naturally with `pwd`: first ask where you are, then ask what is there.

```bash
ls
```

Expected output will show the visible entries in your own home directory, so treat this as a shape example rather than text that must match exactly:

```
Desktop    Documents    Downloads    Music    Pictures
```

The long form, `ls -l`, shows more context, including permissions, ownership, size, and modification time. You do not need to understand every column yet, but you should notice that flags change the amount of information a command returns. The rightmost column is the name, and the date tells you when the item was last changed. During real troubleshooting, that date can be the clue that a configuration file changed shortly before a failure.

```bash
ls -l
```

The long-format output below is only a sample, but it shows the kind of metadata `ls -l` adds beside each name:

```
drwx------   4 yourname  staff   128 Mar 15 10:30 Desktop
drwx------   5 yourname  staff   160 Mar 20 09:15 Documents
drwx------  12 yourname  staff   384 Mar 22 14:45 Downloads
```

Before you run the next command in your home directory, predict what will differ from `ls -l`. Compare the entries and the amount of detail in both listings.

```bash
ls -la
```

<details>
<summary>Check your prediction</summary>

`ls -la` combines `-l` and `-a`. It keeps the long format and includes names starting with a dot (`.`). Look for entries such as `.bashrc` or `.zshrc`, which can control how your shell starts.
</details>

The third command is `cd`, which stands for change directory. It changes your current working directory, so every relative path after that begins from the new place. Nothing has been created or deleted by `cd`; only your location has changed. The example below uses a macOS-style `Documents` directory. In the Ubuntu lab, use the existing lowercase `documents` directory instead: names are case-sensitive there. If neither name appears in `ls`, choose an existing directory from that listing and substitute its name in this navigation example.

```bash
cd Documents
```

After changing directories, immediately check where you are so you connect the `cd` action with the path change it produced:

```bash
pwd
```

The output should now include the Documents directory at the end of the path, showing that your current working directory changed:

```
/Users/yourname/Documents
```

Use `cd` to move, `pwd` to verify, and `ls` to inspect. A relative file argument such as `notes.txt` is resolved from the current directory; check the path before using it in a later command.

### Going back up: `cd ..`

The special path `..` means "the parent directory", or the room that contains the current room. If `Documents` is inside your home directory, then `cd ..` moves you from Documents back to home. This is not a command-specific trick; `..` is a standard path component used across Unix-style systems. You will see it in terminal work, scripts, and documentation.

```bash
cd ..
```

```bash
pwd
```

The output should now be back at your home directory because `..` moved one level up from Documents rather than jumping somewhere unrelated:

```
/Users/yourname
```

### Going home: `cd ~`

The `~` symbol is a shortcut for your home directory in many Unix-style shells. No matter how deep you are in a project, `cd ~` returns you to the personal base directory for your account. This is useful when you feel lost, but it is also useful when instructions intentionally start from a known safe place. Many beginner labs begin with `cd ~` because it removes ambiguity before creating practice folders.

```bash
cd ~
```

### Going to a specific place: `cd /path/to/place`

An absolute path lets you navigate from the root of the file system without starting from your current directory. In the Ubuntu lab, `/tmp` provides an existing absolute path to try. On another system, choose an existing directory instead if this path is unavailable. Do not store important work in this practice location; follow your system's storage policy.

```bash
cd /tmp
```

```bash
pwd
```

The output should show the temporary directory, proving that an absolute path can jump directly to a location:

```
/tmp
```

Now return home so the next practice commands start from a familiar and relatively safe location that you can verify again:

```bash
cd ~
pwd
```

## Create Folders and Files with `mkdir`, `touch`, `cp`, and `mv`

Navigation tells you where commands will act, but useful work begins when you create and rearrange files. These commands are intentionally small. `mkdir` creates directories, `touch` creates an empty file when the file does not exist, `cp` creates another copy, and `mv` changes a file's name or location. The power comes from combining those small actions with precise paths.

The safest way to learn creation commands is to run them in a new practice area. Names with dashes are convenient because they avoid the quoting problems that spaces introduce. Spaces are allowed in file names, but they require care because the shell uses spaces to separate words.

### Create your disposable workspace

Return home, then create a dedicated directory for all file-changing practice below:

```bash
cd ~
```

```bash
mkdir kubedojo-first-commands
```

**Continue only if `mkdir` succeeds.** If it reports that the name already exists, or any other error, stop here. Do not reuse or delete that existing path, and do not add `-p` to bypass the error. Choose a different unused workspace name and substitute it consistently below. The [POSIX `mkdir` specification](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/mkdir.html) documents the `-p` option, which accepts existing directories.

Run commands one at a time in the fresh workspace. Before changing files, confirm your location and inspect the source and destination. Stop on an unexpected existing name, a symbolic link, or an unexpected error.

A symbolic link points to another path. To inspect an entry itself, use `ls -ld` followed by its name without a trailing slash. Check each existing directory along the practice path too. A link's listing starts with a lowercase `l` and shows `name -> target`.

After successful creation, enter that new directory and verify the location:

```bash
cd ~/kubedojo-first-commands
pwd
```

Continue only if `cd` succeeds and `pwd` shows the workspace you just created inside your home directory. Keep the walkthrough and exercise inside that workspace.

`mkdir` stands for make directory. A directory is a folder, and creating one does not move you into it automatically. This is a common beginner assumption: after `mkdir my-first-folder`, your current directory is still wherever it was before. Use `ls` to verify that the folder exists, and use `cd my-first-folder` only when you intentionally want to enter it.

```bash
mkdir my-first-folder
```

Check that the directory was created by listing the current directory and looking for the new name among the existing entries:

```bash
ls
```

You should see `my-first-folder` in the list. If it is missing, check `pwd` and investigate.

The `-p` flag makes `mkdir` create missing parent directories along a path. Without `-p`, `mkdir sample-cafe/kitchen/prep-area` fails if `sample-cafe` or `sample-cafe/kitchen` does not already exist. With `-p`, the command creates the whole chain as needed. The flag is popular in scripts because it makes setup commands repeatable: running the same command again does not fail simply because the directory already exists.

```bash
mkdir -p sample-cafe/kitchen/prep-area
```

This creates three folders nested inside each other, even though `sample-cafe` and `kitchen` did not exist yet. The word "parents" is a helpful memory aid: a child directory cannot exist unless its parent directories exist first. In project work, this pattern appears when you create paths such as `app/frontend/components` or `manifests/base/deployments` before adding files inside them.

`touch` creates an empty file if the named file does not exist. It also updates timestamps: if the file already exists, ordinary `touch` updates its access and modification times without replacing its contents. Here, use a new name so you have an empty file to copy, move, or delete without needing a text editor yet.

```bash
touch menu.txt
```

Check the current directory so you can see the empty file name appear beside the folders you already created:

```bash
ls
```

If `touch` succeeded on a new name, `menu.txt` appears in the listing as an empty file. If the name already existed, `touch` can update its timestamp; check your location and target before running it.

`cp` stands for copy, and it creates a duplicate while leaving the original in place. Before copying, check the destination: an existing file may be overwritten. A copy can provide a fallback, but only if you choose and verify a separate destination.

```bash
cp menu.txt menu-backup.txt
```

Now you have two files: the original and the copy, which is exactly the behavior you want when you need a fallback before experimenting.

```bash
ls
```

The output should include both file names, which proves that `cp` duplicated the original file rather than moving or renaming it:

```
menu-backup.txt    menu.txt    my-first-folder    sample-cafe
```

To copy a file into a folder, provide the source file and the destination directory. The trailing slash in `sample-cafe/` requires an existing directory in this example. Without the slash, `cp menu.txt sample-cafe` can create a file named `sample-cafe` if the directory is missing. Check that `sample-cafe/` has no `menu.txt` before copying.

```bash
cp menu.txt sample-cafe/
```

To copy an entire folder and its contents, use `-r`, which means recursive. Before this example, inspect `sample-cafe` and verify that `sample-cafe-copy` does not exist.

```bash
cp -r sample-cafe sample-cafe-copy
```

`mv` stands for move, but it also renames. This seems odd until you realize that a file's name is part of its path. Moving `menu-backup.txt` into `sample-cafe/` changes its path from `./menu-backup.txt` to `./sample-cafe/menu-backup.txt`. Renaming `menu.txt` to `daily-specials.txt` changes only the final path component.

When moving a file to another folder, read the source and destination before pressing Enter. Check that the destination directory contains no `menu-backup.txt`; an existing destination can be overwritten. Stop if it is present.

```bash
mv menu-backup.txt sample-cafe/
```

The file is no longer in the current directory because it has been moved into the `sample-cafe` folder. Unlike `cp`, the original does not stay behind. This is exactly what you want when reorganizing a project, but it is wrong when another tool still expects the original location to exist. When in doubt, copy first, inspect the result, and move only when you are sure there should be one file rather than two.

When renaming a file, the same source-then-destination pattern applies. First confirm that `daily-specials.txt` is absent; stop if that name already exists.

```bash
mv menu.txt daily-specials.txt
```

The file `menu.txt` now has the name `daily-specials.txt`.

## Delete and Clean Up Safely with `rm` and `clear`

Deletion is where terminal precision becomes most important. A graphical desktop can give you a safety net. On a Mac, for example, the Finder moves a deleted item to the Trash, and emptying the Trash normally shows a warning before items are permanently deleted, although that warning can be skipped once or turned off. The terminal's `rm` command is more direct. It removes file names immediately and usually has no built-in undo path for ordinary users. That does not mean you should fear it; it means you should build a confirmation routine before using it.

Consider how everyday graphical file deletion contrasts with a terminal command. Pause and predict: when you drag a file to the desktop Trash, where does that item go? What safety net does that graphical workflow provide compared to running `rm`?

<details>
<summary>Check your prediction</summary>

On a Mac, the Trash is a holding place: items you move there from your Mac remain until you empty the Trash, unless you set the Finder to empty it automatically, and you can put an item back before then. Items moved to the Trash from iCloud Drive are emptied automatically after 30 days. Ordinary `rm` removes the named file without sending it to the desktop Trash; do not rely on an Undo button or confirmation prompt. Check the target before running it.
</details>

`rm` stands for remove. It deletes a file at the path you provide, or in the current directory if you provide only a file name. Before you run it, use `pwd` to confirm where you are and `ls` to confirm the target name. If there is any doubt, stop. A few seconds of checking is cheaper than rebuilding work you removed from the wrong directory.

```bash
rm daily-specials.txt
```

After successful removal, that directory entry is gone. Ordinary `rm` provides no desktop Trash recovery workflow; check that you have a usable backup, copy or version-control record before removing something you may need again. A failed removal is different: read any error and verify the target rather than assuming it disappeared.

A practice file may be replaceable, while a report, certificate, or hand-edited configuration may not be. Choose a narrow target and verify it before a destructive operation.

One practical safety technique is to separate cleanup into two phases. First, inspect or move the target into a clearly named holding place, such as a temporary cleanup folder. Second, delete only after you are sure the contents are disposable. You will not always need that extra step, especially in small practice labs, but the pattern teaches a useful instinct: when the cost of being wrong is high, make the operation more reversible before you make it final.

To delete a folder and everything inside it, add `-r` for recursive behavior. This tells `rm` to walk the directory tree below the target and remove contained files and directories. The command is useful for cleaning up a practice folder, build output, or a temporary workspace. It is also one of the places where a typo can hurt, so inspect the target before pressing Enter.

```bash
rm -r sample-cafe-copy
```

The `-r` flag means "recursive", which is the same idea you saw with `cp -r`, but now the action is removal rather than copying. Be especially careful with commands copied from the internet that include `rm -rf`, where `-f` asks for forceful removal and suppresses many prompts. You do not need `-f` for this module. The safer beginner habit is to remove known practice directories by explicit name after listing their contents.

A dangerous example is shown below only so you recognize it. Do not run it. The [POSIX `rm` specification](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/rm.html) requires `rm` to refuse an operand that resolves to the root directory, and GNU `rm` normally refuses recursive removal of `/` because `--preserve-root` is the default, as the [GNU `rm` manual page](https://manpages.debian.org/bookworm/coreutils/rm.1.en.html) documents. This protection does not cover every other directory you might accidentally name, so it does not make careless deletion safe.

```text
rm -rf /
```

`clear` changes the terminal display rather than removing your files. Save any output you need before running it: the ncurses implementation can clear the scrollback buffer as well as the visible screen, depending on terminal capabilities. [Its manual](https://invisible-island.net/ncurses/man/clear.1.html) explains this behavior; scrolling back is not a reliable way to recover cleared output.

```bash
clear
```

After a successful `clear`, the screen is cleared and your practice files remain on disk. Screen output and shell command history are different things: history can recall commands, but it does not preserve all their output. In Bash's default Readline key bindings, `Ctrl + L` also clears the screen. Use display clearing for visual focus and file removal only for deliberate cleanup.

## Combine Commands with Pipes and Filters

Once single commands feel comfortable, pipes introduce the main reason terminal work scales so well. A pipe, written as `|`, sends the output of the command on the left into the command on the right. Instead of making one command do everything, Unix-style tools encourage small commands that do one job and pass text along. This is the assembly-line model: one station lists files, the next station trims the list, and another station searches for a pattern.

The first pipeline shows the first five lines of a directory listing:

```bash
ls | head -n 5
```

`ls` lists entries, but `head -n 5` keeps only the first five lines. This is useful when a directory has hundreds of files and you want a quick sample without flooding the screen. The left command does not need to know that `head` exists, and `head` does not need to know how `ls` found the names. The pipe connects them by text.

The second pipeline searches for a word inside a file. Earlier you removed `daily-specials.txt`; first list the workspace and confirm that this name is absent. Stop if it exists or if the earlier removal failed: the redirection below can overwrite an existing file. Only then create the sample:

```bash
echo "Wednesday: pasta with marinara" > daily-specials.txt
```

`echo` prints the text it is given. Here, `>` sends that output into the file instead of the screen, creating the file or replacing its contents if it already exists. The next command uses `cat` to show the file's contents.

```bash
cat daily-specials.txt | grep "pasta"
```

`cat` displays file contents, and `grep "pasta"` selects lines containing `pasta`. You can also use `grep` directly on a file; this example shows how one command's output becomes another's input.

The third pipeline finds a past command you typed, which is a practical way to recover a path or option from recent shell history:

```bash
history | grep "mkdir"
```

`history` shows shell history, and `grep "mkdir"` selects lines containing `mkdir`. This can help locate a command when you remember part of it; the entries available depend on the shell and its history settings. In zsh, plain `history` normally shows the last 16 entries; use `history 1 | grep "mkdir"` to search the available history from its first entry.

Before running your own pipeline, pause and predict: what text moves between the commands? Then change the search word in `history | grep "mkdir"` to `cd` or `rm`. If a filter prints nothing, inspect the unfiltered input before drawing a conclusion; it may simply have found no matching lines.

<details>
<summary>Check your prediction</summary>

The commands can run concurrently: the left command does not have to finish before the right starts reading. The pipe connects the left command's standard output to the right command's standard input. Here, `history` supplies the entries available to that shell; `grep` selects matching lines as it reads them.
</details>

## Quick Reference Card

Use this table as a reference while you practice. The kitchen analogy connects each command to an everyday action; the examples above explain the actual behavior and its limits.

| Command | What It Does | Kitchen Analogy |
|---------|-------------|-----------------|
| `pwd` | Shows where you are | "What room am I in?" |
| `ls` | Lists what's here | "What's on this shelf?" |
| `cd` | Moves to another place | "Walk to another room" |
| `mkdir` | Creates a new folder | "Build a new room" |
| `touch` | Creates an empty file | "Put a blank paper on the counter" |
| `cp` | Copies a file | "Photocopy this recipe" |
| `mv` | Moves or renames | "Move this to another shelf" or "relabel it" |
| `rm` | Removes the named file entry | "Remove this paper" (no desktop Trash) |
| `clear` | Cleans the screen | "Wipe the whiteboard" |

## When You'd Use This vs Alternatives

Use `pwd`, `ls`, and `cd` when your problem is orientation. They are the right tools when you need to confirm location, inspect a directory, or move to the correct workspace before acting. Use a graphical file manager instead when you need thumbnails, previews, or visual comparison. The tradeoff is speed versus visibility: terminal navigation is precise and scriptable, while a graphical browser shows context that may not fit neatly in text.

Use `mkdir`, `touch`, `cp`, and `mv` when your problem is controlled file organization. They are good when you can name the exact directory or file and want a repeatable action. Use an editor, integrated development environment, or file manager when you need to author content, compare documents visually, or drag files between applications. The tradeoff is that terminal commands are efficient after you know the target, but they are unforgiving when the target is vague.

Use `rm` only when your problem is deliberate cleanup and you have confirmed the target. If you are unsure whether a file matters, prefer moving it into a temporary holding directory, making a copy, or leaving it alone until you can inspect it. Use `clear` when your problem is visual clutter, not disk clutter.

Use pipes when your problem is too much output rather than too little output. A graphical search box can be comfortable for a single document, but a command pipeline can search command history, file listings, and tool output without opening separate windows. The tradeoff is that pipes require you to think about text flow: left command produces, right command filters. Once that model clicks, the terminal becomes less like a set of isolated commands and more like a small inspection language.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Using `rm` without checking first | The command is short, and beginners expect desktop-style Trash behavior | Run `pwd` and `ls` first, then remove only the exact target you meant to remove |
| Forgetting `-r` when copying or removing folders | Directories contain other entries, so the command needs permission to recurse | Use `cp -r folder newname` for directory copies and `rm -r folder` only after inspecting the folder |
| Creating names with unquoted spaces by accident | The shell treats spaces as separators between arguments | Use quotes such as `mkdir "my folder"` or prefer dashed names such as `mkdir my-folder` |
| Getting lost in the file system | `cd` changes context silently when it succeeds | Type `pwd` frequently, use `cd ~` to return home, and inspect with `ls` before acting |
| Confusing `cp` and `mv` during cleanup | Both commands take a source and a destination, but only one leaves the original behind | Use `cp` when you need a duplicate or fallback, and `mv` when there should be one final location |
| Assuming `mkdir` moves you into the new folder | Graphical tools often open a folder after creation, but `mkdir` only creates it | Run `cd folder-name` after `mkdir` if you want to enter the new directory |
| Treating empty output as always bad | Filters such as `grep` may return nothing when no lines match | Recheck the question you asked, try a broader pattern, or inspect the unfiltered command output |
| Typing commands wrong and getting frustrated | Everyone mistypes paths, flags, and file names, especially at speed | Use the up arrow to recall the previous command, edit carefully, and rerun only after reading it |

## Quiz

<details>
<summary>1. Your team runs <code>mkdir projects</code>, but the folder appears in a completely unexpected location. What should you have checked before creating it, and how do you diagnose the mistake afterward?</summary>

You should have run `pwd` before `mkdir` to confirm your current working directory. `mkdir projects` creates the folder relative to where the shell is standing, so a successful command can still create the folder in the wrong place. Afterward, run `pwd` to see where you are, then use `ls` in that location to confirm whether `projects` was created there. The fix is not to guess harder; it is to restore the navigation loop of `pwd`, `ls`, and `cd`.
</details>

<details>
<summary>2. You need a logo file to remain in <code>assets/</code> while another copy goes into <code>public/</code>, and later you need a config file relocated without leaving a duplicate. Which command fits each task, and why?</summary>

Use `cp` for the logo because the requirement explicitly needs two files: the original in `assets/` and a duplicate in `public/`. Use `mv` for the config file because the requirement says it should be relocated without leaving a duplicate behind. The important comparison is copy versus move behavior, not the spelling of the commands. If you choose `mv` for the logo, you break the original location; if you choose `cp` for the config, you may leave stale configuration behind.
</details>

<details>
<summary>3. You are cleaning old logs and accidentally type <code>rm production-db.sql</code> instead of <code>rm production.log</code>. What happens next, and what habit would have reduced the risk?</summary>

The terminal does not give you a normal desktop Undo button or Trash recovery path for `rm`. The file name is removed immediately, and ordinary users should assume recovery is unreliable unless a backup or version-control copy exists. The safer habit is to run `pwd` and `ls` first, read the target name slowly, and remove only the exact file you intended. For higher-risk cleanup, move files into a temporary holding directory first, then delete after verification.
</details>

<details>
<summary>4. You need to create <code>app/frontend/components/buttons/</code>, but none of the parent folders exist yet. You try plain <code>mkdir app/frontend/components/buttons/</code> and it fails. What command should you use, and why?</summary>

Use `mkdir -p app/frontend/components/buttons/`. Plain `mkdir` can create one directory only when its parent already exists, so it fails when `app`, `frontend`, or `components` is missing. The `-p` flag tells `mkdir` to create missing parent directories along the path. This is useful for repeatable setup because the same command can succeed even when part of the structure already exists.
</details>

<details>
<summary>5. You have been navigating through server logs and no longer know where you are, but you need to return to your main user folder before running a script. Which two commands restore your context?</summary>

First run `pwd` to print the current working directory and diagnose where the shell is standing. Then run `cd ~` to return to your home directory, which is a known base location for your user account. This pair works because it separates diagnosis from action: `pwd` tells you the current state, while `cd ~` changes it deliberately. After returning home, use `ls` if you need to confirm the script or project folder is present.
</details>

<details>
<summary>6. You run <code>history | grep "mkdir"</code> and nothing appears, even though the command itself did not show an error. How should you interpret that result?</summary>

Empty output from a pipeline often means the filter found no matching lines, not that the shell failed. In this case, `history` produced text, and `grep "mkdir"` kept only lines containing the word `mkdir`; if no such lines exist in the visible history, the final output is empty. To diagnose, run `history` by itself or search for a broader term such as `mk`. This question tests command output filtering, because pipes answer exactly the pattern you ask for.
</details>

<details>
<summary>7. You copied a practice directory with <code>cp -r restaurant restaurant-copy</code>, experimented in the copy, and now want to clean up only the duplicate. What should you inspect, and what removal command fits?</summary>

Confirm your location with `pwd`. Inspect the duplicate itself with `ls -ld restaurant-copy` and inspect its contents with `ls -laR restaurant-copy`. If the entry is a directory and you recognize the entire tree as your disposable copy, run `rm -r restaurant-copy`. The `-r` flag removes the directory and its contents.
</details>

## Hands-On Exercise: Build a Restaurant File Structure

You are setting up an imaginary restaurant. Use the fresh workspace you created in the walkthrough, or create it in Step 1. Check an existing path with `ls -ld` as shown in the walkthrough before changing it.

### Step 1: Return to your disposable workspace

If you completed the walkthrough, your workspace already exists, so skip the next block. If you chose a different name there, use it in place of `kubedojo-first-commands` in every command below. If you skipped the walkthrough, create the workspace now. The command below creates the walkthrough's `kubedojo-first-commands` directory in your home directory, because the shell replaces the leading `~` with your home directory. Continue only if `mkdir` succeeds. If it reports that the name already exists, follow the walkthrough's rule: choose a different unused name and use it in place of `kubedojo-first-commands` in every command below.

```bash
mkdir ~/kubedojo-first-commands
```

Check the entry with `ls -ld` before entering it and confirm the location with `pwd`.

```bash
ls -ld ~/kubedojo-first-commands
cd ~/kubedojo-first-commands
pwd
```

<details>
<summary>Solution notes</summary>

`pwd` should show your new `kubedojo-first-commands` directory. Stop if `cd` fails or the path differs.
</details>

### Step 2: Create the restaurant structure

Create `restaurant` with these subdirectories: `kitchen/prep-area`, `kitchen/cooking-stations`, `dining-room`, `storage/pantry`, and `storage/freezer`. Check that `restaurant` is absent before you start. Try building the layout before opening the solution.

<details>
<summary>Show one way to create the directories</summary>

```bash
mkdir -p restaurant/kitchen/prep-area
mkdir -p restaurant/kitchen/cooking-stations
mkdir -p restaurant/dining-room
mkdir -p restaurant/storage/pantry
mkdir -p restaurant/storage/freezer
```

`mkdir -p` creates any missing parent directories. The two kitchen paths share the same `kitchen` directory.
</details>

### Step 3: Create some files

```bash
touch restaurant/kitchen/prep-area/chopping-board.txt
touch restaurant/kitchen/cooking-stations/grill.txt
touch restaurant/kitchen/cooking-stations/oven.txt
touch restaurant/dining-room/table-1.txt
touch restaurant/dining-room/table-2.txt
touch restaurant/storage/pantry/flour.txt
touch restaurant/storage/pantry/sugar.txt
touch restaurant/storage/freezer/ice-cream.txt
```

<details>
<summary>Solution notes</summary>

These files are empty placeholders, but their paths prove that the directory structure exists. If one command fails, inspect the spelling of the parent directories with `ls restaurant` and `ls restaurant/kitchen` before rerunning the failed line.
</details>

### Step 4: Look at what you built

Predict which entries the last command will list from `restaurant/kitchen/cooking-stations/`. Then run the three listings to compare your prediction with the files you created.

```bash
ls restaurant/
ls restaurant/kitchen/
ls restaurant/kitchen/cooking-stations/
```

<details>
<summary>Check your prediction</summary>

The last listing should show these two names. If a name is missing, check the paths in the earlier `touch` commands.

```
grill.txt    oven.txt
```
</details>

### Step 5: Move some things around

Move `ice-cream.txt` from the freezer to the prep area. Before moving it, confirm the source exists and the prep area has no `ice-cream.txt`.

<details>
<summary>Show the move command</summary>

```bash
mv restaurant/storage/freezer/ice-cream.txt restaurant/kitchen/prep-area/
```
</details>

Before verifying the move, pause and predict what entries should now appear when you list `restaurant/kitchen/prep-area/`. Then run the listing to confirm that the destination directory contains both items:

```bash
ls restaurant/kitchen/prep-area/
```

<details>
<summary>Check the result</summary>

The prep area should contain both files.

```
chopping-board.txt    ice-cream.txt
```

The `mv` command changes the file's location, so `ice-cream.txt` should no longer be in `restaurant/storage/freezer/`. If you want to prove that, run `ls restaurant/storage/freezer/` and expect no output for that file.
</details>

### Step 6: Make a backup of the menu

Create an empty `restaurant/practice-menu.txt` and back it up as `restaurant/practice-menu-backup.txt`. Keep the original in place. Check that both names are absent before creating or copying either file.

<details>
<summary>Show the backup commands</summary>

```bash
touch restaurant/practice-menu.txt
cp restaurant/practice-menu.txt restaurant/practice-menu-backup.txt
ls restaurant/
```

This step uses `cp` because a backup should leave the original in place. The final `ls` should show both `practice-menu.txt` and `practice-menu-backup.txt` in the restaurant directory.
</details>

### Step 7: Diagnostic challenge: locate and relocate a misplaced file

A teammate tried to create `olive-oil.txt` in the pantry from `restaurant/kitchen/`. To reproduce the problem, first check that `olive-oil.txt` is absent from both directories. Run these commands one at a time.

```bash
cd ~/kubedojo-first-commands/restaurant/kitchen
touch storage/pantry/olive-oil.txt
```

Expect a missing-path error such as `No such file or directory`. If `cd` fails or `touch` succeeds or gives a different error, stop and inspect the workspace. After the expected error, create the file in the kitchen to set up the challenge.

```bash
touch olive-oil.txt
```

Diagnose why the first `touch` failed, then move the existing file into the pantry using `pwd`, `ls`, `cd` and `mv`. Verify that `olive-oil.txt` appears in the pantry and is gone from the kitchen. Try it first, then open a hint if you get stuck.

<details>
<summary>Hint 1: Find your starting point</summary>

A relative path starts where `pwd` says you are.
</details>

<details>
<summary>Hint 2: Locate storage</summary>

`kitchen` and `storage` share a parent directory. List that parent to see both.
</details>

<details>
<summary>Hint 3: Move up a level</summary>

Use `cd ..` to reach `restaurant`. From there, you can name paths into both subdirectories.
</details>

<details>
<summary>Solution & Diagnostic Walkthrough</summary>

Start by diagnosing where your shell is standing and listing what items exist in your current working directory:

```bash
pwd
ls
```

`pwd` reports `/home/yourname/kubedojo-first-commands/restaurant/kitchen` (or your platform equivalent), and `ls` displays `cooking-stations`, `olive-oil.txt`, and `prep-area`. This reveals that `touch olive-oil.txt` created the file inside the kitchen, because relative paths always execute against the active directory printed by `pwd`.

Next, examine why the teammate's relative command failed. Inside the workspace's `restaurant/kitchen/`, the relative path `storage/pantry/` fails because `kitchen` and `storage` are sibling folders inside `restaurant`. The shell searched below `kitchen` instead of beside it.

To fix the structure, navigate up to the restaurant root directory and inspect the pantry:

```bash
cd ..
pwd
ls storage/pantry/
```

Confirm `kitchen/olive-oil.txt` exists and `storage/pantry/olive-oil.txt` is absent before moving the file from `restaurant`.

```bash
mv kitchen/olive-oil.txt storage/pantry/
```

Alternatively, you could have executed the move directly from inside the kitchen directory by using the parent directory reference: `mv olive-oil.txt ../storage/pantry/`. Both commands achieve the exact same relocation.

Finally, verify that `olive-oil.txt` arrived in the pantry and was removed from the kitchen:

```bash
ls storage/pantry/
ls kitchen/
```

The output for `storage/pantry/` now displays `flour.txt`, `olive-oil.txt`, and `sugar.txt`. The output for `kitchen/` displays only `cooking-stations` and `prep-area`. You successfully diagnosed a location-dependent error and corrected the file placement without destroying data.
</details>

**Transfer challenge.** From `restaurant/dining-room/`, predict the relative path to `sugar.txt` in the pantry and verify it with `ls`. Would the original `touch storage/pantry/olive-oil.txt` report the same error from `restaurant/`?

<details>
<summary>Check the transfer</summary>

```bash
cd ~/kubedojo-first-commands/restaurant/dining-room
ls ../storage/pantry/sugar.txt
```

The `..` takes you to `restaurant`, where `storage` exists. No, the original `touch` would not report the same error from `restaurant`. From there, `storage` is a child directory, so `storage/pantry/olive-oil.txt` reaches the pantry file. Because that file now exists, `touch` updates its timestamps instead of reporting a missing path.
</details>

### Step 8: Clean up

Run each line separately. Use `ls -ld` to check the workspace before entering it and `restaurant` before listing its contents. Stop on a link (a leading `l` and `name -> target`), an unexpected location, or anything you did not create for this exercise.

The `-R` option makes `ls` list the contents of subfolders too, so you can inspect the whole tree before deleting it.

```bash
ls -ld ~/kubedojo-first-commands
cd ~/kubedojo-first-commands
pwd
ls -ld restaurant
ls -laR restaurant
```

```bash
rm -r restaurant
```

Verify that the practice directory is gone by filtering the current directory listing for the restaurant name and interpreting empty output carefully:

```bash
ls | grep restaurant
```

If the listing succeeds without errors and the filter prints nothing, it found no remaining visible name containing `restaurant`. If you see an error, investigate it rather than treating missing output as proof of successful cleanup.

Use this success criteria checklist to confirm that you practiced every aligned skill rather than only copying commands:

- [ ] You verified the practice workspace and its location before the restaurant commands.
- [ ] You created the nested `restaurant` directory structure with `mkdir -p`.
- [ ] You created empty practice files with `touch` in the correct subdirectories.
- [ ] You inspected the structure with `ls` at multiple levels.
- [ ] You moved `ice-cream.txt` with `mv` and verified the new location.
- [ ] You copied `practice-menu.txt` with `cp` so the original and backup both existed.
- [ ] You used `pwd` and `ls` to diagnose a command that ran in the wrong directory, then navigated with `cd` and moved the file with `mv` to restore the correct structure.
- [ ] You removed only the disposable `restaurant` practice directory with `rm -r`.
- [ ] You used a pipe with `grep` to verify that cleanup produced no remaining restaurant entry.

If you did the walkthrough, its other files are still inside `kubedojo-first-commands`. Keep them for more practice, or inspect the workspace from home and remove it only if it is the new directory you created for this session and contains nothing you want to keep:

```bash
cd ~
ls -ld kubedojo-first-commands
ls -laR kubedojo-first-commands
```

```bash
rm -r kubedojo-first-commands
```

## Sources

- [GNU Bash manual page](https://manpages.debian.org/bookworm/bash/bash.1.en.html) — Shell paths, expansion, prompts, pipelines, history and Readline bindings.
- [ncurses `clear`](https://invisible-island.net/ncurses/man/clear.1.html) — Screen clearing and terminal-dependent scrollback behavior.
- [KubeDojo lab verifier](https://github.com/kube-dojo/kubedojo-labs/blob/fe6f47c3888ec1b7bc079781242d44e7f99e25ce/prereq-0.3-first-commands/step1/verify.sh) — Account home selection for the linked lab's task checks.
- [POSIX `pwd`](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/pwd.html) — Standard behavior for printing the working directory.
- [POSIX `ls`](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/ls.html) — Standard listing utility behavior and options.
- [POSIX `mkdir`](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/mkdir.html) — Standard directory creation utility behavior.
- [POSIX `mkdir()`](https://pubs.opengroup.org/onlinepubs/9799919799/functions/mkdir.html) — Errors when a directory entry already exists.
- [GNU `rm` manual page](https://manpages.debian.org/bookworm/coreutils/rm.1.en.html) — Recursive-removal options and the root guard.
- [POSIX `touch`](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/touch.html) — Standard timestamp update and file creation utility behavior.
- [POSIX `cp`](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/cp.html) — Standard copy utility behavior, including recursive copying.
- [POSIX `mv`](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/mv.html) — Standard move and rename utility behavior.
- [POSIX `rm`](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/rm.html) — Standard removal utility behavior and recursive deletion options.

## Next Module

In [Module 0.4: Files and Directories](../module-0.4-files-and-directories/), you will go deeper into how computers organize files and folders, then practice navigating paths with more confidence and less guessing.
