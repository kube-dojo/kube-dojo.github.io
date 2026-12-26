---
citations_verified: true
revision_pending: false
title: "Module 1.2: Processes & systemd"
slug: linux/foundations/system-essentials/module-1.2-processes-systemd
sidebar:
  order: 3
lab:
  id: "linux-1.2-processes-systemd"
  url: "https://killercoda.com/kubedojo/scenario/linux-1.2-processes-systemd"
  duration: "35 min"
  difficulty: "intermediate"
  environment: "ubuntu"
---

> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 90–120 minutes (reading + in-page tasks: ~55–85 min; Killercoda lab: ~35 min)
>
> **Prerequisites**: See [Prerequisites](#prerequisites) below

## Prerequisites

- **Required**: [Module 1.1: Kernel & Architecture](../module-1.1-kernel-architecture/). You should be able to say what the kernel does for a process.
- **Helpful**: [Module 0.3: Process & Resource Survival Guide](../../everyday-use/module-0.3-processes-resources/) for the basics of `ps`, `top`, and `kill`.
- **Environment**: a Linux machine that you may break and rebuild, where systemd is PID 1 and you have `sudo`. A virtual machine is best. WSL works if systemd is enabled in it. A container does not work, because systemd does not run there.

The commands were run on Ubuntu 24.04 LTS and 26.04 LTS. Check your machine first; the command must print `systemd`:

```bash
ps -p 1 -o comm=
```

## Learning Outcomes

After this module, you will be able to:

- **Diagnose** process state, parent-child relationships, and resource symptoms using `ps`, `top`, `htop`, `pstree`, and `/proc`.
- **Implement** signal-aware process management for shell jobs, long-running services, and containers.
- **Design** systemd unit files with appropriate dependencies, service types, restart behavior, least-privilege execution, and log inspection paths.
- **Evaluate** boot and rescue workflows that involve GRUB2, kernel parameters, rescue targets, emergency targets, and systemd's role as PID 1.

## Why This Module Matters

**Hypothetical scenario:** During a rollout, a small worker ignores the request to stop. Its queued work is not finished when the platform's patience runs out, and the platform ends it by force. The review finds no kernel bug and no failed cloud region. The team could deploy containers, but nobody could explain what happens to PID 1, its children, and its signals when the platform asks an application to stop.

The same gap shows up outside containers. A database migration can break the start of a host if its unit has the wrong dependencies. Dead processes that nobody collects can fill the process table while CPU and memory look calm. A service can restart forever because systemd follows a policy that nobody read.

This module treats these topics as one system. You start with the kernel's view of a process, follow its life from creation to exit, and learn how signals reach it. Then you move to systemd, which turns single processes into services that start at boot and come back after a crash. At the end you can say why a process exists, who owns it, what a signal will do to it, and how to get a machine back when it does not boot.

## What Is a Process?

A process is a running instance of a program. The program is a file on disk, such as `/usr/bin/sleep`. The process is what the kernel creates when it runs that file: memory, open files, an identity, and a parent. Two processes can run the same program and behave differently, because they have different environments, directories, limits, and connections.

When someone says "the app is down," ask a more precise question. Is the process absent, sleeping, blocked on storage, stopped by a signal, or alive but not answering? Those are different faults. "Restart it" treats them all the same and removes the evidence.

### Quick /proc checks

The kernel shows every process as a directory in `/proc`. Look at your own shell:

```bash
grep -E '^(Name|State|Pid|PPid|Uid|VmRSS|Threads)' /proc/$$/status
tr '\0' ' ' < /proc/$$/cmdline; echo
ls -l /proc/$$/fd
```

You see its name, state, parent, user, and memory, then the command line it was started with, and then its open files. Tools such as `ps` and `top` read the same data.

```mermaid
flowchart TD
    subgraph PROCESS
        direction TB
        M["Memory (Code, Stack, Heap, Data)"]
        MD["Metadata (PID: 1234 | PPID: 1 | UID: 1000 | State: R)"]
        FD["Open Files (stdin(0), stdout(1), stderr(2), /var/log)"]
        M --- MD --- FD
    end
```

A process is more than a command name. Its open files may be terminals, sockets, pipes, or files that were already deleted. Its metadata decides which signals it may send and which files it may read. When a process leaks open files, the name alone does not explain the symptom.

A container changes where you look, not what you look at. The runtime gives a process its own view of the system, but the kernel still schedules it and records its state. What you learn here applies to Pods as well.

### Process vs Program

| Program | Process |
|---------|---------|
| File on disk | Running in memory |
| Passive | Active |
| One copy | Many instances possible |
| `/usr/bin/sleep` | PIDs 1234, 1235, 1236 |

A program is like a recipe, and a process is like a cook who follows it. Several cooks can use the same recipe with their own ingredients and their own mistakes. The comparison has a limit: a cook can read a changed recipe halfway through, but a program that is already loaded into memory usually does not notice that its file was replaced. That is why a package update does not change a service until the service is restarted.

### PIDs and PPIDs

Every process has two numbers that you need before you act on it:

- **PID** (process ID): its own number
- **PPID** (parent PID): the number of the process that created it, or of the process that adopted it

```bash
# Your shell's PID and its parent's PID
echo "$$ $PPID"

# The same facts from the kernel
ps -p $$ -o pid,ppid,stat,cmd
```

### The Process Tree

All processes form a tree with PID 1 at the root. The tree tells you how a process was launched.

```bash
pstree -p | head -n 20
```

Your output differs. This shortened example shows a server with an SSH login and one container:

```text
systemd(1)-+-sshd(800)---sshd(1200)---sshd(1201)---bash(1234)---pstree(5678)
           |-containerd-shim(600)---nginx(601)
           |-containerd(500)
           `-kubelet(400)
```

Read it from left to right. `bash` came from `sshd`, so a person logged in over the network. `nginx` came from `containerd-shim`, so a container runtime started it. The parent is the process that is responsible for a program, and often the one that restarts it.

**Pause and predict:** `ps` shows a process `backup.sh` with PPID 1. A colleague says: "Its parent is systemd, so it is a systemd service." The command `ps -o unit= -p PID` prints `session-12.scope`. Is the colleague right? Where did the process come from?

<details><summary>Check your prediction</summary>

No. PID 1 is the parent of its own services, but also of every process whose parent has ended. The unit name tells the two apart: a service would show a name that ends in `.service`, while `session-12.scope` belongs to a login. Someone logged in, started the script in the background, and left. The shell ended, and PID 1 adopted the script. So nobody restarts it after a crash, and it will not be there after a reboot.
</details>

### Special PIDs

| PID | Name | Purpose |
|-----|------|---------|
| 0 | Idle task | Runs on a CPU that has nothing to do; it is not shown by `ps` |
| 1 | init, usually systemd | First user-space process; adopts processes whose parent has ended |
| 2 | kthreadd | Parent of the kernel threads |

PID 1 has two duties that no other process has: it starts the rest of user space, and it collects the exit status of processes that lost their parent. (A process can also register as a ["subreaper"](https://man7.org/linux/man-pages/man2/PR_SET_CHILD_SUBREAPER.2const.html) and adopt the orphans below it. `containerd-shim` and the user instance of systemd do that.)

In a container, your application is often PID 1 of its own PID namespace. Then both duties belong to your application, and the kernel treats its signals in a special way. The section on container shutdown returns to this.

## Process Lifecycle: fork, exec, wait, and exit

Linux starts a program in two steps. `fork()` creates a child that is a copy of the parent. `exec()` replaces the program in that child with a new one. When you type `ls`, the shell does not turn into `ls`. It creates a child, the child becomes `ls`, and the shell waits for the child to end.

The gap between the steps is useful. Before `exec`, the child can change its directory, its open files, or its user. That is how redirection and pipes work, and it is how a service manager starts a program as another user.

### Birth: fork() and exec()

```mermaid
flowchart LR
    P[Parent<br/>bash] -- "fork()" --> C1[Child<br/>bash]
    C1 -- "exec('/bin/ls')" --> C2[Child<br/>ls]
    note1[Copy of parent] -.-> C1
    note2[Now running ls] -.-> C2
```

1. **fork()** - Creates a copy of the parent process
2. **exec()** - Replaces the process image with a new program

You can watch both steps with `strace`, which you met in Module 1.1:

```bash
sudo apt-get update && sudo apt-get install -y strace
strace -f -e trace=process bash -c 'ls | cat' 2>&1 | grep -E 'clone|fork|exec'
```

Bash creates two children, one for each side of the pipe. The calls are named `clone`, because the C library implements `fork()` with that system call. After that, each child calls `execve` with its own program.

The two steps also separate two kinds of failure. If `exec` fails, the program never started: the path is wrong, the file is not executable, or the interpreter in the first line of a script does not exist. The last case is confusing, because the shell reports a missing file although the script is there:

```bash
SCRIPT=$(mktemp)
printf '#!/no/such/interpreter\necho hello\n' > "$SCRIPT"
chmod +x "$SCRIPT"
"$SCRIPT" || echo "exit status: $?"
rm "$SCRIPT"
```

The answer depends on the version of Bash. On Ubuntu 24.04 it says `cannot execute: required file not found`, and the status is 127, the same as for a command that does not exist. On Ubuntu 26.04 it names the interpreter, `bad interpreter: No such file or directory`, and the status is 126: the file was found, but it could not be executed.

### Process States

```mermaid
stateDiagram-v2
    [*] --> Created
    Created --> Ready
    Ready --> Running : schedule
    Running --> Ready : preempt / deschedule
    Running --> Sleeping : I/O wait
    Sleeping --> Ready : I/O complete / wake up
    Running --> Zombie : exit()
    Zombie --> Terminated : parent wait()
    Running --> Zombie : killed by a signal
    Terminated --> [*]
```

### State Codes in ps/top

| State | Meaning | Description |
|-------|---------|-------------|
| R | Running | On a CPU, or ready to run |
| S | Sleeping | Waits for an event; a signal can wake it |
| D | Uninterruptible sleep | Waits inside the kernel, usually for storage |
| I | Idle | A kernel thread without work |
| T | Stopped | Stopped by a signal, for example Ctrl+Z |
| t | Tracing | Stopped by a debugger |
| Z | Zombie | Has ended, but its parent has not collected the exit status |

`ps` adds more characters after the first one, for example `s` for a session leader or `<` for high priority. This command counts the states on your machine:

```bash
ps -eo stat= | cut -c1 | sort | uniq -c | sort -rn
```

Most processes sleep, and many kernel threads are idle. That is normal. The letter tells you where to look next. Many `R` processes compete for CPU. A process that stays in `D` points to a disk, a network filesystem, or a driver. A growing number of `Z` entries points to their parent.

### Death: exit() and wait()

```mermaid
flowchart LR
    C[Child<br/>running] -- "exit(0)" --> Z[Zombie<br/>Z]
    Z -- "parent calls wait()" --> T[Terminated<br/>entry removed]
```

When a process ends, the kernel frees its memory and closes its files. It keeps one small entry with the exit status until the parent collects it with [`wait()`](https://man7.org/linux/man-pages/man2/wait.2.html). In between, the process is a zombie. A zombie uses no CPU and no memory of its own, but it holds a place in the process table. If a parent never collects its children, the table can fill, and then nothing new can start.

You cannot kill a zombie, because it is already dead. Repair or end the parent. When the parent ends, PID 1 adopts the zombies and collects them at once.

The exit status is the child's last message, and much depends on it. A shell stores it in `$?`. systemd uses it to decide on a restart. Kubernetes shows it as the exit code of a container. A program that was ended by a signal is reported by the shell as 128 plus the signal number:

```bash
bash -c 'exit 3'; echo "status: $?"
bash -c 'kill -TERM $$'; echo "status: $?"
```

The first line ends in 3. The second ends in 143, which is 128 + 15 for SIGTERM. If you see 137 in a container status, the process was ended by signal 9, SIGKILL: either the time to stop ran out, or the kernel ended it because of its memory limit.

## Signals, Job Control, and Container Shutdown

A signal is a small message to a process: stop, continue, end. The process can install a handler for most signals, or ignore them. That is why the same `kill` command leads to a clean shutdown in one program and to an abrupt end in another.

### Common Signals

| Signal | Number | Default Action | Purpose |
|--------|--------|----------------|---------|
| SIGHUP | 1 | Terminate | The terminal is gone; many daemons reload their configuration instead |
| SIGINT | 2 | Terminate | Interrupt (Ctrl+C) |
| SIGQUIT | 3 | Core dump | Quit with dump |
| SIGKILL | 9 | Terminate | Force kill (cannot be caught) |
| SIGTERM | 15 | Terminate | Request to shut down |
| SIGCHLD | 17 | Ignore | A child has changed its state |
| SIGCONT | 18 | Continue | Resume a stopped process |
| SIGSTOP | 19 | Stop | Pause a process (cannot be caught) |

The numbers are those of x86 and ARM machines; [other architectures differ](https://man7.org/linux/man-pages/man7/signal.7.html), so use the names in scripts.

### Sending Signals

`kill` sends SIGTERM unless you name another signal. Try it on a process of your own:

```bash
sleep 300 &
TARGET=$!
sleep 0.2
kill -STOP "$TARGET"; sleep 0.2; ps -p "$TARGET" -o pid,stat,cmd
kill -CONT "$TARGET"; sleep 0.2; ps -p "$TARGET" -o pid,stat,cmd
kill "$TARGET"
wait "$TARGET"; echo "status: $?"
```

The state goes from `T` to `S`, and the final status is 143.

A program often consists of several processes. An interactive shell puts each job into a process group of its own, and the number of the group is the PID of its first process. A minus sign before the number sends the signal to the whole group:

```bash
bash -c 'sleep 301 & sleep 302 & wait' &
GROUP=$!
sleep 0.5
pgrep -a -g "$GROUP"
kill -TERM -- "-$GROUP"
sleep 0.5
pgrep -a -g "$GROUP" || echo "the whole group is gone"
```

If you signal only the parent `bash`, both `sleep` processes stay and get a new parent. `pkill NAME` and `killall NAME` choose by name instead, and they hit every process with that name that you may signal. On a server that is rarely what you want.

A job that you start in a shell belongs to your session. `nohup` and `disown` can keep it alive after you log out, but nobody restarts it after a crash or a reboot, and its logs are wherever you sent them. systemd replaces these habits with a written contract.

### SIGTERM First, SIGKILL Last

```mermaid
flowchart TD
    subgraph SIGTERM [SIGTERM 15]
        direction TB
        P1[Process can handle gracefully]
        P1 --> A1[Flush buffers]
        P1 --> A2[Close connections]
        P1 --> A3[Remove temp files]
        P1 --> A4[Exit cleanly]
    end

    subgraph SIGKILL [SIGKILL 9]
        direction TB
        P2[Kernel terminates immediately]
        P2 --> B1[No cleanup]
        P2 --> B2[No flushing by the program]
        P2 --> B3[Temp files and locks stay]
        P2 --> B4[Data may be incomplete]
    end
```

Send SIGTERM, give the program time, and look at its state before you use force. A database that is still running after 10 seconds may be writing its data to disk. SIGKILL ends it without that work, and the next start takes longer or needs a repair. The kernel does free memory, sockets, and file descriptors after SIGKILL. What it cannot do is finish the program's own work.

**Pause and predict:** You sent SIGTERM and then SIGKILL to a backup process, and it is still there. `ps` shows its state as `D`. Why does SIGKILL not work, and what do you look at?

<details><summary>Check your prediction</summary>

In state `D`, the process waits inside a system call, usually for storage, and the kernel does not deliver the signal until that wait ends. SIGKILL is already pending. It takes effect as soon as the disk or the network filesystem answers. So the target of the investigation is the storage: read `sudo dmesg` for disk and filesystem errors, and `cat /proc/PID/wchan` for the kernel function in which the process waits. Some waits, for example on NFS, are built so that a fatal signal can end them. If this one does not end, only the return of the storage or a reboot helps.
</details>

### Signals in Kubernetes

```mermaid
flowchart TD
    A["1. kubectl delete pod"] --> B["2. SIGTERM sent to PID 1 in container"]
    B -- "(terminationGracePeriodSeconds, default 30s)" --> C["3. SIGKILL sent if still running"]
```

When a Pod is deleted, the runtime sends [SIGTERM to the main process of each container](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-termination), unless the image or the Pod names another stop signal, and waits for the grace period. Whatever still runs then gets SIGKILL. Two rules often turn this into a forced stop:

- **PID 1 has no default actions.** For PID 1 of a PID namespace, the kernel [discards signals that the process has no handler for](https://man7.org/linux/man-pages/man7/pid_namespaces.7.html). `sleep` ends on SIGTERM on your machine. As PID 1 of a container it does not.
- **A shell does not pass signals on.** If PID 1 is `sh -c "my-app; cleanup"`, the shell receives the SIGTERM and the application never sees it. Start the application directly, or with `exec my-app` as the last command.

If Docker runs on your machine, you can measure the first rule. `docker stop` uses the same two steps with a shorter grace period, here 5 seconds:

```bash
docker run -d --name kubedojo-no-handler alpine sleep 300
docker run -d --init --name kubedojo-with-init alpine sleep 300
time docker stop -t 5 kubedojo-no-handler
time docker stop -t 5 kubedojo-with-init
docker inspect -f '{{.Name}} exit code {{.State.ExitCode}}' kubedojo-no-handler kubedojo-with-init
```

The first container uses the whole 5 seconds and ends with code 137, SIGKILL. `--init` puts a tiny init process at PID 1. It passes the signal on to `sleep`, which is now an ordinary process, and the container stops at once with code 143. Remove the two containers; the image `alpine` stays:

```bash
docker rm -f kubedojo-no-handler kubedojo-with-init
```

If every Pod of an application takes 30 seconds to stop, look at its PID 1 first. A longer grace period does not help a process that never receives the message.

## systemd: The Modern Init

systemd is PID 1 on most distributions. It starts services in the right order, watches their processes, applies restart rules, and collects their logs. You describe a service in a file, and systemd enforces the description.

A description is better than a start script or a wiki page because it answers questions that you will have during an incident. Which user runs this? Where may it write? What must be ready before it? What happens after a crash? Where are the logs?

### Why systemd?

| Old Init (SysV) | systemd |
|-----------------|---------|
| Services start one after another | Services start in parallel where the dependencies allow it |
| Shell scripts | Declarative units |
| Order given by numbers in file names | Dependencies between units |
| PID files | Control groups (cgroups) |
| Each daemon opens its own sockets | systemd can open a socket and start the service on demand |

### systemd Concepts

```mermaid
flowchart LR
    S[systemd PID 1]
    
    subgraph Units [Units]
        direction TB
        U1[.service - Daemons and apps]
        U2[.socket - Socket activation]
        U3[.target - Groups of units]
        U4[.mount - Filesystem mounts]
        U5[.timer - Scheduled tasks]
        U6[.path - Path monitoring]
    end
    
    subgraph Cgroups [Cgroups]
        C1[Resource control and process tracking]
    end
    
    subgraph Journal [Journal]
        J1[Centralized logging journald]
    end
    
    S --> Units
    S --> Cgroups
    S --> Journal
```

A **unit** is anything that systemd manages. A **target** is a unit that groups others; `multi-user.target` is the normal state of a server.

A **cgroup** holds all processes of one service. Old init scripts wrote a PID into a file and lost track when a daemon created children. A process cannot leave its cgroup by forking, so systemd always knows what belongs to a service and can stop all of it. `systemctl stop` sends SIGTERM to [every process in the cgroup](https://man7.org/linux/man-pages/man5/systemd.kill.5.html), not only to the main one. That is a difference from a container runtime, and it is why a shell wrapper that delays the stop of a container does no harm in a unit. Containers use cgroups for their limits.

The **journal** stores the output of every service together with the name of its unit. That makes it the fastest way to see why a start failed.

### Look at a Running Service

`systemd-journald` runs on every systemd machine, so it is a safe example. These commands change nothing:

```bash
systemctl status systemd-journald --no-pager
systemctl cat systemd-journald --no-pager | head -n 20
systemctl list-units --type=service --state=running --no-pager
systemctl --failed --no-pager
systemctl get-default
```

`status` answers most first questions: the state, since when, the main PID, all processes in the cgroup, and the last log lines.

For the logs of a unit, use `journalctl`. Only root and members of a few groups, such as `adm`, [see the messages of the system](https://man7.org/linux/man-pages/man1/journalctl.1.html), so use `sudo`:

```bash
sudo journalctl -u systemd-journald -n 5 --no-pager
```

Two properties of these commands matter in scripts. `systemctl is-active A B` returns 0 if **one** of the units is active, so ask for each unit separately. `journalctl -u NAME` returns 0 even if no such unit exists, and prints `-- No entries --`. An empty result can therefore mean a wrong unit name.

### Change the State of a Service

| Question | Command | Effect |
|---|---|---|
| Should it run now? | `sudo systemctl start UNIT`, `stop UNIT` | Changes the current state only |
| Should it run after a boot? | `sudo systemctl enable UNIT`, `disable UNIT` | Creates or removes a link in a target; does not start or stop it |
| Both at once | `sudo systemctl enable --now UNIT` | Enables and starts |
| Use a changed configuration | `sudo systemctl reload UNIT` or `restart UNIT` | `reload` keeps the process, if the service supports it |
| Use a changed unit file | `sudo systemctl daemon-reload`, then `restart UNIT` | systemd reads the unit files again |
| What is the state? | `systemctl is-active UNIT`, `systemctl is-enabled UNIT` | One word that is easy to use in scripts |

`start` and `enable` are independent. A service can run now and be absent after the next boot, or be enabled and stopped. Ask both questions.

### Anatomy of a Unit File

```ini
# /etc/systemd/system/myapp.service
[Unit]
Description=My Application
Documentation=https://example.com/docs
# Order: start after these units
After=network-online.target postgresql.service redis.service
# Must be there: if PostgreSQL cannot start, do not start this service
Requires=postgresql.service
# Nice to have: start them too, but go on without them
Wants=network-online.target redis.service

[Service]
Type=exec
ExecStart=/usr/bin/myapp
ExecReload=/bin/kill -HUP $MAINPID
Restart=on-failure
RestartSec=5
User=myapp
WorkingDirectory=/opt/myapp

# Security hardening
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
# With ProtectSystem=strict, writable places must be named. This one is /var/lib/myapp
StateDirectory=myapp

[Install]
WantedBy=multi-user.target
```

The file has three parts. `[Unit]` describes the relations to other units, `[Service]` says how to run the program, and `[Install]` says what `enable` does. Four details cause most mistakes:

- **Order and need are two different things.** `After=` only says "not before". `Requires=` and `Wants=` only say "start it too". Without `After=`, both units [start at the same time](https://man7.org/linux/man-pages/man5/systemd.unit.5.html). You usually want both lines.
- **Comments need their own line.** In `Restart=always  # keep it running`, the text after `#` is part of the value. systemd cannot parse it, writes a warning to the journal, and ignores the line. The service then runs without your restart rule. `systemd-analyze verify FILE` finds such errors.
- **`network.target` does not mean "the network works".** A service that needs a configured address at startup wants [`network-online.target`](https://man7.org/linux/man-pages/man7/systemd.special.7.html). It is more robust if the program tries again by itself.
- **`ProtectSystem=strict` makes the filesystem read-only for the service.** Name the exceptions with `StateDirectory=` or `ReadWritePaths=`. A service that suddenly cannot write its data after hardening usually lacks this line.

### Service Types

[`Type=`](https://man7.org/linux/man-pages/man5/systemd.service.5.html) tells systemd when the service counts as started. Units that are ordered after it wait for that moment.

| Type | The unit counts as started when | Use When |
|------|-------------|----------|
| simple (default) | systemd has created the process, before the program is executed | You do not need start errors reported by `systemctl start` |
| exec | the program was executed | Most long-running programs; a wrong path or user is reported at once |
| notify | the program reports that it is ready | The program supports it, and others depend on it |
| forking | the first process has ended and left a daemon | Traditional daemons |
| oneshot | the program has finished | Scripts and setup tasks; add `RemainAfterExit=yes` if the unit should stay `active` afterwards |
| idle | like simple, but it waits until other jobs are done | Only to keep console output tidy |

**Pause and predict:** `api.service` has `Type=exec`. The program needs 20 seconds after its start before it answers requests. `proxy.service` has `After=api.service` and sends its first request at once. What happens at boot, and what can you change?

<details><summary>Check your prediction</summary>

The first requests of the proxy fail. With `Type=exec`, the API counts as started as soon as its program was executed, so `After=` waits only for that moment and not for the 20 seconds. If the API can report that it is ready, use `Type=notify`: then "started" means "ready". If it cannot, let the proxy repeat its request. Do that in any case, because the API can also restart later, when no boot order helps.
</details>

### Restart Rules

[`Restart=`](https://man7.org/linux/man-pages/man5/systemd.service.5.html) decides what happens when the program ends. The default is `no`.

| How the program ended | `on-failure` | `always` |
|---|---|---|
| With an error status, or by a signal such as SIGKILL or SIGSEGV | Restart | Restart |
| With status 0, or by SIGTERM, SIGINT, SIGHUP, or SIGPIPE | Stays down | Restart |
| Because of `systemctl stop` | Stays down | Stays down |

The manual recommends `on-failure` for long-running services. `always` fits a program that must never end, not even without an error. Neither of them repairs anything: a service that fails at every start only fails more often.

### Try This: Create a Service

```bash
sudo tee /etc/systemd/system/kubedojo-hello.service << 'EOF'
[Unit]
Description=Hello World Service

[Service]
Type=exec
ExecStart=/bin/bash -c 'while true; do echo "Hello at $(date)"; sleep 10; done'
Restart=always
DynamicUser=yes

[Install]
WantedBy=multi-user.target
EOF

systemd-analyze verify /etc/systemd/system/kubedojo-hello.service
sudo systemctl daemon-reload
sudo systemctl start kubedojo-hello
systemctl status kubedojo-hello --no-pager
```

`systemd-analyze verify` prints nothing about your unit if it finds no fault. On Ubuntu 26.04 it can also warn that `CPUAccounting=` is ignored in `xfsprogs` units. Read the unit name on each warning. `DynamicUser=yes` runs this service under a temporary user. Now test the restart rule. Kill the processes of the service and compare the PID:

```bash
systemctl show kubedojo-hello -p MainPID,NRestarts
sudo systemctl kill --signal=SIGKILL kubedojo-hello
sleep 1
systemctl show kubedojo-hello -p MainPID,NRestarts
sudo journalctl -u kubedojo-hello -n 6 --no-pager
```

The PID is new, `NRestarts` is 1, and the journal says why. With `sudo journalctl -u kubedojo-hello -f` you could follow the log live; end that with Ctrl+C.

### Worked Example: Read a Failed Start

Now break the service on purpose, to see what a failed start looks like. A **drop-in** is a small file that changes single lines of a unit and leaves the unit itself alone; `sudo systemctl edit NAME` creates one in an editor. This one gives the service a program that does not exist. `ExecStart=` is a list, so the empty line clears it first:

```bash
sudo mkdir -p /etc/systemd/system/kubedojo-hello.service.d
printf '[Service]\nExecStart=\nExecStart=/usr/local/bin/helo\n' |
  sudo tee /etc/systemd/system/kubedojo-hello.service.d/typo.conf
sudo systemctl daemon-reload
sudo systemctl restart kubedojo-hello
sleep 3
sudo journalctl -u kubedojo-hello -n 40 --no-pager -o cat | grep -E 'helo|status=|repeated'
systemctl show kubedojo-hello -p ActiveState,ExecMainStatus,NRestarts
systemd-analyze verify /etc/systemd/system/kubedojo-hello.service 2>&1 | grep hello
```

Read the evidence in this order:

1. **How did the process end?** The status is `203/EXEC`. [Statuses from 200 up](https://man7.org/linux/man-pages/man5/systemd.exec.5.html#PROCESS_EXIT_CODES) come from systemd itself: it could not prepare or execute the program. (A program may use these numbers too, but few do.) A lower status, such as `1/FAILURE`, comes from the program. So this one number usually tells you whether to read the unit file or the log of the application.
2. **What names the cause?** On Ubuntu 26.04 the journal says `Unable to locate executable '/usr/local/bin/helo': No such file or directory`. On Ubuntu 24.04 this message was missing in a test, and the status was the only clue: `EXEC` means that the program could not be executed, so check the path in `ExecStart=`. `systemd-analyze verify` does that for you and prints `Command /usr/local/bin/helo is not executable`. `systemctl cat NAME` shows which file the wrong line comes from.
3. **What does the last message say?** `Start request repeated too quickly`. systemd tried to restart the service, failed each time, and gave up. This line describes a consequence. Many people see only this one, because it is at the end.

Take the fault away. `reset-failed` clears the counter of the failed starts, which would otherwise still block the service for some seconds:

```bash
sudo rm /etc/systemd/system/kubedojo-hello.service.d/typo.conf
sudo systemctl daemon-reload
sudo systemctl reset-failed kubedojo-hello
sudo systemctl start kubedojo-hello
systemctl is-active kubedojo-hello
```

Finally, remove the service. This block is also the way back if you were interrupted anywhere in the example: run it, and then start again with "Create a Service". It removes only these two paths, and you can repeat it. If the service is already gone, `systemctl stop` reports that the unit is not loaded, which is fine. `reset-failed` matters if you stopped while the service was broken: without it, systemd would remember the failed unit after its file is gone.

```bash
sudo systemctl stop kubedojo-hello
sudo systemctl reset-failed kubedojo-hello 2> /dev/null
sudo rm -rf /etc/systemd/system/kubedojo-hello.service /etc/systemd/system/kubedojo-hello.service.d
sudo systemctl daemon-reload
```

## Bootloader and Rescue Workflows

Everything so far assumed a running machine. If a machine does not finish its boot, you have no login and no `systemctl`. What you have is the bootloader, and with it you can change how the next boot runs.

### How the Boot Process Works

```mermaid
flowchart LR
    A[BIOS / UEFI] --> B[GRUB2]
    B --> C[Kernel + initrd]
    C --> D[systemd PID 1]
```

The firmware starts GRUB2. GRUB2 loads the kernel and the initial RAM disk, and hands the kernel a line of parameters. The kernel starts the first process, and systemd brings the machine to its default target. Module 1.1 describes these stages in detail.

Keep two kinds of change apart. A change in the GRUB menu applies to **one boot** and is gone afterwards. A change in the configuration applies to **every later boot**. Use the first kind to get in and to test, and the second kind only for the final repair.

### Permanent Parameters

The file that GRUB reads is generated. Do not edit it, because the next kernel update writes it again. Edit the source and generate it:

| Step | Ubuntu, Debian | RHEL 9 and relatives |
|---|---|---|
| Generated, do not edit | `/boot/grub/grub.cfg` | `/boot/grub2/grub.cfg` and the entries in `/boot/loader/entries` |
| Change the parameters | Edit `/etc/default/grub` or a file in `/etc/default/grub.d/`, then run `sudo update-grub` | [`sudo grubby --update-kernel=ALL --args="NAME=VALUE"`](https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/9/html/managing_monitoring_and_updating_the_kernel/configuring-kernel-command-line-parameters_managing-monitoring-and-updating-the-kernel) |
| Prove it after a reboot | `cat /proc/cmdline` | `cat /proc/cmdline` |

The most important settings in `/etc/default/grub` are these:

```text
# Entry to boot by default; 0 is the first one
GRUB_DEFAULT=0
# Seconds to wait at the menu
GRUB_TIMEOUT=5
# Parameters for the normal entries
GRUB_CMDLINE_LINUX_DEFAULT="quiet"
# Parameters for all entries, recovery included
GRUB_CMDLINE_LINUX=""
```

On Ubuntu, files in `/etc/default/grub.d/` are read after `/etc/default/grub` and win. Cloud images use this. If your change has no effect, look there. On your practice machine:

```bash
grep -v '^#' /etc/default/grub | grep .
cat /etc/default/grub.d/*.cfg | grep -v '^#' | grep .
sudo update-grub
sudo grep -m 1 -E '^[[:space:]]+linux' /boot/grub/grub.cfg
```

The last line shows the parameters that the next boot will use. If the second command reports `No such file or directory`, your system has no such files, and only `/etc/default/grub` counts.

### Reinstall the Bootloader Itself

The commands above change what GRUB reads. They do not repair GRUB. If you replaced the boot disk, or if the machine stops before any GRUB menu appears, GRUB itself has to be written again. How to do that depends on the firmware, so ask for it first. These two commands change nothing:

```bash
[ -d /sys/firmware/efi ] && echo "UEFI" || echo "BIOS"
lsblk -o NAME,SIZE,TYPE,MOUNTPOINTS
```

| Firmware | Ubuntu, Debian | RHEL 9 and relatives |
|---|---|---|
| BIOS | `sudo grub-install /dev/sda` | `sudo grub2-install /dev/sda` |
| UEFI | `sudo grub-install`; it writes to the EFI partition at `/boot/efi` | `sudo dnf reinstall grub2-efi shim`; [Red Hat warns](https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/9/html/managing_monitoring_and_updating_the_kernel/assembly_reinstalling-grub_assembly_managing-kernel-command-line-parameters-with-uki) that `grub2-install` can make a machine with Secure Boot unbootable |

With BIOS, name the whole disk from which the machine boots, such as `/dev/sda`, and not a partition such as `/dev/sda1`. `lsblk` shows which disk holds `/` and `/boot`. With the wrong name you overwrite the boot code of another disk. If the machine does not start at all, boot it from the installation medium, mount its root filesystem, and run the command inside a `chroot`.

### Editing Kernel Parameters for One Boot

1. Open the console of the machine: a screen, or the serial or graphical console of the virtual machine. SSH does not work at this stage.
2. Reboot. Hold **Shift** (BIOS) or press **Esc** (UEFI) until the GRUB menu appears.
3. Select the entry and press **e**.
4. Go to the line that starts with `linux` and add your parameter at its end.
5. Press **Ctrl+X** or **F10** to boot.

Which parameter you add depends on how much of the system still works:

| Parameter | What you get | Root filesystem | Use it when |
|---|---|---|---|
| `systemd.unit=rescue.target` or `single` | systemd, all local mounts, a few base services, and a root shell | Mounted read-write | A service or a setting breaks the normal boot |
| `systemd.unit=emergency.target` | systemd and a root shell, no other mounts or services | Mounted; possibly read-only | A mount or a base service is broken |
| `init=/bin/bash` | Only a shell, as PID 1 in place of systemd | Mounted read-only | You cannot get past systemd's password prompt, or systemd itself is broken |
| `rd.break` | A shell in an `initramfs` built by **dracut** | At `/sysroot`, read-only | RHEL, Fedora, Ubuntu 26.04: you must act before the real system starts |
| `break=bottom` | A shell in an `initramfs` built by **initramfs-tools** | At `/root`, read-only | The same on Debian and Ubuntu 24.04 |

The last two names do not work everywhere, and nothing tells you. In a test with virtual machines, Ubuntu 24.04 ignored `rd.break` and booted normally, and Ubuntu 26.04 ignored `break=bottom`. The `initramfs` program of the machine has to know the word.

Rescue and emergency mode ask for the root password if root has one. On Ubuntu the root account is locked by default. There, both modes only ask you to press Enter, and open a root shell without a password. This also shows what the console is worth: whoever can edit the boot parameters controls the machine, unless GRUB has a password and the disk is encrypted.

### Repair a Wrong Line in /etc/fstab

A typical reason for an unplanned emergency mode is a line in `/etc/fstab` that names a disk that does not exist. systemd waits for the disk, gives up after 90 seconds, and starts `emergency.target` by itself, because a local filesystem is required unless its line contains `nofail`:

```text
You are in emergency mode. After logging in, type "journalctl -xb" to view
system logs, "systemctl reboot" to reboot, or "exit"
to continue bootup.
Press Enter for maintenance
(or press Control-D to continue):
```

At the shell, find the mount, correct its line, check the file, and reboot. Do not rely on `systemctl --failed` here. In the test it printed nothing: the mount never ran, because it waited for a disk, and so systemd counts it as a failed dependency and not as a failed unit. The journal has the sentence that you need:

```text
journalctl -b --no-pager | grep -E 'Timed out|Dependency failed'
mount -o remount,rw /
nano /etc/fstab
findmnt --verify
systemctl reboot
```

`findmnt --verify` checks every line of `/etc/fstab` without mounting anything. Use it also **before** a reboot, whenever you have changed that file.

### Reset a Lost Root Password

The flow for RHEL 9 and its relatives uses `rd.break`, as [Red Hat describes it](https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/9/html/configuring_basic_system_settings/managing-users-and-groups_configuring-basic-system-settings):

```text
mount -o remount,rw /sysroot
chroot /sysroot
passwd root
touch /.autorelabel
exit
exit
```

`chroot` makes the real system the root directory, so that `passwd` changes the right file. The file `/.autorelabel` asks SELinux to write its labels again at the next boot. Without it, the changed password file can have a wrong label, and then the login still fails. The first `exit` leaves the `chroot`, and the second one continues the boot. This flow was tested on Ubuntu 26.04, which uses dracut but not SELinux, so without the `touch` line. It was not run on RHEL.

On Ubuntu, rescue mode is enough: boot with `systemd.unit=rescue.target`, press Enter, and run `passwd NAME` for the account.

## Viewing and Diagnosing Processes

`ps`, `top`, and `htop` read the same data from `/proc` and answer different questions. `ps` takes one snapshot, which you can sort, filter, and save. `top` shows how things change. `htop` adds a tree, search, and filters for interactive work.

The tools show symptoms. To get to a cause, connect what you see with the rest of this module: which state is the process in, who is its parent, which unit owns it, and what does the log of that unit say?

### ps Command

```bash
# The processes with the most memory, with their parents and states
ps -eo pid,ppid,user,%cpu,%mem,rss,stat,cmd --sort=-%mem | head

# The end of the process tree; the kernel threads come first
ps axf | tail -n 30

# By exact name, with the command line
pgrep -a -x systemd-journal

# The unit that a process belongs to
ps -o pid,unit,cmd -p "$(pgrep -x systemd-journal)"
```

The last command is the shortest way from a PID to its owner. `ps aux | grep NAME` works too, but it also finds the `grep` itself.

### Understanding ps Output

These two lines are an illustration with invented values:

```text
USER       PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND
root         1  0.0  0.6  22404 13324 ?        Ss   Dec01   0:15 /sbin/init
www-data   100  0.5  2.0 500000 40000 ?        S    Dec01  98:30 nginx: worker process
```

| Column | Meaning |
|--------|---------|
| %CPU | CPU time divided by the time the process has existed, so an average over its life |
| VSZ | Address space in KiB, including parts that are not in memory |
| RSS | Memory that is in RAM now, in KiB; shared pages count for every process that uses them |
| TTY | Terminal; `?` means none, as for a service |
| STAT | Process state and flags |
| TIME | CPU time used so far |

A large VSZ alone is not a problem. Do not add up the RSS of many processes either, because shared pages would be counted several times. For the memory of a whole service, ask its cgroup: `systemctl status` prints a `Memory:` line for the unit.

### top and htop

`top` runs until you press `q`. For a script or a ticket, let it print one screen and end:

```bash
top -b -n 1 -o %MEM | head -n 15
```

`htop` is a separate package on some systems. Start it with `htop` and leave it with `q`.

```text
  1  [||||||||                    32.0%]   Tasks: 143, 412 thr; 2 running
  2  [||                           4.0%]   Load average: 0.52 0.58 0.59
  Mem[|||||||||||||||      1.21G/7.77G]   Uptime: 15 days, 02:14:37
  Swp[                         0K/0K]

    PID USER      PRI  NI  VIRT   RES   SHR S CPU% MEM%   TIME+  Command
   1234 www-data   20   0  500M   40M  8192 S  0.5  2.0  1:30.00 nginx: worker process
```

Useful keys are `F5` for the tree, `F6` for the sort column, `/` to search, `u` to filter by user, and `F9` to send a signal.

The **load average** counts processes that [run, want to run, or wait in state `D`](https://man7.org/linux/man-pages/man5/proc_loadavg.5.html). High load with idle CPUs therefore points to storage and not to computing. Compare the number with the number of CPUs that `nproc` prints.

For a container, combine two views. The host shows what the kernel does with the process. `kubectl describe pod` and `kubectl logs` show what the platform wants to do with it.

## Patterns & Anti-Patterns

| Pattern | When to Use | Why It Works | Its Cost |
|---------|-------------|--------------|----------|
| Find the owner before you act | A process is unexpected or hard to stop | The parent and the unit tell you who will restart it | One more minute during an incident |
| Ask first, then use force | Databases, queues, web servers | SIGTERM lets the program finish its own work | You need a time limit that fits the program |
| Put long-running programs under systemd | A program must survive logout, crash, and reboot | Order, restart rule, user, and logs are written down | You have to maintain a unit file |
| Set a limit for each service, with [`MemoryMax=` and `TasksMax=`](https://man7.org/linux/man-pages/man5/systemd.resource-control.5.html) | One service can take all memory or processes | The cgroup limits the unit and spares the rest of the host | A limit that is too low ends a healthy service |

| Anti-Pattern | Why Teams Fall Into It | Better Alternative |
|--------------|------------------------|--------------------|
| Starting production daemons with `nohup` | It is quick and survives the logout | Write a unit with a restart rule |
| Killing by name | The name is visible, the owner is not | Check PID, parent, and unit first |
| `Restart=always` without looking at the log | The service looks alive most of the time | Read `NRestarts` and the journal, then fix the cause |
| `sleep 30` in a start script | The race disappears on the author's machine | Use `After=` and a `Type=` that reports the real end of the start |

The last one deserves a second look. A `sleep` makes every boot slower, and on a day when the disk is slow, 30 seconds are too short. A dependency waits exactly as long as needed.

## Decision Framework

First decide which layer owns the symptom: the boot, a service, or a single process. Then use the tool that sees that layer.

```mermaid
flowchart TD
    A[Symptom observed] --> B{Can the host boot normally?}
    B -- No --> C[Change the kernel parameters for one boot and get a shell at the stage that still works]
    B -- Yes --> D{Is the workload managed by systemd?}
    D -- Yes --> E[Inspect systemctl status, journalctl, dependencies, and unit file]
    D -- No --> F[Inspect ps, pstree, top, htop, PPID, process groups, and signals]
    E --> G{Is shutdown or restart unsafe?}
    F --> G
    G -- Yes --> H[Preserve logs, send SIGTERM, wait, then escalate only with evidence]
    G -- No --> I[Apply targeted restart, unit fix, dependency fix, or parent-process fix]
```

| Situation | First Question | Primary Tool | Safer Action |
|-----------|----------------|--------------|--------------|
| A process uses much CPU | Is this expected work? | `top`, then the log of the unit | Save a snapshot before you stop it |
| A process stays in `D` | Which storage does it wait for? | `ps`, `sudo dmesg` | Repair the storage; plan a reboot if it does not return |
| A service runs, but not after a reboot | Is it enabled? | `systemctl is-enabled` | `enable`, and check the `[Install]` section |
| A service restarts again and again | How does it end? | `systemctl show -p NRestarts,ExecMainStatus`, `journalctl -u` | Stop it, fix the cause, start it |
| A Pod needs 30 seconds to stop | Does PID 1 handle SIGTERM? | Image entry point, application log | Add a handler or an init process |
| The host does not finish booting | Which stage was the last to work? | Console messages | Change one boot, repair, then reboot normally |

A restart is a valid action when you know the owner and the effect. It is a poor diagnosis, because it removes the state that you wanted to examine.

## Did You Know?

- **systemd stops trying after a while.** By default, a unit that is started more than five times within ten seconds is refused with `start-limit-hit`. A service with `Restart=always` and a slow crash never reaches [this limit](https://man7.org/linux/man-pages/man5/systemd.unit.5.html) and can restart forever.
- **PIDs are used again.** The kernel counts up to `/proc/sys/kernel/pid_max` and then starts from the beginning. A PID that you wrote down an hour ago can belong to another process now, so check the name before you send a signal. `systemctl kill` avoids the problem, because it signals a unit and not a number.
- **Some processes cannot be stopped, on purpose.** Kernel threads, the names in square brackets in `ps`, ignore signals from users. They are part of the kernel and have no program file.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Using `kill -9` first | It looks decisive | Send SIGTERM, check the state and the log, then decide |
| Sending SIGKILL to zombies | They look like stuck processes | Find the parent with `ps -o ppid`, and repair or restart it |
| Writing a comment behind a value in a unit file | Most other files allow it | Put the comment on its own line, and run `systemd-analyze verify` |
| Forgetting `daemon-reload` | The file changed, but systemd still uses the old version | Run `sudo systemctl daemon-reload`, then restart the unit |
| Confusing `start` with `enable` | Both seem to "switch it on" | `start` is for now, `enable` is for the next boot, `enable --now` is for both |
| Using `Requires=` without `After=` | The names suggest an order | Add `After=`; without it, both units start together |
| Running a service as root | It avoids permission errors | Use `User=` or `DynamicUser=yes`, and name the directories it may write |
| Starting an application through a shell in a container | The shell form is shorter to write | Start the program directly, or with `exec`, so that it receives SIGTERM |

## Quiz

<details>
<summary>A server has free memory and idle CPUs, but nobody can start a new process: <code>fork: Resource temporarily unavailable</code>. <code>ps</code> shows 30,000 entries, nearly all in state <code>Z</code> and with the same parent, the main process of <code>importer.service</code>. The person on call restarts that service, and all is well. Three days later it happens again. Evaluate the restart, and say what else you would change.</summary>

The restart was the right first step. The zombies are dead already, and only their parent can remove them. When the parent ended, PID 1 adopted them, collected their exit statuses, and the places in the process table were free again. But the restart removed the symptom and not the cause: the importer starts children and does not call `wait()`, so the table fills again. The lasting repair is in its code. Until then, `TasksMax=` for the unit limits the damage: the importer reaches its own limit and fails alone, while the rest of the server keeps working. A timer that restarts the service every night would also hide the fault, and nobody would repair it.
</details>

<details>
<summary>A machine with 8 CPUs has a load average of 41 and answers slowly. <code>top</code> shows 94% idle. The team wants to order a machine with 32 CPUs. Which evidence do you collect first, and what do you expect to find?</summary>

The load average counts processes in state `D` as well as those that want a CPU. With idle CPUs, the 41 cannot be processes that compute, so look for those that wait: `ps -eo state,pid,wchan:30,unit,cmd | grep '^D'`. Expect about 40 of them, probably from one unit or with the same wait function, which leads you to a disk or a network filesystem. `sudo dmesg` can confirm it with storage errors. More CPUs would only be idle as well. If you find no process in `D`, the theory is wrong; the load average may then describe a peak that is already over.
</details>

<details>
<summary>During maintenance you stop a database with SIGTERM. After 10 seconds it still runs. In one case <code>ps</code> shows state <code>S</code> and the log says "checkpoint starting". In another case it shows state <code>D</code> and the log is silent. How do you proceed in each case?</summary>

In the first case the database is doing its shutdown work. Wait, and follow the log; SIGKILL would throw that work away and make the next start slower. In the second case the process waits inside the kernel for storage. SIGKILL would not take effect before that wait ends, so look at the storage: the kernel log, the disk, or the network filesystem. The same symptom, "it does not stop", needs two different actions, and the state plus the log tells you which one.
</details>

<details>
<summary>You installed <code>web-app.service</code> and started it with <code>systemctl start</code>. It ran for three weeks. After last night's reboot it is gone, and <code>systemctl status web-app</code> says <code>inactive (dead)</code> without any error. What is wrong, and how do you prove it?</summary>

Nobody enabled the service. `start` changes only the current state, so nothing pulls the unit in at boot, and a unit that was never started leaves no error. `systemctl is-enabled web-app` prints `disabled`, which proves it. `sudo systemctl enable --now web-app` repairs both. If `enable` complains that the unit has no installation config, the `[Install]` section with `WantedBy=multi-user.target` is missing.
</details>

<details>
<summary>An image starts its program with <code>CMD ["sh", "-c", "/app/server; echo stopped"]</code>. Each Pod takes 30 seconds to stop, although the developers show that the server handles SIGTERM correctly. Where is the signal lost? Name two repairs.</summary>

PID 1 in the container is the shell, not the server. The runtime sends SIGTERM to PID 1. The shell has no handler, so the kernel discards the signal, and a shell does not pass signals on to its children in any case. After the grace period, SIGKILL ends everything. One repair is to start the server directly as PID 1, `CMD ["/app/server"]`, or with `exec` in the shell command. The other is an init process as PID 1 that forwards signals. A longer grace period only makes the wait longer.
</details>

<details>
<summary>A unit file contains the line <code>Restart=on-failure    # come back after a crash</code>. The service crashed yesterday and did not come back. The unit file looks right to three people. What happened, and which command would have found it before the crash?</summary>

systemd has no comments behind a value. It read the whole rest of the line as the value of `Restart=`, could not parse it, and ignored the line, so the default `no` applied. `systemd-analyze verify` on the file reports `Failed to parse`, and the same warning is in the journal from the moment of the last `daemon-reload`. `systemctl show -p Restart UNIT` prints the value that is really in use, which is the better thing to check than the text of the file.
</details>

<details>
<summary><code>web.service</code> needs a database and is faster with a cache. Its unit says <code>Requires=db.service cache.service</code> and <code>After=db.service cache.service</code>. An operator stops the cache for an update, and the website goes down with it, although it could run without a cache. Explain this, and correct the unit.</summary>

`Requires=` does more than start another unit. If a required unit is stopped, systemd stops the units that require it, so stopping the cache stopped the website. The cache is not a need but a wish, and `Wants=` expresses that: systemd starts the cache too, and the website keeps running without it. The correct lines are `Requires=db.service`, `Wants=cache.service`, and `After=db.service cache.service`. The order stays for both, because the website should find the cache if it is there.
</details>

<details>
<summary>On a Kubernetes node, <code>pstree</code> shows <code>nginx</code> below <code>containerd-shim</code>. An engineer runs <code>systemctl restart nginx</code>, gets no error, and the problem stays. What did the command restart, and how do you find the real owner?</summary>

It restarted a different nginx: a package on the host that has a unit with that name. The process with the problem belongs to a container. Its parent shows that, and so does `ps -o pid,unit,cmd -p PID`, which prints the systemd unit that contains the process. Find the Pod with `kubectl get pods -A -o wide` for that node, and act on the Pod or its Deployment. The missing error message is the trap here: the command worked, but on the wrong target.
</details>

<details>
<summary>An engineer adds a kernel parameter to the <code>linux</code> line in <code>/boot/grub/grub.cfg</code> on an Ubuntu server and reboots. <code>cat /proc/cmdline</code> shows the parameter. Two weeks later a kernel update is installed, and after the next reboot the parameter is gone. Evaluate what the first check proved, and describe the workflow that lasts.</summary>

The first check proved that the kernel received the parameter in that boot, and nothing about later boots. `grub.cfg` is generated, and the kernel update generated it again from `/etc/default/grub`, which never contained the parameter. The lasting workflow is to test the parameter for one boot in the GRUB menu, then to write it into `/etc/default/grub` or a file in `/etc/default/grub.d/`, to run `sudo update-grub`, and to compare the `linux` line in `grub.cfg` before the reboot. After the reboot, `/proc/cmdline` is the right check again, and this time the next update keeps the change.
</details>

## Hands-On Exercise

A colleague leaves the company and hands you a practice server. Some programs run and nobody knows why, some services do not start, and the notes are thin. In six tasks you find out who owns what, repair it, and prove the repair.

Try each task before you open a hint. For every repair, write down the evidence that led you to it.

**Environment:** a disposable Ubuntu 24.04 or 26.04 virtual machine with `sudo`, where `ps -p 1 -o comm=` prints `systemd`. Do not use a shared or production machine: the exercise creates six services in `/etc/systemd/system`. If your virtualization offers snapshots, take one now: going back to it is the complete reset.

```bash
sudo apt-get update && sudo apt-get install -y python3 psmisc curl
LAB=/srv/kubedojo-lab-1.2
UNITS="lab-web.service lab-red.service lab-green.service lab-blue.service lab-app.service lab-migrate.service"
if ls -d "$LAB" 2> /dev/null || systemctl list-unit-files --no-legend $UNITS | grep .; then
  echo "STOP: the lines above are already on this machine"
else
  sudo install -d -m 755 -o "$(id -un)" "$LAB" && cd "$LAB" && echo "ready: $LAB"
fi
```

The last line must say `ready`. After `STOP`, do not go on:

- If you see `/srv/kubedojo-lab-1.2`, an earlier run of this exercise is still there. Run the clean-up at the end of the page, and then this block again.
- If you see only units, they belong to somebody else. Use another machine.

If you open a new terminal later, run the two lines that set `LAB` and `UNITS` again, and then `cd "$LAB"`. A new terminal also forgets the other variables of a task, so start that task from its beginning. Each setup first removes what an earlier try of the same task left behind.

### Task 1: Who Started This?

**Goal:** Follow the parents of your shell up to PID 1, and write down what each one is. Then find the process that holds the most memory. Which unit owns it, and who would start it again after a crash?

<details>
<summary>Hint</summary>

`ps -o ppid= -p PID` prints one parent. Repeat it with the result, or let `pstree -s -p PID` print the whole line of ancestors at once. For the second question, `ps` has a column `unit` and the option `--sort`.
</details>

<details>
<summary>Solution</summary>

```bash
pstree -s -p $$
ps -eo pid,ppid,rss,unit,comm --sort=-rss | head -n 4
```

Your line starts with `systemd(1)` and ends with your shell. In between stands whatever gave you the terminal, for example `sshd`, `login`, or a terminal program.

The second command names the unit of the largest processes. A name that ends in `.service` belongs to a service, and `systemctl show -p Restart NAME` tells you whether systemd starts it again. A name that ends in `.scope` belongs to a login or a container, and systemd does not restart it.
</details>

**Check:** walk up by hand. The loop must end with `1`.

```bash
p=$$; while [ "$p" -gt 1 ]; do p=$(ps -o ppid= -p "$p" | tr -d ' '); echo "$p"; done
```

If it ends with an error instead, a process in the chain ended while you were looking. Run it again.

### Task 2: Five Processes That Nobody Can Kill

Three batch workers run on the server. Its monitoring also counts five processes named `true`. That program does nothing and ends at once, so nobody expects to see it. Your colleague has already sent SIGKILL to all five, and the count did not change.

<details>
<summary>Setup: copy it without studying it, because it contains the fault</summary>

```bash
pkill -f "^/usr/bin/python3 $LAB/worker-" || true
cat > worker <<'EOF'
#!/usr/bin/python3
import os
import subprocess
import time

children = []
for _ in range(5):
    children.append(subprocess.Popen(["true"]))
    if os.environ["COLLECT"] == "yes":
        children[-1].wait()
time.sleep(7200)
EOF
chmod 755 worker
set -- $(shuf -e yes yes no)
for w in worker-a worker-b worker-c; do
  cp worker $w
  ( COLLECT=$1 "$LAB/$w" > /dev/null 2>&1 & )
  shift
done
sleep 2
```
</details>

See the symptom. The first number must be 5 and the second 3:

```bash
pgrep -c -x true
pgrep -c -f "^/usr/bin/python3 $LAB/worker-"
```

**Goal:** Explain why SIGKILL does not remove the five entries, and prove it with one column of `ps`. Name the program that has to be repaired. Then get rid of the entries while the two healthy workers keep running.

<details>
<summary>Hint 1: what to look at</summary>

Ask in which state the five processes are, and who is responsible for them. `ps -eo pid,ppid,stat,comm` has both answers in one line.
</details>

<details>
<summary>Hint 2: what to do with it</summary>

The section "Death: exit() and wait()" says who can remove such an entry, and what happens to it when that process ends.
</details>

<details>
<summary>Solution</summary>

```bash
ps -eo pid,ppid,stat,comm | awk '$4 == "true"'
LEAKY=$(ps -eo ppid,stat,comm | awk '$2 ~ /^Z/ && $3 == "true" { print $1; exit }')
ps -o pid,cmd -p "$LEAKY"

kill "$LEAKY"
sleep 1
```

The state is `Z`: the five programs ended long ago. A signal has nothing to end, because no program is left. What remains is the exit status that their parent has not collected, and all five have the same parent. When you end it, PID 1 (or a subreaper) adopts the entries and collects them at once.

On a real service you would restart that worker and report the bug: its code starts children and never calls `wait()`.
</details>

**Check:** the first number must be 0 and the second 2.

```bash
ps -eo comm | awk '$1 == "true"' | wc -l
pgrep -c -f "^/usr/bin/python3 $LAB/worker-"
```

If entries are left, you have not ended their parent yet. If fewer than two workers run, you ended a healthy one; the setup starts all three again. When both numbers are right, stop the other workers:

```bash
pkill -f "^/usr/bin/python3 $LAB/worker-"
```

### Task 3: Turn a Command into a Service

Your colleague ran this command by hand after every reboot:

```text
python3 -m http.server 18081 --bind 127.0.0.1 --directory /srv/kubedojo-lab-1.2/site
```

**Goal:** Create the page `site/index.html` with the text `it works`, and write a unit `lab-web.service` for the command. The service must

- run without root rights,
- start at every boot,
- come back after a crash,
- and stay down when an administrator ends it with SIGTERM.

Predict before you test: which values of `Restart=` satisfy the last two points?

<details>
<summary>Hint</summary>

Start from the `kubedojo-hello` service. `ExecStart=` needs an absolute path to the program. The table in "Restart Rules" answers the prediction. "It runs now" and "it starts at boot" are two different questions.
</details>

<details>
<summary>Solution</summary>

```bash
mkdir -p site
echo "it works" > site/index.html

sudo tee /etc/systemd/system/lab-web.service <<EOF
[Unit]
Description=Lab web server

[Service]
Type=exec
ExecStart=/usr/bin/python3 -m http.server 18081 --bind 127.0.0.1 --directory $LAB/site
Restart=on-failure
RestartSec=1
DynamicUser=yes

[Install]
WantedBy=multi-user.target
EOF

systemd-analyze verify /etc/systemd/system/lab-web.service
sudo systemctl daemon-reload
sudo systemctl enable --now lab-web
```

The unquoted `EOF` lets the shell replace `$LAB` before it writes the unit. When reviewing `verify` output, look for diagnostics about `lab-web.service`. A `CPUAccounting=` warning from an `xfsprogs` unit belongs to that unit.

`on-failure` satisfies both points: SIGKILL counts as a failure, and SIGTERM counts as a clean end. With `always`, the service would come back after SIGTERM as well. With `no`, it would not come back at all.
</details>

**Check:** all five lines must say `ok`.

```bash
sudo systemctl start lab-web
curl -s --retry 5 --retry-connrefused http://127.0.0.1:18081/ | grep -q "it works" && echo "ok: it answers"
[ "$(systemctl is-enabled lab-web)" = enabled ] && echo "ok: it starts at boot"
OLD=$(systemctl show -P MainPID lab-web)
WHO=$(ps -o user= -p "$OLD")
[ -n "$WHO" ] && [ "$WHO" != root ] && echo "ok: it runs as $WHO"
sudo systemctl kill --signal=SIGKILL lab-web
for i in $(seq 15); do sleep 1; NEW=$(systemctl show -P MainPID lab-web); [ "$NEW" -gt 0 ] && break; done
[ "$NEW" -gt 0 ] && [ "$NEW" != "$OLD" ] && echo "ok: it came back after a crash"
sudo systemctl kill --signal=SIGTERM lab-web
sleep 3
[ "$(systemctl is-active lab-web)" = inactive ] && echo "ok: it stays down after SIGTERM"
```

A missing line names the property to look at. Without `it answers`, read `sudo journalctl -u lab-web -n 20`; `Address already in use` means that another program has the port. If the lines about the crash or SIGTERM are missing, compare `systemctl show -p Restart lab-web` with your file. If the two differ, `daemon-reload` is missing. The check waits 15 seconds for the restart, so a much longer `RestartSec=` fails it too.

### Task 4: Three Services That Fail

Three services are installed. None of them works, and the setup decides at random what is wrong with which one.

<details>
<summary>Setup: copy it without studying it, because it contains the faults</summary>

```bash
cat > report.py <<'EOF'
import socket
import sys
import time

server = socket.create_server(("127.0.0.1", int(sys.argv[1])))
print("ready", flush=True)
time.sleep(7200)
EOF
rm -rf "$LAB/data"
set -- $(shuf -e 1 2 3)
number=18082
for s in lab-red lab-green lab-blue; do
  sudo systemctl stop $s 2> /dev/null
  sudo rm -rf /etc/systemd/system/$s.service.d
  user=www-data dir=/tmp port=$number
  case $1 in
    1) user=labreports ;;
    2) dir=$LAB/data ;;
    3) port=82 ;;
  esac
  sudo tee /etc/systemd/system/$s.service > /dev/null <<EOF
[Unit]
Description=$s

[Service]
Type=exec
User=$user
WorkingDirectory=$dir
ExecStart=/usr/bin/python3 $LAB/report.py $port
EOF
  number=$((number + 1))
  shift
done
sudo systemctl daemon-reload
for s in lab-red lab-green lab-blue; do sudo systemctl start $s 2> /dev/null || true; done
sleep 1
```
</details>

See the symptom. It must say `failed` three times:

```bash
for s in lab-red lab-green lab-blue; do echo "$s: $(systemctl is-active $s)"; done
```

**Goal:** For each service, write down three things before you open its unit file: the exit status, whether systemd or the program reported the fault, and the sentence in the journal that names the cause. Then repair each service with the smallest change, and get all three to `active`. None may run as root.

<details>
<summary>Hint 1: where the evidence is</summary>

Use the order of the section "Read a Failed Start": first how the process ended, then the first message about it. `systemctl show -P ExecMainStatus NAME` prints the number, and `sudo journalctl -u NAME` has the sentence.
</details>

<details>
<summary>Hint 2: how to change a unit</summary>

A drop-in changes one line: `sudo systemctl edit NAME`, or a file in `/etc/systemd/system/NAME.service.d/` and then `sudo systemctl daemon-reload`. To replace `ExecStart=`, clear it first with an empty `ExecStart=`. Not every repair needs a change of the unit.
</details>

<details>
<summary>Solution</summary>

```bash
for s in lab-red lab-green lab-blue; do
  echo "== $s: $(systemctl show -P ExecMainStatus $s)"
  sudo journalctl -u $s -n 14 --no-pager -o cat | grep -Ei 'failed|error|denied' | sort -u
done
```

Your order differs, but you find these three:

| Exit status | Message | Who reports it | Repair |
|---|---|---|---|
| `217/USER` | `Failed to determine user credentials`; on Ubuntu 26.04 `Failed to determine credentials for user 'labreports'` | systemd, before it executes the program | Name a user that exists, or create this one |
| `200/CHDIR` | `Changing to the requested working directory failed` | systemd, before it executes the program | Create the directory, or correct the path |
| `1/FAILURE` | `PermissionError: [Errno 13] Permission denied` | The program, when it opens its port | Use a port of 1024 or higher |

In the first two cases the program never ran, so its own log would be empty. In the third case the unit is correct in systemd's eyes, and only the output of the program tells you what is wrong. These commands apply the repair that the evidence asks for:

```bash
for s in lab-red lab-green lab-blue; do
  dropin=/etc/systemd/system/$s.service.d
  case $(systemctl show -P ExecMainStatus $s) in
    217) sudo mkdir -p $dropin
         printf '[Service]\nUser=www-data\n' | sudo tee $dropin/fix.conf ;;
    200) mkdir -p "$LAB/data" ;;
    1)   sudo mkdir -p $dropin
         printf '[Service]\nExecStart=\nExecStart=/usr/bin/python3 %s/report.py 18085\n' "$LAB" | sudo tee $dropin/fix.conf ;;
  esac
done
sudo systemctl daemon-reload
for s in lab-red lab-green lab-blue; do sudo systemctl restart $s; done
```
</details>

**Check:** each line must say `active`, and none may name `root`.

```bash
sleep 2
for s in lab-red lab-green lab-blue; do
  echo "$s: $(systemctl is-active $s) as $(ps -o user= -p "$(systemctl show -P MainPID $s)" 2>/dev/null)"
done
```

If one says `failed`, ask for its exit status again. The old number means that your change did not arrive: `systemctl cat NAME` shows the unit with all drop-ins, and `daemon-reload` makes systemd read it. A new number is a new fault with its own message.

### Task 5: It Works on the Second Try

`lab-app` needs a table in a database, and `lab-migrate` creates the tables. After every boot `lab-app` is dead. When somebody starts it again by hand, it works. The developers call it "a random failure".

<details>
<summary>Setup: copy it without studying it, because it contains the fault</summary>

```bash
sudo systemctl stop lab-app lab-migrate 2> /dev/null || true
sudo rm -rf /etc/systemd/system/lab-app.service.d /etc/systemd/system/lab-migrate.service.d
mkdir -p "$LAB/db"
rm -f "$LAB/db/orders"
sudo tee /etc/systemd/system/lab-migrate.service > /dev/null <<EOF
[Unit]
Description=Lab database migration

[Service]
User=$(id -un)
ExecStart=/bin/bash -c 'echo "creating tables"; sleep 3; touch $LAB/db/orders; echo "tables are ready"'
EOF
sudo tee /etc/systemd/system/lab-app.service > /dev/null <<EOF
[Unit]
Description=Lab application
Wants=lab-migrate.service

[Service]
User=$(id -un)
ExecStart=/bin/bash -c 'test -e $LAB/db/orders || { echo "error: no table orders"; exit 1; }; echo serving; exec sleep 7200'
EOF
sudo systemctl daemon-reload
```
</details>

See the symptom. The first start stands for the boot:

```bash
sudo systemctl start lab-app; sleep 5
echo "first start:  $(systemctl is-active lab-app)"
sudo systemctl start lab-app; sleep 1
echo "second start: $(systemctl is-active lab-app)"
```

You see `failed` and then `active`.

**Goal:** Show with timestamps from the journal that the failure is not random. Then change the two units so that

- the first start works,
- `lab-app` is never started when `lab-migrate` fails,
- and a restart of `lab-app` does not run `lab-migrate` again.

Do not change the commands in `ExecStart=`, and do not add a `sleep` anywhere.

<details>
<summary>Hint 1: evidence</summary>

Read both logs as one: `sudo journalctl -u lab-migrate -u lab-app -o short-precise`. Mark the line where the application gives up and the line where its table exists.
</details>

<details>
<summary>Hint 2: repair</summary>

Answer three questions with the sections "Anatomy of a Unit File" and "Service Types". At which moment does `lab-migrate` count as started? Does `lab-app` wait for that moment? What does `lab-app` do if the moment never comes?
</details>

<details>
<summary>Solution</summary>

```bash
sudo journalctl -u lab-migrate -u lab-app -o short-precise --no-pager | grep -E 'Started|creating|error|ready|serving'

sudo mkdir -p /etc/systemd/system/lab-migrate.service.d /etc/systemd/system/lab-app.service.d
sudo tee /etc/systemd/system/lab-migrate.service.d/order.conf <<'EOF'
[Service]
Type=oneshot
RemainAfterExit=yes
EOF
sudo tee /etc/systemd/system/lab-app.service.d/order.conf <<'EOF'
[Unit]
Requires=lab-migrate.service
After=lab-migrate.service
EOF
sudo systemctl daemon-reload
```

The application gives up about three seconds before `tables are ready`. `Wants=` started both units at the same time. On the second start the table from the first run was already there, and that is the whole secret of the "random" success.

Four lines repair it. `Type=oneshot` makes "started" mean "finished". `After=` makes the application wait for that. `Requires=` together with `After=` stops the start if the migration fails. `RemainAfterExit=yes` keeps the migration `active` after its script has ended; without it, every restart of the application would run the migration again.
</details>

**Check:** start from an empty database. The start must take about three seconds, and the application must be `active`. After the restart, the migration must have run only once.

```bash
FAIL=/etc/systemd/system/lab-migrate.service.d/zz-fail.conf
sudo rm -f $FAIL
sudo systemctl daemon-reload
sudo systemctl stop lab-app lab-migrate
rm -f "$LAB/db/orders"
SINCE=$(date +%s)
time sudo systemctl start lab-app
echo "after a clean start: $(systemctl is-active lab-app)"
sudo systemctl restart lab-app
echo "migrations: $(sudo journalctl -u lab-migrate --since "@$SINCE" -o cat | grep -c 'creating tables')"
```

Now make the migration fail. The table still exists, so the application could run, but it must not be started:

```bash
sudo systemctl stop lab-app lab-migrate
sudo mkdir -p "$(dirname $FAIL)"
printf '[Service]\nExecStart=\nExecStart=/bin/false\n' | sudo tee $FAIL > /dev/null
sudo systemctl daemon-reload
sudo systemctl start lab-app || echo "refused, as it should be"
echo "after a failed migration: $(systemctl is-active lab-app)"
sudo rm $FAIL
sudo systemctl daemon-reload
```

The last answer must be `inactive`. If the first start takes no time, the migration still counts as started too early: look at its `Type=`. If the application runs after the failed migration, `Requires=` or `After=` is missing: `systemctl show -p Requires,After lab-app` shows what systemd uses.

### Task 6: Four Machines That You Cannot Log In To

You cannot run this task on a machine that you still need, so it uses reports. The four situations are invented. The console messages of A and C are the ones that such machines print.

```text
A  Ubuntu 24.04, console:
     [ TIME ] Timed out waiting for device dev-disk-by\x2duuid-0badc0de...
     [DEPEND] Dependency failed for data.mount - /data.
     [DEPEND] Dependency failed for local-fs.target - Local File Systems.
     You are in emergency mode. [...]
     Press Enter for maintenance

B  RHEL 9, report from its users:
     The website on this machine works. Nobody knows the root password,
     and no account may use sudo. SELinux is enforcing.

C  Ubuntu 24.04, console:
     ALERT!  UUID=5d1c2f0a-... does not exist.  Dropping to a shell!
     (initramfs) cat /proc/cmdline
     BOOT_IMAGE=/vmlinuz-6.8.0-155-generic root=UUID=07e26f15-... ro quiet root=UUID=5d1c2f0a-...
     (initramfs) blkid
     /dev/vda1: LABEL="cloudimg-rootfs" UUID="07e26f15-..." TYPE="ext4"

D  Ubuntu 26.04, report from a colleague:
     The login prompt appears. About 20 seconds later the machine restarts,
     and this repeats without end. It began after yesterday's maintenance.
     The colleague wants to boot with rd.break.
```

**Goal:** For each machine, write down the last stage that worked, the change for one boot (or "none"), the permanent repair, and what you would check before you change anything. For D, also judge the colleague's idea.

<details>
<summary>Hint 1</summary>

Ask how much of the system still works, and switch off no more than necessary. The table in "Editing Kernel Parameters for One Boot" is sorted in that way.
</details>

<details>
<summary>Hint 2</summary>

One machine already gives you a shell on the real system. On another one, the kernel received two different answers to the same question.
</details>

<details>
<summary>Solution</summary>

| Machine | Last stage that worked | For one boot | Check first | Permanent repair |
|---|---|---|---|---|
| A | systemd runs; one mount failed | None: press Enter | Compare `/etc/fstab` with `lsblk -f`. Has the disk another UUID, or is it gone? | Correct or remove the line, or add `nofail` if the machine may run without the disk; then `findmnt --verify` |
| B | Everything | `rd.break` | That you are allowed to do this, and that the console works | Remount `/sysroot`, `chroot`, `passwd root`, `touch /.autorelabel` |
| C | The `initramfs`; it looks for the wrong disk | Press **e** in the GRUB menu and delete the second `root=` | `blkid` shows that the first UUID exists and the second does not. The last `root=` wins | Find the parameter with `grep -r root= /etc/default/grub /etc/default/grub.d`, remove it, run `sudo update-grub`, and look at the `linux` line in `/boot/grub/grub.cfg` |
| D | Everything, up to the login prompt | `systemd.unit=rescue.target` | `ls -lt /etc/systemd/system` shows what is new there. Compare the end of that unit, `journalctl -b -1 -u NAME`, with the moment of the restart, `journalctl -b -1 \| grep 'will reboot'` | `systemctl disable` the unit that you found, and then repair it |

Other ways can be right too, for example `systemd.unit=emergency.target` for D. The proof is the same for all four: a normal boot without a change in the GRUB menu, after which `systemctl is-active "$(systemctl get-default)"` prints `active`.

`rd.break` on D would give you a shell, because Ubuntu 26.04 uses dracut. But it stops far too early: you would sit in a small `initramfs`, without the journal of the last boot and without a `systemctl` that manages the real system. In rescue mode both are there, and the unit that restarts the machine is not running.
</details>

**Check:** compare your answers with the table. An answer is complete if it names evidence from the report, and if your change for one boot switches off no more than it has to. If your boot parameter switches off more than the report requires, read the column "What you get" in the table of parameters again.

### Transfer

Take a program that you start by hand or with a cron job, on your own machine or at work. Write down what should happen when it crashes, when it ends without an error, when a program that it needs is missing, and when the machine boots. Then write a unit that says the same, and a test for each of the four statements. How would you test the same four statements if the program ran in a container? Who would restart it there, and who would receive the SIGTERM?

### Clean Up

These commands remove the six services and the lab directory. The setup made sure that none of these names existed before, so as long as the directory exists, they belong to this exercise. The directory goes last. If something interrupts you, run the block again, in a new terminal too:

```bash
LAB=/srv/kubedojo-lab-1.2
UNITS="lab-web.service lab-red.service lab-green.service lab-blue.service lab-app.service lab-migrate.service"
if [ -d "$LAB" ]; then
  pkill -f "^/usr/bin/python3 $LAB/worker-"
  for u in $UNITS; do
    sudo systemctl disable --now --no-warn $u 2> /dev/null
    sudo systemctl reset-failed $u 2> /dev/null
    sudo rm -rf /etc/systemd/system/$u.d /etc/systemd/system/$u
  done
  sudo systemctl daemon-reload
  cd / && sudo rm -rf "$LAB" && echo "removed"
else
  echo "nothing to clean up"
fi
```

**Check:** the command must print `nothing left`. Otherwise it prints what is still there.

```bash
{ ls -d "$LAB" 2> /dev/null; systemctl list-units --all --no-legend $UNITS; systemctl list-unit-files --no-legend $UNITS; } | grep . || echo "nothing left"
```

The packages `python3`, `psmisc`, and `curl` stay, if they were not installed before, and so do the entries in the journal. For a complete reset, go back to your snapshot or delete the virtual machine.

### Success Criteria

- [ ] Followed the parents of your shell to PID 1, and named the unit that owns the largest process
- [ ] Proved with the state column why SIGKILL had no effect, and removed the five entries without stopping the two healthy workers
- [ ] Wrote a unit that runs without root rights, starts at boot, returns after a crash, and stays down after SIGTERM
- [ ] Named the exit status, the reporter, and the cause for three broken services, and got all three to `active`
- [ ] Showed with timestamps why `lab-app` failed on its first start, and proved that it does not start after a failed migration
- [ ] Chose the smallest change for one boot for each of four machines, and explained it with the last stage that worked
- [ ] Removed all units and files of the exercise

## Sources

- [`signal(7)`](https://man7.org/linux/man-pages/man7/signal.7.html) and [`kill(2)`](https://man7.org/linux/man-pages/man2/kill.2.html)
- [`wait(2)`: zombies and adoption](https://man7.org/linux/man-pages/man2/wait.2.html)
- [`PR_SET_CHILD_SUBREAPER(2const)`](https://man7.org/linux/man-pages/man2/PR_SET_CHILD_SUBREAPER.2const.html)
- [`pid_namespaces(7)`: signals to PID 1](https://man7.org/linux/man-pages/man7/pid_namespaces.7.html)
- [`proc_pid_stat(5)`: process states](https://man7.org/linux/man-pages/man5/proc_pid_stat.5.html)
- [`proc_sys_kernel(5)`: `pid_max`](https://man7.org/linux/man-pages/man5/proc_sys_kernel.5.html)
- [`ps(1)`](https://man7.org/linux/man-pages/man1/ps.1.html) and [`proc_loadavg(5)`](https://man7.org/linux/man-pages/man5/proc_loadavg.5.html)
- [`systemd.unit(5)`](https://man7.org/linux/man-pages/man5/systemd.unit.5.html), [`systemd.service(5)`](https://man7.org/linux/man-pages/man5/systemd.service.5.html), and [`systemd.syntax(7)`](https://man7.org/linux/man-pages/man7/systemd.syntax.7.html)
- [`systemd.exec(5)`: users, sandboxing, exit statuses](https://man7.org/linux/man-pages/man5/systemd.exec.5.html), [`systemd.kill(5)`](https://man7.org/linux/man-pages/man5/systemd.kill.5.html), and [`systemd.resource-control(5)`](https://man7.org/linux/man-pages/man5/systemd.resource-control.5.html)
- [`systemd.special(7)`: rescue, emergency, and network targets](https://man7.org/linux/man-pages/man7/systemd.special.7.html)
- [`systemctl(1)`](https://man7.org/linux/man-pages/man1/systemctl.1.html), [`journalctl(1)`](https://man7.org/linux/man-pages/man1/journalctl.1.html), and [`systemd-analyze(1)`](https://man7.org/linux/man-pages/man1/systemd-analyze.1.html)
- [`kernel-command-line(7)`](https://man7.org/linux/man-pages/man7/kernel-command-line.7.html) and [`dracut.cmdline(7)`: `rd.break`](https://man7.org/linux/man-pages/man7/dracut.cmdline.7.html)
- [Ubuntu: `initramfs-tools(7)`: `break=`](https://manpages.ubuntu.com/manpages/noble/en/man7/initramfs-tools.7.html)
- [Ubuntu: `update-grub(8)`](https://manpages.ubuntu.com/manpages/noble/en/man8/update-grub.8.html)
- [Red Hat: Configuring kernel command-line parameters](https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/9/html/managing_monitoring_and_updating_the_kernel/configuring-kernel-command-line-parameters_managing-monitoring-and-updating-the-kernel)
- [Red Hat: Reinstalling GRUB](https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/9/html/managing_monitoring_and_updating_the_kernel/assembly_reinstalling-grub_assembly_managing-kernel-command-line-parameters-with-uki)
- [Red Hat: Resetting the root password](https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/9/html/configuring_basic_system_settings/managing-users-and-groups_configuring-basic-system-settings)
- [Kubernetes: Pod lifecycle and termination](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-termination)

## Next Module

[Module 1.3: Filesystem Hierarchy](../module-1.3-filesystem-hierarchy/) shows where Linux puts configuration, runtime state, logs, virtual filesystems, and the `/proc` data that makes process diagnosis possible.
