---
citations_verified: true
title: "Module 2.1: Linux Namespaces"
slug: linux/foundations/container-primitives/module-2.1-namespaces
sidebar:
  order: 2
lab:
  id: "linux-2.1-namespaces"
  url: "https://killercoda.com/kubedojo/scenario/linux-2.1-namespaces"
  duration: "40 min"
  difficulty: "intermediate"
  environment: "ubuntu"
revision_pending: false
---
> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 120–150 minutes (long-form read + hands-on exercise)
>
> **Prerequisites**: See [Prerequisites](#prerequisites) below

## Prerequisites

You should be able to read `ps` output, use `sudo`, and explain the words interface, address, route, and port. Read these two modules first:

- [Module 1.1: Kernel & Architecture](/linux/foundations/system-essentials/module-1.1-kernel-architecture/), because namespaces are a feature of the kernel. Docker and Kubernetes use them.
- [Module 1.2: Processes & systemd](/linux/foundations/system-essentials/module-1.2-processes-systemd/), because this module looks at namespaces through processes.

**Lesson advice.** Use a Linux machine that you may break and rebuild, such as a virtual machine with Ubuntu 24.04 LTS. Do not use a production node or a shared machine.

You need `sudo` rights. You do not need a Kubernetes cluster: the YAML examples are for reading, and you can apply them if you have one. One optional worked example uses Docker.

## Learning Outcomes

After this module, you will be able to:

- **Debug** container isolation problems by comparing namespace identities in `/proc/<pid>/ns` and choosing the boundary that can explain the symptom.
- **Create** isolated PID, mount, UTS, IPC, network, and user environments with `unshare` and `ip netns`, and verify each one from inside and outside.
- **Compare** host, container, and Kubernetes Pod namespace layouts, and explain which resources are shared and which stay private.
- **Evaluate** when `hostNetwork`, `hostPID`, a shared process namespace, or a user namespace helps an operation, and when it weakens isolation.
- **Design** a troubleshooting workflow for a minimal container image that enters only the namespaces you need and does not change the workload.

## Why This Module Matters

**Hypothetical scenario:** After a routine rollout, an application container is `Running`, but it cannot connect to its database. The image is minimal: no `ip`, no `ping`, no shell. An engineer tests the connection on the node, and it works there. A second engineer reads the application log and finds only timeouts. Both results are true, and neither explains the fault. The node and the container do not use the same network stack, so a test on the node says little about the container.

The useful question is not "does the node have networking?" but "what does this process see as its network?" [A container is a process on a host](https://docs.docker.com/engine/containers/run/) with a filesystem, a network, and a process tree of its own. Namespaces give it these separate views. In Kubernetes, the containers of one [Pod](https://v1-35.docs.kubernetes.io/docs/concepts/workloads/pods/) share some of them.

**Lesson advice.** Do not memorize the namespace types. Learn to map a symptom to the boundary that can explain it, to look through that boundary without disturbing the workload, and to name the protection that is lost when somebody removes it.

## What Namespaces Change

A [namespace](https://man7.org/linux/man-pages/man7/namespaces.7.html) wraps a global resource of the kernel, so that the processes inside it appear to have their own instance of that resource. Such a resource can be the hostname, the process IDs, the list of mounts, the network stack, or the user IDs.

A namespace is not a virtual machine. [A virtual machine has a kernel of its own](https://docs.docker.com/get-started/docker-concepts/the-basics/what-is-a-container/). A process in a container uses the kernel of the host and has a separate view of selected resources. Think of one kernel with several windows: two processes on the same host can look through different windows at process IDs, routes, mounts, or hostnames. The picture has a limit: a process looks through one window for each type of namespace, not through one window for everything.

```mermaid
flowchart TD
    subgraph Host["Same Linux kernel on one host"]
        Kernel["Kernel manages global resources"]
        subgraph ProcessA["Process A namespace views"]
            A1["PID view: only its tree"]
            A2["Network view: eth0 and its routes"]
            A3["Mount view: container root filesystem"]
        end
        subgraph ProcessB["Process B namespace views"]
            B1["PID view: different tree"]
            B2["Network view: different eth0 and routes"]
            B3["Mount view: different root filesystem"]
        end
        Kernel --> A1
        Kernel --> A2
        Kernel --> A3
        Kernel --> B1
        Kernel --> B2
        Kernel --> B3
    end
```

So a boundary answers a practical question: would two processes see the same thing if they ran the same command? If they share a network namespace, `ip addr` describes the same interfaces for both. If they are in different mount namespaces, the path `/etc/passwd` can lead to two different files.

> **Pause and predict:** An application in a container resolves DNS names, but its connection to `127.0.0.1:5432` is refused. A database listens on `127.0.0.1:5432` on the node. Which boundary explains this, and why is the address a clue?

<details>
<summary>Check your prediction</summary>

The network namespace. `127.0.0.1` means "this network namespace", not "this physical machine". The container has a loopback interface of its own, and nothing listens there on port 5432, so the connection is refused. The application needs an address that leads out of its namespace, such as the address of the database host. The database must also listen on an address that the container can reach.
</details>

The kernel shows the memberships of a process as [symbolic links in `/proc/<pid>/ns`](https://man7.org/linux/man-pages/man7/namespaces.7.html). The target of a link contains the type and an inode number, for example `net:[4026531833]`. If the links of two processes have the same target, both are in the same namespace of that type.

**Lesson advice.** Compare these numbers, and do not memorize them.

| Namespace | What it isolates | Symptom it can explain | How to look at it |
|-----------|------------------|------------------------|-------------------|
| Mount (`mnt`) | The list of mounts, and so the visible file tree | A file exists in one container but not in another | `findmnt`, `ls` |
| UTS (`uts`) | Hostname and NIS domain name | Logs show another name than the node's | `hostname` |
| IPC (`ipc`) | System V IPC objects and POSIX message queues | Two processes do not find a common System V semaphore or segment | `ipcs` |
| PID (`pid`) | Process ID numbers and process visibility | The application is PID 1 and ignores a termination signal | `ps`, `NSpid` in `/proc/<pid>/status` |
| Network (`net`) | Interfaces, addresses, routes, firewall rules, port numbers | A port answers in one container but not from the node | `ip addr`, `ip route`, `ss` |
| User (`user`) | User IDs, group IDs, and capabilities | Root in a container may not read a root-owned file | `id`, `/proc/<pid>/uid_map` |
| Cgroup (`cgroup`) | The visible root of the cgroup tree | A process sees a shortened cgroup path | `/proc/<pid>/cgroup` |
| Time (`time`) | Offsets of the monotonic and boot-time clocks | A process sees another uptime than the host | `/proc/<pid>/timens_offsets` |

Namespaces change what a process can see. [Other mechanisms](https://v1-35.docs.kubernetes.io/docs/concepts/security/linux-kernel-security-constraints/) limit what it may do: capabilities, seccomp, and security modules such as AppArmor and SELinux. Cgroups limit what it may use. So a private view alone does not make a process harmless.

## Inspecting Namespace Membership

You can compare two processes without entering a namespace and without tools in the container image. You need the host PID of the target and permission to read its `/proc` entry. Start with your own shell. `$$` is its process ID:

```bash
ls -l /proc/$$/ns
```

The two links that end in `_for_children` name the namespaces for new child processes. The others name the namespaces of the shell itself.

Now compare your shell with PID 1 of the machine. On Ubuntu this is `systemd`:

```bash
target_pid=1

for ns in cgroup ipc mnt net pid time user uts; do
  mine=$(readlink "/proc/$$/ns/$ns") || break
  target=$(sudo readlink "/proc/$target_pid/ns/$ns") || break
  if [ "$mine" = "$target" ]; then
    printf '%-7s shared     %s\n' "$ns" "$mine"
  else
    printf '%-7s different  mine=%s target=%s\n' "$ns" "$mine" "$target"
  fi
done
```

In an ordinary shell on your virtual machine, expect `shared` on every line, because [a new process stays in the namespaces of its parent](https://man7.org/linux/man-pages/man2/clone.2.html) unless a new one is requested. In a container, or in a service [with a private `/tmp`](https://man7.org/linux/man-pages/man5/systemd.exec.5.html), some lines differ. The loop uses `sudo`, because [a normal user may not read these links for a process of another user](https://man7.org/linux/man-pages/man2/ptrace.2.html).

`lsns` gives the overview. It lists the namespaces that processes use. `NPROCS` is the number of processes in a namespace, and `PID` is the lowest PID among them. [Without `sudo` the list may be incomplete](https://man7.org/linux/man-pages/man8/lsns.8.html):

```bash
sudo lsns
sudo lsns -t net
```

**Lesson advice.** Compare first, enter second. If the links of the relevant type match, the namespace does not cause the difference, so look at routes, permissions, or configuration instead. If they differ, you know which window to look through.

## PID Namespaces: Process Trees and PID 1

Without a PID namespace of its own, a process belongs to the tree of the host, as in this example:

```mermaid
flowchart LR
    systemd["PID 1 on host: systemd"] --> sshd["PID 108: sshd"]
    systemd --> runtime["PID 320: container runtime"]
    systemd --> app["PID 850: application process"]
    app --> worker["PID 851: worker child"]
```

In a new PID namespace, [the first process gets PID 1](https://man7.org/linux/man-pages/man7/pid_namespaces.7.html). The host sees the same process under another number. Both numbers are correct, each in its own view. The numbers in the diagram are examples:

```mermaid
flowchart LR
    subgraph HostView["Host PID namespace"]
        hostInit["PID 1: systemd"] --> hostRuntime["PID 320: container runtime"]
        hostRuntime --> hostApp["PID 850: app process"]
        hostApp --> hostWorker["PID 851: worker child"]
    end
    subgraph ContainerView["Container PID namespace"]
        contApp["PID 1: app process"] --> contWorker["PID 2: worker child"]
    end
```

> **Pause and predict:** A colleague says: "This container is not isolated. I can see its process with `ps` on the host." Is that proof? What would you compare?

<details>
<summary>Check your prediction</summary>

It is no proof. PID namespaces are nested, and a process is [visible in its own PID namespace and in every ancestor](https://man7.org/linux/man-pages/man7/pid_namespaces.7.html) up to the first one. The host therefore sees container processes in any case. Compare `/proc/<host-pid>/ns/pid` with `/proc/1/ns/pid`. If the targets differ, the container has a PID namespace of its own, and from inside it cannot see the processes of the host.
</details>

[`unshare`](https://man7.org/linux/man-pages/man1/unshare.1.html) starts a program in new namespaces. Run it twice and compare:

```bash
sudo unshare --pid --fork ps -ef | tail -n 3
sudo unshare --pid --fork --mount-proc ps -ef
```

The first command prints processes of the host, although `ps` runs in a new PID namespace. The second prints one process: `ps` itself, with PID 1. `ps` [reads files in `/proc`](https://man7.org/linux/man-pages/man1/ps.1.html), and a `/proc` mount shows [the PID namespace of the process that mounted it](https://man7.org/linux/man-pages/man7/pid_namespaces.7.html). `--mount-proc` mounts a fresh one. It does so in a new mount namespace, so the `/proc` of the host stays as it is. `--fork` is needed because the new namespace applies to the children of `unshare` and not to `unshare` itself.

**Lesson advice.** Remember this example when a tool surprises you. A tool has namespaces of its own, and the files it reads belong to a view as well. If the two do not match, the output can be correct and still mislead you.

### Why PID 1 Is Special

PID 1 has a special role in its namespace:

- [It becomes the parent of orphaned processes](https://man7.org/linux/man-pages/man7/pid_namespaces.7.html), unless a nearer ancestor has registered for this. When such a process ends, its parent has to collect the exit status. Until then it [stays as a zombie](https://man7.org/linux/man-pages/man2/wait.2.html).
- When it ends, [the kernel kills every other process in the namespace](https://man7.org/linux/man-pages/man7/pid_namespaces.7.html).
- It receives only signals for which it has installed a handler. This holds for signals from its own namespace and from outside. The exceptions are `SIGKILL` and `SIGSTOP` from an ancestor namespace.

The last point can cause a fault. In an ordinary process without a handler, [the default action of `SIGTERM` ends the program](https://man7.org/linux/man-pages/man7/signal.7.html). As PID 1, the same program does not receive the signal. When Kubernetes stops a Pod, the runtime [sends TERM to the main process of each container](https://v1-35.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-termination), or the signal that the image names with `STOPSIGNAL`. After the grace period, which is 30 seconds by default, `SIGKILL` follows. So a PID 1 without a handler runs on until then, and has no chance to clean up. To see whether a program catches `SIGTERM`, read the line `SigCgt` in `/proc/<pid>/status`. It is [a hexadecimal mask of the caught signals](https://man7.org/linux/man-pages/man5/proc_pid_status.5.html). The lowest bit stands for signal 1, so `SIGTERM`, signal 15, has the value `0x4000`. For a mask `0000000000000002`, `echo $((0x0000000000000002 & 0x4000))` prints `0`: this program does not catch `SIGTERM`.

There are two repairs. One is a handler in the program. The other is a small init process that forwards signals and collects zombies: [`docker run --init`](https://docs.docker.com/reference/cli/docker/container/run/#init) adds one that is based on `tini`.

## Network Namespaces: Interfaces, Routes, and Port Space

A [network namespace](https://man7.org/linux/man-pages/man7/network_namespaces.7.html) has its own interfaces, addresses, routing tables, firewall rules, and port numbers. Two processes can both listen on TCP port 80 if they are in different network namespaces.

A new network namespace has a loopback interface that is down. It does not have the network cards of the host, and its main routing table is empty. Something has to add a connection. Kubernetes uses plugins of the Container Network Interface (CNI) for this. The [`bridge` plugin](https://github.com/containernetworking/cni.dev/blob/main/content/plugins/current/main/bridge.md), for example, uses a pair of virtual Ethernet interfaces (`veth`). One end is in the container, and the other end is connected to a bridge on the host:

```mermaid
flowchart TD
    subgraph Host["Host network namespace"]
        Bridge["bridge or CNI device"]
        HostVethA["veth host end A"]
        HostVethB["veth host end B"]
        Bridge --- HostVethA
        Bridge --- HostVethB
    end
    subgraph ContainerA["Container A network namespace"]
        EthA["eth0: address for app A"]
        LoA["lo: container A loopback"]
    end
    subgraph ContainerB["Container B network namespace"]
        EthB["eth0: address for app B"]
        LoB["lo: container B loopback"]
    end
    HostVethA --- EthA
    HostVethB --- EthB
```

You build such a connection yourself in [Module 3.3](/linux/foundations/networking/module-3.3-network-namespaces/). Here you only need the unconnected namespace. `unshare --net` makes one that disappears with its process:

```bash
sudo unshare --net sh -c 'ip -brief address && ip link set lo up && ip -brief address && ip route'
```

The first output shows `lo` as `DOWN` and without an address. After it is switched on, it has `127.0.0.1`. The last command prints nothing. By default `ip route` shows only the [`main` table](https://man7.org/linux/man-pages/man8/ip-route.8.html). The kernel keeps the routes for local addresses in another table, `local`. So the empty `main` table does not mean that there are no routes at all. Here it means that no route leads out of the namespace.

`ip netns add` creates a namespace with a name. The name is a mount point below `/run/netns`. It keeps the namespace alive without a process. [`ip netns delete` removes the name](https://man7.org/linux/man-pages/man8/ip-netns.8.html), and the namespace itself is freed when its last user is gone. In the exercise you will see the difference.

> **Pause and predict:** In Kubernetes, the containers of one Pod share a network namespace. By default, two Pods have two. Two web servers both want to listen on `0.0.0.0:8080`. When does this work: in two containers of one Pod, or in two Pods on one node?

<details>
<summary>Check your prediction</summary>

In two Pods. By default, each Pod has its own network namespace and its own port numbers. The containers of one Pod share a network namespace, so the second server normally fails with `Address already in use`. Because of the same sharing, they can reach each other on `localhost`.
</details>

This is why a test from the node can mislead you. A successful `curl` on the node shows that the node has a route, a source address, and firewall rules that fit. The container may have others.

**Lesson advice.** Run network tests from the namespace that has the fault.

## Mount Namespaces: Different Files Behind the Same Path

A [mount namespace](https://man7.org/linux/man-pages/man7/mount_namespaces.7.html) isolates the list of mounts. It copies no files. A new one starts with a copy of the list of its creator. Later changes stay on their own side, unless a mount is marked as shared, as explained below. Container runtimes use this to give each container [a root filesystem and further mounts](https://github.com/opencontainers/runtime-spec/blob/main/config.md) such as `/proc` and volumes.

```mermaid
flowchart LR
    subgraph HostMounts["Host mount namespace"]
        HostRoot["/ host root filesystem"] --> HostEtc["/etc/passwd host file"]
        HostRoot --> HostVar["/var host data"]
        HostRoot --> HostProc["/proc host process view"]
    end
    subgraph ContainerMounts["Container mount namespace"]
        ContRoot["/ image plus writable layer"] --> ContEtc["/etc/passwd image file"]
        ContRoot --> ContWork["/work app directory"]
        ContRoot --> ContProc["/proc matched to container view"]
    end
```

A tmpfs is a filesystem in memory. Watch one that exists for a single process only:

```bash
sudo unshare --mount sh -c 'mount -t tmpfs tmpfs /mnt && findmnt /mnt'
findmnt /mnt || echo "the host has no mount on /mnt"
```

Only the first command shows the tmpfs. Two limits matter in practice.

**A private list of mounts does not protect what you mount into it.** If a runtime mounts the Docker socket `/var/run/docker.sock` into a container, [a process there that may use the socket controls the Docker daemon](https://docs.docker.com/reference/cli/docker/container/run/#volume). By default, [this daemon has root rights](https://docs.docker.com/engine/security/#docker-daemon-attack-surface).

**Mounts can propagate between namespaces.** At startup, `systemd` marks all mounts as [`shared`](https://man7.org/linux/man-pages/man7/mount_namespaces.7.html). A new mount below a shared mount can then also appear in other namespaces. `unshare` switches the mounts in its new namespace to `private`, which is why the example above does not leak. Some storage drivers on Kubernetes nodes need propagation on purpose, and use the field [`mountPropagation`](https://kubernetes.io/docs/concepts/storage/volumes/#mount-propagation). This command shows the setting of a mount:

```bash
findmnt -o TARGET,PROPAGATION /
```

## UTS and IPC Namespaces: Small Boundaries

A [UTS namespace](https://man7.org/linux/man-pages/man7/uts_namespaces.7.html) isolates the hostname and the NIS domain name. This is a small boundary. But [a log message can name the host that it comes from](https://www.rfc-editor.org/rfc/rfc5424.html), so a wrong hostname can mislead you:

```bash
sudo unshare --uts sh -c 'hostname box-1 && echo "inside:  $(hostname)"'
echo "outside: $(hostname)"
```

**Lesson advice.** Write such experiments as one command, as above. If you paste several lines and the first one opens a new shell, Bash can keep the other lines and run them in your old shell after you leave the new one. A `hostname` line would then rename the host if you are root.

An [IPC namespace](https://man7.org/linux/man-pages/man7/ipc_namespaces.7.html) isolates System V shared memory, semaphores, and message queues, and also POSIX message queues. These objects are not identified by a path in the filesystem, so a mount namespace does not separate them:

```bash
sudo unshare --ipc sh -c 'ipcmk -M 4096 && echo "inside:" && ipcs -m'
echo "outside:"
ipcs -m
```

The segment appears only inside, and it disappears with the namespace. POSIX shared memory, which a program creates with `shm_open`, is different. It [lives in a tmpfs that is normally mounted on `/dev/shm`](https://man7.org/linux/man-pages/man7/shm_overview.7.html), so the mounts decide who shares it.

**Lesson advice.** If two containers must exchange shared memory, find out first which of the two kinds the program uses.

## User Namespaces: Root Inside Is Not Always Root Outside

A [user namespace](https://man7.org/linux/man-pages/man7/user_namespaces.7.html) maps user and group IDs. A process can have UID 0 inside and an ordinary UID outside. Its capabilities then count only for resources that belong to its namespace. If such a process breaks out of its container, [it does not have root rights on the host](https://kubernetes.io/docs/concepts/workloads/pods/user-namespaces/).

```mermaid
flowchart LR
    subgraph NoUserNs["Without user namespace"]
        ContRootA["Container UID 0"] --> HostRootA["Host UID 0"]
        HostRootA --> RiskA["Host-root permission risk if other controls fail"]
    end
    subgraph WithUserNs["With user namespace"]
        ContRootB["Container UID 0"] --> HostUserB["Host UID 100000 or another unprivileged ID"]
        HostUserB --> RiskB["Host permission checks use mapped ID"]
    end
```

The mapping is a small table in `/proc`:

```bash
cat /proc/self/uid_map
```

On the host it prints the numbers `0 0 4294967295`: starting at ID 0 inside, starting at ID 0 outside, for all IDs that can be used. In other words, nothing is translated. A container with the mapping `0 100000 65536` translates like this:

```mermaid
flowchart LR
    subgraph Mapping["Example user namespace mapping"]
        In0["Inside UID 0"] --> Out0["Outside UID 100000"]
        In1["Inside UID 1"] --> Out1["Outside UID 100001"]
        InApp["Inside UID 1000"] --> OutApp["Outside UID 101000"]
    end
```

By default, an ID that has no mapping appears inside as [65534](https://man7.org/linux/man-pages/man7/user_namespaces.7.html). This is the ID of [the user `nobody`](https://github.com/systemd/systemd/blob/main/docs/UIDS-GIDS.md).

**Lesson advice.** If a container shows files that belong to `nobody` for no clear reason, suspect the mapping.

User namespaces have a price. If the Docker daemon uses [`userns-remap`](https://docs.docker.com/engine/security/userns-remap/), the kernel checks access to a bind mount, a directory of the host that is mounted into the container, with the mapped ID. So the mapped user needs access to such a directory. Ubuntu 24.04 [restricts user namespaces that are created without privileges](https://docs.docker.com/engine/security/rootless/troubleshoot/). There, `unshare --user --map-root-user` without `sudo` can fail with `Operation not permitted`. That is a policy, not a broken kernel.

> **Snapshot — as of 2027-01. Verify before you rely on it.** In Kubernetes, a Pod asks for a user namespace with `hostUsers: false`. The feature is [on by default since 1.33](https://kubernetes.io/blog/2025/04/25/userns-enabled-by-default/) and [stable since 1.36](https://kubernetes.io/docs/concepts/workloads/pods/user-namespaces/). It needs a runtime that supports it, such as containerd 2.0, and in practice Linux 6.3 or later. It cannot be combined with `hostNetwork`, `hostPID`, or `hostIPC`. Kubernetes mounts volumes with an ID mapping, so files in a volume keep the owners that the container sees, and the ownership problem of `userns-remap` does not arise there. The filesystem of every volume must support such a mapping. [NFS does not](https://kubernetes.io/docs/concepts/workloads/pods/user-namespaces/#filesystem-support), and a Pod with an NFS volume does not start with `hostUsers: false`.

## Cgroup and Time Namespaces: Less Visible, Still Relevant

A [cgroup namespace](https://man7.org/linux/man-pages/man7/cgroup_namespaces.7.html) changes the cgroup paths that a process sees: they start at the cgroup of the container. It sets no limits. Cgroups do that, and [Module 2.2](/linux/foundations/container-primitives/module-2.2-cgroups/) covers them. Compare the two views:

```bash
cat /proc/self/cgroup
sudo unshare --cgroup cat /proc/self/cgroup
```

The second command prints `0::/`: the process sees its own cgroup as the root.

A [time namespace](https://man7.org/linux/man-pages/man7/time_namespaces.7.html) shifts the monotonic clock and the boot-time clock, but not the time of day. It was added so that these clocks can keep consistent values when a running container moves to another machine. It can explain a container whose uptime differs from the host's:

```bash
uptime -p
sudo unshare --time --fork --boottime 864000 uptime -p
```

The second line shows ten days more, although nothing was rebooted. `uptime -p` counts in weeks, so on a machine that was started today the line begins with `up 1 week, 3 days`.

## Worked Example: Look Inside a Container That Has No Tools

A container named `<CONTAINER_NAME>` has a network problem. Its image contains one program and nothing else: no shell, no `ip`, no `ss`. A new image would take time and would replace the process that you want to observe. Instead, you use the tools of the host inside the namespaces of the container.

Read this sequence as an example for a minimal container such as `registry.k8s.io/pause:3.10`. Its program only waits for signals. If you try it on a disposable VM with Docker, replace `<CONTAINER_NAME>` with a fresh name that does not exist yet. If [your user may not control the Docker daemon](https://docs.docker.com/engine/install/linux-postinstall/), write `sudo docker` instead of `docker`:

```bash
docker run -d --name <CONTAINER_NAME> registry.k8s.io/pause:3.10 &&
  { docker exec <CONTAINER_NAME> sh || echo "no shell in this image"; }
```

**Step 1: find the host PID.** It leads to all namespaces of the container:

```bash
PID=$(docker container inspect --format '{{.State.Pid}}' <CONTAINER_NAME>)
echo "host PID: $PID"
```

On a Kubernetes node with containerd, `sudo crictl ps` prints the container ID, and `sudo crictl inspect --output go-template --template '{{.info.pid}}' <CONTAINER_ID>` prints the PID.

**Step 2: compare.** Does the container have a network namespace of its own?

```bash
readlink /proc/$$/ns/net
sudo readlink "/proc/$PID/ns/net"
```

**Step 3: enter only what you need.** [`nsenter`](https://man7.org/linux/man-pages/man1/nsenter.1.html) runs a program in the namespaces of another process. `-t` names the process, and `-n` selects its network namespace. The mount namespace stays that of the host, so the host's `ip` and `ss` are available:

```bash
sudo nsenter -t "$PID" -n ip -brief address
sudo nsenter -t "$PID" -n ip route
sudo nsenter -t "$PID" -n ss -lntp
```

**Step 4: read other views without entering.** For mounts and processes, entering can be the wrong way. With `nsenter -m` you see the files of the container, so the programs of the host are gone, and this container has no tools. With `nsenter -p` alone, `ps` still reads the `/proc` of the host and lists the processes of the host. These two commands use files on the host side instead:

```bash
sudo findmnt --task "$PID" -o TARGET,FSTYPE | head -n 5
sudo grep NSpid "/proc/$PID/status"
```

`NSpid` shows the [number of the process in each nested PID namespace](https://man7.org/linux/man-pages/man5/proc_pid_status.5.html): first the host PID, last the PID that the process has inside.

**Step 5: conclude.** Suppose `ip route` prints no `default` line. Then the container reaches only networks for which it has another route, so look at how the runtime or the CNI plugin set up this network. If the route exists and a name does not resolve, look at `/etc/resolv.conf`. That file belongs to the mount view, and you can read it from outside with `sudo cat "/proc/$PID/root/etc/resolv.conf"`. If the server listens only on `127.0.0.1`, nobody outside this network namespace can reach it.

Remove the container when you are done:

```bash
docker rm -f <CONTAINER_NAME>
```

In a cluster where you have no access to the node, [`kubectl --context <CONTEXT> -n <NAMESPACE> debug -it <POD_NAME> --image=busybox --target=<CONTAINER_NAME>`](https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/#ephemeral-container) does something similar: it adds a temporary container with tools to the Pod. It shares the network of the Pod, and with `--target` also the process namespace of that container if the runtime supports it.

**Lesson advice.** This table says where to look first. The commands use the `PID` from Step 1:

| Symptom | First boundary | Command on the host | What it can show |
|---------|----------------|---------------------|------------------|
| Container cannot reach a dependency | Network | `sudo nsenter -t "$PID" -n ip route` | A missing route |
| A helper container (sidecar) does not find a file | Mount | `sudo findmnt --task "$PID"` | A missing volume or another mount path |
| Application ignores termination | PID | `sudo grep -E 'NSpid\|SigCgt' "/proc/$PID/status"` | The process is PID 1; the mask of caught signals |
| Unexpected hostname in logs | UTS | `sudo nsenter -t "$PID" -u hostname` | The name that the process sees |
| Shared memory segment is missing | IPC | `sudo nsenter -t "$PID" -i ipcs -m` | System V segments of this namespace |
| Root may not read a mounted file | User | `cat "/proc/$PID/uid_map"` | The host ID behind the container's UID 0 |

**Lesson advice.** Put what you learn into a lasting repair: a CNI setting, a volume in the manifest, or a signal handler in the program. If you change a namespace of the container through `nsenter`, a new container with a new namespace does not have this change.

## Kubernetes Pod Namespace Layout

A Pod is a group of one or more containers. They share some namespaces and keep others private. [All containers of a Pod share the network namespace](https://v1-35.docs.kubernetes.io/docs/concepts/workloads/pods/#pod-networking), including the IP address and the ports. They can also communicate through System V semaphores and POSIX shared memory, and they see the same hostname. [Each container has its own view of the filesystem](https://kubernetes.io/docs/concepts/storage/volumes/), and by default its own process tree.

```mermaid
flowchart TD
    subgraph Pod["One Kubernetes pod"]
        NetNs["Shared network namespace<br/>one pod IP, one loopback, one port space"]
        PodHostname["Same configured pod hostname"]
        IpcNs["Shared pod IPC namespace<br/>ordinary Linux pod"]
        subgraph AppContainer["app container"]
            AppMnt["app mount namespace<br/>app image filesystem"]
            AppPid["app PID namespace by default"]
        end
        subgraph SidecarContainer["sidecar container"]
            SideMnt["sidecar mount namespace<br/>sidecar image filesystem"]
            SidePid["sidecar PID namespace by default"]
        end
        NetNs --> AppContainer
        NetNs --> SidecarContainer
        PodHostname --> AppContainer
        PodHostname --> SidecarContainer
        IpcNs --> AppContainer
        IpcNs --> SidecarContainer
    end
```

**Files** are shared through a volume. This Pod mounts one [`emptyDir`](https://kubernetes.io/docs/tasks/access-application-cluster/communicate-containers-same-pod-shared-volume/) in both containers, at two different paths:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: shared-volume-demo
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ["sh", "-c", "while true; do date >> /var/log/app/app.log; sleep 5; done"]
    volumeMounts:
    - name: app-logs
      mountPath: /var/log/app
  - name: sidecar
    image: busybox:1.36
    command: ["sh", "-c", "tail -F /logs/app.log"]
    volumeMounts:
    - name: app-logs
      mountPath: /logs
  volumes:
  - name: app-logs
    emptyDir: {}
```

The volume gives both containers a common place, but no common start. The sidecar may start before the file exists. `tail -F` keeps trying, so a first message `can't open` is harmless if log lines follow.

**Processes** are shared only on request, with [`shareProcessNamespace: true`](https://v1-35.docs.kubernetes.io/docs/tasks/configure-pod-container/share-process-namespace/):

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: process-share-demo
spec:
  shareProcessNamespace: true
  containers:
  - name: app
    image: busybox:1.36
    command: ["sh", "-c", "sleep 3600"]
  - name: inspector
    image: busybox:1.36
    command: ["sh", "-c", "sleep 5; ps -ef; sleep 3600"]
```

The log of `inspector` then lists the process of `app` as well, if `app` has started by then. The price is less isolation inside the Pod. Containers can read each other's files through `/proc/<pid>/root` and each other's environment variables, as far as the access checks of the kernel allow. The application is also no longer PID 1, which some programs require. Seeing a process is not yet the right to signal it: for that, [the sender needs the same UID or the capability `CAP_KILL`](https://man7.org/linux/man-pages/man2/kill.2.html).

If you applied the two examples in a test cluster, remove them with `kubectl --context <CONTEXT> -n <NAMESPACE> delete pod <POD_NAME>`.

**Host namespaces** remove a boundary to the node. With `hostNetwork`, `hostPID`, or `hostIPC`, the Pod uses the network, PID, or IPC namespace of the node. The [Baseline and Restricted levels of the Pod Security Standards forbid all three](https://v1-35.docs.kubernetes.io/docs/concepts/security/pod-security-standards/#baseline). But a program that has to change the interfaces or routes of the node must work in the network namespace of the node.

**Lesson advice.** Accept a host namespace only for such a task of the node. If an application "works only with `hostNetwork`", look for the network fault behind it first.

> **Pause and predict:** A sidecar should read metrics from the main container. The team wants `hostNetwork: true`, because a test with `localhost` worked on the node. What do you recommend?

<details>
<summary>Check your prediction</summary>

**Lesson advice.** Leave the Pod as it is, and let the sidecar call `localhost:<metrics-port>`.

The two containers already share a network namespace, so nothing is missing. `hostNetwork` would add two risks: the port could collide with other programs on the node, and the Pod could reach services that listen only on the loopback interface of the node.
</details>

## Patterns & Anti-Patterns

### Pattern: Compare Before You Enter

**Lesson advice.** Read the links in `/proc/<pid>/ns` first. The comparison changes nothing and needs no tools in the image. It shows whether the two processes share the namespace. Only then run one tool in one namespace. In an incident with many people, also write down the two link targets, so that others can check them.

### Pattern: Share the Smallest Thing That Solves the Problem

**Lesson advice.** For files, share a volume. For a local connection inside a Pod, use the `localhost` that the containers already share. For process diagnostics, share the process namespace of one Pod, not `hostPID`. Write the reason next to the field in the manifest. When the reason is gone, a later reviewer can remove the field.

### Pattern: Combine Several Controls

**Lesson advice.** Do not rely on a private view alone. Drop capabilities, run as non-root, and use a user namespace where the runtime and the volumes support it.

One layer can cover a case that another one misses. A user namespace limits what a root process of the container can do on the host. It does not hide a sensitive directory that somebody mounted into the container.

### Anti-Pattern: Host Namespaces as a Repair

`hostNetwork: true` can make a failing connection succeed, because the Pod now uses the routes and the source address of the node. The original fault stays in place, and the next Pod without this field can meet it again. New faults can join it, such as port conflicts on the node.

### Anti-Pattern: `nsenter --all` as the First Step

With all namespaces you also enter the mount namespace of the container, so you use its files and no longer the tools of the host. You also cannot tell which boundary explained the symptom.

**Lesson advice.** Enter one namespace at a time.

### Anti-Pattern: Trusting a Tool Without Asking Where It Runs

`ip`, `ss`, `findmnt`, and `hostname` report the view in which they run. `ps` reports the view of the `/proc` that it reads.

**Lesson advice.** Write down with each result where it was taken: on the host, in the network namespace of container X, or through `kubectl exec`.

## Decision Framework

**Lesson advice.** Work through these questions in order.

1. **Which process has the symptom?** Find its host PID. A Pod name is not enough, because a Pod can have several processes.
2. **Which resource does the symptom concern?** A path, a port, a process, a name, an identity, or shared memory. The table in section "What Namespaces Change" leads to the type.
3. **Do the links differ?** If the failing process and the working one share the namespace of that type, the cause is elsewhere. If they differ, look at the resource from both sides.
4. **What is the smallest lasting change?** Correct the configuration that created the view. Remove a boundary only if the workload needs the resource on the other side.

**Lesson advice.** For the last question, compare the options for a Pod:

| The workload needs | Prefer | Avoid | Because |
|--------------------|--------|-------|---------|
| Files of another container | A shared volume | `shareProcessNamespace` and `/proc/<pid>/root` | The volume shares one place, not the whole filesystem |
| A port of another container in the Pod | `localhost` | `hostNetwork` | The network namespace is already shared |
| Signals to, or a view of, another container's process | `shareProcessNamespace: true` | `hostPID` | The view ends at the Pod |
| Interfaces or routes of the node | `hostNetwork` in a trusted agent | The same in an application | The task concerns the node itself |
| All processes of the node | `hostPID` in a trusted agent | `privileged` "to be safe" | A visible process is not a reason for all capabilities |
| Root inside for old software | `hostUsers: false` | Root without a user namespace | Root inside is then an ordinary user on the node |

## Did You Know?

- **Mount namespaces are the oldest type.** They [appeared in Linux 2.4.19](https://man7.org/linux/man-pages/man7/mount_namespaces.7.html), and their flag is called `CLONE_NEWNS`. The name does not say that it concerns mounts. The later flags have more specific names, such as `CLONE_NEWNET`.
- **A network namespace also separates some sockets without a port.** The names of abstract UNIX sockets have [no connection with paths in the filesystem](https://man7.org/linux/man-pages/man7/unix.7.html), and they [belong to the network namespace](https://man7.org/linux/man-pages/man7/network_namespaces.7.html). A UNIX socket with a path is found through the filesystem. So a container can use a socket of the host when the socket file is mounted into it.
- **A namespace can outlive all its processes.** An open file descriptor or a bind mount of its link [keeps it alive](https://man7.org/linux/man-pages/man7/namespaces.7.html). [`ip netns add`](https://man7.org/linux/man-pages/man8/ip-netns.8.html) creates such a mount.

## Common Mistakes

**Lesson advice.** The last column says what this lesson recommends.

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Testing on the node and reporting the result for the container | Both run on the same machine | Run the test with `nsenter` or `kubectl exec`, and note where it ran |
| Using `nsenter -p` with `ps` to see the container's processes | The option sounds right, but `ps` reads the `/proc` of the host | Read `NSpid` on the host, or enter with `-p -m` if the image has a `ps` |
| Forgetting `--fork` or `--mount-proc` with `unshare --pid` | The name suggests that one option is enough | Use all three, and check that the first process has PID 1 |
| Expecting shared files in one Pod | The containers share an IP address, so it seems that they share everything | Mount the same volume in both containers |
| Reading `lsns` without `sudo` | It prints a list and no warning | Use `sudo lsns` before you conclude that a namespace does not exist |
| Assuming that container root is always harmless, or always host root | Inside the container, both look like UID 0 | Read `uid_map`, then the capabilities and the mounts |
| Believing that a namespace is gone because its name is gone | `ip netns list` shows only namespaces with a name | Look for remaining processes with `sudo lsns -t net` |

## Quiz

<details>
<summary>During every rolling update, the old Pods of a service take exactly 30 seconds to disappear. The program is written in a language whose standard behavior is to end on <code>SIGTERM</code>, and on a developer's laptop it stops at once. What do you check, and what do you change?</summary>

The time matches the default grace period, so the runtime probably ends the program with `SIGKILL`. Check two things on the node: does `NSpid` in `/proc/<pid>/status` end in 1, and does the mask `SigCgt` in the same file show that the program catches `SIGTERM`? On the laptop, the program is an ordinary process, and the default action of the signal ends it. As PID 1 of its namespace it receives only signals for which it has a handler.

**Lesson advice.** Give the program a handler that closes its connections and exits. If you cannot change the program, start it through a small init such as `tini`. Do not just shorten the grace period: that hides the fault, and `SIGKILL` then cuts off open requests earlier.
</details>

<details>
<summary>To list the processes of a container, a colleague runs <code>sudo nsenter -t "$PID" -p ps -ef</code> on the node. The output shows <code>systemd</code>, the kubelet, and hundreds of others. The colleague reports that the container runs with <code>hostPID</code>. Is the conclusion right?</summary>

Not from this evidence. `nsenter -p` changed the PID namespace of `ps`, but not its mount namespace. `ps` reads `/proc`, and the host's `/proc` shows the processes of the host. Compare the links instead: if `/proc/$PID/ns/pid` and `/proc/1/ns/pid` have different targets, the container has its own PID namespace. `NSpid` then has at least two numbers. To see the list from inside, add `-m`, which works only if the image contains `ps`.
</details>

<details>
<summary>An application writes <code>/var/log/app/current.log</code>. A sidecar in the same Pod runs <code>tail -F</code> on the same path and reports that the file does not exist. A developer suggests <code>shareProcessNamespace: true</code>, because the sidecar could then read <code>/proc/&lt;pid&gt;/root/var/log/app/current.log</code>. What do you answer?</summary>

The suggestion can work, but it shares more than the task needs. The containers have separate root filesystems, so the same path leads to two places. The path through `/proc` needs the right permissions and a process ID that can change with a restart. As far as the permissions allow, it also opens the other files and the environment variables of the application to the sidecar.

**Lesson advice.** Mount one `emptyDir` in both containers, at the directory of the log. That shares one directory, and the manifest shows the intention.
</details>

<details>
<summary>A service in a minimal image cannot reach an upstream address. On the node, <code>curl</code> to the same address works. You have <code>sudo</code> on the node and may not restart the container. Which commands do you run, in which order, and why not <code>nsenter --all</code>?</summary>

**Lesson advice.** Find the host PID through the runtime, and compare `/proc/$PID/ns/net` with your own link. Then run `sudo nsenter -t "$PID" -n ip -brief address`, the same with `ip route`, and with `curl` to the IP address.

If the links differ, the test on the node does not show what the container can reach. With `-n`, the address, the route, and the connection come from the view that has the fault, while the programs come from the node. The file `/etc/resolv.conf` also comes from the node, so this `curl` does not test the name resolution of the container. `--all` would also switch to the mount namespace of the container, where none of these programs exist.
</details>

<details>
<summary>A Docker host runs its daemon with <code>userns-remap</code>. A container process with UID 0 may not read a file on a bind mount, although the file belongs to root on the host and has mode 600. A colleague wants to make the file world-readable. What happened, and which repairs are better?</summary>

UID 0 of the container is another UID on the host, and `/proc/<pid>/uid_map` shows which one. The kernel checks that host ID against the owner of the file. It is not root, so the access is refused, as intended. With read permission for everybody, every user on the host who can reach the path could read the file.

**Lesson advice.** If this container should read the file, give a copy of it to the mapped ID, or pass the content in another way. If the container has no business with the file, leave the refusal in place.

In Kubernetes with `hostUsers: false` you would not see this for a volume, because volumes are mounted with an ID mapping.
</details>

<details>
<summary>A monitoring agent has to report the CPU use of every process on a node and the counters of the node's network interfaces. One engineer proposes <code>privileged: true</code>, another <code>hostPID</code> and <code>hostNetwork</code>. How do you decide?</summary>

Start from the two observations. All processes of the node are visible in the PID namespace of the node, so `hostPID` serves the first one. The interfaces of the node belong to its network namespace, so `hostNetwork` serves the second one. `privileged` is a different control: [it makes the processes practically equal to root on the host](https://v1-35.docs.kubernetes.io/docs/reference/kubernetes-api/workload-resources/pod-v1/). Seeing the processes and the interfaces does not need that as such.

**Lesson advice.** Give the agent the two host namespaces. Keep it unprivileged as long as a test does not show a missing right. Run it in a namespace of the cluster whose policy allows this exception. If nobody needs the interface counters, remove `hostNetwork` again.
</details>

<details>
<summary>A team set <code>hostNetwork: true</code> under time pressure to repair a connection to a database. A week later a second Pod of the service cannot run on the same node, because port 8080 is in use. What is the lesson, and what is the plan?</summary>

The Pod uses the port numbers of the node, so two copies on one node collide. That is a direct consequence of the shared namespace. With another port, two copies on one node would collide again.

**Lesson advice.** Go back to a normal Pod network in a test environment, and reproduce the original fault there. Then examine it from the network namespace of the Pod: address, route, name resolution, and the source address that the database sees.

One possible cause is a database that accepts only the addresses of the nodes: with `hostNetwork`, the Pod uses an address of the node. Then the repair belongs in the access rules of the database.
</details>

<details>
<summary>Two programs exchange data through System V shared memory. They run in two Pods on the same node, and one of them reports that the segment does not exist. A proposal says <code>hostIPC: true</code> for both. What does the error tell you, and is there a better layout?</summary>

System V segments belong to an IPC namespace, and each Pod has its own. So the segment exists, but only in the view of the other Pod. `hostIPC` would put both Pods into the IPC namespace of the node. Then every other process there with suitable permissions could reach the data as well. The Baseline level of the Pod Security Standards forbids it. Two programs with common System V memory have to run on the same machine in any case.

**Lesson advice.** Put them as two containers into one Pod. There they share an IPC namespace by default.
</details>

## Hands-On Exercise

You take over a machine on which somebody has built containers by hand. In seven tasks you read namespace boundaries, build them yourself, and find out why three services are unhealthy. At the end you decide how much three Pods may share.

**Lesson advice.** Try each task before you open the hint. Note for every statement the command that proves it, and on which side of the boundary you ran it.

**Lesson advice.** Use a disposable Ubuntu 24.04 virtual machine with `sudo`, not a shared or production machine. An ordinary container is not enough, because creating these namespaces needs [the capability `CAP_SYS_ADMIN`](https://man7.org/linux/man-pages/man7/namespaces.7.html). Work in one Bash session, because later tasks reuse files and functions.

```bash
if [ -f "${LAB:-}/.kubedojo-21" ]; then echo "LAB is already set: $LAB (run Clean Up first)" >&2; false
else unset -f in21 lab_pid lab_gone; sudo true && ( m=0; for c in unshare nsenter lsns ip pgrep python3; do command -v "$c" >/dev/null || { echo "missing: $c" >&2; m=1; }; done; exit $m ) &&
  tmp=$(mktemp -d /tmp/ns-lab.XXXXXX) && { chmod 755 "$tmp" && cd -- "$tmp" && cat > idle.py <<'EOF' &&
import signal
import sys

if "handler" in sys.argv:
    signal.signal(signal.SIGTERM, lambda *_: sys.exit(0))
while True:
    signal.pause()
EOF
    : > .kubedojo-21 || { cd ~; rm -rf --one-file-system -- "$tmp"; unset tmp; false; }; } &&
  LAB=$tmp && unset tmp && echo "Lab directory: $LAB" &&
  in21() { [ -f "${LAB:-}/.kubedojo-21" ] && cd -- "$LAB" && LAB=$PWD || { echo "Run Setup first." >&2; false; }; } &&
  lab_pid() { local p; in21 && p=$(pgrep -f "^python3 ${LAB//./\\.}/$1") && [[ $p =~ ^[0-9]+$ ]] && echo "$p"; } &&
  lab_gone() { local rc=0; in21 || return 2; pgrep -f "^python3 ${LAB//./\\.}/$1" >/dev/null || rc=$?; [ "$rc" -eq 1 ]; }; fi
```

If the block prints `missing:` and the name of a program, install the package that contains it, and run the block again. The packages are `util-linux` for `unshare`, `nsenter`, and `lsns`, `iproute2` for `ip`, `procps` for `pgrep`, and `python3`.

`idle.py` is a program that does nothing until it gets a signal. The command lines of all long-running programs of this exercise begin with `python3 $LAB/`. So `lab_pid` can print the PID of one program, `lab_gone` can check that a program has ended, and the clean-up can find the programs of this run.

To repeat a task, first end the program of the last try. For `idle.py mapped` in Task 5, this command does it: `in21 && sudo pkill -KILL -f "^python3 ${LAB//./\\.}/idle.py mapped"`. In another task, write the name from that task. In Task 6, write `service.py`.

Later blocks start with `in21`, which checks Setup and enters `$LAB`; if a new terminal prints `in21: command not found`, set `LAB` to the printed path and define `in21`, `lab_pid`, and `lab_gone` from Setup again (or re-run Setup if the folder is gone).

### Task 1: Which Boundaries Does This Process Have?

The setup starts a process with some namespaces of its own. Chance decides which ones.

<details>
<summary>Setup: copy it without studying it, because it contains the answer</summary>

```bash
in21 && shuf -n 3 -e cgroup ipc mnt net uts | sort > .mystery &&
sudo -b unshare $(sed 's/^mnt$/mount/; s/^/--/' .mystery) python3 "$LAB/idle.py" mystery > /dev/null 2>&1 &&
sleep 1
```
</details>

**Goal:** Write a function `ns_diff` that takes a host PID and prints the types, one per line in alphabetical order, in which that process differs from your shell. Cover all eight types. Then use it on the process `idle.py mystery`.

<details>
<summary>Hint</summary>

The loop in "Inspecting Namespace Membership" compares two processes. You only need the lines that differ. `lab_pid "idle.py mystery"` prints the host PID. The process belongs to root, so `readlink` needs `sudo`.
</details>

<details>
<summary>Solution</summary>

```bash
ns_diff() {
  local ns mine target; [ -n "$1" ] || return 1
  for ns in cgroup ipc mnt net pid time user uts; do
    mine=$(readlink "/proc/$$/ns/$ns") && target=$(sudo readlink "/proc/$1/ns/$ns") || return 1
    [ "$mine" = "$target" ] || echo "$ns"
  done
}

ns_diff "$(lab_pid "idle.py mystery")"
```

You see three types. The process still shares the other five with you, and among them is the PID namespace, so it has an ordinary place in the process tree of the host. A process does not have to be "in a container" or "not in a container". Each type is a separate decision.
</details>

**Check:** your list must match the list of the setup.

```bash
( set -eo pipefail; in21; p=$(lab_pid "idle.py mystery"); ns_diff "$p" | diff - "$LAB/.mystery" && echo "all boundaries found" )
```

If `diff` prints five lines with `<`, your function listed all eight types. This can happen when it reads the links of the other process without `sudo` and compares your links with empty text. If the check prints nothing, run `lab_pid "idle.py mystery"` alone: it must print one number.

### Task 2: A Program That Will Not Stop

**Goal:** Start `idle.py` with the name `stubborn` as PID 1 of a new PID namespace: `python3 "$LAB/idle.py" stubborn`. Prove with one line from the host that it has two process IDs. Predict what `SIGTERM` does to it, and test it. Then start it with the name `polite` and so that `SIGTERM` works. The program already has an option for that. The check finds your programs by these names.

<details>
<summary>Hint</summary>

`sudo -b unshare --pid ...` starts it in the background; "PID Namespaces" explains the two other options that you need. `NSpid` in `/proc/<pid>/status` has both numbers. Send the signal from the host to the host PID. Look into `idle.py` for the option.
</details>

<details>
<summary>Solution</summary>

```bash
( set -e; in21
sudo -b unshare --pid --fork --mount-proc python3 "$LAB/idle.py" stubborn > /dev/null 2>&1
sleep 1
pid=$(lab_pid "idle.py stubborn")
grep NSpid "/proc/$pid/status"
pid=$(lab_pid "idle.py stubborn"); sudo kill -TERM "$pid"
sleep 1
lab_pid "idle.py stubborn" > /dev/null && echo "still running after SIGTERM"
)
```

The program has no handler for `SIGTERM`. In your shell the default action would end it. As PID 1 of its namespace it does not even receive the signal. Now with a handler:

```bash
( set -e; in21
sudo -b unshare --pid --fork --mount-proc python3 "$LAB/idle.py" polite handler > /dev/null 2>&1
sleep 1
pid=$(lab_pid "idle.py polite"); sudo kill -TERM "$pid"
sleep 1
lab_gone "idle.py polite" && echo "stopped by SIGTERM" )
```

`SIGKILL` from the host ends the first program without asking it. That is what a container runtime does when the grace period is over:

```bash
in21 && pid=$(lab_pid "idle.py stubborn") && sudo kill -KILL "$pid" && sleep 1
```
</details>

**Check:** neither program may be left.

```bash
lab_gone "idle.py (stubborn|polite)" && echo "both programs are gone"
```

If `both programs are gone` does not appear, check that `LAB` is set (see the note about a new terminal) and list any remaining process from this lab with `in21 && pgrep -af "^python3 ${LAB//./\\.}/idle.py (stubborn|polite)"`. Compare any listed command line with the solution and stop the leftover process.

### Task 3: The Name Is Gone. Is the Namespace?

**Goal:** Create a named network namespace. Show its loopback interface before and after you switch it on, and show that it has no route in the `main` table. Start `idle.py holder` in it, and store the number of its network namespace in the variable `net_id`. Then delete the name. Predict first: does the namespace still exist? Prove your answer, and then make the namespace really disappear.

<details>
<summary>Hint</summary>

Use the name of your lab directory for the namespace, so that you cannot meet somebody else's: `NS=${LAB##*/}`. `ip -n "$NS" ...` runs an `ip` command in it. A process keeps its namespace alive. `sudo lsns -t net` lists namespaces by their processes and does not depend on names.
</details>

<details>
<summary>Solution</summary>

```bash
in21 && NS=${LAB##*/} && ( set -e
sudo ip netns add "$NS"
sudo ip -n "$NS" -brief address
sudo ip -n "$NS" link set lo up
sudo ip -n "$NS" -brief address
sudo ip -n "$NS" -4 route show table main
sudo ip -n "$NS" -4 route show table local
)
```

`lo` changes from `DOWN` to `UNKNOWN`, which is normal for loopback, and gets `127.0.0.1/8`. The `main` table stays empty. The `local` table has the loopback routes that the kernel added. Now delete the name while a process uses the namespace:

```bash
in21 && NS=${LAB##*/} && sudo -b ip netns exec "$NS" python3 "$LAB/idle.py" holder > /dev/null 2>&1 &&
sleep 1 && pid=$(lab_pid "idle.py holder") &&
net_id=$(sudo readlink "/proc/$pid/ns/net" | tr -dc 0-9) && [ -n "$net_id" ] && ( set -e
sudo ip netns delete "$NS"
if ip netns list | grep -qw "$NS"; then false; fi; echo "the name is gone"
sudo lsns -t net -o NS,PID,COMMAND | grep "$net_id"
)
```

The last line shows the namespace, held by your process. `ip netns delete` removed only the name. On a real machine, interfaces and addresses can stay in use in this way although `ip netns list` is empty. End the process, and the kernel frees the namespace:

```bash
in21 && pid=$(lab_pid "idle.py holder") && sudo kill "$pid" && sleep 1
```
</details>

**Check:** the identity of the namespace must no longer appear.

```bash
in21 && [ -n "${net_id:-}" ] && list=$(sudo lsns -n -t net -o NS) && ! grep -w "$net_id" <<< "$list" &&
echo "the namespace is gone"
```

If a number appears, `sudo lsns -t net` shows which process still holds it. If nothing appears, `net_id` can be empty. The check needs this number, and the block reads it while `idle.py holder` still runs. To repeat the task, first end this program as described after Setup, and delete the name if it is still there.

### Task 4: One Path, Two Contents

**Goal:** Create a directory `inbox` with a file `host.txt`. Start `idle.py tenant` in a new mount namespace in which a tmpfs covers `inbox` and contains `box.txt`. Show both contents from the host, without `nsenter`. Predict first: what does `ls inbox` print in your shell, and what happened to `host.txt`?

<details>
<summary>Hint</summary>

One command line can mount, write the file, and then become the program: `sh -c 'mount ... && ... && exec python3 ...'`. `/proc/<pid>/root` is the root directory as that process sees it.
</details>

<details>
<summary>Solution</summary>

```bash
( set -e; in21
mkdir -p inbox
echo "written on the host" > inbox/host.txt
sudo -b unshare --mount sh -c "mount -t tmpfs tmpfs '$LAB/inbox' && echo 'written in the box' > '$LAB/inbox/box.txt' && exec python3 '$LAB/idle.py' tenant" > /dev/null 2>&1
sleep 1
pid=$(lab_pid "idle.py tenant")
ls inbox
sudo ls "/proc/$pid/root$LAB/inbox"
sudo findmnt --task "$pid" "$LAB/inbox"
)
```

Your shell sees `host.txt`, and the process sees `box.txt`. The mount covers `host.txt` in one namespace and deletes nothing. The same thing happens when a volume is mounted over a directory that has files in the image: [they are hidden, not lost](https://docs.docker.com/engine/storage/volumes/).

The way through `/proc/<pid>/root` also shows a risk. Whoever may use it reads the files of a container without entering it. In a Pod with a shared process namespace, the neighbors can try the same.
</details>

**Check:** each side must see exactly one file, and not the same one.

```bash
in21 && pid=$(lab_pid "idle.py tenant") && [ "$(ls "$LAB/inbox")" = "host.txt" ] &&
[ "$(sudo ls "/proc/$pid/root$LAB/inbox")" = "box.txt" ] && echo "two views of one path"
```

If your shell sees `box.txt`, the mount or the file was made outside the new namespace: check that both commands are inside the quotes of `sh -c`. `in21 && sudo umount "$LAB/inbox"` removes a wrong mount.

### Task 5: Root Without Power

**Goal:** Start `idle.py mapped` in a new user namespace. Map UID and GID 0 inside to 100000 outside, for 65536 IDs. Enter it as UID 0. Create the file `from-box` in a directory `drop` of your lab directory, and look at its owner from both sides. Then try to read `/etc/shadow` as this root. Predict both results first.

<details>
<summary>Hint</summary>

`sudo unshare --user` starts the program without a mapping. Root on the host can write one line, `0 100000 65536`, to `uid_map` and to `gid_map` of the process, once each. `nsenter` has the options `-U` for the user namespace and `-S 0 -G 0` for the IDs inside. The user inside needs a directory where it may write.
</details>

<details>
<summary>Solution</summary>

```bash
( set -eo pipefail; in21
sudo -b unshare --user python3 "$LAB/idle.py" mapped > /dev/null 2>&1
sleep 1
pid=$(lab_pid "idle.py mapped")
echo "0 100000 65536" | sudo tee "/proc/$pid/uid_map" "/proc/$pid/gid_map"
mkdir -p drop
chmod 777 drop
pid=$(lab_pid "idle.py mapped"); sudo nsenter -t "$pid" -U -S 0 -G 0 sh -c 'id -u && touch drop/from-box && ls -ln drop'
ls -ln drop
! sudo nsenter -t "$pid" -U -S 0 -G 0 cat /etc/shadow && echo "refused"
)
```

Inside, `id` prints 0 and the file belongs to 0. On the host, the same file belongs to 100000. The file has one owner, and each side translates it. [Ordinary users may not read `/etc/shadow`](https://man7.org/linux/man-pages/man5/shadow.5.html), and on the host the mapped root is the ordinary user 100000. It may not read the file, although it has every capability inside its own user namespace: those count only for resources that belong to that namespace.
</details>

**Check:** the kernel must report the mapped owner on the host side.

```bash
in21 && [ "$(stat -c %u:%g "$LAB/drop/from-box")" = "100000:100000" ] && echo "root inside, ordinary user outside"
```

If `stat` finds no file, read what `nsenter` printed: `Invalid argument` means that the mapping was missing, so UID 0 did not exist inside and nothing ran. `tee: ... Operation not permitted` means that the mapping was already written: it can be set only once, so end the process and start again, as described after Setup.

### Task 6: Three Unhealthy Services

Three copies of the same service run in three boxes, `box-a`, `box-b`, and `box-c`. Each box has its own mount, UTS, IPC, network, and PID namespace. The service writes its state to a file, and the file says only `unhealthy`. The setup gives each box a different fault.

This is what the service needs, according to its manual:

- It listens on port 7000 and calls itself on `127.0.0.1:7000`.
- It runs only under a hostname that is listed in its file `members`.
- It reads its records from `data/records`.

<details>
<summary>Setup: copy it without studying it, because it contains the faults</summary>

```bash
( set -e; in21
cat > service.py <<'EOF'
import pathlib
import socket
import sys
import time

box = pathlib.Path(sys.argv[1])
server = socket.create_server(("", 7000))


def work():
    with socket.create_connection(("127.0.0.1", 7000), timeout=1):
        server.accept()[0].close()
    if socket.gethostname() not in (box / "members").read_text().split():
        raise RuntimeError
    if not (box / "data/records").read_text():
        raise RuntimeError


while True:
    try:
        work()
        state = "healthy"
    except (OSError, RuntimeError):
        state = "unhealthy"
    (box / ".state").write_text(state + "\n"); (box / ".state").replace(box / "state")
    time.sleep(0.5)
EOF
cat > start-box.sh <<'EOF'
box=$1
fault=$2
name=${box##*/}
[ "$fault" = 1 ] || ip link set lo up
if [ "$fault" = 2 ]; then hostname localhost; else hostname "$name"; fi
[ "$fault" != 3 ] || mount -t tmpfs tmpfs "$box/data"
exec python3 "${box%/*}/service.py" "$box"
EOF
set -- $(shuf -e 1 2 3)
for b in box-a box-b box-c; do
  mkdir -p $b/data
  echo "box-a box-b box-c" > $b/members
  echo "42 records" > $b/data/records
  sudo -b unshare --mount --uts --ipc --net --pid --fork --mount-proc sh "$LAB/start-box.sh" "$LAB/$b" "$1" > /dev/null 2>&1
  shift
done
sleep 3
)
```
</details>

See the symptom. All three must be `unhealthy` before you start:

```bash
in21 && grep . "$LAB"/box-?/state
```

**Goal:** For each box, name the boundary behind which the fault lies, and show the evidence. Then make all three healthy without a restart. Change only what your evidence names. Do not read `start-box.sh`, because it contains the answer. Finally, say where the lasting repair would belong if these were containers.

<details>
<summary>Hint 1: how to begin</summary>

`ns_diff` does not help here: all boxes differ from the host in the same types. The manual names three needs, and each one concerns another namespace. Get the host PID of a box with `in21 && lab_pid "service.py $LAB/box-a"`, and check the three needs from the view of that process.
</details>

<details>
<summary>Hint 2: which tools</summary>

For the network and the hostname, enter one namespace with `nsenter` and use a tool of the host. For the files, compare `ls` on the host with `/proc/<pid>/root`, or list the mounts with `findmnt --task`. All boxes should look alike, so a difference between them is a lead.
</details>

<details>
<summary>Solution</summary>

Look at every box from its own view:

```bash
( set -e; in21
for b in box-a box-b box-c; do
  pid=$(lab_pid "service.py $LAB/$b")
  echo "== $b, host PID $pid"
  sudo nsenter -t "$pid" -n ip -brief address show lo
  sudo nsenter -t "$pid" -u hostname
  sudo ls -l "/proc/$pid/root$LAB/$b/data"
done
)
```

Your order differs, but you find these three:

| Evidence | Boundary | Repair now | Lasting repair |
|---|---|---|---|
| `lo` is `DOWN`, so the call to `127.0.0.1` has no way | Network | Switch `lo` on in this namespace | Whatever creates the namespace: the runtime or its network plugin |
| `hostname` prints `localhost`, which is not in `members` | UTS | Set the name in this namespace | The hostname setting of the container or Pod |
| `data` is empty, but the host has `records` there | Mount | Remove the mount that covers the directory | The volume definition: wrong volume or wrong mount path |

`findmnt --task` proves the third case, because it shows a tmpfs on `data` that the other two boxes do not have. The files on the host are complete, so restoring them from a backup would not have helped. These commands apply each repair to the box whose evidence asks for it:

```bash
( set -e; in21
for b in box-a box-b box-c; do
  pid=$(lab_pid "service.py $LAB/$b"); lo=$(sudo nsenter -t "$pid" -n ip -brief address show lo); host=$(sudo nsenter -t "$pid" -u hostname)
  if grep -q DOWN <<< "$lo"; then pid=$(lab_pid "service.py $LAB/$b"); sudo nsenter -t "$pid" -n ip link set lo up
  elif [ "$host" != "$b" ]; then pid=$(lab_pid "service.py $LAB/$b"); sudo nsenter -t "$pid" -u hostname "$b"
  elif sudo findmnt --task "$pid" "$LAB/$b/data" > /dev/null; then pid=$(lab_pid "service.py $LAB/$b"); sudo nsenter -t "$pid" -m umount "$LAB/$b/data"
  fi
done
sleep 3
)
```

All three services listen on port 7000 of the same machine and do not disturb each other. That is the network namespace at work.
</details>

**Check:** you must see `healthy` three times, and the name of your machine must be unchanged.

```bash
in21 && grep -x healthy "$LAB"/box-?/state && hostname
```

If a box is still `unhealthy`, check its three needs again, because your change may have reached the host instead of the box. `hostname` shows whether that happened with the name.

### Task 7: How Much May These Pods Share?

Three teams send you Pod specifications for review. The requests are invented for this exercise:

```text
A  A log shipper runs as a sidecar. It reads the files of the application
   and sends SIGHUP to the application after a rotation.
   Request: hostPID: true, and a hostPath volume for the log directory.

B  An old billing program insists on running as root. It keeps its data
   in a persistent volume and talks to its database over TCP.
   Request: hostNetwork: true, because "root needs the real network".

C  An agent on every node adds routes for a VPN to the node.
   Request: hostNetwork: true, hostPID: true, hostIPC: true.
```

**Goal:** For each request, decide which fields you accept, which you refuse, and what you propose instead. Give one reason for each decision, and one check that would prove you wrong. Write your answer down before you open the solution.

<details>
<summary>Hint</summary>

For each request, list the resources that the task touches: files, processes, network, identity. Then use the table in "Decision Framework". A field that no resource on your list needs has to go.
</details>

<details>
<summary>Solution</summary>

**Lesson advice.** These are the decisions that this lesson recommends.

**A: refuse both, and propose sharing inside the Pod.** The task touches the files and one process of the neighbor container. An `emptyDir` in both containers serves the files. `shareProcessNamespace: true` serves the signal, and the view ends at the Pod. The sidecar also needs permission to send the signal: the same UID or the capability `CAP_KILL`. The cost is that the containers can now see each other's processes, and the application is no longer PID 1. Proof against the decision: the application refuses to start without PID 1. Then look for a way to rotate without a signal.

**B: refuse `hostNetwork`, and propose `hostUsers: false`.** A TCP connection to a database works from a normal Pod network. Being root has nothing to do with the network namespace. With a user namespace the program is root inside and an ordinary user on the node. Proof against the decision: the node is too old, or the filesystem of the persistent volume does not support ID-mapped mounts, as with NFS. In that case root without a user namespace needs other limits, such as few capabilities.

**C: accept `hostNetwork`, and refuse the other two.** The task changes the routes of the node, and those belong to the network namespace of the node. Nothing in the task concerns other processes or IPC. The agent also needs the capability `CAP_NET_ADMIN`, because seeing the routes does not include the right to change them. Proof against the decision: the documentation of the agent names a task that needs the processes of the node.
</details>

**Check:** compare your reasons with the solution, not only your verdicts. For each accepted field you should be able to complete the sentence: "Without this field, the program cannot see ...".

### Clean Up

This ends the processes of this run, and removes the name of the network namespace and the directory. You can repeat it after an interruption; it finds what is left. In a new terminal, set `LAB` to the printed path first:

```bash
cd ~
if LAB=${LAB%/}; case $LAB in /tmp/ns-lab.*/*) false ;; /tmp/ns-lab.??????) [ ! -L "$LAB" ] && { [ ! -e "$LAB" ] || [ -f "$LAB/.kubedojo-21" ]; } ;; *) false ;; esac; then
  [ ! -e "$LAB" ] || ( left=
    pids=$(pgrep -f "^python3 ${LAB//./\\.}/"); rc=$?
    if [ "$rc" -eq 0 ]; then for p in $pids; do sudo kill -KILL "$p" || left+=" pid:$p"; done; sleep 1; pgrep -f "^python3 ${LAB//./\\.}/" >/dev/null; [ "$?" -eq 1 ] || left+=" processes"
    elif [ "$rc" -ne 1 ]; then left+=" pgrep"; fi
    [ ! -e "/run/netns/${LAB##*/}" ] || sudo ip netns delete "${LAB##*/}" || left+=" netns:${LAB##*/}"
    [ -z "$left" ] || { echo "Still left:$left (folder kept)" >&2; exit 1; }
    sudo rm -rf --one-file-system -- "$LAB" || { [ -d "$LAB" ] && : > "$LAB/.kubedojo-21"; echo "Still left: $LAB" >&2; exit 1; } )
else echo "LAB is not set to a lab directory; nothing was removed"; fi
```

**Check:** no process, no network name, and no directory of this run may be left.

```bash
[ -n "${LAB:-}" ] && { pgrep -af "^python3 ${LAB//./\\.}/"; [ "$?" -eq 1 ]; } &&
  [ ! -e "/run/netns/${LAB##*/}" ] && [ ! -e "$LAB" ] && echo "clean"
```

If the word does not appear, run the clean-up again and read its messages. `rm: skipping ... since it's on a different device` means that the mount from Task 4 landed on the host: in the lab terminal, `in21 && sudo umount "$LAB/inbox"` removes it, and then the clean-up can finish. The mounts of the boxes need no step of their own, because they disappear with the last process of their mount namespace.

### Success Criteria

- [ ] Listed the boundaries of an unknown process, and your list matched the record
- [ ] Showed the two process IDs of one program, and explained why it ignored `SIGTERM` as PID 1
- [ ] Proved that a network namespace can outlive its name, and found the process that held it
- [ ] Showed two contents of one path, and named what happened to the covered file
- [ ] Created a file as root inside a user namespace, and explained its owner on the host
- [ ] Named the boundary and the evidence for all three services, and repaired them without a restart
- [ ] Decided three Pod requests with one reason and one possible counterproof each

## Sources

- [`namespaces(7)`](https://man7.org/linux/man-pages/man7/namespaces.7.html), with the pages for each type: [PID](https://man7.org/linux/man-pages/man7/pid_namespaces.7.html), [network](https://man7.org/linux/man-pages/man7/network_namespaces.7.html), [mount](https://man7.org/linux/man-pages/man7/mount_namespaces.7.html), [UTS](https://man7.org/linux/man-pages/man7/uts_namespaces.7.html), [IPC](https://man7.org/linux/man-pages/man7/ipc_namespaces.7.html), [user](https://man7.org/linux/man-pages/man7/user_namespaces.7.html), [cgroup](https://man7.org/linux/man-pages/man7/cgroup_namespaces.7.html), and [time](https://man7.org/linux/man-pages/man7/time_namespaces.7.html)
- [`unshare(1)`](https://man7.org/linux/man-pages/man1/unshare.1.html), [`nsenter(1)`](https://man7.org/linux/man-pages/man1/nsenter.1.html), [`lsns(8)`](https://man7.org/linux/man-pages/man8/lsns.8.html), and [`findmnt(8)`](https://man7.org/linux/man-pages/man8/findmnt.8.html)
- [`ip-netns(8)`](https://man7.org/linux/man-pages/man8/ip-netns.8.html) and [`ip-route(8)`](https://man7.org/linux/man-pages/man8/ip-route.8.html)
- [`/proc/pid/status`: the field `NSpid`](https://man7.org/linux/man-pages/man5/proc_pid_status.5.html) and [`/proc/pid/root`](https://man7.org/linux/man-pages/man5/proc_pid_root.5.html)
- [`shm_overview(7)`: POSIX shared memory](https://man7.org/linux/man-pages/man7/shm_overview.7.html)
- Processes and signals: [`clone(2)`](https://man7.org/linux/man-pages/man2/clone.2.html), [`kill(2)`](https://man7.org/linux/man-pages/man2/kill.2.html), [`wait(2)`](https://man7.org/linux/man-pages/man2/wait.2.html), [`signal(7)`](https://man7.org/linux/man-pages/man7/signal.7.html), [`ptrace(2)`](https://man7.org/linux/man-pages/man2/ptrace.2.html), and [`ps(1)`](https://man7.org/linux/man-pages/man1/ps.1.html)
- [`unix(7)`: UNIX sockets](https://man7.org/linux/man-pages/man7/unix.7.html), [`systemd.exec(5)`](https://man7.org/linux/man-pages/man5/systemd.exec.5.html), and [the user `nobody` in systemd](https://github.com/systemd/systemd/blob/main/docs/UIDS-GIDS.md)
- [OCI runtime configuration](https://github.com/opencontainers/runtime-spec/blob/main/config.md), [CNI `bridge` plugin](https://github.com/containernetworking/cni.dev/blob/main/content/plugins/current/main/bridge.md), and [RFC 5424: the hostname in a log message](https://www.rfc-editor.org/rfc/rfc5424.html)
- Docker: [containers as processes](https://docs.docker.com/engine/containers/run/), [containers and virtual machines](https://docs.docker.com/get-started/docker-concepts/the-basics/what-is-a-container/), [volumes](https://docs.docker.com/engine/storage/volumes/), [`--init`](https://docs.docker.com/reference/cli/docker/container/run/#init), [`userns-remap`](https://docs.docker.com/engine/security/userns-remap/), [user namespaces on Ubuntu 24.04](https://docs.docker.com/engine/security/rootless/troubleshoot/), and [the daemon socket](https://docs.docker.com/engine/security/#docker-daemon-attack-surface)
- Kubernetes 1.35: [Pod networking and IPC](https://v1-35.docs.kubernetes.io/docs/concepts/workloads/pods/#pod-networking), [Pod termination](https://v1-35.docs.kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-termination), [shared process namespace](https://v1-35.docs.kubernetes.io/docs/tasks/configure-pod-container/share-process-namespace/), [Pod Security Standards](https://v1-35.docs.kubernetes.io/docs/concepts/security/pod-security-standards/#baseline), [security features of the Linux kernel](https://v1-35.docs.kubernetes.io/docs/concepts/security/linux-kernel-security-constraints/), and [the fields of a Pod](https://v1-35.docs.kubernetes.io/docs/reference/kubernetes-api/workload-resources/pod-v1/)
- Kubernetes: [user namespaces](https://kubernetes.io/docs/concepts/workloads/pods/user-namespaces/), [their default since 1.33](https://kubernetes.io/blog/2025/04/25/userns-enabled-by-default/), [mount propagation](https://kubernetes.io/docs/concepts/storage/volumes/#mount-propagation), [shared volumes](https://kubernetes.io/docs/tasks/access-application-cluster/communicate-containers-same-pod-shared-volume/), and [ephemeral debug containers](https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/#ephemeral-container)

## Next Module

Continue to [Module 2.2: Control Groups (cgroups)](/linux/foundations/container-primitives/module-2.2-cgroups/) to learn how Linux limits, accounts for, and reports the resources of the same processes whose views you separated here.
