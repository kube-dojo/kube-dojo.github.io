---
title: "Module 4.4: SecurityContexts"
slug: k8s/ckad/part4-environment/module-4.4-securitycontext
sidebar:
  order: 4
revision_pending: false
lab:
  id: ckad-4.4-securitycontext
  url: https://killercoda.com/kubedojo/scenario/ckad-4.4-securitycontext
  duration: "40 min"
  difficulty: advanced
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - CKAD competency "Understand Application Security (SecurityContexts, Capabilities, etc.)" (Application Environment, Configuration and Security)
>
> **Time to Complete**: 45-60 minutes — an unmeasured planning estimate for the reading and the exercise; lab cluster creation is excluded.
>
> **Prerequisites**: Pods and multi-container Pods ([Module 1.3: Multi-Container Pods](../../part1-design-build/module-1.3-multi-container-pods/)); basic Linux users, groups and file permissions
>
> **Exam environment**: The CKAD exam environment runs Kubernetes {{exam-version ckad}}. Lesson checked against the Kubernetes 1.37 documentation, release notes and source on 2026-12-02; the hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

---

## Learning Outcomes

After completing this module, you will be able to:

- **Implement** pod-level and container-level SecurityContexts for `runAsUser`, `runAsGroup`, `fsGroup`, `runAsNonRoot`, `seccompProfile` and capabilities, and say which level each field belongs to.
- **Diagnose** failed pod starts and permission errors caused by `runAsNonRoot`, `readOnlyRootFilesystem`, volume ownership and Pod Security Admission, from the pod's status, its events and commands run in the container.
- **Evaluate** Linux capability and privilege escalation settings to choose least-privilege container access, including what an added capability does and does not give a non-root process.
- **Design** a CKAD-ready secure pod manifest that keeps writable paths on `emptyDir` volumes and passes the Pod Security Standards `restricted` profile.

## Why This Module Matters

Hypothetical scenario: a team ships a small HTTP service into a shared Kubernetes cluster, and the image works perfectly on a laptop because it runs as root and can write anywhere inside the container filesystem. In the cluster, the same deployment lands in a namespace that enforces the `restricted` Pod Security profile, no pod appears at all, and the only visible clue is a `FailedCreate` event on the ReplicaSet that names four missing fields. The application is not broken, but the manifest has failed to describe the security contract the cluster expects.

SecurityContext is the part of a pod specification where you turn Linux security assumptions into Kubernetes configuration. It answers practical questions that show up during deployments and CKAD troubleshooting: which UID runs the process, which group owns mounted volume files, whether the root filesystem is writable, whether a process can gain more privilege, which system calls the kernel filters, and which narrowly scoped Linux capabilities remain available. Those settings are not decorative hardening knobs. They directly influence whether a pod is admitted, whether its container starts, whether it can open files, and whether it matches the cluster's admission policy.

The CKAD exam usually keeps SecurityContext tasks small, but it tests the same mental model that production clusters need. You may be asked to make a pod run as a non-root UID, repair a volume permission problem, add a writable `emptyDir` for an application with a read-only root filesystem, add or drop a capability, or inspect the effective settings of a running pod. Each task is fast only if you already know which settings belong at pod level, which settings belong at container level, and how Kubernetes resolves conflicts.

Treat SecurityContext like building access control. A building policy can define the default badge every tenant receives, but one room might still require a stronger restriction or a different key. A pod-level SecurityContext provides defaults for the containers in that pod, while a container-level SecurityContext can override selected process and privilege settings for one container. Mounted volumes are the shared rooms, so group ownership and writable directories must be planned with every container in mind.

This module teaches SecurityContext as a debugging tool as much as a security tool. You will start with the hierarchy, then move through identity, volume ownership, writable paths, Linux capabilities, and verification commands. By the end, a manifest with `runAsNonRoot`, `fsGroup`, `readOnlyRootFilesystem`, `seccompProfile` and dropped capabilities should read like a clear operating contract instead of a pile of YAML fragments.

## SecurityContext Levels

Kubernetes has two related SecurityContext locations, and confusing them is the fastest way to write a manifest that looks secure but behaves differently than expected. The pod-level `spec.securityContext` (API type `PodSecurityContext`) sets defaults and pod-wide behavior, especially identity defaults and volume group handling. The container-level `containers[].securityContext` (API type `SecurityContext`) controls settings that belong to one container process, such as privilege escalation, capabilities, read-only root filesystem, and a container-specific `runAsUser` override.

That separation exists because a pod can contain more than one container. A main application container might run as UID `1000`, while a sidecar image might require UID `2000` because its filesystem paths were built with different ownership. The pod can still define an `fsGroup` for shared volumes, because the volume must be usable by both containers. Kubernetes gives you a defaulting model rather than forcing every container to repeat the same identity fields.

The precedence rule is simple: when the same field exists at both levels, the container-level value wins for that container. That does not mean the pod-level value disappears. Other containers still inherit it, and pod-only settings such as `fsGroup` remain pod-scoped. A good manifest uses pod-level settings for shared defaults and container-level settings when one image has a legitimate reason to differ.

| Where the field lives | Fields |
|---|---|
| Pod level only (`spec.securityContext`) | `fsGroup`, `fsGroupChangePolicy`, `supplementalGroups`, `supplementalGroupsPolicy`, `sysctls`, `seLinuxChangePolicy` |
| Container level only (`containers[].securityContext`) | `allowPrivilegeEscalation`, `capabilities`, `privileged`, `readOnlyRootFilesystem`, `procMount` |
| Both levels (container value wins) | `runAsUser`, `runAsGroup`, `runAsNonRoot`, `seccompProfile`, `appArmorProfile`, `seLinuxOptions`, `windowsOptions` |

`hostUsers`, which opts a pod into a Linux user namespace, is not in either SecurityContext: it is a field of the Pod `spec` itself. A field at the wrong level does not exist in that API type, so `kubectl`, whose field validation is strict by default, refuses `fsGroup` under a container with `strict decoding error: unknown field "spec.containers[0].securityContext.fsGroup"`. A client that turns validation off gets the field silently dropped, which is worse.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: security-demo
spec:
  securityContext:        # Pod-level (defaults for all containers, plus pod-only fields)
    runAsUser: 1000
    runAsGroup: 3000
    fsGroup: 2000
  containers:
  - name: app
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
    securityContext:      # Container-level (overrides pod-level for this container)
      runAsUser: 2000
      allowPrivilegeEscalation: false
```

In this example, the `app` container runs as UID `2000` because the container-level `runAsUser` overrides the pod-level default. The group behavior still comes from the pod-level context: `runAsGroup: 3000` supplies the primary group because the container does not override it, and `fsGroup: 2000` is added as a supplementary group and used for mounted volumes that support ownership management. If you add another container without a container-level `runAsUser`, that second container inherits UID `1000`. The image is pinned by tag and digest so the example always runs the same BusyBox build; `1.37.0` is a BusyBox release, not a Kubernetes version.

Pause and predict: if a pod sets `runAsNonRoot: true` at pod level and one container sets `runAsUser: 0`, what do you expect Kubernetes to do when it tries to start that container? The important detail is that `runAsNonRoot` is not a request to change the UID. It is a guardrail that says the container must not run as UID `0`. The API server accepts the pod, but the kubelet refuses to create that container: its status shows the reason `CreateContainerConfigError` and the message `container's runAsUser breaks non-root policy`, followed by the pod and container names. In a namespace that enforces the `restricted` profile, admission refuses the explicit `runAsUser: 0` before the pod is even stored.

The hierarchy is easier to remember if you separate defaults from exceptions. Put a default identity at pod level when every container can share it, put shared volume ownership at pod level because volumes are pod resources, and put privilege-sensitive settings at container level because privileges attach to individual processes. When a sidecar needs a different UID, make the override explicit and keep the reason visible in the manifest.

```
┌─────────────────────────────────────────────────────────────┐
│                SecurityContext Hierarchy                    │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Pod Security Context                                       │
│  ┌─────────────────────────────────────────────────┐       │
│  │ runAsUser: 1000                                 │       │
│  │ runAsGroup: 3000                                │       │
│  │ fsGroup: 2000 (for volumes)                     │       │
│  │                                                 │       │
│  │  Container A           Container B              │       │
│  │  ┌────────────────┐   ┌────────────────┐       │       │
│  │  │ (inherits pod) │   │ runAsUser: 2000│       │       │
│  │  │ runAsUser:1000 │   │ (overrides pod)│       │       │
│  │  │                │   │                │       │       │
│  │  │ capabilities:  │   │ readOnly: true │       │       │
│  │  │  drop: [ALL]   │   │                │       │       │
│  │  └────────────────┘   └────────────────┘       │       │
│  └─────────────────────────────────────────────────┘       │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

The diagram shows the operational rule you will use during troubleshooting. First inspect pod-level defaults, then inspect each container for overrides, and finally remember that some fields never become container-level decisions. That order prevents a common mistake: changing the pod-level value repeatedly when the actual behavior is coming from a container override farther down in the spec. One more rule saves time in the exam: almost all of a pod's spec, SecurityContext included, cannot be changed on an existing pod, so a fix means deleting and re-creating a bare pod, or editing the template of the Deployment that owns it.

## Identity, Groups, and Volume Ownership

Linux processes run with a numeric user ID and group ID, and Kubernetes SecurityContext lets you set those numbers without rebuilding the image. The image can still declare a default user, but `runAsUser` in the pod or container spec is more explicit from the cluster's point of view. On the exam, using a numeric UID is safer than relying on a username, because usernames require `/etc/passwd` entries inside the image while numeric IDs are understood by the kernel directly.

```yaml
securityContext:
  runAsUser: 1000       # UID of the container's processes
  runAsGroup: 3000      # primary GID of the container's processes
  fsGroup: 2000         # extra group, and the group of supported volumes
```

`runAsUser` changes the UID of the main process in the container, and `runAsGroup` changes its primary group. Without `runAsGroup`, the runtime picks the primary group: containerd uses the group of the image's `/etc/passwd` entry for that UID, and `0` (root) when the image has no such entry, as BusyBox has none for UID `1000`. Set `runAsGroup` whenever the group matters, so the result does not depend on the image. `fsGroup` is different: it is a pod-level setting that adds a supplementary group to every container and lets the kubelet change the group ownership of supported volumes. The distinction matters because application files baked into the image are part of the container root filesystem, while mounted volumes are attached by Kubernetes at runtime.

When the kubelet applies `fsGroup` to a volume, it makes `fsGroup` the owning group, sets the setgid bit on directories so new files inherit that group, and adds group permissions: read and write on a writable volume such as `emptyDir` or most block-backed persistent volumes, read only on the `configMap`, `secret`, `downwardAPI` and `projected` volumes, which are always mounted read-only, so `fsGroup` never makes them writable. It never changes a `hostPath` or an `nfs` volume. For a CSI volume, the kubelet applies `fsGroup` itself only when the CSI driver's `fsGroupPolicy` allows it, and a driver that supports the `VOLUME_MOUNT_GROUP` capability receives `fsGroup` at mount time and applies it itself, in which case `fsGroupChangePolicy` has no effect. `fsGroupChangePolicy: OnRootMismatch` skips the recursive change when the volume's top directory already matches, which speeds up the start of pods with large volumes; it has no effect on `emptyDir`, `configMap` or `secret` volumes.

If a container can start as UID `1000` but cannot write to `/data`, the UID may not be the real problem. The directory could be mounted from a volume whose group ownership does not match the process groups. In that case, `fsGroup` often fixes the volume access while preserving a non-root process. This is why volume permission debugging starts with `id` and `stat` or `ls -la`, not with random changes to every SecurityContext field.

The process's supplementary groups have two sources. Kubernetes adds `fsGroup`, `supplementalGroups` and the primary group. By default (`supplementalGroupsPolicy: Merge`) the runtime also adds any groups that the image's `/etc/group` lists for the container's UID, so the same manifest can produce different groups with a different image. `supplementalGroupsPolicy: Strict` attaches only the groups the pod spec names. The kubelet reports the identity the container actually started with in `status.containerStatuses[].user.linux` (`uid`, `gid`, `supplementalGroups`) when the runtime supports it, as containerd 2.0 and later do.

```yaml
securityContext:
  runAsNonRoot: true    # Refuse to start a container that would run as UID 0
