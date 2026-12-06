---
revision_pending: false
title: "Module 1.1: What Are Containers?"
slug: prerequisites/cloud-native-101/module-1.1-what-are-containers
sidebar:
  order: 2
---
> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 35–50 minutes (estimated, with practice)
>
> **Prerequisites**: No prior container knowledge. For the hands-on exercise, use a Bash terminal on a disposable Linux machine with Docker already set up for you.

---

## What You'll Be Able to Do

- **Debug** an environment drift failure by comparing the application code, dependencies, configuration, and host assumptions.
- **Compare** containers with virtual machines and choose one for a workload with specific kernel requirements.
- **Diagnose** a process, port, resource, or filesystem symptom by naming the boundary that explains it.
- **Evaluate** an image reference for repeatable deployment.
- **Design** a simple storage plan for files that must survive container replacement.

## Why This Module Matters

Hypothetical scenario: a booking service runs on a developer’s machine. The same code fails on a test server because a library is missing. The two environments have drifted apart even though the application code is identical.

## The Problem Containers Solve: Environment Drift

An **image** is a read-only package with a filesystem and settings for starting a program. A **container** is an instance created from an image. While it runs, its application runs as an isolated process. Put the booking service and the library it needs in the image so the program can load the library from that filesystem.

Work through the failure in this order:

1. Check that the workstation and server use the same application revision.
2. Identify the missing library and add it to the image build.
3. Run the new image on a compatible Linux test machine. Supply the test settings there, such as the database address. The image can provide defaults, and you can supply different settings when you create a container.

**Predict:** The library now loads, but the service was started with the wrong database address. Would rebuilding the same image fix the address it receives at startup?

<details>
<summary>Check the database setting</summary>

Correct the database address supplied when creating the container. That setting can differ between containers created from the same image.

</details>

## Containers vs. Virtual Machines

The **kernel** is the core of an operating system and communicates with the hardware. A Linux container uses the Linux kernel of the machine running it. A **virtual machine (VM)** provides virtual hardware and boots a guest operating system with its own kernel.

| Workload requirement | Choice | Reason |
| --- | --- | --- |
| The booking service needs an application library and works on the host’s Linux kernel. | Linux container | Package the library with the application and use the host kernel. |
| A service needs a custom Linux kernel patch that the host lacks. | VM | Boot a guest operating system with the required kernel. |

Check the kernel dependency first. An image supplies application files and libraries. Its processes still need a compatible kernel and CPU architecture.

## How Containers Work

### Namespaces give processes separate views

A Linux **namespace** gives a group of processes its own view of a system resource. A process ID, or **PID**, identifies a process within a PID namespace. The first process in a new PID namespace has PID 1 there. The same process has another PID in the enclosing namespace.

A network namespace gives processes a separate view of network interfaces and port numbers. Two booking-service containers can each listen on port 8080 when they use separate network namespaces. When you **publish** a container port, Docker forwards traffic from a host port to that port inside the container.

A mount makes a source of files accessible at a path. A mount namespace lets a container have its own set of mounts.

### Control groups limit resource use

Linux **control groups**, also called **cgroups**, organize processes so the kernel can account for and limit resources such as CPU time and memory.

| Symptom in a container with limits configured | What to check |
| --- | --- |
| The service stays up but slows down under load. | Check whether it is hitting its CPU limit. The kernel can throttle it, which means limiting when it gets CPU time. |
| Memory use climbs and the service then stops. | Check whether the kernel killed a process when the container hit its memory limit. |

**Diagnose:** Two copies of the booking service run in containers on the same Linux machine and both listen on port 8080. A teammate attributes the lack of a conflict to their memory limits. Which boundary would you check first?

<details>
<summary>Distinguish the two boundaries</summary>

Check whether the two containers use separate network namespaces. Each namespace has its own port numbers, so both services can listen on port 8080. The memory limits control memory use.

</details>

### Image layers and the writable layer

An image contains filesystem layers. Each layer describes changes to the filesystem, such as adding application files. Docker can reuse layers that are already available locally.

With Docker’s default writable container filesystem, a new container gets its own **writable layer** above the image layers. If you create a file there, the image stays the same. Removing the container discards its writable layer.

```text
Booking container A             Booking container B
  writable layer A                writable layer B
         \                        /
          same read-only image layers
```

## Images, Registries, and Tags

A **registry** stores images and serves them to clients. A **repository** is a named collection of images within a registry. A **tag** is a label within a repository. In the illustrative reference `docker.io/example/booking:release`, `docker.io` is the registry, `example/booking` the repository, and `release` the tag.

Pulling an image retrieves it from a registry. Tags can be moved to different content unless the registry enforces immutability. A **digest** identifies content. Use `name@sha256:<digest>` to pull by a recorded SHA-256 digest. The exercise uses a full example.

