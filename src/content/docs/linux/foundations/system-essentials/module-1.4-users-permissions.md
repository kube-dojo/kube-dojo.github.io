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
| Account for a person | `sudo adduser dana` (asks for a password) | `sudo useradd -m dana`, then `sudo passwd dana` |
| Account for a service | `sudo adduser --system --group appsvc` | `sudo useradd --system --shell /sbin/nologin appsvc` |
| New group | `sudo addgroup deploy` | `sudo groupadd deploy` |
| Add a member | `sudo adduser dana deploy` | `sudo usermod -aG deploy dana` |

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
d=$(mktemp -d)
echo hello > "$d/note"
chmod 077 "$d/note"
cat "$d/note"
rm -rf -- "$d"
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
find /usr/bin /usr/sbin -xdev -perm -4000 -ls
```

### umask: What New Files Get

A program asks for a mode when it creates a file, usually `666` for files and `777` for directories. The `umask` of the process takes bits away from that. It never adds any:

```bash
d=$(mktemp -d)
(umask 022; touch "$d/open"; mkdir "$d/open-dir")
(umask 077; touch "$d/private"; mkdir "$d/private-dir")
ls -l "$d"
rm -rf -- "$d"
```

With `022` you get `644` and `755`, with `077` you get `600` and `700`. The parentheses start a subshell, so your own shell keeps its `umask`. The value belongs to a process, like the groups. This is why a shared directory works for one colleague and not for another: they have different `umask` values. ([umask(2)](https://man7.org/linux/man-pages/man2/umask.2.html))

### Choose the Mode From the Work

Start with who has to do what. Suppose a team publishes releases into one directory, and a service reads them. `root` owns the directory, so that no team member can change its rights. The team is the group and may write. setgid keeps new files in the group. Now each bit has a reason that you can defend in a review.

Take care with recursive changes. `chmod -R g+w /srv/app` also hits scripts, sockets, and a copied private key. If you really need to repair a tree, treat directories and files separately with `find -type d` and `find -type f`, and look at the list before you change it.

## Design POSIX ACLs for Exceptions and Defaults

Mode bits know one owner and one group. What if the team may write, and one audit account may only read? You could invent another group, but the file still has only one. An access control list (ACL) adds entries for further users and groups. ([acl(5)](https://man7.org/linux/man-pages/man5/acl.5.html))

An ACL brings one new idea, the **mask**. It is the upper limit for all named users, all groups, and the owning group. Only the owner and "other" are outside it. As soon as a file has an ACL, the middle three bits in `ls -l` show the mask and not the rights of the group. And `chmod g=...` changes the mask. That is how a harmless `chmod` breaks an ACL:

```bash
d=$(mktemp -d)
chmod 755 "$d"
echo hello > "$d/report"
chmod 640 "$d/report"
setfacl -m u:nobody:rw "$d/report"
ls -l "$d/report"
sudo -u nobody sh -c "echo one >> $d/report" && echo "write works"
chmod 640 "$d/report"
getfacl -p "$d/report"
sudo -u nobody sh -c "echo two >> $d/report" || echo "write refused"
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
setfacl -m m::rw "$d/report"
sudo -u nobody sh -c "echo two >> $d/report" && echo "write works again"
rm -rf -- "$d"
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

