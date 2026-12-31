---
title: "Module 1.1: Container Images"
slug: k8s/ckad/part1-design-build/module-1.1-container-images
revision_pending: false
sidebar:
  order: 1
lab:
  id: ckad-1.1-container-images
  url: https://killercoda.com/kubedojo/scenario/ckad-1.1-container-images
  duration: "75 min"
  difficulty: intermediate
  environment: kubernetes
---

> **Complexity**: `[MEDIUM]` - Requires understanding of Dockerfile behavior, image references, registry access, and Kubernetes Pod startup diagnostics
>
> **Time to Complete**: 75 minutes
>
> **Prerequisites**: [Module 0.2 (Developer Workflow)](/k8s/ckad/part0-environment/module-0.2-developer-workflow/), basic container knowledge, and comfort reading Pod events

---

## Learning Outcomes

After completing this module, you will be able to:

- **Diagnose** `ImagePullBackOff`, `ErrImagePull`, registry authentication failures, and malformed image references by reading Kubernetes Pod events and image fields.
- **Design** reproducible Kubernetes {{exam-version ckad}} image references using explicit registries, tags, digests, and `imagePullPolicy` values.
- **Compare and implement** Dockerfile `CMD` and `ENTRYPOINT` behavior with Kubernetes `command` and `args` overrides.
- **Optimize** Dockerfiles for layer caching, minimal base images, non-root execution, and smaller runtime attack surface.
- **Evaluate** OCI image indexes, layer media types, registry referrers, and signatures when planning multi-architecture or supply-chain workflows.

## Why This Module Matters

Hypothetical scenario: a staging rollout looks ordinary until every new replica pauses in `ImagePullBackOff`. The Deployment is healthy enough to exist, the scheduler has placed Pods, and the cluster has capacity, but the kubelet cannot obtain the container image that the Pod specification requests. A developer can pull the same image from a laptop, which makes the failure feel mysterious, but the node runtime is the system that actually needs registry access.

Container images are the handoff point between application development and Kubernetes operations. Kubernetes does not build your application, inspect your source tree, or guess which binary you meant to ship. It asks the node runtime to pull a named artifact, unpack that artifact into a filesystem, and start the configured process with the isolation rules in the Pod spec. If any part of that chain is vague, mutable, or unauthenticated, a clean manifest can still fail at runtime.

Start with one question. Did the process ever run? A failed pull leaves no application logs for that attempt. Read the Pod Events to find out which image the node requested. Once the container starts, its exit status and logs can tell you whether it received the right arguments.

Use the reference, pull policy and credentials to work out where the next start could fail and predict how a Kubernetes {{exam-version ckad}} node will behave.

## Image References Are Runtime Addresses

An image reference is more than a short name in YAML. It is the address that tells the node runtime which registry to contact, which repository path to read, which tag or digest to resolve, and which image manifest to download. When the reference is incomplete, Kubernetes and the container runtime fill in defaults, and those defaults are convenient for practice but risky for controlled deployments.

With the usual Docker Hub defaults, `nginx` resolves to `docker.io/library/nginx:latest`. A cluster can use a different default registry. Read the reference from left to right, then check the suffix to see what selects the content.

```text
[registry/][namespace/]image[:tag][@digest]
```

