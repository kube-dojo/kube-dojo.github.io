---
citations_verified: true
revision_pending: false
title: "Module 1.4: Users & Permissions"
slug: linux/foundations/system-essentials/module-1.4-users-permissions
sidebar:
  order: 5
lab:
  id: "linux-1.4-users-permissions"
  url: "https://killercoda.com/kubedojo/scenario/linux-1.4-users-permissions"
  duration: "30 min"
  difficulty: "intermediate"
  environment: "ubuntu"
---

> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 80–110 minutes (reading and exercise)
>
> **Prerequisites**: [Module 1.3: Filesystem Hierarchy](../module-1.3-filesystem-hierarchy/), a shell, and an Ubuntu machine with `sudo` that you may break and rebuild, such as a virtual machine. A Kubernetes cluster is optional.

---

## What You'll Be Able to Do

After this module, you will be able to:

- **Trace** the identity of a process from an account name to the numbers that the kernel compares, and explain why the account and the running process can differ.
- **Diagnose** a refused operation by finding the gate that refused it: path, mount, mode bits, ACL mask, capability, or security module.
- **Design** owner, group, mode, setgid, and ACL for a shared directory, and prove the design with an account that must get in and one that must not.
- **Evaluate** capabilities, `sudo` rules, and PAM stacks by the rights that they really give.
- **Implement** a Kubernetes `securityContext`, and explain it with the same Linux rules.

## Why This Module Matters

Every `Permission denied` is the answer to one question: may this process do this to that object? The kernel answers it from a few facts, namely the numbers of the user and the groups, the permission bits, an access control list, capabilities, and sometimes a security module. Kubernetes adds an API on top, but it does not replace this check. A Pod with `runAsUser: 10001` that cannot write to its volume fails for the same reason as a service on a virtual machine.

The usual wrong answer is to widen permissions until the error disappears: `chmod 777`, `sudo`, a privileged container. The error is gone, and so is the protection, and nobody knows which rule was the problem.

This module teaches the other way. You find out who the process is, which object it touched, and which rule refused it. Then you change that one rule, and you test two things: that the right user gets in, and that a neighbour still does not.

**The examples** were run on Ubuntu 24.04 LTS. In the lesson they create only temporary directories and remove them again. They need the package `acl`, which small installations do not have: `sudo apt-get update && sudo apt-get install -y acl`.

## Analyze UID/GID Resolution

