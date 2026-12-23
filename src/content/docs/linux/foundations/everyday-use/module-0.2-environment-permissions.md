---
title: "Module 0.2: Environment & Permissions (Who You Are & Where You Are)"
slug: linux/foundations/everyday-use/module-0.2-environment-permissions
citations_verified: true
revision_pending: false
sidebar:
  order: 3
lab:
  id: "linux-0.2-environment-permissions"
  url: "https://killercoda.com/kubedojo/scenario/linux-0.2-environment-permissions"
  duration: "45 min"
  difficulty: "intermediate"
  environment: "ubuntu"
---

> **Complexity**: `[QUICK]`
>
> **Time to Complete**: 80–110 minutes (long-form read + hands-on exercise)
>
> **Prerequisites**: See [Prerequisites](#prerequisites) below
>
> This practical lesson focuses on diagnosing the identity, lookup, inheritance, and permission failures that make everyday Linux work feel unpredictable.

## Prerequisites

Before starting this module, make sure you can move around the filesystem, run simple commands, and edit a text file that belongs to you.

- **Required**: [Module 0.1: The CLI Power User](../module-0.1-cli-power-user/)
- **Environment**: A Linux system you may change, such as a VM or WSL. Work as an ordinary user, not as root. Section 5 and Task 5 also need `sudo`.
- **Helpful**: Basic comfort with `cd`, `ls`, command history, and editing a text file

## Learning Outcomes

After this module, you will be able to perform these troubleshooting tasks in a terminal session and explain the reasoning behind each repair.

- **Configure** environment variables such as `PATH`, `EDITOR`, and `KUBECONFIG` so child commands inherit the settings you intend.
- **Debug** command lookup failures by tracing how the shell resolves aliases, searches `PATH`, and treats explicit paths such as `./deploy.sh`.
- **Evaluate** file permission strings and numeric modes so you can choose least-privilege settings for scripts, directories, SSH keys, and shared project files.
- **Diagnose** ownership and privilege problems with `ls -l`, `id`, `chmod`, `chown`, `chgrp`, and targeted `sudo` commands without turning a small fix into a root-owned mess.

## Why This Module Matters

**Hypothetical scenario:** A release window is open, and the deployment script does not run. The engineer types its name, then its path, and gets two different errors:

```text
$ deploy.sh
deploy.sh: command not found
$ ./deploy.sh
bash: ./deploy.sh: Permission denied
```

Under time pressure, the engineer opens a root shell and types `bash deploy.sh`. The script now runs, but not thanks to root: Bash only had to **read** the file, and then carried out its lines itself. It did so as root, though, so every file it wrote belongs to root. An hour later the application cannot save its own settings.

To a beginner the first error looks like a missing file, the second like a hostile system, and `sudo` like the way out. In fact Linux answered two separate questions. The **shell** looked for a command by name and did not find one. Then the **kernel** was given the exact file and saw that nobody may run it. Neither answer calls for root.

This module teaches you to ask those questions in order. Who is running this? Where is the command found? Which settings did it inherit? Which permission is missing, and for whom? The same questions come back in Kubernetes, where a container also runs as some user, inherits some environment, and reads files that have modes.

> **Checked on 2026-12-22** with Ubuntu 26.04 LTS, Bash 5.3.9 and an ordinary user account. Other systems can word messages differently. In an SSH session the prefix is `-bash:` instead of `bash:`, and Ubuntu's shell setup replaces some "command not found" messages with a suggestion of which package to install.

Create a practice directory for the examples:

```bash
mkdir ~/perm-practice && touch ~/perm-practice/.made-by-lesson && cd ~/perm-practice
```

The hidden marker file records that this lesson made the directory. The clean-up deletes the directory only if the marker is there.

If `mkdir` reports `File exists`, stop. If the directory holds your own files, rename it or use another machine. If it is left over from an earlier run of this lesson, start over.

**To start over**, also after you stopped in the middle of an example: [clean up](#clean-up-the-practice-files), open a new terminal, and begin again with the command above. Many examples show their result only once, because they change files or variables.

## 1. The Environment Is a Contract Between Parent and Child

Every process has an environment: a list of names and values, such as `HOME=/home/alice`. When a process starts another one, the new process receives a **copy**. The copy is made once, at the start. Later changes in the parent do not reach the child, and changes in the child never reach the parent.

This explains a common puzzle: a value looks right at your prompt, but a script or an editor does not see it.

```bash
# Every variable that programs started from here will receive
printenv

# One variable: $ asks the shell to insert the value
echo "$USER"
echo "$HOME"
```

In `echo "$HOME"`, the shell replaces `$HOME` before `echo` starts. `echo` never sees the dollar sign.

| Variable | What It Stores | Example Value |
| :--- | :--- | :--- |
| `$USER` | Your username | `alice` |
| `$HOME` | Your home directory | `/home/alice` |
| `$SHELL` | Your login shell | `/bin/bash` |
| `$PWD` | Your current directory | `/home/alice/projects` |
| `$LANG` | Your language and text encoding | `en_US.UTF-8` |
| `$TERM` | Your terminal type | `xterm-256color` |
| `$PATH` | Where the shell looks for commands | A list of directories, separated by colons |
| `$EDITOR` | The editor that tools should open, often not set | `nano` |
| `$KUBECONFIG` | The cluster configuration `kubectl` should read, often not set | `/home/alice/.kube/config` |

Not every shell variable is in the environment. `PS1` holds the text of your Bash prompt, and Bash sets `HOSTNAME` itself. Both are normally known only to the shell, so `echo "$HOSTNAME"` prints a name while `printenv HOSTNAME` prints nothing.

That is the difference between a **shell variable** and an **environment variable**. A plain assignment creates the first kind. `export` marks the variable, so that programs started afterwards receive a copy.

Type these lines one at a time. `bash` starts a new shell that reads what you type next, and pasting the whole block would not send the following lines to it.

```bash
# Setting a variable WITHOUT export
GREETING="Hello from parent"
echo "$GREETING"      # Prints: Hello from parent
bash                  # Start a child shell (a new process)
echo "$GREETING"      # Prints an empty line: the child never received it
exit                  # Return to the parent shell

# Marking the same variable for export
export GREETING
bash                  # Start another child shell
echo "$GREETING"      # Prints: Hello from parent
exit                  # Return to the parent shell

# Removing it
unset GREETING
```

You can also set a variable for one command only. This leaves your shell unchanged, which is useful for a test:

```bash
GREETING="just once" bash -c 'echo "$GREETING"'   # Prints: just once
echo "$GREETING"                                  # Prints an empty line
```

The rule is simple: export a value when a **program** has to read it, and leave it unexported when only your shell needs it.

```bash
# Programs read these
export EDITOR=nano
export KUBECONFIG="$HOME/.kube/config"

# Only this shell uses this one
BACKUP_DATE=$(date +%Y-%m-%d)
echo "Backing up for $BACKUP_DATE"
```

To remove a value, use `unset`. An empty value is not the same as no value, and programs can treat the two differently.

**Pause and predict:** a script prints an empty value for `$PROJECT_NAME`, but `echo "$PROJECT_NAME"` at your prompt prints the right one. Name one read-only command that shows whether the script can receive the value.

<details><summary>Check your prediction</summary>

Run `printenv PROJECT_NAME` at the same prompt. `printenv` is a separate program, so it sees exactly what a script started there would see. If it prints nothing, the variable exists only in your shell and needs `export`. `echo "$PROJECT_NAME"` cannot answer this question, because the shell inserts the value itself. If `printenv` does print the value, the script was probably started from somewhere else, such as another terminal or a scheduled job.

</details>

## 2. PATH Turns Command Names Into Files

When you type `ls`, the shell does not search your whole disk. It first checks whether the word is an alias, a function, or a command built into the shell itself, such as `cd`. If not, it goes through the directories in `$PATH` from left to right and runs the first executable file with that name.

```bash
echo "$PATH"
# /usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:/usr/games:...
```

The order decides who wins. A directory in front of `/usr/bin` can replace a system command. A directory behind it cannot.

```mermaid
flowchart TD
    A["You type: kubectl"] --> B["Shell searches $PATH directories left to right"]
    B --> C{"/usr/local/bin/kubectl<br/>an executable file?"}
    C -- "NO" --> D{"/usr/bin/kubectl<br/>an executable file?"}
    D -- "NO" --> E{"/bin/kubectl<br/>an executable file?"}
    E -- "NO" --> F{"/usr/sbin/kubectl<br/>an executable file?"}
    F -- "NO" --> G{"/sbin/kubectl<br/>an executable file?"}
    G -- "NO" --> H{"/home/alice/bin/kubectl<br/>an executable file?"}
    H -- "YES" --> I["RUN IT!"]
    H -- "NO" --> J{"Was there a file named kubectl<br/>without execute permission?"}
    J -- "NO" --> K["kubectl: command not found"]
    J -- "YES" --> L["Permission denied,<br/>with the path of that file"]
```

A file with the right name but without execute permission is not a match, and the search goes on. Bash comes back to it only if nothing better turns up. The two messages at the end therefore need different repairs: the first is about the lookup, the second about the file's mode.

A word that contains a slash is a path, not a name. The shell then skips the search and hands that file to the kernel. This is why `deploy.sh` and `./deploy.sh` can fail in different ways for the same file: the first fails in the search, the second at the permission check.

`type` shows how the shell understands a word:

```bash
type cd
# cd is a shell builtin

type python3
# python3 is /usr/bin/python3

type ls
# ls is aliased to `ls --color=auto'      (Ubuntu's default setup)

# -a lists every meaning, in the order the shell tries them
type -a ls
# ls is aliased to `ls --color=auto'
# ls is /usr/bin/ls
# ls is /bin/ls
```

You will also see `which`. On Ubuntu it is a separate program that searches only `PATH`, so it cannot tell you about aliases, functions or builtins. When you debug, `type` is the better first question.

**Pause and predict:** a file `deploy.sh` is in your current directory, and no directory in `PATH` contains that name. What does `type deploy.sh` report?

<details><summary>Check your prediction</summary>

It reports `bash: type: deploy.sh: not found`. The file exists, but the current directory is not part of the search. Note the wording. "not found" from `type` means that the lookup failed. "command not found" is what you get when you try to **run** the name. Both point to the lookup, not to permissions.

</details>

### Changing PATH Safely

Test a change in the current shell first:

```bash
mkdir -p ~/bin
export PATH="$HOME/bin:$PATH"
echo "$PATH"
# /home/alice/bin:/usr/local/sbin:...
```

Always keep `$PATH` in the new value. Without it, you replace the whole list, and even `ls` is no longer found in that shell. Put your directory in front if your tools should win over system tools with the same name, and at the end if they should not.

Do not put the current directory into `PATH`. If `.` comes first and you stand in a directory that someone else can write to, their file named `ls` runs instead of the real one, with your rights. An **empty** entry has the same effect: a colon at the start or end of `PATH`, or two colons in a row, means "the current directory" ([POSIX, Environment Variables](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap08.html)). So check for stray colons too. Typing `./` is a small price for knowing what you run.

**Decide:** you downloaded one tool to `~/downloads`. Would you add `~/downloads` to `PATH`, move the tool to `~/bin`, or run it as `~/downloads/tool`?

<details><summary>Compare with our answer</summary>

For a single use, run it by its path. For a tool you trust and use every week, move it to `~/bin`. Do not add the downloads directory: every file that lands there and is executable would become a command, and downloads are often unreviewed.

</details>

## 3. Startup Files Make Settings Persistent

A change at the prompt lives in the memory of that shell and ends with it. To keep a setting, write it into a file that Bash reads at startup. Which file is read depends on how the shell was started ([Bash manual: Startup Files](https://www.gnu.org/software/bash/manual/bash.html#Bash-Startup-Files)):

```mermaid
flowchart TD
    subgraph Login ["LOGIN SHELL (SSH session, text console login)"]
        L1["Runs: /etc/profile<br/>then the FIRST one found of:<br/>~/.bash_profile<br/>~/.bash_login<br/>~/.profile"]
        L2>"Think: #quot;Welcome! Let me set up your entire session.#quot;"]
        L1 --> L2
    end

    subgraph NonLogin ["INTERACTIVE NON-LOGIN SHELL (new terminal tab/window on desktop)"]
        N1["Runs: ~/.bashrc"]
        N2>"Think: #quot;Just another shell, here are your shortcuts.#quot;"]
        N1 --> N2
    end