**Compare:** A teammate is using `docker.io/example/booking:preview`. Which parts of the reference match the release example, and which part would you change to select `release`?

<details>
<summary>Read the two image references</summary>

The registry and repository match. Change the tag from `preview` to `release` to select the content labeled `release`.

</details>

## Did You Know? OCI Specifies Image Format and Runtime Setup

The Open Container Initiative (OCI) defines specifications for image format and for configuring how a runtime starts an isolated process. A **container runtime** is the software that sets up the container and starts its process.

## A Storage Pattern for Replaceable Containers

A Docker **volume** is storage managed by Docker outside a container’s writable layer. Mount a named volume at the same upload path in a replacement container to give the new process access to the files. Plan backups separately from container replacement.

| Booking service data | Where to put it | Why |
| --- | --- | --- |
| Program files and libraries | Image | Every instance needs the same application files. |
| Rebuildable cache | Writable layer | The service can regenerate it after replacement. |
| Customer uploads | A named volume mounted at the upload path | The replacement must read files from the same storage. |

## Common Mistakes in Storage Planning

Check where the application actually writes uploads. If the volume is mounted at the wrong path and the files land only in the writable layer, removing the container discards them. Place the mount at the upload path, then read a test file back after replacement.

## Quiz

<details>
<summary>1. A PDF tool loads on a laptop but fails to find a system library on the test server. The application code is the same. How would you debug the dependency problem and test the fix?</summary>

Add the missing library to the image build. Test that image on a compatible host so the program loads the library from the image filesystem.

</details>

<details>
<summary>2. An accounting application requires a Windows kernel, and the available host runs Linux. What should the deployment provide?</summary>

Provide a VM with a Windows guest operating system. A Linux container uses the Linux host kernel.

</details>

<details>
<summary>3. A worker process stays up but slows as requests rise. Its memory use stays steady, and both CPU and memory limits are configured. Which resource boundary would you check first, and why?</summary>

Check for CPU throttling first. A CPU cgroup limit can slow the worker by limiting when it gets CPU time while it keeps running.

</details>

<details>
<summary>4. A rollback pulls a version tag and gets a different image from the one originally tested. How would you make the next rollback repeatable?</summary>

Record the digest when you test the image and pull by that digest during rollback. The digest identifies the content even if the version tag moves.

</details>

<details>
<summary>5. After container replacement, a photo service needs to rebuild its thumbnails and has lost the original photos. How would you design a storage plan for both kinds of files?</summary>

Keep the rebuildable thumbnails in the writable layer. Put the originals in a named volume mounted at the upload path in each replacement container.

</details>

## Hands-On Exercise: Follow a Process and a File

Hypothetical scenario: you need to explain why an application reports a different process ID from Docker and why its local troubleshooting note vanished after replacement. Use a disposable container to observe both effects.

### Check the Docker environment

Use the prepared disposable Linux machine and its assigned Docker context. A context tells the Docker client which engine to contact. Keep one Bash session open so it retains the context and container IDs. Run each block in order. If any step fails or you lose the IDs, stop and ask the person supervising the lab before removing anything.

`docker context show` prints the current context name. The `--context` flag sends each command to the named context. `docker version` shows a Client and a Server section when the client can reach the engine.

```bash
lab_context=$(docker context show)
printf 'Docker context: %s\n' "$lab_context"
docker --context "$lab_context" version
```

Continue only if the printed context is the one assigned to this lab and the Server section is present.

### Pull the image and start a container

