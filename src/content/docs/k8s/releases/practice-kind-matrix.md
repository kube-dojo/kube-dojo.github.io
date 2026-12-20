---
title: "kind practice matrix"
description: "Local kind node images for Kubernetes 1.35, 1.36, and 1.37 Release Radar labs."
sidebar:
  order: 7
  label: "kind practice matrix"
---

Use **kind** for Release Radar practice. Keep Killercoda for polished exam-style scenarios; do not treat hosted labs as the version matrix source of truth.

## Node images

Pinned by tag and digest in `docs/pins/kubernetes.yaml` (the digests the kind v0.33.0 release notes publish; adjust them when you verify newer kindest publishes). The commands below use the digests, because the release notes say you must use the `@sha256` digest to guarantee an image built for that kind release:

| Minor | kind node image | Notes |
|-------|-----------------|-------|
| 1.35 | `kindest/node:v1.35.8` | Archived baseline for older labs |
| 1.36 | `kindest/node:v1.36.4` | Compare admission and volume behavior |
| 1.37 | `kindest/node:v1.37.0` | Exam practice for CKA, CKAD, CKS, CKNE and CNPE |

As of 2026-12-20, [kind releases](https://github.com/kubernetes-sigs/kind/releases) have no 1.38 node image with a digest. Check [1.38 practice](/k8s/releases/v1.38/#practice-with-kind) for what you can compare in the meantime.

Create separate clusters per minor (do not skew control plane vs workers beyond the [version skew policy](https://kubernetes.io/releases/version-skew-policy/)):

```bash
{ KD_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) && [[ -n $KD_DOCKER_ID ]] ||
  { echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
    unset KD_DOCKER_ID; false; }; } &&
  KD_DIR=$(mktemp -d /tmp/kd-matrix.XXXXXXXX) &&
  KD_RUN=$(printf %s "${KD_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
  KD_CREATED=() &&
  printf '%s\n' "$KD_DOCKER_ID" > "$KD_DIR/docker-id" &&
  printf 'KD_DIR=%s\nKD_RUN=%s\nKD_DOCKER_ID=%s\n' "$KD_DIR" "$KD_RUN" "$KD_DOCKER_ID"
kd_create() {  # usage: kd_create <minor without the dot, e.g. 137> <pinned node image>
  local daemon
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "${KD_DOCKER_ID:?run the first lines first}" ]]; then
    echo "Docker is not answering from the daemon Setup used ($KD_DOCKER_ID); point Docker back at it and run kd_create again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "kd-$1-${KD_RUN:?run the first lines first}" \
    --kubeconfig "$KD_DIR/kd-$1.kubeconfig" --image "$2" &&
    KD_CREATED+=("kd-$1-$KD_RUN")
}
kd() {  # usage: kd <minor without the dot> <kubectl arguments>
  local minor=$1
  shift
  command kubectl --kubeconfig "${KD_DIR:?run the first lines first}/kd-$minor.kubeconfig" \
    --cache-dir "$KD_DIR/cache" --context "kind-kd-$minor-$KD_RUN" "$@"
}
kd_create 135 kindest/node:v1.35.8@sha256:07b2536e30b803ed61d1677a79df6115f798ce64c80f9e22f6ed45afd09323c0
kd_create 136 kindest/node:v1.36.4@sha256:099e049362a1526b2db71494e1947aae99bd16290d7c895f2b7ea312e3cbfaed
kd_create 137 kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5
```

The first lines are this page's Setup. They record the ID of the Docker daemon that answered, so Cleanup can later refuse to run if your Docker context or `DOCKER_HOST` now points at a different daemon, and `kd_create` refuses, creating nothing, unless Docker still answers from that daemon. If Docker reports no ID, the first lines print their reason and leave with a non-zero exit status, so a script or an `&&` chain that runs the matrix stops there instead of going on without a run directory. Continue only when they printed the `KD_DIR=...`, `KD_RUN=...` and `KD_DOCKER_ID=...` lines. The first lines make a private run directory with `mktemp -d` and derive a per-run suffix from its random name, so the clusters are named `kd-135-<suffix>`, `kd-136-<suffix>` and `kd-137-<suffix>` and never collide with a cluster you already have. Every `kind` command selects kind's Docker provider (`KIND_EXPERIMENTAL_PROVIDER=docker`) whatever your shell sets. kind writes each cluster's kubeconfig into the run directory, so your usual kubeconfig is not changed, and `KD_CREATED` records only the clusters this run created. Run `kubectl` against one minor with `kd`, for example `kd 137 get nodes`: it passes that cluster's kubeconfig and context and a `kubectl` cache directory inside the run directory, so discovery and HTTP caches never land in `~/.kube/cache`. Use one Bash session for the whole matrix.

If a `kd_create` fails, its name stays out of `KD_CREATED`, so `kd_cleanup` would not delete that cluster even if it survived. If kind reports that nodes already exist for a cluster with that name, that cluster is not this run's, so do not use or delete it. For any other creation failure, check that `docker info --format '{{.ID}}'` still prints `$KD_DOCKER_ID`, then run `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` and look for the name, for example `kd-137-<suffix>`. When a creation step fails, kind tries to delete the nodes (unless you passed `--retain`) but ignores an error from that attempt, and it does not try at all when only the final kubeconfig export fails, so the cluster can survive. If `kind get clusters` itself fails, for example because Docker stopped, it lists nothing and proves nothing: keep the run as it is and run it again once Docker answers. If the name is listed, it is this run's cluster, because the name comes from this run's private directory and kind refused no existing name: record it with `KD_CREATED+=("kd-137-$KD_RUN")`, using the minor that failed, so `kd_cleanup` deletes it. If the listing succeeds and does not show the name, no cluster of that minor is left to delete.

## Diff-only lab pattern

1. Apply a baseline manifest on **1.35**.
2. Re-apply or patch on **1.36** / **1.37**.
3. Record the behavioral delta (API accepted, field default changed, removal error, new status).
4. Do **not** re-teach “what is a Pod?”

Good first drills:

- **1.36:** confirm `gitRepo` volumes are rejected; migrate to initContainer + `git` or git-sync.
- **1.36:** MutatingAdmissionPolicy / OCI image volumes — exercise GA paths from the [1.36 radar page](/k8s/releases/v1.36/).
- **1.37:** explore KYAML output (`kubectl` KYAML) and pod-level resource fields on a throwaway Deployment.

## Cleanup

Delete only the clusters this run created. The function refuses to run unless `KD_RUN` is the suffix Setup derives from the `mktemp` directory in `KD_DIR` and every name in `KD_CREATED` is `kd-<minor>-` plus that suffix, so a directory and names restored by hand from two different runs, or a mistyped name, cannot point it at a cluster this run did not create. It also refuses, keeping everything, unless Docker still answers from the daemon Setup recorded, because kind finds and deletes nodes on whichever daemon the Docker CLI currently selects and reports success when that daemon has no such cluster. The function deletes each name in `KD_CREATED` with the Docker provider, stores the output of `kind get clusters`, and removes the run's kubeconfigs, `kubectl` cache and directory only when kind can list clusters and lists none of those names; otherwise it stops and keeps the directory so you can run it again. If kind reports `failed to update kubeconfig`, it could not read or lock that cluster's kubeconfig, for example after a `kd_create` whose kubeconfig export failed part-way, and the function stopped before it checked anything: remove that file and its lock, for example `rm -f "$KD_DIR/kd-137.kubeconfig" "$KD_DIR/kd-137.kubeconfig.lock"` for the cluster kind named, and run `kd_cleanup` again. kind reads a missing kubeconfig as empty, deleting a cluster that is already gone succeeds, and the function still confirms that kind lists none of the names before it removes anything else. If `kd_cleanup` reports that Docker is not answering from the daemon Setup used, switch your Docker context or `DOCKER_HOST` back to that daemon (`docker info --format '{{.ID}}'` must print the recorded ID) and run the Cleanup block again. If you lose the Bash session, recover in a new one with the `KD_DIR=...`, `KD_RUN=...` and `KD_DOCKER_ID=...` lines Setup printed (take the daemon ID from the run's own record with `KD_DOCKER_ID=$(<"$KD_DIR/docker-id")`, never from whatever daemon Docker selects now; a run directory without that record was not created by this Setup, so leave it alone), then set `KD_CREATED` to this run's names that `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` lists, for example `KD_CREATED=("kd-135-$KD_RUN" "kd-137-$KD_RUN")`, and run the Cleanup block: it refuses a directory and names that Setup did not make together. Do this only for a run directory and clusters you know this matrix created.

```bash
kd_cleanup() {
  local name clusters daemon recorded extra
  [[ -d ${KD_DIR:-} && -n ${KD_RUN:-} && -n ${KD_DOCKER_ID:-} ]] || { echo 'This session recorded no matrix run; nothing removed.' >&2; return 1; }
  if [[ ! $KD_DIR =~ ^/tmp/kd-matrix\.[[:alnum:]]{8}$ ||
    $KD_RUN != "$(printf %s "${KD_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$KD_DIR and $KD_RUN are not a run directory and suffix Setup made together; nothing removed." >&2; return 1
  fi
  for name in "${KD_CREATED[@]}"; do
    if [[ ! $name =~ ^kd-[0-9]+-$KD_RUN$ ]]; then
      echo "$name is not a cluster name kd_create makes for run $KD_RUN; nothing removed." >&2; return 1
    fi
  done
  if ! recorded=$(<"$KD_DIR/docker-id") || [[ -z $recorded || $recorded != "$KD_DOCKER_ID" ]]; then
    echo "The daemon record $KD_DIR/docker-id is missing or differs from KD_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run kd_cleanup again." >&2; return 1
  fi
  for name in "${KD_CREATED[@]}"; do
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$name" \
      --kubeconfig "$KD_DIR/${name%-"$KD_RUN"}.kubeconfig" || return
  done
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $KD_DIR until deletion is confirmed." >&2; return 1
  fi
  for name in "${KD_CREATED[@]}"; do
    if grep -qx -- "$name" <<<"$clusters"; then
      echo "kind still lists $name; run kd_cleanup again." >&2; return 1
    fi
  done
  rm -rf -- "$KD_DIR/cache" &&
    rm -f -- "$KD_DIR/kd-135.kubeconfig" "$KD_DIR/kd-136.kubeconfig" "$KD_DIR/kd-137.kubeconfig" && if ! extra=$(find "$KD_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $KD_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$KD_DIR/docker-id" && rmdir -- "$KD_DIR" || { printf '%s\n' "$recorded" > "$KD_DIR/docker-id"; false; } || return
  echo "Removed ${#KD_CREATED[@]} kind cluster(s) and $KD_DIR."
  unset KD_DIR KD_RUN KD_CREATED KD_DOCKER_ID
  unset -f kd_create kd kd_cleanup
}
if ! kd_cleanup; then
  echo "kd_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
fi
```