```

Three facts save a lot of searching on Ubuntu and Debian:

- The default `~/.profile` loads `~/.bashrc`. A line in `~/.bashrc` therefore works in both kinds of interactive shell. `~/.profile` also adds `~/bin` to `PATH` if that directory exists when you log in.
- Only the **first** of the three personal login files is read. If you create `~/.bash_profile`, Bash ignores `~/.profile`, and the `PATH` entry for `~/bin` silently disappears. If a tool gave you a `~/.bash_profile`, make it load the other file with the line `. ~/.profile`.
- The default `~/.bashrc` stops at once when the shell is not interactive. Scripts and scheduled jobs do not get your aliases or exports from it. They must set what they need themselves.

Zsh, the default shell on macOS, reads `~/.zshrc` instead.

Editing a startup file does not change a shell that is already running. Load it once by hand, or open a new terminal:

```bash
source ~/.bashrc
```

### Aliases

An alias is a short name for a command, expanded by an interactive shell before it looks anything up:

```bash
alias ll='ls -la'
alias ..='cd ..'
alias ports='ss -tuln'

# Kubernetes: this one is used throughout KubeDojo
alias k='kubectl'

# Ask before deleting
alias rm='rm -i'
```

Aliases can hide what really runs. Inspect or bypass them when a command behaves strangely:

```bash
# List all aliases, then show one
alias
alias ll
# alias ll='ls -la'