Linux capabilities are the modern answer to the all-or-nothing root model. The `capabilities(7)` page explains that Linux divides privileges traditionally associated with the superuser into distinct per-thread units. That is why a non-root process can bind a privileged port with `CAP_NET_BIND_SERVICE`, why a process with `CAP_DAC_OVERRIDE` can bypass file read/write/execute checks, and why `CAP_SYS_ADMIN` is treated as dangerous: the manual describes it as overloaded and lists broad administrative operations such as mount and namespace-sensitive operations. Kubernetes manifests omit the `CAP_` prefix when listing capabilities, but the kernel names keep the prefix.
([capabilities(7)](https://man7.org/linux/man-pages/man7/capabilities.7.html), [Kubernetes Security Context](https://v1-35.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/))

| Capability | Common legitimate need | Why drop by default |
|---|---|---|
| `CAP_DAC_OVERRIDE` | Backup or recovery tooling that must read files regardless of mode | It bypasses the permission triad and can defeat carefully designed ownership |
| `CAP_FOWNER` | Narrow tools that must change modes or ownership-like metadata on files they do not own | It bypasses owner checks, can set ACLs, and can ignore sticky directory restrictions |
| `CAP_NET_BIND_SERVICE` | Binding to TCP or UDP ports below `1024` | Often replaceable by high ports, service mapping, or a reverse proxy |
| `CAP_NET_ADMIN` | Interface, route, firewall, or traffic-control administration | It is far beyond ordinary application networking and can alter node networking behavior |
| `CAP_NET_RAW` | Raw sockets for packet tools or selected diagnostics | It can support packet crafting and network reconnaissance from a workload |
| `CAP_SYS_ADMIN` | Mount, namespace, and broad system administration operations | It is overloaded and commonly treated as near-root for container risk analysis |
| `CAP_SYS_PTRACE` | Debuggers and profilers that inspect other processes | It can expose process memory and secrets across process boundaries |
| `CAP_SETUID` / `CAP_SETGID` | Programs that intentionally switch identity | They can create surprising identity transitions after admission review |

File capabilities let you grant a narrow privilege to an executable without making it setuid root. That is useful for a small, reviewed binary and dangerous for a generic interpreter or shell. `getcap` and `setcap` are the operational tools, while `/proc/<pid>/status` exposes process capability bitmaps such as `CapEff`. Kubernetes documents that you can inspect those bitmaps inside a container and that manifest capability names omit `CAP_`.
([Kubernetes Security Context](https://v1-35.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/))

**Pause and predict:** A container cannot bind `:80`. A teammate proposes privileged mode. What narrower fix would you try first, and what should you refuse to add back?

<details>
<summary>Check your prediction</summary>

Prefer a Service or reverse proxy on a high port, or add only `NET_BIND_SERVICE` after dropping `ALL`, and keep `allowPrivilegeEscalation: false`. Do not add `SYS_ADMIN` or full privileged mode to clear a mysterious bind failure — prove the need with `CapEff` / workload behavior first.
</details>

```bash
getcap -r /usr/bin /usr/local/bin 2>/dev/null
sudo setcap 'cap_net_bind_service=ep' /usr/local/bin/web-listener
getcap /usr/local/bin/web-listener
grep '^Cap' /proc/1/status
capsh --decode="$(awk '/^CapEff:/ {print $2}' /proc/1/status)"
```

Capabilities also explain why UID `0` remains special even after the kernel split root privileges. When a process runs as UID `0` in the initial user namespace, its capability sets can include powerful permissions unless the runtime, service manager, or executable transition drops them. When a process is UID `0` inside a non-initial user namespace, the capabilities are scoped to resources governed by that namespace. The user namespace man page states that a process can have UID `0` inside a user namespace while having an ordinary unprivileged UID outside, with full privileges inside the namespace but not outside. That distinction is the reason rootless containers can be
safer than rootful containers without pretending that "root in a container" is harmless. ([user_namespaces(7)](https://man7.org/linux/man-pages/man7/user_namespaces.7.html))

Capability review should include all sets, not only the one visible in a manifest. The kernel credentials documentation distinguishes permitted, inheritable, effective, and bounding sets, and Kubernetes shows how to inspect process capability bitmaps under `/proc/1/status`. The ambient set (`CapAmb`) carries capabilities that are inherited by child processes across exec without needing file capabilities, which matters for rootless container runtimes. A capability must already be present in BOTH the permitted and inheritable sets before a process can raise it into the ambient set; trying to add an ambient capability without those prerequisites silently fails. ([capabilities(7)](https://man7.org/linux/man-pages/man7/capabilities.7.html)) The effective set is what the task can currently use, while the bounding set limits what can be gained later across an executable transition. That is why `allowPrivilegeEscalation: false` matters beside capability drops: it reduces surprise from setuid, setgid, and file-capability transitions after the container has started. When a runtime alert reports a shell in a container, the difference between
`CapEff=0` for dangerous bits and a broad effective capability set changes the containment priority. A shell without `SYS_ADMIN`, `DAC_OVERRIDE`, `NET_ADMIN`, or `SYS_PTRACE` is still serious, but it has fewer immediate host and peer-process options.

## Evaluate sudo, PAM, and Policy Files

`sudo` is policy-controlled privilege execution, not a magic synonym for good administration. The sudoers manual defines rich policy syntax for users, hosts, runas targets, commands, defaults, environment handling, and logging. A rule such as `ops ALL=(ALL) NOPASSWD: ALL` is easy to type and hard to defend because it grants broad root-equivalent execution without fresh authentication. A narrow rule should name the actor, the runas target, the exact command path, and any arguments you intend to permit. It should also avoid interactive programs with shell escapes unless the business decision is genuinely "this user may become root." Use `visudo -cf` on drop-in files before
relying on them, because a sudoers syntax error can lock out normal escalation paths. ([sudoers(5)](https://www.man7.org/linux/man-pages/man5/sudoers.5.html))

```bash
cat <<'EOF' | sudo tee /etc/sudoers.d/releasebot
# /etc/sudoers.d/releasebot
Cmnd_Alias APP_RESTART = /usr/bin/systemctl restart app.service, \
                         /usr/bin/systemctl status app.service

releasebot ALL=(root) PASSWD: APP_RESTART
EOF

sudo visudo -cf /etc/sudoers.d/releasebot
sudo -l -U releasebot
```

`NOPASSWD` is not automatically wrong. It can be appropriate for noninteractive automation that runs one constrained command and already has a separate authentication boundary. It is risky when used for human convenience, broad command sets, or commands that can invoke shells, editors, pagers, package managers, scripting languages, or file writes to arbitrary paths. `PASSWD` gives you a fresh authentication checkpoint and a better human audit moment. Command restriction gives you the real boundary. The worst pattern is combining `NOPASSWD` with `ALL` and then trying to recover safety through convention.

Auditability has two separate concerns. First, audit sudo policy changes with auditd file watches on `/etc/sudoers.d` and other privileged account files. These rules catch write and attribute changes to policy files; they do not prove which sudo commands a user executed. `auditd` is the userspace component of the Linux Audit system that writes audit records to disk and works with `auditctl`, `ausearch`, and `aureport`. ([auditd(8)](https://man7.org/linux/man-pages/man8/auditd.8.html))

```bash
sudo auditctl -w /etc/sudoers.d -p wa -k sudoers-policy
sudo auditctl -w /etc/passwd -p wa -k identity-files
sudo auditctl -w /etc/shadow -p wa -k identity-files
sudo ausearch -k sudoers-policy
```

Second, audit sudo command executions through sudoers event logging. Use `Defaults logfile=/var/log/sudo.log` when you want a dedicated sudo log, or configure sudo's syslog facility in the sudoers `Defaults` block and ship those records centrally. This is especially important when sudo grants deployment powers that can modify running services or secrets. ([sudoers(5)](https://www.man7.org/linux/man-pages/man5/sudoers.5.html))

```text
# /etc/sudoers.d/logging
Defaults logfile=/var/log/sudo.log
# Or, on syslog-based hosts:
Defaults syslog=authpriv
```

The files everyone forgets often explain behavior that account and mode bits do not. `/etc/login.defs` defines site-specific defaults for the shadow password suite, including UID/GID ranges, password aging defaults, home directory mode, and a fallback login retry setting that PAM usually overrides. PAM is the configurable authentication and session framework used by programs such as `login`, `su`, `sudo`, and SSH-related stacks; `/etc/pam.d/` machine configuration overrides vendor defaults with the same service name. `/etc/security/limits.conf` and `/etc/security/limits.d/*.conf` are read by `pam_limits` to set login-session resource limits such as open files, processes,
core size, and even `nonewprivs`. ([login.defs(5)](https://man7.org/linux/man-pages/man5/login.defs.5.html), [PAM(8)](https://man7.org/linux/man-pages/man8/pam.8.html), [limits.conf(5)](https://man7.org/linux/man-pages/man5/limits.conf.5.html))

### Read PAM Stacks, Not Just PAM Names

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

These policy files are not interchangeable. `login.defs` shapes defaults used by account tools and selected login behavior, but PAM usually owns live authentication and session decisions. `limits.conf` applies per login session through `pam_limits`; it does not retroactively change already-running daemons, and it does not replace cgroups for service resource control. Sudoers controls privileged command execution after authentication; it does not decide whether SSH accepts a key or whether a password has expired. During reviews, keep a small map of which layer is responsible for which decision. That map prevents contradictory fixes, such as changing `PASS_MAX_DAYS` in
`login.defs` while the actual password policy is enforced by PAM modules, or raising `nofile` in `limits.conf` while the failing process is a systemd service that never passed through a PAM login session.

## Implement Kubernetes SecurityContext and User Namespace Patterns

Kubernetes security context fields are Linux identity and privilege knobs expressed in YAML. `runAsUser` sets the UID used by container processes unless overridden by image or container-level settings. `runAsGroup` sets the primary GID. `runAsNonRoot` asks the kubelet to reject a container that would run as UID `0`, but it is not a substitute for choosing a known numeric UID. `fsGroup` adds a supplementary group intended for mounted volumes and may cause ownership or permission changes depending on volume type and policy. `fsGroupChangePolicy: OnRootMismatch` tells the kubelet to skip the recursive chown/chmod pass when the volume's root directory already has `fsGroup` as its owning group and carries group read and write permissions, which matters on large volumes where the recursive walk is otherwise the slow part of pod startup. `allowPrivilegeEscalation: false` directly controls the Linux `no_new_privs` flag for the container process, and the `PR_SET_NO_NEW_PRIVS` man page
explains that once set, `execve` will not grant privileges through setuid, setgid, or file capability transitions. `readOnlyRootFilesystem: true` mounts the image root read-only, pushing writes into declared volumes. ([Kubernetes Security Context](https://v1-35.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/), [PR_SET_NO_NEW_PRIVS](https://man7.org/linux/man-pages/man2/PR_SET_NO_NEW_PRIVS.2const.html))

```yaml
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
    fsGroupChangePolicy: OnRootMismatch
    seccompProfile:
      type: RuntimeDefault
  containers:
    - name: app
      image: busybox:1.36
      command: ["sh", "-c", "id; touch /data/created-by-app; sleep 3600"]
      securityContext:
        allowPrivilegeEscalation: false
        readOnlyRootFilesystem: true
        capabilities:
          drop: ["ALL"]
      volumeMounts:
        - name: data
          mountPath: /data
        - name: tmp
          mountPath: /tmp
  volumes:
    - name: data
      emptyDir: {}
    - name: tmp
      emptyDir: {}
```

The YAML does not make storage semantics disappear. Pod Security Standards Restricted policy goes further than "not root": it requires privilege escalation to be false, containers to run as non-root, `runAsUser` not to be zero when set, seccomp to be `RuntimeDefault` or `Localhost`, and capabilities to drop `ALL` while only allowing `NET_BIND_SERVICE` back. That policy language is Kubernetes admission vocabulary for the Linux mechanics you already learned.
([Kubernetes Pod Security Standards](https://v1-35.docs.kubernetes.io/docs/concepts/security/pod-security-standards/))

**Pause and predict:** A Pod has `runAsUser: 10001`, `runAsNonRoot: true`, `readOnlyRootFilesystem: true`, a PVC at `/data`, and the app cannot write. Which four evidence commands do you run before anyone edits YAML?

<details>
<summary>Check your prediction</summary>

Collect `id` from the container, `stat` and `getfacl` on `/data`, then compare the Pod `securityContext` / `fsGroup` / `fsGroupChangePolicy` with the volume type. A PVC that arrives as `root:root` `0755` still denies UID `10001` until the volume plugin, `fsGroup`, init setup, image ownership, or ACLs produce a writable path — choose the fix from that evidence, not from guesswork.
</details>

```mermaid
flowchart LR
    A[Container view<br/>UID 0 root] -->|userns map<br/>0 -> 100000| B[Host kernel UID 100000]
    C[Container view<br/>UID 10001 app] -->|userns map<br/>10001 -> 110001| D[Host kernel UID 110001]
    B --> E[Host file permission check<br/>uses mapped kernel ID]
    D --> E
    E --> F{Host inode owner/group/mode/ACL}
    F -->|match| G[Access granted]
    F -->|no match| H[EACCES or EPERM]
```

User namespaces are the kernel feature behind many rootless and userns-remap designs. The user namespace man page describes how a process can carry different UIDs and GIDs inside and outside the namespace, and the kernel idmapping documentation shows the translation between userspace IDs and kernel IDs used for ownership and permission checking. RHEL 9 container documentation describes rootless Podman setup with `/etc/subuid` and `/etc/subgid` ranges, warns that rootless users have no root privileges on the host operating system, and notes that manual subuid/subgid changes require `podman system migrate` for the new mappings to apply. This is the practical host-side
reason operators inspect subordinate ID ranges when rootless containers cannot read or write bind-mounted paths. ([Kernel idmappings](https://docs.kernel.org/filesystems/idmappings.html), [RHEL 9 Containers](https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/9/html-single/building_running_and_managing_containers/index))

```bash
grep "^appuser:" /etc/subuid /etc/subgid
podman unshare id
podman unshare stat -c '%u:%g %a %n' /path/on/host
podman system migrate
```

CKS-style operator decisions follow from this mapping. Prefer workload-specific service accounts in Kubernetes and workload-specific UIDs in images. Build images so writable paths are owned by the UID that will run the process. Use `runAsNonRoot`, explicit `runAsUser`, explicit `runAsGroup`, `fsGroup` only when storage needs group access, `allowPrivilegeEscalation: false`, `readOnlyRootFilesystem: true`, and `capabilities.drop: ["ALL"]` as the default shape. Add back `NET_BIND_SERVICE` only when the workload truly needs a low port and cannot use a higher port behind a Service. For rootless hosts, make subuid/subgid ranges unique, large enough for the image, and documented
with the service owner. If a bind mount fails, debug the mapped host UID, not the username printed inside the container.

Do not confuse rootless containers with non-root containers. A non-root container may still be launched by a rootful runtime and may still share host risk through mounts, devices, broad capabilities, or privileged mode. A rootless container is launched by an unprivileged host user and relies on user namespace mappings and subordinate ID ranges to represent container IDs on the host. Those designs solve different problems and can be combined, but neither removes the need to inspect file ownership at the host boundary. A rootless container with a bind mount can fail because the mapped host UID lacks write access. A non-root Kubernetes Pod can fail for the same reason on a
PVC. In both cases, the winning diagnostic is the same: map the container identity to the host or volume identity, then compare the resulting number against ownership, mode, ACL, mount flags, and LSM policy.

## CKS Operator Patterns

The first pattern is least-privilege workload identity. In Kubernetes, that means a dedicated ServiceAccount for API identity, a dedicated UID/GID for process identity, and a dedicated filesystem path for write identity. Do not collapse those into "run it as root because the app works." When runtime detection from [Module 6.2: Runtime Security with Falco](/k8s/cks/part6-runtime-security/module-6.2-falco/) shows a shell or unexpected file read, a non-root UID, dropped capabilities, and a read-only root filesystem reduce what that shell can do while you investigate with the workflow from [Module 6.3: Container
Investigation](/k8s/cks/part6-runtime-security/module-6.3-container-investigation/).

The second pattern is permission repair without blast-radius expansion. If a Pod cannot write a volume, inspect `id`, `stat`, `getfacl`, mount information, and the Pod `securityContext`. Prefer fixing image ownership, `fsGroup`, group mode, or a narrow ACL over changing the directory to `777` or running the container as root. If the application needs to bind port `80`, prefer listening on an unprivileged port behind a Service; if that is not possible, add back only `NET_BIND_SERVICE` and keep `allowPrivilegeEscalation: false`. If a sudo rule is required for automation, name the exact command and log the execution path. A fix is not complete until the original actor
succeeds and a neighboring actor still fails.

The third pattern is identity drift detection. Check for UIDs without names, names with different UIDs across nodes, root-owned writable application paths, world-writable directories without sticky bit, unexpected file capabilities, setuid binaries outside package-managed paths, broad sudoers drop-ins, stale SSSD cache behavior, and volume ownership that changes after a driver or runtime upgrade. These checks are boring in the best sense: they catch the same low-level mismatch before it becomes a confusing Kubernetes incident.

The final pattern is written verification. A permission change should leave a note that names the actor, object, required action, rule that allowed it, and retest command. For example: "UID `10001` in namespace `prod` can write `/data` because `fsGroup: 20001` made the volume group-writable; verified with `id`, `stat`, and application startup; UID `10002` cannot write." That sentence is more valuable than "fixed permissions" because it captures the authorization model and the negative control. The same style works for sudo rules, ACLs, rootless Podman bind mounts, and file-capability exceptions. If you cannot write that sentence, the change is probably still a guess.

Use the same written model when you reject a risky request. "The workload asks for `SYS_ADMIN`, but the observed failure is a write to `/var/cache/app`; the proposed capability does not match the denied operation, so the approved fix is a writable `emptyDir` mounted at that path" is a strong operator answer. It names the mismatch, denies the broad privilege, and replaces it with a control that maps to the actual syscall path. "The user asks for passwordless sudo to restart anything, but the required operation is one service restart; the approved sudoers alias permits only `systemctl restart app.service` and `systemctl status app.service`" is the same pattern for host
administration. The point is not to be obstructionist. The point is to make privilege requests prove their relationship to the action being denied.

When you are under exam pressure, compress the whole module into one loop: identify the actor, identify the object, identify the requested action, inspect the direct Linux rule, then inspect privilege shortcuts and mandatory policy. For files, that means UID/GID, parent directory execute bits, mode bits, ACL mask, mount flags, capabilities, and LSM. For sudo, that means user, runas target, command path, arguments, authentication mode, environment, and logs. For containers, that means image user, Pod security context, runtime capability set, user namespace mapping, volume ownership, and storage behavior. The commands differ, but the loop is stable. If you can run that loop
without skipping the original actor retest, you can debug most "permission denied" incidents without falling back to root, `777`, privileged containers, or broad sudo. That loop is also easy to teach during handoff, which makes the next incident faster and safer.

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
| Treating `runAsNonRoot` as a complete security context | It blocks UID `0` but does not choose ownership, drop capabilities, or make volumes writable | Set explicit UID/GID, drop capabilities, disable escalation, and test mounted paths |
| Granting `CAP_SYS_ADMIN` to solve a mystery | It is broad, overloaded, and often near-root for container risk analysis | Find the exact denied operation and add a narrower capability or redesign the workflow |
| Writing broad sudoers rules with `NOPASSWD: ALL` | It turns automation convenience into root-equivalent command execution without a fresh checkpoint | Use command aliases, exact paths, `PASSWD` for humans, and audit the drop-in |
| Forgetting `/etc/security/limits.conf` and PAM | Login-time limits and `nonewprivs` can change behavior outside file ownership | Inspect `/etc/pam.d/`, limits files, and service manager settings during privilege investigations |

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
<summary>Evaluate capabilities: a container cannot bind port <code>80</code>, and a teammate proposes privileged mode. What should you propose instead, and when would you avoid even that?</summary>

Prefer listening on an unprivileged port behind a Kubernetes Service. If the workload truly must bind a low port, add back only `NET_BIND_SERVICE` while still dropping `ALL` first and keeping `allowPrivilegeEscalation: false`. Avoid even that add-back when a simple port remap satisfies the requirement, because every added capability increases the runtime authority you must defend.
</details>

<details>
<summary>Evaluate sudo and PAM policy: a sudoers drop-in grants <code>releasebot ALL=(root) NOPASSWD: /usr/bin/vi /etc/app.conf</code>. Why is that not a narrow file-edit rule?</summary>

`vi` is an interactive editor that can often write other files or launch commands, so the rule can become a shell or broad file-write path. A safer design is a constrained helper, a validated deployment command, or a `sudoedit` workflow with careful environment handling and logging. The rule should authorize the required operation, not a general-purpose interactive tool.
</details>

<details>
<summary>Implement Kubernetes SecurityContext: a Pod uses <code>runAsUser: 10001</code>, <code>runAsNonRoot: true</code>, <code>readOnlyRootFilesystem: true</code>, and a PVC mounted at <code>/data</code>, but the app cannot write. What evidence do you collect before changing YAML?</summary>

Collect `id` from the container, `stat` and `getfacl` on `/data`, the Pod security context, volume type, storage driver notes, and any `fsGroup` or `fsGroupChangePolicy` settings. The likely issue is that the mounted path is not writable by UID `10001` or any group the process has. Choose image ownership, `fsGroup`, init setup, or a storage-side permission change based on the evidence.
</details>

## Hands-On Exercise

You look after a machine that a small team shares. Users report refusals, and a new shared directory is needed. In each task you first collect evidence and only then change something. A repair counts only if the right account gets in **and** a neighbour stays out.

**Environment:** a disposable Ubuntu 24.04 virtual machine with `sudo`. A container is not enough, because Task 1 needs a running systemd. Do not use a machine that you need. If you can take a snapshot, take one now: going back to it is the complete reset.

The setup creates four accounts without a password, two groups, and the directory `/srv/kd-lab`. It stops without a change if one of the names is already in use:

```bash
kd_in_use() {
  getent passwd kdamy kdben kdsvc kdeve
  getent group kdteam kdreports kdamy kdben kdsvc kdeve
  ls -d /srv/kd-lab /srv/kd-lab.created 2>/dev/null
  systemctl list-units --all --plain --no-legend kd-report.service
}
if [ -n "$(kd_in_use)" ]; then
  echo "STOP: these names are already in use. If they come from this lab, run Clean Up first."
  kd_in_use
elif ! command -v setfacl > /dev/null && ! { sudo apt-get update && sudo apt-get install -y acl; }; then
  echo "STOP: the package acl could not be installed. Nothing was created."
else
  sudo touch /srv/kd-lab.created
  sudo groupadd kdteam
  sudo groupadd kdreports
  for u in kdamy kdben kdsvc kdeve; do sudo useradd --no-create-home --shell /bin/bash "$u"; done
  sudo usermod -aG kdteam kdamy
  sudo usermod -aG kdteam kdben
  sudo install -d -m 755 /srv/kd-lab
  echo "setup finished"
fi
```

| Account | Who it is | Groups |
|---|---|---|
| `kdamy`, `kdben` | Members of the team | `kdteam` |
| `kdsvc` | A service account | None at first |
| `kdeve` | A user who must not see anything | None |

Run a command as one of them with `sudo -u kdamy COMMAND`. If you stop in the middle or lose the terminal, run Clean Up and start again from here.

### Task 1: The Service That Still Cannot Read

The service `kd-report` runs as `kdsvc` and must read `/srv/kd-lab/report/plan.txt`. An administrator writes: "I fixed the permissions an hour ago, I checked it with `id`. It must be a bug in the program."

<details>
<summary>Setup: copy it without studying it, because it contains the fault</summary>

```bash
sudo install -d -m 755 /srv/kd-lab/report
sudo tee /srv/kd-lab/report/run.sh > /dev/null <<'EOF'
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
sudo chmod 755 /srv/kd-lab/report/run.sh
echo "the plan" | sudo tee /srv/kd-lab/report/plan.txt > /dev/null
sudo chown root:kdreports /srv/kd-lab/report/plan.txt
sudo chmod 640 /srv/kd-lab/report/plan.txt
sudo systemd-run --quiet --unit=kd-report --service-type=exec --uid=kdsvc /srv/kd-lab/report/run.sh
sudo usermod -aG kdreports kdsvc
```
</details>

See the symptom. The last line of the log says `report: failed`. Note the rights of the directory and the file as well:

```bash
sleep 2
sudo journalctl -u kd-report -n 1 -o cat --no-pager
ls -ld /srv/kd-lab/report /srv/kd-lab/report/plan.txt
```

**Goal:** Explain with two pieces of evidence that contradict each other why the service fails. Then repair it. Do not change the file, the directory, or any group.

<details>
<summary>Hint</summary>

The administrator asked the database. Which question did nobody ask? You get the PID of the service with `systemctl show -p MainPID --value kd-report`.
</details>

<details>
<summary>Solution</summary>

```bash
id kdsvc
pid=$(systemctl show -p MainPID --value kd-report)
grep -E '^(Uid|Groups):' "/proc/$pid/status"
getent group kdreports
```

`id` lists `kdreports`. The process does not have the number of this group in its `Groups` line. It started before the change and keeps the list from its start. The file is correct, and so is the group. The process is out of date, so restart it. You can see the change in its new PID and its new list:

```bash
sudo systemctl restart kd-report
pid=$(systemctl show -p MainPID --value kd-report)
grep -E '^Groups:' "/proc/$pid/status"
```
</details>

**Check:** you need `report: ok`, the same two lines from `ls` as before, and `kdeve refused`.

```bash
sleep 2
sudo journalctl -u kd-report -n 1 -o cat --no-pager
ls -ld /srv/kd-lab/report /srv/kd-lab/report/plan.txt
sudo -u kdeve cat /srv/kd-lab/report/plan.txt 2>/dev/null || echo "kdeve refused"
```

If it still says `failed`, collect both pieces of evidence again. If a line from `ls` has changed, even by a `+` at its end, you changed the file and not the cause. Take that back first.

### Task 2: Three Files, One Message

The account `kdamy` must be able to read three files. Each attempt ends with the same message, `Permission denied`. The setup gives each file one of three faults, in random order.

<details>
<summary>Setup: copy it without studying it, because it contains the faults</summary>

```bash
set -- $(shuf -e 1 2 3)
for c in a b c; do
  dir=/srv/kd-lab/cases/$c/data
  sudo install -d -m 755 "/srv/kd-lab/cases/$c" "$dir"
  echo "content of $c" | sudo tee "$dir/file.txt" > /dev/null
  case $1 in
    1) sudo chmod 644 "$dir/file.txt"; sudo chmod 750 "$dir" ;;
    2) sudo setfacl -m u:kdamy:r "$dir/file.txt"; sudo chmod 600 "$dir/file.txt" ;;
    3) sudo chown kdamy:kdteam "$dir/file.txt"; sudo chmod 040 "$dir/file.txt" ;;
  esac
  shift
done
```
</details>

See the symptom:

```bash
for c in a b c; do sudo -u kdamy cat "/srv/kd-lab/cases/$c/data/file.txt" || true; done
```

**Goal:** For each file, name the rule that refuses `kdamy` and the line of output that proves it. Then make the smallest change that lets `kdamy` read. `kdeve` must stay out of all three.

<details>
<summary>Hint 1: a fixed order of questions</summary>

Follow the diagram of the gates. Can `kdamy` pass every directory? Which class does the kernel choose for this account and this file: owner, ACL entry, group, or other? What does this class allow?
</details>

<details>
<summary>Hint 2: commands</summary>

`sudo namei -l FILE` answers the first question. `sudo getfacl -p FILE` answers the other two: look at the `# owner:` line, at the entry for `kdamy`, and at the comment `#effective`.
</details>

<details>
<summary>Solution</summary>

```bash
for c in a b c; do
  f=/srv/kd-lab/cases/$c/data/file.txt
  echo "=== $c"
  sudo namei -l "$f"
  sudo getfacl -p "$f"
done
```

Your order differs, but you find these three:

| Evidence | Rule | Smallest repair |
|---|---|---|
| `namei` shows `drwxr-x--- root root data`. The file itself is `644`. | No search permission on a directory of the path | Give the directory to the group of `kdamy`: `sudo chgrp kdteam DIR` |
| `user:kdamy:r--  #effective:---` | The mask cuts the ACL entry | Raise the mask to read: `sudo setfacl -m m::r FILE` |
| `# owner: kdamy` and `user::---`, although the group may read | The owner class is chosen, and it is empty | `sudo chmod u+r FILE` |

Opening the directory with `chmod 755` would also help `kdamy`. But the file is `644`, so `kdeve` could read it as well. These commands apply each repair to the case whose evidence asks for it:

```bash
for c in a b c; do
  dir=/srv/kd-lab/cases/$c/data
  f=$dir/file.txt
  if ! sudo -u kdamy test -x "$dir"; then
    sudo chgrp kdteam "$dir"
  elif sudo getfacl -p "$f" | grep -q '^user:kdamy:.*#effective:---'; then
    sudo setfacl -m m::r "$f"
  else
    sudo chmod u+r "$f"
  fi
done
```
</details>

**Check:** you need `kdamy reads only, kdeve refused` three times.

```bash
for c in a b c; do
  f=/srv/kd-lab/cases/$c/data/file.txt
  amy=refused; eve=refused
  sudo -u kdamy cat "$f" > /dev/null 2>&1 && amy="reads only"
  sudo -u kdamy test -w "$f" && amy="reads and writes"
  sudo -u kdeve cat "$f" > /dev/null 2>&1 && eve=reads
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
sudo install -d -o root -g kdteam -m 2770 /srv/kd-lab/share
sudo setfacl -m u:kdsvc:rx,d:g::rwx,d:u:kdsvc:rx,d:o::- /srv/kd-lab/share
getfacl -p /srv/kd-lab/share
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

**Check:** this function tests each requirement with the real accounts. It works in a directory of its own and removes it afterwards.

```bash
check_share() {
  local s=/srv/kd-lab/share d=/srv/kd-lab/share/check-$$ bad=0
  expect() {
    local want=$1 text=$2 got=no; shift 2
    sudo -u "$@" > /dev/null 2>&1 && got=yes
    if [ "$got" = "$want" ]; then echo "pass  $text"; else echo "FAIL  $text"; bad=1; fi
  }
  expect yes "1 kdamy creates with umask 077"    kdamy bash -c "umask 077; mkdir $d && echo v1 > $d/app"
  expect yes "1 kdben changes the file of kdamy" kdben bash -c "echo v2 >> $d/app"
  expect yes "1 kdben creates with umask 077"    kdben bash -c "umask 077; echo v1 > $d/lib"
  expect yes "1 kdamy changes the file of kdben" kdamy bash -c "echo v2 >> $d/lib"
  expect yes "2 kdsvc reads the new file"        kdsvc cat "$d/app"
  expect no  "2 kdsvc cannot change it"          kdsvc bash -c "echo x >> $d/app"
  expect no  "2 kdsvc cannot create a file"      kdsvc touch "$s/check-svc"
  expect no  "3 kdeve cannot list"               kdeve ls "$s"
  expect no  "4 kdamy cannot change the rights"  kdamy chmod 2770 "$s"
  expect no  "4 kdben cannot change the rights"  kdben chmod 2770 "$s"
  sudo rm -rf -- "$d" "$s/check-svc"
  return "$bad"
}
check_share && echo "all requirements met"
```

Read a `FAIL` line as a question. If a member cannot change the file of the other one, look at that file, not at the directory: `sudo getfacl -p` shows whether the entries were inherited and what the mask cuts. A line with `cannot` that fails means that a right is too wide.

### Task 4 (Optional): The Same Rules in a Pod

This task needs Docker, [`kind`](https://kind.sigs.k8s.io/), and `kubectl`. Without them, read the manifest and answer the question; nothing later depends on it.

Before you run it, predict: which user and which groups does the process have, who owns the file `/tmp/ok`, and which group does it get?

```bash
kind create cluster --name kd-perms --wait 120s
kubectl --context kind-kd-perms apply -f - <<'EOF'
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
      command: ["sh", "-c", "touch /tmp/ok; sleep 3600"]
      securityContext:
        allowPrivilegeEscalation: false
        readOnlyRootFilesystem: true
        capabilities:
          drop: ["ALL"]
      volumeMounts:
        - name: tmp
          mountPath: /tmp
  volumes:
    - name: tmp
      emptyDir: {}
EOF
kubectl --context kind-kd-perms wait pod/users-perms-demo --for=condition=Ready --timeout=90s
kubectl --context kind-kd-perms exec users-perms-demo -- sh -c 'id; ls -ld /tmp; ls -ln /tmp/ok; grep -E "^(Groups|NoNewPrivs)" /proc/1/status'
```

<details>
<summary>What you should see, and why</summary>

`id` reports user `10001`, group `10001`, and the extra group `20001` from `fsGroup`. No name appears, because the image has no account with this number; the kernel does not need one. The file belongs to `10001` and to the group `20001`. That is the setgid rule from this module: `ls -ld /tmp` shows the `s`, because Kubernetes prepared the volume like a shared directory. `NoNewPrivs: 1` comes from `allowPrivilegeEscalation: false`.
</details>

Remove the cluster of this task:

```bash
kind delete cluster --name kd-perms
```

### Clean Up

This removes what the setup created, and nothing else. The setup had checked that none of these names existed before. You can run it again at any time, also after an interruption:

```bash
kd_leftovers() {
  getent passwd kdamy kdben kdsvc kdeve
  getent group kdteam kdreports kdamy kdben kdsvc kdeve
  ls -d /srv/kd-lab 2>/dev/null
  systemctl list-units --all --plain --no-legend kd-report.service
}
if [ -e /srv/kd-lab.created ]; then
  sudo systemctl stop kd-report.service 2>/dev/null
  sudo systemctl reset-failed kd-report.service 2>/dev/null
  for u in kdamy kdben kdsvc kdeve; do
    if getent passwd "$u" > /dev/null; then sudo userdel "$u"; fi
  done
  for g in kdteam kdreports kdamy kdben kdsvc kdeve; do
    if getent group "$g" > /dev/null; then sudo groupdel "$g"; fi
  done
  sudo rm -rf /srv/kd-lab
  left=$(kd_leftovers)
  if [ -z "$left" ]; then
    sudo rm /srv/kd-lab.created
    echo "clean-up complete"
  else
    echo "still there:"
    echo "$left"
  fi
else
  echo "nothing to clean: the setup of this lab did not run here"
fi
```

If an account is still there, `userdel` has printed the reason, usually a process that still runs as this user. End it and run the block again. The package `acl` stays installed. For a complete reset, go back to your snapshot or delete the virtual machine.

### Success Criteria

- [ ] Proved with two contradicting outputs why `kd-report` failed, and repaired it without touching a file, a directory, or a group
- [ ] Named the refusing rule and its evidence for each of the three files, and kept `kdeve` out
- [ ] Gave a reason for owner, group, mode, and ACL of the shared directory, and passed every line of `check_share`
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
- [Linux kernel: Idmappings](https://docs.kernel.org/filesystems/idmappings.html) - kernel explanation of user ID and group ID mappings used for ownership and permission checks.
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
- [man7: sudoers(5)](https://www.man7.org/linux/man-pages/man5/sudoers.5.html) - sudoers policy syntax, defaults, environment handling, and event logging behavior.
- [man7: auditd(8)](https://man7.org/linux/man-pages/man8/auditd.8.html) - Linux Audit userspace daemon, rules, auditctl, ausearch, and audit log responsibilities.
- [man7: login.defs(5)](https://man7.org/linux/man-pages/man5/login.defs.5.html) - shadow suite defaults including UID/GID ranges, password policy, home mode, and login settings.
- [man7: PAM(8)](https://man7.org/linux/man-pages/man8/pam.8.html) - Linux-PAM service configuration and auth/account/password/session management groups.
- [man7: pam.d(5)](https://man7.org/linux/man-pages/man5/pam.d.5.html) - PAM service file syntax, management groups, and control flag behavior.
- [man7: pam_permit(8)](https://man7.org/linux/man-pages/man8/pam_permit.8.html) - PAM module that always returns success and is unsafe before real authentication checks.
- [man7: pam_faillock(8)](https://man7.org/linux/man-pages/man8/pam_faillock.8.html) - counting failures, with two complete example stacks.
- [Linux-PAM 1.5.3: pam_faillock.c](https://github.com/linux-pam/linux-pam/blob/v1.5.3/modules/pam_faillock/pam_faillock.c) - the return values of `preauth`, `authfail`, and `authsucc`.
- [man7: limits.conf(5)](https://man7.org/linux/man-pages/man5/limits.conf.5.html) - `pam_limits` syntax for login-session resource limits and `nonewprivs`.
- [man7: PR_SET_NO_NEW_PRIVS](https://man7.org/linux/man-pages/man2/PR_SET_NO_NEW_PRIVS.2const.html) - kernel `no_new_privs` behavior across `execve`, fork, and clone.
- [Kubernetes v1.35: Configure a Security Context](https://v1-35.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/) - `runAsUser`, `runAsGroup`, `fsGroup`, capabilities, `allowPrivilegeEscalation`, and read-only root filesystem behavior.
- [Kubernetes v1.35: Pod Security Standards](https://v1-35.docs.kubernetes.io/docs/concepts/security/pod-security-standards/) - Baseline and Restricted controls for non-root users, privilege escalation, seccomp, and capability drops.
- [RHEL 9: Building, running, and managing containers](https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/9/html-single/building_running_and_managing_containers/index) - rootless Podman setup, `/etc/subuid`, `/etc/subgid`, and rootless container limitations.