```

`runAsNonRoot: true` is frequently misunderstood because its name sounds like an instruction. Read it as an assertion checked by the kubelet just before it creates each container: "this container must not run as root." The kubelet first looks at the effective `runAsUser`; `0` fails and any other number passes. Only when `runAsUser` is unset does it read the image's user. An image with no user, or with user `0`, fails with `container has runAsNonRoot and image will run as root`. An image whose user is a name, such as `USER app`, fails with `container has runAsNonRoot and image has non-numeric user (app), cannot verify user is non-root`, because the kubelet will not trust a name it cannot resolve. A numeric non-zero image user passes. The API server admits all of these pods: the refusal appears on the container, as `state.waiting.reason: CreateContainerConfigError` with the message in `state.waiting.message`, and as a `Warning` event with reason `Failed` whose message starts with `Error:`.

Before running this, what output do you expect from `id` if the pod sets `runAsUser: 1000`, `runAsGroup: 3000`, and `fsGroup: 2000`? A correct prediction mentions UID `1000`, primary GID `3000`, and a `groups=` list that contains `2000` and `3000`. That prediction gives you a concrete target when you later inspect the pod and avoids treating every permission error as a mystery.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: volume-perms
spec:
  securityContext:
    runAsUser: 1000
    fsGroup: 2000         # Volume group, inherited by new files through setgid
  containers:
  - name: app
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
    volumeMounts:
    - name: data
      mountPath: /data
  volumes:
  - name: data
    emptyDir: {}
```

This `volume-perms` pod is intentionally small because it isolates the behavior. The process runs as UID `1000`, the mounted `emptyDir` appears at `/data` with group `2000` and the mode `drwxrwsrwx` (the `s` is the setgid bit), and a file the process creates there belongs to UID `1000` and group `2000`. In real storage systems, ownership changes can have performance and driver-specific behavior, but the CKAD-level decision remains the same: use `fsGroup` for pod volume access, not for files already inside the image.