# Run the real command once, without the alias
\ls

# Remove an alias from this shell
unalias rm
```

Aliases are for your own prompt. Bash does not expand them in scripts, so a script must use the real command. When a shortcut becomes part of how a team works, turn it into a script that everyone can read.

## 4. Permissions Decide What Identity Can Do

Linux separates users even when only one person uses the machine. Services run under their own accounts, such as `www-data` for a web server. If that service is broken into, the attacker gets the rights of `www-data` and not yours.

```bash
ls -ld /etc/passwd /home /usr/bin/bash
# -rw-r--r-- 1 root root    1705 Dec 22 17:54 /etc/passwd
# drwxr-xr-x 4 root root    4096 Dec 22 17:54 /home
# -rwxr-xr-x 1 root root 1540520 Feb 13  2026 /usr/bin/bash
```

`-l` asks for details. `-d` asks for the directory `/home` itself; without it, `ls` would list the directories inside `/home`. Sizes and dates will differ on your system.

The first character is the type of the entry. The next nine are three groups of three:

```mermaid
flowchart LR
    P["-rwxr-xr-x"] --> T["- : File type<br/>(- = regular, d = directory, l = symlink)"]
    P --> U["rwx : OWNER (user)"]
    P --> G["r-x : GROUP"]
    P --> O["r-x : OTHERS"]
```

The letters mean different things for files and for directories, and this difference causes many real problems:

| Permission | On a File | On a Directory |
| :--- | :--- | :--- |
| `r` (read) | Read the contents | List the names inside |
| `w` (write) | Change the contents | Create, rename, or delete entries (only together with `x`) |
| `x` (execute) | Run the file as a program | Pass through it and reach what is inside |

Think of a directory as a corridor. `r` lets you read the list on the wall, and `x` lets you walk through. With `x` but no `r`, you can reach a room only if you already know its name. Try it:

```bash
cd ~/perm-practice
mkdir box
echo "found" > box/note.txt

chmod 111 box        # --x--x--x : pass through, but no list
ls box
# ls: cannot open directory 'box': Permission denied
cat box/note.txt
# found

chmod 444 box        # r--r--r-- : a list, but no way in
cat box/note.txt
# cat: box/note.txt: Permission denied

chmod 755 box        # back to normal
```

Two consequences follow. To reach a file, you need `x` on **every** directory in its path. And deleting a file is a change to the **directory**, so its own mode does not protect it: you can delete a read-only file from a directory you can write to. Shared directories such as `/tmp` add the *sticky bit*, shown as a final `t` in `drwxrwxrwt`, so that users cannot delete each other's files ([inode(7)](https://man7.org/linux/man-pages/man7/inode.7.html)).

### Changing the Mode With Letters

`chmod` changes the mode. The letters `u`, `g`, `o` and `a` stand for the owner (user), the group, others, and all three. `+` adds, `-` removes, and `=` sets exactly.

```bash
touch deploy.sh config.yaml README.md secret-script.sh run-tests.sh private-notes.txt

chmod u+x deploy.sh                 # Owner may run it
chmod go-w config.yaml              # Group and others may not change it
chmod a+r README.md                 # Everyone may read it
chmod u=rwx,go= secret-script.sh    # Owner everything, nobody else anything
chmod o= private-notes.txt          # Others nothing
stat -c '%a %A %n' *.sh *.yaml *.md *.txt
```

`stat -c '%a %A %n'` prints the mode as a number, as letters, and the file name. Keep it in mind for the next part.

What does `chmod +x` do, with no letter in front? It is **not** always "for everyone". `chmod` then respects the *umask*, a setting that holds back permissions for new files. Bits that are set in the umask are left alone ([chmod(1)](https://man7.org/linux/man-pages/man1/chmod.1.html)):

```bash
umask
# 0002 on this Ubuntu system; 0022 is also common

chmod 600 run-tests.sh
( umask 077; chmod +x run-tests.sh )
stat -c '%a %A %n' run-tests.sh
# 700 -rwx------ run-tests.sh
```

The parentheses run both commands in a child shell, so your own umask stays as it is. With a umask of `0002` or `0022`, the same `chmod +x` would add `x` for all three classes. Say whom you mean, `u+x` or `a+x`, and the result does not depend on the machine.

The umask also explains the modes of new files. An ordinary new file starts from `666`, and the umask removes bits: `0002` leaves `664`, and `0022` leaves `644`.

### Changing the Mode With Numbers

Each class can also be written as one digit: read is 4, write is 2, execute is 1, and you add them up.

```text
Permission  Binary  Digit
---------   -----   -----
  ---        000      0     (no permissions)
  --x        001      1     (execute only)
  -w-        010      2     (write only)
  -wx        011      3     (write + execute)
  r--        100      4     (read only)
  r-x        101      5     (read + execute)
  rw-        110      6     (read + write)
  rwx        111      7     (read + write + execute)
```

| Mode | Letters | Typical Use |
| :--- | :--- | :--- |
| `755` | `rwxr-xr-x` | Programs, scripts and directories that everyone may use |
| `644` | `rw-r--r--` | Ordinary files that everyone may read |
| `600` | `rw-------` | Private files, such as an SSH private key |
| `700` | `rwx------` | Private directories and scripts, such as `~/.ssh` |
| `775` | `rwxrwxr-x` | A directory that a group edits together |
| `664` | `rw-rw-r--` | A file that a group edits together |

```bash
touch practice-key
mkdir private