Names are for people. The kernel stores and compares numbers: a user ID (UID) and group IDs (GIDs). The account with UID `0` is the superuser because of that number, not because it is called `root`. ([credentials(7)](https://man7.org/linux/man-pages/man7/credentials.7.html), [passwd(5)](https://man7.org/linux/man-pages/man5/passwd.5.html))

Three local files connect names and numbers:

| File | Holds | Who may read it |
|---|---|---|
| [`/etc/passwd`](https://man7.org/linux/man-pages/man5/passwd.5.html) | Name, UID, primary GID, home directory, shell | Everybody |
| [`/etc/group`](https://man7.org/linux/man-pages/man5/group.5.html) | Group name, GID, list of members | Everybody |
| [`/etc/shadow`](https://man7.org/linux/man-pages/man5/shadow.5.html) | Password hashes and password ages | Only privileged programs, because hashes can be attacked offline |

These files are often not the whole answer. Programs ask the C library, and the library follows `/etc/nsswitch.conf`, the configuration of the Name Service Switch (NSS). It lists the sources for each database in order. A company may add [SSSD](https://documentation.ubuntu.com/server/explanation/intro-to/sssd/), which brings in users from Active Directory or LDAP and caches them for times without a network. So `cat /etc/passwd` shows one source, and `getent passwd NAME` shows what programs really get. ([nsswitch.conf(5)](https://man7.org/linux/man-pages/man5/nsswitch.conf.5.html))

```bash
getent passwd root
grep -E '^(passwd|group|shadow):' /etc/nsswitch.conf
id
id root
grep -E '^(Uid|Gid|Groups):' /proc/self/status
```

The commands look similar, but they answer two different questions:

- `id root` asks the **database**: which groups does this account have on paper?
- `id` without a name, and `/proc/PID/status`, ask a **process**: which numbers does it carry right now? ([proc_pid_status(5)](https://man7.org/linux/man-pages/man5/proc_pid_status.5.html))

The kernel looks only at the second answer.

**Pause and predict:** A service runs as `appsvc`. You add `appsvc` to the group `deploy`, and `id appsvc` lists the new group. The service still cannot read a file of that group. Why, and what do you do?

<details>
<summary>Check your prediction</summary>

A process gets its groups when it starts a session. A child [inherits them from its parent, and they survive `execve`](https://man7.org/linux/man-pages/man7/credentials.7.html). Nothing goes back and changes a process that already runs. `id appsvc` reads the database, so it shows the new group. `grep Groups /proc/PID/status` for the service still shows the old list. Restart the service. A person must log in again.
</details>

### Create Accounts With the Tools of the Distribution

| Task | Debian and Ubuntu | RHEL and Fedora |
|---|---|---|
| Account for a person | `sudo adduser USER` (asks for a password) | `sudo useradd -m USER`, then `sudo passwd USER` |
| Account for a service | `sudo adduser --system --group SERVICE_USER` | `sudo useradd --system --shell /sbin/nologin SERVICE_USER` |
| New group | `sudo addgroup GROUP` | `sudo groupadd GROUP` |
| Add a member | `sudo adduser USER GROUP` | `sudo usermod -aG GROUP USER` |

Do not forget the `-a` in the last command. Without it, [`usermod -G`](https://man7.org/linux/man-pages/man8/usermod.8.html) replaces the whole list and removes the user from every other extra group, which can include `sudo` or `wheel`. A service account needs no password and no login shell.

### Two Traps With Lasting Effects

**A changed UID leaves files behind.** Files store the number, not the name. `usermod -u` corrects the files inside the home directory of the user. [Files anywhere else keep the old number](https://man7.org/linux/man-pages/man8/usermod.8.html), and if somebody later gets that number, they own those files. Find them before you change anything, for example with `sudo find /srv /var -xdev -uid 1001 -ls`. Then correct only these paths. Never run `chown -R` over a tree that you have not listed.

**A locked password does not close every door.** `passwd -l` stops the password, but [an SSH key still works](https://documentation.ubuntu.com/server/how-to/security/user-management/). To shut out an account, look at its keys, its running sessions, its `sudo` rights, and its groups as well. Some groups are as strong as `sudo`: Docker's documentation says that the group `docker` [grants root-level privileges](https://docs.docker.com/engine/install/linux-postinstall/).

## Diagnose Syscall Permission Decisions

You now know who asks. The next question is which check refuses. A process asks through a system call such as `openat`, and the kernel walks through several gates. The first gate that says no ends the request:

```mermaid
flowchart TD
    A["Process asks for an operation<br/>openat, mkdir, execve"] --> B{"Every directory of the path open?<br/>x bit, or a capability"}
    B -->|no| X["EACCES<br/>Permission denied"]
    B -->|yes| C{"Write to a read-only mount<br/>or an immutable file?"}
    C -->|read-only mount| R["EROFS<br/>Read-only file system"]
    C -->|immutable file| P["EPERM<br/>Operation not permitted"]
    C -->|no| D{"Mode bits or ACL<br/>allow it?"}
    D -->|yes| L{"Security module<br/>AppArmor or SELinux allows it?"}
    D -->|no| E{"Capability that overrides<br/>file permissions?"}
    E -->|no| X
    E -->|yes| L
    L -->|yes| G["Operation goes ahead"]
    L -->|no| X
```

Three details of this picture explain many confusing cases:

- **The path comes first.** A file with mode `644` is out of reach if one directory above it lacks `x` for you. ([path_resolution(7)](https://man7.org/linux/man-pages/man7/path_resolution.7.html))
- **Capabilities come after the mode bits, as an exception.** Root is refused by the bits like everybody else and then passes, because it holds [`CAP_DAC_OVERRIDE`](https://man7.org/linux/man-pages/man7/capabilities.7.html). The same is true for a locked directory in the path. So a test as root proves nothing about your service.
- **The security module can only refuse.** It runs after the other checks and cannot repair a missing permission. ([Linux Security Modules](https://docs.kernel.org/security/lsm.html))

The message is a first hint, not a diagnosis. Compare two refusals:

```bash
sudo -u nobody cat /etc/shadow
sudo -u nobody chmod 644 /etc/hostname
sudo namei -l /etc/shadow
```

The first command prints `Permission denied` (`EACCES`): a permission rule said no. The second prints `Operation not permitted` (`EPERM`): no permission bit can allow this, because [only the owner of a file or a process with `CAP_FOWNER`](https://man7.org/linux/man-pages/man2/chmod.2.html) may change its mode. The third command lists every step of the path with its owner and mode, so that you see a locked directory at once. Use `sudo` for `namei`, because it must be able to look behind the locked directory.

| Evidence | Command | What it answers |
|---|---|---|
| Identity of the process | `grep -E '^(Uid\|Gid\|Groups)' /proc/PID/status` | Who asks? |
| Every step of the path | `sudo namei -l /full/path` | Which directory or file stops the walk? |
| Access control list | `sudo getfacl -p /full/path` | Is there more than the mode bits, and what does the mask cut? |
| Mount options | `findmnt -T /full/path` | Is the filesystem read-only? |
| Immutable flag | `sudo lsattr -d /full/path` | Is there an `i`? |
| Security module | `sudo journalctl -k \| grep -i denied` | Did AppArmor or SELinux refuse? |

Always repeat the failed operation as the actor that failed, for example with `sudo -u appsvc cat /srv/app/config.yml`. Even that is not the same as the service. systemd can restrict a unit further: with [`ProtectSystem=` or `ReadOnlyPaths=`](https://man7.org/linux/man-pages/man5/systemd.exec.5.html), a service sees a read-only filesystem where your shell can write. So the last test is always the service itself.

**Pause and predict:** `/srv/app/config.yml` has mode `644` and belongs to `root:deploy`. The directory `/srv/app` has mode `700` and belongs to `root:root`. A service in the group `deploy` cannot read the file. A colleague wants to change the file to `666`. What would that change?

<details>
<summary>Check your prediction</summary>

Nothing for the service. The walk stops at `/srv/app`, before the kernel looks at the file, so no mode on the file can help. It would only prepare a new problem: once the directory is open, everybody could write to the file. The service needs `x` on the directory. `root:deploy` with mode `750` gives it to the group and to nobody else.
</details>

## Design File Modes, Special Bits, and umask

Every file has three classes with the bits read (`r`), write (`w`), and execute (`x`): owner, group, and other. The kernel uses **exactly one** class, the first that matches. If you own the file, only the owner bits count, even if the group bits would give you more. You can see this with your own file:

```bash
( set -e
PERM_DIR=$(mktemp -d /tmp/perms-demo.XXXXXXXX)
[[ $PERM_DIR == /tmp/perms-demo.???????? && -d $PERM_DIR ]] && (( BASH_SUBSHELL )) && trap '[[ ${PERM_DIR:-} == /tmp/perms-demo.???????? && -d $PERM_DIR ]] && rm -rf -- "$PERM_DIR"' EXIT && trap 'exit 1' INT TERM
echo hello > "${PERM_DIR:?Run the whole block}/note"; chmod 077 "${PERM_DIR:?Run the whole block}/note"; cat "${PERM_DIR:?Run the whole block}/note" || true )
```

`cat` prints `Permission denied`. The bits of the file would let everybody else read it. You are refused, because you are the owner and the owner class is empty.

For a directory, the bits mean something else: `r` lists the names, `w` creates and deletes entries, and `x` lets you pass through. This has a surprising result. To delete a file you need `w` and `x` on its **directory**. The mode of the file itself does not matter.

| Octal | Symbolic | Common use | What to check |
|---|---|---|---|
| `600` | `rw-------` | Private keys, tokens | The owner is the account that needs it |
| `640` | `rw-r-----` | Configuration that a service reads through its group | The running process has the group |
| `644` | `rw-r--r--` | Public configuration | No secret inside, because everybody can read it |
| `700` | `rwx------` | Private directory | Nobody else has to pass through |
| `750` | `rwxr-x---` | Directory of a service, readable for its group | The directories above it are open enough |
| `755` | `rwxr-xr-x` | Programs and public directories | Everybody may enter and list |
| `1777` | `rwxrwxrwt` | Shared temporary directory such as `/tmp` | The sticky bit is set |
| `2775` | `rwxrwsr-x` | Shared project directory | setgid is set, so that new files keep the group |

The fourth digit in the last two rows sets a special bit. There are three ([inode(7)](https://man7.org/linux/man-pages/man7/inode.7.html)):

| Bit | On a program | On a directory |
|---|---|---|
| setuid (`4000`) | Runs with the rights of the file's owner. `passwd` needs it to write `/etc/shadow`. | No effect on Linux |
| setgid (`2000`) | Runs with the rights of the file's group | New entries get the group of the directory, and new subdirectories get the bit too |
| sticky (`1000`) | No effect on Linux | Only the owner of an entry, the owner of the directory, or a privileged process may delete or rename the entry |

A setuid program that belongs to root is a door to root for every user who may start it, so a mistake in it is serious. List these programs, and ask about each one that no package installed:

```bash
sudo find /usr -xdev -perm -4000 -ls
```

Scanning all of `/usr` also finds setuid executables reached through symlinks. On Ubuntu 26.04, find the actual sudo binary with `readlink -f "$(command -v sudo)"`.

### umask: What New Files Get

A program asks for a mode when it creates a file, usually `666` for files and `777` for directories. The `umask` of the process takes bits away from that. It never adds any:

```bash
( set -e
PERM_DIR=$(mktemp -d /tmp/perms-umask.XXXXXXXX)
[[ $PERM_DIR == /tmp/perms-umask.???????? && -d $PERM_DIR ]] && (( BASH_SUBSHELL )) && trap '[[ ${PERM_DIR:-} == /tmp/perms-umask.???????? && -d $PERM_DIR ]] && rm -rf -- "$PERM_DIR"' EXIT && trap 'exit 1' INT TERM
(umask 022 && touch "${PERM_DIR:?Run the whole block}/open" && mkdir "${PERM_DIR:?Run the whole block}/open-dir")
(umask 077 && touch "${PERM_DIR:?Run the whole block}/private" && mkdir "${PERM_DIR:?Run the whole block}/private-dir")
ls -l "${PERM_DIR:?Run the whole block}" )
```

With `022` you get `644` and `755`, with `077` you get `600` and `700`. The parentheses start a subshell, so your own shell keeps its `umask`. The value belongs to a process, like the groups. This is why a shared directory works for one colleague and not for another: they have different `umask` values. ([umask(2)](https://man7.org/linux/man-pages/man2/umask.2.html))

### Choose the Mode From the Work

Start with who has to do what. Suppose a team publishes releases into one directory, and a service reads them. `root` owns the directory, so that no team member can change its rights. The team is the group and may write. setgid keeps new files in the group. Now each bit has a reason that you can defend in a review.

Take care with recursive changes. `chmod -R g+w /srv/app` also hits scripts, sockets, and a copied private key. If you really need to repair a tree, treat directories and files separately with `find -type d` and `find -type f`, and look at the list before you change it.

## Design POSIX ACLs for Exceptions and Defaults

Mode bits know one owner and one group. What if the team may write, and one audit account may only read? You could invent another group, but the file still has only one. An access control list (ACL) adds entries for further users and groups. ([acl(5)](https://man7.org/linux/man-pages/man5/acl.5.html))

An ACL brings one new idea, the **mask**. It is the upper limit for all named users, all groups, and the owning group. Only the owner and "other" are outside it. As soon as a file has an ACL, the middle three bits in `ls -l` show the mask and not the rights of the group. And `chmod g=...` changes the mask. That is how a harmless `chmod` breaks an ACL. Run both blocks in the same Bash terminal; if a command prints `acl_lab: command not found`, run the first block first:

```bash
acl_setup() {
  if [[ -v ACL_DIR ]]; then echo "Run the clean-up block below first, or open a new terminal" >&2; return 1; fi
  local dir; dir=$(mktemp -d /tmp/perms-acl.XXXXXXXX) && [[ $dir == /tmp/perms-acl.???????? && -d $dir ]] || return 1; ACL_DIR=$dir
  acl_lab() { [[ ${ACL_DIR:-} == /tmp/perms-acl.???????? && -d $ACL_DIR && ! -L $ACL_DIR ]] || { echo "ACL demo directory missing; run the first block" >&2; return 1; }; if (( $# )); then "$@"; fi; }
}
acl_setup && acl_lab chmod 755 "${ACL_DIR:?}" && (acl_lab && echo hello > "${ACL_DIR:?}/report") &&
  acl_lab chmod 640 "${ACL_DIR:?}/report" && acl_lab setfacl -m u:nobody:rw "${ACL_DIR:?}/report" && acl_lab ls -l "${ACL_DIR:?}/report" &&
  acl_lab sudo -u nobody sh -c 'echo one >> "$1/report"' _ "${ACL_DIR:?}" && echo "write works" &&
  acl_lab chmod 640 "${ACL_DIR:?}/report" && acl_lab getfacl -p "${ACL_DIR:?}/report" &&
  acl_lab && { sudo -u nobody sh -c 'echo two >> "$1/report"' _ "${ACL_DIR:?}" || echo "write refused"; }
```

After `setfacl`, `ls -l` shows `-rw-rw----+`. The `+` says that there is an ACL, and the `rw-` in the middle is the mask. The second `chmod 640` looks like a change that changes nothing, but it sets the mask to `r--`. `getfacl` shows the result:

```text
user::rw-
user:nobody:rw-			#effective:r--
group::r--
mask::r--
other::---
```

The entry for `nobody` still says `rw-`. The comment `#effective` tells the truth. Repair the mask, not the entry, and remove the example:

```bash
acl_lab setfacl -m m::rw "${ACL_DIR:?}/report" &&
  acl_lab sudo -u nobody sh -c 'echo two >> "$1/report"' _ "${ACL_DIR:?}" && echo "write works again" &&
  acl_lab rm -rf -- "${ACL_DIR:?}" && unset ACL_DIR && unset -f acl_lab
```

**Pause and predict:** On another file, `ls -l` shows `-rw-rw-r--+`. A user who belongs only to the owning group cannot write. The colleague says: "The group has `rw-`, so it must be AppArmor." Which command do you run first, and what do you expect to see?

<details>
<summary>Check your prediction</summary>

Run `getfacl`. The `rw-` in the middle is the mask, so it says only that some entry **may** have write permission. The owning group has its own line, `group::`, and you should expect `group::r--` there. The right to write belongs to somebody else, for example to a named user. An AppArmor message in the kernel log would be a reason to change your mind; the output of `ls -l` is not.
</details>

### Default ACLs: Rights for Files That Do Not Exist Yet

A directory can also carry a **default ACL**. New entries inherit it, and for them [the `umask` is ignored](https://man7.org/linux/man-pages/man2/umask.2.html). The mode that the program asks for still limits the result. So `touch`, which asks for `666`, gives a file that the group can write. For a program that asks for `600`, the mask becomes `---`, and the inherited entries have no effect.

Three more rules prevent surprises. The default ACL has an entry for "other" too. If you do not set it, `setfacl` copies it from the directory, so in a `2775` directory everybody can read the new files, even files of a user with `umask 077`. Set `d:o::-` if you do not want that. A default ACL also changes nothing for files that already exist. And in `setfacl`, a capital `X`, as in `g:deploy:rwX`, gives execute permission [only to directories and to files that are already executable for somebody](https://man7.org/linux/man-pages/man1/setfacl.1.html), so data files do not become programs.

| You need | Use | Because |
|---|---|---|
| One team shares a directory, all with `umask 002` | Group and setgid (`2775`) | `ls -l` tells the whole story |
| One more account needs a different right | ACL entry for that account | No new group, and no wider rights for others |
| New files must be shared whatever the `umask` is | setgid and a default ACL | The default ACL replaces the `umask` |
| Many accounts with many different rights | A better directory layout | A long ACL is hard to review |

ACLs get lost easily. `cp` without `-a` and `tar` without `--acls` do not keep them, and the restored file can even be more open than the original. In a test, a file whose owning group could only read came back from `tar` with write permission for that group, because the old mask had become the group bits. Record them with `getfacl -R`, and test one restore. Entries are stored as numbers, like owners. Inside a container the same number can have another name or none, so write down the number when hosts and containers share files.

## Evaluate Capabilities Instead of Treating Root as One Bit

So far, root was the exception that passes every gate. Linux divides this power into about 40 separate rights, the **capabilities**. A process can hold one of them without being root, and a root process can lack most of them, as in a container. ([capabilities(7)](https://man7.org/linux/man-pages/man7/capabilities.7.html))

| Capability | What it allows | Why you should hesitate |
|---|---|---|
| `CAP_DAC_OVERRIDE` | Ignores the mode bits and ACLs of files | All the work of the last two sections has no effect on this process |
| `CAP_FOWNER` | Changes mode and ACL of files that belong to others | The process can open any door for itself |
| `CAP_NET_BIND_SERVICE` | Listens on privileged ports, by default those below 1024 | Harmless in comparison, but a higher port often makes it unnecessary |
| `CAP_NET_ADMIN` | Changes interfaces, routes, and firewall rules | An application does not need to change the network of the machine |
| `CAP_NET_RAW` | Builds raw packets, as `ping` may do | Can imitate other senders in the local network |
| `CAP_SYS_PTRACE` | Reads and changes other processes | Their memory holds passwords and keys |
| `CAP_SETUID`, `CAP_SETGID` | Takes on another identity | One step to UID 0 |
| `CAP_SYS_ADMIN` | Mounts filesystems and much more | So broad that the manual page warns against it; treat it as root |

A process has several sets of capabilities. Three matter for daily work. The **effective** set holds what the kernel checks now. The **bounding** set limits what the process can gain when it starts another program. The **ambient** set is passed on to ordinary programs that the process starts. Look at them, and at the programs that carry a capability in their file:

```bash
getcap -r /usr/bin /usr/sbin 2>/dev/null
grep '^Cap' /proc/self/status
awk '/^CapEff:/ {print $2}' /proc/1/status
capsh --decode="$(awk '/^CapEff:/ {print $2}' /proc/1/status)"
```

Each value is a bit mask in hexadecimal, with one bit for each capability, and `capsh` turns it into names. The effective set of your shell is empty. PID 1 of the machine has all of them.

A process that is not root can get a capability in two usual ways:

| Way | Who gets the right | Use it for |
|---|---|---|
| File capability, set with `setcap` | Every user who may start this file | A small program with one purpose, whose execute permission you control |
| [`AmbientCapabilities=`](https://man7.org/linux/man-pages/man5/systemd.exec.5.html) in a systemd unit | This one service | Services, because nothing changes for other users |

A file capability belongs to the file, not to the name. A copy does not have it, and [a change of owner or group removes it](https://man7.org/linux/man-pages/man2/chown.2.html), so run `setcap` last. Never put one on an interpreter or a shell: `setcap` on `python3` gives the right to every script of every user. And if a process has the flag `no_new_privs`, starting a program [gives no new rights](https://man7.org/linux/man-pages/man2/PR_SET_NO_NEW_PRIVS.2const.html), neither through setuid nor through file capabilities.

**Pause and predict:** A Python service runs as `appsvc` under systemd and must listen on port 443. There are three proposals: remove `User=appsvc`, run `setcap` on the system Python interpreter binary, or add `AmbientCapabilities=CAP_NET_BIND_SERVICE` to the unit. Who gets which right in each case? Which one do you choose?

<details>
<summary>Check your prediction</summary>

Without `User=`, the service runs as root and gets everything. With `setcap` on the interpreter, every user of the machine can listen on every port with a Python script. With the line in the unit, one service gets one right. Choose the unit. Before that, ask whether the service needs port 443 itself. If a proxy or a load balancer stands in front, a port such as 8443 needs no capability at all.
</details>

## Evaluate sudo, PAM, and Policy Files

A capability belongs to a program. `sudo` answers another need: a person or an automation account must run one command as root. The rules stand in `/etc/sudoers` and in files under `/etc/sudoers.d/`. ([sudoers(5)](https://man7.org/linux/man-pages/man5/sudoers.5.html))

```text
releasebot  ALL = (root)  NOPASSWD:  /usr/bin/systemctl restart app.service
who         where  as whom  tag       which command with which arguments
```

A rule is as narrow as its command. Read it with these questions:

- **Are the arguments fixed?** With arguments in the rule, only exactly this call is allowed: `stop` or one more option is refused. A command without arguments in the rule allows **every** argument. A `*` in the arguments [also matches spaces](https://man7.org/linux/man-pages/man5/sudoers.5.html), so it can stand for several words. Classic `sudo` on Ubuntu 24.04 accepts wildcards in command arguments, while Ubuntu 26.04's default `sudo-rs` rejects them in `visudo`.
- **Can the command start other programs?** An editor or a pager can open a shell, and that shell is root. `NOPASSWD: /usr/bin/vi /etc/app.conf` therefore means "may become root". For editing there is `sudoedit`: it works on a copy with the rights of the user.
- **Is root needed at all?** Every user may run `systemctl status`, so it does not belong in the rule.
- **Who types the password?** `sudo` asks for the password of the user who calls it. For people this is a useful stop, so leave out `NOPASSWD`. An automation account has no password to type. There, `NOPASSWD` on one exact command is right, and `NOPASSWD: ALL` is root without a question.

Order matters when you install a rule. After a syntax error, `sudo` before version 1.9.3 refuses to work for everybody. Newer versions [drop the rest of the bad line](https://man7.org/linux/man-pages/man5/sudoers.5.html), so a rule can silently mean something else than you wrote. So check a draft first, and copy only a good draft into place:

```bash
( set -e
SUDO_DRAFT=$(mktemp /tmp/sudoers-draft.XXXXXXXX)
[[ $SUDO_DRAFT == /tmp/sudoers-draft.???????? && -f $SUDO_DRAFT ]] && (( BASH_SUBSHELL )) && trap '[[ ${SUDO_DRAFT:-} == /tmp/sudoers-draft.???????? && -f $SUDO_DRAFT ]] && rm -f -- "$SUDO_DRAFT"' EXIT && trap 'exit 1' INT TERM
cat > "${SUDO_DRAFT:?Run the whole block}" <<'EOF'
releasebot ALL=(root) NOPASSWD: /usr/bin/systemctl restart app.service
EOF
sudo visudo -cf "${SUDO_DRAFT:?Run the whole block}"
)
```

`parsed OK` means that the syntax is right. It does not mean that the rule is safe. The next step would be `sudo install -m 440 -o root -g root DRAFT_FILE /etc/sudoers.d/releasebot`, and then a test with `sudo -l -U releasebot`. Keep a root shell open until the test has passed. Do not give the file a name with a dot: `sudo` [skips such files](https://man7.org/linux/man-pages/man5/sudoers.5.html) without a message.

### Who Did What?

`sudo` writes to the system log. On Ubuntu 24.04 and 26.04, read it with `sudo journalctl -t sudo`. Classic sudo supports `Defaults logfile=/var/log/sudo.log` for a separate log. Ubuntu 26.04 defaults to `sudo-rs`, which [does not support `logfile`](https://github.com/trifectatechfoundation/sudo-rs).

These logs show commands. To see who changed the rules themselves, use the audit system (package `auditd`). This rule records every write and every change of attributes in the directory. Put it into a file such as `/etc/audit/rules.d/sudoers.rules` and load it with `sudo augenrules --load`:

```text
-a always,exit -F arch=b64 -F dir=/etc/sudoers.d -F perm=wa -F key=sudoers-policy
```

`sudo ausearch -k sudoers-policy` then finds the events. Many guides use the short form `-w /etc/sudoers.d -p wa`. It still works, but [the manual calls it deprecated](https://man7.org/linux/man-pages/man7/audit.rules.7.html). Send logs to another machine: whoever is root here can change them here.

### Read PAM Stacks, Not Just PAM Names

`sudo`, `login`, and SSH do not check passwords themselves. They ask PAM, the Pluggable Authentication Modules, and each service has a file in `/etc/pam.d/`. ([PAM(8)](https://man7.org/linux/man-pages/man8/pam.8.html))

A PAM file is a stack: the lines of one type run from top to bottom, and together they give one answer. Each line has a type, a control field, and a module. The types answer different questions: `auth` proves who the caller is, `account` checks whether that account may use the service now, `password` changes credentials, and `session` prepares and tears down the login session.

The control field says what the result of one module does to the answer of the whole stack:

| Control | If the module succeeds | If the module fails |
|---|---|---|
| `required` | Counts as a success, the stack continues | The stack fails in the end, but the remaining modules still run |
| `requisite` | Counts as a success, the stack continues | The stack fails at once |
| `sufficient` | The stack succeeds at once, unless a `required` module failed before | Ignored, the stack continues |
| `optional` | Matters only if no other module decides | Ignored, the stack continues |

Each keyword is a short form of a longer notation in square brackets. `required`, for example, stands for `[success=ok new_authtok_reqd=ok ignore=ignore default=bad]`. Look at `ignore=ignore`: a module can also answer "do not count me", and then a `required` line decides nothing. The form `[default=die]` leaves no such gap: whatever the module answers, the stack ends there and fails. ([pam.d(5)](https://man7.org/linux/man-pages/man5/pam.d.5.html))

:::caution[Do not try PAM changes on a machine that you need]
A mistake in `/etc/pam.d/` can lock everybody out, root included, or let everybody in. Read the example below; do not copy it over a real login file. If you want to run it, use a container or a virtual machine that you can delete. When you must change a real server, copy the file first and keep a second root session open. Then test a right **and** a wrong password in a new session before you close the old one. On Debian and Ubuntu, `login`, `su`, `sudo`, and SSH all include `/etc/pam.d/common-auth`, so one edit there changes them together.
:::

This excerpt locks an account for 15 minutes after five wrong passwords. It follows the second example in the manual page of [pam_faillock(8)](https://man7.org/linux/man-pages/man8/pam_faillock.8.html):

```text
# Excerpt for a service named "demo"; the files of a distribution look different
# type     control         module            arguments
auth       required        pam_env.so
auth       requisite       pam_faillock.so   preauth silent deny=5 unlock_time=900
auth       sufficient      pam_unix.so
auth       [default=die]   pam_faillock.so   authfail deny=5 unlock_time=900
auth       required        pam_deny.so
account    required        pam_faillock.so
account    required        pam_unix.so
password   required        pam_unix.so
session    required        pam_limits.so
```

Follow a wrong password through the `auth` lines. `pam_env` only sets variables, and it does not refuse. The `preauth` line succeeds as long as the account is not locked. `pam_unix` checks the password and fails, and a `sufficient` line ignores that failure. Then `authfail` records the failure. Its own answer is [`PAM_IGNORE`](https://github.com/linux-pam/linux-pam/blob/v1.5.3/modules/pam_faillock/pam_faillock.c), which means "do not count me", and `[default=die]` turns this answer into a refusal and ends the stack. A right password never gets that far: `pam_unix` succeeds, and `sufficient` ends the stack with a success. After that, the `account` line of `pam_faillock` resets the counter.

**Pause and predict:** A colleague finds `[default=die]` hard to read. They write `required` in its place and remove the `pam_deny` line, because "`required` already means that it must pass". What happens to a user with a wrong password?

<details>
<summary>Check your prediction</summary>

The user gets in. `authfail` answers `PAM_IGNORE`, and `required` contains `ignore=ignore`, so this line does not count. The failure of `pam_unix` was ignored as well. Only successes are left, such as that of the `preauth` line, and so the whole stack succeeds. The lock does not help either: the `account` line sees a successful login and resets the counter. In a test on Ubuntu 24.04, this version accepted six wrong passwords in a row.

Two lines of the excerpt prevent this: `[default=die]` turns every answer of the module into a refusal, and `pam_deny.so` at the end refuses whatever no line has accepted. The same reading finds another mistake, the line `auth sufficient pam_permit.so` before the password check: [pam_permit(8)](https://man7.org/linux/man-pages/man8/pam_permit.8.html) always succeeds, and `sufficient` ends the stack there. In every review, ask which line refuses a wrong password, and then test one.
</details>

### Which File Decides What?

Four files are often mixed up. Before you change one, make sure that it decides your question at all:

| File | Decides | Does not decide |
|---|---|---|
| `/etc/pam.d/SERVICE` | How a service checks people and prepares their session | What they may do afterwards |
| [`/etc/login.defs`](https://man7.org/linux/man-pages/man5/login.defs.5.html) | Defaults for new accounts: UID ranges, password ages, mode of the home directory | Accounts that already exist |
| [`/etc/security/limits.conf`](https://man7.org/linux/man-pages/man5/limits.conf.5.html) | Limits such as open files, for sessions that go through [`pam_limits`](https://man7.org/linux/man-pages/man8/pam_limits.8.html) | Limits of systemd services; use `LimitNOFILE=` in the unit |
| `/etc/sudoers.d/*` | Which commands a user may run as another user | Whether the user may log in |

## Implement Kubernetes SecurityContext and User Namespace Patterns

A container is a process with these same numbers and rights. The `securityContext` of a Pod sets them ([Kubernetes: security context](https://kubernetes.io/docs/tasks/configure-pod-container/security-context/)):

| Field | What it sets in Linux |
|---|---|
| `runAsUser`, `runAsGroup` | UID and primary GID of the process |
| `runAsNonRoot: true` | Nothing; the kubelet refuses to start a container that would run as UID 0 |
| `fsGroup` | An extra group for the process, and the group of supported volumes |
| `fsGroupChangePolicy: OnRootMismatch` | Skips the slow change of all files if the top directory of the volume is already right. It has no effect on `emptyDir`, `configMap`, and `secret` volumes. |
| `allowPrivilegeEscalation: false` | The flag `no_new_privs` |
| `capabilities.drop`, `capabilities.add` | The capability sets, with names without `CAP_` |
| `readOnlyRootFilesystem: true` | A read-only mount, so a write ends with `EROFS` and not with `EACCES` |

The Pod Security Standard "Restricted" [demands most of this](https://kubernetes.io/docs/concepts/security/pod-security-standards/): not root, no privilege escalation, a seccomp profile, and `drop: ["ALL"]`. Only `NET_BIND_SERVICE` may be added again.

But this one addition often does nothing. When a container starts with a UID other than 0, the kernel [clears its effective and permitted sets](https://github.com/kubernetes/enhancements/blob/master/keps/sig-security/2763-ambient-capabilities/README.md). Kubernetes has no field for the ambient set, and `allowPrivilegeEscalation: false` blocks file capabilities. So the capability stays in the bounding set, as a limit without a right. For a low port, use one of these instead:

1. Let the application listen on a port such as 8080. The Service can still offer port 80.
2. Set the sysctl [`net.ipv4.ip_unprivileged_port_start`](https://kubernetes.io/docs/tasks/administer-cluster/sysctl-cluster/) for the Pod. Kubernetes counts it as safe, because it applies only inside the network namespace of the Pod.

containerd [lowers this limit to 0 by default](https://github.com/containerd/containerd/blob/main/docs/cri/config.md) since version 2.0. Then even a process without any capability can use port 80, and a manifest that "needs" the capability seems to work for the wrong reason.

### The Same Number, Seen From Two Sides

A **user namespace** gives a container its own table of numbers. Root inside can be an ordinary, powerless number outside. ([user_namespaces(7)](https://man7.org/linux/man-pages/man7/user_namespaces.7.html)) This picture shows a range that starts at 100000:

```mermaid
flowchart LR
    A[In the container<br/>UID 0 root] -->|mapping<br/>0 to 100000| B[On the host<br/>UID 100000]
    C[In the container<br/>UID 10001 app] -->|mapping<br/>10001 to 110001| D[On the host<br/>UID 110001]
    B --> E[Permission check for a host file<br/>uses the host number]
    D --> E
    E --> F{Owner, group, mode, ACL<br/>of the host file}
    F -->|allows| G[Access]
    F -->|refuses| H[EACCES]
```

In Kubernetes, `hostUsers: false` in the Pod spec turns this on. The feature is [stable since version 1.36](https://kubernetes.io/docs/concepts/workloads/pods/user-namespaces/); version 1.35 has it as beta. It needs a runtime and filesystems that support it.

Rootless Podman (package `podman`) uses the same idea with one difference. Root in the container is **you**, and all other numbers come from the range that `/etc/subuid` gives to your account. On an Ubuntu 24.04 machine with the user ID 1001:

```text
$ grep "^$(id -un):" /etc/subuid
runner:165536:65536
$ podman unshare cat /proc/self/uid_map
         0       1001          1
         1     165536      65536
```

Read the second table from left to right: first number inside, first number outside, how many. A file that UID 1000 creates in the container belongs to 165536 + 999 = 166535 on the host. So if a container cannot write to a mounted host directory, calculate the host number first. [`podman unshare`](https://docs.podman.io/en/latest/markdown/podman-unshare.1.html) `chown 1000:1000 DIR` then sets the owner in the numbers of the container.

Two words sound alike and mean different things. A **non-root** container runs its process as a UID other than 0. A **rootless** container is started by an ordinary user, without a root service on the host. Each of them limits another risk, and you can combine them.

## Patterns and Anti-Patterns

| Situation | Anti-pattern, and what it costs | Pattern, and why it holds |
|---|---|---|
| A service gets `Permission denied` | `chmod -R 777`: everybody can change code and data, and the cause stays unknown | Find the gate, change one rule, test the service and a neighbour |
| Several services on one machine | One shared account: a mistake in one service opens the data of all | One account for each service, with its own directories |
| A team shares files | `chown -R` after every release: always too late, and one wrong path breaks the system | setgid, and a default ACL if the `umask` differs |
| Automation needs root for one step | `NOPASSWD: ALL`: whoever controls the job controls the machine | One exact command in `sudoers`, checked before it is installed |
| A Pod cannot write to its volume | `runAsUser: 0` or `privileged: true`: the volume works, and the protection is gone | A fixed UID, and `fsGroup` or the right owner on the volume |
| A Pod needs a low port | `add: ["SYS_ADMIN"]` until it works: almost root on the node | A high port behind a Service |

How narrow must a right be? Choose the first line that is enough:

| If the right is for | Use |
|---|---|
| One process and its own files | Owner and mode |
| A group of people or services | Group and setgid |
| One more account | ACL entry |
| One privileged operation of a service | One capability, in its unit |
| One administrative command of a person | One `sudo` rule |
| More than that | A new design; ask why the task needs so much |

Whatever you change, leave a note that somebody else can test: who, what, which object, by which rule, and who is still refused. For example: "UID 10001 can write to `/data`, because `fsGroup: 20001` owns the volume. Tested with the application; UID 10002 is refused." If you cannot write this sentence, you have not found the cause yet.

## Did You Know?

- **A process can belong to 65,536 extra groups.** Before Linux 2.6.4, the limit was 32. ([credentials(7)](https://man7.org/linux/man-pages/man7/credentials.7.html))
- **Linux ignores the setuid bit on scripts.** [execve(2)](https://man7.org/linux/man-pages/man2/execve.2.html) honours it only for binary programs.
- **The number 65534 often means "unknown here".** In a user namespace, an owner without a mapping [appears as this number](https://man7.org/linux/man-pages/man7/user_namespaces.7.html), which many systems call `nobody`.
- Kubernetes capability names omit the `CAP_` prefix in YAML, so `NET_BIND_SERVICE` in a manifest maps to Linux `CAP_NET_BIND_SERVICE`.

## Common Mistakes

| Mistake | Why It Hurts | Better Operator Move |
|---|---|---|
| Fixing a refusal with `chmod 777` | Every account gets every right, and the real cause stays unknown | Find the gate that refused, and change only that one |
| Reading only `/etc/passwd` | Accounts can come from SSSD, LDAP, or another source | Use `getent`, and read `/etc/nsswitch.conf` |
| Adding a user to a group and testing with `id NAME` | The database is new, but the running process keeps its old groups | Read `/proc/PID/status`, then restart the service or log in again |
| Testing as root | Root passes gates that stop the service | Repeat the operation as the account that failed, and then with the service itself |
| Reading the middle bits of `ls -l` as group rights when a `+` follows | They show the mask, not the rights of the group | Read `getfacl` |
| Setting a file capability first and the owner second | The change of owner removes the capability | Owner, mode, and then `setcap` |
| Trusting `visudo -c` | It checks the syntax and not what the rule allows | List with `sudo -l -U NAME`, and test a command that must be refused |
| Testing a PAM change with the right password only | A stack that accepts everything passes this test | Test a wrong password, and the right one on a locked account |
| Adding `NET_BIND_SERVICE` to a Pod with a UID other than 0 | The process does not get the right | Use a high port behind a Service |

## Quiz

<details>
<summary><code>getent passwd appsvc</code> returns a user, but <code>/etc/passwd</code> has no line for <code>appsvc</code>. A systemd service with <code>User=appsvc</code> fails after every reboot and works when you start it by hand ten minutes later. What do you investigate, and which two repairs can you defend?</summary>

The account comes from another source, so read the `passwd:` line in `/etc/nsswitch.conf`. The missing line in the file is not a fault by itself. The timing is the clue: right after the boot, the directory service may not be reachable yet, so the name cannot be turned into a number. Confirm it in the journal of the unit and of SSSD. One repair is a local system account, which suits a service that must start without a network. The other is to keep the central account and to start the unit only after SSSD, with its cache enabled. A higher file permission would repair nothing, because the kernel was never asked about a file.
</details>

<details>
<summary>An administrator changed the UID of <code>appsvc</code> from 1001 to 2001 with <code>usermod -u</code>. A month later, a new employee gets UID 1001 and reports: "I can read and change files in <code>/srv/app/data</code> that are not mine." What happened, and what do you do first?</summary>

`usermod -u` corrected only the home directory. The files in `/srv/app/data` kept the number 1001, and that number now means the new employee. First list all files with the old number, with `find` and `-uid 1001` on each filesystem of the machine, because the list shows how far the problem goes. Then give exactly the files of the service to 2001. Files that the employee has created since then must keep 1001, so a blind `chown` of everything with this number would be the next mistake. Check also whether the service has really been able to write during this month.
</details>

<details>
<summary><code>/srv/app/releases</code> is <code>root:deploy</code> with mode <code>2775</code>. In it lies <code>policy.txt</code>, <code>root:root</code> with mode <code>644</code>. No member of <code>deploy</code> can edit the file. One morning it has other content and another owner. No root access was used. How is that possible, and how do you prevent it?</summary>

To delete, rename, or create an entry, a user needs `w` and `x` on the directory, and the group has both. Somebody deleted or renamed the file and created a new one with the same name, which explains the new owner. The mode of the old file never mattered. Setting the file to `600` would not help either. Put the file into a directory in which the group cannot write. The sticky bit on `releases` is a second possibility: then members can delete only their own entries, which may be too strict for a directory where they replace each other's releases.
</details>

<details>
<summary>A directory has a default ACL that gives a team read and write permission. Files made with <code>touch</code> work. Files from a backup program appear as <code>-rw-------+</code>, and the team cannot read them. A colleague lowers the <code>umask</code> of the program to <code>000</code>. Does that help?</summary>

No. In a directory with a default ACL, the `umask` is ignored already. The limit comes from the program: it asks for mode `600`, so the mask of the new file is empty, and the inherited entries have no effect. `getfacl` on such a file shows the entries with `#effective:---`. Look for a setting of the program that controls the mode of its files. If there is none, raise the mask after the backup, with `setfacl -m m::rw` on exactly these files. And ask first whether the program has a reason: a backup can hold secrets that the team should not read.
</details>

<details>
<summary>A monitoring agent runs as <code>agent</code> and must read one log file, <code>/var/log/app/audit.log</code>, which is <code>root:adm</code> with mode <code>640</code>. The vendor's guide says: "Give the binary <code>CAP_DAC_OVERRIDE</code>." Compare this with two other solutions, and choose one.</summary>

`CAP_DAC_OVERRIDE` ignores the permission bits of **every** file, for writing too. Whoever takes over the agent can then read `/etc/shadow` and change it. As a file capability, the right even goes to every user who may start the binary. Membership in `adm` is smaller, but it opens all other logs of this group as well. An ACL entry `u:agent:r` on this one file is the smallest right. It has one weak point: log rotation creates a new file, so the rule must also reach future files, for example through a default ACL on the directory or the rotation settings. Test after the next rotation, not only today.
</details>

<details>
<summary>An audit finds <code>dbadmin ALL=(root) NOPASSWD: /usr/bin/less /var/log/postgresql/*.log</code>. The team says: "It is read-only." How do you evaluate the rule, and what do you offer instead?</summary>

The file is read, but the program is `less`, and `less` can start a shell, which then belongs to root. The wildcard is a second problem: in arguments, `*` also matches spaces and slashes, so another file can be added in the same call. So the rule gives full root rights to everybody who has this account. The team needs to read logs, and that needs no `sudo` at all: a group or an ACL entry on the log directory is enough. If you see such a rule in many places, look for the common reason, for example logs that are too closed by default.
</details>

<details>
<summary>After a change in <code>/etc/pam.d/common-auth</code>, the administrator logs in with the right password, sees that it works, and closes the ticket. Which two tests are missing, and why does the successful login prove so little?</summary>

A successful login proves only that some path through the stack ends in success. A stack that accepts everybody gives the same result. The first missing test is a wrong password. The second is the right password on an account that must be refused, for example one that is locked after too many failures. The file is shared by `login`, `su`, `sudo`, and SSH on Ubuntu, so test more than one of them. And the tests belong before the last root session is closed, because afterwards nobody may be able to repair the file.
</details>

<details>
<summary>A Pod with <code>runAsUser: 10001</code>, <code>fsGroup: 20001</code>, and <code>readOnlyRootFilesystem: true</code> writes to its volume <code>/data</code> without a problem, but the application stops with <code>Read-only file system</code> for <code>/var/cache/app</code>. A colleague wants to set <code>runAsUser: 0</code>. Evaluate this, and name the repair.</summary>

The error is `EROFS` and not `EACCES`, so the refusal comes from the mount and not from the mode bits. UID 0 would get the same error, and the Pod would lose the protection of its own UID for nothing. The repair is a writable volume at `/var/cache/app`, for example an `emptyDir`. `fsGroup` then takes care that the group `20001` can write there. `readOnlyRootFilesystem: false` would work as well, but then an attacker could also change the programs in the container.
</details>

## Hands-On Exercise

You look after a machine that a small team shares. Users report refusals, and a new shared directory is needed. In each task you first collect evidence and only then change something. A repair counts only if the right account gets in **and** a neighbour stays out.

**Environment:** a disposable Ubuntu 24.04 virtual machine with `sudo`. A container is not enough, because Task 1 needs a running systemd. Do not use a machine that you need. Take a snapshot before you start: going back to it (or a fresh practice machine) is the complete reset.

The setup installs three small packages and creates four accounts without a password, two groups, and the directory `/srv/kd-lab`. Two later tasks add one file each in `/etc/sudoers.d` and `/etc/pam.d`, both under a name of their own. Open a new terminal for this exercise and close it after Clean Up. Only a setup that succeeds defines `kd_do` for this terminal and pins it to a random run number in `/srv/kd-lab/.run`. If a command prints `kd_do: command not found` before Setup has run, run this setup block in the same terminal; if Setup was interrupted, you lost the terminal, or you rebooted, go back to your snapshot (or a fresh practice machine). If a Task 7 command prints `kd_k8s: command not found`, do not re-run this setup block: run Task 7's cluster creation block or jump to Clean Up. Never re-run this setup block while a run is active; run Clean Up first. It stops without a change if any account, group, path, or `kd-report.service` unit (loaded or installed) is already in use:

```bash
unset -f kd_do kd_k8s try unlock 2>/dev/null || true; unset KD_RUN
kd_in_use() {
  local out rc
  out=$(getent passwd kdamy kdben kdsvc kdeve); rc=$?; [ "$rc" -eq 0 -o "$rc" -eq 2 ] || return 1; [ -n "$out" ] && printf '%s\n' "$out"
  out=$(getent group kdteam kdreports kdamy kdben kdsvc kdeve); rc=$?; [ "$rc" -eq 0 -o "$rc" -eq 2 ] || return 1; [ -n "$out" ] && printf '%s\n' "$out"
  out=$(sudo sh -c 'for p; do if [ -e "$p" ] || [ -L "$p" ]; then printf "%s\n" "$p"; fi; done' _ /srv/kd-lab /srv/kd-lab.created /etc/sudoers.d/kd-lab /etc/pam.d/kd-pam) || return 1; [ -n "$out" ] && printf '%s\n' "$out"
  out=$(systemctl list-units --all --plain --no-legend kd-report.service) || return 1; [ -n "$out" ] && printf '%s\n' "$out"
  out=$(systemctl list-unit-files --plain --no-legend) || return 1; grep -E '^kd-report\.service[[:space:]]' <<< "$out" || true
}
kd_setup() {
  local used run _kd_ok=0; unset -f kd_do kd_k8s try unlock 2>/dev/null || true; unset KD_RUN
  sudo -v || { echo "STOP: sudo is required. Nothing was changed."; return 1; }
  used=$(kd_in_use) || { echo "STOP: could not check existing names. Nothing was changed."; return 1; }
  [ -z "$used" ] || { echo "STOP: these names are already in use. Restore from a snapshot or use another machine."; printf '%s\n' "$used"; return 1; }; _kd_ok=1
  ( [[ ${_kd_ok:-} == 1 ]] && sudo apt-get update && sudo apt-get install -y acl netcat-openbsd pamtester ) || { echo "STOP: the packages could not be installed. No account was created."; return 1; }
  used=$(kd_in_use) && [ -z "$used" ] || { echo "STOP: these names are already in use. Restore from a snapshot or use another machine."; printf '%s\n' "$used"; return 1; }
  run=$(od -An -tx1 -N4 /dev/urandom | tr -d ' \n'); [[ $run =~ ^[0-9a-f]{8}$ ]] || { echo "STOP: could not create a run number."; return 1; }
  ( set -e; ok=0; _kd_s() { [[ ${run:-} =~ ^[0-9a-f]{8}$ ]] || return 1; sudo "$@"; }; _kd_rec() { printf '%s\n' "$1" | _kd_s tee -a /srv/kd-lab/.owned > /dev/null; }
    _kd_rb() { set +e; local fail=0; if [ "$ok" -eq 1 ]; then return 0; fi; if [ ! -r /srv/kd-lab/.owned ] || [ "$(cat /srv/kd-lab/.run 2>/dev/null)" != "$run" ]; then return 0; fi
      while IFS=: read -r k n; do if [ "$k" = user ] && getent passwd "$n" > /dev/null; then _kd_s userdel "$n" || fail=1; fi; done < /srv/kd-lab/.owned
      while IFS=: read -r k n; do if [[ $k == group || $k == user ]] && getent group "$n" > /dev/null; then _kd_s groupdel "$n" || fail=1; fi; done < /srv/kd-lab/.owned
      if [ "$fail" -eq 0 ] && grep -qxF dir:/srv/kd-lab /srv/kd-lab/.owned 2>/dev/null; then _kd_s rm -rf /srv/kd-lab || true; fi; }
    trap '_kd_rb' EXIT; trap 'exit 130' INT; trap 'exit 143' TERM
    _kd_s install -d -m 755 /srv/kd-lab
    _kd_s sh -c 'umask 022 && printf "%s\n" "$1" > /srv/kd-lab/.run && printf "%s\n" "dir:/srv/kd-lab" > /srv/kd-lab/.owned' _ "$run"
    [ -r /srv/kd-lab/.run ] && [ "$(cat /srv/kd-lab/.run)" = "$run" ] && [ -r /srv/kd-lab/.owned ] && grep -qxF dir:/srv/kd-lab /srv/kd-lab/.owned
    _kd_s groupadd kdteam; _kd_rec group:kdteam; _kd_s groupadd kdreports; _kd_rec group:kdreports
    for u in kdamy kdben kdsvc kdeve; do _kd_s useradd --no-create-home --shell /bin/bash "${u:?}"; _kd_rec "user:$u"; done
    _kd_s usermod -aG kdteam kdamy; _kd_s usermod -aG kdteam kdben; ok=1 )
  if [ $? -ne 0 ]; then
    if used=$(kd_in_use) && [ -z "$used" ]; then echo "STOP: setup failed; rollback cleared the lab names."
    else echo "STOP: setup failed or was interrupted; some names may remain. Go back to your snapshot or use a fresh practice machine."; fi; return 1
  fi
  [ -r /srv/kd-lab/.run ] && [ "$(cat /srv/kd-lab/.run 2>/dev/null)" = "$run" ] && [ -r /srv/kd-lab/.owned ] || { echo "STOP: cannot read lab records. Go back to your snapshot or use a fresh practice machine."; return 1; }
  KD_RUN=$run
  kd_do() { [[ ${KD_RUN:-} =~ ^[0-9a-f]{8}$ && -d /srv/kd-lab && ! -L /srv/kd-lab && -f /srv/kd-lab/.run && ! -L /srv/kd-lab/.run && $(cat /srv/kd-lab/.run 2>/dev/null) == "$KD_RUN" ]] || { echo "STOP: run the setup of the exercise first." >&2; return 1; }
    if [[ ${1:-} == systemctl || ( ${1:-} == journalctl && $* == *kd-report* ) ]] && ! grep -qxF "service:kd-report.service" /srv/kd-lab/.owned 2>/dev/null; then echo "STOP: kd-report was not created by this run." >&2; return 1; fi; sudo "$@"; }
  echo "setup finished"
}
kd_setup
```

| Account | Who it is | Groups |
|---|---|---|
| `kdamy`, `kdben` | Members of the team | `kdteam` |
| `kdsvc` | A service account | None at first |
| `kdeve` | A user who must not see anything | None |

Run a command as one of them with `kd_do -u kdamy COMMAND`. Do the tasks in order, because later ones use what earlier ones created. All of them need this setup in the current terminal. If you lose the terminal or reboot, go back to your snapshot (or a fresh practice machine) before starting over; if this terminal still has an active run, run Clean Up before starting again. A task does not write anything if this setup did not run, or if its directory exists already.

### Task 1: The Service That Still Cannot Read

The service `kd-report` runs as `kdsvc` and must read `/srv/kd-lab/report/plan.txt`. An administrator writes: "I fixed the permissions an hour ago, I checked it with `id`. It must be a bug in the program."

<details>
<summary>Setup: copy it without studying it, because it contains the fault</summary>

```bash
if kd_do mkdir -m 755 /srv/kd-lab/report; then
  kd_do tee /srv/kd-lab/report/run.sh > /dev/null <<'EOF' &&
#!/bin/bash
while true; do
  if cat /srv/kd-lab/report/plan.txt > /dev/null 2>&1; then
    echo "report: ok"
  else
    echo "report: failed"
  fi
  sleep 1
done
EOF
  kd_do chmod 755 /srv/kd-lab/report/run.sh && { echo "the plan" | kd_do tee /srv/kd-lab/report/plan.txt > /dev/null; } &&
  kd_do chown root:kdreports /srv/kd-lab/report/plan.txt && kd_do chmod 640 /srv/kd-lab/report/plan.txt &&
  _kd_svc=0 && kd_do systemd-run --quiet --unit=kd-report --service-type=exec --uid=kdsvc /srv/kd-lab/report/run.sh && _kd_svc=1 &&
  { { echo "service:kd-report.service" | kd_do tee -a /srv/kd-lab/.owned > /dev/null; } || { [ "${_kd_svc:-0}" -eq 1 ] && { sudo systemctl stop kd-report.service; sudo systemctl reset-failed kd-report.service 2>/dev/null || true; }; unset _kd_svc; echo "STOP: could not record kd-report.service; if it still runs, go back to your snapshot." >&2; false; }; } &&
  unset _kd_svc && kd_do usermod -aG kdreports kdsvc
fi
```
</details>

See the symptom. The last line of the log says `report: failed`. Note the rights of the directory and the file as well:

```bash
sleep 2
kd_do journalctl -u kd-report -n 1 -o cat --no-pager
kd_do ls -ld /srv/kd-lab/report /srv/kd-lab/report/plan.txt
```

**Goal:** Explain with two pieces of evidence that contradict each other why the service fails. Then repair it. Do not change the file, the directory, or any group.

<details>
<summary>Hint</summary>

The administrator asked the database. Which question did nobody ask? You get the PID of the service with `kd_do systemctl show -p MainPID --value kd-report`.
</details>

<details>
<summary>Solution</summary>

```bash
kd_do id kdsvc
pid=$(kd_do systemctl show -p MainPID --value kd-report)
kd_do grep -E '^(Uid|Groups):' "/proc/${pid:?}/status"
kd_do getent group kdreports
```

`id` lists `kdreports`. The process does not have the number of this group in its `Groups` line. It started before the change and keeps the list from its start. The file is correct, and so is the group. The process is out of date, so restart it. You can see the change in its new PID and its new list:

```bash
kd_do systemctl restart kd-report
pid=$(kd_do systemctl show -p MainPID --value kd-report)
kd_do grep -E '^Groups:' "/proc/${pid:?}/status"
```
</details>

**Check:** you need `report: ok`, the same two lines from `ls` as before, and `kdeve refused`.

```bash
sleep 2
kd_do journalctl -u kd-report -n 1 -o cat --no-pager
kd_do ls -ld /srv/kd-lab/report /srv/kd-lab/report/plan.txt
kd_do true && { kd_do -u kdeve cat /srv/kd-lab/report/plan.txt 2>/dev/null || echo "kdeve refused"; }
```

If it still says `failed`, collect both pieces of evidence again. If a line from `ls` has changed, even by a `+` at its end, you changed the file and not the cause. Take that back first.

### Task 2: Three Files, One Message

The account `kdamy` must be able to read three files. Each attempt ends with the same message, `Permission denied`. The setup gives each file one of three faults, in random order.

<details>
<summary>Setup: copy it without studying it, because it contains the faults</summary>

```bash
if kd_do mkdir -m 755 /srv/kd-lab/cases; then
  set -- $(shuf -e 1 2 3)
  for c in a b c; do
    dir=/srv/kd-lab/cases/$c/data
    kd_do mkdir -m 755 "/srv/kd-lab/cases/$c" "${dir:?}" &&
    { echo "content of $c" | kd_do tee "${dir:?}/file.txt" > /dev/null; } &&
    case $1 in
      1) kd_do chmod 644 "${dir:?}/file.txt" && kd_do chmod 750 "${dir:?}" ;;
      2) kd_do setfacl -m u:kdamy:r "${dir:?}/file.txt" && kd_do chmod 600 "${dir:?}/file.txt" ;;
      3) kd_do chown kdamy:kdteam "${dir:?}/file.txt" && kd_do chmod 040 "${dir:?}/file.txt" ;;
    esac || break
    shift
  done
fi
```
</details>

See the symptom:

```bash
kd_do true && for c in a b c; do kd_do -u kdamy cat "/srv/kd-lab/cases/$c/data/file.txt" || true; done
```

**Goal:** For each file, name the rule that refuses `kdamy` and the line of output that proves it. Then make the smallest change that lets `kdamy` read. `kdeve` must stay out of all three.

<details>
<summary>Hint 1: a fixed order of questions</summary>

Follow the diagram of the gates. Can `kdamy` pass every directory? Which class does the kernel choose for this account and this file: owner, ACL entry, group, or other? What does this class allow?
</details>

<details>
<summary>Hint 2: commands</summary>

`kd_do namei -l FILE` answers the first question. `kd_do getfacl -p FILE` answers the other two: look at the `# owner:` line, at the entry for `kdamy`, and at the comment `#effective`.
</details>

<details>
<summary>Solution</summary>

```bash
kd_do true && for c in a b c; do
  f=/srv/kd-lab/cases/$c/data/file.txt
  echo "=== $c"
  kd_do namei -l "$f"
  kd_do getfacl -p "$f"
done
```

Your order differs, but you find these three:

| Evidence | Rule | Smallest repair |
|---|---|---|
| `namei` shows `drwxr-x--- root root data`. The file itself is `644`. | No search permission on a directory of the path | Give the directory to the group of `kdamy`: `kd_do chgrp kdteam DIR` |
| `user:kdamy:r--  #effective:---` | The mask cuts the ACL entry | Raise the mask to read: `kd_do setfacl -m m::r FILE` |
| `# owner: kdamy` and `user::---`, although the group may read | The owner class is chosen, and it is empty | `kd_do chmod u+r FILE` |

Opening the directory with `chmod 755` would also help `kdamy`. But the file is `644`, so `kdeve` could read it as well. These commands apply each repair to the case whose evidence asks for it:

```bash
if kd_do true; then
  for c in a b c; do
    dir=/srv/kd-lab/cases/$c/data
    f=$dir/file.txt
    if ! kd_do -u kdamy test -x "$dir"; then
      kd_do chgrp kdteam "${dir:?}"
    elif kd_do getfacl -p "$f" | grep -q '^user:kdamy:.*#effective:---'; then
      kd_do setfacl -m m::r "${f:?}"
    else
      kd_do chmod u+r "${f:?}"
    fi
  done
fi
```
</details>

**Check:** you need `kdamy reads only, kdeve refused` three times.

```bash
kd_do true && for c in a b c; do
  f=/srv/kd-lab/cases/$c/data/file.txt
  amy=refused; eve=refused
  kd_do -u kdamy cat "$f" > /dev/null 2>&1 && amy="reads only"
  kd_do -u kdamy test -w "$f" && amy="reads and writes"
  kd_do -u kdeve cat "$f" > /dev/null 2>&1 && eve=reads
  echo "$c: kdamy $amy, kdeve $eve"
done
```

`kdamy refused` means that you repaired another gate than the one that refuses. Collect the evidence again. `kdeve reads` or `kdamy reads and writes` means that your repair was too wide. Take it back and give the right to the team or to `kdamy` only.

### Task 3: Design a Shared Directory

The team needs `/srv/kd-lab/share`. Now nothing is broken; you decide how to build it. These are the requirements:

1. `kdamy` and `kdben` can create files and change each other's files. This must also work if one of them has `umask 077`.
2. `kdsvc` can read everything, also files that somebody creates next month. It can write nothing.
3. `kdeve` cannot even list the directory.
4. No member of the team can change the rights of the directory itself.

**Goal:** Write down owner, group, mode, and ACL of the directory, with one reason for each. Then create it. Before you run your commands, predict which requirement a plain `2770` directory of `root:kdteam` would miss.

<details>
<summary>Hint</summary>

Two requirements are about files that do not exist yet. Only one of the tools in this module gives rights to future files whatever the `umask` is. `kdsvc` needs an entry for the directory as it is now and one for the future.
</details>

<details>
<summary>Solution</summary>

A plain `2770` directory misses the first two requirements. With `umask 077`, a new file gets mode `600`, so the colleague is refused. And `kdsvc` is not in the team, so it cannot enter. A default ACL solves both:

```bash
if kd_do install -d -o root -g kdteam -m 2770 /srv/kd-lab/share; then
  kd_do setfacl -m u:kdsvc:rx,d:g::rwx,d:u:kdsvc:rx,d:o::- /srv/kd-lab/share &&
  kd_do getfacl -p /srv/kd-lab/share
fi
```

| Part | Reason |
|---|---|
| Owner `root` | Only the owner or root can change the rights (requirement 4) |
| Group `kdteam` and setgid | New entries belong to the team |
| Mode `770` | Nothing for others (requirement 3) |
| `u:kdsvc:rx` | The service can enter and list now |
| Default entries | New files and directories give the team and the service their rights, and the `umask` is ignored |

Adding `kdsvc` to `kdteam` would be shorter, but then the service could write.
</details>

**Check:** this function tests each requirement with the real accounts. It works under a new name of its own and removes only that afterwards.

```bash
check_share() {
  local s=/srv/kd-lab/share d bad=0
  kd_do true || return 1
  d=$(kd_do mktemp -u "$s/check.XXXXXX") && [[ $d == "$s"/check.?????? ]] || return 1
  expect() {
    local want=$1 text=$2 got=no; shift 2
    kd_do -u "$@" > /dev/null 2>&1 && got=yes
    if [ "$got" = "$want" ]; then echo "pass  $text"; else echo "FAIL  $text"; bad=1; fi
  }
  expect yes "1 kdamy creates with umask 077"    kdamy bash -c "umask 077; mkdir $d && echo v1 > $d/app"
  expect yes "1 kdben changes the file of kdamy" kdben bash -c "echo v2 >> $d/app"
  expect yes "1 kdben creates with umask 077"    kdben bash -c "umask 077; echo v1 > $d/lib"
  expect yes "1 kdamy changes the file of kdben" kdamy bash -c "echo v2 >> $d/lib"
  expect yes "2 kdsvc reads the new file"        kdsvc cat "$d/app"
  expect no  "2 kdsvc cannot change it"          kdsvc bash -c "echo x >> $d/app"
  expect no  "2 kdsvc cannot create a file"      kdsvc touch "$d-svc"
  expect no  "3 kdeve cannot list"               kdeve ls "$s"
  expect no  "4 kdamy cannot change the rights"  kdamy chmod 2770 "$s"
  expect no  "4 kdben cannot change the rights"  kdben chmod 2770 "$s"
  [[ ${d:-} == /srv/kd-lab/share/check.?????? ]] && kd_do rm -rf -- "$d" "$d-svc"
  return "$bad"
}
check_share && echo "all requirements met"
```

Read a `FAIL` line as a question. If a member cannot change the file of the other one, look at that file, not at the directory: `kd_do getfacl -p` shows whether the entries were inherited and what the mask cuts. A line with `cannot` that fails means that a right is too wide.

### Task 4: One Right Instead of Root

`kdsvc` needs a small network listener on port 81. Somebody suggests `sudo`. You start with a copy of `nc`, a program that has no special right:

Check `sysctl net.ipv4.ip_unprivileged_port_start`. To observe the refusal below, use a VM where that threshold is higher than 81. A threshold of `0` lets ordinary users bind to port 81 without extra rights.

```bash
if kd_do mkdir -m 755 /srv/kd-lab/bin; then
  kd_do install -m 755 /bin/nc.openbsd /srv/kd-lab/bin/listen &&
  { kd_do -u kdsvc timeout 2 /srv/kd-lab/bin/listen -l 127.0.0.1 81 || true; }
fi
```

It prints `Permission denied`, because the port is privileged.

**Goal:** `kdsvc` can listen on port 81 with this program and without root. `kdeve` cannot use the program for this. Use a group that exists already. (If you skipped Task 1, first run `kd_do usermod -aG kdreports kdsvc`.) Before you start, write down in which order you run your commands, and why the order matters.

<details>
<summary>Hint</summary>

A file capability works for everybody who may start the file, so you also need the mode bits. After every step, look at the result with `getcap` and `ls -l`. One of the two steps can undo the other.
</details>

<details>
<summary>Solution</summary>

`kdsvc` is in `kdreports` since Task 1, so this group may start the program and nobody else. The capability comes last, because a change of owner or group removes it:

```bash
kd_do chgrp kdreports /srv/kd-lab/bin/listen &&
kd_do chmod 750 /srv/kd-lab/bin/listen &&
kd_do setcap cap_net_bind_service=ep /srv/kd-lab/bin/listen &&
kd_do getcap /srv/kd-lab/bin/listen
```

For a real service, `AmbientCapabilities=` in its unit is usually better: the file stays an ordinary file, and an update that replaces it cannot lose the right.
</details>

**Check:** you need `kdsvc: yes`, `kdeve: no`, `runs as root: no`, `without new rights: no`, and exactly one capability, `cap_net_bind_service=ep`.

```bash
can_listen() {
  kd_do true || return 1
  kd_do -u "$1" "${@:2}" timeout 2 /srv/kd-lab/bin/listen -l 127.0.0.1 81 > /dev/null 2>&1
  if [ $? -eq 124 ]; then echo yes; else echo no; fi
}
echo "kdsvc: $(can_listen kdsvc)"
echo "kdeve: $(can_listen kdeve)"
echo "runs as root: $(kd_do test -u /srv/kd-lab/bin/listen && echo yes || echo no)"
echo "without new rights: $(can_listen kdsvc setpriv --no-new-privs)"
echo "capabilities: $(kd_do getcap /srv/kd-lab/bin/listen | cut -d" " -f2-)"
```

The function counts it as a success if the program still listens after two seconds. The fourth line starts the program as many hardened services do, with `no_new_privs`. The file capability then has no effect. If you see `yes` for `kdeve`, check who may start the file. If you see `no` for `kdsvc`, repeat your steps one by one and run `getcap` after each of them. If the last line shows `=ep` without a name, or a second name, the program has more rights than it needs.

### Task 5: Judge a sudo Rule

`kdben` must restart the service `kd-report`, and nothing else. `kdben` has no password. A colleague sends this rule and writes: "It is limited to our service, and `visudo` says it is OK." (Classic `sudo` on Ubuntu 24.04 accepts its syntax; Ubuntu 26.04's default `sudo-rs` rejects wildcards in command arguments.)

```text
kdben ALL=(root) NOPASSWD: /usr/bin/systemctl * kd-report.service
```

**Goal:** Name two things that this rule allows and the task does not need, and say which one leads to a root shell. Then write a better rule and install it as `/etc/sudoers.d/kd-lab`. `sudo` must never read a draft that you have not checked.

<details>
<summary>Hint</summary>

Read the list of commands in `systemctl --help`. Which of them changes what the service does, or opens another program?
</details>

<details>
<summary>Solution</summary>

The rule also allows `stop` and `disable`, so `kdben` can switch the service off. Worse is `systemctl edit`: it opens an editor as root. From an editor you can start a shell, and you can also change the unit so that it runs any command as root. `visudo` checks the syntax, not the consequences. (`sudo-rs` in Ubuntu 26.04 is stricter: its `visudo` does not accept a wildcard at this place.)

```bash
( set -e; kd_do true; KD_DRAFT=$(mktemp /tmp/kd-sudoers.XXXXXXXX)
[[ $KD_DRAFT == /tmp/kd-sudoers.???????? && -f $KD_DRAFT ]] && (( BASH_SUBSHELL )) && trap '[[ ${KD_DRAFT:-} == /tmp/kd-sudoers.???????? && -f $KD_DRAFT ]] && rm -f -- "$KD_DRAFT"' EXIT && trap 'exit 1' INT TERM
echo 'kdben ALL=(root) NOPASSWD: /usr/bin/systemctl restart kd-report.service' > "${KD_DRAFT:?Run the whole block}"
kd_do visudo -cf "${KD_DRAFT:?Run the whole block}"
kd_do grep -qxF "file:/etc/sudoers.d/kd-lab" /srv/kd-lab/.owned || { kd_do test ! -e /etc/sudoers.d/kd-lab && echo "file:/etc/sudoers.d/kd-lab" | kd_do tee -a /srv/kd-lab/.owned > /dev/null; }
kd_do install -m 440 -o root -g root "${KD_DRAFT:?Run the whole block}" /etc/sudoers.d/kd-lab; kd_do -l -U kdben )
```

The draft is checked before it reaches the directory that `sudo` reads.
</details>

**Check:** the function asks `sudo` what `kdben` may do, without running the commands. Only the first line may say `allowed`, and the last line must show exactly one command, the restart.

```bash
may() { kd_do true || return 1; if kd_do -u kdben sudo -n -l "$@" > /dev/null 2>&1; then echo "allowed  $*"; else echo "refused  $*"; fi; }
for c in restart cat disable edit enable kill mask reload revert start stop; do
  may /usr/bin/systemctl "$c" kd-report.service
done
may /usr/bin/systemctl restart ssh.service
may /usr/bin/id
kd_do -l -U kdben | grep '^ *('
```

If `restart` is refused, compare the path and every argument with your rule. If the file has a dot in its name, `sudo` does not read it.

### Task 6: Test a Login Lock

A login service should lock an account for ten minutes after three wrong passwords. A ticket says: "An attacker tried hundreds of passwords last night. The configuration has `deny=3`, and `faillock` lists the failures, so the lock works."

You test a copy of this stack under a name of its own, `kd-pam`. No login program uses this name; only the test tool `pamtester` does. **Do not change any other file in `/etc/pam.d/`.** A mistake there can lock you out of the machine.

<details>
<summary>Setup: copy it without studying it, because it contains the fault</summary>

```bash
unset -f try unlock 2>/dev/null || true; unset kd_password
if kd_do mkdir -p -m 755 /srv/kd-lab/faillock &&
  { kd_do grep -qxF "file:/etc/pam.d/kd-pam" /srv/kd-lab/.owned || { kd_do test ! -e /etc/pam.d/kd-pam && echo "file:/etc/pam.d/kd-pam" | kd_do tee -a /srv/kd-lab/.owned > /dev/null; }; } &&
  kd_do tee /etc/pam.d/kd-pam > /dev/null <<'EOF' &&
auth       required        pam_env.so
auth       sufficient      pam_unix.so
auth       requisite       pam_faillock.so   preauth silent deny=3 unlock_time=600 dir=/srv/kd-lab/faillock
auth       [default=die]   pam_faillock.so   authfail deny=3 unlock_time=600 dir=/srv/kd-lab/faillock
auth       required        pam_deny.so
account    required        pam_faillock.so   dir=/srv/kd-lab/faillock
account    required        pam_unix.so
EOF
  kd_password=$(head -c 18 /dev/urandom | base64) && { echo "kdeve:${kd_password:?}" | kd_do chpasswd; }; then
  try() { kd_do grep -qxF "file:/etc/pam.d/kd-pam" /srv/kd-lab/.owned || return 1; if printf '%s\n' "$1" | kd_do pamtester kd-pam kdeve authenticate acct_mgmt > /dev/null 2>&1; then echo accepted; else echo refused; fi; }
  unlock() { kd_do grep -qxF "file:/etc/pam.d/kd-pam" /srv/kd-lab/.owned && kd_do faillock --dir /srv/kd-lab/faillock --user kdeve --reset; }
fi
```
</details>

The setup gives `kdeve` a random password and defines two helpers. `try PASSWORD` prints `accepted` or `refused`. `unlock` deletes the recorded failures. The right password is in `"$kd_password"`.

**Goal:** Write a short test plan before you read the file: which passwords do you try, in which order, and which answer do you expect? Find the answer that differs from your plan. Then read `/etc/pam.d/kd-pam`, explain the difference line by line, and repair it.

<details>
<summary>Hint 1: what to test</summary>

A lock has two sides. It must not get in the way after one mistake. And after three mistakes, it must refuse something that is accepted otherwise. What is that?
</details>

<details>
<summary>Hint 2: how to read the file</summary>

Follow the **right** password from the top. At which line does the stack end? Which lines does it never reach?
</details>

<details>
<summary>Solution</summary>

```bash
unlock
echo "wrong once:            $(try wrong)"
echo "right:                 $(try "${kd_password:?}")"
for i in 1 2 3; do try wrong > /dev/null; done
kd_do faillock --dir /srv/kd-lab/faillock --user kdeve
echo "right after 3 wrong:   $(try "${kd_password:?}")"
```

The last answer should be `refused`, and it is `accepted`. The failures are recorded, but nobody asks for them in time. With the right password, `pam_unix` succeeds, and `sufficient` ends the stack in the second line. The `preauth` line, which would refuse a locked account, comes after it. So the attacker can go on until one password is right. The check for the lock must stand **before** the check of the password:

```bash
kd_do grep -qxF "file:/etc/pam.d/kd-pam" /srv/kd-lab/.owned &&
kd_do tee /etc/pam.d/kd-pam > /dev/null <<'EOF'
auth       required        pam_env.so
auth       requisite       pam_faillock.so   preauth silent deny=3 unlock_time=600 dir=/srv/kd-lab/faillock
auth       sufficient      pam_unix.so
auth       [default=die]   pam_faillock.so   authfail deny=3 unlock_time=600 dir=/srv/kd-lab/faillock
auth       required        pam_deny.so
account    required        pam_faillock.so   dir=/srv/kd-lab/faillock
account    required        pam_unix.so
EOF
```
</details>

<details>
<summary>Check: open it when you have your own test plan and your repair</summary>

The five answers must be `refused`, `accepted`, `accepted`, `refused`, `accepted`.

```bash
unlock
echo "wrong once:            $(try wrong)"
echo "right:                 $(try "${kd_password:?}")"
for i in 1 2; do try wrong > /dev/null; done
echo "right after 2 wrong:   $(try "${kd_password:?}")"
for i in 1 2 3; do try wrong > /dev/null; done
echo "right after 3 wrong:   $(try "${kd_password:?}")"
unlock
echo "right after unlock:    $(try "${kd_password:?}")"
```

This check does not wait for the ten minutes. Read your file once more: both `auth` lines of `pam_faillock` must still say `deny=3` and `unlock_time=600`.

If every answer is `refused`, look at the reason with `kd_do journalctl -t pamtester -n 5`. Often a module name has a typing error: PAM then refuses everybody. This is the mistake that locks you out on a real server.
</details>

### Task 7 (Optional): A Pod That Wants Port 80

This task needs Docker, [`kind`](https://kind.sigs.k8s.io/), and `kubectl`. Without them, read the manifest and answer the questions; nothing later depends on it.

A team wants to listen on port 80 in a Pod that does not run as root. Read the manifest and predict before you run it: which groups does the process have, who owns the file `/data/ok`, and which capabilities are in the **effective** set?

```bash
unset -f kd_k8s 2>/dev/null || true
if ! kd_do true; then
  false
elif ! clusters=$(kind get clusters); then
  echo "STOP: kind cannot list its clusters. Check that kind is installed and Docker runs. Nothing was changed."
elif grep -qx "kd-perms-$KD_RUN" <<< "$clusters"; then
  echo "STOP: a cluster kd-perms-$KD_RUN exists already, and this task does not touch it."
else
  KD_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) && [[ -n $KD_DOCKER_ID ]] &&
  kd_do install -d -m 700 -o "$(id -un)" -g "$(id -gn)" /srv/kd-lab/k8s &&
  { kd_do grep -qxF "cluster:kd-perms-$KD_RUN" /srv/kd-lab/.owned || echo "cluster:kd-perms-$KD_RUN" | kd_do tee -a /srv/kd-lab/.owned > /dev/null; } &&
  kind create cluster --name "kd-perms-${KD_RUN:?Run setup first}" --kubeconfig /srv/kd-lab/k8s/kubeconfig --wait 120s &&
  kd_do sh -c 'umask 022 && printf "%s\n" "$1" > /srv/kd-lab/.cluster' _ "kd-perms-$KD_RUN" && [ "$(cat /srv/kd-lab/.cluster 2>/dev/null)" = "kd-perms-$KD_RUN" ] &&
  kd_k8s() { kd_do test -f /srv/kd-lab/.cluster && [[ $(cat /srv/kd-lab/.cluster 2>/dev/null) == "kd-perms-$KD_RUN" && -f /srv/kd-lab/k8s/kubeconfig ]] || { echo "STOP: this lab has no cluster of its own. Create it first." >&2; return 1; }; kubectl --kubeconfig /srv/kd-lab/k8s/kubeconfig --context "kind-kd-perms-$KD_RUN" "$@"; }
fi
```

```bash
kd_k8s apply -f - <<'EOF' &&
apiVersion: v1
kind: Pod
metadata:
  name: users-perms-demo
spec:
  securityContext:
    runAsUser: 10001
    runAsGroup: 10001
    runAsNonRoot: true
    fsGroup: 20001
    seccompProfile:
      type: RuntimeDefault
  containers:
    - name: app
      image: busybox:1.36
      command: ["sh", "-c", "touch /data/ok; sleep 3600"]
      securityContext:
        allowPrivilegeEscalation: false
        readOnlyRootFilesystem: true
        capabilities:
          drop: ["ALL"]
          add: ["NET_BIND_SERVICE"]
      volumeMounts:
        - name: data
          mountPath: /data
  volumes:
    - name: data
      emptyDir: {}
EOF
kd_k8s wait pod/users-perms-demo --for=condition=Ready --timeout=90s &&
kd_k8s exec users-perms-demo -- sh -c 'id; ls -ld /data; ls -ln /data/ok; grep -E "^(CapEff|CapBnd|NoNewPrivs)" /proc/1/status; cat /proc/sys/net/ipv4/ip_unprivileged_port_start'
```

<details>
<summary>What you should see, and why</summary>

- `id` reports user `10001`, group `10001`, and the extra group `20001` from `fsGroup`. There is no name, because the image has no account with this number; the kernel does not need one.
- The file belongs to the group `20001`. `ls -ld /data` shows an `s`: Kubernetes prepared the volume like the shared directory of Task 3.
- `CapEff` is zero, although the manifest adds a capability. It appears only in `CapBnd`, the bounding set, which limits and does not grant. `NoNewPrivs: 1` comes from `allowPrivilegeEscalation: false` and closes the way through a file capability.
- The last line decides whether the Pod can use port 80. With the default settings of containerd 2.0 or later it is `0`, so every process in the Pod may use every port. The line `add:` can go.
</details>

**Goal:** The Pod must also work on a node whose runtime keeps the usual limit of 1024. Change the manifest so that the application listens on port 80 and answers `hello`, still as user `10001`, without any capability and without root. Write down the lines that you change before you open the solution.

<details>
<summary>Hint</summary>

The limit is a setting of the kernel, and each Pod has its own copy of it. The section about the `securityContext` names it.
</details>

<details>
<summary>Solution</summary>

Remove `add:`, and set the sysctl for the Pod. This application needs no volume, so the manifest is shorter:

```bash
kd_k8s apply -f - <<'EOF' &&
apiVersion: v1
kind: Pod
metadata:
  name: users-perms-fixed
spec:
  securityContext:
    runAsUser: 10001
    runAsGroup: 10001
    runAsNonRoot: true
    seccompProfile:
      type: RuntimeDefault
    sysctls:
      - name: net.ipv4.ip_unprivileged_port_start
        value: "80"
  containers:
    - name: app
      image: busybox:1.36
      command: ["sh", "-c", "while true; do echo hello | nc -l -p 80; done"]
      securityContext:
        allowPrivilegeEscalation: false
        readOnlyRootFilesystem: true
        capabilities:
          drop: ["ALL"]
EOF
kd_k8s wait pod/users-perms-fixed --for=condition=Ready --timeout=90s
```

Ports from 80 upwards are now free for every process in this Pod, and for no process outside it.
</details>

**Check:** give your Pod the name `users-perms-fixed`. You need `hello`, the user `10001`, two capability lines with only zeros, and the limit `80`.

```bash
sleep 2
kd_k8s exec users-perms-fixed -- sh -c 'nc 127.0.0.1 80 < /dev/null; id -u; grep -E "^(CapEff|CapBnd)" /proc/1/status; echo "limit $(cat /proc/sys/net/ipv4/ip_unprivileged_port_start)"'
```

If the Pod does not start, read the last lines of `kd_k8s describe pod users-perms-fixed`. If `CapBnd` is not zero, a capability is still in the manifest.

Remove the cluster of this task. Clean Up does the same if you stop before this point:

```bash
if kd_do true && kd_do grep -qxF "cluster:kd-perms-$KD_RUN" /srv/kd-lab/.owned 2>/dev/null; then
  if [[ $(docker info --format '{{.ID}}' 2>/dev/null) != "$KD_DOCKER_ID" ]]; then echo "STOP: Docker points to another daemon." >&2; false
  else clusters=$(kind get clusters) && { ! grep -qx "kd-perms-$KD_RUN" <<< "$clusters" || kind delete cluster --name "kd-perms-${KD_RUN:?Run setup first}" --kubeconfig /srv/kd-lab/k8s/kubeconfig; } && kd_do rm -f /srv/kd-lab/.cluster /srv/kd-lab/k8s/kubeconfig && kd_do sed -i "/^cluster:kd-perms-$KD_RUN$/d" /srv/kd-lab/.owned && unset -f kd_k8s && unset KD_DOCKER_ID; fi
else
  echo "nothing to delete: this lab has no cluster"
fi
```

### Clean Up

This removes only what this run recorded in `/srv/kd-lab/.owned`, and nothing else. It prints `clean-up complete` only after everything is gone, and you can run it again after a partial failure:

```bash
if ! declare -F kd_do > /dev/null || [ ! -f /srv/kd-lab/.owned ]; then
  echo "nothing to clean: this terminal has no active lab"
elif [ ! -r /srv/kd-lab/.owned ]; then
  echo "STOP: cannot read /srv/kd-lab/.owned. Go back to your snapshot or use a fresh practice machine." >&2; false
elif kd_do true; then
  still=()
  while IFS=: read -r kind name; do case $kind in
    file) kd_do rm -f -- "${name:?}" && kd_do test ! -e "${name:?}" -a ! -L "${name:?}" || still+=("$kind:$name") ;;
    service) if ! u=$(systemctl list-units --all --plain --no-legend "${name:?}"); then still+=("$kind:$name")
      elif [ -n "$u" ]; then kd_do systemctl stop "${name:?}" || true; kd_do systemctl reset-failed "${name:?}" 2>/dev/null || true; if ! u=$(systemctl list-units --all --plain --no-legend "${name:?}") || [ -n "$u" ]; then still+=("$kind:$name"); fi; fi ;;
    cluster) if [[ $(docker info --format '{{.ID}}' 2>/dev/null) != "$KD_DOCKER_ID" ]]; then still+=("$kind:$name")
      elif clusters=$(kind get clusters); then if grep -qx "${name:?}" <<< "$clusters"; then { kind delete cluster --name "${name:?}" --kubeconfig /srv/kd-lab/k8s/kubeconfig && clusters=$(kind get clusters) && ! grep -qx "${name:?}" <<< "$clusters"; } || still+=("$kind:$name"); fi; else still+=("$kind:$name"); fi ;;
  esac; done < /srv/kd-lab/.owned
  while IFS=: read -r kind name; do if [ "$kind" = user ]; then _kd_rc=0; getent passwd "${name:?}" > /dev/null || _kd_rc=$?; if [ "$_kd_rc" -eq 0 ]; then { kd_do userdel "${name:?}" && ! getent passwd "${name:?}" > /dev/null; } || still+=("user:$name"); elif [ "$_kd_rc" -ne 2 ]; then still+=("user:$name"); fi; fi; done < /srv/kd-lab/.owned
  while IFS=: read -r kind name; do if [[ $kind == group || $kind == user ]]; then _kd_rc=0; getent group "${name:?}" > /dev/null || _kd_rc=$?; if [ "$_kd_rc" -eq 0 ]; then { kd_do groupdel "${name:?}" && ! getent group "${name:?}" > /dev/null; } || still+=("group:$name"); elif [ "$_kd_rc" -ne 2 ]; then still+=("group:$name"); fi; fi; done < /srv/kd-lab/.owned
  if [ "${#still[@]}" -eq 0 ] && kd_do grep -qxF "dir:/srv/kd-lab" /srv/kd-lab/.owned && kd_do rm -rf /srv/kd-lab && [ ! -e /srv/kd-lab ] && [ ! -L /srv/kd-lab ]; then
    unset -f kd_do kd_k8s try unlock 2>/dev/null || true; unset KD_RUN kd_password _kd_rc; echo "clean-up complete"
  else printf 'still there:\n' >&2; printf '%s\n' "${still[@]:-/srv/kd-lab}" >&2; false; fi
else false; fi
```

If an account is still there, `userdel` has printed the reason, usually a process that still runs as this user (or `kd-report.service` if Task 1 was interrupted before it was recorded). End it and run the block again, or go back to your snapshot. If a `cluster:` line is still there, `kind` could not delete the cluster of Task 7: start Docker and run the block again. If only `/srv/kd-lab` is still there, read the error above it, run the block again in the same terminal, or go back to your snapshot if the records inside `/srv/kd-lab` are missing. The packages `acl`, `netcat-openbsd`, and `pamtester` stay installed. For a complete reset, go back to your snapshot or delete the virtual machine.

### Success Criteria

- [ ] Proved with two contradicting outputs why `kd-report` failed, and repaired it without touching a file, a directory, or a group
- [ ] Named the refusing rule and its evidence for each of the three files, and kept `kdeve` out
- [ ] Gave a reason for owner, group, mode, and ACL of the shared directory, and passed every line of `check_share`
- [ ] Gave `kdsvc` one right without root, in an order that kept the capability, and kept `kdeve` out
- [ ] Named two dangers of the wide `sudo` rule, and replaced it with a rule that allows only the restart
- [ ] Found the fault of the login lock with a test plan of your own, and explained it line by line
- [ ] *(Optional)* Compared your prediction for the Pod with its real capability sets, and changed the manifest so that port 80 works without any capability
- [ ] Ran the clean-up until it printed `clean-up complete`

**Transfer:** Choose a directory on a machine that you look after, for example the data directory of a database. Write one sentence that names who may do what, by which rule, and which account must be refused. Then test both halves of the sentence.

## Next Module

[Container Primitives](../../container-primitives/) shows how namespaces, cgroups, capabilities, and filesystems combine with the identity and permission model from this module to create container isolation.

## Sources

- [man7: credentials(7)](https://man7.org/linux/man-pages/man7/credentials.7.html) - the numbers that a process carries, and how children inherit them.
- [man7: path_resolution(7)](https://man7.org/linux/man-pages/man7/path_resolution.7.html) - search permission on directories, the three classes, and the capabilities that override them.
- [man7: inode(7)](https://man7.org/linux/man-pages/man7/inode.7.html) - mode bits, setgid directories, and the sticky bit.
- [man7: proc_pid_status(5)](https://man7.org/linux/man-pages/man5/proc_pid_status.5.html) - `Uid`, `Gid`, and `Groups` of a running process.
- [man7: usermod(8)](https://man7.org/linux/man-pages/man8/usermod.8.html) - group lists with and without `-a`, and which files follow a changed UID.
- [man7: execve(2)](https://man7.org/linux/man-pages/man2/execve.2.html) - setuid programs, and why the bit has no effect on scripts.
- [man7: setfacl(1)](https://man7.org/linux/man-pages/man1/setfacl.1.html) - ACL entries, default entries, and the capital `X`.
- [man7: systemd.exec(5)](https://man7.org/linux/man-pages/man5/systemd.exec.5.html) - restrictions that a service has and your shell does not.
- [Linux kernel: Linux Security Modules](https://docs.kernel.org/security/lsm.html) - kernel hook framework for access-control modules such as SELinux and AppArmor.
- [man7: passwd(5)](https://man7.org/linux/man-pages/man5/passwd.5.html) - `/etc/passwd` fields, UID `0`, and shadow password relationship.
- [man7: shadow(5)](https://man7.org/linux/man-pages/man5/shadow.5.html) - `/etc/shadow` password hash and aging fields and readability requirements.
- [man7: group(5)](https://man7.org/linux/man-pages/man5/group.5.html) - `/etc/group` format, numeric GID, and member list fields.
- [man7: nsswitch.conf(5)](https://man7.org/linux/man-pages/man5/nsswitch.conf.5.html) - NSS database source order and lookup behavior for passwd, group, shadow, and initgroups.
- [Ubuntu Server: User management](https://documentation.ubuntu.com/server/how-to/security/user-management/) - account tools, locked passwords, and SSH keys that still work.
- [Ubuntu Server: Introduction to SSSD](https://documentation.ubuntu.com/server/explanation/intro-to/sssd/) - SSSD integration with PAM and NSS for remote identity providers and caching.
- [Docker: Linux post-installation steps](https://docs.docker.com/engine/install/linux-postinstall/) - why membership in the group `docker` equals root.
- [man7: chmod(2)](https://man7.org/linux/man-pages/man2/chmod.2.html) - chmod errors, owner checks, path search permission, and `CAP_FOWNER`.
- [man7: umask(2)](https://man7.org/linux/man-pages/man2/umask.2.html) - process file mode creation mask and interaction with default ACLs.
- [man7: acl(5)](https://man7.org/linux/man-pages/man5/acl.5.html) - POSIX ACL entries, masks, default ACLs, and access check algorithm.
- [man7: capabilities(7)](https://man7.org/linux/man-pages/man7/capabilities.7.html) - Linux capability model, root privilege split, and capability meanings.
- [man7: user_namespaces(7)](https://man7.org/linux/man-pages/man7/user_namespaces.7.html) - UID/GID differences inside and outside user namespaces and scoped capabilities.
- [man7: sudoers(5)](https://man7.org/linux/man-pages/man5/sudoers.5.html) - commands and arguments in a rule, wildcards, shell escapes, and file names that are skipped.
- [sudo-rs: differences from the original sudo](https://github.com/trifectatechfoundation/sudo-rs) - settings that the new implementation does not support.
- [man7: audit.rules(7)](https://man7.org/linux/man-pages/man7/audit.rules.7.html) - file system rules, and the deprecated short form `-w`.
- [man7: login.defs(5)](https://man7.org/linux/man-pages/man5/login.defs.5.html) - shadow suite defaults including UID/GID ranges, password policy, home mode, and login settings.
- [man7: PAM(8)](https://man7.org/linux/man-pages/man8/pam.8.html) - Linux-PAM service configuration and auth/account/password/session management groups.
- [man7: pam.d(5)](https://man7.org/linux/man-pages/man5/pam.d.5.html) - PAM service file syntax, management groups, and control flag behavior.
- [man7: pam_permit(8)](https://man7.org/linux/man-pages/man8/pam_permit.8.html) - PAM module that always returns success and is unsafe before real authentication checks.
- [man7: pam_faillock(8)](https://man7.org/linux/man-pages/man8/pam_faillock.8.html) - counting failures, with two complete example stacks.
- [Linux-PAM 1.5.3: pam_faillock.c](https://github.com/linux-pam/linux-pam/blob/v1.5.3/modules/pam_faillock/pam_faillock.c) - the return values of `preauth`, `authfail`, and `authsucc`.
- [man7: limits.conf(5)](https://man7.org/linux/man-pages/man5/limits.conf.5.html) and [pam_limits(8)](https://man7.org/linux/man-pages/man8/pam_limits.8.html) - limits for sessions that go through PAM.
- [man7: chown(2)](https://man7.org/linux/man-pages/man2/chown.2.html) - why a change of owner or group removes file capabilities.
- [man7: PR_SET_NO_NEW_PRIVS](https://man7.org/linux/man-pages/man2/PR_SET_NO_NEW_PRIVS.2const.html) - kernel `no_new_privs` behavior across `execve`, fork, and clone.
- [Kubernetes: Configure a Security Context](https://kubernetes.io/docs/tasks/configure-pod-container/security-context/) - the fields of the `securityContext`, and volumes on which `fsGroupChangePolicy` has no effect.
- [Kubernetes: Using sysctls](https://kubernetes.io/docs/tasks/administer-cluster/sysctl-cluster/) - the safe sysctl for low ports.
- [Kubernetes: User Namespaces](https://kubernetes.io/docs/concepts/workloads/pods/user-namespaces/) - `hostUsers: false`, its state, and its requirements.
- [Kubernetes enhancement 2763: ambient capabilities](https://github.com/kubernetes/enhancements/blob/master/keps/sig-security/2763-ambient-capabilities/README.md) - why an added capability does not reach a process with a UID other than 0.
- [containerd: CRI plugin configuration](https://github.com/containerd/containerd/blob/main/docs/cri/config.md) - the default for unprivileged ports since version 2.0.
- [Kubernetes: Pod Security Standards](https://kubernetes.io/docs/concepts/security/pod-security-standards/) - the policy levels Baseline and Restricted.
- [Podman: podman-unshare(1)](https://docs.podman.io/en/latest/markdown/podman-unshare.1.html) - work with files in the numbers of the container.