**Kubernetes 1.38 upgrade** — Remove `SupplementalGroupsPolicy` from `--feature-gates` before upgrading. [Components reject the removed gate](https://github.com/kubernetes/kubernetes/blob/v1.38.0/CHANGELOG/CHANGELOG-1.38.md#L593-L595), and Pods still support `supplementalGroupsPolicy` with `Merge` or `Strict`. [`EmptyDirVolumeMode` is now beta and on by default](https://github.com/kubernetes/kubernetes/blob/v1.38.0/CHANGELOG/CHANGELOG-1.38.md#L421), so you can set `emptyDir.mode`. <!-- exam-version-literal: example 1.38 -->

Some images fail after a UID change because their writable directories were owned by root when the image was built. That failure is not Kubernetes being inconsistent; it is Linux permissions doing exactly what they should do. If an image expects to write under `/var/cache/app`, you either need the image to support the non-root UID, or you need to mount a writable volume at the path that should remain mutable.

The most reliable troubleshooting sequence is narrow and repeatable. Read the error you got and the pod's events first to distinguish an admission refusal, a kubelet refusal and a runtime failure, inspect the SecurityContext hierarchy second, then run `id` and directory listings if the container starts. If the container never starts, compare the image default user with your `runAsNonRoot` and `runAsUser` settings. If it starts but cannot write, inspect the target path and decide whether `fsGroup`, an `emptyDir`, or an image rebuild is the right fix.

## Filesystems, Writable Paths, and Read-Only Roots

`readOnlyRootFilesystem: true` makes the container's root filesystem immutable from the process's point of view. That is valuable because an attacker or buggy process cannot rewrite application binaries, configuration files, package manager state, or startup scripts in the image layer. The tradeoff is immediate: many normal applications write temporary files, sockets, PID files, caches, or logs under paths that live on the root filesystem unless you give them explicit writable mounts.

```yaml
securityContext:
  readOnlyRootFilesystem: true     # Writes to the image's filesystem fail
```

A read-only root does not mean the container cannot write anywhere. It means writes must go to mounted volumes that you intentionally provide; a write anywhere else fails with `Read-only file system`, even for root. For short-lived scratch space, `emptyDir` is the usual CKAD answer because it is easy to declare, tied to the pod lifecycle, and does not require a separate storage object. For durable application data, you would choose a persistent volume instead, but that is a storage design decision rather than a SecurityContext shortcut.

The secure web server example below demonstrates the pairing that learners need to recognize. It uses `nginxinc/nginx-unprivileged`, an NGINX image built to run without root: according to its documentation it listens on port `8080`, runs as UID `101`, and keeps its PID file and every temporary path under `/tmp`. The container has a read-only root filesystem, drops capabilities, disables privilege escalation and uses the runtime's default seccomp profile, and it mounts one writable `emptyDir` at `/tmp`. The security control remains intact because only the known runtime path is writable, and the manifest satisfies the `restricted` profile.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: secure-pod
spec:
  securityContext:
    runAsNonRoot: true
    runAsUser: 101
    runAsGroup: 101
    seccompProfile:
      type: RuntimeDefault
  containers:
  - name: app
    image: nginxinc/nginx-unprivileged:1.31.7@sha256:09b0d3eda2aa592d2487f284519419015cab010d7df16cd0fe224b585fc60eb6
    ports:
    - containerPort: 8080
    securityContext:
      allowPrivilegeEscalation: false
      readOnlyRootFilesystem: true
      capabilities:
        drop:
        - ALL
    volumeMounts:
    - name: tmp
      mountPath: /tmp
  volumes:
  - name: tmp
    emptyDir: {}
```

The official `nginx` image is a different contract: it starts as root, listens on port `80`, writes its PID file under `/run` and its temporary files under `/var/cache/nginx`. Running it as a non-root UID with a read-only root needs writable mounts at those paths and a way to bind port `80`, and the unprivileged image's own documentation lists the `Permission denied` and `Read-only file system` errors you get otherwise. Choosing an image built for the contract is usually simpler than mounting over every path it writes. The image is pinned by tag and digest, which Docker Hub reported for `nginxinc/nginx-unprivileged:1.31.7` on 2026-12-02; that number is an NGINX release.

Stop and think: if the application now fails with `Read-only file system` while writing `/var/log/app/access.log`, should you disable `readOnlyRootFilesystem`, change the UID, or add a writable mount for the log path? The best answer depends on whether the application truly needs to write there. If the write is expected runtime behavior, add a specific volume mount or reconfigure the app to log to stdout; do not remove the broader read-only root protection just to hide one missing writable path.

The operational habit is to make writable paths boring and explicit. A reviewer should be able to scan the manifest and see that `/tmp` is writable because it is scratch space, that a socket or PID directory is writable because the process creates one there, and that application data is handled by the right storage type. When those paths are not explicit, an application can pass development tests and fail only after a cluster policy enforces a read-only root.

There is also a packaging lesson here. A well-built container image can run as a non-root UID, write temporary data only to documented paths, and send logs to stdout or stderr. SecurityContext can enforce those expectations, but it cannot repair an image that assumes root access to every directory. For CKAD tasks, you usually fix the manifest; for production work, you often fix both the image and the manifest so the contract is clear at every layer.

## Capabilities and Privilege Boundaries

Linux capabilities split some root powers into named privileges. Instead of making a container fully privileged, you can grant a narrow capability such as `NET_BIND_SERVICE` when the process must bind a low-numbered port, or `NET_ADMIN` when it must configure network settings. The safer default is to drop all capabilities and add back only the ones the workload demonstrably needs. A container that does not mention capabilities gets the runtime's default set; containerd's default has fourteen, including `CHOWN`, `DAC_OVERRIDE`, `SETUID`, `SETGID`, `NET_RAW` and `NET_BIND_SERVICE`.

```yaml
securityContext:
  capabilities:
    drop:
    - ALL                # Start from an empty set
    add:
    - NET_ADMIN          # Network configuration
    - SYS_TIME           # System clock
```

Capabilities are powerful because they sit below Kubernetes in the Linux kernel. That is why "non-root" and "least privilege" are related but not identical, and the relationship has a sharp edge that surprises many engineers. `capabilities.add` and `drop` set the capability sets the container's first process starts with. A process running as UID `0` keeps them, so its effective capabilities are exactly the list you configured. A process running as a non-zero UID loses all of them when the container's command is executed, because Kubernetes and containerd do not set Linux ambient capabilities (an upstream Kubernetes issue to add them is still open). The added capabilities stay only in the bounding set, where an executable that carries file capabilities could pick them up, and `allowPrivilegeEscalation: false` switches file capabilities off too. In short: for a non-root container, `drop: [ALL]` still matters because it empties the bounding set, while `add` on its own grants the process nothing.

| Capability | Purpose |
|------------|---------|
| `NET_ADMIN` | Network configuration |
| `NET_BIND_SERVICE` | Bind to ports below the unprivileged port start (traditionally 1024) |
| `SYS_TIME` | Modify system clock |
| `SYS_PTRACE` | Debug other processes |
| `CHOWN` | Change file ownership |

The table lists common capabilities you may see in examples, not a recommendation to use them casually. `NET_BIND_SERVICE` is much narrower than `NET_ADMIN`, and `SYS_TIME` is rarely appropriate for an application container. `SYS_PTRACE` can be useful for debugging tools but is risky in normal workloads. `CHOWN` can hide image-permission problems if you use it as a crutch instead of fixing ownership during the build. When a task names a capability, write exactly that capability in `add`, and drop `ALL` unless the task says otherwise; the grader reads your manifest.

Low ports show the difference between the manifest and what the kernel decides. The network-namespace sysctl `net.ipv4.ip_unprivileged_port_start` sets the lowest port an unprivileged process may bind. containerd 2.x sets it to `0` in every pod that does not use the host network, unless the pod sets that sysctl itself (it is on the kubelet's list of safe sysctls, so `spec.securityContext.sysctls` may set it). The kind v0.33.0 node image ships containerd v2.3.4 without overriding that default, so on the lab cluster any process may bind port `80`. Other runtimes and nodes may keep the kernel default of `1024`, and this module has no source for what the exam environment's runtime does. Make the manifest carry its own reasoning: listen on a high port such as `8080` and let a Service expose port `80`; when the application must bind a low port, either set the sysctl explicitly or run the process as UID `0` with `drop: [ALL]` and `add: [NET_BIND_SERVICE]`, which the `baseline` profile allows but `restricted` refuses unless the pod uses a user namespace.

```yaml
securityContext:
  allowPrivilegeEscalation: false  # Sets no_new_privs on the container process
```

`allowPrivilegeEscalation: false` prevents a process from gaining more privileges than its parent process, including through setuid binaries and file capabilities. The field directly controls whether the Linux `no_new_privs` flag is set on the container process. It is a strong default for application containers because ordinary services should not need to turn a lower-privilege start into a higher-privilege runtime state. It cannot take effect on a container that is privileged or has `CAP_SYS_ADMIN`; for those, privilege escalation is always allowed.

```yaml
securityContext:
  privileged: true      # Full host access (DANGEROUS - rarely needed)
```

`privileged: true` is the opposite end of the spectrum. It gives the container every capability and access to the host's devices, bypassing the normal confinement model. Some node-level system agents need that kind of access, but most CKAD application pods do not. If a task asks for a capability, add the capability; if it asks for non-root execution, privileged mode is almost certainly the wrong direction.

Which approach would you choose here and why: granting `privileged: true` to let a container adjust iptables rules, or dropping all capabilities and adding only `NET_ADMIN`? The second approach is the minimum-privilege answer because it grants the specific kernel operation without giving the container every privileged operation available. Remember the edge above: the iptables process must run as UID `0` for the added capability to be effective. You should still ask whether the application should be changing iptables at all, but the manifest-level choice is clear.

```yaml
securityContext:
  capabilities:
    drop:
    - ALL
    add:
    - NET_BIND_SERVICE
```

The "drop all, add specific" pattern is easy to defend because it makes the exception visible. Reviewers do not need to guess which default capabilities the runtime supplied, and future maintainers can see exactly why a capability was added. In CKAD work, this pattern also prevents accidental over-granting when a question asks for one named capability and nothing more.

Capabilities interact with other controls rather than replacing them. You can run as a non-root UID, disallow privilege escalation, use a read-only root filesystem, apply a seccomp profile and still add one specific capability when needed. That layered approach is practical because each field handles a different failure mode: identity controls the process owner, privilege escalation controls runtime changes, capabilities control kernel powers, seccomp filters system calls, and filesystem settings control writable surfaces.

## Verification and Debugging Workflow

SecurityContext debugging should be evidence-driven. Start with the API object's configured fields, then inspect runtime evidence inside the container if it starts. A failed start can be caused by admission policy, image user conflicts caught by the kubelet's `runAsNonRoot` check, or the process failing after it starts. A running container with permission errors needs a different path: inspect UID, groups, mount ownership, and the exact directory that failed.

```bash
# Check the identity the process runs with
kubectl exec my-pod -- id
# uid=1000 gid=3000 groups=2000,3000

# Check owner, group and mode of a volume mount
kubectl exec my-pod -- stat -c '%u %g %A %n' /data
# 0 2000 drwxrwsrwx /data

# Check effective and bounding capabilities, no_new_privs and seccomp mode of PID 1
kubectl exec my-pod -- grep -E '^(CapEff|CapBnd|NoNewPrivs|Seccomp):' /proc/1/status

# Read the identity the kubelet recorded when the container started
kubectl get pod my-pod -o jsonpath='{.status.containerStatuses[0].user.linux}{"\n"}'
```

The `id` command tells you the process identity that Linux is actually using. The `stat` line tells you whether the target path is writable by that identity or one of its groups. The `/proc/1/status` lines are lower-level: `CapEff` and `CapBnd` are hexadecimal bit masks of capabilities (all zeros means none), `NoNewPrivs: 1` means `allowPrivilegeEscalation: false` took effect, and `Seccomp: 2` means a seccomp filter is active while `0` means none. For CKAD speed, the first two commands usually solve most SecurityContext permission questions.

Do not skip `kubectl describe pod` when a container fails before you can exec into it. Events say whether the kubelet refused the container because it would run as root, whether a volume mount failed, or whether the container entered a crash loop after the process started. The difference matters because a `runAsNonRoot` refusal is fixed in the manifest or the image user, while an application crash may require writable paths or image-level permission changes. An admission refusal leaves no pod to describe at all: read the error `kubectl` printed, or for a Deployment, the ReplicaSet's `FailedCreate` events.

```yaml
# Pod-level
spec:
  securityContext:
    runAsUser: 1000
    runAsGroup: 3000
    fsGroup: 2000
    runAsNonRoot: true
    seccompProfile:
      type: RuntimeDefault

# Container-level
containers:
- name: app
  securityContext:
    allowPrivilegeEscalation: false
    readOnlyRootFilesystem: true
    privileged: false
    capabilities:
      drop: ["ALL"]
      add: ["NET_BIND_SERVICE"]   # only when the task needs it; effective only for UID 0
```

This quick reference is intentionally split by level. If you are editing quickly during an exam, it reminds you not to put `fsGroup` under an individual container and not to bury container-only settings at the wrong level. `kubectl` refuses a pod-only field under a container (and the reverse) as an unknown field, but other mistakes are subtler because a valid value at the wrong level changes the wrong scope.

When you inspect a live pod, prefer direct questions over broad dumps. `kubectl get pod secure-pod -o yaml` is useful, but it can bury the relevant lines in a long document. A focused JSONPath can be faster when you know the field, while `describe` is better for events and high-level state. The key is to move from symptom to evidence, not from symptom to guess.

```bash
kubectl get pod secure-pod -o jsonpath='{.spec.securityContext}{"\n"}'
kubectl get pod secure-pod -o jsonpath='{.spec.containers[0].securityContext}{"\n"}'
kubectl get pod secure-pod -o jsonpath='{.status.containerStatuses[0].state}{"\n"}'
kubectl describe pod secure-pod
```

If a pod runs as the wrong user, inspect both pod and container contexts before editing. If a volume is not writable, inspect `id`, the mount path, and the pod-level `fsGroup`. If a read-only root breaks startup, identify the exact path being written and mount a volume there. If the issue involves privileged behavior, compare the requested operation with the current capabilities, and with the process's UID, instead of jumping directly to `privileged: true`.

## Worked Example: Designing a Secure Pod

Exercise scenario: you receive a CKAD task that asks for a pod named `secure-pod` running a web server image, with a non-root UID, no privilege escalation, a read-only root filesystem, writable temporary directories, and a manifest that a `restricted` namespace admits. The naive version sets `runAsNonRoot: true` and `readOnlyRootFilesystem: true`, then fails twice: admission refuses it for the missing capability drop, privilege escalation and seccomp fields, and once those are added, the server fails because it cannot write its runtime paths. The successful version pairs each restriction with the minimal supporting configuration.

The first decision is identity. Because the task requires non-root behavior, set `runAsNonRoot: true` and a numeric `runAsUser` that matches the image's ownership, rather than relying on the image default. The second decision is writable paths. Because the root filesystem is read-only, add `emptyDir` mounts for the paths the server writes at runtime, which for the unprivileged NGINX image is only `/tmp`. The third decision is privilege. Because the application does not need extra kernel powers, disable privilege escalation, drop all capabilities and set `seccompProfile: RuntimeDefault` so the runtime's default system call filter applies.

This example is not asking you to memorize NGINX internals. It is teaching the diagnostic shape that applies to many images: after you lock down identity and the root filesystem, watch for specific paths that still need runtime writes. Mount only those paths, keep the rest of the image immutable, and leave capability additions out unless the task gives you a concrete reason.

The resulting manifest is the `secure-pod` example in the filesystem section, and it is deliberately CKAD-friendly. It uses one pod, one container, clear numeric IDs, and one explicit volume mount. During verification, check that the pod is `Running` and `Ready` with `kubectl get pod secure-pod`, run `kubectl exec secure-pod -- id` to confirm identity, and run `kubectl exec secure-pod -- touch /test` to confirm the root remains read-only: the last command must fail with `Read-only file system`. A log line saying the server started is a hint; the pod status and the commands you run in the container are the proof.

The same reasoning also applies when you are repairing an existing manifest. Read the current fields, identify which requirement is missing, and make the smallest change that satisfies that requirement without weakening another one. Adding an `emptyDir` to `/tmp` is a small change. Removing `readOnlyRootFilesystem` because one path needs writes is a broad weakening, and broad weakenings are rarely the correct answer in an exam or in review.

## Policy Context and Exam Triage

SecurityContext is workload configuration, not cluster policy, but the two meet at admission time. A namespace can enforce a Pod Security Standard through Pod Security Admission, which checks the pod before it is stored, and a pod that violates that policy never exists, so it never gets a running container. That is why the first debugging question is whether Kubernetes rejected the pod specification or whether the container process started and then failed. The same YAML field can be part of both stories, but the evidence appears in different places.

Kubernetes Pod Security Admission uses namespace labels to apply the Pod Security Standards `privileged`, `baseline` and `restricted` in `enforce`, `audit` and `warn` modes. As a CKAD candidate, you are not expected to administer the whole admission system (Module 4.7 covers the labels and modes), but you are expected to write workloads that survive restricted environments. When a namespace enforces `restricted`, every Linux container, including init and ephemeral containers, must meet the `baseline` rules plus these SecurityContext rules:

| `restricted` rule | What the pod must say | Check name in the refusal |
|---|---|---|
| No privilege escalation | `allowPrivilegeEscalation: false` on every container | `allowPrivilegeEscalation != false` |
| Capabilities | `capabilities.drop` contains `ALL` on every container; `add` may contain only `NET_BIND_SERVICE` | `unrestricted capabilities` |
| Non-root | `runAsNonRoot: true` for every container, set on the container or inherited from the pod; an explicit `false` at either level is refused | `runAsNonRoot != true` |
| No UID 0 | `runAsUser` unset or non-zero everywhere | `runAsUser=0` |
| Seccomp | `seccompProfile.type` of `RuntimeDefault` or `Localhost` for every container, set on the container or inherited from the pod; `Unconfined` at either level is refused | `seccompProfile` |
| Volume types | only `configMap`, `csi`, `downwardAPI`, `emptyDir`, `ephemeral`, `image`, `persistentVolumeClaim`, `projected` and `secret` | `restricted volume types` |

The `baseline` rules underneath forbid `privileged: true`, host namespaces, `hostPath` volumes, host ports, capabilities outside a short default list, an `Unconfined` seccomp or AppArmor profile, a `procMount` other than `Default`, and unsafe sysctls. Two exceptions matter for application authors. A Windows pod (`spec.os.name: windows`) skips the Linux-only rules. A pod that sets `hostUsers: false` runs in its own user namespace, where UID `0` in the container is not UID `0` on the node, so policy versions from 1.35 on drop the `runAsNonRoot` and `runAsUser` rules for it; the other rules still apply. Those versions also let `baseline` admit `procMount: Unmasked` for such a pod, while `restricted` adds its own check that keeps refusing it. <!-- exam-version-literal: historical 1.35 -->

Admission errors are more actionable than they first appear. For a pod that already sets `runAsNonRoot: true` and a non-zero `runAsUser` but nothing else, the refusal looks like `pods "web" is forbidden: violates PodSecurity "restricted:latest": allowPrivilegeEscalation != false (container "app" must set securityContext.allowPrivilegeEscalation=false), unrestricted capabilities (container "app" must set securityContext.capabilities.drop=["ALL"]), seccompProfile (pod or container "app" must set securityContext.seccompProfile.type to "RuntimeDefault" or "Localhost")`. `restricted:latest` is the level and the policy version from the namespace labels: `latest` unless an `enforce-version` label pins one, as in Module 4.7's lab. Each failed check gives its name and, in parentheses, the container and the exact field to set, so you can repair the manifest field by field; a pod with no SecurityContext at all would also get `runAsNonRoot != true`. A namespace in `warn` mode returns the same text as a warning that starts with `would violate PodSecurity`, and admits the pod.

Runtime errors tell a different story because the pod was admitted. A log line about failing to write a cache file is not an admission failure; it is the process meeting Linux permissions. A crash after enabling a read-only root filesystem is not proof that the policy is too strict; it is evidence that the manifest has not declared all writable runtime paths. A `CreateContainerConfigError` naming `runAsNonRoot` is the kubelet's check, which runs on every node whatever the namespace policy. Keeping those categories separate prevents you from fixing a runtime path problem by weakening admission-facing security controls.

Exercise scenario: a pod is accepted in a development namespace but rejected in a restricted practice namespace. The manifest runs as UID `1000`, but one sidecar sets `allowPrivilegeEscalation: true` and adds `SYS_PTRACE` for debugging. The correct repair is not to change the main container identity. The correct repair is to remove or justify the sidecar privilege settings, because the rejection names that sidecar under `allowPrivilegeEscalation != false` and `unrestricted capabilities`.

The same reasoning helps with warnings. Some clusters configure Pod Security labels in warn or audit mode before they enforce the policy. A warning is not a pass; it is a preview of a future rejection. If you see a warning about a SecurityContext field while practicing, treat it as a free hint. Repair the manifest while the workload still starts, then verify that the warning disappears before relying on the pod in a stricter namespace.

Use Pod Security Admission terminology rather than older PodSecurityPolicy assumptions. PodSecurityPolicy was removed from Kubernetes years ago, so a modern CKAD answer should not depend on creating or binding a PSP object. For workload authors, the practical outcome is simpler: write pod specs that satisfy the namespace policy directly. SecurityContext fields are the workload-side controls you can edit without needing cluster-admin permissions.

When an exam task mentions a restricted namespace, read that as a constraint on the manifest design. Start with non-root identity and a seccomp profile, avoid privileged mode, disable privilege escalation, drop capabilities, and provide explicit writable paths if you enable a read-only root. Then check whether the task asks for a specific exception. If it does not, do not add one. A manifest that passes without an exception is easier to explain and less likely to collide with admission.

There is one subtle trap: admission validates fields without knowing every runtime file permission problem, and without reading the image. A pod can satisfy restricted policy and still fail because the image writes to a root-owned directory, or because `runAsNonRoot: true` without a `runAsUser` meets an image that runs as root. That is not a policy failure; it is an image and filesystem contract failure. The repair is to set a numeric `runAsUser`, mount the required writable path, configure the application to write somewhere appropriate, or rebuild the image with ownership that matches the configured UID.

Use a two-column mental checklist even when you do not write it down. On the policy side, ask whether the manifest uses forbidden privileges, allows escalation, runs as root, keeps broad capabilities or lacks a seccomp profile. On the runtime side, ask whether the process identity can read and write the paths it actually needs. A secure pod must satisfy both columns. Passing admission is necessary, but it does not prove the application has the right writable directories.

This policy context is also why SecurityContext belongs in application reviews. The fields are close to the workload, but they express cluster-wide expectations about blast radius and isolation. A reviewer can compare the declared exception with the application need: a web server may need a writable cache directory, but it should not need `SYS_TIME`; a metrics sidecar may need a mounted socket, but it should not automatically receive privileged mode. That review discipline turns YAML fields into enforceable engineering decisions.

### Newer Fields You May Meet

The fields above are the stable core that CKAD tasks use. A few newer fields also appear in current documentation and in manifests you will read; know what each is for, and check the cluster before relying on node support.

> **Feature-state snapshot — as of 2026-12, checked against the Kubernetes v1.37.0 feature gates and the 1.35 to 1.37 changelogs. Feature states and node support change between releases; verify against the documentation for your cluster's version before relying on specifics.** <!-- exam-version-literal: historical 1.35 1.37 --> <!-- exam-version-literal: example 1.37 -->

| Field (level) | What it gives an application author | State in Kubernetes 1.37 <!-- exam-version-literal: example 1.37 --> |
|---|---|---|
| `seccompProfile` (both) | `RuntimeDefault`, `Localhost` (with `localhostProfile`) or `Unconfined`; without it the container runs unconfined unless the node's kubelet enables `seccompDefault`, which is off by default | Stable; the old seccomp annotations have done nothing since 1.27, and the API server warns about them <!-- exam-version-literal: historical 1.27 --> |
| `appArmorProfile` (both) | `RuntimeDefault`, `Localhost` or `Unconfined` on nodes with AppArmor | Stable; the `container.apparmor.security.beta.kubernetes.io/<container>` annotation is deprecated since 1.30, and the API server warns about it <!-- exam-version-literal: historical 1.30 --> |
| `hostUsers: false` (pod `spec`) | Runs the pod in a user namespace, so UID `0` inside maps to an unprivileged UID on the node; needs Linux 6.3 or later, containerd 2.0 or CRI-O 1.25 or later, and runc 1.2 or crun 1.9 or later <!-- exam-version-literal: example 1.25 --> | `UserNamespacesSupport` GA since 1.36 <!-- exam-version-literal: historical 1.36 --> |
| `supplementalGroupsPolicy` (pod) | `Merge` (default) adds the image's `/etc/group` memberships; `Strict` attaches only the groups the spec names | GA since 1.35; the task page still labels it beta <!-- exam-version-literal: historical 1.35 --> |
| `procMount` (container) | `Unmasked` exposes the container's `/proc` without the runtime's masked paths; validation accepts it only with `hostUsers: false`, `baseline` then admits it and `restricted` still refuses it | `ProcMountType` GA since 1.36 <!-- exam-version-literal: historical 1.36 --> |
| `fsGroupChangePolicy` (pod) | `OnRootMismatch` skips the recursive ownership change when the volume root already matches; `Always` is the default | Stable since 1.23 <!-- exam-version-literal: historical 1.23 --> |
| `seLinuxChangePolicy` (pod) and SELinux mount labelling | On SELinux nodes, the kubelet mounts volumes with the right label instead of relabelling every file; `Recursive` opts a pod out | `SELinuxChangePolicy` GA since 1.36; `SELinuxMount` GA and on by default in 1.37, which the changelog marks as action required for SELinux clusters <!-- exam-version-literal: historical 1.36 1.37 --> |

## Patterns & Anti-Patterns

SecurityContext patterns are useful only when they preserve a specific property. "Secure everything" is too vague to guide a manifest edit, so each pattern below names the situation where it applies and the tradeoff it introduces. The common theme is explicit least privilege: state the user, state the writable paths, state the capabilities and the seccomp profile, and let Kubernetes reject configurations that violate the contract.

| Pattern | When to Use | Why It Works | Scaling Consideration |
|---------|-------------|--------------|-----------------------|
| Pod-level identity and seccomp defaults | All containers can share the same UID, GID, volume group and seccomp profile | Reduces repeated YAML while keeping the pod contract visible | Sidecars with different image ownership may need container overrides |
| Read-only root plus named writable mounts | Application needs runtime scratch paths but should not mutate image files | Keeps the image layer immutable while allowing expected writes | Document every writable path so later changes do not add hidden state |
| Drop all capabilities and add one back | A workload needs one named kernel permission | Makes the exception reviewable and avoids runtime defaults | Tie each addition to an application requirement, and check that the process's UID can use it |
| High container port behind a Service | A web server would otherwise need port 80 | Needs no capability and no sysctl, and passes `restricted` | The Service's `port` and `targetPort` carry the mapping |
| Runtime verification after manifest edits | Security fields were changed under time pressure | Confirms the effective UID, groups, capabilities and writable paths | Automate checks in CI for repeated workloads, but know the manual commands |

Anti-patterns usually come from trying to fix a symptom without identifying the layer that caused it. A pod that cannot write to a mounted volume does not automatically need root. A container that needs port binding does not automatically need privileged mode. A startup failure after `runAsNonRoot` does not mean the setting is bad; it means the image or manifest still wants root.

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Setting `privileged: true` to fix unknown errors | Grants broad host-level access and hides the real failure | Inspect the error, events, UID, groups, paths, and capabilities first |
| Using `runAsNonRoot` without a numeric UID | An image without a numeric non-root user fails at container creation | Pair it with `runAsUser: 1000` or another known non-zero UID |
| Disabling `readOnlyRootFilesystem` for one write path | Makes the whole image layer mutable again | Mount an `emptyDir` or suitable volume at the required path |
| Adding broad capabilities before testing | Gives the process kernel powers it may not need | Drop all capabilities, then add only the named requirement |
| Adding a capability to a non-root container and calling it done | The process's effective set stays empty, so the operation still fails | Run that process as UID `0` with `drop: [ALL]` plus the one capability, or remove the need |

These patterns scale because they keep troubleshooting local. When a pod fails, you can ask which promise is broken: identity, writable path, capability, seccomp or privilege escalation. When the answer is local, the fix is usually local too. That habit matters in larger clusters, where a quick but broad relaxation can create a policy exception that outlives the original incident.

## Decision Framework

Use this framework when you are deciding where to place a setting or how to repair a failure. The goal is not to make every workload identical. The goal is to make every workload explicit enough that Kubernetes, reviewers, and future operators can understand the security boundary. Move from admission to identity to filesystem to privileges because that order matches the most common CKAD symptoms.

```
Start with the symptom
        |
        v
Was the pod refused when you created it ("violates PodSecurity", FailedCreate)?
        |
        +-- yes --> Add the fields the refusal names (APE false, drop ALL, runAsNonRoot, seccompProfile)
        |
        +-- no  --> Does the container fail before the process starts (CreateContainerConfigError)?
                       |
                       +-- yes --> Read the message: runAsNonRoot vs runAsUser 0 or image user
                       |
                       +-- no  --> Can the process write the path it needs?
                                      |
                                      +-- no  --> Check id, stat, fsGroup, and writable volume mounts
                                      |
                                      +-- yes --> Does the app need a kernel-level operation?
                                                     |
                                                     +-- yes --> Drop ALL, add the named capability (UID 0 process)
                                                     |
                                                     +-- no  --> Keep privilege escalation false and root read-only
```

The first two branches separate configuration rejection from application behavior. If the pod never exists or the container never starts, `kubectl exec` cannot help yet, so the error text, status and events come first. If the process starts and then logs permission errors, the kernel is already enforcing identity and filesystem rules, so your evidence should come from `id`, directory ownership, and the specific write target.

| Question | Choose This | Avoid This |
|----------|-------------|------------|
| Do all containers share the same UID and GID? | Pod-level `runAsUser` and `runAsGroup` | Repeating identical values in every container without reason |
| Does one container need a different UID? | Container-level `runAsUser` override | Changing the pod default and breaking other containers |
| Does a mounted volume need group write access? | Pod-level `fsGroup` | Trying to set `fsGroup` under one container |
| Does the image need `/tmp` while root is read-only? | `emptyDir` mounted at `/tmp` | Disabling `readOnlyRootFilesystem` globally |
| Does the process need one kernel privilege? | Drop `ALL`, add the named capability, and check the process's UID | Setting `privileged: true` |
| Must the namespace's `restricted` profile admit it? | `seccompProfile: RuntimeDefault` plus the container rules | Asking for a namespace exemption |

The framework also tells you when SecurityContext is not the only answer. If the image writes into hard-coded root-owned application directories, a manifest can mount over those paths, but the better long-term fix may be rebuilding the image with correct ownership and configurable paths. Kubernetes can enforce a safer runtime, yet image design still determines how easy that runtime is to achieve.

For CKAD speed, memorize the decision order rather than every possible field. Admission refusals list the fields to add. Identity failures need `runAsUser`, `runAsGroup`, and `runAsNonRoot`. Volume permission failures point toward `fsGroup` and directory ownership. Read-only filesystem failures point toward explicit writable mounts. Privilege requests point toward capabilities first and privileged mode only when a workload is truly a node-level system component.

## Did You Know?

- Kubernetes documents SecurityContext separately for pods and containers because `PodSecurityContext` and `SecurityContext` are different API objects with overlapping but non-identical fields.
- `NET_BIND_SERVICE` exists because Unix-like systems restrict binding ports below `net.ipv4.ip_unprivileged_port_start` (by default `1024`) to privileged processes. containerd 2.x sets that sysctl to `0` in every pod network namespace unless told otherwise, which is why a non-root web server can bind port `80` on many practice clusters even though its effective capability set is empty.
- `allowPrivilegeEscalation: false` sets the Linux `no_new_privs` flag, which stops setuid binaries and file capabilities from raising a process's privilege when it executes another program; `NoNewPrivs: 1` in `/proc/1/status` shows it.
- `fsGroup` changes the group of supported mounted volumes and sets the setgid bit on their directories, so files created later inherit the group; it never touches files already baked into the container image layer, nor `hostPath` or NFS volumes.

## Common Mistakes

Most SecurityContext mistakes are small YAML choices with large runtime effects. The fix is usually not to remove security controls, but to put the right control at the right level and verify the result with one concrete command. Use this table as a debugging checklist when a pod fails under a restricted policy or starts with file permission errors.

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| `runAsNonRoot` with an image that still runs as root | The flag validates non-root behavior but does not choose a UID | Add a numeric non-zero `runAsUser`, re-create the pod, then verify with `kubectl exec POD -- id` |
| `readOnlyRootFilesystem` without writable runtime mounts | The image writes temp files, sockets, caches, or PID files under root paths | Mount `emptyDir` volumes at the exact writable paths, such as `/tmp` |
| Not dropping capabilities before adding one | Runtime defaults leave more kernel powers than the workload needs, and `restricted` refuses it | Set `capabilities.drop: ["ALL"]`, then add only the named capability |
| Expecting an added capability to work for a non-root UID | Kubernetes sets no ambient capabilities, so the process's effective set stays empty | Run that process as UID `0` with `drop: [ALL]`, use a high port, or set the sysctl the task allows |
| Forgetting `seccompProfile` in a restricted namespace | It is the one `restricted` rule that is not about users or capabilities | Set `seccompProfile.type: RuntimeDefault` at pod level |
| Confusing pod-level and container-level context | Some fields overlap, while others are valid only at one level | Put shared defaults and `fsGroup` at pod level; put privilege controls at container level |
| Using `privileged: true` as a generic fix | It bypasses many normal isolation boundaries and hides the real requirement | Identify whether the workload needs identity, filesystem, or one capability change |
| Setting `fsGroup` to fix image-layer permissions | `fsGroup` is aimed at supported volumes, not files baked into the image | Rebuild the image with correct ownership or mount a writable volume at the path |
| Ignoring events when a pod never starts | There is no container process to inspect yet, so `exec` cannot work | Use `kubectl describe pod` and read the waiting reason and message before changing YAML |

## Quiz

<details>
<summary>Question 1: Your pod sets <code>runAsNonRoot: true</code>, the API server accepts it, but the container stays in <code>CreateContainerConfigError</code> with a message saying the image will run as root. What is the problem, and what manifest change should you make?</summary>

`runAsNonRoot: true` is a check the kubelet runs before it creates the container, not a UID assignment. With no `runAsUser` set, the kubelet reads the image's user, finds root (or no user at all, which means root), and refuses with `container has runAsNonRoot and image will run as root`. Add an explicit numeric non-zero `runAsUser`, such as `1000`, at the pod or container level, and re-create the pod, because its SecurityContext cannot be changed in place. If the image then hits file permission errors, keep the non-root setting and repair writable paths or image ownership instead of removing the guardrail.

</details>

<details>
<summary>Question 2: After enabling <code>readOnlyRootFilesystem: true</code>, a web server fails with <code>Read-only file system</code> while writing its cache directory. How do you keep the security benefit and make the pod start?</summary>

Keep the read-only root filesystem and mount a writable volume at the specific path that needs runtime writes. An `emptyDir` at that cache directory is appropriate, and the server may need others for its PID file or temporary files; an image built for this, such as the unprivileged NGINX image that keeps all of them under `/tmp`, needs only one. Disabling `readOnlyRootFilesystem` would make the whole image layer mutable again, which is a broader change than the symptom requires. The correct fix preserves the restriction and documents the expected writable directories.

</details>

<details>
<summary>Question 3: A pod has <code>spec.securityContext.runAsUser: 1000</code>. Container A has no container SecurityContext, while Container B sets <code>runAsUser: 2000</code>. Which UID does each container use, and what should you inspect next if a shared volume is not writable?</summary>

Container A inherits UID `1000` from the pod-level SecurityContext, while Container B runs as UID `2000` because the container-level field overrides the pod default for that container. If a shared volume is not writable, inspect the pod-level `fsGroup`, the process groups with `id`, and the directory's group and mode with `stat` or `ls -la`. The UID override explains process identity, but volume access often depends on group ownership. Changing both containers to root would hide the real volume permission issue.

</details>

<details>
<summary>Question 4: A container running as UID <code>1000</code> with <code>allowPrivilegeEscalation: false</code> must bind port <code>80</code>. A teammate adds <code>NET_BIND_SERVICE</code> to <code>capabilities.add</code>, and <code>/proc/1/status</code> still shows <code>CapEff: 0000000000000000</code>. Why, and what are the least-privilege options?</summary>

Kubernetes and containerd set no ambient capabilities, so a process that runs as a non-zero UID loses its configured capabilities when the container's command is executed; the addition stays only in the bounding set, and `allowPrivilegeEscalation: false` also blocks file capabilities. The simplest option is to listen on a high port such as `8080` and let a Service expose port `80`. If the process really must bind port `80`, either rely on an explicit `net.ipv4.ip_unprivileged_port_start` setting (containerd 2.x sets it to `0` by default; a pod can set it through `spec.securityContext.sysctls`) or run that process as UID `0` with `drop: [ALL]` and `add: [NET_BIND_SERVICE]`, which `restricted` refuses unless the pod uses `hostUsers: false`. `privileged: true` is never the answer for a port.

</details>

<details>
<summary>Question 5: A pod starts successfully as UID <code>1000</code>, but <code>touch /data/file</code> fails with permission denied on a volume mounted at <code>/data</code>. What do you check and change?</summary>

First run `id` inside the container and `stat -c '%u %g %A' /data` to compare the process UID and groups with the directory owner, group and mode. If the directory needs group access for the pod, set a pod-level `fsGroup` so the kubelet gives the volume that group, adds group write permission and the setgid bit. `fsGroup` is the right lever for volumes whose plugin supports ownership management, such as `emptyDir` and most block-backed persistent volumes, while `runAsUser` controls the process UID. If the volume is a `hostPath` or NFS share, `fsGroup` changes nothing and the ownership must be fixed where the data lives.

</details>

<details>
<summary>Question 6: You inspect a manifest and find <code>fsGroup</code> under <code>containers[0].securityContext</code>. Why is that wrong, and where should the setting live?</summary>

`fsGroup` is pod-scoped because it affects the pod's mounted volumes and every container's groups, not just one container's process. The container-level `SecurityContext` type has no such field, so `kubectl` refuses the manifest with `strict decoding error: unknown field`; with validation turned off the field would be dropped silently. It belongs under `spec.securityContext`, alongside other pod-level defaults. Container-level SecurityContext is the place for fields such as `allowPrivilegeEscalation`, `readOnlyRootFilesystem`, and per-container capability changes.

</details>

<details>
<summary>Question 7: A restricted namespace refuses a pod that sets <code>privileged: true</code>, but the workload only needs to inspect its own process identity and write temporary files. How would you redesign the pod so that <code>restricted</code> admits it?</summary>

Remove `privileged: true` because the described workload does not need host-level access. Set `runAsNonRoot: true` with a numeric `runAsUser` and `seccompProfile.type: RuntimeDefault` at pod level, and on the container set `allowPrivilegeEscalation: false`, `capabilities.drop: ["ALL"]`, and `readOnlyRootFilesystem: true` if the image can support it. Add an `emptyDir` at `/tmp` or any other documented temporary path; `emptyDir` is one of the volume types `restricted` allows. Leaving out `seccompProfile` is the most common reason such a redesign is still refused.

</details>

<details>
<summary>Question 8: <code>kubectl apply</code> of a bare pod that meets every other <code>restricted</code> rule into a namespace labelled <code>pod-security.kubernetes.io/enforce=restricted</code> fails with <code>violates PodSecurity "restricted:latest": seccompProfile (pod or container "app" must set securityContext.seccompProfile.type to "RuntimeDefault" or "Localhost")</code>. What does each part of the message tell you, and is there a pod to describe?</summary>

`restricted:latest` is the enforced level and policy version (`latest` because no `enforce-version` label pins one). `seccompProfile` is the failed check, and the text in parentheses names the container and the exact field and values that satisfy it. Admission refused the request, so the pod was never stored: there is nothing to describe or exec into, and the fix is to add `seccompProfile.type: RuntimeDefault` (at pod level for every container) and apply again. If a Deployment had created the pod, the same text would appear in a `FailedCreate` event on its ReplicaSet.

</details>

## Hands-On Exercise

Exercise scenario: read a non-root process's identity and a volume's group from inside the container, prove that a read-only root refuses writes while an `emptyDir` accepts them, compare effective capabilities before and after `drop: [ALL]` for root and non-root processes, watch the kubelet refuse a root image under `runAsNonRoot`, and watch Pod Security Admission refuse a half-hardened pod and then admit a compliant one. Everything happens inside a kind cluster that this exercise creates and deletes.

This exercise was NOT EXECUTED for this revision of the lesson. Each task states the expected result, derived from the Kubernetes 1.37, containerd v2.3.4 and kind v0.33.0 behaviour cited in Sources, not from a recorded run: record what your cluster actually shows, and when it differs, treat the difference as the thing to explain. <!-- exam-version-literal: example 1.37 -->

### Success Criteria

- [ ] Read UID, primary GID and supplementary groups with `id`, and the `fsGroup` volume's group and setgid bit with `stat`.
- [ ] Show a write to the read-only root failing with `Read-only file system` while a write to the `emptyDir` succeeds.
- [ ] Explain `CapEff` and `CapBnd` for a root and a non-root container, with and without `drop: [ALL]`.
- [ ] Read the kubelet's `runAsNonRoot` refusal from the container's status and event, then fix it with a numeric UID.
- [ ] Show `restricted` refusing a half-hardened pod and admitting a compliant one, and prove `no_new_privs` and seccomp inside it.
- [ ] Remove the lab cluster and its run directory with the ownership-checked cleanup.

### Setup

You need Docker with a running daemon on a cgroup v2 host, kind v0.33.0, and a `kubectl` client from 1.36 to 1.38, which keeps it inside the one-minor version skew of the Kubernetes 1.37 node image. The Kubernetes 1.37 kubelet refuses to start on cgroup v1 by default, so the block checks the cgroup version Docker reports. Use one Bash session for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

The block first refuses to run if this shell already records a lab cluster, so a second Setup cannot overwrite the first run's names. It checks the `kubectl` client minor and stops outside 1.36 to 1.38, checks that Docker answers and reports cgroup version 2, and records the ID of the Docker daemon that answered, so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon. Each refusal prints its reason and leaves the block with a non-zero exit status, so a script or an `&&` chain that runs the exercise stops there instead of going on without a cluster. It makes a private, empty directory with `mktemp -d` and derives a per-run cluster name from that directory's random suffix, so two runs never share a name. It creates the cluster with the Docker provider from the `kindest/node:v1.37.0` image pinned by digest (the digest the kind v0.33.0 release notes publish for that image, recorded in `docs/pins/kubernetes.yaml`) and writes the cluster's kubeconfig only into the run's directory, so your usual kubeconfig is not changed. It then creates two namespaces: `sc-lab` for Tasks 1 to 4 and Drills 1 to 5, and `sc-restricted` for Task 5 and Drill 6. <!-- exam-version-literal: example 1.36 1.38 -->

The block defines `sclab`, which runs `kubectl` with this run's kubeconfig, its context `kind-<cluster name>`, and a `kubectl` cache directory inside the run directory on every call, so discovery and HTTP caches for this cluster never land in your home directory; every task names its namespace with `--namespace`. Every lab Pod uses the `busybox:1.37.0` image pinned by its Docker Hub index digest, because it is small, runs as root unless told otherwise, and has the `id`, `stat`, `touch`, `grep` and `timeout` commands the tasks need; that tag is a BusyBox release, not a Kubernetes version. Commands run in a container go through `timeout 20`, so a stuck command ends with a non-zero exit status instead of hanging the session. The block also defines `sclab_refused TEXT COMMAND...` for the steps that must be refused: it runs the command inside an `if`, so the refusal is the normal path and does not end a shell that has `errexit` set, prints `Refused as expected:` and returns success only when the command fails and its output contains `TEXT`, and otherwise prints an `UNEXPECTED:` line and returns failure. A refusal for some other reason, such as a lost connection or a timeout, therefore never passes for the one the task is about, and every task chains its steps with `&&`, so nothing after a failed step runs.

```bash
sclab() {
  command kubectl --kubeconfig "${SCLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$SCLAB_DIR/cache" \
    --context "kind-${SCLAB_CLUSTER:?run the Setup block first}" "$@"
}
sclab_refused() {
  local expected=$1 out
  shift
  if out=$("$@" 2>&1); then
    printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$expected"* ]]; then
    printf 'UNEXPECTED: the command failed without "%s":\n%s\n' "$expected" "$out" >&2
    return 1
  fi
  printf 'Refused as expected: %s\n' "$out"
}
sclab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${SCLAB_CREATED:-} || -n ${SCLAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${SCLAB_CLUSTER:-unknown}'; run sclab_cleanup first." >&2; false
elif [[ -z $sclab_minor || $sclab_minor -lt 36 || $sclab_minor -gt 38 ]]; then
  echo "kubectl client minor '${sclab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! sclab_cgroup=$(docker info --format '{{.CgroupVersion}}' 2>/dev/null); then
  echo 'This lab needs a running Docker daemon; start it first.' >&2; false
elif [[ $sclab_cgroup != 2 ]]; then
  echo "Docker reports cgroup version '${sclab_cgroup}'; the Kubernetes 1.37 kubelet needs a cgroup v2 host." >&2; false
elif ! SCLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $SCLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset SCLAB_DOCKER_ID; false
else
  SCLAB_DIR=$(mktemp -d /tmp/ckad-sclab.XXXXXXXX) &&
    SCLAB_CLUSTER=ckad-sclab-$(printf %s "${SCLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$SCLAB_DOCKER_ID" > "$SCLAB_DIR/docker-id" &&
    printf 'SCLAB_DIR=%s\nSCLAB_CLUSTER=%s\nSCLAB_DOCKER_ID=%s\n' "$SCLAB_DIR" "$SCLAB_CLUSTER" "$SCLAB_DOCKER_ID" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$SCLAB_CLUSTER" \
      --kubeconfig "$SCLAB_DIR/kubeconfig" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    SCLAB_CREATED=true &&
    sclab create namespace sc-lab &&
    sclab create namespace sc-restricted &&
    sclab wait --for=create serviceaccount/default --timeout=30s --request-timeout=5s --namespace sc-lab &&
    sclab wait --for=create serviceaccount/default --timeout=30s --request-timeout=5s --namespace sc-restricted &&
    sclab version
fi
```

Continue only when the block printed the `SCLAB_DIR=...`, `SCLAB_CLUSTER=...` and `SCLAB_DOCKER_ID=...` lines, kind reported the cluster ready, `namespace/sc-lab created`, `namespace/sc-restricted created` and then two `serviceaccount/default condition met` lines appeared, and `sclab version` shows a server version of `v1.37.0`. Stop if `kind create cluster` fails. If kind reports that nodes already exist for a cluster with this name, that cluster is not this run's, so do not use or delete it: remove the empty directory with `kept_id=$(<"$SCLAB_DIR/docker-id"); rm -f "$SCLAB_DIR/docker-id" && rmdir "$SCLAB_DIR" && unset SCLAB_DIR SCLAB_CLUSTER SCLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$SCLAB_DIR/docker-id"; false; }`, and run Setup again for a new name. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$SCLAB_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for this run's name. When a creation step fails, kind tries to delete the nodes (unless you passed `--retain`) but ignores an error from that attempt, and it does not try at all when only the final kubeconfig export fails, so the cluster can survive a failed Setup. If `kind get clusters` itself fails, for example because Docker stopped, it lists nothing and proves nothing: keep the directory and variables and run it again once Docker answers. If the name is listed, it is this run's cluster, because the name comes from this run's private directory and kind refused no existing name: run `SCLAB_CREATED=true` and then the Cleanup block at the end of this exercise. If the listing succeeds and does not show the name, remove the run's directory with `rm -f "$SCLAB_DIR/kubeconfig"; kept_id=$(<"$SCLAB_DIR/docker-id"); rm -f "$SCLAB_DIR/docker-id" && rmdir "$SCLAB_DIR" && unset SCLAB_DIR SCLAB_CLUSTER SCLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$SCLAB_DIR/docker-id"; false; }`.

Setup waits up to 30 seconds each for the `default` ServiceAccount in `sc-lab` and then in `sc-restricted`. A [controller](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-controller) creates that account shortly after the namespace, and [Pod admission](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/#serviceaccount-admission-controller) rejects a Pod while the account is missing. If a wait fails, do not start Task 1. Run `sclab get serviceaccount default --namespace <name> --request-timeout=5s` for each namespace to see whether the account is still missing or the API reports an access or connection problem. Then run [Cleanup](#cleanup) in this shell, resolve any access or connection problem, and run Setup again.

`sclab` refuses to run when `SCLAB_DIR` or `SCLAB_CLUSTER` is unset, so a new terminal cannot silently fall back to another cluster: Bash prints `SCLAB_DIR: run the Setup block first` and runs nothing. Even with the variables pasted into another terminal, the lab kubeconfig contains only this run's cluster. The single kind node is named `<cluster name>-control-plane`, and kind removes the control-plane scheduling taint from a one-node cluster, so lab pods run on it.

### Task 1: Read the Process Identity and the Volume Group

Create a pod in `sc-lab` that runs as UID `1000` with primary group `3000` and `fsGroup: 2000`, and mounts an `emptyDir` at `/data`. Before running the block, predict the `id` output, the group and mode of `/data`, and the owner and group of a file the process creates there.

```bash
sclab apply --namespace sc-lab -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: ids
spec:
  terminationGracePeriodSeconds: 5
  securityContext:
    runAsUser: 1000
    runAsGroup: 3000
    fsGroup: 2000
  containers:
  - name: app
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
    volumeMounts:
    - name: data
      mountPath: /data
  volumes:
  - name: data
    emptyDir: {}
EOF
sclab wait --namespace sc-lab --for=condition=Ready pod/ids --timeout=180s &&
  sclab exec --namespace sc-lab ids -- timeout 20 id &&
  sclab exec --namespace sc-lab ids -- timeout 20 stat -c '%u %g %A %n' /data &&
  sclab exec --namespace sc-lab ids -- timeout 20 sh -c 'touch /data/probe && stat -c "%u %g %A %n" /data/probe' &&
  sclab get pod ids --namespace sc-lab -o jsonpath='{.status.containerStatuses[0].user.linux}{"\n"}'
```

Expected results: `pod/ids created`, then `pod/ids condition met` once the image is pulled. `id` prints `uid=1000 gid=3000 groups=2000,3000` (the documentation's example lists the groups in this order; treat a different order as the same result): the UID and primary group come from `runAsUser` and `runAsGroup`, and `fsGroup` was added to the groups (BusyBox's `/etc/group` lists nothing for UID `1000`, so the default `Merge` policy adds no more). The directory line is `0 2000 drwxrwsrwx /data`: root still owns it, the kubelet gave it group `2000` and set the setgid bit, shown as `s`. The file line is `1000 2000 -rw-r--r-- /data/probe`: the process owns the file, and the setgid bit made its group `2000` rather than the process's primary group `3000`. The last line is the identity the kubelet recorded, a JSON object with `"uid":1000`, `"gid":3000` and a `supplementalGroups` list containing `2000` and `3000`; an empty line means the runtime does not report it, so rely on the `id` output. Each `&&` runs the next command only when the previous one succeeded; if any step fails, read its error before going on.

- [ ] Predicted the `id` line, including where group `2000` comes from.
- [ ] Explained why the new file's group is `2000` and not `3000`.

### Task 2: Prove the Read-Only Root and Its One Writable Path

Create a pod with `readOnlyRootFilesystem: true` and an `emptyDir` at `/tmp`. It runs as root on purpose: file permissions do not stop root, so a failed write to `/` can only come from the read-only root. Predict which of the two writes fails and with which error.

```bash
sclab apply --namespace sc-lab -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: rofs
spec:
  terminationGracePeriodSeconds: 5
  containers:
  - name: app
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
    securityContext:
      readOnlyRootFilesystem: true
    volumeMounts:
    - name: tmp
      mountPath: /tmp
  volumes:
  - name: tmp
    emptyDir: {}
EOF
sclab wait --namespace sc-lab --for=condition=Ready pod/rofs --timeout=120s &&
  sclab_refused 'touch: /probe: Read-only file system' \
    sclab exec --namespace sc-lab rofs -- timeout 20 touch /probe &&
  sclab exec --namespace sc-lab rofs -- timeout 20 sh -c 'touch /tmp/probe && echo "wrote /tmp/probe"' &&
  sclab exec --namespace sc-lab rofs -- timeout 20 grep ' / ' /proc/mounts
```

The expected refusal runs through `sclab_refused`: an `UNEXPECTED:` line means the root filesystem accepted the write, so check the pod's `securityContext`, or that the write failed for another reason, which the line shows. Expected results: `pod/rofs created` and `pod/rofs condition met`. The refused write prints `Refused as expected: touch: /probe: Read-only file system` followed by `kubectl`'s `command terminated with exit code 1`. The next command prints `wrote /tmp/probe`, and the `/proc/mounts` line for `/` shows an `overlay` mount whose options start with `ro`, which is the read-only root the kubelet asked the runtime for.

- [ ] Explained why the pod runs as root in this task.
- [ ] Recorded the error and the mount options as the proof, not the pod's `Running` status.

### Task 3: Compare Effective Capabilities Before and After `drop: [ALL]`

Create one pod with four containers: `root-default` (root, capabilities untouched), `root-drop-all` (root, `drop: [ALL]`), `root-net-bind` (root, `drop: [ALL]` and `add: [NET_BIND_SERVICE]`) and `nonroot-net-bind` (UID `1000`, `drop: [ALL]`, `add: [NET_BIND_SERVICE]` and `allowPrivilegeEscalation: false`). Each container has its own process namespace, so `/proc/1/status` in each one describes that container's `sleep` process. Predict `CapEff` for every container before running the block.

```bash
sclab apply --namespace sc-lab -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: caps
spec:
  terminationGracePeriodSeconds: 5
  containers:
  - name: root-default
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
  - name: root-drop-all
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
    securityContext:
      capabilities:
        drop: ['ALL']
  - name: root-net-bind
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
    securityContext:
      capabilities:
        drop: ['ALL']
        add: ['NET_BIND_SERVICE']
  - name: nonroot-net-bind
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
    securityContext:
      runAsUser: 1000
      allowPrivilegeEscalation: false
      capabilities:
        drop: ['ALL']
        add: ['NET_BIND_SERVICE']
EOF
sclab wait --namespace sc-lab --for=condition=Ready pod/caps --timeout=120s &&
  echo '== root-default' &&
  sclab exec --namespace sc-lab caps -c root-default -- timeout 20 grep -E '^Cap(Eff|Bnd):' /proc/1/status &&
  echo '== root-drop-all' &&
  sclab exec --namespace sc-lab caps -c root-drop-all -- timeout 20 grep -E '^Cap(Eff|Bnd):' /proc/1/status &&
  echo '== root-net-bind' &&
  sclab exec --namespace sc-lab caps -c root-net-bind -- timeout 20 grep -E '^Cap(Eff|Bnd):' /proc/1/status &&
  echo '== nonroot-net-bind' &&
  sclab exec --namespace sc-lab caps -c nonroot-net-bind -- timeout 20 grep -E '^Cap(Eff|Bnd):' /proc/1/status &&
  echo '== ip_unprivileged_port_start' &&
  sclab exec --namespace sc-lab caps -c nonroot-net-bind -- timeout 20 cat /proc/sys/net/ipv4/ip_unprivileged_port_start
```

Expected results: `pod/caps created` and `pod/caps condition met`, then for each container its `CapEff` and `CapBnd` lines:

```text
== root-default
CapEff:	00000000a80425fb
CapBnd:	00000000a80425fb
== root-drop-all
CapEff:	0000000000000000
CapBnd:	0000000000000000
== root-net-bind
CapEff:	0000000000000400
CapBnd:	0000000000000400
== nonroot-net-bind
CapEff:	0000000000000000
CapBnd:	0000000000000400
== ip_unprivileged_port_start
0
```

`a80425fb` is containerd's default set of fourteen capabilities, and `400` is bit 10, `CAP_NET_BIND_SERVICE`. Root keeps exactly what the manifest configured. The non-root container shows the edge this module warns about: `NET_BIND_SERVICE` is in its bounding set, but its effective set is empty, because nothing gives a non-root process ambient capabilities and `allowPrivilegeEscalation: false` turns off file capabilities. The steps are chained with `&&`, so the chain stops at the first failed `exec` and a complete listing means every container answered. The last command prints `0`: containerd set `net.ipv4.ip_unprivileged_port_start` to `0` in this pod's network namespace, so on this cluster even the non-root container could bind port `80` without any capability. If you see a different default `CapEff` for `root-default`, your runtime's default set differs; the other three containers should still match.

- [ ] Explained why `root-net-bind` and `nonroot-net-bind` differ in `CapEff` but not in `CapBnd`.
- [ ] Explained why the low-port result on this cluster comes from the sysctl, not from `NET_BIND_SERVICE`.

### Task 4: Watch `runAsNonRoot` Refuse a Root Image, Then Fix It

Create a pod with `runAsNonRoot: true` and no `runAsUser`. The BusyBox image declares no user, so the kubelet treats it as root. Predict whether the API server admits the pod and where the refusal appears.

```bash
sclab apply --namespace sc-lab -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: root-refused
spec:
  terminationGracePeriodSeconds: 5
  securityContext:
    runAsNonRoot: true
  containers:
  - name: app
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
EOF
sclab wait --namespace sc-lab pod/root-refused --timeout=120s \
  --for=jsonpath='{.status.containerStatuses[0].state.waiting.reason}'=CreateContainerConfigError &&
  sclab get pod root-refused --namespace sc-lab -o jsonpath='{.status.containerStatuses[0].state.waiting.message}{"\n"}' &&
  sclab get events --namespace sc-lab --field-selector involvedObject.name=root-refused,reason=Failed \
    -o jsonpath='{range .items[*]}{.message}{"\n"}{end}'
```

Expected results: `pod/root-refused created` (admission had nothing to object to), then `pod/root-refused condition met` once the kubelet has tried to create the container. The waiting message reads `container has runAsNonRoot and image will run as root (pod: "root-refused_sc-lab(<pod UID>)", container: app)`, and the event lines carry the same text after `Error: `; the kubelet retries, so the event may show a count above one. The wait reads the container's state from the pod's status and gives up after 120 seconds with a non-zero exit status, so the later commands run only when the reason really is `CreateContainerConfigError`. `sclab get pod root-refused --namespace sc-lab` meanwhile shows `CreateContainerConfigError` in its STATUS column; treat that column as a hint and the status fields as the proof.

A pod's SecurityContext cannot be changed in place, so replace the pod with one that names a non-root UID:

```bash
sclab delete pod root-refused --namespace sc-lab &&
  sclab apply --namespace sc-lab -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: nonroot-ok
spec:
  terminationGracePeriodSeconds: 5
  securityContext:
    runAsNonRoot: true
    runAsUser: 1000
  containers:
  - name: app
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
EOF
sclab wait --namespace sc-lab --for=condition=Ready pod/nonroot-ok --timeout=120s &&
  sclab exec --namespace sc-lab nonroot-ok -- timeout 20 id
```

Expected results: `pod "root-refused" deleted from sc-lab namespace`, `pod/nonroot-ok created`, `pod/nonroot-ok condition met`, and `uid=1000 gid=0(root) groups=0(root)`. The kubelet's check passed because the effective `runAsUser` is non-zero, and it never read the image's user. The primary group is `0` because the pod sets no `runAsGroup` and BusyBox's `/etc/passwd` has no entry for UID `1000`, so containerd falls back to group `0`; an image with such an entry would give its group instead, which is why production manifests usually set both fields.

- [ ] Recorded where the refusal appeared: container status and event, not an API error.
- [ ] Explained why the fixed pod's primary group is `0`.

### Task 5: Let `restricted` Refuse a Half-Hardened Pod, Then Admit a Compliant One

Label `sc-restricted` to enforce the `restricted` profile, try a pod that only sets the non-root fields, and then create a pod that meets every rule. The first attempt is a server-side dry run: the request passes through admission exactly like a real create, but the API server never stores the object, so even an unexpected admission leaves nothing behind. Predict which checks the refusal names.

```bash
sclab label namespace sc-restricted pod-security.kubernetes.io/enforce=restricted --overwrite &&
  sclab get namespace sc-restricted -o jsonpath='{.metadata.labels}{"\n"}' &&
  sclab_refused 'violates PodSecurity "restricted:latest"' \
    sclab apply --dry-run=server --namespace sc-restricted -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: half-hardened
spec:
  securityContext:
    runAsNonRoot: true
    runAsUser: 1000
  containers:
  - name: app
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
EOF
```

As in Task 2, the expected refusal runs through `sclab_refused`. An `UNEXPECTED: the command succeeded` line with `pod/half-hardened created (server dry run)` means admission did not apply the profile: the Pod Security plugin reads namespace labels from a cache that can trail a label change for a moment, so wait a few seconds and run the block again (the label step is idempotent with `--overwrite`); if it repeats, check the labels. Expected results: `namespace/sc-restricted labeled` (or `namespace/sc-restricted not labeled` on a re-run), then a labels map that contains `"pod-security.kubernetes.io/enforce":"restricted"` next to `kubernetes.io/metadata.name`. The dry run is refused: `Refused as expected:` followed by `Error from server (Forbidden)` and a message containing `pods "half-hardened" is forbidden: violates PodSecurity "restricted:latest":` followed by three failed checks: `allowPrivilegeEscalation != false (container "app" must set securityContext.allowPrivilegeEscalation=false)`, `unrestricted capabilities (container "app" must set securityContext.capabilities.drop=["ALL"])` and `seccompProfile (pod or container "app" must set securityContext.seccompProfile.type to "RuntimeDefault" or "Localhost")`. The non-root rules are not listed, because the pod already meets them. A real create without `--dry-run=server` gets the same refusal. Nothing was stored, so `sclab get pods --namespace sc-restricted` prints `No resources found in sc-restricted namespace.`

```bash
sclab apply --namespace sc-restricted -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: restricted-ok
spec:
  terminationGracePeriodSeconds: 5
  securityContext:
    runAsNonRoot: true
    runAsUser: 1000
    runAsGroup: 3000
    seccompProfile:
      type: RuntimeDefault
  containers:
  - name: app
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
    securityContext:
      allowPrivilegeEscalation: false
      readOnlyRootFilesystem: true
      capabilities:
        drop: ['ALL']
    volumeMounts:
    - name: tmp
      mountPath: /tmp
  volumes:
  - name: tmp
    emptyDir: {}
EOF
sclab wait --namespace sc-restricted --for=condition=Ready pod/restricted-ok --timeout=120s &&
  sclab exec --namespace sc-restricted restricted-ok -- timeout 20 id &&
  sclab exec --namespace sc-restricted restricted-ok -- timeout 20 grep -E '^(CapEff|NoNewPrivs|Seccomp):' /proc/1/status
```

Expected results: `pod/restricted-ok created` with no warning, `pod/restricted-ok condition met`, `uid=1000 gid=3000 groups=3000`, and three status lines: `CapEff:	0000000000000000`, `NoNewPrivs:	1` (the `no_new_privs` flag set by `allowPrivilegeEscalation: false`) and `Seccomp:	2` (a seccomp filter is active, the runtime's default profile). Admission checked the fields; the status lines prove the kernel applied them.

- [ ] Matched each named check in the refusal to the field that fixes it.
- [ ] Proved `no_new_privs` and the seccomp filter from inside the container.

### Drill 1: Run As User

Speed drill: write the manifest yourself first, then compare. Create `drill1` in `sc-lab` running as UID `2000` and primary group `2000`, and read its identity.

```bash
sclab apply --namespace sc-lab -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: drill1
spec:
  terminationGracePeriodSeconds: 5
  securityContext:
    runAsUser: 2000
    runAsGroup: 2000
  containers:
  - name: app
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
EOF
sclab wait --namespace sc-lab --for=condition=Ready pod/drill1 --timeout=120s &&
  sclab exec --namespace sc-lab drill1 -- timeout 20 id &&
  sclab delete pod drill1 --namespace sc-lab
```

Expected results: `pod/drill1 created`, `pod/drill1 condition met`, `uid=2000 gid=2000 groups=2000`, and `pod "drill1" deleted from sc-lab namespace`.

### Drill 2: Non-Root Enforcement

Create `drill2` with `runAsNonRoot: true` at pod level and `runAsUser: 0` on its container. Predict whether the API server or the kubelet objects, and with which message.

```bash
sclab apply --namespace sc-lab -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: drill2
spec:
  terminationGracePeriodSeconds: 5
  securityContext:
    runAsNonRoot: true
  containers:
  - name: app
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
    securityContext:
      runAsUser: 0
EOF
sclab wait --namespace sc-lab pod/drill2 --timeout=120s \
  --for=jsonpath='{.status.containerStatuses[0].state.waiting.reason}'=CreateContainerConfigError &&
  sclab get pod drill2 --namespace sc-lab -o jsonpath='{.status.containerStatuses[0].state.waiting.message}{"\n"}' &&
  sclab delete pod drill2 --namespace sc-lab
```

Expected results: `pod/drill2 created`, `pod/drill2 condition met`, the message `container's runAsUser breaks non-root policy (pod: "drill2_sc-lab(<pod UID>)", container: app)`, and `pod "drill2" deleted from sc-lab namespace`. The explicit UID `0` fails the kubelet's check without the image being consulted. In `sc-restricted` the same manifest would not get that far: admission would refuse it under `runAsUser=0`, among other checks.

### Drill 3: Capabilities

Create `drill3`, a root container that drops all capabilities and adds back only `NET_ADMIN`, and read its effective set. Predict the hexadecimal value; `CAP_NET_ADMIN` is bit 12.

```bash
sclab apply --namespace sc-lab -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: drill3
spec:
  terminationGracePeriodSeconds: 5
  containers:
  - name: app
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
    securityContext:
      capabilities:
        drop: ['ALL']
        add: ['NET_ADMIN']
EOF
sclab wait --namespace sc-lab --for=condition=Ready pod/drill3 --timeout=120s &&
  sclab exec --namespace sc-lab drill3 -- timeout 20 grep -E '^CapEff:' /proc/1/status &&
  sclab delete pod drill3 --namespace sc-lab
```

Expected results: `pod/drill3 created`, `pod/drill3 condition met`, `CapEff:	0000000000001000`, and `pod "drill3" deleted from sc-lab namespace`. The process runs as root, so the one added capability is effective; under a non-root UID the same manifest would show all zeros.

### Drill 4: Read-Only with Temp

Create `drill4` as a non-root pod with a read-only root and an `emptyDir` at `/tmp`, then show that `/tmp` takes a write and `/etc` does not.

```bash
sclab apply --namespace sc-lab -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: drill4
spec:
  terminationGracePeriodSeconds: 5
  securityContext:
    runAsUser: 1000
  containers:
  - name: app
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
    securityContext:
      readOnlyRootFilesystem: true
    volumeMounts:
    - name: tmp
      mountPath: /tmp
  volumes:
  - name: tmp
    emptyDir: {}
EOF
sclab wait --namespace sc-lab --for=condition=Ready pod/drill4 --timeout=120s &&
  sclab exec --namespace sc-lab drill4 -- timeout 20 sh -c 'touch /tmp/test && echo "Wrote to /tmp"' &&
  sclab_refused 'touch: /etc/test: Read-only file system' \
    sclab exec --namespace sc-lab drill4 -- timeout 20 touch /etc/test &&
  sclab delete pod drill4 --namespace sc-lab
```

Expected results: `pod/drill4 created`, `pod/drill4 condition met`, `Wrote to /tmp`, then `Refused as expected: touch: /etc/test: Read-only file system` with `command terminated with exit code 1`, and `pod "drill4" deleted from sc-lab namespace`. If any step fails, the chain stops before the delete and leaves the pod for you to inspect; the Cleanup block removes it with the cluster. The `emptyDir` directory is world-writable (mode `0777`), so UID `1000` can write to it without `fsGroup`. When a new file would be created on a read-only mount, the kernel returns `Read-only file system` rather than a permission error, so the message names the real cause even for a non-root process.

### Drill 5: fsGroup Verification

Create `drill5` as root with only `fsGroup: 2000`, write a file into the volume, and read its group. Predict whether root's file belongs to group `0` or `2000`.

```bash
sclab apply --namespace sc-lab -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: drill5
spec:
  terminationGracePeriodSeconds: 5
  securityContext:
    fsGroup: 2000
  containers:
  - name: app
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
    volumeMounts:
    - name: data
      mountPath: /data
  volumes:
  - name: data
    emptyDir: {}
EOF
sclab wait --namespace sc-lab --for=condition=Ready pod/drill5 --timeout=120s &&
  sclab exec --namespace sc-lab drill5 -- timeout 20 sh -c 'touch /data/file && stat -c "%u %g %A %n" /data /data/file' &&
  sclab delete pod drill5 --namespace sc-lab
```

Expected results: `pod/drill5 created`, `pod/drill5 condition met`, the lines `0 2000 drwxrwsrwx /data` and `0 2000 -rw-r--r-- /data/file`, and `pod "drill5" deleted from sc-lab namespace`. Root's file belongs to group `2000` because the setgid bit on the directory, not the process's group, decides the group of new files.

### Drill 6: Complete Secure Pod

Without looking back at Task 5, write `drill6` for `sc-restricted`: non-root UID `1000`, primary group `1000`, `fsGroup: 2000`, the runtime's default seccomp profile, no privilege escalation, a read-only root, all capabilities dropped, and an `emptyDir` at `/data`. Then compare with this solution.

```bash
sclab apply --namespace sc-restricted -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: drill6
spec:
  terminationGracePeriodSeconds: 5
  securityContext:
    runAsNonRoot: true
    runAsUser: 1000
    runAsGroup: 1000
    fsGroup: 2000
    seccompProfile:
      type: RuntimeDefault
  containers:
  - name: app
    image: busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
    command: ['sleep', '3600']
    securityContext:
      allowPrivilegeEscalation: false
      readOnlyRootFilesystem: true
      capabilities:
        drop: ['ALL']
    volumeMounts:
    - name: data
      mountPath: /data
  volumes:
  - name: data
    emptyDir: {}
EOF
sclab wait --namespace sc-restricted --for=condition=Ready pod/drill6 --timeout=120s &&
  sclab exec --namespace sc-restricted drill6 -- timeout 20 id &&
  sclab exec --namespace sc-restricted drill6 -- timeout 20 sh -c 'touch /data/ok && stat -c "%u %g %n" /data/ok' &&
  sclab get pod drill6 --namespace sc-restricted -o jsonpath='{.spec.securityContext}{"\n"}{.spec.containers[0].securityContext}{"\n"}'
```

<details>
<summary>Solution notes for Drill 6</summary>

Expected results: `pod/drill6 created` with no admission error, `pod/drill6 condition met`, `uid=1000 gid=1000` with a `groups=` list that holds the primary group `1000` and the `fsGroup` `2000`, `1000 2000 /data/ok`, and the two stored SecurityContexts as JSON. If the apply is refused, the message names the missing field; if the pod is admitted but not Ready, read `sclab describe pod drill6 --namespace sc-restricted` for a `CreateContainerConfigError` or a crash before changing the manifest.

</details>

### Cleanup

Remove only what Setup created: this run's kind cluster (which also removes every exercise object) and the run's private directory. The function refuses to run unless this session created the cluster and `SCLAB_CLUSTER` is the name Setup derives from the `mktemp` directory in `SCLAB_DIR`, so a directory and a name restored by hand from two different runs, or a mistyped name, cannot point it at a cluster this run did not create. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. It deletes the cluster by its per-run name with the Docker provider and the run's kubeconfig, confirms that kind can list clusters and no longer lists this one, and only then removes the run's `kubectl` cache directory, the kubeconfig, and the now empty directory. It never touches another kind cluster, your usual kubeconfig, or your own `kubectl` cache.

```bash
sclab_cleanup() {
  local clusters daemon recorded extra
  [[ ${SCLAB_CREATED:-} == true && -n ${SCLAB_CLUSTER:-} && -d ${SCLAB_DIR:-} && -n ${SCLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $SCLAB_DIR =~ ^/tmp/ckad-sclab\.[[:alnum:]]{8}$ ||
    $SCLAB_CLUSTER != "ckad-sclab-$(printf %s "${SCLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$SCLAB_DIR and $SCLAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$SCLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$SCLAB_DOCKER_ID" ]]; then
    echo "The daemon record $SCLAB_DIR/docker-id is missing or differs from SCLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run sclab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$SCLAB_CLUSTER" --kubeconfig "$SCLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $SCLAB_DIR until deletion of $SCLAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$SCLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $SCLAB_CLUSTER; run sclab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$SCLAB_DIR/cache" && rm -f -- "$SCLAB_DIR/kubeconfig" && if ! extra=$(find "$SCLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $SCLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$SCLAB_DIR/docker-id" && rmdir -- "$SCLAB_DIR" || { printf '%s\n' "$recorded" > "$SCLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $SCLAB_CLUSTER and $SCLAB_DIR."
  unset SCLAB_CREATED SCLAB_CLUSTER SCLAB_DIR SCLAB_DOCKER_ID sclab_minor sclab_cgroup
  unset -f sclab sclab_refused
}
if ! sclab_cleanup; then
  echo "sclab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```

Expected result: kind prints `Deleting cluster "ckad-sclab-..."`, then the final line reads `Removed kind cluster ckad-sclab-<suffix> and /tmp/ckad-sclab.<suffix>.` There is no automatic EXIT cleanup: interrupting the exercise must not silently delete it. If `rmdir` reports that the directory is not empty, you saved other files there: move them out of the run directory, keep this shell and its variables, and run the Cleanup block again; the cluster is already gone, kind treats deleting it again as a no-op, and the block re-checks the listing before it removes the empty directory and clears the variables. If kind reports `failed to update kubeconfig`, it could not read or lock the run's kubeconfig, for example after a Setup whose kubeconfig export failed part-way, and the block stopped before it checked anything: remove that file and its lock with `rm -f "$SCLAB_DIR/kubeconfig" "$SCLAB_DIR/kubeconfig.lock"` and run the Cleanup block again. kind reads a missing kubeconfig as empty, and the block still confirms that kind no longer lists the cluster before it removes anything else. If Cleanup reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, recover in a new one with the `SCLAB_DIR=...`, `SCLAB_CLUSTER=...` and `SCLAB_DOCKER_ID=...` lines Setup printed (if you no longer have them, `ls -d /tmp/ckad-sclab.*` shows run directories, and each cluster name is `ckad-sclab-` plus its directory's suffix in lower case; take the daemon ID from the run's own record with `SCLAB_DOCKER_ID=$(<"$SCLAB_DIR/docker-id")`, never from whatever daemon Docker selects now; a run directory without that record was not created by this Setup, so leave it alone). Set the variables to those values, confirm that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists the name, then run `SCLAB_CREATED=true` and the Cleanup block: it refuses a directory and a name that Setup did not make together, and it deletes the cluster through the run's own kubeconfig with `KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$SCLAB_CLUSTER" --kubeconfig "$SCLAB_DIR/kubeconfig"`, so kind never touches your usual kubeconfig. Do this only for a run directory and cluster you know this exercise created.

## Learner check

> Before you move on, explain in two sentences why `capabilities.add: ["NET_BIND_SERVICE"]` leaves a process running as UID `1000` with `allowPrivilegeEscalation: false` without the capability, and name two ways to serve port `80` from such a pod without that capability.

## Sources

Each entry names what it backs. Kubernetes behaviour was checked on 2026-12-02 against the current kubernetes.io pages (which serve the Kubernetes 1.37 documentation), the v1.37.0 source tag, and the 1.35 to 1.37 changelogs; where the documentation and the v1.37.0 source disagree, the lesson follows the source and says so. containerd, kind, NGINX and BusyBox behaviour was checked against their own source, release notes or documentation, and the image digests against Docker Hub, on the same date. <!-- exam-version-literal: historical 1.35 1.37 -->

- [CKAD Curriculum v1.37 (CNCF)](https://github.com/cncf/curriculum/blob/main/CKAD_Curriculum_v1.37.pdf) — "Understand Application Security (SecurityContexts, Capabilities, etc.)" under Application Environment, Configuration and Security. <!-- exam-version-literal: example 1.37 -->
- [Configure a Security Context for a Pod or Container](https://kubernetes.io/docs/tasks/configure-pod-container/security-context/) — pod and container precedence, `runAsGroup` defaulting to group `0`, the `id` output with `fsGroup` and supplementary groups, the `drwxrwsrwx` volume mode, `supplementalGroupsPolicy` (`Merge` and `Strict`) and `status.containerStatuses[].user.linux`, `fsGroupChangePolicy` (stable since 1.23, no effect on `emptyDir`, `configMap` and `secret`), capabilities, `appArmorProfile`, and SELinux mount labelling. The page still labels `supplementalGroupsPolicy` beta; the v1.37.0 feature gates make it GA. <!-- exam-version-literal: historical 1.23 --> <!-- exam-version-literal: example 1.37 -->
- [API reference: Pod v1, PodSecurityContext](https://kubernetes.io/docs/reference/kubernetes-api/core/pod-v1/#PodSecurityContext) and [SecurityContext](https://kubernetes.io/docs/reference/kubernetes-api/core/pod-v1/#SecurityContext) — the fields of each type; the older `workload-resources/pod-v1/` reference URL now redirects here, loaded directly on 2026-12-02.
- [Core API types, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/types.go) and [core API validation, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/validation/validation.go) — the pod-only and container-only field lists, `fsGroup` making the volume group-owned with the setgid bit and group read and write, `allowPrivilegeEscalation` controlling `no_new_privs` and always true for privileged or `CAP_SYS_ADMIN` containers, and `procMount: Unmasked` accepted only with `hostUsers: false`. <!-- exam-version-literal: example 1.37 -->
- [Kubelet runAsNonRoot check, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/security_context_others.go), [image user lookup, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/helpers.go) and [container creation, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/kuberuntime_container.go) — the three refusal messages, an image without a user treated as root, and `CreateContainerConfigError` with a `Failed` event whose message starts with `Error:`. <!-- exam-version-literal: example 1.37 -->
- [Pod Security Standards](https://kubernetes.io/docs/concepts/security/pod-security-standards/) and the [Pod Security Admission policy checks, v1.37.0](https://github.com/kubernetes/kubernetes/tree/v1.37.0/staging/src/k8s.io/pod-security-admission/policy) — the `baseline` and `restricted` rules, the check names and details quoted in the refusal, the allowed volume types, the Windows exemption and the user-namespace relaxation of `runAsNonRoot` and `runAsUser` from policy version 1.35. <!-- exam-version-literal: historical 1.35 --> <!-- exam-version-literal: example 1.37 -->
- [Pod Security Admission](https://kubernetes.io/docs/concepts/security/pod-security-admission/), [Enforce Pod Security Standards with Namespace Labels](https://kubernetes.io/docs/tasks/configure-pod-container/enforce-standards-namespace-labels/) and the [PodSecurity admission plugin, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/pod-security-admission/admission/admission.go) — the labels and modes, and the `violates PodSecurity "<level>:<version>"` and `would violate PodSecurity` formats with `latest` as the default version. <!-- exam-version-literal: example 1.37 -->
- [Linux kernel security constraints for Pods and containers](https://kubernetes.io/docs/concepts/security/linux-kernel-security-constraints/), [Restrict a Container's Syscalls with seccomp](https://kubernetes.io/docs/tutorials/security/seccomp/) and [Restrict a Container's Access to Resources with AppArmor](https://kubernetes.io/docs/tutorials/security/apparmor/) — seccomp, AppArmor and SELinux in pods, and AppArmor set through annotations before 1.30. <!-- exam-version-literal: historical 1.30 -->
- [Pod API warnings, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/api/pod/warnings.go) and [kubelet configuration defaults, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/apis/config/v1beta1/defaults.go) — the warnings for the seccomp annotations (non-functional in 1.27 and later) and the AppArmor annotation (deprecated since 1.30), and `seccompDefault` defaulting to false. <!-- exam-version-literal: historical 1.27 1.30 --> <!-- exam-version-literal: example 1.37 -->
- [User Namespaces](https://kubernetes.io/docs/concepts/workloads/pods/user-namespaces/) — `hostUsers: false`, the Linux 6.3, runtime and OCI runtime requirements, and the Pod Security Admission integration.
- [Kubernetes feature gates, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go) — `SupplementalGroupsPolicy` GA in 1.35, `UserNamespacesSupport`, `ProcMountType`, `SELinuxChangePolicy` and `SELinuxMountReadWriteOncePod` GA in 1.36, and `SELinuxMount` GA and on by default in 1.37. <!-- exam-version-literal: historical 1.35 1.36 1.37 -->
- [Kubernetes v1.35 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md), [v1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md) and [v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md) — the supplemental groups policy GA (1.35); user namespaces, `ProcMountType`, `SELinuxChangePolicy` and `SELinuxMountReadWriteOncePod` GA (1.36); `SELinuxMount` GA and on by default, marked action required (1.37). <!-- exam-version-literal: historical 1.35 1.36 1.37 -->
- [Volumes](https://kubernetes.io/docs/concepts/storage/volumes/) and the volume plugins [emptyDir](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/emptydir/empty_dir.go), [hostPath](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/hostpath/host_path.go), [nfs](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/nfs/nfs.go) and [volume ownership, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/volume/volume_linux.go) — `emptyDir` created with mode `0777`, and which plugins apply `fsGroup` ownership. <!-- exam-version-literal: example 1.37 -->
- [Using sysctls in a Kubernetes Cluster](https://kubernetes.io/docs/tasks/administer-cluster/sysctl-cluster/) and the [kubelet's safe sysctls, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/sysctl/safe_sysctls.go) — `net.ipv4.ip_unprivileged_port_start` on the safe list that pods may set. <!-- exam-version-literal: example 1.37 -->
- [containerd v2.3.4 CRI configuration defaults](https://github.com/containerd/containerd/blob/v2.3.4/internal/cri/config/config_unix.go), [sandbox sysctls](https://github.com/containerd/containerd/blob/v2.3.4/internal/cri/server/podsandbox/sandbox_run_linux.go), [CRI capability options](https://github.com/containerd/containerd/blob/v2.3.4/internal/cri/opts/spec_opts.go) and [default OCI spec](https://github.com/containerd/containerd/blob/v2.3.4/pkg/oci/spec.go) — `enable_unprivileged_ports` defaulting to true and setting the sysctl to `0` for pods without host networking, capability add and drop handling, ambient capabilities removed, and the fourteen default capabilities.
- [kind v0.33.0 base image Dockerfile](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/base/Dockerfile) and [containerd configuration](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/base/files/etc/containerd/config.toml) — containerd v2.3.4 and runc v1.4.3 in the node image, the default OCI spec generated with `ctr oci spec`, and no `enable_unprivileged_ports` override.
- [Kubernetes issue 56374: Kubernetes should configure the ambient capability set](https://github.com/kubernetes/kubernetes/issues/56374) — still open on 2026-12-02, which is why added capabilities do not reach a non-root process.
- [capabilities(7)](https://man7.org/linux/man-pages/man7/capabilities.7.html) and [PR_SET_NO_NEW_PRIVS(2const)](https://man7.org/linux/man-pages/man2/PR_SET_NO_NEW_PRIVS.2const.html) — capability sets across `execve` for root and non-root processes, the bit numbers of `CAP_NET_BIND_SERVICE` (10) and `CAP_NET_ADMIN` (12), `ip_unprivileged_port_start`, and `no_new_privs` disabling set-user-ID bits and file capabilities.
- [setuid(2)](https://man7.org/linux/man-pages/man2/setuid.2.html) and [setgid(2)](https://man7.org/linux/man-pages/man2/setgid.2.html) — the user and group IDs a process runs with.
- [nginxinc/nginx-unprivileged documentation](https://github.com/nginx/docker-nginx-unprivileged) and [image on Docker Hub](https://hub.docker.com/r/nginxinc/nginx-unprivileged) — port `8080`, UID `101`, the PID file and temporary paths under `/tmp`, and the errors the official image gives without them; the `1.31.7` tag's index digest was read from Docker Hub on 2026-12-02.
- [busybox on Docker Hub](https://hub.docker.com/_/busybox) — the `busybox:1.37.0` tag; its index digest `sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec` was read from the registry on 2026-12-02 and pins every lab Pod.
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — the `kindest/node:v1.37.0` digest used by the lab (also in `docs/pins/kubernetes.yaml`) and "You *must* use the `@sha256` digest".
- [kubectl reference: exec](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_exec/), [wait](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_wait/) and [label](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_label/) — the commands' flags.
- [Version Skew Policy: kubectl](https://kubernetes.io/releases/version-skew-policy/#kubectl) — kubectl is supported within one minor version of `kube-apiserver`, so 1.36 to 1.38 for the 1.37 lab cluster. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

## Next Module

[Module 4.5: ServiceAccounts](../module-4.5-serviceaccounts/) - Next you will connect pod identity to Kubernetes API access, where ServiceAccounts determine what a workload can authenticate as and which permissions it can request inside the cluster.