chmod 600 practice-key
chmod 700 private
chmod 755 deploy.sh
chmod 644 config.yaml
stat -c '%a %A %n' practice-key private deploy.sh config.yaml
# 600 -rw------- practice-key
# 700 drwx------ private
# 755 -rwxr-xr-x deploy.sh
# 644 -rw-r--r-- config.yaml
```

Letters change one thing and leave the rest alone. Numbers set all nine bits at once. Use letters for a small correction, and numbers when the whole result has to be exact.

**Pause and predict:** everyone on a server, including the owner, should be able to enter a directory and list it, but nobody should be able to create or delete anything in it. Which numeric mode is that? How would you check it on a real directory?

<details><summary>Check your prediction</summary>

`555`. Listing needs read (4), entering needs execute (1), and write is left out for all three classes. If the owner should still maintain the contents, use `755`. To compare numbers with numbers, run `stat -c '%a %A %n' directory`. `ls -ld directory` shows the same mode as letters: `dr-xr-xr-x`. As always, root is not stopped by these bits.

</details>

`chmod 777` makes many errors disappear, because it gives every account on the machine every right. That includes the right to replace your script just before you run it. Find the one missing bit and give it to the one identity that needs it.

## 5. Ownership, Groups, and Sudo Connect Identity to Authority

Every file has one owner and one group. When a process opens a file, the kernel picks **one** class and looks only at its three bits ([path_resolution(7)](https://man7.org/linux/man-pages/man7/path_resolution.7.html)):

1. Is the process running as the owner? Use the owner bits.
2. If not, is the file's group one of the groups of the process? Use the group bits.
3. If not, use the bits for others.

The first match decides, even if a later class would allow more. So "is it readable?" is never a complete question. Ask "readable for whom?"

To diagnose ownership and privilege problems, put two outputs side by side. `ls -l` shows the file's owner, group and mode, and `id` shows your user and groups. What differs tells you which tool you need: `chmod` if a bit is missing, `chgrp` if the group is wrong, `chown` if the owner is wrong. `sudo` comes last, and only for the one command that needs it.

The commands in this section create an account named `bob` and a group named `developers` for practice. Run them only on a machine you may change. First check that nobody uses these names yet:

```bash
cd ~/perm-practice
getent passwd bob
getent group bob developers
ls -d /home/bob
# ls: cannot access '/home/bob': No such file or directory
```

The message from `ls` must be the only output. Any other line means that the account, the group or the directory already exists and belongs to someone. In that case do not run the commands with `bob` and `developers`. Read along, or use another machine. If you created them yourself in an earlier run of this lesson, [clean up](#clean-up-the-practice-files) and start over.

```bash
sudo useradd --create-home bob && touch .made-bob
sudo groupadd developers && touch .made-developers
```

Each marker file is written only if the command before it succeeded. The clean-up uses the markers to remove only what you created here. If one of the two commands reports an error, stop and go to the [clean-up](#clean-up-the-practice-files).

```bash
touch report.txt
ls -l report.txt
id

# Giving a file away is refused
chown bob report.txt
# chown: changing ownership of 'report.txt': Operation not permitted (os error 1)

# With root's rights it works
sudo chown bob report.txt
sudo chgrp developers report.txt
ls -l report.txt

# Owner and group in one step; this gives the file back to you
sudo chown "$USER":developers report.txt
```

Only a privileged process may change the owner of a file. Otherwise you could leave files in someone else's name or fill their disk quota. The group is less strict: you may change the group of your own file to any group that you belong to, without `sudo` ([chown(2)](https://man7.org/linux/man-pages/man2/chown.2.html)).

For shared work, the group is usually the right tool. Keep one owner, give the file the group `developers`, and allow the group what it needs. That is narrower than opening the file to "others", which means every account and every service.

Joining a group has a catch. After `sudo usermod -aG developers alice`, the account has a new group, but shells that are already open do not. The groups are set at login, and every process hands its own groups on to the processes it starts. Log out and in again, or type `newgrp developers` to start one shell that has the group ([newgrp(1)](https://man7.org/linux/man-pages/man1/newgrp.1.html); on Ubuntu 26.04 it is in the package `util-linux-extra`, which small installations leave out). Then check with `id`.

Be careful with `chown -R`. It changes everything below a directory, and there is no undo. Run `ls -ld` on the path first, and ask whether one subdirectory would be enough.

### Root and Sudo

The user `root` has user ID 0, and the permission checks do not stop it. One rule remains: even root cannot run a file as a program if no class has the execute bit.

`sudo` runs one command as another user, by default as root. It normally asks for **your** password, to make sure that it is still you at the keyboard, and it records the command in the system log.

```bash
sudo whoami
# root

# What am I allowed to do?
sudo -l
# (ALL : ALL) ALL        means any command as any user
# (ALL) NOPASSWD: ALL    means the same without a password, common on cloud machines

# What has been run with sudo lately?
sudo journalctl -t sudo -n 4 --no-pager
```

On Ubuntu and Debian, members of the group `sudo` may use it. Fedora and Red Hat systems normally use a group called `wheel`. The rules are in `/etc/sudoers`. Edit that file only with `sudo visudo`, which checks the syntax before it saves, because a broken file can lock everyone out of `sudo`.

Use `sudo` for single commands that change the system, such as installing a package, restarting a service, or editing a file in `/etc`. Avoid staying in a root shell with `sudo -i`. Every later typo then runs with full rights, and the log no longer shows the single commands.

Do not use `sudo` for files in your own home directory. A **new** file that a `sudo` command creates belongs to root, and you cannot change it afterwards:

```bash
sudo touch settings.conf
ls -l settings.conf
# -rw-r--r-- 1 root root 0 Dec 22 18:02 settings.conf     (a strict umask leaves fewer letters)
echo "color=blue" >> settings.conf
# bash: settings.conf: Permission denied

sudo chown "$USER":"$(id -gn)" settings.conf    # the repair
echo "color=blue" >> settings.conf
```

Changing a file that already exists is different. In our test, `sudo vim` on an existing file left its owner unchanged. So a file that suddenly belongs to root was probably created, copied or replaced by a root process.

### Why `sudo echo ... >> file` Fails

```bash
sudo touch root-notes.txt
sudo echo "one line" >> root-notes.txt
# bash: root-notes.txt: Permission denied
```

Neither `sudo` nor `echo` ever ran. The shell sets up `>>` before it starts the command, and the shell is still you. It could not open the file, so it stopped there. Give the right to the program that opens the file:

```bash
echo "one line" | sudo tee -a root-notes.txt
# one line
```

`tee` writes its input to a file and also to the screen. `-a` appends; without it, `tee` replaces the contents.

### Clean Up the Practice Files

Do this when you are done with the examples, even if you left out the account commands. The commands remove something only if its marker file shows that you created it in this lesson. A warning that Bob's mail spool was not found is harmless:

```bash
cd ~
if [ -e ~/perm-practice/.made-bob ]; then
  sudo userdel --remove bob && rm ~/perm-practice/.made-bob
fi
if [ -e ~/perm-practice/.made-developers ]; then
  sudo groupdel developers && rm ~/perm-practice/.made-developers
fi
if [ -e ~/perm-practice/.made-bob ] || [ -e ~/perm-practice/.made-developers ]; then
  echo "Not finished: solve the error above, then run this block again."
elif [ -e ~/perm-practice/.made-by-lesson ]; then
  chmod 700 ~/perm-practice/box 2> /dev/null
  rm -rf ~/perm-practice
