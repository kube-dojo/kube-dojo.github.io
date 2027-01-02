---
citations_verified: true
revision_pending: false
title: "Module 2.4: Union Filesystems"
slug: linux/foundations/container-primitives/module-2.4-union-filesystems
sidebar:
  order: 5
lab:
  id: "linux-2.4-union-filesystems"
  url: "https://killercoda.com/kubedojo/scenario/linux-2.4-union-filesystems"
  duration: "40 min"
  difficulty: "intermediate"
  environment: "ubuntu"
---

> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 70–100 minutes (long-form read + hands-on exercise)
>
> **Prerequisites**: See [Prerequisites](#prerequisites) below

## Prerequisites

You should be able to mount and unmount a filesystem, read `ls -l` output, and start a container with `docker run`. Read these two modules first:

- [Module 1.3: Filesystem Hierarchy](/linux/foundations/system-essentials/module-1.3-filesystem-hierarchy/), because this module stacks several directory trees into one.
- [Module 2.1: Linux Namespaces](/linux/foundations/container-primitives/module-2.1-namespaces/), because each container sees its stack through a mount namespace of its own.

**Lesson advice.** Use a Linux machine that you may break and rebuild, such as a virtual machine with Ubuntu 24.04 LTS.

You need `sudo`. The first worked example does not use Docker. The other examples and the exercise use Docker Engine with the `buildx` plugin. You do not need a Kubernetes cluster.

## Learning Outcomes

After this module, you will be able to:

- **Predict** what a read, a change, a deletion and a rename leave in each directory of an OverlayFS mount, and check it.
- **Diagnose** which place fills the disk of a container host: the image, the writable layer, the log, a volume, a deleted file or the build cache.
- **Design** a Dockerfile that keeps unwanted files out of every layer and reuses its cache after a code change.
- **Compare** OverlayFS with the other storage backends of container runtimes.
- **Decide** for each path of an application whether it belongs in the image, in the writable layer or on a volume.

## Why This Module Matters

**Hypothetical scenario:** The disk of a container host is almost full. An engineer opens a shell in the largest container and deletes 2 GB of sample data that came with the image. In the container the files are gone. On the host, `df` shows the same number as before. A colleague adds `RUN rm -rf /samples` to the Dockerfile and builds again. The new image is as large as the old one.

Both of them deleted something, and neither freed any space. They looked at the one directory tree that the container shows, and the bytes were in another one.

With OverlayFS, a container runtime does not copy the image for each container. It stacks directories and shows them as one tree. So a hundred containers can share one image, and [each new container needs only a thin writable layer of its own](https://docs.docker.com/engine/storage/drivers/#copying-makes-containers-efficient). This is also why "delete", "change" and "rename" can do something else here than on an ordinary disk. This module shows you where the bytes are, and what removes them.

## One Image, Many Containers

A container needs a directory tree with the files that its program uses: for example libraries, a language runtime, and the application. If each container got its own copy, a hundred containers of a 500 MB image would need 50 GB. [Creating each container would also take longer](https://docs.docker.com/engine/storage/drivers/#copying-makes-containers-efficient).

A **union filesystem** avoids the copy. It shows several directories as one. The lower ones are only read, so many containers can use them at the same time. On top, each container gets one directory of its own. What the container changes in this tree goes there:

```mermaid
flowchart TB
    subgraph C1["Container 1 sees one tree"]
        U1["Writable layer 1<br/>/app/cache.db"]
    end
    subgraph C2["Container 2 sees one tree"]
        U2["Writable layer 2<br/>/tmp/report"]
    end
    subgraph Img["Image: stored once, never changed"]
        L3["Layer 3: /app"]
        L2["Layer 2: language runtime"]
        L1["Layer 1: base system"]
        L3 --- L2 --- L1
    end
    U1 --> L3
    U2 --> L3
```

With OverlayFS, each layer is a directory with files on the host. When several layers have a file at the same path, the order of the stack decides which one you see.

## OverlayFS: Four Directories

[OverlayFS](https://docs.kernel.org/filesystems/overlayfs.html) is a union filesystem in the Linux kernel. [containerd](https://github.com/containerd/containerd/blob/main/docs/snapshotters/README.md) and [Docker](https://docs.docker.com/engine/storage/drivers/select-storage-driver/) use it by default. containerd is a container runtime, a program that manages containers. [Docker Engine uses it](https://docs.docker.com/engine/daemon/alternative-runtimes/), and a Kubernetes node can use it too. One mount has four parts:

| Option | Role |
|--------|------|
| `lowerdir` | One or more directories, separated by `:`. The first one is the top. OverlayFS does not change them. In a container these are the image layers |
| `upperdir` | The writable directory. Changes in the merged tree go here. In a container this is the writable layer |
| `workdir` | An [empty directory](https://man7.org/linux/man-pages/man8/mount.8.html) that OverlayFS uses internally. It must be on the same filesystem as `upperdir` |
| The mount point | The merged tree. This is what the container sees as `/` |

When you open a file, you get it from the highest layer that has it. Directories are different: if several layers have the same directory, you see [the names from all of them together](https://docs.kernel.org/filesystems/overlayfs.html#directories). An upper layer can also hide names of the layers below it. You see how in the next example.

### Worked Example: Follow Three Files

You can also make such a mount by hand, without a container. This block creates the four directories, puts three files into the lower one, and mounts the stack:

```bash
DEMO=$(mktemp -d /var/tmp/overlay-demo.XXXXXX) && cd "$DEMO" && {
  echo "Demo directory: $DEMO"
  mkdir lower upper work merged
  for f in read change delete; do echo "from the image" > "lower/$f.txt"; done
  sudo mount -t overlay overlay -o "lowerdir=$DEMO/lower,upperdir=$DEMO/upper,workdir=$DEMO/work" merged &&
    ls merged
}
```

`merged` shows all three files, and `upper` is empty. Now read one, change one, delete one, and create a new one, always through `merged`:

```bash
cd "${DEMO:?set DEMO to the printed directory}" && {
  if ! mountpoint -q merged; then
    echo "merged is not mounted; run the cleanup block below and repeat the first block"
    false
  else
    cat merged/read.txt
    echo "one more line" >> merged/change.txt
    rm -f merged/delete.txt
    echo "new" > merged/new.txt
    echo "== merged"; ls merged
    echo "== upper"; ls -l upper
    echo "== lower"; ls lower
  fi
}
```

The last part of the output looks like this. The user name, the permissions of the ordinary files, the dates and the `total` can differ:

```text
== merged
change.txt
new.txt
read.txt
== upper
total 8
-rw-rw-r-- 1 ubuntu ubuntu   29 Dec 27 10:12 change.txt
c--------- 2 root   root   0, 0 Dec 27 10:12 delete.txt
-rw-rw-r-- 1 ubuntu ubuntu    4 Dec 27 10:12 new.txt
== lower
change.txt
delete.txt
read.txt
```

Go through it file by file:

- `read.txt` is not in `upper`. Reading it copied nothing.
- `change.txt` is there with both lines. OverlayFS copied the whole file up, and your line was added to the copy.
- `delete.txt` is there too, but it is not an ordinary file. The `c` marks a character device, and `0, 0` is its device number. This is a [whiteout](https://docs.kernel.org/filesystems/overlayfs.html#whiteouts-and-opaque-directories). It hides whatever the layers below have at this name.
- `lower` still has all three files, with their old contents.

Unmount and remove the example. You can repeat this block, also in a new terminal after you set `DEMO` to the printed directory:

```bash
cd ~
case "$DEMO" in
  /var/tmp/overlay-demo.??????)
    if mountpoint -q "$DEMO/merged"; then sudo umount "$DEMO/merged"; fi &&
      sudo rm -rf --one-file-system -- "$DEMO"
    ;;
  *) echo "DEMO is not set to a demo directory; nothing was removed" ;;
esac
```

### What Each Operation Leaves Behind

| You do this in the merged tree | OverlayFS does this in `upperdir` |
|---|---|
| Read a file | Nothing |
| Create a file | Creates it there |
| Change a file from a lower layer | Copies the file up, then changes the copy |
| Delete a file from a lower layer | Creates a whiteout with this name |
| Delete a file that exists only in the upper layer | Removes it. Its space is free when the file has no other name and no process has it open |
| Delete a directory from a lower layer and create it again | Creates an **opaque** directory. It hides everything that the lower one contains |
| Rename a file from a lower layer | Copies it up under the new name, and leaves a whiteout at the old one |
| Rename a directory from a lower layer | Depends on the option `redirect_dir`, see below |

The last row can surprise a program. By default, [`rename()` of such a directory fails](https://docs.kernel.org/filesystems/overlayfs.html#renaming-directories) with the error `EXDEV`, `Invalid cross-device link`. This is the error for a target on another filesystem. `mv` handles this error: it copies the whole tree instead. A program that calls `rename()` itself has to handle the error too. Otherwise it cannot rename the directory in the container, although the same call works on an ordinary disk.

A host can also have the option `redirect_dir` switched on. Then the rename works. OverlayFS copies up the directory without its contents, and stores a mark with the path of the old place. `cat /sys/module/overlay/parameters/redirect_dir` prints `Y` or `N`, the default of your machine. So the same image can work on one host and fail on the next. Docker's documentation says that [an application has to handle the error](https://docs.docker.com/engine/storage/drivers/overlayfs-driver/#renaming-directories).

> **Pause and predict:** A container deletes a 2 GB directory that came with its image. What happens to the free space on the host? Would it be different if the container had created the directory itself?

<details>
<summary>Check your prediction</summary>

Nothing becomes free. The files are in an image layer, which OverlayFS does not change. The writable layer gets only a mark that hides the directory, and other containers from this image still see the files. If the container had created the directory itself, the files would be in its own writable layer, and deleting them would really remove them.

**Lesson advice.** Before you delete something to gain space, find out which layer has it.
</details>

## Copy-Up: The Price of a Small Change

The copy from a lower layer to the upper one is called **copy-up**. It copies [the whole file, not only the part that changes](https://docs.docker.com/engine/storage/drivers/overlayfs-driver/#modifying-files-or-directories). With a small configuration file this costs little. With a large file it matters: append one line to a 5 GB file from the image, and the writable layer grows by about 5 GB.

New contents are not the only thing that starts a copy-up:

| Operation on a large file from the image | What is copied |
|---|---|
| Read it | Nothing |
| Append one byte | The whole file |
| Open it for writing and write nothing | [The whole file as well](https://docs.kernel.org/filesystems/overlayfs.html#non-directories) |
| `chmod` or `chown` | The whole file, unless the feature [`metacopy`](https://docs.kernel.org/filesystems/overlayfs.html#metadata-only-copy-up) is on |
| Overwrite it from the beginning, as `>` does | No old contents, because they are thrown away anyway |
| Change it a second time | Nothing. The copy is already there |

The row with `chmod` and `chown` matters in Dockerfiles. `RUN chown -R app /app` in its own step [stores the files that it changes a second time](https://docs.docker.com/engine/storage/drivers/#copying-makes-containers-efficient). `COPY --chown=app . /app` sets the owner when it stores the files, and `COPY --chmod=755 start.sh /app/` sets the permissions in the same way. So this second copy is not needed.

There is an exception. XFS and Btrfs can share blocks between files. If the upper and the lower layer are on the same filesystem of this kind, OverlayFS [first asks the filesystem to share the blocks](https://github.com/torvalds/linux/blob/master/fs/overlayfs/copy_up.c) instead of copying them. If this works, the new file has its full size, but at first it uses the same blocks on the disk as the old one. Otherwise OverlayFS copies the data. ext4 does not offer this, so there the copy is a real one.

**Lesson advice.** Keep two kinds of data out of the layers: large files that change, and files that change all the time. Put them on a **volume**.

A Docker volume is [a directory on the host](https://docs.docker.com/engine/storage/volumes/) that Docker mounts into the tree of the container. Volumes [bypass the storage of the layers](https://docs.docker.com/engine/storage/drivers/overlayfs-driver/#performance-best-practices). So below the mount point there is no copy-up and no whiteout.

> **Pause and predict:** An image contains a database file of 3 GB. Ten containers start from it. Each one opens the file for reading and writing, and runs one query that only reads. How much disk space do the containers use on an ext4 host?

<details>
<summary>Check your prediction</summary>

About 30 GB. The way the file is opened decides, not what follows. Opening for writing is enough to copy the file up, and each container has a writable layer of its own. If the program opened the file only for reading, there would be no copies.

**Lesson advice.** Look for a read-only mode of the application, and put data that has to change on a volume.
</details>

## Image Layers: The Past Stays

An image is a list of layers. When you build one, `RUN`, `COPY` and `ADD` record what they changed in the filesystem [as a new layer](https://docs.docker.com/engine/storage/drivers/#images-and-layers). `ENV`, `CMD`, `LABEL` and `USER` change only the settings of the image. The next instruction can add a layer. It can never change an earlier one.

An image travels between machines as archives, and there a deletion is stored without a device file: as an empty file whose name is [the prefix `.wh.` plus the deleted name](https://github.com/opencontainers/image-spec/blob/main/layer.md#whiteouts). The runtime turns it into an OverlayFS whiteout when it unpacks the layer.

### Worked Example: What Does a Later `rm` Save?

This example needs Docker. Check that your user may control it:

```bash
docker version --format '{{.Server.Version}}'
```

If this prints a version, continue. If it reports `permission denied while trying to connect`, [your user has no access to the Docker daemon](https://docs.docker.com/engine/install/linux-postinstall/#manage-docker-as-a-non-root-user). Then define this function in each terminal that you use for this module. It makes `docker` mean `sudo docker`:

```bash
docker() { sudo docker "$@"; }
```

1 MiB is 1,048,576 bytes. Build two images. The first deletes a file of 20 MiB in a later step, the second in the same step:

```bash
TAG=overlay-demo:$(cat /proc/sys/kernel/random/uuid)
echo "TAG=$TAG"
docker build -q -t "$TAG-later" - <<'EOF'
FROM alpine:3.24
RUN dd if=/dev/zero of=/download bs=1M count=20
RUN rm /download
EOF
docker build -q -t "$TAG-same" - <<'EOF'
FROM alpine:3.24
RUN dd if=/dev/zero of=/download bs=1M count=20 && rm /download
EOF
docker history --format '{{.Size}} {{.CreatedBy}}' "$TAG-later"
docker history --format '{{.Size}} {{.CreatedBy}}' "$TAG-same"
```

In the first image, the step with `dd` keeps its 21 MB, and the step with `rm` has almost no size. A container of this image does not show the file, but every machine that stores the image also stores the file. In the second image, the file was gone when the step ended, and a layer records only the state at the end of a step.

Remove the two images. In a new terminal, set `TAG` to the printed value first:

```bash
docker rmi "${TAG:?set TAG to the printed value}-later" "$TAG-same"
```

`No such image` means that Docker has no image with this name. The build cache stays, because later builds may use it.

The same rule keeps a secret in an image. A key that one step copies into the image and a later step deletes is still in the earlier layer, and whoever can pull the image can read it. Deleting it in a new layer does not change the earlier one.

**Lesson advice.** Treat such a key as published: revoke it, and build the image again without it.

Two features of the build keep a secret out of the layers:

- A [`.dockerignore`](https://docs.docker.com/build/concepts/context/#dockerignore-files) file can keep files such as `.env`, `.git` and `node_modules` out of the build, so that `COPY . .` does not take them.
- If a step needs a secret, [`RUN --mount=type=secret`](https://docs.docker.com/build/building/secrets/) shows it to this one step and does not store it in a layer.

### The Order Decides What Is Built Again

Docker keeps the result of each step and uses it again if nothing changed. These are [the basic rules](https://docs.docker.com/build/cache/invalidation/):

- For `COPY` and `ADD` it checks whether the files changed. Another modification time alone does not count.
- For a `RUN` step like the ones below it compares only the text of the command. It does not notice that a package server has a newer version.
- After the first step that has to run again, all later steps run again too.

Docker's documentation recommends [to order the steps from less frequently changed to more frequently changed](https://docs.docker.com/build/cache/invalidation/#general-rules). Compare these two files:

```dockerfile
# Every change to the code repeats the installation
FROM python:3.13-slim
WORKDIR /app
COPY . .
RUN pip install --no-cache-dir -r requirements.txt
```

```dockerfile
# A change to the code repeats only the last COPY
FROM python:3.13-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
```

The second rule explains a problem with a separate `apt-get update`. This step can come from the cache for months, and the installation after it works with an old package list. [Put both into one step](https://docs.docker.com/build/building/best-practices/#apt-get), and delete the list there:

```dockerfile
FROM ubuntu:24.04
RUN apt-get update && \
    apt-get install -y --no-install-recommends curl && \
    rm -rf /var/lib/apt/lists/*
```

When a build needs large tools that the result does not need, a [multi-stage build](https://docs.docker.com/build/building/multi-stage/) goes further. It runs the tools in a first stage and copies only the finished files into a new, small one. The layers of the first stage do not become part of the image.

## Where Did the Space Go?

"The container uses too much disk" can mean six different places. None of the commands in this table shows all of them:

| Place | What puts bytes there | Where you look |
|---|---|---|
| Image layers | `docker pull`, `docker build` | `docker system df`, `docker history <image>` |
| Writable layer | The application writes to a path without a volume | `docker ps -s` for the size, `docker diff <container>` for the paths |
| Container log | The application writes to standard output or standard error | With the log driver `json-file`: the size of the file that `docker container inspect -f '{{.LogPath}}' <container>` names, and of older log files next to it |
| Volume | The application writes below a mount point | `docker system df -v` |
| Deleted file that is still open | A process deletes a file and does not close it | The entries marked `(deleted)` in `/proc/<pid>/fd` |
| Build cache | `docker build` keeps the results of its steps | `docker system df` |

Four details save you from a wrong conclusion:

- **`docker ps -s` prints two numbers.** `40MB (virtual 48MB)` means 40 MB in the writable layer. [The virtual size adds the image](https://docs.docker.com/engine/storage/drivers/#container-size-on-disk), and all containers of this image share that part. So the sum of the virtual sizes is too large.
- **It does not count logs and volumes.** A container can show `0B` and still use a lot of disk space. Docker's default log driver `json-file` [has no size limit](https://docs.docker.com/engine/logging/drivers/json-file/) unless you set `max-size`. At this size Docker starts a new log file, and `max-file` says how many files it keeps. To prevent a full disk, Docker recommends [the `local` driver](https://docs.docker.com/engine/logging/configure/), which rotates its logs by default.
- **A deleted file keeps its space until the last process closes it.** [Only then is it really removed](https://man7.org/linux/man-pages/man2/unlink.2.html). `du` and `docker ps -s` add up the files that they find in a directory tree, so they miss it. `df` reports the free space of the whole filesystem, so there the space is still missing.
- **One image can take more space than its layers.** The newer image store of Docker [keeps the compressed download as well as the unpacked files](https://docs.docker.com/engine/storage/containerd/#disk-space-usage).

### Worked Example: From the Container to the Directory

This starts a container, writes 30 MiB in it, and asks Docker about it:

```bash
BOX=overlay-demo-$(cat /proc/sys/kernel/random/uuid)
echo "BOX=$BOX"
docker run -d --name "$BOX" alpine:3.24 sleep 3600
docker exec "$BOX" dd if=/dev/zero of=/var/cache/report bs=1M count=30
docker ps -s --filter "name=$BOX" --format '{{.Size}}'
docker diff "$BOX"
```

The first number is about 31 MB, because Docker counts 1 MB as 1,000,000 bytes and `dd` counts `1M` as 1,048,576. `docker diff` lists `A /var/cache/report`, a path that was added, and `C` for the changed directories above it.

Now find the same bytes on the host. The root of the container is an OverlayFS mount, and its options name the upper directory:

```bash
PID=$(docker container inspect -f '{{.State.Pid}}' "${BOX:?set BOX to the printed name}")
UPPER=$(sudo findmnt --task "$PID" --mountpoint / -no OPTIONS | tr , '\n' | sed -n 's/^upperdir=//p')
echo "$UPPER"
sudo ls -l "${UPPER:?the root of this container is not an OverlayFS mount}/var/cache"
```

This is the same file, seen from the host. The path depends on the storage backend, so the block reads it from the mount. Look, but [do not change anything there](https://docs.docker.com/engine/storage/drivers/overlayfs-driver/#image-and-container-layers-on-disk): Docker manages these files and directories. Remove the container with Docker, and its writable layer goes with it:

```bash
docker rm -f "${BOX:?set BOX to the printed name}"
```

### What `prune` Removes, and What It Does Not

`docker system prune` [removes stopped containers, unused networks, dangling images, and unused build cache](https://docs.docker.com/reference/cli/docker/system/prune/). Dangling images have no name, and no container uses them. With `-a` it also removes every image that no container uses, and with `--volumes` also unused anonymous volumes. It removes only stopped containers. So the writable layer and the log of a running container stay as they are. And a stopped container can be the only place where the evidence of a crash still exists: its writable layer is deleted together with it.

### The Same Places in Kubernetes

On a Kubernetes node, a [container runtime](https://v1-35.docs.kubernetes.io/docs/concepts/containers/) such as containerd still stacks the layers. Kubernetes runs containers in a [**Pod**](https://v1-35.docs.kubernetes.io/docs/concepts/workloads/pods/), a group of one or more containers with shared storage and network. An agent on each node, the [**kubelet**](https://v1-35.docs.kubernetes.io/docs/concepts/overview/components/), makes sure that they run. Kubernetes adds rules about how long data lives, and about which Pod has to leave when the disk is full:

- **A restarted container starts with a clean state.** After a crash, [the kubelet restarts the container, and the files that it wrote before are lost](https://v1-35.docs.kubernetes.io/docs/concepts/storage/volumes/). An `emptyDir` is a volume that starts empty and belongs to one Pod. It survives a crash of the container. It is deleted when the Pod is removed from the node. A persistent volume can outlive the Pod. `docker restart` is different: it starts the same container again, and its writable layer stays.
- **Logs, writable layers and `emptyDir` count together** as [local ephemeral storage](https://v1-35.docs.kubernetes.io/docs/concepts/storage/ephemeral-storage/). An `emptyDir` in memory counts as memory instead. If the kubelet measures this use, it marks a Pod for eviction when the Pod uses more than its limit for `ephemeral-storage`. Without limits, one Pod can use up the disk of the node, and then [other Pods may be evicted as well](https://v1-35.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/).
- **The kubelet rotates container logs**, [by default at 10 MiB and with 5 files](https://v1-35.docs.kubernetes.io/docs/concepts/cluster-administration/logging/#log-rotation). These are the logs that containers write to standard output and standard error. A log file that the application writes inside the container is not one of them.

## Which Storage Backend?

Docker and containerd can also store layers in other ways. This table compares some of their backends:

| Backend | How it shares and changes | When you meet it |
|---|---|---|
| `overlayfs` | OverlayFS. Copies whole files up | containerd by default, and Docker with the containerd image store |
| `overlay2` | The same kernel feature, with other directories on the host | Docker with the older image store |
| `fuse-overlayfs` | The same idea in a user program | Docker without root, on kernels from 4.18 to before 5.11 |
| `btrfs`, `zfs` | Snapshots of the filesystem itself. Copies only the changed blocks | Hosts where Docker or containerd stores its data on this filesystem |
| `vfs` (Docker), `native` (containerd) | Shares nothing. Every layer is a full copy | `vfs`: tests, and places where nothing else works |

**Lesson advice.** Read the third column first: what does your host already have?

OverlayFS is part of the official kernel, and `overlay2` [needs no extra configuration](https://docs.docker.com/engine/storage/drivers/select-storage-driver/). For XFS there is one condition: it must be [formatted with `ftype=1`](https://docs.docker.com/engine/storage/drivers/overlayfs-driver/#prerequisites). Btrfs and ZFS [perform better when a container writes a lot, but not as well as a volume](https://docs.docker.com/engine/storage/drivers/select-storage-driver/#suitability-for-your-workload). They also need more setup and maintenance.

> **Snapshot — as of 2027-01. Verify before you rely on it.** New installations of Docker Engine 29 and later use [the containerd image store](https://docs.docker.com/engine/storage/containerd/) and report `overlayfs`. An engine that was upgraded keeps its older storage driver, such as `overlay2`, until you switch. Instructions that mention `aufs` or `devicemapper` for Docker are old: [Docker removed them in versions 24 and 25](https://docs.docker.com/engine/deprecated/).

This prints what your Docker uses:

```bash
docker info --format '{{.Driver}}'
```

## Patterns & Anti-Patterns

### Pattern: Decide per Path

**Lesson advice.** Go through the paths that an application writes to, and give each one a home: writable layer, temporary volume or lasting volume. Write the list down next to the configuration of the application. Later it tells you which data a restart may delete, and what a disk limit has to cover.

### Pattern: Make the Root Filesystem Read-Only

With `docker run --read-only`, or [`readOnlyRootFilesystem: true`](https://v1-35.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/) in Kubernetes, the root filesystem of the container is read-only. A write to a path without a volume fails.

**Lesson advice.** Use this in a test to find the paths that you forgot. Then provide a volume for each path that the application really needs, such as `/tmp`.

### Pattern: Clean Up in the Step That Makes the Mess

**Lesson advice.** If a step downloads something that the application does not need, delete it before the step ends. If that makes the step hard to read, use a multi-stage build.

### Anti-Pattern: A Database Without a Volume

This can work in every test in which nobody removes the container. But its writable layer is deleted together with it. If an update replaces the container, the new one starts with the files from the image, without the data that was added since.

### Anti-Pattern: `prune` in a Nightly Job as the Answer to a Full Disk

If the growth comes from a running container, the job does not stop it. If the job removes images that you need again, the next deployment has to download them again. In both cases the cause stays. The job also removes stopped containers, even if somebody still wanted to examine one.

### Anti-Pattern: Repairing Files Below `/var/lib/docker`

It looks like an ordinary directory tree. But a file in an image layer belongs to every container of this image. The kernel documentation also says that [changes to the layers of a mounted overlay are not allowed](https://docs.kernel.org/filesystems/overlayfs.html#changes-to-underlying-filesystems), and that the result is undefined.

## Decision Framework

**Lesson advice.** First ask what kind of data it is:

| The data | Its place | Why |
|---|---|---|
| Changes only with a new version of the application | Image | Stored once for all containers |
| Small, and worthless when the container is replaced | Writable layer | Nothing to set up |
| Large or often changed, and worthless when the container is replaced | A temporary volume (`emptyDir` in Kubernetes), or `tmpfs` for a small amount in memory | No copy-up, and the writable layer stays small |
| Must survive an update | A named or persistent volume, or a service outside | It can outlive the container |
| A secret | None of these. Mount it at run time | A layer keeps it for everybody who has the image |

**Lesson advice.** If a disk is full already, ask in this order:

1. **Which filesystem is full?** `df -h` for the space and `df -i` for inodes. Many small files can use up the inodes while there is still space.
2. **Which of the six places grows?** Use the table in "Where Did the Space Go?". A command that shows `0B` rules out only the place that it measures.
3. **Who writes there, and does it stop by itself?** Free the space, and then change the cause: a limit, a volume, or a repair in the application.

## Did You Know?

- **OverlayFS was not always there.** It has been in the Linux kernel [since version 3.18](https://man7.org/linux/man-pages/man8/mount.8.html).
- **No file in an image can have a name like `.wh.something`.** In the archive of a layer this prefix marks a whiteout, and the [image specification](https://github.com/opencontainers/image-spec/blob/main/layer.md#whiteouts) says so.
- **The lower layer of an overlay can be an overlay itself.** The [kernel documentation](https://docs.kernel.org/filesystems/overlayfs.html#upper-and-lower) allows it.

## Common Mistakes

**Lesson advice.** The last column says what this lesson recommends.

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Deleting files from the image in a running container to gain space | The files disappear in the container | Build a smaller image. In the container, deleting frees only what is in its writable layer |
| `RUN rm` as a separate step at the end of the Dockerfile | The final container looks clean | Delete in the same step, or use a multi-stage build |
| `RUN chown -R` after `COPY` | It reads like a small change of settings | `COPY --chown=...`, so that each file is stored once |
| Adding up the virtual sizes of `docker ps -s` | The number stands next to each container | Count the image once, and add the first number of each container |
| Concluding from `0B` in `docker ps -s` that a container is innocent | The column is called `SIZE` | Check the log, the volumes, and deleted open files too |
| Appending to a large file from the image | The change is only one line | Put the file on a volume |
| Expecting files to be there after a container crash in Kubernetes | The Pod is still the same one | `emptyDir` for data of the Pod, a persistent volume for data that must outlive it |

## Quiz

<details>
<summary>You run 100 containers from one image of 500 MB on one host. A colleague adds up the virtual sizes in <code>docker ps -s</code> and asks for 50 GB of disk. What is the real need, and what do you have to measure before you can answer?</summary>

The image layers exist once on the host. So the need is about 500 MB, or more if the image store also keeps the compressed download, plus what the containers write themselves. That second part is the open question. If every container writes a log of 1 GB, the logs need 100 GB, and the image is not what matters.

**Lesson advice.** Measure the first number of `docker ps -s` for each container after some days of normal work. Measure also the logs and the volumes, which this command does not show.
</details>

<details>
<summary>An application works on a developer's machine, where it runs without a container. In a container it stops at the start with <code>Invalid cross-device link</code>, when it renames the directory <code>plugins</code>, which came with its image, to <code>plugins.old</code>. Both names are in the same directory. What happens, and what are two repairs?</summary>

`plugins` came with the image, so it is in a lower layer. By default OverlayFS does not rename such a directory. It returns `EXDEV`, the error for a target on another filesystem. Without a container, `plugins` is an ordinary directory, and there the rename works. Permissions are not the problem, so `chmod` or more privileges would not help.

**Lesson advice.** The first repair is in the application: let it handle the error like `mv` does, copy the directory and delete the old one. The second repair is a volume for the directory above them, because a volume is not part of the overlay. An empty Docker volume gets a copy of the files that the image has at this path. A directory of the host or an `emptyDir` does not, so there you have to copy `plugins` yourself.
</details>

<details>
<summary>An image has these last three steps: <code>COPY model.bin /srv/</code> with a file of 4 GB, <code>RUN chmod 644 /srv/model.bin</code>, and <code>USER app</code>. The image has more than 8 GB. Why, and how do you get rid of half of it?</summary>

`chmod` changes only the mode, but the file is in a lower layer at that moment. An exported image layer stores modified files in their entirety, so the layer of this step contains all 4 GB again. Check it with `docker history`, which shows the size of each step. `USER` changes only settings and costs nothing.

**Lesson advice.** Set the mode when the file is stored: `COPY --chmod=644 model.bin /srv/`, and remove the `RUN` step.
</details>

<details>
<summary>The disk of a host fills by 5 GB per day. <code>docker ps -s</code> shows less than 1 MB for every container, and <code>docker system df</code> does not grow. What do you check next, and which finding leads to which repair?</summary>

These two commands do not show the container logs, nor files that were deleted and are still open. Docker's default log driver has no size limit. The space of a deleted file becomes free when the last process that has it open closes it or ends.

**Lesson advice.** Look first at the size of the file in `LogPath` of each container. If one of them grows, replace that container with one that has the limits `max-size` and `max-file`. Set the limits for new containers too, and ask why the application writes so much. If the logs are small, look for entries marked `(deleted)` in `/proc/<pid>/fd` of the container processes. Restart that process to free the space, and repair the application so that it closes its file. If neither explains it, the bytes may not belong to a container at all: `sudo du -xh --max-depth=2 /var` shows the sizes of the directories.
</details>

<details>
<summary>A Dockerfile has <code>RUN apt-get update</code> in one step and <code>RUN apt-get install -y nginx</code> in the next. A month later somebody adds <code>curl</code> to the second step, and the build fails because a package cannot be found. Nobody touched the first step. Why does it fail?</summary>

Nobody touched the first step, and that is the cause. For a `RUN` step like this one, Docker compares only the text of the command. The text is the same, so the package list from last month comes out of the cache. The second step changed and runs again. With the old list it can ask for package versions that the server no longer has. With both commands in one step, each change to the packages in this step also fetches a new package list.
</details>

<details>
<summary>A Pod stores its session files in <code>/var/lib/app</code> and has no volume. The container crashes, and the kubelet starts it again in the same Pod. Users have to log in again. A teammate says: "The Pod was never deleted, so this cannot be the storage." Is that right? What do you propose?</summary>

It is not right. The files were in the writable layer, and this belongs to the container and not to the Pod. After the crash, the kubelet started the container with a clean state. An `emptyDir` mounted at `/var/lib/app` belongs to the Pod and survives a crash of the container. It does not survive when the Pod is deleted, for example by an update.

**Lesson advice.** Use an `emptyDir` if the sessions have to survive only a crash. If they must survive an update too, use a persistent volume or a store outside the Pod.
</details>

<details>
<summary>One of your container hosts uses ZFS. A team wants to move all the others to ZFS too, because "OverlayFS copies whole files and is therefore slow". Their application appends to large files. How do you answer?</summary>

The observation is right, but the conclusion goes too far. OverlayFS copies a file from the image once, at the first change, and later changes go to the copy. ZFS would copy only the changed blocks. But a volume bypasses the storage backend, so there this difference does not matter.

**Lesson advice.** Move these files to a volume and measure again. The host that already has ZFS may keep it. For the others, a new filesystem means more setup and maintenance, for a problem that a volume can solve.
</details>

## Hands-On Exercise

You take over a container host that loses disk space, and an image that is too large and contains a password. In five tasks you predict what an overlay stores, measure the price of a small change, find out where four containers hide their bytes, repair the image, and decide about three requests.

Try each task before you open the hint. Write your prediction down before you run a command, so that you can compare it with the result.

**Environment:** a disposable Ubuntu 24.04 or 26.04 virtual machine with `sudo` and with Docker Engine on the same machine. If `docker` works only with `sudo`, define the function from "What Does a Later `rm` Save?" first. Work in one Bash session.

The files of Task 2 alone take about 320 MiB: three files of 64 MiB, and copies of two of them.

**Lesson advice.** Before you start, check with `df -h` how much disk space is free.

```bash
sudo true
for c in docker python3 findmnt mountpoint; do command -v "$c" > /dev/null || echo "missing: $c"; done
docker buildx version > /dev/null || echo "missing: the buildx plugin (package docker-buildx or docker-buildx-plugin)"
LAB=$(mktemp -d /var/tmp/overlay-lab.XXXXXX) && ID=${LAB##*/} && chmod 755 "$LAB" && cd "$LAB" && {
  { docker image inspect alpine:3.24 > /dev/null 2>&1 || docker pull -q alpine:3.24; } &&
    echo "Lab directory: $LAB"
}
```

The volumes, the containers that keep running, and the images that you build get a label with the name of your lab directory, which is in `ID`. The clean-up uses this label to find the things of this run.

In the tasks, each block that creates or changes files, containers or images starts with the same line. It checks `LAB` and `ID` and changes into the lab directory. If you open a new terminal, set `LAB` to the printed path (`ls -d /var/tmp/overlay-lab.*` shows it if you did not note it), and repeat `ID=${LAB##*/}`. Until you do that, these blocks stop with `set LAB and ID first` and change nothing.

### Task 1: Predict the Upper Layer

The setup creates an "image" with two layers and a script with six steps:

```bash
cd "${LAB:?set LAB and ID first}" && : "${ID:?set LAB and ID first}" && mkdir trace && cd trace && {
  mkdir -p base/config base/logs app upper work merged
  echo "base" | tee base/version.txt base/os.txt base/config/a.conf base/config/b.conf base/logs/old.log > /dev/null
  echo "app" | tee app/version.txt app/app.txt > /dev/null
  cat > changes.sh <<'EOF'
cat version.txt
echo "debug" >> config/a.conf
chmod 600 app.txt
rm os.txt
rm -r logs && mkdir logs
mv config/b.conf config/c.conf
EOF
}
```

**Goal:** Before you run the script, write down what `upper` will contain after it, one entry per line, in the file `prediction`. Use the form `<type> <path>`, with `f` for a file, `d` for a directory, and `c` for a whiteout, for example `f some/file.txt`. Then mount `merged` so that the layer `app` lies above `base`, run the script inside `merged`, and compare. Add the options `redirect_dir=off,metacopy=off` to the mount. They switch off two features that some machines have on by default. So the result does not depend on that setting of your machine.

<details>
<summary>Hint</summary>

The first directory in `lowerdir=` is the top one. Take the six lines one after another, and look at the table "What Each Operation Leaves Behind". If a file is copied up, its directory must exist in the upper layer as well. `find upper -mindepth 1 -printf '%y %P\n'` prints the real contents in the same form.
</details>

<details>
<summary>Solution</summary>

If you already ran Task 1 yourself, compare your `prediction` file with the list below instead of running this block again. To repeat Task 1 from a clean state, run the reset block at the end of Task 1 first.

```bash
cd "${LAB:?set LAB and ID first}" && : "${ID:?set LAB and ID first}" && cd trace && {
  if [ -n "$(ls -A upper)" ]; then
    echo "upper is not empty; run the Task 1 reset block below and repeat the setup first"
    false
  elif ! mountpoint -q merged && ! sudo mount -t overlay overlay -o "lowerdir=$PWD/app:$PWD/base,upperdir=$PWD/upper,workdir=$PWD/work,redirect_dir=off,metacopy=off" merged; then
    echo "merged is not mounted; repeat this block"
    false
  else
    cat > prediction <<'EOF'
f app.txt
d config
f config/a.conf
c config/b.conf
f config/c.conf
d logs
c os.txt
EOF
    (cd merged && sh ../changes.sh)
  fi
}
```

`cat version.txt` prints `app`, because the upper one of the two layers wins. It is not in the list, because reading copies nothing. `app.txt` is in the list although only its mode changed. The renamed file appears twice: as a copy with the new name, and as a whiteout with the old one. `logs` is one entry, and there is no whiteout for `old.log`, because the directory is opaque and hides everything below it.
</details>

**Check:** your prediction must match the real upper layer.

```bash
cd "${LAB:?set LAB and ID first}/trace" && diff <(sort prediction) <(find upper -mindepth 1 -printf '%y %P\n' | sort) && echo "prediction correct"
```

A line with `<` is something that you expected and that is not there. A line with `>` is something that you did not expect. Find the line of `changes.sh` that explains it.

Two things are still open: what makes `logs` opaque, and what happens to a renamed directory. The first is a mark that you need root rights to read. For the second, rename `config`, once directly and once with `mv`:

```bash
cd "${LAB:?set LAB and ID first}" && : "${ID:?set LAB and ID first}" && cd trace && {
  if ! mountpoint -q merged; then
    echo "merged is not mounted; run the Task 1 mount block above first"
    false
  else
    sudo python3 -c 'import os; print(os.getxattr("upper/logs", "trusted.overlay.opaque"))'
    python3 -c 'import os; os.rename("merged/config", "merged/settings")' 2>&1 | tail -n 1
    mv merged/config merged/settings && ls merged/settings
  fi
}
```

The mark is the extended attribute `trusted.overlay.opaque` with the value `y`. The direct call fails with `Invalid cross-device link`. `mv` gets the same error and does what the first call did not: it copies the directory and deletes the old one.

To repeat Task 1, remove its directory with this block, and then run the Task 1 setup again:

```bash
cd "${LAB:?set LAB and ID first}" && : "${ID:?set LAB and ID first}" && {
  if mountpoint -q trace/merged; then sudo umount trace/merged; fi &&
    sudo rm -rf --one-file-system -- trace
}
```

### Task 2: What Does One Byte Cost?

The setup creates three files of 64 MiB in a lower layer and mounts them, with the same two options as before:

```bash
cd "${LAB:?set LAB and ID first}" && : "${ID:?set LAB and ID first}" && mkdir price && cd price && {
  mkdir lower upper work merged
  for f in one two three; do dd if=/dev/urandom of="lower/$f" bs=1M count=64 status=none; done
  sudo mount -t overlay overlay -o "lowerdir=$PWD/lower,upperdir=$PWD/upper,workdir=$PWD/work,redirect_dir=off,metacopy=off" merged &&
    ls -lh merged
}
```

**Goal:** Do four things in `merged`, one after another: read `one`, append one byte to `one`, set the mode of `two` to 600, and overwrite `three` with a single word. Before each step, predict how many MiB `upper` will have after it. Measure after each step, and append the measured number to the file `sizes`, one per line.

<details>
<summary>Hint</summary>

`du -sm upper | cut -f1` prints the size in MiB, rounded up. So a few KB show as 1. The section "Copy-Up" has a row for each of the four steps.
</details>

<details>
<summary>Solution</summary>

```bash
cd "${LAB:?set LAB and ID first}" && : "${ID:?set LAB and ID first}" && cd price && {
  if ! mountpoint -q merged; then
    echo "merged is not mounted; run the Task 2 reset block below and repeat the setup"
    false
  else
    measure() { du -sm upper | cut -f1 | tee -a sizes; }
    cat merged/one > /dev/null; measure
    printf x >> merged/one; measure
    chmod 600 merged/two; measure
    echo short > merged/three; measure
  fi
}
```

The first number is small. The second is about 64 higher, and the third again about 64 higher. The last one stays about the same. For example, you see 1, 65, 129 and 129. One byte costs 64 MiB, and so does a new mode without any new contents. Overwriting costs almost nothing, because `>` throws the old contents away before it writes, and then there is nothing to copy.

`du` measures the files in `upper`. On a filesystem that can share blocks, the disk can lose less space than that, as the section "Copy-Up" explains.
</details>

**Check:** two steps must be expensive, and two must be free.

```bash
cd "${LAB:?set LAB and ID first}/price" && awk '{ d = $1 - last; last = $1; printf "%s ", (d >= 60 ? "copy" : "free") } END { print "" }' sizes | grep -x 'free copy copy free ' && echo "the price is the file, not the change"
```

If the check prints nothing, look at `sizes`. It must have exactly four lines, and the first one must be small. To repeat the task, remove its directory with this block, and then run the setup again:

```bash
cd "${LAB:?set LAB and ID first}" && : "${ID:?set LAB and ID first}" && {
  if mountpoint -q price/merged; then sudo umount price/merged; fi &&
    sudo rm -rf --one-file-system -- price
}
```

### Task 3: Four Containers, 40 MB Each

Four containers `a`, `b`, `c` and `d` run the same service. Each has a volume at `/data`. Since their start, each one has taken at least 40 MB from the disk of the host, and each in another place.

<details>
<summary>Setup: copy it without studying it, because it contains the answer</summary>

```bash
cd "${LAB:?set LAB and ID first}" && : "${ID:?set LAB and ID first}" && mkdir grow && cd grow && {
  cat > service.sh <<'EOF'
if [ ! -e /started ]; then
  touch /started
  case $1 in
    1) dd if=/dev/zero of=/var/cache/report bs=1M count=40 ;;
    2) yes "$(printf '%0200d' 0)" | head -c 42000000 ;;
    3) dd if=/dev/zero of=/data/report bs=1M count=40 ;;
    4) exec 3> /var/cache/report
       rm /var/cache/report
       dd if=/dev/zero bs=1M count=40 >&3 ;;
  esac
fi
exec sleep 86400
EOF
  names=("" layer log volume deleted)
  set -- $(shuf -e 1 2 3 4)
  for b in a b c d; do
    docker volume create --label "kubedojo.lab=$ID" "$ID-$b" > /dev/null
    docker create --name "$ID-$b" --label "kubedojo.lab=$ID" --log-driver json-file \
      -v "$ID-$b:/data" alpine:3.24 sh /service.sh "$1" > /dev/null
    docker cp -q service.sh "$ID-$b:/service.sh"
    docker start "$ID-$b" > /dev/null
    echo "$b ${names[$1]}" >> .where
    shift
  done
  sleep 5
  docker ps --filter "label=kubedojo.lab=$ID" --format '{{.Names}}: {{.Status}}' | sort
}
```
</details>

**Goal:** Find out for each container where its bytes are. Write the result into the file `grow/found`, one line per container in the form `a <place>`, in the order `a` to `d`, with one of the words `layer`, `log`, `volume` or `deleted`. While you search, do not read the service script or the arguments of the containers, because they contain the answer.

Then free the space of all four with the smallest change that fits the place, and keep the volumes. At the end, no container may hold more than 12 MB in all places together. If you replace a container, start the same command, and keep the name, the volume and the label `kubedojo.lab=$ID`. The script of the service is in the directory `grow`; mount it at `/service.sh`. For each one, say what must change so that it does not come back.

<details>
<summary>Hint 1: how to begin</summary>

Start with `docker ps -s`. It shows a large number for one container and says nothing about the other three. Then go through the table in "Where Did the Space Go?". It says for each place where you look.
</details>

<details>
<summary>Hint 2: the one that has no large file</summary>

One container has no large file at any path. Get its process ID with `docker container inspect -f '{{.State.Pid}}'`, and look at what this process has open: `sudo ls -l /proc/<pid>/fd`. `sudo stat -L -c %s /proc/<pid>/fd/<number>` prints the size.
</details>

<details>
<summary>Solution</summary>

Ask about all four places for all four containers:

```bash
docker ps -s --filter "label=kubedojo.lab=${ID:?set LAB and ID first}" --format '{{.Names}} {{.Size}}' | sort
for b in a b c d; do
  pid=$(docker container inspect -f '{{.State.Pid}}' "$ID-$b")
  log=$(sudo stat -c %s "$(docker container inspect -f '{{.LogPath}}' "$ID-$b")")
  volume=$(sudo du -sb "$(docker volume inspect -f '{{.Mountpoint}}' "$ID-$b")" | cut -f1)
  deleted=$(sudo find "/proc/$pid/fd" -lname '*(deleted)' -exec stat -L -c %s {} +)
  echo "$b: log $log, volume $volume, deleted but open ${deleted:-0}"
done
```

Your order can differ. One container has a large number in the first list. Each of the other three has a large number in another column of the second list. Write the result down, here with commands that decide it:

```bash
cd "${LAB:?set LAB and ID first}" && : "${ID:?set LAB and ID first}" && cd grow && {
  for b in a b c d; do
    pid=$(docker container inspect -f '{{.State.Pid}}' "$ID-$b")
    if docker diff "$ID-$b" | grep -qx 'A /var/cache/report'; then echo "$b layer"
    elif [ "$(sudo stat -c %s "$(docker container inspect -f '{{.LogPath}}' "$ID-$b")")" -gt 40000000 ]; then echo "$b log"
    elif docker exec "$ID-$b" test -e /data/report; then echo "$b volume"
    elif sudo find "/proc/$pid/fd" -lname '*(deleted)' | grep -q .; then echo "$b deleted"
    fi
  done | tee found
}
```

**Lesson advice.** This is how you free each place, and what you change afterwards:

| Place | What frees the space | What keeps it from coming back |
|---|---|---|
| `layer` | Delete the file in the container. It is not from the image, so this frees it | A volume for this path, or an application that deletes its old reports |
| `log` | Replace the container by one with a limit for its log | `max-size` and `max-file`, for all new containers in the configuration of the daemon |
| `volume` | Delete the file, after its owner agreed. Removing the container would not help: the volume stays | A rule for how long data is kept |
| `deleted` | Restart the process. That closes the file | A repair in the application, which has to close the file |

```bash
cd "${LAB:?set LAB and ID first}" && : "${ID:?set LAB and ID first}" && cd grow && {
  while read -r b place; do
    case $place in
      layer) docker exec "$ID-$b" rm /var/cache/report ;;
      volume) docker exec "$ID-$b" rm /data/report ;;
      deleted) docker restart -t 1 "$ID-$b" ;;
      log)
        docker rm -f "$ID-$b"
        docker run -d --name "$ID-$b" --label "kubedojo.lab=$ID" \
          --log-driver json-file --log-opt max-size=5m --log-opt max-file=2 \
          -v "$ID-$b:/data" -v "$PWD/service.sh:/service.sh:ro" alpine:3.24 sh /service.sh 2
        ;;
    esac
  done < found
  sleep 5
}
```

The new container of the case `log` writes the same amount again, and its log keeps at most about 10 MB of it.
</details>

**Check:** first your diagnosis, and then the four containers. All must run, and none may hold more than 12 MB in all places together.

```bash
diff "${LAB:?set LAB and ID first}/grow/found" "$LAB/grow/.where" && echo "all four places found"
```

```bash
for b in a b c d; do
  if ! pid=$(docker container inspect -f '{{.State.Pid}}' "${ID:?set LAB and ID first}-$b") || [ -z "$pid" ] || [ "$pid" -le 0 ]; then
    echo "$b: measurement failed (container not running or not inspectable)"; continue
  fi
  if ! opts=$(sudo findmnt --task "$pid" --mountpoint / -no OPTIONS); then
    echo "$b: measurement failed (findmnt)"; continue
  fi
  upper=$(printf '%s\n' "$opts" | tr , '\n' | sed -n 's/^upperdir=//p')
  if [ -z "$upper" ]; then echo "$b: no writable layer found"; continue; fi
  if ! root=$(docker info -f '{{.DockerRootDir}}') || ! cid=$(docker container inspect -f '{{.ID}}' "$ID-$b") || ! volume=$(docker volume inspect -f '{{.Mountpoint}}' "$ID-$b") || [ -z "$root" ] || [ -z "$cid" ] || [ -z "$volume" ]; then
    echo "$b: measurement failed (docker)"; continue
  fi
  logs="$root/containers/$cid"
  if ! du_out=$(sudo du -sbc "$upper" "$logs" "$volume"); then
    echo "$b: measurement failed (du)"; continue
  fi
  files=$(printf '%s\n' "$du_out" | tail -n 1 | cut -f1)
  if ! open_out=$(sudo find "/proc/$pid/fd" -lname '*(deleted)' -exec stat -L -c %s {} +); then
    echo "$b: measurement failed (find)"; continue
  fi
  open=$(printf '%s\n' "$open_out" | sort -n | tail -n 1)
  case "$files" in ''|*[!0-9]*) echo "$b: measurement failed"; continue ;; esac
  case "${open:-0}" in *[!0-9]*) echo "$b: measurement failed"; continue ;; esac
  bytes=$((files + ${open:-0}))
  if [ "$bytes" -lt 12000000 ]; then echo "$b: freed"; else echo "$b: still $bytes bytes, process $pid"; fi
done
```

If a container still holds its bytes after a repair, look at all four places again. You may have freed another one than the one that was full.

### Task 4: An Image That Keeps Everything

A team sends you this build. The "installation" is simulated: it needs a tool of 30 MiB for a moment and produces the small file `deps.lock`.

```bash
cd "${LAB:?set LAB and ID first}" && : "${ID:?set LAB and ID first}" && mkdir image && cd image && {
  echo 'echo "version 1, $(cat deps.lock)"' > app.sh
  echo "library 1.0" > deps.txt
  echo "PASSWORD=example-only" > .env
  cat > Dockerfile <<'EOF'
FROM alpine:3.24
WORKDIR /app
COPY . .
RUN dd if=/dev/urandom of=/tmp/tool bs=1M count=30 && sed 's/^/locked: /' deps.txt > deps.lock
RUN rm -f /tmp/tool .env
CMD ["sh", "app.sh"]
EOF
  cat > ../layers.py <<'EOF'
"""Read the output of "docker save" and list the files of every layer."""
import io
import json
import sys
import tarfile

image = tarfile.open(fileobj=io.BytesIO(sys.stdin.buffer.read()))
for number, layer in enumerate(json.load(image.extractfile("manifest.json"))[0]["Layers"]):
    with tarfile.open(fileobj=image.extractfile(layer)) as files:
        for item in files:
            if not item.isdir():
                print(number, item.size, "/" + item.name)
EOF
  docker build -q --label "kubedojo.lab=$ID" -t "overlay-lab:${ID##*.}-before" .
  docker run --rm "overlay-lab:${ID##*.}-before" sh -c 'sh app.sh; ls -A /app /tmp'
}
```

In the container everything looks clean. `layers.py` shows what the image really contains. Layer 0 is the base image, so this leaves it out:

```bash
docker save "overlay-lab:${ID##*.}-before" | python3 "${LAB:?set LAB and ID first}/layers.py" | awk '$1 > 0'
```

**Goal:** Change the build so that all of this is true, name the new image `overlay-lab:${ID##*.}-after`, and give it the label `kubedojo.lab=$ID`, so that the clean-up finds it:

1. The container prints the same line as before.
2. Keep the simulated tool at `/tmp/tool`. Neither the tool nor `.env` is in any layer, and there is no whiteout for them either.
3. After a change to `app.sh`, the installation comes from the cache.

<details>
<summary>Hint</summary>

The goals 2 and 3 follow from the rules in "Image Layers". Which file must never reach the build? At which moment must the tool be gone? Which files does the installation need, and which ones does it get at the moment? `docker build --progress=plain` prints `CACHED` for a step that it did not run again.
</details>

<details>
<summary>Solution</summary>

```bash
cd "${LAB:?set LAB and ID first}" && : "${ID:?set LAB and ID first}" && cd image && {
  printf '%s\n' .env .git Dockerfile .dockerignore > .dockerignore
  cat > Dockerfile <<'EOF'
FROM alpine:3.24
WORKDIR /app
COPY deps.txt .
RUN dd if=/dev/urandom of=/tmp/tool bs=1M count=30 && sed 's/^/locked: /' deps.txt > deps.lock && rm /tmp/tool
COPY . .
CMD ["sh", "app.sh"]
EOF
  docker build -q --label "kubedojo.lab=$ID" -t "overlay-lab:${ID##*.}-after" .
  docker run --rm "overlay-lab:${ID##*.}-after"
}
```

`.dockerignore` keeps the password out of the build, so no layer can have it. The tool is deleted in the step that created it. And the installation depends only on `deps.txt`, so a change to `app.sh` does not repeat it. A multi-stage build is another good solution: the tool stays in the first stage, and the second one copies only `deps.lock`.

The new image does not change the old one, which still contains the password.

**Lesson advice.** If the old image was ever pushed, change the password.
</details>

**Check:** the first block looks for leftovers in all layers. The second gives the application a new version number and looks at the cache.

```bash
cd "${LAB:?set LAB and ID first}" && : "${ID:?set LAB and ID first}" && {
  docker run --rm "overlay-lab:${ID##*.}-after" | grep -Ex 'version [0-9]+, locked: library 1[.]0' &&
    docker save "overlay-lab:${ID##*.}-after" | python3 layers.py > files &&
    grep -q '/app/app.sh$' files && ! grep -E 'tmp/(\.wh\.)?tool$|\.env$' files &&
    echo "no leftovers in any layer"
}
```

```bash
cd "${LAB:?set LAB and ID first}" && : "${ID:?set LAB and ID first}" && cd image && {
  new="version $(date +%s%N)"
  sed -i "s/version [0-9]*/$new/" app.sh
  docker build --progress=plain --label "kubedojo.lab=$ID" -t "overlay-lab:${ID##*.}-after" . > ../build.log 2>&1
  step=$(sed -n 's/^\(#[0-9]*\) \[.*RUN dd .*/\1/p' ../build.log | head -n 1)
  grep -x "$step CACHED" ../build.log && docker run --rm "overlay-lab:${ID##*.}-after" | grep "$new," && echo "the installation came from the cache"
}
```

If the first check prints a line with `.env` or `tool`, its first number is the layer that has the file or its whiteout. If the second one prints nothing, read `build.log` in the lab directory: which `COPY` before the installation takes `app.sh` along?

### Task 5: Three Requests

Three teams send you requests. They are invented for this exercise:

```text
A  The disk of a container host is 95 percent full. "docker system df":
     TYPE            TOTAL   ACTIVE   SIZE     RECLAIMABLE
     Images          12      11       9.1GB    0.4GB (4%)
     Containers      11      11       71.3GB   0B (0%)
     Local Volumes   3       3        2.0GB    0B (0%)
     Build Cache     0       0        0B       0B
   Request: a nightly "docker system prune -af --volumes".

B  A Pod builds a search index in /index and has no volume. Building takes
   40 minutes. About once a day the container crashes and is restarted,
   and then it builds the index again. New documents arrive every hour.
   Request: put the finished index into the image.

C  A scan found a private key in an image that customers can pull. The team
   added "RUN rm /app/key.pem" as the last step, and "ls /app" no longer
   shows the key.
   Request: close the finding.
```

**Goal:** For each request, decide what you accept and what you refuse, and what you propose instead. Name the place that has the bytes, the first command that you want to see, and one result that would change your mind. Write your answer down before you open the solution.

<details>
<summary>Hint</summary>

For A, compare the columns `ACTIVE` and `RECLAIMABLE`. For B, ask how long the data must live, and how often it changes. For C, ask who has which layers already.
</details>

<details>
<summary>Solution</summary>

**Lesson advice.** These are the decisions that this lesson recommends.

**A: refuse.** The bytes are in the writable layers of active containers, 71.3 GB, and `prune` does not touch those. `RECLAIMABLE` says it too: 0.4 GB in total. In exchange, the job could delete images and, on other nights, stopped containers that somebody may need. First command: `docker ps -s`, and then `docker diff` for the largest container. Propose a volume for the path that grows, or a repair in the application. What would change your mind: a large number under `RECLAIMABLE`. Then a clean-up helps, but only one for the row with that number.

**B: refuse, and propose a volume.** The index is in the writable layer, and each restart of the container begins without it. An `emptyDir` at `/index` survives a crash of the container, and it is one small change to the Pod. In the image, the index would be as old as the build, although new documents arrive every hour. And each container that updates it would first copy it up. First command: `kubectl describe pod`. It shows the state of the containers and why the last one ended, and this crash is the real defect. What would change your mind: an index that changes only with a new version of the application and is only read. Then the image is a good place, because all containers share it.

**C: refuse.** The key is in the layer of the step that copied it, and everybody who pulled the image has it. `ls` shows the merged tree and not the layers. The first action is not a build: revoke the key and replace it. Then build an image without it, with the file in `.dockerignore`, and remove the old image from the registry. First command: `docker save` with a look into all layers, as in Task 4. What would change your mind: the look shows that no layer ever contained the key, for example because the scan reported another image.
</details>

**Check:** compare your reasons with the solution, not only your verdicts. For each request you should be able to complete the sentence: "The bytes are in ..., and they disappear when ...".

### Clean Up

This removes the containers, volumes and images with the label of this run, unmounts the two overlays, and deletes the directory. You can repeat it after an interruption; it finds what is left. In a new terminal, set `LAB` to the printed path first, and define the `docker` function if you need it:

```bash
cd ~
case "$LAB" in
  /var/tmp/overlay-lab.??????)
    ID=${LAB##*/}
    for c in $(docker ps -aq --filter "label=kubedojo.lab=$ID"); do docker rm -f "$c"; done
    for v in $(docker volume ls -q --filter "label=kubedojo.lab=$ID"); do docker volume rm "$v"; done
    for i in $(docker images -aq --filter "label=kubedojo.lab=$ID" | sort -u); do docker rmi -f "$i"; done
    for m in trace price; do
      if mountpoint -q "$LAB/$m/merged"; then sudo umount "$LAB/$m/merged"; fi
    done
    if grep -qF " $LAB/" /proc/self/mountinfo; then
      echo "An overlay is still in use. Leave its directory in all terminals, and repeat this block."
    else
      sudo rm -rf --one-file-system -- "$LAB"
    fi
    ;;
  *) echo "LAB is not set to a lab directory; nothing was removed" ;;
esac
```

**Check:** no container, no volume, no image, no mount and no directory of this run may be left.

```bash
left=$(docker ps -aq --filter "label=kubedojo.lab=$ID" && docker volume ls -q --filter "label=kubedojo.lab=$ID" && docker images -aq --filter "label=kubedojo.lab=$ID") &&
  mounts=$(cat /proc/self/mountinfo) &&
  [ -n "$ID" ] && [ -z "$left" ] && [[ $mounts != *"/$ID/"* ]] && [ ! -e "$LAB" ] && echo "clean"
```

The image `alpine:3.24` and the build cache stay, because other work on this machine may use them.

**Lesson advice.** If you made a virtual machine only for this lesson, you can delete it now.

### Success Criteria

- [ ] Predicted the contents of an upper layer after six steps, and explained each difference
- [ ] Measured which operations copy a whole file, and which do not
- [ ] Named the place of the bytes for four containers, and freed each with a change that fits the place
- [ ] Built an image without leftovers in any layer, whose installation stays in the cache after a code change
- [ ] Decided three requests, each with one command and one result that would change your mind

## Sources

- Linux kernel: [OverlayFS](https://docs.kernel.org/filesystems/overlayfs.html), with whiteouts, opaque directories, copy-up and renaming, and [the code of the copy-up](https://github.com/torvalds/linux/blob/master/fs/overlayfs/copy_up.c)
- [`mount(8)`](https://man7.org/linux/man-pages/man8/mount.8.html): the mount options for overlay
- [`unlink(2)`](https://man7.org/linux/man-pages/man2/unlink.2.html): when a deleted file is really removed
- [OCI image specification: layers and whiteouts](https://github.com/opencontainers/image-spec/blob/main/layer.md)
- Docker storage: [storage drivers and container size](https://docs.docker.com/engine/storage/drivers/), [the OverlayFS driver](https://docs.docker.com/engine/storage/drivers/overlayfs-driver/), [selecting a driver](https://docs.docker.com/engine/storage/drivers/select-storage-driver/), [the containerd image store](https://docs.docker.com/engine/storage/containerd/), and [removed features](https://docs.docker.com/engine/deprecated/)
- Docker build: [best practices](https://docs.docker.com/build/building/best-practices/), [cache invalidation](https://docs.docker.com/build/cache/invalidation/), [multi-stage builds](https://docs.docker.com/build/building/multi-stage/), [the build context and `.dockerignore`](https://docs.docker.com/build/concepts/context/), and [build secrets](https://docs.docker.com/build/building/secrets/)
- Docker commands: [`docker system prune`](https://docs.docker.com/reference/cli/docker/system/prune/), [`docker container ls`](https://docs.docker.com/reference/cli/docker/container/ls/), [`docker container diff`](https://docs.docker.com/reference/cli/docker/container/diff/), [the `json-file` log driver](https://docs.docker.com/engine/logging/drivers/json-file/), and [the log drivers and their defaults](https://docs.docker.com/engine/logging/configure/)
- [Docker volumes](https://docs.docker.com/engine/storage/volumes/)
- [containerd: snapshotters](https://github.com/containerd/containerd/blob/main/docs/snapshotters/README.md)
- Kubernetes 1.35: [containers and runtimes](https://v1-35.docs.kubernetes.io/docs/concepts/containers/), [Pods](https://v1-35.docs.kubernetes.io/docs/concepts/workloads/pods/), [the kubelet](https://v1-35.docs.kubernetes.io/docs/concepts/overview/components/), [read-only root filesystem](https://v1-35.docs.kubernetes.io/docs/tasks/configure-pod-container/security-context/), [volumes](https://v1-35.docs.kubernetes.io/docs/concepts/storage/volumes/), [local ephemeral storage](https://v1-35.docs.kubernetes.io/docs/concepts/storage/ephemeral-storage/), [node-pressure eviction](https://v1-35.docs.kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/), and [log rotation](https://v1-35.docs.kubernetes.io/docs/concepts/cluster-administration/logging/#log-rotation)

## Next Module

Continue to [Module 3.1: TCP/IP Essentials](/linux/foundations/networking/module-3.1-tcp-ip-essentials/), the start of the networking section. The method stays the same: find the part of the kernel behind a symptom, and ask it directly.
