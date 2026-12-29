---
citations_verified: true
revision_pending: false
title: "Module 2.3: Capabilities & Linux Security Modules"
slug: linux/foundations/container-primitives/module-2.3-capabilities-lsms
sidebar:
  order: 4
lab:
  id: "linux-2.3-capabilities-lsms"
  url: "https://killercoda.com/kubedojo/scenario/linux-2.3-capabilities-lsms"
  duration: "35-45 min (estimate)"
  difficulty: "intermediate"
  environment: "ubuntu"
---

> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 120–150 minutes (long-form read + hands-on exercise)
>
> **Prerequisites**: See [Prerequisites](#prerequisites) below

## Prerequisites

You should be able to read `ls -l` output, use `sudo`, and start and inspect a systemd service. Read these two modules first:

- [Module 1.4: Users & Permissions](/linux/foundations/system-essentials/module-1.4-users-permissions/), because owner and mode are the first permission check, and this module adds the others.
- [Module 2.1: Linux Namespaces](/linux/foundations/container-primitives/module-2.1-namespaces/), because a namespace decides what a process sees. This module is about what it may do.

Use a Linux machine that you may break and rebuild, such as a virtual machine. Log in as an ordinary user with `sudo` rights, not as root, because root passes many of the checks that you want to see fail. The commands were run on Ubuntu 24.04 LTS. Docker is needed for one optional worked example. You do not need a Kubernetes cluster: you can read the YAML examples, or apply them if you have one.

## Learning Outcomes

After this module, you will be able to:

- **Audit** the capability sets of a process or container and say which privileges it can use now and which it could gain.
- **Configure** least privilege for a program: with file capabilities, with ambient capabilities, and with a Kubernetes security context.
- **Diagnose** a refused operation by finding the system call that failed, and then the layer that refused it: file permissions, capabilities, AppArmor, or seccomp.
- **Implement** a small AppArmor profile, test it without blocking, and then enforce it.
- **Evaluate** requests for more privilege, and answer each with the narrowest change that serves the need.

## Why This Module Matters

**Hypothetical scenario:** A web service moves from root to an ordinary user, and it stops with `Permission denied`. One engineer adds a capability to the Pod, and nothing changes. A second engineer sets `privileged: true`, and the service runs. The change stays, because it works. Months later somebody exploits a bug in that service. The attacker now has all capabilities, all devices of the node, and no system call filter.

The first engineer had the right idea and missed one detail of how Linux hands out capabilities. The second one removed four protections to get past one of them. Neither found out which check had said no.

That is the skill of this module. Several independent parts of the kernel can refuse an operation, and most refusals arrive as one of the same two error messages. If you can name the part that refused, the repair is usually one line. If you cannot, the only repair that always works is to switch everything off.

## Linux Capabilities: Root Is Not One Thing

Traditional Unix knows two kinds of users. For user ID (UID) 0 the kernel skips the permission checks. Everybody else has to pass them. That is awkward for a service that needs one single privilege: a web server that listens on port 80 had to start as root, and so it could also load kernel modules.

```mermaid
graph TD
    subgraph "Traditional Model"
        R["Root (UID 0)<br/>ALL PRIVILEGES<br/>- Bind any port<br/>- Read any file<br/>- Kill any process<br/>- Load kernel modules<br/>- Reboot system<br/>- Change any config"]
        U["Normal User (UID 1000)<br/>Limited privileges<br/>- Can't bind &lt; 1024<br/>- Own files only<br/>- Own processes only<br/>- No kernel access<br/>- Can't reboot<br/>- Limited config"]
    end
    N["ALL or NOTHING - dangerous for services that need only ONE<br/>capability from the 'ALL' bucket"]
```

[Capabilities](https://man7.org/linux/man-pages/man7/capabilities.7.html) split the power of root into separate units. The kernel no longer asks "is this UID 0?" but "does this process have `CAP_NET_BIND_SERVICE`?". Root is powerful only because a program that root starts normally gets all of them.

```mermaid
graph TD
    subgraph "Capabilities Model"
        Root["Root's powers split into about 40 capabilities:"]
        Root --> C1["CAP_NET_BIND_SERVICE<br/>Bind &lt; 1024"]
        Root --> C2["CAP_CHOWN<br/>Change owner"]
        Root --> C3["CAP_KILL<br/>Kill any proc"]
        Root --> C4["CAP_SYS_ADMIN<br/>Many things!"]
        Root --> C5["CAP_NET_ADMIN<br/>Network cfg"]
        Root --> C6["CAP_SYS_PTRACE<br/>Trace procs"]
        Root --> C7["CAP_NET_RAW<br/>Raw sockets"]
        Root --> C8["CAP_SETUID<br/>Set UID"]
        Root --> C9["CAP_SETGID<br/>Set GID"]
        Root --> C10["..."]
    end
```

These are the ones you will meet most often in reviews:

| Capability | What it allows | Who needs it |
|------------|----------------|--------------|
| `CAP_NET_BIND_SERVICE` | Listen on ports below 1024 | Web servers, DNS servers |
| `CAP_NET_RAW` | Raw network packets | Packet tools |
| `CAP_NET_ADMIN` | Change interfaces, routes, firewall rules | Network plugins, VPN clients |
| `CAP_CHOWN` | Change the owner of any file | Installers, start scripts that run as root |
| `CAP_DAC_OVERRIDE` | Ignore the read, write and execute bits of files | Backup tools |
| `CAP_SETUID`, `CAP_SETGID` | Become another user or group | `sudo`, servers that start as root and then drop it |
| `CAP_KILL` | Send signals to processes of other users | Process managers |
| `CAP_SYS_PTRACE` | Trace processes of other users and read their memory | Debuggers |
| `CAP_SYS_ADMIN` | Mount filesystems, enter namespaces, and [a long list of other things](https://man7.org/linux/man-pages/man7/capabilities.7.html) | Very few programs |

The names do not tell you how large each one is. `CAP_NET_BIND_SERVICE` is one small permission. `CAP_SYS_ADMIN` is so broad that its own manual page calls it "the new root". A process with `CAP_DAC_OVERRIDE` can write to `/etc/shadow`, and one with `CAP_SYS_PTRACE` can take over a more powerful process. So the number of capabilities says little. Ask of each one what an attacker could do with it.

> **Pause and predict:** A web server is compromised. In the first case it runs as root. In the second case it runs as an ordinary user with only `CAP_NET_BIND_SERVICE`. What can the attacker do in the second case that an ordinary user without capabilities could not do?

<details>
<summary>Check your prediction</summary>

Listen on ports below 1024, and nothing else. The attacker still reads whatever the service user may read, and that can be bad enough: the capability does not protect the data of the service itself. But the way to the rest of the machine is closed. The attacker cannot change the owner of files, read the files of other users, load a kernel module or change the network.
</details>

### Five Sets, Not One

A process does not simply "have" a capability. It has five sets, and each answers a different question:

| Set | In `/proc/<pid>/status` | The question it answers |
|-----|------------------------|-------------------------|
| Effective | `CapEff` | What does the kernel accept **now**? Every check uses this set. |
| Permitted | `CapPrm` | What may the process switch on by itself? |
| Bounding | `CapBnd` | Which capabilities can a program file still **add** when the process starts it? |
| Ambient | `CapAmb` | What does an ordinary program keep when a user other than root starts it? |
| Inheritable | `CapInh` | What does a program keep if its file asks for it as well? Rarely used on its own. |

For an audit you usually need two of them. `CapEff` tells you what the process can do now. `CapBnd` tells you what it could still get by starting another program. Glance at `CapInh` as well: capabilities in the inheritable set [are not limited by the bounding set](https://man7.org/linux/man-pages/man7/capabilities.7.html). It is usually empty. If it is not, count its capabilities as possible too.

### Worked Example: Read Your Own Sets

Compare your shell with root:

```bash
grep Cap /proc/self/status
sudo grep Cap /proc/self/status
```

Each line is a bit mask in hexadecimal. In an SSH session on Ubuntu 24.04 you see for yourself:

```text
CapInh:	0000000000000000
CapPrm:	0000000000000000
CapEff:	0000000000000000
CapBnd:	000001ffffffffff
CapAmb:	0000000000000000
```

As an ordinary user you have no capability. The bounding set is full, so you could gain any of them, and `sudo` does exactly that: in its output `CapPrm` and `CapEff` are also `000001ffffffffff`.

If you sit at the console or the desktop of the machine, you may see `0000000800000000` in some lines instead of zeros. That is `cap_wake_alarm`, a timer that may wake the machine from sleep. systemd [gives it to users who log in locally](https://www.freedesktop.org/software/systemd/man/latest/pam_systemd.html), in the ambient set. It changes nothing in this module.

`capsh` translates a mask into names:

```bash
capsh --decode=000001ffffffffff
capsh --decode=00000000a80425fb
```

The first mask has all 41 capabilities. The second one has 14, and you will meet it again: it is what Docker gives to a container.

## How a Program Gets a Capability

Capabilities are recalculated each time a process starts another program with [`execve()`](https://man7.org/linux/man-pages/man7/capabilities.7.html). A new process alone changes nothing, because a child gets a copy of all sets. Three rules cover most cases. The first two are simplified: they assume that the inheritable set is empty.

| Who starts what | What the new program gets |
|-----------------|---------------------------|
| UID 0 starts any program | Everything in the bounding set |
| Another user starts a program whose file has capabilities | The capabilities of the file, as far as the bounding set has them |
| Another user starts an ordinary program | The ambient set, permitted and effective at once, and nothing else |

With an inheritable set that is not empty, root gets those capabilities in addition, and so does a program whose file asks for them in its own inheritable set. The third rule needs no such assumption. A capability can be ambient only if it is inheritable too, which is why you set both in Task 3.

The last row is the detail from the scenario above. An ordinary user with a full bounding set and an empty ambient set gets nothing. Remember it. It returns in Kubernetes.

### File Capabilities

A capability can be attached to a program file. Then every user who may run the file gets that capability, but only in this program. On Ubuntu `ping` works this way:

```bash
getcap /usr/bin/ping
ls -l /usr/bin/ping
```

`getcap` prints `cap_net_raw=ep`: the capability is permitted (`p`) and becomes effective (`e`) at the start. `ls` shows an ordinary file that belongs to root, without the set-user-ID bit. In older distributions `ping` was a set-user-ID program and ran with all the power of root. A bug in it then gave away the machine. Now it gives away raw network packets.

`sudo setcap <capability>=ep <file>` attaches a capability and `sudo setcap -r <file>` removes it. You do both in Task 2. Three properties matter in practice:

- **The capability belongs to the file, not to its name or its contents.** A copy does not have it, and an update that replaces the file loses it.
- **Everybody who may execute the file gets it.** So never attach one to an interpreter such as `python3` or `bash`: then every script has it.
- **It can stop the program from starting.** If the bounding set does not contain a capability that the file demands with `e`, [`execve()` fails](https://man7.org/linux/man-pages/man7/capabilities.7.html) with `Operation not permitted`. The program never runs, and it cannot write a log line. In containers this is a common surprise after `drop: ["ALL"]`.

### `no_new_privs`: No More at the Next Start

A process can give up the possibility of gaining anything. After it sets the flag [`no_new_privs`](https://docs.kernel.org/userspace-api/no_new_privs.html), set-user-ID bits and file capabilities no longer add privileges, in this process and in all its children. The flag cannot be removed again. Compare:

```bash
sudo id -u
setpriv --no-new-privs sudo id -u
```

The first command prints 0, because `sudo` is a set-user-ID program. The second one fails before it could ask for a password, and `sudo` even names the reason: the "no new privileges" flag is set.

In Kubernetes this flag is called `allowPrivilegeEscalation: false`. It takes nothing away that the process already has. It closes the way to more.

> **Pause and predict:** A container image runs as UID 1000. Its program file has `cap_net_bind_service=ep`. The Pod drops all capabilities, adds `NET_BIND_SERVICE`, and sets `allowPrivilegeEscalation: false`. Can the program use the capability?

<details>
<summary>Check your prediction</summary>

No. The bounding set has the capability, and the file asks for it, so the second row of the table would grant it. But `allowPrivilegeEscalation: false` sets `no_new_privs`, and the kernel then ignores what the file would add. The program starts without the capability. Two settings that are both good advice cancel each other here. The way out is to avoid the need, and the next section shows how.
</details>

## Capabilities in Containers

A container process is an ordinary process, so all of this applies to it. The runtime decides which capabilities the first process gets, and it removes the others from the bounding set, so that no program in the container can get them back. This is why root in a container is weaker than root on the host, even without a user namespace.

[Docker keeps 14 capabilities](https://docs.docker.com/engine/containers/run/#runtime-privilege-and-linux-capabilities) by default, a compromise that lets most images work:

```text
Default Docker capabilities:
- CAP_CHOWN
- CAP_DAC_OVERRIDE
- CAP_FSETID
- CAP_FOWNER
- CAP_MKNOD
- CAP_NET_RAW
- CAP_SETGID
- CAP_SETUID
- CAP_SETFCAP
- CAP_SETPCAP
- CAP_NET_BIND_SERVICE
- CAP_SYS_CHROOT
- CAP_KILL
- CAP_AUDIT_WRITE

NOT included (dangerous):
- CAP_SYS_ADMIN    ← Container escape risk!
- CAP_NET_ADMIN    ← Network manipulation
- CAP_SYS_PTRACE   ← Debug other processes
- CAP_SYS_MODULE   ← Load kernel modules
```

An application rarely needs these 14. The safer habit is to drop all of them and add back what the application proves to need. "Proves" is the important word, as the next example shows.

### Worked Example: What Does nginx Really Need?

This example is optional. It needs a running Docker Engine that your user may control. Check that first:

```bash
docker version --format '{{.Server.Version}}'
```

If this prints a version, continue. If it reports `permission denied`, [your user has no access to the Docker daemon](https://docs.docker.com/engine/install/linux-postinstall/#manage-docker-as-a-non-root-user). Then write `sudo docker` for `docker` in every command of this example.

The example uses the official `nginx` image, which starts as root and then switches its worker processes to the user `nginx`. A plausible guess says that a web server needs the capability for port 80 and nothing else:

```bash
docker run --rm --cap-drop=ALL --cap-add=NET_BIND_SERVICE nginx:1.29 nginx -g 'daemon off;' 2>&1 | grep emerg
```

The guess is wrong. nginx stops with a message like this one:

```text
nginx: [emerg] chown("/var/cache/nginx/client_temp", 101) failed (1: Operation not permitted)
```

The message names the operation: `chown`. That is `CAP_CHOWN`. Add it, and the next message names `setgid`, and then `setuid`. The list that works is the result of three observations. This container runs in the background, so give it a name that no other container has, and note the name before you start it:

```bash
NAME=cap-demo-$(cat /proc/sys/kernel/random/uuid)
echo "Container: $NAME"
```

The container will run without your terminal. If a terminal closes at any moment from now on, open a new one and first set `NAME` to the name that you noted. Without a name, the next command refuses to start anything:

```bash
docker run -d --name "${NAME:?set NAME to the name that you noted}" --cap-drop=ALL --cap-add=CHOWN --cap-add=SETGID --cap-add=SETUID nginx:1.29
sleep 2
docker exec "$NAME" curl -sI http://127.0.0.1/ | head -n 1
docker exec "$NAME" grep Cap /proc/1/status
```

nginx answers with `HTTP/1.1 200 OK` on port 80, and the capability from the guess is not in the list. Docker starts containers with the kernel setting [`net.ipv4.ip_unprivileged_port_start`](https://docs.kernel.org/networking/ip-sysctl.html) at 0, which means that no port in this container is privileged. [This has been the default since Docker 20.10](https://docs.docker.com/engine/release-notes/20.10/), and many instructions on the internet are older than that.

Remove the container:

```bash
docker rm -f "${NAME:?set NAME to the name that you noted}"
```

You can repeat this. `No such container` means that it is already gone.

There are two lessons. First, measure and do not guess: a guess gave you one capability too many and three too few. Second, ask whether the need itself can go away. All three capabilities serve only the switch from root to another user. An image that starts as an ordinary user and listens on port 8080 needs none of them.

### `--privileged` Is More Than All Capabilities

`docker run --privileged`, and `privileged: true` in Kubernetes, do four things at once. They grant [all capabilities, give access to all devices of the host](https://docs.docker.com/engine/containers/run/#runtime-privilege-and-linux-capabilities), and switch off [the seccomp filter and the AppArmor or SELinux profile](https://v1-35.docs.kubernetes.io/docs/concepts/security/linux-kernel-security-constraints/#privileged-containers), even if the manifest asks for them. So it is a useful test and a bad repair: if a container works with it, you know that one of four layers said no, and you still do not know which.

### Kubernetes: the Security Context

In Kubernetes you set capabilities [for each container](https://v1-35.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/#set-capabilities-for-a-container), without the prefix `CAP_`:

```yaml
securityContext:
  capabilities:
    drop: ["ALL"]
    add: ["NET_BIND_SERVICE"]
```

For a container that runs as root this does what it says. For a container that runs as another user it usually does **nothing**. Look at the sets of such a process, with `runAsUser: 1000` and the block above:

```text
CapInh:	0000000000000000
CapPrm:	0000000000000000
CapEff:	0000000000000000
CapBnd:	0000000000000400
CapAmb:	0000000000000000
```

The added capability arrived in the bounding set only. That is permission to gain it, and an ordinary program gains nothing. Kubernetes has no field for the ambient set. This was the mistake of the first engineer in the scenario.

So how does a container without root listen on port 80? From best to worst:

1. **Do not need it.** Listen on 8080 in the container. A Service can still offer port 80 and forward to `targetPort: 8080`.
2. **Move the limit.** The Pod setting [`net.ipv4.ip_unprivileged_port_start`](https://v1-35.docs.kubernetes.io/docs/tasks/administer-cluster/sysctl-cluster/) is on the list of safe sysctls. With the value 80, ports from 80 upwards are free in this Pod.
3. **Use a file capability** in the image, add the capability to the Pod, and accept `allowPrivilegeEscalation: true`.

> **Snapshot — as of 2026-12. Verify before you rely on it.** containerd 2 and later [set this limit to 0 for all Pods that do not use the host network](https://github.com/containerd/containerd/blob/main/docs/cri/config.md). There, a program without root can listen on port 80 without any of the three ways, and the `add` line above is useless but harmless. Before version 2 this was off by default. The proposal for ambient capabilities in Kubernetes, [KEP-2763](https://github.com/kubernetes/enhancements/tree/master/keps/sig-security/2763-ambient-capabilities), is still marked as provisional.

## Who Said No? Four Layers and Two Error Messages

Capabilities are one of several checks. When a program asks the kernel to do something, the request passes these stations, and each one can stop it:

```mermaid
graph TD
    subgraph "Security Stack"
        App["Application"]
        App -- "System call" --> Sec["1. seccomp<br/>May this process make this system call at all?"]
        Sec --> DAC["2. DAC (Discretionary Access Control)<br/>Do owner and mode (rwx) allow it?"]
        DAC -- "yes" --> LSM["4. LSM (Linux Security Module)<br/>AppArmor or SELinux: does the policy allow it?<br/>Mandatory Access Control (MAC)"]
        DAC -- "no, or the operation is privileged" --> Cap["3. Capabilities<br/>Does the process have the right CAP_*?"]
        Cap --> LSM
        LSM --> Kernel["The kernel does it"]
    end
```

The picture is simplified, but it shows the three relationships that you need:

- **A capability overrides DAC.** It is asked only if owner and mode say no, or if the operation is always privileged. So a missing capability is never the reason why the owner of a file with mode 600 cannot read it.
- **An LSM can only refuse.** AppArmor cannot allow what file permissions forbid. It takes away, even from root.
- **seccomp comes first and is not an LSM.** It filters system calls [before the kernel executes them](https://docs.kernel.org/userspace-api/seccomp_filter.html). It does not know which file is meant.

The program sees none of this. It gets an error number, and there are mostly two:

| Message | Error | Typical sources |
|---------|-------|-----------------|
| `Permission denied` | `EACCES` | File permissions, AppArmor, SELinux, and the check for ports below 1024 |
| `Operation not permitted` | `EPERM` | Most missing capabilities, and the default seccomp profiles of container runtimes |

The message is a first hint and not a proof. A port below 1024 is a matter of capabilities and still reports `Permission denied`.

### Worked Example: Root May Not Change an Owner

A maintenance job runs as root and fails. This reproduces it, with a temporary service that lacks one capability:

```bash
F=$(mktemp)
sudo systemd-run --quiet --wait --pipe --collect -p CapabilityBoundingSet=~CAP_CHOWN chown nobody "$F"
```

```text
chown: changing ownership of '/tmp/tmp.5ZbqHn0Xrd': Operation not permitted (os error 1)
```

"But it runs as root" explains nothing. Go in this order.

**1. Which system call fails, and on what?** `strace` shows each call with its result:

```bash
sudo systemd-run --quiet --wait --pipe --collect -p CapabilityBoundingSet=~CAP_CHOWN \
  strace -e 'trace=/chown' chown nobody "$F" 2>&1 | grep -E '^(chown|fchownat)\(.* = -1 EPERM'
```

```text
chown("/tmp/tmp.5ZbqHn0Xrd", 65534, 1000) = -1 EPERM (Operation not permitted)
```

GNU `chown` on Ubuntu 24.04 shows `fchownat` and omits `(os error 1)` from its own error message. In either trace, look for the file and `EPERM` on the ownership call.

**2. What does the process have?** One look at its status answers for three layers:

```bash
sudo systemd-run --quiet --wait --pipe --collect -p CapabilityBoundingSet=~CAP_CHOWN sh -c 'grep -E "^(Uid|CapEff|NoNewPrivs|Seccomp):" /proc/self/status; cat /proc/self/attr/current'
capsh --decode=000001fffffffffe
rm -f "$F"
```

```text
Uid:	0	0	0	0
CapEff:	000001fffffffffe
NoNewPrivs:	0
Seccomp:	0
unconfined
```

`Seccomp: 0` means that there is no filter, and `unconfined` that no AppArmor profile applies. Only the capabilities are left: the last digit is `e` and not `f`, so one is missing, and in the decoded list `cap_chown` is not there.

**3. Which layer fits?** Changing the owner of a file is always privileged, `CAP_CHOWN` is missing, and nothing else is active. The narrowest repair is this one capability. If the job does not need to change owners at all, remove that step instead.

The services of this example remove themselves. If you lose the terminal before the last block, only an empty file in `/tmp` stays behind.

This table is the same method for all layers. You will use it in the exercise:

| Layer | Where you look | What convicts it |
|-------|----------------|------------------|
| File permissions | `ls -l` for the object, `namei -l` for the path, `id` of the process | Owner and mode say no for this user, and the process has no `CAP_DAC_OVERRIDE` |
| Capabilities | `CapEff` in `/proc/<pid>/status` | The operation needs a capability that is not in the set |
| AppArmor | `/proc/<pid>/attr/current`, and `apparmor="DENIED"` in the kernel log, or in the audit log if `auditd` runs | A log record with this profile and this object |
| seccomp | `Seccomp` in `/proc/<pid>/status`, and the filter in the configuration | A filter is active, its list has the system call, and the other layers allow the operation |

## Linux Security Modules: Policy That Root Cannot Skip

With ordinary permissions the owner decides. Whoever owns a file can make it readable for everybody, and root can do anything. That is called discretionary access control. A [Linux Security Module](https://docs.kernel.org/admin-guide/LSM/index.html) adds mandatory access control: the administrator writes a policy, and it also binds the owner and root.

```bash
cat /sys/kernel/security/lsm; echo
```

The file lists the active modules. On Ubuntu 24.04 it includes `apparmor`. Some of the others are small and have one task, such as `yama`, which limits who may trace whom. SELinux and AppArmor carry a complete policy, and a distribution normally uses one of the two. The table compares them with the smaller SMACK and with seccomp, which people often list here by mistake:

| Mechanism | Where you meet it | How it decides |
|-----------|-------------------|----------------|
| SELinux | Red Hat Enterprise Linux, Fedora, [SUSE Linux Enterprise from version 16](https://documentation.suse.com/releasenotes/sles/16.0/) | By labels on processes and files |
| AppArmor | Ubuntu, Debian, SUSE Linux Enterprise up to version 15 | By the path of a file |
| SMACK | Embedded systems | By simple labels |
| seccomp | Everywhere, **not an LSM** | By system call |

> **Pause and predict:** You get a runbook from a team with Red Hat servers. It says: "If the application is refused, run `ausearch -m AVC`. No records means that the policy is not the problem." Your nodes run Ubuntu, and `auditd` is not installed. What do you expect to find, and what does it prove?

<details>
<summary>Check your prediction</summary>

You find nothing, and it proves nothing. `ausearch` belongs to `auditd` and reads the log that this service writes. Without it there is no such log, although AppArmor may refuse something every second. An empty result from the wrong place is not evidence. On these nodes, look at `/proc/<pid>/attr/current` and search the kernel log for `apparmor="DENIED"`.

The rule is about the place and not about the distribution. AppArmor writes [its records to the kernel log, or to the audit log if `auditd` is installed](https://gitlab.com/apparmor/apparmor/-/wikis/AppArmor_Failures). On an Ubuntu node with `auditd`, `ausearch -m AVC` does find them, and the search in the kernel log is the one that stays empty.
</details>

### AppArmor: Rules About Paths

An [AppArmor](https://gitlab.com/apparmor/apparmor/-/wikis/Documentation) profile belongs to a program or a process and lists what it may do. What is not listed is refused. A shortened profile for a web server:

```text
# /etc/apparmor.d/usr.sbin.nginx (excerpt; a complete profile needs more rules)
include <tunables/global>

/usr/sbin/nginx {
  include <abstractions/base>
  include <abstractions/nameservice>

  # Allow TCP over IPv4 and the port below 1024
  network inet stream,
  capability net_bind_service,

  # Allow reading the configuration
  /etc/nginx/** r,

  # Allow writing logs
  /var/log/nginx/** rw,

  # Allow reading the web root
  /var/www/** r,

  # Everything that is not listed is refused
}
```

Note the line with `capability`. AppArmor also filters capabilities: the process needs the capability itself **and** the permission in the profile.

> **Pause and predict:** An attacker controls this nginx process and wants to change `/var/www/index.html`. The file belongs to the user of the nginx process and has mode 644. What happens?

<details>
<summary>Check your prediction</summary>

The write is refused with `Permission denied`. The file permissions would allow it, because the process owns the file. But the profile has `/var/www/** r` and no `w`, and an LSM can refuse what the owner is allowed to do. Even `chmod 777` would change nothing. For the same reason `ls -l` is misleading here: it shows a file that this user should be able to write.
</details>

A loaded profile has a mode:

| Mode | What it does |
|------|--------------|
| Enforce | Refuses what no rule covers, and logs it |
| Complain | Allows what no rule covers, and logs it. An explicit `deny` rule [still refuses](https://manpages.ubuntu.com/manpages/noble/man8/aa-complain.8.html) |
| Unconfined | No restriction |

Complain mode is the way to a working profile. Run the application through its normal work, its start and its shutdown, read the log, add the rules that are justified, and then enforce. Task 4 does this on a small scale.

```bash
sudo aa-status
```

This shows the loaded profiles, their modes, and the processes that they confine. Counts vary with the installed packages. Some unconfined profiles only mark programs that may create [user namespaces, which Ubuntu otherwise limits](https://documentation.ubuntu.com/release-notes/24.04/).

A profile file on disk has no effect until it is loaded, and a loaded profile has no effect on a process that runs without it. So for one process, the reliable answer is `/proc/<pid>/attr/current`.

One exception matters for a diagnosis: a rule that starts with `deny` [refuses without a log record](https://gitlab.com/apparmor/apparmor/-/wikis/QuickProfileLanguage). So if a process has a profile in enforce mode and no other layer explains the refusal, read the profile too, even if the log is silent.

Docker gives each container the profile [`docker-default`](https://docs.docker.com/engine/security/apparmor/) if AppArmor is active on the host. In Kubernetes you name a profile in the security context:

```yaml
securityContext:
  appArmorProfile:
    type: Localhost
    localhostProfile: my-profile
```

`Localhost` means that the profile [must already be loaded on the node](https://v1-35.docs.kubernetes.io/docs/tutorials/security/apparmor/). If it is not, the container does not start. So a manifest can work on one node and fail on the next, until something installs the profile on every node. If you leave the field out, Kubernetes uses the default profile of the runtime, but only on nodes with AppArmor. With `type: RuntimeDefault` a node without AppArmor [rejects the Pod](https://v1-35.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/#set-the-apparmor-profile-for-a-container) instead of running it without protection.

[Module 4.2](/linux/security/hardening/module-4.2-apparmor/) covers AppArmor in depth, and [Module 4.3](/linux/security/hardening/module-4.3-selinux/) covers SELinux.

## seccomp: Fewer Doors Into the Kernel

The kernel offers more than 300 system calls, and a typical application uses a small part of them. Each of the others is code that an attacker can try to exploit. [seccomp](https://docs.kernel.org/userspace-api/seccomp_filter.html) lets a process carry a filter that decides for each system call:

```mermaid
graph TD
    subgraph "Seccomp Filter"
        App["Application wants to call:<br/>mkdirat(AT_FDCWD, '/data/new', 0755)"]
        App --> Filter["Seccomp BPF Filter<br/>Is the system call 'mkdirat' allowed?<br/>→ Check profile rules"]
        Filter -- "ALLOW" --> Allow["ALLOW<br/>(proceed)"]
        Filter -- "ERRNO" --> Errno["ERRNO(EPERM)<br/>(return error)"]
        Filter -- "KILL_PROCESS" --> Kill["KILL_PROCESS<br/>(end the whole process)"]
    end
```

The filter sees the number of the call and the plain values of its arguments. It [cannot follow a pointer](https://docs.kernel.org/userspace-api/seccomp_filter.html), so it never sees the path. "No `mkdir` below `/etc`" is a rule for AppArmor. "No `mkdir`" is a rule for seccomp.

Container runtimes read filters from a JSON profile:

```json
{
  "defaultAction": "SCMP_ACT_ERRNO",
  "syscalls": [
    {
      "names": ["accept", "accept4", "access", "..."],
      "action": "SCMP_ACT_ALLOW"
    }
  ]
}
```

The dots stand for the rest of the list. The default action applies to everything that is not in it. [The actions](https://man7.org/linux/man-pages/man3/seccomp_rule_add.3.html) differ in how visible a refusal is:

| Action | Effect |
|--------|--------|
| `SCMP_ACT_ALLOW` | Execute the call |
| `SCMP_ACT_ERRNO` | Do not execute it, return an error number |
| `SCMP_ACT_KILL_PROCESS` | End the whole process |
| `SCMP_ACT_KILL_THREAD`, also written `SCMP_ACT_KILL` | End only the thread that made the call |
| `SCMP_ACT_LOG` | Execute the call and log it. This protects nothing |
| `SCMP_ACT_TRACE` | Notify a tracing program |

An error number is friendly to the application and hard to diagnose, because it looks like any other refusal. [`KILL_PROCESS` ends the calling process with all its threads](https://docs.kernel.org/userspace-api/seccomp_filter.html#return-values), by the signal `SIGSYS`. `KILL_THREAD` ends only the calling thread. What you notice of either depends on the service: other worker processes or threads may go on, and a supervisor such as systemd may start the process again. So a service that still answers does not clear the filter. Look for a process that ended with `SIGSYS`.

[Docker's default profile](https://docs.docker.com/engine/security/seccomp/) works like the JSON above and blocks around 44 system calls. It also follows the capabilities: `mount` is on its list of allowed calls [only if the container has `CAP_SYS_ADMIN`](https://github.com/moby/profiles/blob/main/seccomp/default.json). So one added capability can open two layers at once. That is one more reason to be careful with this one.

In Kubernetes the default is a trap. If you do not mention seccomp, a Pod runs [`Unconfined`](https://v1-35.docs.kubernetes.io/docs/tutorials/security/seccomp/), unless the administrator started the kubelet with `--seccomp-default`. So say it:

```yaml
securityContext:
  seccompProfile:
    type: RuntimeDefault
```

A profile of your own (`type: Localhost`) must exist as a file on each node, like an AppArmor profile. Write one only for a service whose risk justifies the maintenance: a library update may need a system call that your list does not have. [Module 4.4](/linux/security/hardening/module-4.4-seccomp/) shows how.

## Putting the Layers Together

This Pod asks for no root, no capability, no way to gain one, and a system call filter. The image runs as an ordinary user and listens on 8080, so nothing is missing:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: secure-app
spec:
  securityContext:
    runAsNonRoot: true
    seccompProfile:
      type: RuntimeDefault          # Filter system calls
  containers:
  - name: app
    image: nginxinc/nginx-unprivileged:1.29
    ports:
    - containerPort: 8080
    securityContext:
      allowPrivilegeEscalation: false   # Set no_new_privs
      readOnlyRootFilesystem: true      # Nothing in the image can be changed
      capabilities:
        drop: ["ALL"]                   # Empty bounding set
    volumeMounts:
    - name: tmp
      mountPath: /tmp                   # nginx writes its temporary files here
  volumes:
  - name: tmp
    emptyDir: {}
```

Together, `runAsNonRoot`, `allowPrivilegeEscalation: false`, `drop: ["ALL"]` and a seccomp profile are what the strictest [Pod Security Standard](https://v1-35.docs.kubernetes.io/docs/concepts/security/pod-security-standards/#restricted), Restricted, asks of a container. It also limits the types of volumes and forbids what the weaker standard Baseline forbids, such as `privileged: true`. The only capability it lets you add back is `NET_BIND_SERVICE`.

The manifest does not mention AppArmor, and that is a decision too. On a node with AppArmor the container gets the default profile of the runtime. On a node without it the Pod runs all the same, [without a profile](https://v1-35.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/#set-the-apparmor-profile-for-a-container). If the Pod must not run unconfined, add `appArmorProfile` with `type: RuntimeDefault` to the security context of the container. Then a node without AppArmor rejects it.

Each line answers another attack. Without capabilities an attacker cannot use the privileges of root. `no_new_privs` closes the way back to them. The read-only filesystem leaves no place for tools except `/tmp`. The seccomp filter hides parts of the kernel. None of these lines protects the data that the application itself may read.

## Patterns & Anti-Patterns

### Pattern: Remove the Need Before You Grant the Privilege

A port above 1024, a volume with the right group, or an image that starts as an ordinary user makes many requests for capabilities disappear. A privilege that nobody needs cannot be used by an attacker, and nobody has to maintain it.

### Pattern: Drop All, Add With Evidence

Start with `drop: ["ALL"]`, let the program run through start, normal work and shutdown, and write down which operation failed. Add the capability for that operation, with the reason next to it. The next reviewer can then check whether the reason still holds.

### Pattern: Complain First, Enforce Later

A new AppArmor profile that is enforced at once fails at the first forgotten path, in production. In complain mode the same gap is a line in the log.

### Anti-Pattern: `privileged: true` as a Repair

It ends the error and the investigation. The service then runs without four protections, although only one of them was in the way.

### Anti-Pattern: `CAP_SYS_ADMIN` Because "It Needs Admin Rights"

Ask for the operation. If nobody can name the system call that fails, nobody has looked yet.

### Anti-Pattern: Switching a Layer Off to See Whether It Was the Cause

As a test on a spare machine this is legitimate. In production the test becomes the new state. `strace`, `/proc` and the kernel log give the same answer without opening anything.

## Decision Framework

When a program is refused, find the layer first. Then choose the narrowest change:

| The evidence says | Narrow change | Not this |
|-------------------|---------------|----------|
| Owner or mode forbid it | Correct owner, group or mode for this one user | `chmod 777`, `CAP_DAC_OVERRIDE` |
| A capability is missing | Remove the need. If that is impossible, add this one capability | Run as root, `CAP_SYS_ADMIN` |
| The capability is in `CapBnd` but not in `CapEff` | Give it to the process: ambient set or file capability | Add more capabilities to the bounding set |
| AppArmor denied a path | Add one rule for this path, or move the data to an allowed one | Unload the profile, `Unconfined` |
| seccomp blocks a system call | Check whether the program really needs it, then allow this one call | `Unconfined` |

When somebody asks for a privilege in a review, four questions are enough:

1. Which operation fails without it? Ask for the output of `strace` or the log line.
2. Which layer refuses it?
3. Can the need go away?
4. If not, what else does the privilege allow, and who notices when it is no longer needed?

## Did You Know?

- **Root can be powerless.** The special treatment of UID 0 at `execve()` is a default that a process can switch off with [the "securebits" flags](https://man7.org/linux/man-pages/man7/capabilities.7.html). A program started by such a root gets no capability for being root.
- **Some capabilities were cut out of `CAP_SYS_ADMIN`.** [`CAP_BPF` and `CAP_PERFMON` came with Linux 5.8 and `CAP_CHECKPOINT_RESTORE` with 5.9](https://man7.org/linux/man-pages/man7/capabilities.7.html). A program that needed the big one on an old kernel may need only a small one today.
- **Capabilities are a security module themselves.** The code is [part of the same framework](https://docs.kernel.org/admin-guide/LSM/index.html) as AppArmor and SELinux. That is why `capability` appears in `/sys/kernel/security/lsm`.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Adding a capability to a Pod that does not run as root, and expecting it to work | The manifest is accepted, and the bounding set really has it | Read `CapEff` of the process. Remove the need, or use a file capability |
| Using `privileged: true` because one capability was missing | The error disappears at once | Find the system call with `strace` and grant only what it needs |
| Concluding "it is root, so it may" | On a host without restrictions this is true | Read `CapEff`, `Seccomp` and `attr/current` of the process |
| Changing file modes when AppArmor refuses | Both report `Permission denied` | Search the kernel log for `apparmor="DENIED"` before you touch the file |
| Attaching a file capability to `python3` or `bash` | The script cannot carry a capability itself, because the kernel starts the interpreter | Give the capability to the service, for example with `AmbientCapabilities=` in its unit |
| Assuming that Kubernetes filters system calls by default | Docker does | Set `seccompProfile: RuntimeDefault` |
| Referring to a `Localhost` profile that only some nodes have | The test node had it | Install profiles together with the node, and check them there |

## Quiz

<details>
<summary>A Pod runs as UID 1000, drops all capabilities and adds <code>NET_BIND_SERVICE</code>. On an older cluster its program reports <code>Permission denied</code> for port 443. The developer says: "But I added it." What do you look at, what do you see, and what do you propose?</summary>

Look at the sets of the process: `grep Cap /proc/1/status` in the container. `CapBnd` has the capability, and `CapEff` is empty. The bounding set only says what a process may gain, and an ordinary program that is started by a user other than root gains nothing. Propose to listen on a high port and to map port 443 in the Service. The program then needs no capability, and the `add` line can go. A file capability would also work, but it needs `allowPrivilegeEscalation: true`, which opens more than it has to. On a newer cluster with containerd 2 the problem does not appear, because low ports are free there.
</details>

<details>
<summary>After a hardening change a container does not start any more. The runtime reports <code>exec /usr/local/bin/agent: operation not permitted</code>. There is no log output from the program. The change was <code>drop: ["ALL"]</code>. How can dropping a capability stop a program from starting at all?</summary>

The file has a capability with the effective bit, for example `cap_net_raw=ep`. At `execve()` the kernel checks whether the process gets everything that the file demands. The bounding set no longer has it, so the kernel refuses the start itself, before the program executes one instruction. Check with `getcap` on the file in the image. Then decide: if the program needs the capability, add this one back. If not, remove it from the file when you build the image. An error in the program would look different, because the program would have started.
</details>

<details>
<summary>A service writes to <code>/srv/data/out.log</code> and gets <code>Permission denied</code>. <code>ls -l</code> shows that the service user owns the file, with mode 644. A colleague suggests <code>chmod 666</code>. What do you check, and in which order?</summary>

The owner already has write permission, so more permissions for others cannot help. First confirm with `strace` that this file and this call fail. Then check the path with `namei -l /srv/data/out.log`, because a directory without `x` also gives `Permission denied`. Then read `/proc/<pid>/attr/current`: if a profile in enforce mode is there, search the kernel log for `apparmor="DENIED"` with this path. If you find it, the repair is one rule in the profile, or a path that the profile already allows. Capabilities are no candidate here, because the owner needs none.
</details>

<details>
<summary>A service fails with <code>Operation not permitted</code> when it creates a directory. The directory above belongs to the service user, no AppArmor record appears, and the status shows <code>Seccomp: 2</code>. The owner of the service asks for <code>seccompProfile: Unconfined</code>. How do you answer?</summary>

The evidence points to the filter. A refusal by file permissions would say `Permission denied`, the profile is silent, and a filter is active. But `Seccomp: 2` alone proves only that there is a filter. Confirm that it refuses this call: run `strace` to see the name of the call, and look for it in the profile. Then the answer is no to `Unconfined`, which would also allow all the calls that nobody asked for. Creating a directory is normal work for a service, so the profile is too narrow: allow this one call. If the profile were `RuntimeDefault` and the call something unusual, you would first ask why the program needs it.
</details>

<details>
<summary>A containerized VPN client creates a tunnel interface and sets routes. Its instructions say <code>--privileged</code>. What do you propose, and how do you prove that it is enough?</summary>

Name the operations: open the device `/dev/net/tun`, and configure an interface and routes in the network namespace of the container. The first one needs the device, the second one `CAP_NET_ADMIN`. So propose `--cap-drop=ALL --cap-add=NET_ADMIN --device /dev/net/tun`, and keep the seccomp filter and the AppArmor profile. Prove it by running the client through its whole life: start, connection, reconnection, shutdown. If something is refused, `strace` names the call, and you decide about that one. `--privileged` would also give all other devices of the host and take away the other two layers.
</details>

<details>
<summary>Two nodes run the same Pod with a <code>Localhost</code> AppArmor profile. On the first node it runs. On the second one the container is not created. A teammate removes the field from the manifest, and now it runs on both. Is that a repair?</summary>

No. The profile was not loaded on the second node, and Kubernetes refused to start the container without it. That was the right behavior. Without the field the container gets the default profile of the runtime, or none on a node without AppArmor. So the change removed the protection on the node where it had worked. The repair is to install and load the profile on every node where the Pod may run, or to limit the Pod to nodes that have it.
</details>

<details>
<summary>A backup job runs as root in a container with <code>--cap-drop=ALL</code>. It can read some files of the mounted data and not others. Why, and what are two ways to repair it?</summary>

Without `CAP_DAC_OVERRIDE` and `CAP_DAC_READ_SEARCH`, root is an ordinary user for the file permission check. UID 0 reads what belongs to it or what everybody may read, and it is refused a file of UID 1000 with mode 600. The first way is `CAP_DAC_READ_SEARCH`, which allows reading everything and no writing, and that is narrower than `CAP_DAC_OVERRIDE`. The second way needs no capability: run the job with the user or group that owns the data. Prefer it if all files belong to one owner.
</details>

## Hands-On Exercise

You take over a machine with a program that has unknown privileges, a port that nobody may open, and four services that report only `unhealthy`. In seven tasks you measure privileges, grant them in a narrow way, take them away from root, and find out which layer refuses an operation. At the end you decide about three requests for more privilege.

Try each task before you open the hint. Note for every statement the command that proves it.

**Environment:** a disposable Ubuntu 24.04 or 26.04 virtual machine, and an ordinary user with `sudo`. The exercise needs systemd and AppArmor. Work in one Bash session, because later tasks reuse files and functions. If 26.04 lacks `gnutee`, install it with `sudo apt install gnu-coreutils` before Task 4. The commands search the kernel log for AppArmor records, so use a machine without `auditd`.

```bash
sudo true
for c in capsh getcap setcap setpriv strace apparmor_parser systemd-run python3; do command -v "$c" > /dev/null || echo "missing: $c"; done
[ "$(id -u)" -ne 0 ] || echo "You are root. Log in as an ordinary user."
LAB=$(mktemp -d /var/tmp/cap-lab.XXXXXX) && ID=${LAB##*/} && chmod 755 "$LAB" && cd "$LAB" && {
  cat > bind.py <<'EOF'
import os
import socket
import sys

port = int(sys.argv[1])
try:
    socket.create_server(("127.0.0.1", port)).close()
    print(f"port {port}: open")
except OSError as error:
    print(f"port {port}: {os.strerror(error.errno)}")
EOF
  echo "Lab directory: $LAB"
}
```

An Ubuntu server normally has all these programs. If the loop names a missing one, install its package: `libcap2-bin` for `capsh`, `getcap`, and `setcap`, `util-linux` for `setpriv`, `apparmor` for `apparmor_parser`, or the package with the name of the program.

`bind.py` tries to open one port and prints the result. All services and AppArmor profiles of this exercise carry the name of your lab directory, which is in `ID`. So the clean-up finds exactly the things of this run.

In the tasks, every block that creates or changes something starts with the same line. It checks `LAB` and `ID` and changes into the lab directory. The rest of the block stands in braces after `&&`, so the shell reads it as one command and runs it only if that line succeeds. `${LAB:?set LAB and ID first}` means `$LAB`, but it stops the command with this message if the variable is empty.

If you open a new terminal, set `LAB` to the printed path (`ls -d /var/tmp/cap-lab.*` shows it if you did not note it), repeat the assignment `ID=${LAB##*/}`, change into the directory, and define the function from Task 1 again. Until you do that, these blocks stop with `set LAB and ID first`. If the directory is already gone, they stop with `No such file or directory`. In both cases they change nothing.

### Task 1: What Can This Root Do?

The setup starts a process as root and gives it some capabilities. Chance decides which ones.

<details>
<summary>Setup: copy it without studying it, because it contains the answer</summary>

```bash
cd "${LAB:?set LAB and ID first}" && : "${ID:?set LAB and ID first}" && {
  shuf -n 3 -e cap_chown cap_kill cap_net_admin cap_net_raw cap_sys_ptrace cap_sys_time cap_syslog | sort > .mystery
  sudo systemd-run --quiet --unit="$ID-mystery" -p CapabilityBoundingSet="$(tr '\n' ' ' < .mystery)" sleep infinity
  sleep 1
}
```
</details>

**Goal:** Write a function `caps_of` that takes a PID and prints the names of its effective capabilities, one per line in alphabetical order. Use it on the process of the service. `systemctl show -P MainPID "$ID-mystery"` prints its PID. Then answer: could this root process read `/etc/shadow`? Could it change the owner of a file?

<details>
<summary>Hint</summary>

The mask is the second field of the line `CapEff` in `/proc/<pid>/status`. `capsh --decode=<mask>` prints the names after a `=`, separated by commas. `cut`, `tr`, and `sort` do the rest.
</details>

<details>
<summary>Solution</summary>

```bash
caps_of() {
  capsh --decode="$(awk '/^CapEff/ { print $2 }' "/proc/$1/status")" | cut -d= -f2 | tr , '\n' | sort
}

pid=$(systemctl show -P MainPID "$ID-mystery")
grep Uid "/proc/$pid/status"
caps_of "$pid"
```

The UID is 0, and you see three capabilities. It can read `/etc/shadow`, because the file belongs to root and its mode lets the owner read it. For that, this process needs no capability at all. It can change the owner of a file only if `cap_chown` is among the three. So "root" and "all-powerful" are two different statements, and you now have a tool that tells them apart.
</details>

**Check:** your list must match the list of the setup.

```bash
caps_of "$(systemctl show -P MainPID "$ID-mystery")" | diff - .mystery && echo "all capabilities found"
```

If `diff` prints three lines with `>`, your function printed nothing. Run the `systemctl` command alone; it must print a number other than 0.

### Task 2: One Port, Not Root

**Goal:** Open port 81 with `bind.py` as your own user, without `sudo` in front of the program. Use a copy of the Python interpreter named `web` in the lab directory, and a file capability. Predict first, and then test: does a copy of `web` have the capability too? What happens if the starting process has `no_new_privs`?

<details>
<summary>Hint</summary>

`cp /usr/bin/python3 web` makes the copy, and `./web bind.py 81` runs the program with it. `setcap` needs `sudo`; the format is in "File Capabilities". `setpriv --no-new-privs <command>` starts a command with the flag.
</details>

<details>
<summary>Solution</summary>

```bash
cd "${LAB:?set LAB and ID first}" && : "${ID:?set LAB and ID first}" && {
  cp /usr/bin/python3 web
  ./web bind.py 81
  sudo setcap cap_net_bind_service=ep web
  getcap web
  ./web bind.py 81
}
```

Before `setcap` you see `Permission denied`, and after it `open`. Now the two predictions:

```bash
cd "${LAB:?set LAB and ID first}" && : "${ID:?set LAB and ID first}" && {
  cp web web-copy
  ./web-copy bind.py 81
  setpriv --no-new-privs ./web bind.py 81
}
```

Both print `Permission denied`. The copy has the same contents and no capability, because the capability is stored with the file and `cp` does not take it along. With `no_new_privs` the kernel ignores the capability of the file. That is the effect of `allowPrivilegeEscalation: false` on an image that relies on file capabilities.

This task attaches a capability to an interpreter, because it needs no compiler that way. On a real machine this would be a mistake: `./web` gives the port to **every** script, and the clean-up removes it.
</details>

**Check:** the original must have the capability, and the copy must not.

```bash
[ -n "$(getcap web)" ] && [ -z "$(getcap web-copy)" ] && ./web bind.py 81 | grep open && ./web-copy bind.py 81 | grep denied && echo "the capability belongs to one file"
```

If the first test of the solution already printed `open`, your machine has no privileged ports: `sysctl net.ipv4.ip_unprivileged_port_start` prints 81 or less.

### Task 3: The Capability That Does Nothing

A Pod runs as an ordinary user and has `add: ["NET_BIND_SERVICE"]`. The program still may not open the port.

**Goal:** Rebuild this on your machine with `setpriv`, without a container. Start `python3 bind.py 81` as your user with a bounding set that contains only this capability, and save the output in the file `before`. Then change the start so that it works, and save the output in the file `after`. Show for both starts which of the five sets differ.

<details>
<summary>Hint</summary>

`sudo setpriv --reuid <uid> --regid <gid> --clear-groups` starts a command as another user. `--bounding-set -all,+net_bind_service` sets the bounding set. For the second start you need the set that an ordinary program keeps. A capability can be ambient only if it is also inheritable: `--inh-caps` and `--ambient-caps` take the same names.
</details>

<details>
<summary>Solution</summary>

```bash
cd "${LAB:?set LAB and ID first}" && : "${ID:?set LAB and ID first}" && {
  as_user=(sudo setpriv --reuid "$(id -u)" --regid "$(id -g)" --clear-groups --bounding-set -all,+net_bind_service)
  "${as_user[@]}" python3 bind.py 81 | tee before
  "${as_user[@]}" grep Cap /proc/self/status
}
```

`Permission denied`. `CapBnd` is `0000000000000400`, which is `cap_net_bind_service`, and `CapPrm` and `CapEff` are empty. This is what the Pod gets. Now with the ambient set:

```bash
cd "${LAB:?set LAB and ID first}" && : "${ID:?set LAB and ID first}" && {
  ambient=(--inh-caps +net_bind_service --ambient-caps +net_bind_service)
  "${as_user[@]}" "${ambient[@]}" python3 bind.py 81 | tee after
  "${as_user[@]}" "${ambient[@]}" grep Cap /proc/self/status
}
```

The port is open, and all five sets show `0000000000000400`. The user is still an ordinary user. For a systemd service, `AmbientCapabilities=CAP_NET_BIND_SERVICE` in the unit does the same. Kubernetes has no such field, so there you would let the program listen on a high port.
</details>

**Check:** the two files must show the difference.

```bash
grep denied before && grep open after && echo "bounding is not effective"
```

If `after` also says `denied`, compare `CapAmb` in both outputs: it must not be zero in the second one.

### Task 4: A Rule That Root Cannot Skip

**Goal:** Make a copy of `tee` named `scribe`, and write an AppArmor profile that lets it write only below `$LAB/allowed`. Test the profile in complain mode first, and find the record of a write to `$LAB/other` in the kernel log. Then enforce it. Predict: what happens when **root** uses `scribe` to write below `other`?

<details>
<summary>Hint</summary>

A profile has the form `profile <name> <path of the program> { <rules> }`. `include <abstractions/base>` has the rules that almost every program needs, and `include <abstractions/consoles>` lets it print to your terminal. A rule is a path, the access, and a comma. The program must be allowed to read itself: `mr`. `sudo apparmor_parser --replace <file>` loads a profile in enforce mode, and with `--Complain` in complain mode.
</details>

<details>
<summary>Solution</summary>

```bash
cd "${LAB:?set LAB and ID first}" && : "${ID:?set LAB and ID first}" && {
  mkdir allowed other
  cp "$(command -v gnutee || command -v tee)" scribe
  cat > scribe.profile <<EOF
include <tunables/global>
profile $ID-scribe $LAB/scribe {
  include <abstractions/base>
  include <abstractions/consoles>
  $LAB/scribe mr,
  $LAB/allowed/** w,
}
EOF
  sudo apparmor_parser --replace --Complain scribe.profile
  echo one | ./scribe other/one.txt > /dev/null
  ls other
  sudo journalctl -k -g "apparmor=\"ALLOWED\".*$ID-scribe" -n 1 --no-pager
}
```

The copy uses GNU tee because Ubuntu 26.04's Rust coreutils selects the tool by filename and would reject the name `scribe`. The file is there because complain mode allows writes with no matching rule. The record says `ALLOWED` and names the profile, the operation, and the path. Now enforce the profile:

```bash
cd "${LAB:?set LAB and ID first}" && : "${ID:?set LAB and ID first}" && {
  sudo apparmor_parser --replace scribe.profile
  echo two | ./scribe allowed/two.txt > /dev/null
  echo two | ./scribe other/two.txt > /dev/null || echo "refused for you"
  echo two | sudo ./scribe other/two.txt > /dev/null || echo "refused for root"
  ls allowed other
  sudo journalctl -k -g "apparmor=\"DENIED\".*$ID-scribe" -n 1 --no-pager
}
```

You own the directory `other`, and root has all capabilities. Neither helps. The file permissions and the capabilities are not wrong, they are only not the last word. The record says `DENIED` now. Do not be surprised by `operation="mknod"` and `requested_mask="c"` in it: that is how AppArmor logs the creation of a file, and a rule with `w` allows it.
</details>

**Check:** exactly one file in each directory, and the profile must be in enforce mode.

```bash
[ "$(ls allowed)" = two.txt ] && [ "$(ls other)" = one.txt ] && sudo grep -F "$ID-scribe (enforce)" /sys/kernel/security/apparmor/profiles && echo "the profile decides"
```

If `other/two.txt` exists, the program ran without the profile. The path in the profile must be the full path of `scribe`.

### Task 5: Not Even the Attempt

**Goal:** Start a root process with all capabilities and without an AppArmor profile that still cannot create a directory. Show its UID, its effective capabilities, and its seccomp mode from inside. Compare the error message with the one from Task 4.

<details>
<summary>Hint</summary>

systemd can build the filter: `SystemCallFilter=~mkdir mkdirat` refuses these two system calls, and `SystemCallErrorNumber=EPERM` returns an error and does not end the process. `sudo systemd-run --quiet --wait --pipe --collect -p ... <command>` starts a command with such properties.
</details>

<details>
<summary>Solution</summary>

```bash
cd "${LAB:?set LAB and ID first}" && : "${ID:?set LAB and ID first}" && {
  sudo systemd-run --quiet --wait --pipe --collect \
    -p SystemCallFilter='~mkdir mkdirat' -p SystemCallErrorNumber=EPERM \
    sh -c "grep -E '^(Uid|CapEff|Seccomp):' /proc/self/status; strace -e trace=mkdir,mkdirat mkdir '$LAB/made'; touch '$LAB/touched'" 2>&1 | tee filtered
}
```

The UID is 0, and `Seccomp: 2` says that a filter is active. The trace shows `EPERM` from the directory creation call, even if `mkdir` prints `Permission denied` on Ubuntu 26.04. `touch` works in the same directory. The kernel refused the syscall before looking at the path.
</details>

**Check:** the file must exist, and the directory must not.

```bash
grep -E '^mkdir(at)?\(.* = -1 EPERM' filtered && [ -e touched ] && [ ! -e made ] && echo "the call was refused, not the place"
```

If `made` exists, the filter was not active: compare the property names, and look for `Seccomp:	2` in the output.

### Task 6: Four Unhealthy Services

Four copies of the same service run as your user: `a`, `b`, `c`, and `d`. Each has an AppArmor profile, a seccomp filter, and a data directory of its own. The service writes its state to a file, and the file says only `unhealthy`. Each copy has another fault, and each fault sits in another layer.

This is what the service does once per second, according to its manual:

- It listens on its port, 701 to 704, on `127.0.0.1`. It needs `CAP_NET_BIND_SERVICE` for this.
- It appends a line to the file `journal` in its directory.
- It creates the directory `work/spool` and removes it again.

<details>
<summary>Setup: copy it without studying it, because it contains the faults</summary>

```bash
cd "${LAB:?set LAB and ID first}" && : "${ID:?set LAB and ID first}" && {
  cat > service.py <<'EOF'
import pathlib
import socket
import sys
import time

box = pathlib.Path(sys.argv[1])
server = None


def work():
    global server
    if server is None:
        server = socket.create_server(("127.0.0.1", int(sys.argv[2])))
    with (box / "journal").open("a") as journal:
        journal.write("tick\n")
    (box / "work/spool").mkdir()
    (box / "work/spool").rmdir()


while True:
    try:
        work()
        state = "healthy"
    except OSError:
        state = "unhealthy"
    (box / "state.new").write_text(state + "\n")
    (box / "state.new").replace(box / "state")
    time.sleep(1)
EOF
  set -- $(shuf -e 1 2 3 4)
  port=701
  for b in a b c d; do
    mkdir -p "$b/work"
    touch "$b/journal"
    chmod 644 "$b/journal"
    [ "$1" != 1 ] || sudo chown root "$b/journal"
    {
      echo "include <tunables/global>"
      echo "profile $ID-$b {"
      echo "  include <abstractions/base>"
      echo "  include <abstractions/python>"
      echo "  network inet stream,"
      echo "  capability net_bind_service,"
      echo "  /usr/bin/python3* mr,"
      echo "  $LAB/service.py r,"
      echo "  $LAB/$b/state w,"
      echo "  $LAB/$b/state.new rw,"
      [ "$1" = 2 ] || echo "  $LAB/$b/journal w,"
      echo "  $LAB/$b/work/spool/ w,"
      echo "}"
    } > "$b.profile"
    sudo apparmor_parser --replace "$b.profile"
    {
      echo "[Service]"
      echo "User=$(id -un)"
      echo "ExecStart=/usr/bin/python3 -I $LAB/service.py $LAB/$b $port"
      echo "AppArmorProfile=$ID-$b"
      [ "$1" = 3 ] || echo "AmbientCapabilities=CAP_NET_BIND_SERVICE"
      if [ "$1" = 4 ]; then echo "SystemCallFilter=~ptrace mkdir mkdirat"; else echo "SystemCallFilter=~ptrace"; fi
      echo "SystemCallErrorNumber=EPERM"
    } | sudo tee "/run/systemd/system/$ID-$b.service" > /dev/null
    shift
    port=$((port + 1))
  done
  sudo systemctl daemon-reload
  sudo systemctl start "$ID-a" "$ID-b" "$ID-c" "$ID-d"
  sleep 3
}
```
</details>

See the symptom. All four must be `unhealthy` before you start:

```bash
grep . [abcd]/state
```

**Goal:** For each service, name the system call that fails, the error number, and the layer that refuses it, and show the evidence. Then make all four healthy. Change only what your evidence names, and keep all protections: at the end, each service still has its profile, its filter, and only one capability. Do not read the unit files and profiles before you have named the layer. In a real incident you would then know where to look, and not before.

<details>
<summary>Hint 1: how to begin</summary>

Start with the operation, not with the layers. Get the PID with `systemctl show -P MainPID "$ID-a"`. `sudo timeout 3 strace -p <pid>` attaches to the running service, and `-e` limits the output to the calls that the manual makes you expect: `trace=bind,openat,/^mkdir`. Look for lines with `= -1`.
</details>

<details>
<summary>Hint 2: two services look the same</summary>

Two of them fail at the same call with the same error. For these two you need a second observation. Who owns the file? What does the kernel log say about the profile of this service?
</details>

<details>
<summary>Solution</summary>

First the operation and the error, for all four:

```bash
for b in a b c d; do
  pid=$(systemctl show -P MainPID "$ID-$b")
  echo "== $b, PID $pid"
  sudo timeout 3 strace -p "$pid" -e 'trace=bind,openat,/^mkdir' 2>&1 | grep -m 1 -- ' = -1 '
done
```

Your order differs, but you find these results: once `bind` with `EACCES`, once `mkdir` with `EPERM`, and twice `openat` for `journal` with `EACCES`. Now ask each layer:

```bash
for b in a b c d; do
  pid=$(systemctl show -P MainPID "$ID-$b")
  echo "== $b: capabilities: $(caps_of "$pid"), $(grep Seccomp: "/proc/$pid/status")"
  ls -l "$b/journal"
  sudo journalctl -k -g "apparmor=\"DENIED\".*$ID-$b" -n 1 --no-pager -q || echo "no AppArmor record"
done
```

| Failed call | Second observation | Layer | Narrow repair |
|---|---|---|---|
| `bind`, `EACCES` | The list of capabilities is empty | Capability | `AmbientCapabilities=CAP_NET_BIND_SERVICE` in the unit |
| `openat`, `EACCES` | `journal` belongs to root, no AppArmor record | File permissions | Give the file back to the service user |
| `openat`, `EACCES` | `journal` belongs to you, and there is a `DENIED` record | AppArmor | One rule in the profile |
| `mkdir`, `EPERM` | You own `work`, no AppArmor record, a filter is active | seccomp | Take this call out of the filter |

In the last case nothing points directly at seccomp. All four services have `Seccomp: 2`, so that number alone convicts nobody. The conclusion comes from the error number, from the silence of the other layers, and from one more look: `systemctl show -P SystemCallFilter` names `mkdir` for this service and not for the others.

These commands apply each repair to the service whose evidence asks for it:

```bash
cd "${LAB:?set LAB and ID first}" && : "${ID:?set LAB and ID first}" && {
  for b in a b c d; do
    unit="$ID-$b"
    file="/run/systemd/system/$unit.service"
    pid=$(systemctl show -P MainPID "$unit")
    if grep -qE '^CapEff:\s+0+$' "/proc/$pid/status"; then
      echo "AmbientCapabilities=CAP_NET_BIND_SERVICE" | sudo tee -a "$file"
      sudo systemctl daemon-reload
      sudo systemctl restart "$unit"
    elif [ ! -O "$b/journal" ]; then
      sudo chown "$(id -u)" "$b/journal"
    elif systemctl show -P SystemCallFilter "$unit" | grep -qw mkdir; then
      sudo sed -i 's/ mkdir mkdirat$//' "$file"
      sudo systemctl daemon-reload
      sudo systemctl restart "$unit"
    elif sudo journalctl -k -g "apparmor=\"DENIED\".*$ID-$b.*journal" -n 1 -q > /dev/null; then
      sed -i "s|^}|  $LAB/$b/journal w,\n}|" "$b.profile"
      sudo apparmor_parser --replace "$b.profile"
    fi
  done
  sleep 3
}
```

Two repairs needed a restart and two did not. A process keeps the capabilities and the filter that it got at its start. File permissions and a replaced AppArmor profile apply at the next access.
</details>

**Check:** all four must be healthy **and** still protected.

```bash
for b in a b c d; do
  pid=$(systemctl show -P MainPID "$ID-$b")
  echo "$b: $(cat "$b/state") uid=$(awk '/^Uid/ { print $3 }' "/proc/$pid/status") $(caps_of "$pid" | paste -sd,) $(sudo cat "/proc/$pid/attr/current") $(grep Seccomp: "/proc/$pid/status" | tr '\t' ' ')"
done
```

Each line must show `healthy`, your own UID, `cap_net_bind_service` as the only capability, `(enforce)`, and `Seccomp: 2`. On Ubuntu 26.04, `/proc/<pid>/attr/current` shows a stacked label such as `cap-lab.XXXXXX-a//&unconfined (enforce)` rather than `cap-lab.XXXXXX-a (enforce)`; AppArmor still enforces the named profile alongside the `unconfined` stack. If a service is healthy but one of the others is missing, you repaired it by switching a layer off. If one is still `unhealthy`, attach `strace` again: the next failed call may be another one.

### Task 7: Three Requests for More Privilege

Three teams send you requests. They are invented for this exercise:

```text
A  A metrics exporter runs as UID 65534 and reads files below /proc.
   After an update its image is refused at the start:
   "exec /bin/exporter: operation not permitted".
   Request: privileged: true.

B  A web application in a Pod must be reachable on port 443. It runs
   as UID 1000.
   Request: runAsUser: 0, and add: ["NET_BIND_SERVICE", "SYS_ADMIN"].

C  A build job assembles an image and stops at this step:
   "mount: /mnt: permission denied."
   /proc/self/status in the job shows Uid 0,
   CapEff 00000000a80425fb and Seccomp 2.
   Request: seccompProfile: Unconfined.
```

**Goal:** For each request, decide what you accept and what you refuse, and what you propose instead. Name the layer that says no, the one command that you want to see first, and one result that would change your mind. Write your answer down before you open the solution.

<details>
<summary>Hint</summary>

Use the four questions in "Decision Framework". For A, think about what has to be true for a program to be refused before it runs. For C, decode the mask. Then ask what the value of `Seccomp` proves, and what it leaves open.
</details>

<details>
<summary>Solution</summary>

**A: refuse, and look at the file first.** A program that is refused at `execve()` with this message probably has a file capability that the bounding set does not contain. The update may have added it to the image. First command: `getcap /bin/exporter` in the image. If it prints a capability, ask what the exporter needs it for. For its old work it needed none, so the capability should come off the file in the image build. If the new version really needs it, add this one capability. What would change your mind: `getcap` prints nothing. Then the cause is another one, for example a seccomp or AppArmor profile that refuses the start, and you continue there.

**B: refuse everything, because the need can go away.** The layer is the capability check for ports below 1024. The application listens on 8443, and the Service maps port 443 to it. Then neither root nor a capability is necessary. `SYS_ADMIN` has nothing to do with ports. First command: `cat /proc/sys/net/ipv4/ip_unprivileged_port_start` in the Pod, because with a value of 443 or less there is no problem to solve. What would change your mind: the program has its port fixed and cannot be configured. Then set the sysctl for this Pod.

**C: refuse, and question the design.** First command: `capsh --decode=00000000a80425fb`. The list has no `cap_sys_admin`, and `mount` needs it. That is proven, and it decides the request: `Unconfined` alone cannot help, because the capability check would still refuse. What the filter does here is not proven. `Seccomp 2` says only that one is active, not which one or what it blocks. Docker's default profile would refuse `mount` for a container without this capability, so a second refusal is likely, but you would have to look at the profile that this runtime applied. What the filter would do for a container that has the capability depends on its rule as well. Docker's default profile then [allows `mount`](https://github.com/moby/profiles/blob/main/seccomp/default.json), so there the filter could stay on; another profile may decide differently. Leave the filter alone until somebody has read its rule. Whether an AppArmor profile refuses too, the report does not say either. What the job needs in any case is `CAP_SYS_ADMIN`, and this capability is broad enough to question the design first. Propose a build tool that works without mounting in the host's user namespace, or a separate virtual machine for builds. What would change your mind: nothing in a shared cluster. On a node that only runs such builds and is thrown away afterwards, the risk is a different one.
</details>

**Check:** compare your reasons with the solution, not only your verdicts. For each refusal you should be able to complete the sentence: "The operation that failed is ..., and it is refused by ...".

### Clean Up

This stops the services of this run, and removes their unit files, the AppArmor profiles, and the directory. You can repeat it after an interruption; it finds what is left. In a new terminal, set `LAB` to the printed path first:

```bash
cd ~
case "$LAB" in
  /var/tmp/cap-lab.??????)
    ID=${LAB##*/}
    sudo systemctl stop "$ID-*"
    sudo rm -f "/run/systemd/system/$ID-"?.service
    sudo systemctl daemon-reload
    sudo grep -oE "^$ID-[a-z]+" /sys/kernel/security/apparmor/profiles |
      while read -r name; do echo "profile $name {}" | sudo apparmor_parser --remove; done
    sudo rm -rf --one-file-system -- "$LAB"
    ;;
  *) echo "LAB is not set to a lab directory; nothing was removed" ;;
esac
```

**Check:** no service, no profile, and no directory of this run may be left.

```bash
[ -n "$ID" ] && [ -z "$(systemctl list-units --all --plain --no-legend "$ID-*")" ] && ! sudo grep "^$ID-" /sys/kernel/security/apparmor/profiles && [ ! -e "$LAB" ] && echo "clean"
```

If the word does not appear, run the clean-up again and read its messages. The files with capabilities are gone with the directory, because a capability is stored with its file. For a complete reset, delete the virtual machine.

### Success Criteria

- [ ] Listed the effective capabilities of an unknown root process, and your list matched the record
- [ ] Opened a port below 1024 as an ordinary user, and named two ways in which a file capability gets lost
- [ ] Showed a process with a capability in the bounding set that it could not use, and repaired the start
- [ ] Wrote an AppArmor profile, tested it in complain mode, and proved that it also binds root
- [ ] Showed a refusal by seccomp for a process with all capabilities
- [ ] Named the call, the error number, and the layer for all four services, and repaired them without removing a protection
- [ ] Decided three requests, each with one command and one result that would change your mind

## Sources

- [`capabilities(7)`](https://man7.org/linux/man-pages/man7/capabilities.7.html), with the sets, the rules for `execve()`, and the check for programs with file capabilities
- [`getcap(8)`](https://man7.org/linux/man-pages/man8/getcap.8.html), [`setcap(8)`](https://man7.org/linux/man-pages/man8/setcap.8.html), [`capsh(1)`](https://man7.org/linux/man-pages/man1/capsh.1.html), and [`setpriv(1)`](https://man7.org/linux/man-pages/man1/setpriv.1.html)
- Linux kernel: [no new privileges](https://docs.kernel.org/userspace-api/no_new_privs.html), [seccomp filters](https://docs.kernel.org/userspace-api/seccomp_filter.html), [security modules](https://docs.kernel.org/admin-guide/LSM/index.html), and [`ip_unprivileged_port_start`](https://docs.kernel.org/networking/ip-sysctl.html)
- [`pam_systemd(8)`](https://www.freedesktop.org/software/systemd/man/latest/pam_systemd.html): the capability that a local login gets
- [`systemd.exec(5)`](https://man7.org/linux/man-pages/man5/systemd.exec.5.html): `CapabilityBoundingSet=`, `AmbientCapabilities=`, `AppArmorProfile=`, and `SystemCallFilter=`
- AppArmor: [documentation](https://gitlab.com/apparmor/apparmor/-/wikis/Documentation), [where its records go](https://gitlab.com/apparmor/apparmor/-/wikis/AppArmor_Failures), [`apparmor.d(5)`](https://manpages.ubuntu.com/manpages/noble/en/man5/apparmor.d.5.html), and [`apparmor_parser(8)`](https://manpages.ubuntu.com/manpages/noble/en/man8/apparmor_parser.8.html)
- [`seccomp_rule_add(3)`: the actions of a filter](https://man7.org/linux/man-pages/man3/seccomp_rule_add.3.html)
- Docker: [capabilities and `--privileged`](https://docs.docker.com/engine/containers/run/#runtime-privilege-and-linux-capabilities), [seccomp](https://docs.docker.com/engine/security/seccomp/), [the default seccomp profile](https://github.com/moby/profiles/blob/main/seccomp/default.json), [AppArmor](https://docs.docker.com/engine/security/apparmor/), and [release notes for 20.10](https://docs.docker.com/engine/release-notes/20.10/)
- Kubernetes 1.35: [security context](https://v1-35.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/), [kernel security constraints](https://v1-35.docs.kubernetes.io/docs/concepts/security/linux-kernel-security-constraints/), [AppArmor](https://v1-35.docs.kubernetes.io/docs/tutorials/security/apparmor/), [seccomp](https://v1-35.docs.kubernetes.io/docs/tutorials/security/seccomp/), [sysctls](https://v1-35.docs.kubernetes.io/docs/tasks/administer-cluster/sysctl-cluster/), and [Pod Security Standards](https://v1-35.docs.kubernetes.io/docs/concepts/security/pod-security-standards/)
- [containerd: configuration of the Kubernetes plugin](https://github.com/containerd/containerd/blob/main/docs/cri/config.md) and [KEP-2763: ambient capabilities](https://github.com/kubernetes/enhancements/tree/master/keps/sig-security/2763-ambient-capabilities)

## Next Module

Continue to [Module 2.4: Union Filesystems](/linux/foundations/container-primitives/module-2.4-union-filesystems/) to see how a container image is stored and shared, and what happens to a file that a container changes.