fi
```

A marker disappears only after its account or group is really gone. If you cancel the `sudo` prompt, for example, the directory and the marker stay, and you can run the block again. If the error says that `bob` or `developers` does not exist any more, delete that marker file yourself and repeat the block. The `chmod` helps if you stopped in the middle of the `box` example, because `rm` cannot empty a directory without `x`.

If the directory is still there although the block printed nothing, it has no marker. Look at what it contains, and delete it yourself only if you need nothing in it. The directory `~/bin` stays: it is a good place for your own scripts.

## Which Layer Failed?

Most of these problems can be sorted before you change anything. Every check in this table is read-only:

| Layer | Typical symptom | First check | Tempting but wrong |
| :--- | :--- | :--- | :--- |
| Lookup | `command not found` for a name | `type name`, then `echo "$PATH"` | Changing the mode of a file the shell never found |
| Environment | A script or program sees an empty value | `printenv NAME` in the shell that starts it | Assigning the same unexported value again |
| File mode | `Permission denied` for an explicit path | `ls -l file` | `chmod 777` |
| Ownership | The mode looks right, but not for you | `ls -l file` and `id` | Opening the file to "others" |
| Path | `Permission denied` although the file's mode is right | `ls -ld` on each directory in the path | Changing the file again |
| Directory write | Creating or deleting fails | `ls -ld` on the directory | Changing the file's mode |
| Redirection | `sudo command > file` is refused | Ask who opens the file | Working in a root shell |

Start with the cheapest check and let its output choose the next one. When the layer is found, make the smallest change that repairs it, and run the failing command again as the **same** user. If it works only with `sudo`, you have confirmed that the problem is about rights, but you have not repaired it.

The same order helps with Kubernetes. If `k get pods` fails before it contacts a cluster, look at the alias, the lookup of `kubectl`, and `KUBECONFIG`. If a container cannot read a mounted file, find out which user it runs as and compare that with the file's owner, group and mode ([Configure a Security Context](https://kubernetes.io/docs/tasks/configure-pod-container/security-context/)). If the API server answers "forbidden", you have left Unix permissions and need [RBAC](https://kubernetes.io/docs/reference/access-authn-authz/rbac/).

### When Mode Bits Are Not Enough

Owner, group and others cover one owner and one group per file. If two teams need different rights to the same file, do not stretch the mode until it fits. Create a group for the shared purpose and assign the file to it with `chgrp`, or use access control lists (`setfacl`, on Ubuntu from the package `acl`), which can name additional users and groups. And if a file holds a real secret, permissions only control who can read it on this machine. They do not help with copies, backups, or anyone who becomes root.

## Did You Know?

- **The digits in `755` are octal.** Each octal digit stands for exactly three bits, which is why three permissions fit into one digit and three classes into three digits.
- **Root's home directory is `/root`, not `/home/root`.** On Ubuntu its mode is `700`, so an ordinary `ls /root` is refused.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
| :--- | :--- | :--- |
| Typing `script.sh` for a file in the current directory | The current directory is not in `PATH`. | Use `./script.sh`, or put a trusted script into a directory that is in `PATH`. |
| Running a script that has no execute bit | A new file never gets execute permission on its own. | Check with `ls -l script.sh`, then `chmod u+x script.sh`. |
| Expecting a new alias in the next terminal | It was defined only in the running shell. | Add it to `~/.bashrc`, then run `source ~/.bashrc` or open a new terminal. |
| Creating `~/.bash_profile` on Ubuntu for one setting | Bash then ignores `~/.profile`, which set up `PATH` and loaded `~/.bashrc`. | Put the setting into `~/.bashrc` or `~/.profile`. |
| A program does not see a value | The variable was not exported, or the program was started elsewhere. | Check with `printenv NAME`. Then `export NAME=value`, or `NAME=value command` for one run. |
| Creating files in your home directory with `sudo` | New files belong to the user who creates them, here root. | Work without `sudo`. Repair with `sudo chown "$USER":"$(id -gn)" file`. |
| Checking only the file's mode | A directory in the path lacks `x`. | Run `ls -ld` on every directory in the path. |
| Running `chmod 777` | The error goes away, so it looks repaired. | Find the missing bit and the identity, then use `u+x`, `640`, or a group. |

## Quiz

<details><summary><strong>Q1 [Outcome: Debug command lookup]</strong>: A colleague downloads a tool named <code>kubens</code> to <code>~/downloads</code>. Typing <code>kubens</code> gives "command not found", although <code>ls ~/downloads</code> shows the file. What do you check, and what do you recommend?</summary>

`type kubens` confirms that the lookup fails, and `echo "$PATH"` shows that `~/downloads` is not searched. `ls` proves only that the file exists, which was never in doubt. For one use, run `~/downloads/kubens`. For regular use, move the file to `~/bin` and make sure that `~/bin` is in `PATH`. A downloaded file often has no execute permission, so in both cases you may need `chmod u+x` first. Adding `~/downloads` to `PATH` would turn every future download into a possible command.
</details>

<details><summary><strong>Q2 [Outcome: Configure inherited environment]</strong>: You run <code>PROJECT_NAME=demo</code> and start <code>./build.sh</code>, which prints an empty project name. In a second terminal you then run <code>export PROJECT_NAME=demo</code>, and start <code>./build.sh</code> again in the <em>first</em> terminal. Is the name still empty? Why?</summary>

Yes. In the first terminal the variable exists but was never exported, so the script does not receive it. The export in the second terminal changed a different process. Environments are copied from parent to child when the child starts, and the two terminals are not parent and child. Run `export PROJECT_NAME` in the first terminal, or start the script once with `PROJECT_NAME=demo ./build.sh`.
</details>

<details><summary><strong>Q3 [Outcome: Evaluate permissions]</strong>: A backup script has mode <code>-rwxrwxrwx</code> and contains a database password. It is owned by <code>backup:operators</code>. The user <code>backup</code> runs and edits it. Members of <code>operators</code> must be able to read it but not run or change it. Everyone else has no business with it. Which numeric mode do you set, and what was the worst problem with the old one?</summary>

`740`: `rwx` for the owner (4+2+1), `r--` for the group (4), and nothing for others (0). The worst problem was write access for everyone. Any account could have changed the script, and the change would then run with the rights of `backup`. Also, every account could read the password. Changing the mode does not undo that, so the password should be replaced and moved out of the script. Note that `740` does not stop a group member from copying the script and running the copy with their own rights.
</details>

<details><summary><strong>Q4 [Outcome: Diagnose directory permission]</strong>: <code>/opt/scripts</code> is <code>drwxr-x---</code> and belongs to <code>root:devops</code>. Bob is a member of <code>devops</code>. He can list the directory, but <code>touch /opt/scripts/new.sh</code> fails. Which bit is missing, and is adding it the right decision?</summary>

Bob is not the owner, so the group bits `r-x` apply. He can list and enter. Creating a file changes the directory, and that needs `w` for the group on `/opt/scripts`. `sudo chmod g+w /opt/scripts` would add it. Whether that is right depends on what the group is for: with write access on the directory, every member can also delete and replace **all** scripts in it, including those owned by root. If the group should only run scripts, let someone with that responsibility add the file instead.
</details>

<details><summary><strong>Q5 [Outcome: Use sudo narrowly]</strong>: <code>sudo echo "10.0.0.5 myserver" >> /etc/hosts</code> fails with "Permission denied". A colleague suggests <code>sudo -i</code> and then repeating the command. Explain the failure and give a narrower solution.</summary>

Your shell opens `/etc/hosts` for `>>` before `sudo` starts, and your shell has no right to write there. Only `echo` would have run as root, and `echo` does not need it. Use `echo "10.0.0.5 myserver" | sudo tee -a /etc/hosts`, because then `tee` opens the file and `tee` runs as root. The root shell would work too, but everything you type afterwards also runs as root.
</details>

<details><summary><strong>Q6 [Outcome: Diagnose ownership]</strong>: Your application can no longer save <code>settings.json</code>. <code>ls -l</code> shows <code>-rw-r--r-- 1 root root</code>. You had created that file with <code>sudo vim</code>. The older <code>theme.json</code>, which you also edited with <code>sudo vim</code>, still belongs to you. Explain the difference and repair it.</summary>

`settings.json` did not exist before, so a process of root created it, and a new file belongs to the user who creates it. `theme.json` already existed with you as its owner, and the edit kept that owner. Your application runs as you. For `settings.json` you are now neither the owner nor in the group, so only `r--` applies: it can read but not save. Repair it with `sudo chown "$USER":"$(id -gn)" settings.json`. `chmod o+w` would also make the error disappear, but it would let every account change the file.
</details>

<details><summary><strong>Q7 [Outcome: Choose least privilege]</strong>: A web service runs as <code>www-data</code> and must read <code>/srv/shop/app.conf</code>, which is <code>-rw-r----- alice developers</code>. The service is not in <code>developers</code>. Why not <code>chmod o+r</code>, and what do you do instead? What else do you check if it still fails?</summary>

`o+r` would open the file to every account, although only one more needs it. If `developers` do not need the file, run `sudo chown alice:www-data /srv/shop/app.conf`. The mode `640` then gives exactly one extra identity read access. If both need it, create a group for this purpose, for example `shopconf`, and add `www-data` and those developers to it. Membership alone changes nothing yet, because the file still belongs to `developers`: assign it with `sudo chgrp shopconf /srv/shop/app.conf`. Then restart the service, because a running process does not pick up new groups. The developers need a new login for the same reason. If it still fails, check the path: `www-data` needs `x` on `/srv` and on `/srv/shop`. `sudo -u www-data cat /srv/shop/app.conf` tests it as the right user.
</details>

<details><summary><strong>Q8 [Outcome: Configure PATH precedence]</strong>: You installed a newer <code>python3</code> in <code>/opt/custom/bin</code>, but <code>python3 --version</code> still shows the system version. How do you find out why, and what are the risks of changing it?</summary>

`type -a python3` lists every match in search order, but only files that you may execute. If yours is missing from the list, there are two possible reasons, so check both: `echo "$PATH"` shows whether `/opt/custom/bin` is searched at all, and `ls -l /opt/custom/bin/python3` shows whether the file has the execute bit for you. If both files appear and yours is second, its directory comes too late. If yours is already first, Bash may still remember the old location, and `hash -r` makes it search again. For a missing or late directory, `export PATH="/opt/custom/bin:$PATH"` puts it first for this shell, and a line in `~/.bashrc` keeps it for your future interactive shells. The risk is that every program you start from there that looks up `python3` by name gets your version too. If only one project needs it, calling `/opt/custom/bin/python3` directly is safer.
</details>

## Hands-On Exercise: Environment and Permissions Triage Lab

You set up a small project on a new server. Along the way things fail. For each failure, collect the evidence first, name the layer, and then make the smallest repair. Open the hint if you are stuck, and the solution only after your own attempt. The check after each task works on **your** result.

Work as an ordinary user in a disposable VM, in WSL, or in a lab environment. Only Task 5 uses `sudo`. Task 2 adds one marked line to your `~/.bashrc`, and the cleanup removes it again.

### Task 1: Decide What a Child Process Receives

**Goal:** predict which processes see a variable, then test your prediction. Before you run this, write down what each `echo` will print. `unset` only makes sure that you start without an older value.

```bash
echo "$PATH" | tr ':' '\n'