> **Lab image snapshot, as of 2026-12.** This digest is the recorded Alpine 3.23 image reference for the exercise. Check the [Docker Hub tag record](https://hub.docker.com/v2/repositories/library/alpine/tags/3.23) when updating it.

```bash
lab_image=docker.io/library/alpine@sha256:469c9ea410b9215eaee7976ba6c0639039b444be8e5d638f7abbada189971eb2
docker --context "$lab_context" image pull "$lab_image"
```

`docker container create` prepares the container without starting the program and prints its ID. Save that ID for inspection and cleanup. `docker container start` starts it. Use `sleep` as the lab process for the PID comparison.

```bash
lab_id=$(docker --context "$lab_context" container create "$lab_image" sleep 3600)
printf 'First container ID: %s\n' "$lab_id"
docker --context "$lab_context" container start "$lab_id"
```

### Compare the two PID views

Before running the block, predict which command will report PID 1 for `sleep`. `docker container exec` runs `ps` inside the container. `docker container top` lists the container’s processes from the Docker engine’s Linux side.

```bash
docker --context "$lab_context" container exec "$lab_id" ps
docker --context "$lab_context" container top "$lab_id"
```

<details>
<summary>Check the PID for sleep</summary>

Docker gives containers their own PID namespace by default. In the first list, PID 1 identifies the first process in that namespace. If `sleep` has another PID in the engine's list, that number identifies the same process in the enclosing namespace.

</details>

### Replace the container

Write a disposable note and read it back. Expect `lab note` from the last command.

```bash
docker --context "$lab_context" container exec "$lab_id" sh -c 'printf "%s\n" "lab note" > /lesson-note.txt'
docker --context "$lab_context" container exec "$lab_id" cat /lesson-note.txt
```

Predict whether the note will be present in a new container from the same image. Stop the first container and remove it by its recorded ID. For this disposable sleep process, `-t 1` gives Docker one second to stop it before killing it if it is still running.

```bash
docker --context "$lab_context" container stop -t 1 "$lab_id"
docker --context "$lab_context" container rm "$lab_id"
```

Create and start a replacement. Compare the printed ID with the first ID. Inside the replacement, `test ! -e` succeeds silently if the note path is absent, and the shell there prints the confirmation only after that success. Look for the printed confirmation. If you see neither confirmation nor an error, ask your supervisor before cleanup.

```bash
replacement_id=$(docker --context "$lab_context" container create "$lab_image" sleep 3600)
printf 'Replacement container ID: %s\n' "$replacement_id"
docker --context "$lab_context" container start "$replacement_id"
docker --context "$lab_context" container exec "$replacement_id" sh -c 'test ! -e /lesson-note.txt && printf "%s\n" "Note is absent from the replacement."'
```

<details>
<summary>Explain the missing note</summary>

The first container’s writable layer held the note. Removing that container discarded its layer. The replacement uses the same image with a new writable layer.

If the note check reports an error, compare the ID you used with the replacement ID printed above. Ask your supervisor if the IDs match.

</details>

### Clean up and design storage

Write down the two commands you would use to stop and remove the replacement by its recorded ID. Check them against the block before running it.

```bash
docker --context "$lab_context" container stop -t 1 "$replacement_id"
docker --context "$lab_context" container rm "$replacement_id"
```

Use `docker container ls` with `-a` to include stopped containers and `-q` to show only IDs. Filter by each recorded ID. After successful cleanup, neither command prints an ID.

```bash
docker --context "$lab_context" container ls -a -q --filter "id=$lab_id"
docker --context "$lab_context" container ls -a -q --filter "id=$replacement_id"
```

Compare your observations with your predictions. Record the two PIDs, the original note text, the replacement result, and whether both containers were removed.

Now choose where to put three files in a report service: the program, a preview you can generate again, and the only copy of a submitted report. Explain which read you would repeat after replacement to verify your plan.

<details>
<summary>Hint: decide what can be rebuilt</summary>

Sort the files by whether the service can rebuild them and whether a replacement needs the existing copy.

</details>

<details>
<summary>Hint: use the upload example</summary>

Use the booking service’s upload plan for the only copy of the report. Choose a file to read before and after the replacement.

</details>

<details>
<summary>Hint: check the report path</summary>

Use the same named volume at the report path in both containers. Compare the same file before and after replacement.

</details>

<details>
<summary>Check the storage plan</summary>

Put the program in the image and the preview in the writable layer. Write the submitted report under a named volume’s mount path and mount that volume at the same path in the replacement. Read back the same report before and after replacement.

</details>

**Stretch:** Pick a second file from an application you use. Decide where to keep it and what you would read after replacement to check that decision.

## Sources

- [Docker Docs: What is a container?](https://docs.docker.com/learn/content/what-is-a-container/)
- [Linux man-pages: namespaces](https://man7.org/linux/man-pages/man7/namespaces.7.html), [PID namespaces](https://man7.org/linux/man-pages/man7/pid_namespaces.7.html), and [network namespaces](https://man7.org/linux/man-pages/man7/network_namespaces.7.html)
- [Linux kernel docs: Control Group v2](https://docs.kernel.org/admin-guide/cgroup-v2.html)
- [Docker Docs: Storage drivers](https://docs.docker.com/engine/storage/drivers/) and [volumes](https://docs.docker.com/engine/storage/volumes/)
- [OCI image specification](https://raw.githubusercontent.com/opencontainers/image-spec/v1.1.1/spec.md) and [OCI Linux runtime configuration](https://raw.githubusercontent.com/opencontainers/runtime-spec/v1.2.1/config-linux.md)
- [Docker CLI reference](https://docs.docker.com/reference/cli/docker/) and [image pulls](https://docs.docker.com/reference/cli/docker/image/pull/)

## Next Module

[Module 1.2: Docker Fundamentals](../module-1.2-docker-fundamentals/) walks through building images and running containers with Docker.