The repository path can have several components. [Docker's parser](https://github.com/distribution/reference/blob/main/normalize.go#L182-L188) adds `library/` to a single-component repository on Docker Hub. It leaves `registry.example.com/nginx` alone. Kubernetes supplies `latest` only when **both tag and digest are absent**.

| Component | Required | Example | Default |
|-----------|----------|---------|---------|
| Registry | No | `docker.io`, `quay.io` | Usually `docker.io` |
| Namespace | No | `library`, `mycompany` | `library` for a bare name on Docker Hub |
| Image | Yes | `nginx`, `myapp` | - |
| Tag | No | `latest`, `1.19.0`, `alpine` | `latest` only without a digest |
| Digest | No | `sha256:abc123...` | - |

Read each `image` line below as a separate example. The private addresses illustrate naming only and the digest is abbreviated.

```yaml
# Full specification
image: docker.io/library/nginx:1.21.0

# Equivalent short form (docker.io/library implied)
image: nginx:1.21.0

# Different registry
image: gcr.io/google-containers/nginx:1.21.0

# Custom namespace
image: myregistry.com/myteam/myapp:v2.0.0

# With digest (immutable reference)
image: nginx@sha256:abc123def456...

# Latest tag (avoid in production)
image: nginx:latest
image: nginx  # same as above
```

Tags are human-friendly pointers, not permanent release records. A team can retag a different image as `v1.21.0` if the registry allows it, and many teams accidentally overwrite `latest` during development. Digests are different because the hash is computed from the manifest content, so the same digest cannot silently point at a different image without changing the address.

```yaml
# BAD: latest can change unexpectedly
image: nginx:latest

# A release tag is readable but can still move
image: nginx:1.21.0

# A different variant, also a tag
image: nginx:1.21.0-alpine
```

Predict what happens if a release tag moves after you deploy `app:v2@sha256:…`. The runtime still pulls by digest. Changing only the tag cannot select new content, although the tag can affect the default pull policy of a new Pod.

## What an Image Contains

Container images are standardized artifacts, not Docker-specific folklore. The Open Container Initiative defines the image format, distribution behavior, and runtime bundle expectations that let tools such as Docker, containerd, BuildKit, Podman, Buildah, registries, and Kubernetes interoperate. Docker remains a common developer interface, but Kubernetes worker nodes usually talk to a CRI-compatible runtime such as containerd.

An OCI image manifest describes the image configuration and the ordered layers that form the container filesystem. The `schemaVersion` remains set to `2` for compatibility with Docker-style registries, and the OCI media type for a single-platform image manifest is `application/vnd.oci.image.manifest.v1+json`. That manifest is the thing a digest usually identifies when you pin an image by `sha256`.

Layers are read-only filesystem changes stacked in order. A running container gets an additional thin writable layer, and copy-on-write behavior means the runtime copies a file into that writable layer only when the container modifies it. This is why many Pods on the same node can share the same base image layers without duplicating the entire filesystem for every container.

The layer model explains both performance and surprise. It is efficient because identical layers can be reused across images and containers, but it also means a badly ordered Dockerfile can invalidate expensive cached layers every time a source file changes. When you optimize a Dockerfile, you are really arranging filesystem changes so stable work stays in stable layers and volatile work happens later.

OCI layer media types describe how those layer tar archives are represented during transfer. Common media types include `application/vnd.oci.image.layer.v1.tar`, `application/vnd.oci.image.layer.v1.tar+gzip`, and `application/vnd.oci.image.layer.v1.tar+zstd`. The zstd variant matters in modern registries because better compression can reduce bandwidth and speed up pulls, especially for large fleets or frequent rollouts.

Multi-architecture images add one more level. Instead of one manifest, an OCI image index uses media type `application/vnd.oci.image.index.v1+json` and points to platform-specific manifests. When an AMD64 node and an ARM64 node pull the same logical image reference, the runtime can select the nested manifest that matches the node architecture, which keeps the Pod spec portable across mixed clusters.

Kubernetes schedules Pods before pulling images. If an index has no matching platform, the pull can fail. [containerd](https://github.com/containerd/containerd/blob/v2.4.4/core/images/image.go#L158-L171) can pull a single AMD64 manifest on ARM64. The binary may then fail at startup without [emulation](https://docs.docker.com/build/building/multi-platform/#why-multi-platform-builds).

The OCI Distribution Specification governs the registry API used to move those artifacts. Version 1.1 added the Referrers API shape at `GET /v2/<name>/referrers/<digest>`, which lets registries discover artifacts that refer to a target image digest. That is important for supply-chain metadata because signatures, SBOMs, and attestations can point to an image without mutating the image manifest itself.

At execution time, the OCI Runtime Specification describes how an unpacked bundle is run with namespaces, cgroups, mounts, process settings, and platform-specific configuration. Kubernetes users do not usually write runtime bundles by hand, but the concept is useful: image pulling and container execution are separate phases. A Pod can fail because the image cannot be fetched, or it can fetch successfully and then fail because the configured process cannot run.

Builder versions matter when reproducing a build. If the build record lists Docker Buildx 0.33.0, Buildah 1.43.0, Podman 5.8.2, and Cosign 3.0.6, treat those as versions for that build. Check the actual builder and signing tool before comparing results.

## Dockerfiles Shape Kubernetes Runtime Behavior

A Dockerfile is a build recipe, but several of its choices survive into Kubernetes runtime behavior. The base image defines the starting filesystem, `COPY` and `RUN` create layers, `USER` influences default process identity, and `ENTRYPOINT` plus `CMD` define the process model. Kubernetes can override parts of that model, yet the cleanest Pod specs usually rely on an image that already has sensible defaults.

Why copy `requirements.txt` first? An edit to `app.py` changes the last `COPY` without invalidating the cached dependency install. Task 9 supplies both files and builds the recipe with the non-root user shown below.

```dockerfile
# Base image
FROM python:3.9-slim

# Set working directory
WORKDIR /app

# Copy requirements first (layer caching)
COPY requirements.txt .
RUN pip install -r requirements.txt

# Copy application code
COPY . .

# Expose port (documentation)
EXPOSE 8080

# Command to run
CMD ["python", "app.py"]
```

`EXPOSE 8080` documents a port. The application still has to listen. If it binds to `0.0.0.0:8080`, a client with a route to the Pod IP and permission to connect can reach that port directly, even without a [declared container port](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/api/core/v1/types.go#L2977-L2980) or a Service. A Service gives clients a stable endpoint as Pods change.

| Instruction | Purpose | Example |
|-------------|---------|---------|
| `FROM` | Base image | `FROM nginx:alpine` |
| `WORKDIR` | Set working directory | `WORKDIR /app` |
| `COPY` | Copy files from build context | `COPY src/ /app/` |
| `RUN` | Execute command during build | `RUN apt-get update` |
| `ENV` | Set environment variable | `ENV PORT=8080` |
| `EXPOSE` | Document port (doesn't publish) | `EXPOSE 8080` |
| `CMD` | Default command to run | `CMD ["nginx", "-g", "daemon off;"]` |
| `ENTRYPOINT` | Main executable | `ENTRYPOINT ["python"]` |

The most common runtime confusion is how two Dockerfile instructions combine with two Pod fields. Kubernetes `command` takes the place of `ENTRYPOINT`, and `args` takes the place of `CMD`, but the fields are not independent. Set only `args`, and the image's `ENTRYPOINT` runs with your arguments. Set only `command`, and it runs alone: the image's `ENTRYPOINT` and its `CMD` are [both ignored](https://github.com/kubernetes/kubernetes/blob/v1.37.0/test/e2e/common/node/containers.go#L69-L83). Set both, and your `command` runs with your `args`.

Pause and predict: an image uses `ENTRYPOINT ["python"]` and `CMD ["app.py"]`. Which field would you set to run `python test.py` without changing the executable? What starts if a Pod sets only `command: ["python"]`?

With `CMD` alone, supplying new arguments can replace the whole command. With an exec-form `ENTRYPOINT`, the arguments go to that executable. An entrypoint script can also do setup work before launching the application.

For the first prediction, set `args: ["test.py"]`. The image's `ENTRYPOINT` stays the executable and only the default argument changes. For the second, only `python` starts, without `app.py`, because setting `command` also drops the image's `CMD`. If you set only `command: ["test.py"]`, the runtime tries to execute `test.py` directly, which fails unless that file is executable and available on the process path.

```yaml
spec:
  containers:
  - name: app
    image: python:3.13-slim
    command: ["python"]    # Overrides the executable
    args: ["-V"]           # Prints the version and exits
```

The same distinction helps when debugging Pods that exit immediately. If `kubectl describe pod` shows the image pulled successfully but the container terminates with an executable error, inspect `command` and `args` before rebuilding the image. A Pod-level override can accidentally bypass the image's intended entrypoint even when the Dockerfile itself is correct.

A local build and a registry push solve different problems. A Docker build takes a context directory and a recipe. The `-f` flag selects a Dockerfile and `-t` gives the result a local name. Task 9 passes each recipe on standard input and builds from a directory you create.

Tagging gives an existing image another name. Pushing publishes it. To release to a registry you control, tag the image with that registry and repository path, push the specific tag and record the digest returned. Check the exact repository and digest before deploying. A kind node has a separate image store, so a local build alone won't make the image available there. You can also load an image directly into kind for local testing.

Multi-stage builds, introduced in Docker Engine 17.05, are the usual way to separate build-time tools from runtime contents. Compile in one stage, copy the final artifact into a smaller image, and leave compilers, package caches, and test fixtures behind. Even when you do not write the full Dockerfile during CKAD practice, recognizing the pattern helps you evaluate image size and attack surface.

## Pull Policy, Registry Credentials, and Node Cache Behavior

After the scheduler assigns a Pod to a node, the kubelet asks the container runtime to make sure the image is available. The runtime may reuse a local image, contact the registry, or fail before the container process starts. `imagePullPolicy` controls that cache decision, and the default depends on the tag shape in the image reference.

```yaml
spec:
  containers:
  - name: app
    image: nginx:1.21.0
    imagePullPolicy: Always  # IfNotPresent | Never | Always
```

A registry lookup and a layer download are separate operations. Two starts can resolve the same tag to different digests, or resolve it to the same digest and reuse every layer.

| Policy | Behavior | Use When |
|--------|----------|----------|
| `Always` | Ask the runtime to pull at each launch. It resolves tags and can reuse cached content for the selected digest. | Recheck a movable tag |
| `IfNotPresent` | Prefer a local image, pull on a miss | Reuse a pinned image |
| `Never` | Never pull, use cached | Local development, air-gapped |

For a new Pod with no explicit policy or admission override, the [image parser](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/util/parsers/parsers.go#L27-L47) supplies any implicit tag. The [API default](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/core/v1/defaults.go#L77-L87) then depends on whether that tag is `latest`. Updating the image later does **not** recalculate a policy already stored on the object.

| Image reference (digests abbreviated) | Default policy | Content selected by |
|---|---|---|
| `nginx` or `nginx:latest` | `Always` | Tag `latest` |
| `nginx:alpine` | `IfNotPresent` | Tag `alpine` |
| `nginx@sha256:…` | `IfNotPresent` | Digest, no implicit tag |
| `nginx:alpine@sha256:…` | `IfNotPresent` | Digest |
| `nginx:latest@sha256:…` | `Always` | Digest |

Node cache behavior is local to the node, not global to the cluster. If one worker has already pulled `myapp:v2.1.0`, that does not help a Pod scheduled on a different worker unless that second node also has the same image content. This is why `IfNotPresent` is safe for stable tags but not a substitute for a registry, a pull-through cache, or a pre-pull strategy in environments where new nodes appear during scaling.

A replacement node may come with preloaded images or start with an empty store. Garbage collection can also remove unused images. Before choosing `Never`, ask how you will keep the required image on every eligible node.

`ImagePullBackOff` means the kubelet is waiting before another attempt. Look for `Pulling` and `Failed` in [Events](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/images/image_manager.go#L312-L356) to distinguish a retry from `BackOff`. A repeated authorization error tells you which image failed. It cannot confirm which Secret revision the kubelet used.

One practical habit is to compare the controller image field with the newest Pod image field after every fix. If you patch only a Pod owned by a Deployment, the controller may recreate the old template on the next replacement. Fix the controller, then verify the new ReplicaSet or Pod template carries the corrected image reference.

[Kubelet settings](https://v1-37.docs.kubernetes.io/docs/concepts/containers/images/#ensureimagepullcredentialverification) can require credential verification even for a cached private image.

A node does not inherit your laptop login. The Pod can name a same-namespace `imagePullSecrets` entry directly or inherit it from its ServiceAccount. Nodes can also supply credentials through runtime configuration or a kubelet credential provider plugin.

`docker-registry` is a subcommand of `kubectl create secret`. It creates a [Secret of type `kubernetes.io/dockerconfigjson`](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/pull-image-private-registry/) with a `.dockerconfigjson` data key. Use dummy values here. Keep real credentials out of command history and use your team's secret management workflow.

The placement of `imagePullSecrets` matters. On a Pod it belongs under `spec`. On a ServiceAccount it belongs at the top level. With [ServiceAccount admission](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/serviceaccount/admission.go#L146-L159), a new Pod that names that account and omits its own list can inherit the account's entries. Inspect the admitted Pod to check which path worked.

For diagnosis, treat registry credentials as node-side requirements. If Events say `unauthorized`, `authentication required`, or `pull access denied`, do not spend the first minutes rewriting the Deployment. Check whether the Pod or ServiceAccount references the Secret, whether the Secret is in the same namespace, and whether the registry server value matches the image reference host.

Docker Hub rate limits are another reason to prefer explicit registry strategy. Public base images are convenient, but unauthenticated pulls can be throttled, and large autoscaling events can make many nodes request the same base layers at once. Pull-through caches, private mirrors, and authenticated registry access reduce that dependency while keeping Pod specs predictable.

## Security and Troubleshooting Start in the Pod Spec

Image security starts before admission control or runtime scanning. If you choose a large base image, run as root, and leave the root filesystem writable, Kubernetes can still run the Pod, but you have shipped unnecessary tools and privileges into every replica. Good image hygiene removes unneeded files, narrows the default process identity, and makes the Pod spec enforce the same assumptions.

```yaml
# BAD
image: nginx:latest

# GOOD
image: nginx:1.21.0-alpine
```

Minimal base images reduce size and vulnerability exposure, but they also change debugging ergonomics. Alpine-based images are small, Debian slim images are often easier for language runtimes, and `scratch` images contain no shell or package manager at all. That tradeoff is normal: production runtime images should not be treated as general-purpose repair environments.

Compare the same platform and the same measurement. On 27 December 2026 the Docker Hub tag API reported these `images[].size` values for `linux/amd64`. The links track tags, so record the manifest digest too. These historical examples measure registry bytes, not unpacked disk space or the bytes a node with cached layers will download.

| Python image | Platform manifest digest prefix | Bytes |
|---|---|---:|
| [3.9](https://hub.docker.com/v2/repositories/library/python/tags/3.9) | `sha256:d6ca7d9522a1` | 405,083,510 |
| [3.9-slim](https://hub.docker.com/v2/repositories/library/python/tags/3.9-slim) | `sha256:dad5b29e3506` | 44,955,944 |
| [3.9-alpine](https://hub.docker.com/v2/repositories/library/python/tags/3.9-alpine) | `sha256:a381ce006821` | 19,662,117 |

For a new build, choose a supported runtime and test its dependencies. A smaller download says little about patch status or library compatibility.

`FROM scratch` is the extreme minimal base. It gives you an empty filesystem, which is excellent for statically linked binaries that do not need shell tools, certificates beyond what you copy in, or package manager files. It is a poor fit for applications that expect dynamic libraries, timezone data, certificate bundles, or shell scripts unless you intentionally add those assets.

Check what the final image contains before planning a debugging session. [Wolfi Base](https://github.com/wolfi-dev/os/blob/main/wolfi-base.yaml) includes `apk-tools` and BusyBox. A minimal image built from selected Wolfi packages can omit both. If the image lacks a shell, plan to use logs or a separate debug container.

Running as non-root should be part of that contract. A Dockerfile can declare a non-root user, and the Pod spec can enforce that the container must not run as UID zero. When both layers agree, you reduce privilege inside the container and make accidental root execution easier to catch during deployment.

```dockerfile
FROM python:3.9-slim
RUN useradd -m appuser
USER appuser
COPY --chown=appuser:appuser . /app
```

On Linux, [the kubelet](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/kuberuntime/security_context_others.go#L30-L55) enforces `runAsNonRoot: true`. It rejects UID 0. Without `runAsUser`, the kubelet also rejects an image that reports only a username such as `USER appuser`, even if `/etc/passwd` lists that user. It cannot verify a nonzero UID, so the container stays in `CreateContainerConfigError`. Use a numeric nonzero `USER` in the Dockerfile or set `runAsUser` to the account's UID in the Pod or container `securityContext` (here, assume `appuser` has UID 1000).

```yaml
spec:
  securityContext:
    runAsNonRoot: true
    runAsUser: 1000
  containers:
  - name: app
    image: myapp:v1.0.0
```

A read-only root filesystem is another powerful guardrail. It forces the application to write only to explicitly mounted locations, such as `/tmp` backed by an `emptyDir`. This quickly exposes applications that quietly write caches, lock files, or generated configuration into the image filesystem instead of using declared storage.

```yaml
spec:
  containers:
  - name: app
    image: myapp:v1.0.0
    securityContext:
      readOnlyRootFilesystem: true
    volumeMounts:
    - name: tmp
      mountPath: /tmp
  volumes:
  - name: tmp
    emptyDir: {}
```

Supply-chain security adds evidence around the image. Cosign can sign images, and modern registries can store signatures and related artifacts as OCI referrers connected to the target digest. This matters most when admission policy or release automation verifies that the exact digest has an expected signature, SBOM, or provenance record before allowing the workload to run.

Troubleshooting begins by separating image acquisition from process execution. If the Pod is `Pending`, inspect Events and container states. A waiting reason of `ErrImagePull` or `ImagePullBackOff` points to image acquisition. If the image pulls and the container enters `CrashLoopBackOff`, move to logs, command arguments, probes, and application behavior. Mixing those paths wastes time because the failure phases are different.

A Pod has no `imagePullSecrets`. Must a private pull fail? Check the node's credential provider before assuming it will. An authorization error suggests checking access. A missing manifest suggests checking the repository and tag. Neither message alone proves the cause.

| Error | Cause | Solution |
|-------|-------|----------|
| `ImagePullBackOff` | Can't pull image | Check image name, registry access |
| `ErrImagePull` | Pull failed | Verify image exists, check credentials |
| `InvalidImageName` | Malformed image reference | Fix image name format |
| `ImageInspectError` | [Local image lookup failed](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/kubelet/images/image_manager.go#L110-L118) | Check Pod Events, the node runtime and its image store |

The fastest command is usually `kubectl describe pod`, because Events include messages from the kubelet and runtime. For a pull failure, inspect the image string exactly as Kubernetes sees it, check whether the pull Secret exists in the namespace, and reproduce the pull from a suitably authenticated environment only after reading the cluster-side error. A laptop pull proves little if the cluster uses different credentials.

For example, imagine the Event names `nginx:latst` and says `not found`. The process has never started, so looking for an NGINX configuration error would waste time. Compare the tag with the release record. If the intended tag is `latest`, the missing letter explains the lookup failure. Task 4 takes you from this symptom to a verified replacement Pod.

## Patterns & Anti-Patterns

Pattern one is to pin intent at the level that matters. Use a full registry path when the workload should not depend on public defaults, use a specific tag when the release process treats tags as immutable, and use a digest when exact binary repeatability is mandatory. This works because reviewers can see the intended source and mutability model in the Pod spec.

The matching anti-pattern is treating `latest` as a release channel. Teams fall into it because it shortens early demos and avoids thinking about versioning, but it makes rollbacks, audits, and incident reconstruction harder. A better alternative is a release tag created by CI, optionally paired with the digest that was promoted through the environment.

Pattern two is to make the registry credential path namespace-local and repeatable. Put the image pull Secret in the same namespace as the workload, attach it to a ServiceAccount used by related Pods, and keep the registry host aligned with the image reference. This scales better than copying Secret references into every manifest by hand.

The matching anti-pattern is debugging private image pulls from a developer laptop first. That laptop has a different credential store, network path, and registry configuration than the node runtime. Start with Pod Events and namespace objects, then use external pulls to confirm registry content only after the cluster-side authentication path is understood.

Pattern three is to order Dockerfile layers by volatility. Copy dependency manifests before application source, install dependencies while those manifests are stable, and copy frequently changing code later. This works because BuildKit and other builders can reuse expensive dependency layers when only application files change.

The matching anti-pattern is placing `COPY . .` near the top of the Dockerfile. It feels simple because the build context is available immediately, but every small source edit invalidates the downstream cache. A better structure copies only package metadata first, installs dependencies, and then copies the rest of the project.

Pattern four is to keep the runtime image smaller than the build environment. Multi-stage builds let a compiler, SDK, or package manager live in a temporary stage while the final image contains only the application and runtime files. That reduces pull time, scanning noise, and the number of tools available to an attacker inside the container.

The matching anti-pattern is shipping a full development image to production because it is easier to inspect. Debuggability matters, but production replicas should not contain compilers and package caches just to make emergency shells convenient. Use ephemeral debug containers, purpose-built diagnostic images, and observability instead of bloating every application image.

Pattern five is to align Dockerfile process defaults with Kubernetes overrides. Put the stable executable in `ENTRYPOINT`, put default arguments in `CMD`, and override only `args` when a Pod needs a different mode. This lets Kubernetes customize behavior without replacing the image's intended process launcher.

The matching anti-pattern is using `command` in every Pod spec out of habit. Overriding `command` replaces the image entrypoint and can bypass setup logic that the image author expected to run. Before changing `command`, inspect the Dockerfile or image metadata and decide whether you really mean to replace the executable.

Pattern six is to fail closed on runtime permissions. Specify a nonzero numeric UID with `USER` or `runAsUser`, set `runAsNonRoot: true`, and mount writable paths explicitly when the root filesystem is read-only. This gives the application a clear contract and turns accidental writes or root assumptions into early deployment failures instead of quiet production drift.

The matching anti-pattern is relying on a vulnerability scanner alone. Scanning is useful evidence, but it does not make a mutable tag reproducible, does not stop a root process, and does not prove that a signature belongs to the digest you deployed. Combine scanning with pinning, signing, admission checks, and Pod security settings.

## Decision Framework

Start with the failure phase. If the Pod cannot pull the image, investigate the reference, tag, registry host, pull policy, credentials, and node access. If the image pulls and the process exits, investigate `command`, `args`, user identity, writable paths, logs, and application configuration. This single split prevents most image debugging sessions from wandering.

Next decide how reproducible the workload must be. For a disposable lab Pod, a short public image tag is acceptable. For a shared development namespace, use an explicit tag and a clear pull policy. For staging and production, prefer an immutable release tag process and record the digest that was promoted, especially when signature verification or SBOM lookup depends on that digest.

Then decide how fresh the node cache should be. `Always` is reasonable for intentionally mutable tags and some development loops, but it creates registry dependency on every start. `IfNotPresent` is normally the right policy for versioned images because it avoids repeated downloads while still bootstrapping new nodes. `Never` belongs only in controlled environments where the image is preloaded.

Now check the registry trust path. Public registries expose you to external availability, throttling, and naming assumptions. [Private pulls](https://v1-37.docs.kubernetes.io/docs/concepts/containers/images/#using-a-private-registry) may use `imagePullSecrets`, node-configured credentials or a kubelet credential provider. A private registry gives teams more control over promotion, mirroring, retention and access policy.

After that, examine the image contents. If the image is large, ask whether the runtime really needs the build toolchain, package cache, shell, and distribution utilities. If the application requires dynamic libraries or certificates, do not jump straight to `scratch`; choose the smallest base that still provides the needed runtime files and support model.

Then inspect the process contract. If the image uses `ENTRYPOINT ["python"]` and `CMD ["app.py"]`, Kubernetes `args` can select another script without replacing Python. If the image embeds setup behavior in entrypoint scripts, replacing `command` may skip that behavior. The decision is not whether Kubernetes can override it; the decision is whether overriding it preserves the intended startup contract.

Next apply runtime constraints. Use non-root execution when the application does not require privileged filesystem ownership, and use read-only root filesystems when writable directories are explicit. If the application fails under those settings, the failure is useful information: the image has hidden assumptions that should be documented, mounted, or fixed before production.

Finally, decide what evidence must accompany the image. A low-risk lab image may need only a readable tag. A production image may need a digest, SBOM, vulnerability scan, provenance attestation, and Cosign signature. OCI referrers make those attachments discoverable without changing the image digest, which keeps the verification target stable.

When you are unsure, choose the option that leaves a future investigator with fewer guesses. Fully qualified image names, explicit pull policies, namespace-local Secrets, and digest-aware release records are not ceremonial. They reduce the number of hidden defaults between a YAML manifest and the process that eventually runs on a node.

## Did You Know?

- **OCI image-spec 1.1.0 was the first minor release after the 1.0.0 line from July 2017.** That long interval is one reason image format details tend to be stable across tools even while builders and registries evolve quickly. Source: [OCI Image Spec v1.1.0 release](https://github.com/opencontainers/image-spec/releases/tag/v1.1.0).
- **Docker Engine 23.0 made BuildKit the default builder on Linux in February 2023.** BuildKit's parallel execution and cache model are why modern Dockerfile ordering has a direct effect on build time. Source: [Docker Engine 23.0 release notes](https://docs.docker.com/engine/release-notes/23.0/).
- **An anonymous Docker Hub allowance can be shared.** [Docker Hub](https://docs.docker.com/docker-hub/usage/pulls/) lists 100 pulls per six hours per IPv4 address or IPv6 /64 subnet. Nodes behind one IPv4 egress address can consume the same allowance.
- **`latest` has no chronological meaning.** With neither a tag nor a digest, `nginx` selects the tag `latest`. A publisher decides which build that tag names.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Using `latest` in production | It feels convenient during development, but it hides which image content actually ran | Pin a release tag and record the digest promoted by CI |
| Typos in image names | Registry, namespace, repository, and tag are packed into one string | Read the exact image field and compare it with registry contents |
| Forgetting `imagePullSecrets` | A laptop registry login is mistaken for cluster node access | Add the Secret in the same namespace or attach it to the ServiceAccount |
| Choosing `Never` to avoid slow pulls | Cache misses are mistaken for unnecessary network use | Use `IfNotPresent` for stable tags and pre-pull only in controlled environments |
| Overriding `command` when only arguments should change | Kubernetes names differ from Dockerfile names | Set only `args` to keep the image's `ENTRYPOINT`. Setting only `command` ignores both `ENTRYPOINT` and `CMD` |
| Copying the whole source tree before dependency installation | A simple Dockerfile is written before cache behavior is considered | Copy dependency manifests first, install dependencies, then copy application code |
| Running as root by default | Base images often start with UID zero unless changed | Pair `runAsNonRoot: true` with a nonzero numeric `USER` or `runAsUser` |
| Treating scan results as the whole supply-chain story | Vulnerability reports do not prove identity, provenance, or immutability | Combine scans with digest pinning, signatures, SBOMs, and admission policy |

## Quiz

<details>
  <summary>1. Your Deployment uses <code>image: myapp</code> and a developer says a new image was pushed, but a restarted Pod still behaves like the old application. What do you check first?</summary>

  Start by expanding the implicit reference: `myapp` means `myapp:latest`, normally from the default registry namespace. Check the exact Pod image field, the registry repository that was pushed, and whether the pushed tag is actually `latest`. The deeper fix is to stop relying on the mutable default and deploy an explicit release tag or digest so the rollout names the intended content.

</details>

<details>
  <summary>2. A Pod is stuck in <code>ImagePullBackOff</code>, and the image pulls from your laptop. How do you diagnose the cluster-side cause?</summary>

  Use `kubectl describe pod` and read Events before changing the manifest. If Events mention `unauthorized` or `authentication required`, inspect `imagePullSecrets`, ServiceAccount configuration, namespace placement, and the registry host in the Secret. If Events mention `manifest unknown` or `not found`, inspect the repository path and tag. A laptop pull only proves your laptop has access, not that the node runtime has the same credentials.

</details>

<details>
  <summary>3. An image has <code>ENTRYPOINT ["python"]</code> and <code>CMD ["app.py"]</code>. In Kubernetes you need to run <code>python test.py</code> for one Pod. Which field should you override?</summary>

  Override `args` with `["test.py"]` and leave `command` unset. The image's `ENTRYPOINT` still supplies `python`, and your `args` replace its `CMD`. Setting only `command: ["test.py"]` would ignore both image values and try to execute the script directly. Setting only `command: ["python"]` would start Python with no script.

</details>

<details>
  <summary>4. Your team wants faster restarts for versioned images such as <code>myapp:v2.1.0</code>, and someone proposes <code>imagePullPolicy: Never</code>. Why is that dangerous?</summary>

  `Never` makes the Pod depend on a preloaded image on every node. It may work on one node and fail immediately when the Deployment scales to a new node, during node replacement, or after disaster recovery. For stable tags, `IfNotPresent` gives the cache benefit while still allowing a node to pull the image when it is missing. If pulls are still slow, investigate registry caching or mirrors rather than disabling pulls completely.

</details>

<details>
  <summary>5. A Dockerfile starts with <code>FROM ubuntu:latest</code>, runs <code>COPY . .</code>, and then installs dependencies. Builds are slow and the image is large. What two changes give the biggest improvement?</summary>

  First, move dependency metadata such as `requirements.txt` or `package.json` before the full source copy, then install dependencies from that stable layer. This preserves cache reuse when application code changes. Second, choose a smaller supported runtime base such as a slim, Alpine, distroless, Wolfi-based, or multi-stage final image when compatible. Those changes reduce rebuild work and remove unnecessary runtime files.

</details>

<details>
  <summary>6. A mixed ARM64 and AMD64 cluster pulls the same image name on both node types without architecture-specific tags. What OCI mechanism makes that possible?</summary>
  The registry serves an OCI image index, also called a multi-platform manifest list in Docker terminology. The index points to platform-specific manifests, and the node runtime selects the manifest matching the node architecture and operating system. This lets one logical image reference work across node types, as long as the registry contains a compatible manifest for each scheduled platform.
</details>

<details>
  <summary>7. Security policy requires an SBOM and Cosign signature for the exact image digest, but the release team does not want to mutate the image manifest. What registry feature helps?</summary>
  OCI referrers let signatures, SBOMs, and attestations point to a target digest as related artifacts. The target image digest stays stable because the metadata refers to the image instead of being inserted into the image manifest. This is useful for admission controllers and release automation that verify evidence for the exact deployed digest.
</details>

<details>
  <summary>8. A Pod pulls successfully but exits with an executable error after someone added <code>command: ["worker"]</code>. Where do you look?</summary>

  Inspect the image's original `ENTRYPOINT` and `CMD`, then compare them with the Pod `command` and `args`. If the Pod sets only `command`, both image values are ignored and `worker` starts with no arguments. It may have skipped a launcher script, lost arguments it needs, or named a binary that is not on the path. If only the worker mode should change, remove `command` and override `args` instead. If the executable really must change, put its arguments in the Pod too, and make sure it exists in the image with the expected permissions.

</details>

## Hands-On Exercise

A staging Deployment cannot start. First diagnose the pull, then fix the controller. Later you will compare a standalone Pod, check registry credentials and test how the image defaults interact with the Pod spec.

Use a **new Bash session** with Docker, [kind v0.33.0](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), kubectl matching the pinned node and access to Docker Hub. Setup creates a private Kubernetes {{exam-version ckad}} cluster and kubeconfig. Use this session for the whole lab. Stop on errors. If a [wait](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_wait/) times out, describe the Pod before cleanup. A timeout alone cannot distinguish a scheduling delay from a registry failure.

**Task 1: Create a broken Deployment**

Continue only if Setup prints the server version and creates `broken-app`. A repeat start refuses to replace the lab. If creation fails before the node ID is recorded, check `kind get clusters` on the printed daemon. Leave a name of uncertain ownership alone. Once the name is absent, remove the private directory’s `config` file if present and use `rmdir` on the empty directory. Start again in a fresh shell.

```bash
start_images() {
  [[ -z ${lab:-} ]] || { echo "Use a fresh shell for another lab." >&2; return 1; }
  # A failed start must never fall back to your usual cluster.
  export KUBECONFIG=/dev/null/ckad-images || return 1
  lab=$(mktemp -d /tmp/ckad-images.XXXXXXXX) || return 1
  cluster=images-${lab##*/}
  cluster=${cluster,,}
  cluster=${cluster/./-}
  export KUBECONFIG="$lab/config" KIND_EXPERIMENTAL_PROVIDER=docker
  readonly lab cluster KUBECONFIG KIND_EXPERIMENTAL_PROVIDER
  images_deleting= images_cleaned=
  daemon=$(docker info --format '{{.ID}}') && [[ -n $daemon ]] ||
    { echo "Cannot identify the Docker daemon." >&2; return 1; }
  readonly daemon
  echo "Lab $cluster in $lab on Docker $daemon"
  kind create cluster --name "$cluster" --kubeconfig "$KUBECONFIG" --wait 180s \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 ||
    { echo "Creation failed. Check $cluster before retrying." >&2; return 1; }
  node_id=$(docker inspect --format '{{.Id}}' "$cluster-control-plane") && [[ -n $node_id ]] ||
    { echo "Cannot confirm ownership of $cluster." >&2; return 1; }
  readonly node_id
  trap cleanup_images EXIT
  local context
  context=$(kubectl config current-context) && [[ $context == "kind-$cluster" ]] ||
    { echo "Wrong kubectl context." >&2; return 1; }
}
images_daemon() {
  local current
  if ! current=$(docker info --format '{{.ID}}') || [[ -z $daemon || $current != "$daemon" ]]; then
    echo "Docker must answer from the original daemon." >&2
    return 1
  fi
}
cleanup_images() {
  if [[ ${images_cleaned:-} == "$cluster" && -n $cluster ]]; then
    echo "Already removed $cluster"
    return 0
  fi
  [[ -n ${node_id:-} && $lab =~ ^/tmp/ckad-images\.[[:alnum:]]{8}$ && $KUBECONFIG == "$lab/config" ]] ||
    { echo "Missing lab identity. Check Setup before deleting anything." >&2; return 1; }
  images_daemon || return 1
  local nodes remaining tag ids owner file dir
  nodes=$(docker ps -a --no-trunc --filter "label=io.x-k8s.kind.cluster=$cluster" --format '{{.ID}}') || return 1
  if [[ $nodes == "$node_id" ]]; then
    images_deleting=$cluster
    kind delete cluster --name "$cluster" --kubeconfig "$KUBECONFIG" || return 1
  elif [[ -n $nodes || ${images_deleting:-} != "$cluster" ]]; then
    echo "Unexpected nodes for $cluster. Keeping $lab." >&2
    return 1
  fi
  images_daemon && remaining=$(kind get clusters) &&
    [[ $'\n'$remaining$'\n' != *$'\n'"$cluster"$'\n'* ]] ||
    { echo "Cannot confirm removal of $cluster. Keeping $lab." >&2; return 1; }
  for tag in python original optimized release; do
    ids=$(docker image ls --quiet "$cluster:$tag") || return 1
    [[ -n $ids ]] || continue
    owner=$(docker image inspect --format '{{index .Config.Labels "ckad.images.lab"}}' "$cluster:$tag") &&
      [[ $owner == "$lab" ]] ||
      { echo "Unexpected image at $cluster:$tag." >&2; return 1; }
    docker image rm --no-prune "$cluster:$tag" || return 1
  done
  for file in "$KUBECONFIG" "$lab/python/"{app.py,requirements.txt} "$lab/app/"{package.json,index.js}; do
    [[ ! -e $file ]] || rm -- "$file" || return 1
  done
  for dir in "$lab/app" "$lab/python" "$lab"; do
    [[ ! -d $dir ]] || rmdir "$dir" || return 1
  done
  images_cleaned=$cluster
  trap - EXIT
  echo "Removed $cluster"
}
start_images && kubectl version &&
  kubectl wait --for=condition=Ready node --all --timeout=180s &&
  kubectl wait --for=create serviceaccount/default --timeout=90s &&
  kubectl create deploy broken-app --image=nginx:nonexistent
```

**Task 2: Diagnose the failure**

The Deployment can exist before its Pod does. Wait for the Pod, then for a failed pull to enter backoff. Read the full Events section. Look for `nginx:nonexistent` and a missing manifest or `not found`. If you see a rate limit, DNS failure or authorization error instead, resolve that first.

```bash
kubectl wait --for=create pod -l app=broken-app --timeout=90s
kubectl wait pod -l app=broken-app --for=jsonpath='{.status.containerStatuses[*].state.waiting.reason}'=ImagePullBackOff --timeout=180s
kubectl get pods -l app=broken-app
kubectl describe pod -l app=broken-app

# Fix by patching the deployment
kubectl set image deploy/broken-app nginx=nginx:alpine
kubectl rollout status deploy/broken-app --timeout=180s
kubectl get pods -l app=broken-app -o wide
kubectl get pods -l app=broken-app -o jsonpath='{range .items[*]}{.spec.containers[0].image}{" "}{.status.containerStatuses[0].ready}{"\n"}{end}'

# Cleanup
kubectl delete deploy broken-app
```

**Task 3: Parse image names**

Before changing manifests, practice translating references into their registry, namespace, image, and tag components. This is the mental model you use when Events mention `not found`, because the missing part may be the repository path rather than the final tag.

```text
1. nginx
   Registry: docker.io (default)
   Namespace: library (default)
   Image: nginx
   Tag: latest (default)

2. gcr.io/google-containers/pause:3.2
   Registry: gcr.io
   Namespace: google-containers
   Image: pause
   Tag: 3.2

3. mycompany.com/team/app:v2.0.0-alpine
   Registry: mycompany.com
   Namespace: team
   Image: app
   Tag: v2.0.0-alpine
```

**Task 4: Fix another image pull failure**

This drill repeats the same diagnosis with a Pod instead of a Deployment. Notice that deleting and recreating a standalone Pod is reasonable in a lab, while a managed workload should usually be fixed by patching the controller so replacement Pods inherit the corrected image.

```bash
# Create broken pod
kubectl run broken --image=nginx:1.999.0

# Diagnose
kubectl wait pod/broken --for=jsonpath='{.status.containerStatuses[*].state.waiting.reason}'=ImagePullBackOff --timeout=180s
kubectl describe pod broken
kubectl get pod broken -o jsonpath='{.spec.containers[0].image}{"\n"}'

# Fix
kubectl delete pod broken
kubectl run broken --image=nginx:alpine
kubectl wait pod/broken --for=condition=Ready --timeout=180s
kubectl get pod broken
kubectl get pod broken -o jsonpath='{.spec.containers[0].image}{" "}{.status.containerStatuses[0].ready}{"\n"}'

# Cleanup
kubectl delete pod broken
```

**Task 5: Wire a private registry Secret**

Use dummy values and inspect both server-side dry runs. Look for `kubernetes.io/dockerconfigjson`, then `myregistry` on the first Pod and `myapp-sa myregistry` on the second. Neither Pod is scheduled. This proves direct and inherited Secret references without attempting a private pull. Create the account with its Secret reference in one request. [Admission](https://github.com/kubernetes/kubernetes/blob/v1.37.0/plugin/pkg/admission/serviceaccount/admission.go#L259-L280) can read a cached account before a separate patch reaches the cache.

```bash
# Create registry secret
kubectl create secret docker-registry myregistry \
  --docker-server=registry.example.invalid \
  --docker-username=testuser \
  --docker-password=your-password-here

kubectl get secret myregistry -o jsonpath='{.type}{"\n"}'
kubectl create --dry-run=server -o jsonpath='{.spec.imagePullSecrets[0].name}{"\n"}' -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: private-pod
spec:
  containers:
  - name: app
    image: registry.example.invalid/app:v1
  imagePullSecrets:
  - name: myregistry
EOF

# Now omit the Pod's list and select a ServiceAccount that has one.
kubectl create -f - <<'EOF'
apiVersion: v1
kind: ServiceAccount
metadata:
  name: myapp-sa
imagePullSecrets:
- name: myregistry
EOF
kubectl run inherited --image=registry.example.invalid/app:v1 --dry-run=server \
  --overrides='{"spec":{"serviceAccountName":"myapp-sa"}}' \
  -o jsonpath='{.spec.serviceAccountName}{" "}{.spec.imagePullSecrets[0].name}{"\n"}'
kubectl delete serviceaccount myapp-sa
kubectl delete secret myregistry
```

**Task 6: Override command and args**

Predict which fields each Pod will store. BusyBox lets the first Pod run `echo` through `args` alone. The second explicitly launches a shell. Both processes exit after printing, so use `restartPolicy: Never` and wait for `Succeeded` before reading logs. A completed Pod need not be Ready.

```bash
# Part A: args-only override — Kubernetes `args` maps to Dockerfile `CMD`
# Leave `command` unset so the image entrypoint (if any) stays in place.
kubectl create -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: args-only-cmd
spec:
  restartPolicy: Never
  containers:
  - name: busybox
    image: busybox
    args: ["echo", "Args-only override replaces image CMD"]
EOF

kubectl wait pod/args-only-cmd --for=jsonpath='{.status.phase}'=Succeeded --timeout=180s
kubectl logs args-only-cmd
kubectl get pod args-only-cmd -o jsonpath='command={.spec.containers[0].command}{"\n"}'
kubectl get pod args-only-cmd -o jsonpath='args={.spec.containers[0].args}{"\n"}'

# Part B: command+args — replaces Dockerfile ENTRYPOINT and CMD
kubectl create -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: command-and-args
spec:
  restartPolicy: Never
  containers:
  - name: busybox
    image: busybox
    command: ["sh", "-c"]
    args: ["echo 'command replaces ENTRYPOINT; args replace CMD'"]
EOF

kubectl wait pod/command-and-args --for=jsonpath='{.status.phase}'=Succeeded --timeout=180s
kubectl logs command-and-args
kubectl get pod command-and-args -o jsonpath='command={.spec.containers[0].command}{"\n"}'
kubectl get pod command-and-args -o jsonpath='args={.spec.containers[0].args}{"\n"}'

# Cleanup
kubectl delete pod args-only-cmd command-and-args
```

**Task 7: Compare pull policies**

Predict the policies for a bare name, a digest and a tag plus digest. Use server-side dry runs to see the defaults without pulling anything. Then compare two explicit policies on live Pods. What can their stored fields tell you about the number of bytes downloaded?

```bash
digest=sha256:25a0ee122bb000ec1286aa01f6dd34c8e01fb1a2c730e723398c513093cdc2c8
preview_policy() {
  kubectl run preview --image="$1" --dry-run=server -o jsonpath='{.spec.containers[0].image}{" "}{.spec.containers[0].imagePullPolicy}{"\n"}'
}
preview_policy nginx
preview_policy nginx:alpine
preview_policy "nginx@$digest"
preview_policy "nginx:latest@$digest"

kubectl create -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: pull-always
spec:
  containers:
  - name: nginx
    image: nginx:alpine
    imagePullPolicy: Always
---
apiVersion: v1
kind: Pod
metadata:
  name: pull-ifnotpresent
spec:
  containers:
  - name: nginx
    image: nginx:alpine
    imagePullPolicy: IfNotPresent
EOF

kubectl wait --for=condition=Ready pod/pull-always pod/pull-ifnotpresent --timeout=180s
kubectl get pod pull-always pull-ifnotpresent -o jsonpath='{range .items[*]}{.metadata.name}{" "}{.spec.containers[0].imagePullPolicy}{" "}{.status.containerStatuses[0].ready}{"\n"}{end}'

# Cleanup
kubectl delete pod pull-always pull-ifnotpresent
```

**Task 8: Complete image troubleshooting**

This scenario combines controller status, Pod selection, Event inspection, image correction, and rollout verification. Use it as a timed CKAD-style drill: identify the failing image reference, change the controller, and prove the replacement Pod reaches the expected state.

```bash
# Setup (simulating the problem)
kubectl create deploy webapp --image=nginx:alpine-wrong-tag

# YOUR TASK: Find and fix the issue

# Step 1: Check deployment status
kubectl get deploy webapp
kubectl wait --for=create pod -l app=webapp --timeout=90s
kubectl wait pod -l app=webapp --for=jsonpath='{.status.containerStatuses[*].state.waiting.reason}'=ImagePullBackOff --timeout=180s
kubectl get pods -l app=webapp
kubectl describe pods -l app=webapp

# Step 4: Fix
kubectl set image deploy/webapp nginx=nginx:alpine

# Step 5: Verify
kubectl rollout status deploy/webapp --timeout=180s
kubectl get pods -l app=webapp
kubectl get pods -l app=webapp -o jsonpath='{range .items[*]}{.spec.containers[0].image}{" "}{.status.containerStatuses[0].ready}{"\n"}{end}'

# Cleanup
kubectl delete deploy webapp
```

**Task 9: Optimize a Dockerfile**

First run the Python example as `appuser` with no external dependencies. Then compare two builds of a small Node.js application. Which one would reinstall dependencies after an edit to `index.js`? Keep the build context separate from your kubeconfig.

```bash
free_tag() {
  images_daemon && [[ -n ${node_id:-} && -z $images_deleting ]] ||
    { echo "Start the lab before building." >&2; return 1; }
  local existing
  existing=$(docker image ls --quiet "$cluster:$1") || return 1
  [[ -z $existing ]] || { echo "$cluster:$1 already exists." >&2; return 1; }
}
prepare_builds() {
  free_tag python || return 1
  mkdir "$lab/python" "$lab/app" || return 1
  echo 'import os; assert os.getuid() != 0; print("Python started")' > "$lab/python/app.py" &&
    touch "$lab/python/requirements.txt" &&
    echo '{"name":"demo","version":"1.0.0"}' > "$lab/app/package.json" &&
    echo 'console.log("app started")' > "$lab/app/index.js"
}
build_image() {
  free_tag "$1" && [[ -d $lab/$2 ]] &&
    docker build --label "ckad.images.lab=$lab" -t "$cluster:$1" -f - "$lab/$2"
}
prepare_builds
build_image python python <<'EOF'
FROM python:3.9-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt
RUN useradd -m appuser
USER appuser
COPY --chown=appuser:appuser . /app
EXPOSE 8080
CMD ["python", "app.py"]
EOF
images_daemon && docker run --rm "$cluster:python"
build_image original app <<'EOF'
FROM node:24
WORKDIR /usr/src/app
COPY . .
RUN npm install
CMD ["node", "index.js"]
EOF
images_daemon && docker run --rm "$cluster:original"
```

Compare the dependency layer with the first build. Here a source edit leaves the input to `npm install` unchanged. The Alpine variant works for this JavaScript example. Check native dependencies before changing bases in a real project.

```bash
build_image optimized app <<'EOF'
FROM node:24-alpine
WORKDIR /usr/src/app

# Keep dependency installation independent of index.js
COPY package*.json ./
RUN npm install

# Copy the application last
COPY . .
USER node
CMD ["node", "index.js"]
EOF
free_tag release && docker tag "$cluster:optimized" "$cluster:release"
images_daemon && docker run --rm "$cluster:release"
docker image ls "$cluster" --format '{{.Tag}} {{.ID}}'
```

**Cleanup.** Expect `Python started` from the historical Python example and `app started` from both Node.js runs. Cleanup checks the original Docker daemon, the single node ID and the image labels before removing this run’s resources. It also runs on shell exit. If it refuses, keep the shell, correct the reported problem and retry. A second successful call reports the lab already removed.

```bash
cleanup_images
```

**Success Criteria:**

- [ ] Diagnosed an `ImagePullBackOff` by reading Pod Events and identifying the failing image reference.
- [ ] Designed a corrected image reference and pull policy that allows the workload to start predictably.
- [ ] Confirmed a private registry Pod references the expected `imagePullSecrets` entry.
- [ ] Compared Kubernetes `command` and `args` with Dockerfile `ENTRYPOINT` and `CMD` behavior in a live Pod.
- [ ] Optimized a Dockerfile for layer caching, smaller base image selection, and cleaner runtime contents.
- [ ] Evaluated whether OCI image indexes, digests, signatures, or referrers would matter for the workload you just debugged.

<details>
  <summary>Solution notes</summary>

  The failed pull should name the bad tag. Look for a successful rollout and a `1/1` replacement, even if an old Pod is still terminating. For each fix, look for `nginx:alpine true` on the same line. That pairs the new image with its container’s readiness. The first log should read `Args-only override replaces image CMD` with an empty `command` field. The second should read `command replaces ENTRYPOINT; args replace CMD` with both fields populated.

  Expect `Always`, `IfNotPresent`, `IfNotPresent`, `Always` in the four dry runs. The live Pods should report `pull-always Always true` and `pull-ifnotpresent IfNotPresent true`. Neither field measures network traffic.

</details>

## Learner check

> A new Pod uses `nginx:latest@sha256:…`. The publisher moves `latest`. Which content should the next start use, and why might it still contact a registry? Explain what changes if you omit just the tag.

## Sources

- https://kubernetes.io/docs/concepts/containers/images/
- https://kubernetes.io/docs/tasks/configure-pod-container/pull-image-private-registry/
- https://kubernetes.io/docs/tasks/inject-data-application/define-command-argument-container/
- https://kubernetes.io/docs/tasks/configure-pod-container/security-context/
- https://github.com/opencontainers/image-spec/releases/tag/v1.1.0
- https://github.com/opencontainers/image-spec/blob/v1.1.1/spec.md
- https://github.com/opencontainers/image-spec/blob/v1.1.1/media-types.md
- https://github.com/opencontainers/distribution-spec/blob/v1.1.1/spec.md
- https://github.com/opencontainers/runtime-spec/releases/tag/v1.3.0
- https://docs.docker.com/reference/dockerfile/
- https://docs.docker.com/build/building/multi-stage/
- https://docs.docker.com/build/buildkit/
- https://docs.docker.com/engine/release-notes/23.0/
- https://docs.docker.com/docker-hub/usage/pulls/
- https://docs.docker.com/engine/storage/containerd/
- https://docs.sigstore.dev/cosign/
- https://www.alpinelinux.org/releases/

## Next Module

[Module 1.2: Jobs and CronJobs](../module-1.2-jobs-cronjobs/) - Master executing isolated workloads and scheduling resilient batch infrastructure.