unset PROJECT_NAME
PROJECT_NAME="kubedojo-lab"
echo "at the prompt: $PROJECT_NAME"
bash -c 'echo "in a child: [$PROJECT_NAME]"'
PROJECT_NAME="only-once" bash -c 'echo "in a child: [$PROJECT_NAME]"'
export PROJECT_NAME
bash -c 'echo "in a child: [$PROJECT_NAME]"'
```

<details><summary>Hint</summary>

For each line, ask two questions. Which process inserts the value: your shell, or the new `bash`? Did that process receive the variable?
</details>

<details><summary>Solution for Task 1</summary>

```text
at the prompt: kubedojo-lab
in a child: []
in a child: [only-once]
in a child: [kubedojo-lab]
```

The first child receives nothing, because the variable was not exported. The second receives a value that exists for that one command, while your shell keeps its own. After `export`, every new child receives a copy. The single quotes matter: they stop your current shell from inserting the value, so the child has to look it up itself.
</details>

**Check:** the last line of your output shows the name, and a separate program can see it too. Task 3 needs this value.

```bash
printenv PROJECT_NAME
```

### Task 2: Make a Shortcut Permanent

**Goal:** every **new** interactive shell knows the alias `k` for `kubectl`. Add the alias at the end of `~/.bashrc`, on a line of its own that starts with `alias` and ends with the comment `# kubedojo lab`. The comment changes nothing for Bash. It lets the cleanup find this line and leave all others alone.

Then find out whether the shell you are typing in knows `k` too. If it does not, change that without opening a new terminal.

<details><summary>Hint</summary>

You can use an editor, or append the line with `printf "\n...\n" >> file`. Use `>>`: a single `>` would replace your whole `~/.bashrc`. The first `\n` starts a new line. Without it, your text would join the last line of a file that does not end with a line break. A running shell does not read the file again by itself.
</details>

<details><summary>Solution for Task 2</summary>

```bash
printf "\nalias k='kubectl'  # kubedojo lab\n" >> ~/.bashrc
```

Your current shell read the file before the change. Unless you already defined `k` in this terminal, `type k` reports that it is not found. Load the file by hand:

```bash
source ~/.bashrc
type k
```

`kubectl` does not have to be installed, because an alias is only text.
</details>

**Check:** the first command shows your line in the file. The second asks a new shell: `bash -i` starts an interactive shell, which reads `~/.bashrc`, and `-c` gives it one command.

```bash
grep 'kubedojo lab' ~/.bashrc
bash -ic 'type k'
```

The first command should print the alias and its comment, and nothing in front of them. If other text stands in front, your alias has joined a line that was already there. Separate the two in an editor before you go on. The second command should say that `k` is an alias for `kubectl`. If it does not, check that you use Bash (`echo "$SHELL"`).

### Task 3: One Script, Two Failures

**Goal:** tell a lookup failure from a permission failure, and repair each one in its own layer.

This task needs a fresh start: a new project directory, no other command named `deploy.sh`, and the exported variable from Task 1. Set up the first and check the other two:

```bash
mkdir ~/lab-project && touch ~/lab-project/.made-by-lesson && mkdir ~/lab-project/{scripts,config,secrets,bin}
command -v deploy.sh || echo "the name is free"
printenv PROJECT_NAME
```

Go on only if the output is exactly `the name is free` and `kubedojo-lab`. Otherwise:

- **`File exists`, or a path to `deploy.sh`, from an earlier attempt:** run only the **first** block of the [Cleanup](#cleanup), which removes the project and keeps your alias from Task 2. Open a new terminal, type `export PROJECT_NAME="kubedojo-lab"`, and start this task again. Do the same whenever you want to repeat it.
- **The directory or the command is your own:** stop here and use another machine. The next step would overwrite your file or run your script.
- **No `kubedojo-lab`:** type `export PROJECT_NAME="kubedojo-lab"`.

Now create a script, and try to run it in two ways:

```bash
cat > ~/lab-project/scripts/deploy.sh << 'EOF'
#!/bin/bash
echo "Deploying $PROJECT_NAME..."
EOF

cd ~/lab-project/scripts
deploy.sh
./deploy.sh
```

Both attempts fail. For each one, write down the message, the layer, and one read-only command that proves it. Then make `./deploy.sh` work for the owner only. Finally, make `deploy.sh` work **by name** from any directory in this shell, without adding the whole project to `PATH`.

<details><summary>Hint</summary>

One error comes from the search, the other from the kernel. `type` answers questions about names, and `ls -l` about modes. An empty directory `~/lab-project/bin` is waiting for commands you trust.
</details>

<details><summary>Solution for Task 3</summary>

The first message contains `command not found`. That is the lookup layer, and `type deploy.sh` confirms it. The second is `Permission denied`. That is the file mode, and `ls -l` shows no `x`: `-rw-rw-r--` with a umask of `0002`, or `-rw-r--r--` with `0022`. A stricter umask leaves fewer letters.

```bash
chmod u+x deploy.sh
ls -l deploy.sh
./deploy.sh
```

The owner part is now `rwx`, and the other two are unchanged, for example `-rwxrw-r--` or `-rwxr--r--`. The script prints `Deploying kubedojo-lab...`. If the name is missing, `PROJECT_NAME` is not exported in this shell. Go back to Task 1.

```bash
cp deploy.sh ~/lab-project/bin/
export PATH="$PATH:$HOME/lab-project/bin"
cd ~
type deploy.sh
deploy.sh
```

`type` now prints the full path in `lab-project/bin`. The directory stands at the end of `PATH`, so it can add commands but never replace a system command. Changing the mode first would not have helped the name, and changing `PATH` would not have helped the mode.
</details>

**Check:** the script runs by name from another directory, and its mode has an `x` for the owner only.

```bash
cd /tmp
deploy.sh
stat -c '%A %n' ~/lab-project/scripts/deploy.sh
```

### Task 4: Lock Down a Secret Without Locking Yourself Out

**Goal:** protect the file so that only you can read and write it, and the directory so that only you can use it. This is a practice value, not a real password.

```bash
cd ~/lab-project
echo "DB_PASSWORD=example-password" > secrets/db.env
```

A colleague proposes mode `600` for both, "because 600 means private". Predict what happens to `cat secrets/db.env` if you follow that advice. Then test it, collect the evidence, and set the right modes. To repeat this task, start again from Task 3.

<details><summary>Hint</summary>

`x` means something different on a directory. If the file looks right, look at each part of the path that leads to it.
</details>

<details><summary>Solution for Task 4</summary>

```bash
chmod 600 secrets/db.env secrets
cat secrets/db.env
```

`cat` reports `Permission denied`, although you own the file and its mode lets you read it. The evidence is one level up:

```bash
ls -ld secrets
```

The mode is `drw-------`. Without `x` you cannot pass through the directory, so you cannot reach anything in it. A private directory needs `700`:

```bash
chmod 700 secrets
```

"Private" is `600` for a file and `700` for a directory.
</details>

**Check:** the file can be read again, and neither line of the second command gives anything to the group or to others.

```bash
cat ~/lab-project/secrets/db.env
stat -c '%A %n' ~/lab-project/secrets ~/lab-project/secrets/db.env
```

### Task 5: The Settings That Cannot Be Saved

**Goal:** find out why an application cannot save its settings, and repair the cause. The first two lines below stand for an installer that a colleague ran for you. The third is your application, trying to save a setting:

```bash
echo "region=eu" | sudo tee ~/lab-project/config/app.conf > /dev/null
sudo chmod 644 ~/lab-project/config/app.conf
echo "debug=true" >> ~/lab-project/config/app.conf
```

The third command fails. Collect evidence about the file, the directory, and yourself. State which of the three classes applies to you. Then repair it so that the application works **without** `sudo`, and no other account gains any right. To repeat this task, delete the file first with `rm -f ~/lab-project/config/app.conf`.

<details><summary>Hint</summary>

Compare the owner and group in `ls -l` with the output of `id`. A repair that changes the bits for others gives rights to everyone.
</details>

<details><summary>Solution for Task 5</summary>

```bash
ls -l ~/lab-project/config/app.conf
ls -ld ~/lab-project/config
id
```

The file is `-rw-r--r-- root root`. You are not root and not in the group `root`, so the bits for others apply: `r--`. You can read the file but not change it. The directory belongs to you, so it is not the problem. The wrong part is the owner, not the mode:

```bash
sudo chown "$USER":"$(id -gn)" ~/lab-project/config/app.conf
echo "debug=true" >> ~/lab-project/config/app.conf
```

`sudo` was needed once, because only root may change an owner. Writing the setting with `sudo tee -a` would have hidden the problem until the next save.
</details>

**Check:** the file contains both settings, it belongs to you, and others still have only `r--`.

```bash
cat ~/lab-project/config/app.conf
ls -l ~/lab-project/config/app.conf
```

### Diagnose From the Evidence

These cards practise the lookup and ownership outcomes on new cases. For each one, name the cause, point to the line that proves it, and write down your repair. Then open the answer. The transcripts come from real runs on a practice machine, shortened to the lines that matter.

**Card 1.** The alias works at the prompt. In the script it does not.

```text
$ type k
k is aliased to `kubectl'
$ cat status.sh
#!/bin/bash
k version
$ ./status.sh
./status.sh: line 2: k: command not found
```

<details><summary>What is the cause, and what do you change?</summary>

The script runs in a new, non-interactive Bash. Aliases are not part of the environment, so they are not inherited, and such a shell does not expand aliases anyway. `export` cannot help either, because it works on variables. The message comes from line 2 **inside** the script, which shows that the script itself was found and started. Write `kubectl version` in the script.
</details>

**Card 2.** Alice owns the file. Other people can read it, but Alice cannot.

```text
$ id
uid=1000(alice) gid=1003(alice) groups=1003(alice),27(sudo),1000(developers)
$ ls -l notes.txt
----r--r-- 1 alice developers 3 Dec 22 18:18 notes.txt
$ cat notes.txt
cat: notes.txt: Permission denied
```

<details><summary>What is the cause, and what do you change?</summary>

Alice is the owner, so the kernel uses the owner bits, which are `---`. It stops there. That she is also in the group `developers`, and that others may read, does not matter, because the classes are not added together. As the owner she may still change the mode: `chmod u+r notes.txt`, or `u+rw` if she also has to edit it. No `sudo` is needed.
</details>

**Card 3.** An administrator has just added Alice to the group `reports`.

```text
$ getent group reports
reports:x:1005:alice
$ ls -ld /srv/reports
drwxrws--- 2 root reports 4096 Dec 22 18:13 /srv/reports
$ id -nG
alice sudo developers
$ ls /srv/reports
ls: cannot open directory '/srv/reports': Permission denied
```

<details><summary>What is the cause, and what do you change?</summary>

The group database lists Alice as a member, but the groups of her running shell, shown by `id -nG`, do not include `reports`. A running process keeps its groups, whatever the database says later. The directory is set up correctly, so changing its mode would be wrong. Normally Alice logs out and in again. If she wants to keep her session and `newgrp` is installed, `newgrp reports` starts a shell that has the group. Starting another `bash` does not help, because it inherits the old groups. Either way, `id -nG` must list `reports` before she tries again. (The `s` in the group bits makes new files in the directory inherit the group `reports`. It plays no part in this error.)
</details>

### Success Criteria

- [ ] **[Configure]** You can explain all four lines of Task 1, and a new shell knows the alias `k`.
- [ ] **[Debug]** You named the layer behind each of the two errors in Task 3, and `deploy.sh` runs by name from your home directory.
- [ ] **[Evaluate]** `secrets/` has mode `700` and `db.env` has mode `600`, and you can say why `600` fails for the directory.
- [ ] **[Diagnose]** `app.conf` belongs to you, contains both settings, and has no new rights for others.
- [ ] For each card, you pointed to the line that proves the cause.

**Use it on a real system:** pick one service on your machine and find out which user it runs as, for example with `ps aux`. Choose a file in `/etc` or `/var/log` and predict from `ls -l` and `ls -ld` whether that user can read it. Check with `sudo -u thatuser cat file > /dev/null`.

### Cleanup

The first block removes the project from Tasks 3 to 5, but only if you created it in Task 3. You also need it to repeat Task 3:

```bash
cd ~
if [ -e ~/lab-project/.made-by-lesson ]; then
  chmod 700 ~/lab-project/secrets 2> /dev/null
  rm -rf ~/lab-project
fi
```

The `chmod` helps if you stopped in the middle of Task 4, because `rm` cannot empty a directory without `x`. If the directory is still there afterwards, it has no marker. Look at what it contains, and delete it yourself only if you need nothing in it.

The second block removes the alias from Task 2. Run it when you have finished the whole exercise:

```bash
if sed -E -i --follow-symlinks "/^alias\s+k=(['\"]?)kubectl\1\s*#\s*kubedojo lab\s*$/d" ~/.bashrc; then
  grep 'kubedojo lab' ~/.bashrc || echo "the lab alias is gone"
fi
```

`sed` deletes a line only if it starts with this alias, with or without quotes, and holds the comment and nothing else. Spaces and tabs between the two make no difference. An alias `k` of your own stays. So does an empty line in front of the deleted one, which does no harm. It is safe to run the block twice. `--follow-symlinks` matters if your `~/.bashrc` is a link to a file kept elsewhere: without it, `sed` would replace the link with a copy.

The block should print `the lab alias is gone`. If it prints a line of your file instead, that line is indented or holds something else too, so look at the lines around it and remove only the lab part in an editor. If it prints an error, the alias may still be there: fix the cause and run the block again.

Then open a new terminal, which starts without the alias, the changed `PATH` and the exported variables.

## Sources

- [GNU Bash Manual: Bash Startup Files](https://www.gnu.org/software/bash/manual/bash.html#Bash-Startup-Files)
- [GNU Bash Manual: Aliases](https://www.gnu.org/software/bash/manual/bash.html#Aliases)
- [Linux man-pages: bash(1)](https://man7.org/linux/man-pages/man1/bash.1.html)
- [POSIX.1-2024: Environment Variables](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap08.html)
- [Linux man-pages: ls(1)](https://man7.org/linux/man-pages/man1/ls.1.html)
- [Linux man-pages: chmod(1)](https://man7.org/linux/man-pages/man1/chmod.1.html)
- [Linux man-pages: chown(1)](https://man7.org/linux/man-pages/man1/chown.1.html)
- [Linux man-pages: chown(2)](https://man7.org/linux/man-pages/man2/chown.2.html)
- [Linux man-pages: path_resolution(7)](https://man7.org/linux/man-pages/man7/path_resolution.7.html)
- [Linux man-pages: inode(7)](https://man7.org/linux/man-pages/man7/inode.7.html)
- [Linux man-pages: newgrp(1)](https://man7.org/linux/man-pages/man1/newgrp.1.html)
- [Linux man-pages: sudo(8)](https://man7.org/linux/man-pages/man8/sudo.8.html)
- [Ubuntu Server documentation: User management](https://documentation.ubuntu.com/server/how-to/security/user-management/)
- [Kubernetes documentation: Configure a Security Context](https://kubernetes.io/docs/tasks/configure-pod-container/security-context/)
- [Kubernetes documentation: RBAC](https://kubernetes.io/docs/reference/access-authn-authz/rbac/)

## Next Module

[Module 0.3: Process & Resource Survival Guide](../module-0.3-processes-resources/) teaches you how to inspect running processes, monitor resource pressure, and stop runaway work before it damages a Linux host or Kubernetes node.
