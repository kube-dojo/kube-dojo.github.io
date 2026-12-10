---
revision_pending: false
title: "Module 1.7: kubeadm Basics - Cluster Bootstrap"
slug: k8s/cka/part1-cluster-architecture/module-1.7-kubeadm
sidebar:
  order: 8
lab:
  id: cka-1.7-kubeadm
  url: https://killercoda.com/kubedojo/scenario/cka-1.7-kubeadm
  duration: "40 min"
  difficulty: intermediate
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - CKA competencies "Prepare underlying infrastructure for installing a Kubernetes cluster", "Create and manage Kubernetes clusters using kubeadm" and "Manage the lifecycle of Kubernetes clusters" (Cluster Architecture, Installation and Configuration)
>
> **Time to Complete**: 60-75 minutes — an unmeasured planning estimate for the reading and the exercise; lab cluster creation is excluded.
>
> **Prerequisites**: Module 1.1 (Control Plane), Module 1.2 (Extension Interfaces)
>
> **Exam environment**: The CKA exam environment runs Kubernetes {{exam-version cka}}. Lesson checked against the Kubernetes 1.37 documentation, release notes and source on 2026-11-30; the hands-on lab pins a Kubernetes 1.37 kind node image. <!-- exam-version-literal: historical 1.37 -->

**Short on time?** Try the [quiz](#quiz) to check which parts of the bootstrap and maintenance sequence you can explain.

---

## What You'll Be Able to Do

After this module, you will be able to:
- **Design** a kubeadm bootstrap sequence that covers host preparation, preflight checks, `kubeadm init`, CNI installation, and worker join tokens.
- **Diagnose** static Pod and kubelet failures by using local logs, manifests, and container runtime tools when the API server is unavailable.
- **Evaluate** certificate and etcd maintenance risk by checking expiry, planning renewal, and protecting snapshots before disruptive work.
- **Implement** safe node maintenance and lifecycle work with cordon, drain, uncordon, one-minor-at-a-time upgrades, and kubeadm reset.

---

## Why This Module Matters

Hypothetical scenario: you inherit a small kubeadm cluster that runs an internal platform team service, and the control plane is healthy until a routine node reboot exposes a forgotten bootstrap detail. New pods stop receiving IP addresses, a replacement worker cannot join, and `kubectl` works from one administrator laptop but not from another. Nothing about the incident requires exotic Kubernetes knowledge, yet the cluster remains stuck because the team only knows managed-cluster abstractions and has never looked at `/etc/kubernetes`, kubelet static Pod manifests, bootstrap tokens, or the certificates kubeadm creates during initialization.

kubeadm matters because it is deliberately close to the machinery. Managed services hide most of this machinery until something underneath them leaks, but the CKA exam expects you to reason from first principles when a node will not join, a static Pod keeps returning after deletion, a certificate is close to expiry, or a drained node remains unschedulable after maintenance. The point of this module is not to memorize every kubeadm subcommand. The point is to connect each file, certificate, token, and node operation to the control-plane behavior you already studied in earlier modules.

Think of kubeadm like a construction foreman with blueprints. When you run `kubeadm init`, it does not become the building, and it does not keep managing every brick after the cluster exists. It lays the foundation by generating certificates and kubeconfigs, places the control plane into static Pod manifests, asks kubelet to keep those Pods running, and prints a join instruction for future workers. Once that foundation exists, your operational job changes from "run the installer" to "protect the files and processes that installer created."

You will first map the bootstrap sequence, then practice the commands that initialize a control plane, install networking, join nodes, inspect static Pods, protect certificates and etcd data, upgrade one minor at a time, and perform node maintenance. At each step, identify what kubeadm writes and which component reads it next.

---

## Bootstrap Anatomy: What kubeadm Builds

kubeadm is best understood as a bootstrap coordinator rather than a full cluster lifecycle platform. It validates the host, writes certificate material, creates kubeconfig files, renders static Pod manifests, and arranges enough cluster add-ons for the API server to become usable. It does not install your container runtime, decide your cloud load balancer design, pick your CNI plugin, or keep editing your operating system after the cluster is initialized. That boundary is useful because it keeps kubeadm predictable, but it also means a broken prerequisite remains your responsibility.

The first practical lesson is that kubeadm creates a Kubernetes control plane by asking kubelet to run static Pods. That design feels indirect at first: instead of starting `kube-apiserver` with systemd, kubeadm writes a YAML file into a watched directory, and kubelet starts the container from that manifest. This is why a kubeadm control plane can recover its API server container even when the API server itself is temporarily unavailable. The local kubelet is the supervisor for the control-plane containers, so file-level diagnosis remains possible when API-level diagnosis is not.

`kubeadm init` is a sequence of named phases, and the names are the ones `kubeadm init --help` and error messages print. The list below is the order kubeadm 1.37 runs them in; each phase can also be run alone with `kubeadm init phase <name>`. <!-- exam-version-literal: example 1.37 -->

```text
kubeadm init phases, in order
  1. preflight           host checks: runtime socket, free ports, swap, cgroups, ip_forward
  2. certs               cluster CA, etcd CA, front-proxy CA and leaf certificates
                         -> /etc/kubernetes/pki/
  3. kubeconfig          admin.conf, super-admin.conf, kubelet.conf,
                         controller-manager.conf, scheduler.conf -> /etc/kubernetes/
  4. etcd                static Pod manifest for the local etcd member
  5. control-plane       static Pod manifests for kube-apiserver,
                         kube-controller-manager, kube-scheduler
                         -> /etc/kubernetes/manifests/
  6. kubelet-start       writes the kubelet configuration and (re)starts kubelet,
                         which starts the static Pods
  7. wait-control-plane  waits until kubelet and every control-plane component is healthy
  8. upload-config       stores the kubeadm and kubelet configuration as ConfigMaps
  9. upload-certs        only with --upload-certs: encrypted CA material for
                         additional control-plane nodes
 10. mark-control-plane  control-plane label and NoSchedule taint on this node
 11. bootstrap-token     bootstrap token plus the RBAC rules joining nodes need
 12. kubelet-finalize    switches kubelet to its rotated client certificate
 13. addon               CoreDNS and kube-proxy
 14. show-join-command   prints the kubeadm join commands
```

The sequence gives you a reliable troubleshooting order. If `kubeadm init` fails in `preflight`, you look at the host: runtime socket, ports, swap, cgroups, host identity. If certificates and kubeconfigs exist but `wait-control-plane` times out, you inspect kubelet logs and the static Pod containers. If the API server is reachable but CoreDNS is pending, you check whether a CNI plugin was installed and whether its pod CIDR matches the cluster configuration. Each failure point narrows the search space because kubeadm leaves visible artifacts behind.

kubeadm also has deliberate non-goals, and those non-goals are exam-relevant. It does not install containerd, kubelet, kubeadm, or kubectl for you. It does not install a CNI plugin during `init`, because CNI choice depends on the networking model you want. It does not build an external load balancer for an HA control plane, because that belongs to your infrastructure layer. It can add extra control-plane nodes, but a production HA design still needs a stable endpoint in front of the API servers.

Before running kubeadm on a fresh host, treat prerequisites as part of the bootstrap plan rather than as a footnote. A missing container runtime socket, enabled swap, a cgroup v1 host, disabled IPv4 forwarding, duplicate host identity, or blocked API server port causes failures that look like "Kubernetes is broken" when the real problem is the node preparation contract.

**Pause and predict:** if kubelet is installed but the container runtime is stopped, which bootstrap step can still complete, and which must fail when kubelet tries to start static Pod containers?

<details>
<summary>Check your prediction</summary>

In practice `preflight` fails first, because kubeadm connects to the runtime socket to check it. If you skip that check, the phases that only write files (`certs`, `kubeconfig`, `etcd`, `control-plane`) can still put certificates, kubeconfigs and static Pod manifests on disk, but `wait-control-plane` times out: kubelet cannot ask the runtime to create the Pod sandboxes and containers, so no API server ever answers.

</details>

Verifying node preparation and runtime socket availability before running bootstrap commands prevents diagnosing control plane failures that stem entirely from missing underlying host services.

```bash
# Required on ALL nodes before kubeadm init or join:
# 1. A CRI container runtime (for example containerd 2.x) with its socket running
# 2. kubelet, kubeadm (and kubectl where you administer the cluster),
#    from the package repository for the cluster's minor version
# 3. Swap disabled, or kubelet configured to tolerate swap
# 4. cgroup v2
# 5. IPv4 forwarding enabled (net.ipv4.ip_forward = 1)
# 6. Required ports open (6443, 2379-2380, 10250, 10257, 10259 on control planes)
# 7. Unique hostname, MAC address and product_uuid
```

Three of those prerequisites changed meaning in recent releases, so older guides get them wrong.

- **Swap.** kubelet's `failSwapOn` setting still defaults to `true`, so kubelet refuses to start on a host with swap enabled unless you configure it to tolerate swap. kubeadm's own `Swap` preflight check prints a warning. If the other checks and setup phases succeed, `wait-control-plane` times out waiting for the kubelet health endpoint. Disable swap, or set `failSwapOn: false` (and a `swapBehavior` if workloads may use swap) in the kubelet configuration on purpose.
- **cgroup v1.** Since Kubernetes 1.35, kubelet's `failCgroupV1` defaults to `true` and kubeadm's `SystemVerification` preflight check fails on a cgroup v1 host when the kubelet is 1.35 or newer. Use a cgroup v2 host. <!-- exam-version-literal: historical 1.35 -->
- **cgroup driver.** The kubelet and the runtime must use the same cgroup driver, and `systemd` is the recommended one on cgroup v2 (for containerd 2.x, `SystemdCgroup = true` in the runc options of `/etc/containerd/config.toml`). With a runtime that implements the CRI `RuntimeConfig` call, which means containerd 2.0 or later, the kubelet reads the driver from the runtime. kubeadm 1.37's `ContainerRuntimeVersion` preflight check warns when the runtime lacks that call, and its message says the kubelet's fallback to its own `cgroupDriver` setting will be removed in 1.38. <!-- exam-version-literal: example 1.37 1.38 -->

kubeadm, kubelet and kubectl come from the community package repositories at `pkgs.k8s.io`, which have one repository per Kubernetes minor version. The legacy Google-hosted `apt.kubernetes.io` and `yum.kubernetes.io` repositories were frozen in 2023 and cannot install current releases. The commands below follow the upstream install page for Debian or Ubuntu with the `v1.37` repository; the page has the equivalent `dnf` repository file for RHEL-family hosts. Holding the packages stops a routine `apt upgrade` from moving a node to a new version outside your upgrade procedure.

```bash
# Debian/Ubuntu: install kubelet, kubeadm and kubectl from the v1.37 repository
sudo apt-get update
sudo apt-get install -y apt-transport-https ca-certificates curl gpg
sudo mkdir -p -m 755 /etc/apt/keyrings
curl -fsSL https://pkgs.k8s.io/core:/stable:/v1.37/deb/Release.key \
  | sudo gpg --dearmor -o /etc/apt/keyrings/kubernetes-apt-keyring.gpg
echo 'deb [signed-by=/etc/apt/keyrings/kubernetes-apt-keyring.gpg] https://pkgs.k8s.io/core:/stable:/v1.37/deb/ /' \
  | sudo tee /etc/apt/sources.list.d/kubernetes.list
sudo apt-get update
sudo apt-get install -y kubelet kubeadm kubectl
sudo apt-mark hold kubelet kubeadm kubectl
sudo systemctl enable --now kubelet   # it restarts in a loop until kubeadm init or join configures it
```

You can see the phase design in the command output, because kubeadm prefixes each line with the phase it is running, such as `[preflight]`, `[certs]` or `[wait-control-plane]`. That output is evidence, so keep it when a lab or real cluster fails. If the preflight phase complains about swap, fix swap. If static Pod manifest generation succeeds but the API server never becomes reachable, move down the stack to kubelet and the runtime. The discipline is similar to reading a compiler error: the first meaningful failure usually gives you a better lead than the cascade of later symptoms.

On the CKA exam, kubeadm questions are usually less about building a production cluster from an empty VM and more about recognizing where kubeadm placed the moving parts. Still, the bootstrap model pays off outside the exam as well. If you know that certificates live under `/etc/kubernetes/pki`, that control-plane Pod manifests live under `/etc/kubernetes/manifests`, and that the kubelet is the local supervisor, you can diagnose failures even when the cluster API is temporarily unreachable.

---

## Initialize the Control Plane and Install Networking

The `kubeadm init` command starts the control plane, but the flags you choose encode assumptions that will keep affecting the cluster. A pod network CIDR must match the CNI plugin you plan to install. An API server advertise address must be reachable by the nodes that will join. A control-plane endpoint lets you put a load balancer in front of several API servers later. A Kubernetes version pin controls the control-plane image versions and should line up with the packages you installed on the host. These are not decorative flags; they are the first durable decisions in the cluster.

```bash
# Initialize control plane
sudo kubeadm init

# With specific pod network CIDR (required by some CNIs)
sudo kubeadm init --pod-network-cidr=10.244.0.0/16

# With specific API server address (for HA or custom networking)
sudo kubeadm init --apiserver-advertise-address=192.168.1.10

# With a stable endpoint for future control-plane nodes, and the certificates
# they need uploaded as an encrypted Secret (see the join section)
sudo kubeadm init --control-plane-endpoint=k8s-api.example.internal:6443 --upload-certs

# With a specific Kubernetes version (match your installed packages)
sudo kubeadm init --kubernetes-version=v1.37.0
```

The simplest command is useful in a lab, but real troubleshooting often begins with the more explicit variants. If a node joins but pods cannot communicate, the pod CIDR and CNI configuration are early suspects. If a worker receives a join command containing an address it cannot route to, the advertise address or control-plane endpoint choice is suspect. If packages and control-plane images are from different minor versions, version-skew rules matter before you assume the network is at fault. kubeadm 1.37 also refuses to deploy a control plane more than one minor older than itself, so a kubeadm binary and its `--kubernetes-version` have to agree closely. <!-- exam-version-literal: example 1.37 -->

For repeatable clusters, a kubeadm configuration file is safer than a long command line copied from a notes page. The file records cluster settings such as the Kubernetes version, pod subnet, service subnet, image repository, control-plane endpoint, certificate validity and certificate subject alternative names in one reviewable artifact. That matters in teams because another operator can inspect the intended bootstrap values before the command runs. It also matters during rebuilds because the second control plane should not be initialized from someone's memory of the first one.

kubeadm 1.37 uses the `kubeadm.k8s.io/v1beta4` configuration API for `init`. The older `v1beta3` API, deprecated since kubeadm 1.31, was removed in 1.37: a `v1beta3` file now fails with an error that names the old API and tells you to use kubeadm 1.36 to convert it with `kubeadm config migrate --old-config old.yaml --new-config new.yaml`. A `kubeadm.k8s.io/v1` API also exists in the 1.37 binary as an experimental placeholder. `kubeadm config migrate` and `kubeadm config validate` have an `--allow-experimental-api` flag for the unreleased API. In `v1beta4`, component `extraArgs` are a list of `name`/`value` pairs rather than a map, and `ClusterConfiguration` has `certificateValidityPeriod` (default one year) and `caCertificateValidityPeriod` (default ten years). <!-- exam-version-literal: historical 1.31 1.37 --> <!-- exam-version-literal: example 1.36 -->

```bash
# Generate a starting point for a reviewed kubeadm configuration (v1beta4)
kubeadm config print init-defaults

# Check a file before using it
kubeadm config validate --config kubeadm-config.yaml
```

```yaml
apiVersion: kubeadm.k8s.io/v1beta4
kind: ClusterConfiguration
kubernetesVersion: v1.37.0
controlPlaneEndpoint: "k8s-api.example.internal:6443"
networking:
  podSubnet: 10.244.0.0/16
certificateValidityPeriod: 8760h0m0s      # leaf certificates: 1 year (the default)
caCertificateValidityPeriod: 87600h0m0s   # CA certificates: 10 years (the default)
apiServer:
  extraArgs:
    - name: audit-log-maxage    # v1beta4: a list of name/value pairs
      value: "30"
```

When you use a configuration file, the command becomes simpler and the review becomes clearer. You can compare the chosen pod subnet to the CNI documentation, confirm the control-plane endpoint before workers join, and keep the file in an internal runbook without storing bootstrap tokens. The file does not eliminate the need to prepare hosts, but it reduces the chance that a critical bootstrap choice is hidden in a shell history entry. One default worth knowing: when you give kubeadm 1.37 no `KubeProxyConfiguration` or leave its `mode` empty, kubeadm writes `mode: iptables` explicitly, because kube-proxy in 1.37 warns when the mode is unset ahead of a planned switch to nftables as the default; kube-proxy's `ipvs` mode has been deprecated since 1.35. <!-- exam-version-literal: example 1.37 --> <!-- exam-version-literal: historical 1.35 -->

```bash
# Initialize from a reviewed configuration file
sudo kubeadm init --config kubeadm-config.yaml
```

**Pause and predict:** `kubeadm init` succeeds on a fresh host. A regular user has no kubeconfig. What connection information is missing when that user runs `kubectl get nodes`, and what changes after copying `admin.conf` into `$HOME/.kube/config`?

<details>
<summary>Which configuration gives kubectl working credentials?</summary>

After initialization, kubeadm writes an admin kubeconfig on the first control-plane node. It does not copy it into regular users' home directories. `kubectl get nodes` can fail even while the API server is healthy, because the user has not configured the server endpoint and credentials. `admin.conf` belongs to the `kubeadm:cluster-admins` group, which a ClusterRoleBinding grants `cluster-admin`, so it can be revoked by editing RBAC. `super-admin.conf` belongs to `system:masters`, which bypasses RBAC entirely.

**Lesson advice.** Keep `super-admin.conf` offline for emergencies and use the RBAC-bound kubeconfig for regular administration.

</details>

```bash
# For regular user (recommended)
mkdir -p $HOME/.kube
sudo cp -i /etc/kubernetes/admin.conf $HOME/.kube/config
sudo chown $(id -u):$(id -g) $HOME/.kube/config

# For root user
export KUBECONFIG=/etc/kubernetes/admin.conf
```

The next step is CNI installation. Without a CNI plugin, kubelet can run the static control-plane Pods, which use the host network, but ordinary Pods cannot receive Pod IPs, the node reports `NotReady` because its network plugin is not ready, and CoreDNS stays `Pending`. That distinction is important: a kubeadm cluster can look partially alive before networking is installed. The API server may answer requests, yet workloads remain unable to communicate because the networking layer has not fulfilled its part of the cluster contract.

Before running any CNI install command, choose exactly one CNI and verify the current vendor documentation first. The Kubernetes version, kernel prerequisites, kube-proxy mode, pod CIDR, and installation method can all change across plugin releases, so stale one-line manifests are a poor teaching pattern for a Kubernetes {{exam-version cka}} cluster. Use the commands from the current docs for the plugin you actually chose, and record the version or release channel in your lab notes so later troubleshooting has a factual starting point.

```bash
# Without CNI, pods won't get IPs and CoreDNS won't start

# Calico: read current Kubernetes support and install steps first.
# https://docs.tigera.io/calico/latest/getting-started/kubernetes/requirements
# https://docs.tigera.io/calico/latest/getting-started/kubernetes/quickstart
#
# Flannel: use the current release or Helm path from the upstream project.
# https://github.com/flannel-io/flannel
#
# Cilium: install the Cilium CLI first, then follow the current install docs.
# https://docs.cilium.io/en/stable/gettingstarted/k8s-install-default/
```

Those CNI pointers are lab-oriented guardrails, not a recommendation to copy a command without reading the chosen vendor's current installation guide. The protected lesson is the sequence: initialize the control plane, configure `kubectl`, install one CNI that matches the pod network choice, and then verify system Pods. Mixing multiple CNIs because "more networking should help" creates conflicting agents that fight over Pod networking and makes diagnosis harder.

```bash
# Check nodes
kubectl get nodes
# NAME            STATUS   ROLES           AGE   VERSION
# control-plane   Ready    control-plane   5m    v1.37.0

# Check system pods
kubectl get pods -n kube-system
# Should see: coredns, etcd, kube-apiserver, kube-controller-manager,
#             kube-proxy, kube-scheduler, CNI pods
```

Verification should be interpreted rather than treated as a pass-or-fail ritual. A single control-plane node can report `Ready` while CoreDNS is still starting, and a newly installed CNI may need a short window to create its DaemonSet Pods. The pattern you want is convergence: the node becomes ready, kube-system Pods stop crash-looping, CoreDNS gains running replicas, and the CNI Pods land on the nodes that need Pod networking. If the cluster stalls, map the symptom back to the bootstrap sequence instead of rerunning `kubeadm init` blindly.

A useful worked example is a control-plane host where `kubeadm init --pod-network-cidr=10.244.0.0/16` succeeds, `kubectl get nodes` works after copying the kubeconfig, but CoreDNS remains pending. The next command is not `kubeadm reset`; it is `kubectl get pods -n kube-system -o wide` to see whether a CNI DaemonSet exists and where Pods are scheduled. If no CNI Pods exist, install the intended CNI. If CNI Pods exist but are crash-looping, inspect their logs and verify that the pod CIDR and kernel/network prerequisites match the plugin.

kubeadm also stores cluster configuration in the cluster after initialization, which gives you another way to inspect what was intended. The `kubeadm-config` ConfigMap in `kube-system` holds the `ClusterConfiguration` that later kubeadm operations, especially `join` and `upgrade`, read back, and the `kubelet-config` ConfigMap holds the cluster-wide kubelet configuration. This is not a replacement for your runbook, because a broken API server can make the ConfigMap unreachable, but it is valuable when the cluster is healthy enough for API inspection. If the stored configuration and your assumptions disagree, trust the evidence and update the runbook.

```bash
# Inspect kubeadm's stored cluster configuration
kubectl -n kube-system get configmap kubeadm-config -o jsonpath='{.data.ClusterConfiguration}'

# The control-plane images this kubeadm version deploys
kubeadm config images list --kubernetes-version v1.37.0
```

> **Versions kubeadm 1.37 deploys by default — as of 2026-11; verify with `kubeadm config images list` before relying on them.** etcd `3.7.0-0`, CoreDNS `v1.14.6`, pause `3.10.2`, and the control-plane images at the requested Kubernetes version, all from `registry.k8s.io`. kubeadm 1.37's etcd version map has no entry for a 1.37 control plane yet, so it may print a warning that it is falling back to the nearest etcd version (`3.7.0-0`). <!-- exam-version-literal: example 1.37 -->

---

## Join Nodes and Protect Bootstrap Trust

Worker joins are easy to copy and easy to misunderstand. The join command contains a bootstrap token that authenticates the new node for its initial registration, and it contains a CA certificate hash that lets the node verify it is talking to the intended control plane. The token answers "am I allowed to start joining?" while the CA hash answers "am I joining the right cluster?" Both pieces matter because node bootstrap happens before the node has its long-lived kubelet client certificate.

```bash
# Example output from kubeadm init
kubeadm join 192.168.1.10:6443 --token abcdef.0123456789abcdef \
  --discovery-token-ca-cert-hash sha256:abc123...
```

Run the join command on a worker node after the runtime, kubelet, and kubeadm are installed there. The worker needs network reachability to the API server endpoint, matching time sufficiently for certificate validation, a working container runtime, and a token that has not expired. A failed join is often a local node preparation problem, not a control-plane problem, so the first logs to read are usually on the joining worker.

```bash
# On worker node (as root)
sudo kubeadm join 192.168.1.10:6443 \
  --token abcdef.0123456789abcdef \
  --discovery-token-ca-cert-hash sha256:abc123...
```

**Pause and predict:** Which join token would you choose for a maintenance window, a long-lived token kept in a ticket or a short-lived token issued for each run? What changes if the command is copied into someone else's shell history?

<details>
<summary>What limits the period a copied join token can be used?</summary>

Bootstrap tokens expire by default 24 hours after they are created. A copied join command carries the token, which can still be presented before it expires or is deleted.

**Lesson advice.** Generate a fresh command when needed, use it during a controlled maintenance window, and delete or allow the token to expire.

</details>

```bash
# On control plane - create new token and print the matching join command
kubeadm token create --print-join-command

# Or manually:
# 1. Create token
kubeadm token create

# 2. Get CA cert hash
openssl x509 -pubkey -in /etc/kubernetes/pki/ca.crt | \
  openssl rsa -pubin -outform der 2>/dev/null | \
  openssl dgst -sha256 -hex | sed 's/^.* //'

# 3. Construct join command
kubeadm join <control-plane-ip>:6443 --token <new-token> \
  --discovery-token-ca-cert-hash sha256:<hash>
```

The manual flow is worth learning even if `--print-join-command` is faster, because it exposes the trust model. The hash is derived from the cluster CA public key, not from the short-lived token. If the token expires, you create a new token; if the CA hash is wrong, the node refuses to trust the endpoint. When a worker cannot join, reading the exact error matters because "token invalid", "x509", "connection refused", and "timed out" point to different layers. A join configuration can also set `unsafeSkipCAVerification: true` instead of pinning the hash; local tooling such as kind does that for convenience, and it removes exactly the protection the hash gives you, so do not copy it into a real cluster.

```bash
# List existing tokens
kubeadm token list

# Delete a token
kubeadm token delete <token>

# Create token with custom TTL
kubeadm token create --ttl 2h
```

Treat token management as part of cluster hygiene. In a tiny lab cluster, expired tokens are mostly a speed bump. In a shared environment, forgotten bootstrap tokens become confusing operational state and may widen the window during which an unintended host can attempt to register. The fix is not elaborate: list tokens before a join, create a token with a sensible TTL, document which node used it, and remove tokens that are no longer needed.

Joining another control-plane node needs more than a token, because the new node must hold the same CA keys and service-account signing key as the first one. You can copy those files yourself, or let kubeadm carry them: `kubeadm init --upload-certs` (or later `kubeadm init phase upload-certs --upload-certs`) encrypts the shared certificates into the `kubeadm-certs` Secret in `kube-system` and prints a certificate key. The new node joins with `--control-plane --certificate-key <key>` in addition to the token and CA hash. The uploaded Secret is deleted after two hours by default, so for a later join you re-run the upload phase to get a new key, and `kubeadm token create --print-join-command --certificate-key <key>` prints the full control-plane join command. Treat that key like a CA private key while it is valid.

```bash
# On an existing control-plane node: re-upload the shared certificates (prints a new key)
sudo kubeadm init phase upload-certs --upload-certs

# Print a control-plane join command that uses that key
sudo kubeadm token create --print-join-command --certificate-key <key-from-previous-command>

# On the new control-plane node (it needs the stable control-plane endpoint)
sudo kubeadm join k8s-api.example.internal:6443 --token <token> \
  --discovery-token-ca-cert-hash sha256:<hash> \
  --control-plane --certificate-key <key>
```

Exercise scenario: a worker was provisioned from the same image as an existing node, but `kubeadm join` fails with an error about the node already existing. That is a signal to check host identity and old kubelet state before blaming the token. A cloned VM can carry stale `/var/lib/kubelet` data, duplicate machine identity, or a hostname that conflicts with an existing Node object. Reset and clean the node, fix the hostname, and rerun join with a fresh command rather than forcing the API server to accept ambiguous identity.

---

## Static Pods, Files, Certificates, and etcd

Static Pods are the key to kubeadm control-plane diagnosis. A normal Deployment is reconciled by controllers through the API server; a static Pod is read directly from a file by kubelet. kubeadm uses static Pods for `kube-apiserver`, `kube-controller-manager`, `kube-scheduler`, and local etcd because those components must exist before higher-level controllers can manage anything. This is the bootstrap loop: kubelet starts the API server, and only then can kubelet publish mirror Pods that make the static Pods visible through `kubectl`.

```bash
# Static pod manifests location
ls /etc/kubernetes/manifests/
# etcd.yaml
# kube-apiserver.yaml
# kube-controller-manager.yaml
# kube-scheduler.yaml
```

The API server lists control-plane Pods so operators can inspect them with ordinary `kubectl`, but listing is not the same as owning the restart path. Treat that distinction as a troubleshooting constraint rather than trivia, because the wrong next command wastes minutes during an outage.

**Pause and predict:** if you run `kubectl delete pod kube-apiserver-controlplane -n kube-system`, what changes (and what does not) at the container-runtime level, and what file decides?

<details>
<summary>Check your prediction</summary>

The mirror Pod object in the API server vanishes and kubelet promptly recreates it (with a new UID), but the container running in the container runtime does not restart. The host manifest file `/etc/kubernetes/manifests/kube-apiserver.yaml` remains the durable source of truth for the running control-plane process.

</details>

The next command after a control-plane symptom has to match the layer that actually owns restart, otherwise the outage clock keeps running while kubectl reports success.

```text
┌────────────────────────────────────────────────────────────────┐
│                    Static Pod Lifecycle                         │
│                                                                 │
│   /etc/kubernetes/manifests/                                   │
│           │                                                     │
│           │ kubelet watches this directory                     │
│           ▼                                                     │
│   ┌─────────────┐                                              │
│   │   kubelet   │                                              │
│   └──────┬──────┘                                              │
│          │                                                      │
│          │ For each YAML file:                                 │
│          │ 1. Start container                                  │
│          │ 2. Keep it running                                  │
│          │ 3. Restart if it crashes                            │
│          │ 4. Create mirror pod in API server                  │
│          ▼                                                      │
│   ┌─────────────────────────────────────────┐                  │
│   │ Control Plane Containers                 │                  │
│   │ • kube-apiserver                        │                  │
│   │ • kube-controller-manager               │                  │
│   │ • kube-scheduler                        │                  │
│   │ • etcd                                  │                  │
│   └─────────────────────────────────────────┘                  │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

Editing static Pod manifests is powerful and risky because kubelet applies the result automatically. A valid edit restarts the component with the new flags; an invalid edit can stop the API server, scheduler, controller manager, or etcd. The safest habit is to make a timestamped copy outside `/etc/kubernetes/manifests/`, change one thing, keep a root shell open on the control-plane node, and use local logs if the API disappears. Do not leave `kube-apiserver.yaml.bak` or any other backup file inside the watched manifest directory, because kubelet treats every file there that does not start with a dot as a candidate static Pod manifest rather than a harmless note. For exam practice, the key distinction is simple: `kubectl` can show a static Pod, but the manifest file controls it.

```bash
# Make a safe backup OUTSIDE the watched manifest directory
sudo mkdir -p /etc/kubernetes/backup
sudo cp /etc/kubernetes/manifests/kube-apiserver.yaml \
  /etc/kubernetes/backup/kube-apiserver.yaml.$(date -u +%Y%m%dT%H%M%SZ)

# View static pod manifests
sudo cat /etc/kubernetes/manifests/kube-apiserver.yaml

# Modify a static pod (edit the manifest)
sudo vi /etc/kubernetes/manifests/kube-apiserver.yaml
# kubelet automatically restarts the pod

# "Delete" a static pod (remove the manifest)
sudo mv /etc/kubernetes/manifests/kube-scheduler.yaml /etc/kubernetes/backup/
# kubelet stops the pod

# Restore it
sudo mv /etc/kubernetes/backup/kube-scheduler.yaml /etc/kubernetes/manifests/
# kubelet starts the pod again
```

The directory layout is the map you use when API-level tools stop working. `/etc/kubernetes/admin.conf` is the administrative kubeconfig. `/etc/kubernetes/manifests` holds static Pod definitions. `/etc/kubernetes/pki` holds the cluster CA, API server certificates, service account signing keys, front-proxy material, and etcd certificates. When you know these paths, "control plane down" stops being a vague panic and becomes a file-and-process investigation.

```text
/etc/kubernetes/
├── admin.conf               # kubectl config for admins (kubeadm:cluster-admins group)
├── super-admin.conf         # break-glass system:masters config (first control-plane node only)
├── controller-manager.conf  # kubeconfig for controller-manager
├── kubelet.conf             # kubeconfig for kubelet
├── scheduler.conf           # kubeconfig for scheduler
├── manifests/               # Static pod definitions
│   ├── etcd.yaml
│   ├── kube-apiserver.yaml
│   ├── kube-controller-manager.yaml
│   └── kube-scheduler.yaml
└── pki/                     # Certificates
    ├── ca.crt               # Cluster CA
    ├── ca.key
    ├── apiserver.crt        # API server cert
    ├── apiserver.key
    ├── apiserver-kubelet-client.crt
    ├── apiserver-etcd-client.crt
    ├── front-proxy-ca.crt
    ├── front-proxy-client.crt
    ├── sa.key               # ServiceAccount signing key
    ├── sa.pub
    └── etcd/                # etcd certificates (separate etcd CA)
        ├── ca.crt
        ├── server.crt
        ├── peer.crt
        ├── healthcheck-client.crt
        └── ...
```

The kubeconfig files in this directory are also worth naming carefully. `admin.conf` is for cluster administration, `super-admin.conf` is the break-glass credential that bypasses RBAC, and `kubelet.conf`, `controller-manager.conf`, and `scheduler.conf` are client credentials for components that talk to the API server. If an administrator copies the wrong file into `$HOME/.kube/config`, the resulting authorization behavior may be confusing. If a component kubeconfig is stale or unreadable, the component may start but fail to authenticate to the API server, so certificate and kubeconfig diagnosis often happen together. kubelet is the exception to manual renewal: its `kubelet.conf` points at `/var/lib/kubelet/pki/kubelet-client-current.pem`, which kubelet rotates itself.

File permissions are part of the security model, not just a Linux housekeeping detail. The CA private key, service account signing key, and etcd private keys can authorize or sign highly sensitive cluster behavior. A good backup captures what is needed for recovery, but a careless copy into a shared directory creates a different incident. When you inspect these files, use the minimum necessary access, keep copies protected, and remove temporary diagnostic copies after the maintenance window.

Certificate management is where kubeadm's convenience and your responsibility meet. kubeadm signs leaf certificates for one year and CA certificates for ten years by default (the `certificateValidityPeriod` and `caCertificateValidityPeriod` fields). `kubeadm upgrade apply` and `kubeadm upgrade node` renew the leaf certificates on that node unless you pass `--certificate-renewal=false`, so a cluster upgraded at least once a year rarely reaches expiry. Outside upgrades, `kubeadm certs check-expiration` shows the dates and `kubeadm certs renew` writes new files, but renewed files do not matter until the affected components reload them. kubeadm cannot renew the CA certificates this way; CA rotation is a separate, manual procedure.

```bash
# Cluster CA
/etc/kubernetes/pki/ca.crt
/etc/kubernetes/pki/ca.key

# API Server
/etc/kubernetes/pki/apiserver.crt
/etc/kubernetes/pki/apiserver.key

# etcd CA (separate CA)
/etc/kubernetes/pki/etcd/ca.crt
/etc/kubernetes/pki/etcd/ca.key

# Check certificate expiration
kubeadm certs check-expiration
```

etcd deserves separate attention because it stores cluster state. Backing up etcd before disruptive control-plane maintenance is not optional in a serious environment, even when the exam only asks you to demonstrate the mechanics. A snapshot command must use the etcd endpoint and the correct client certificates, and a restore must be planned carefully because it replaces the state the API server will read. A backup you have never validated is closer to a hope than a recovery plan.

kubeadm 1.37 deploys etcd 3.7.0 by default, and two habits from older guides no longer apply. First, do not prefix commands with `ETCDCTL_API=3`: the v3 API has been `etcdctl`'s default since etcd 3.4, and the 3.6 and 3.7 `etcdctl` has no other API version, so it ignores the variable and only logs it as an unrecognized environment variable. Second, the tools split: since etcd 3.6, `etcdctl` keeps `snapshot save`, which talks to a live member over the network, while `snapshot status` and `snapshot restore`, which work on a file, exist only in `etcdutl`. kubeadm installs neither tool on the host, but the `registry.k8s.io/etcd` image it runs contains `etcd`, `etcdctl` and `etcdutl`. <!-- exam-version-literal: example 1.37 -->

```bash
# Save an etcd snapshot on a stacked-control-plane kubeadm node
# (etcdctl from your etcd release; no ETCDCTL_API prefix needed)
sudo etcdctl \
  --endpoints=https://127.0.0.1:2379 \
  --cacert=/etc/kubernetes/pki/etcd/ca.crt \
  --cert=/etc/kubernetes/pki/etcd/healthcheck-client.crt \
  --key=/etc/kubernetes/pki/etcd/healthcheck-client.key \
  snapshot save /var/backups/etcd-snapshot.db

# Inspect the snapshot file before trusting it (etcdutl, not etcdctl)
sudo etcdutl snapshot status /var/backups/etcd-snapshot.db --write-out=table
```

The certificate pair matters. `--cacert` is the etcd CA, not the cluster CA, because kubeadm runs etcd under its own CA. Any client certificate that CA signed can authenticate: the `healthcheck-client` pair is a client-only certificate kubeadm creates for exactly this kind of check, and many guides use `server.crt` and `server.key` instead, which also works because kubeadm's etcd server certificate carries both server and client usages.

Restoring etcd is disruptive. In a single-node stacked etcd lab, move the API server manifest out of the watched directory and wait for its container to stop. Then move the etcd manifest out and wait for etcd to stop. Restore the snapshot to a new host directory with `etcdutl`. In the etcd manifest, set the `etcd-data` volume's `hostPath.path` to the restored directory. The container's mount path can stay unchanged, so `--data-dir` still points to that mount inside the container. Return the etcd manifest, verify etcd is available, then return the API server manifest. `etcdctl snapshot restore` is unavailable in the etcd version kubeadm 1.37 deploys. <!-- exam-version-literal: example 1.37 -->

**Lesson advice.** Use the official restore procedure for a multi-member cluster. Plan which members to restore and verify member identity and quorum before bringing the API servers back.

```bash
# Example lab restore target; plan production restores from the official etcd guidance
sudo etcdutl snapshot restore /var/backups/etcd-snapshot.db \
  --data-dir=/var/lib/etcd-from-backup
```

### Upgrade one minor at a time

Upgrades fit into the same risk model. kubeadm upgrades one minor version at a time: kubeadm refuses a target more than one minor above the cluster, and it refuses a target newer than its own version, so the kubeadm package moves first. The safe order is the control plane first (`kubeadm upgrade plan`, then `kubeadm upgrade apply` on the first control-plane node and `kubeadm upgrade node` on the others), and only then the kubelets, one drained node at a time, with workers running `kubeadm upgrade node` too. Because `pkgs.k8s.io` has one repository per minor, the package repository line changes before the packages can. The commands below sketch a 1.36 to 1.37 upgrade on the first control-plane node; Module 2.4 of the CKS track walks through the whole multi-node sequence with its checks. Replace `x` with the patch release available in the chosen repository. <!-- exam-version-literal: example 1.36 1.37 -->

```bash
# Step 0: point the package repository at the new minor (Debian/Ubuntu)
sudo sed -i 's|/v1.36/|/v1.37/|' /etc/apt/sources.list.d/kubernetes.list

# Step 1: upgrade the kubeadm binary itself to the target version FIRST
sudo apt-mark unhold kubeadm && \
sudo apt-get update && sudo apt-get install -y kubeadm='1.37.x-*' && \
sudo apt-mark hold kubeadm
kubeadm version

# Step 2: control-plane planning step (read-only, safe to re-run)
sudo kubeadm upgrade plan

# Step 3: apply the target on the first control-plane node
# (other control-plane nodes run: sudo kubeadm upgrade node)
sudo kubeadm upgrade apply v1.37.x

# Step 4: drain this node, upgrade kubelet and kubectl, restart kubelet, uncordon
kubectl drain <this-node> --ignore-daemonsets
sudo apt-mark unhold kubelet kubectl && \
sudo apt-get update && sudo apt-get install -y kubelet='1.37.x-*' kubectl='1.37.x-*' && \
sudo apt-mark hold kubelet kubectl
sudo systemctl daemon-reload
sudo systemctl restart kubelet
kubectl uncordon <this-node>
```

The important connection is that certificates, etcd snapshots, static Pod manifests, and upgrades are not separate topics. They are all maintenance operations around the same set of kubeadm-created assets. If you can read the file layout and explain which local process consumes each file, you can reason about renewal, restore, restart, and upgrade behavior without relying on a memorized script.

---

## Node Maintenance, Reset, and Recovery

Node maintenance starts with scheduling intent. Cordon says "do not place new Pods here"; drain says "evict the Pods that can safely move away." That difference matters because a cordoned node can still be running existing workloads, and a reboot can still interrupt them. Drain uses the eviction API for managed Pods, respects PodDisruptionBudgets, and leaves DaemonSet Pods alone only when you pass `--ignore-daemonsets`. The right command depends on whether you are preventing future placement or preparing for disruptive work.

```bash
# List nodes
kubectl get nodes

# Detailed info
kubectl get nodes -o wide

# Node details
kubectl describe node <node-name>
```

Good node diagnosis starts by separating desired scheduling state from health state. A node can be `Ready,SchedulingDisabled`, which means kubelet is healthy but the scheduler is not allowed to place new Pods there. A node can be `NotReady`, which means kubelet reported a problem or the control plane has stopped receiving kubelet status. Those states imply different next moves.

**Pause and predict:** if you only cordon a node before kernel maintenance, what risk remains that drain would have handled?

<details>
<summary>Check your prediction</summary>

Existing workloads continue running on the node because cordon only blocks new Pod scheduling. When the host reboots for kernel updates, those unevicted Pods terminate abruptly rather than being gracefully evicted and rescheduled onto healthy nodes.

</details>

Drain normally requests evictions through the API. A PodDisruptionBudget can defer those evictions while too few replicas are healthy. Wait for drain to report success before taking the host offline.

```bash
# Drain node (evict pods, mark unschedulable)
kubectl drain <node-name> --ignore-daemonsets

# If there are pods with local storage:
kubectl drain <node-name> --ignore-daemonsets --delete-emptydir-data

# Force (for pods without controllers):
kubectl drain <node-name> --ignore-daemonsets --force
```

Drain flags should make you pause because each one encodes a tradeoff. `--ignore-daemonsets` is normal because DaemonSet Pods are expected to live on the node, and the DaemonSet controller would put them straight back; without the flag, drain refuses to continue. `--delete-emptydir-data` acknowledges that data in `emptyDir` volumes is node-local and will be removed with the Pod. `--force` is a stronger statement: you are willing to remove Pods that do not have a controller to recreate them. Use it deliberately, not as muscle memory. Drain also has no time limit by default, so a PodDisruptionBudget that keeps refusing evictions blocks it until you add `--timeout`.

```bash
# Mark node unschedulable (no new pods)
kubectl cordon <node-name>

# Mark node schedulable again
kubectl uncordon <node-name>

# Check node status
kubectl get nodes
# NAME    STATUS                     ROLES    AGE   VERSION
# node1   Ready                      <none>   10d   v1.37.0
# node2   Ready,SchedulingDisabled   <none>   10d   v1.37.0   # cordoned
```

Recovery after maintenance is not finished when the node reboots. You verify that kubelet is running, the node returns to `Ready`, critical DaemonSets are healthy, and the node is uncordoned if it should receive workloads. A common operational miss is to perform the maintenance correctly and then leave the node cordoned for days. The cluster keeps working, but capacity is lower, autoscaling signals become confusing, and future drains have less room to move Pods.

```bash
# 1. Drain the node first
kubectl drain <node-name> --ignore-daemonsets --delete-emptydir-data

# 2. On the node itself, reset kubeadm
sudo kubeadm reset

# 3. Delete the Node object from the cluster
kubectl delete node <node-name>

# 4. Optional post-reset cleanup after preserving evidence
sudo rm -rf /etc/cni/net.d/
rm -rf $HOME/.kube
# Clean kube-proxy rules with the documented kube-proxy --cleanup method.
```

Removing a node is more final than draining it. Deleting the Node object tells the cluster to stop tracking that host, while `kubeadm reset` performs best-effort local cleanup on the host. The cleanup commands are intentionally destructive, so they belong in a lab, a decommissioning runbook, or a controlled rebuild, not in a casual troubleshooting loop. If you only need to restart kubelet or fix a CNI config file, resetting the node throws away useful evidence and creates extra work.

```bash
# On the node to reset
sudo kubeadm reset

# kubeadm reset is best-effort LOCAL cleanup. It:
# 1. Removes this node's etcd member from the etcd cluster (control-plane
#    nodes with stacked etcd) and deletes the local etcd data directory.
# 2. Stops kubelet, unmounts and deletes /var/lib/kubelet, and removes the
#    Kubernetes-managed containers through the CRI.
# 3. Deletes /etc/kubernetes/manifests, /etc/kubernetes/pki and the kubeconfig
#    files in /etc/kubernetes (admin.conf, super-admin.conf, kubelet.conf, ...).
# It does NOT clean CNI configuration, network filtering rules (iptables,
# nftables or IPVS state from kube-proxy) or kubeconfig files elsewhere,
# such as $HOME/.kube/config, and it prints a reminder saying so.

# Additional cleanup kubeadm reset does NOT do automatically:
sudo rm -rf /etc/cni/net.d/
rm -rf $HOME/.kube

# For kube-proxy network rules, follow the kubeadm reset reference:
# run kube-proxy --cleanup from the same kube-proxy image version/runtime
# your cluster used. Do not assume an iptables flush is complete, because
# kube-proxy may have programmed iptables, IPVS, or nftables state.
```

Reset also has an exam trap: it does not magically erase every possible networking, credential, or runtime artifact in every environment. CNI configuration files, `$HOME/.kube`, kube-proxy traffic rules, IPVS or nftables state, container images, and the installed packages remain unless you clean them separately. That is why the kubeadm reset output and reference page tell you what it did and what you may still need to clean. Read the output instead of assuming reset means "factory new."

---

## Troubleshooting Without a Working API Server

The fastest kubeadm troubleshooting habit is to choose the tool that still works at the failed layer. If the API server is healthy, `kubectl` is convenient and expressive. If the API server is down, `kubectl` may hang, but kubelet logs, systemd status, container runtime tools, and static Pod manifests are still available on the node. If kubelet itself is stopped, even static Pod recovery depends on fixing the local service first. This layered approach prevents the common mistake of repeatedly running an API client against a dead API.

```bash
# Check kubelet status
systemctl status kubelet

# Check kubelet logs
journalctl -u kubelet -f

# Common issues:
# - Swap enabled while failSwapOn is true (the default)
# - Container runtime not running
# - Wrong container runtime socket
# - cgroup v1 host (failCgroupV1 defaults to true)
```

When you collect evidence, capture both the command and the node where you ran it. A kubelet log from a worker that cannot join tells a different story than a kubelet log from the control-plane node that cannot start the API server. Likewise, a `crictl ps` result from the wrong host can send you chasing missing containers that were never supposed to run there. Labeling evidence by node name, role, and time keeps a small incident from becoming a pile of disconnected snippets.

When kubelet is not starting, the investigation is local and mechanical. Check whether the service is enabled and running, whether its configuration files reference a valid container runtime endpoint (kubeadm 1.37 writes the node's CRI socket as `containerRuntimeEndpoint` in `/var/lib/kubelet/instance-config.yaml`), and whether the runtime itself can start containers. Kubelet log messages usually name the missing socket, invalid flag, cgroup mismatch, or certificate issue. Do not start by deleting cluster objects; the node agent must be healthy before the control plane can receive useful status. <!-- exam-version-literal: example 1.37 -->

```bash
# Check container runtime
sudo crictl ps -a

# Check static pod containers
sudo crictl logs <container-id>

# Look for API server errors
sudo cat /var/log/pods/kube-system_kube-apiserver-*/kube-apiserver/*.log
```

When the control plane is not starting, the local container runtime becomes your window into the failure. `crictl ps -a` tells you whether static Pod containers exist, whether they are restarting, and which container ID to inspect. Container logs can reveal an invalid API server flag, an unreadable certificate, or an etcd connection failure. If kubelet cannot decode the manifest, it rejects that file before starting a container from it. Check the kubelet journal for the parse error and repair the file in `/etc/kubernetes/manifests`.

```bash
# Read kubeadm join's output for discovery failures:
# - Token expired
# - Wrong CA hash
# - Network connectivity to control plane
# - Firewall blocking port 6443

# On the node, check kubelet logs for TLS bootstrap and runtime failures
journalctl -u kubelet | tail -50
```

Node join failures require you to decide whether the worker cannot reach the API server, cannot trust it, or cannot complete local bootstrap. A timeout points toward routing, firewall, endpoint, or API server availability. A CA hash or x509 error points toward trust material. A kubelet or runtime error points back to node preparation. Those categories are more useful than memorizing one "node not joining" fix because the same symptom at the dashboard level can come from several different layers.

```bash
# Check expiration
sudo kubeadm certs check-expiration

# Renew all certificates
sudo kubeadm certs renew all

# Restart control plane components so they load the new files
# (move each manifest out of /etc/kubernetes/manifests, wait, move it back)
```

Certificate failures are especially easy to misread because they often surface as generic connection errors. The renewal command writes new certificate files, but running it is not the same thing as proving the control plane has reloaded them. Check expiration before and after, restart or cycle the relevant static Pods, and verify client kubeconfigs where necessary: `kubeadm certs renew all` also renews the client certificates embedded in `admin.conf` and `super-admin.conf`, so recopy `admin.conf` into `$HOME/.kube/config` afterwards. If etcd certificates are involved, be careful to distinguish API server serving certificates from etcd peer and client certificates because they are consumed by different processes.

The exam-relevant command set is short enough to practice until it becomes fluent, but fluency should include context. `kubeadm token create --print-join-command` is for bootstrap trust, not for fixing a broken CNI. `kubectl drain` is for moving workloads before maintenance, not for removing the node's local kubeadm state. `kubeadm reset` is for teardown or rebuild, not for every kubelet warning. Use the command that matches the failed contract.

```bash
# Initialize cluster
kubeadm init --pod-network-cidr=10.244.0.0/16

# Get join command
kubeadm token create --print-join-command

# Join worker
kubeadm join <control-plane>:6443 --token <token> --discovery-token-ca-cert-hash sha256:<hash>

# Check certificates
kubeadm certs check-expiration

# Plan an upgrade
kubeadm upgrade plan

# Drain node for maintenance
kubectl drain <node> --ignore-daemonsets

# Make node schedulable again
kubectl uncordon <node>

# Reset node
kubeadm reset
```

Worked example: an administrator edits `/etc/kubernetes/manifests/kube-apiserver.yaml` to add an admission flag but leaves a YAML indentation error. When `kubectl get nodes` cannot reach the API server, the administrator checks `journalctl -u kubelet` on the control-plane host. A manifest decode error identifies the file. `crictl ps -a` can show previous containers, but there is no new API server container from the rejected file. The administrator repairs the YAML and waits for kubelet to recreate the static Pod, then checks API reachability again. If the YAML parses but the server rejects the flag, `crictl logs` on the failed container exposes that different error.

Another useful scenario is a worker that reports `NotReady` after a reboot even though the control plane is healthy. Start with `kubectl describe node` if the API is reachable, then move to the worker and inspect kubelet, the container runtime, CNI configuration, and recent logs. If kubelet cannot authenticate, compare `/etc/kubernetes/kubelet.conf` and the certificate it points at; if Pods cannot create sandboxes, inspect the CNI files and runtime errors. The Node object gives you the symptom, but the worker's local evidence usually gives you the cause.

---

## Patterns & Anti-Patterns

The patterns below are not generic "best practices"; they are decision habits that keep kubeadm operations reversible and diagnosable. A kubeadm cluster is transparent enough that you can inspect nearly every important artifact, but that transparency only helps if you make one change at a time and preserve evidence before destructive actions. In small labs, skipping that discipline costs minutes. In a shared cluster, it can turn an ordinary maintenance task into a recovery exercise.

| Pattern | When to Use It | Why It Works | Scaling Consideration |
|---------|----------------|--------------|-----------------------|
| Bootstrap with explicit inputs | Use when initializing or rebuilding a control plane | Pod CIDR, control-plane endpoint, and version pins make later symptoms easier to explain | Store the chosen values in a reviewed `v1beta4` kubeadm config file and validate it before use |
| Diagnose from the surviving layer | Use when `kubectl` hangs or the API server is unavailable | kubelet, systemd, crictl, and manifest files remain available locally | Train operators to SSH to the right node and collect local logs before resetting |
| Protect state before disruption | Use before upgrades, certificate rotations, or static Pod edits | etcd snapshots and copied manifests provide rollback evidence | Automate backup validation with `etcdutl snapshot status` and keep restore procedures separate for single-node and HA etcd |
| Drain before host maintenance | Use before rebooting, patching, upgrading kubelet, or removing a node | Workloads move through the Kubernetes eviction path instead of dying abruptly | Capacity and PodDisruptionBudgets determine whether drain can complete quickly |

The matching anti-patterns are tempting because they appear faster in the moment. Rerunning `kubeadm init` feels decisive, forcing a drain seems to clear a blocker, and deleting a static Pod through `kubectl` looks natural because the Pod is visible through the API. Each shortcut ignores ownership. kubeadm owns bootstrap artifacts, kubelet owns static Pod execution, the scheduler owns new placement, controllers own replacement Pods, and etcd owns cluster state.

| Anti-Pattern | What Goes Wrong | Better Alternative |
|--------------|-----------------|--------------------|
| Rerunning `kubeadm init` on a half-working control plane | You risk overwriting evidence and creating conflicting local state | Read kubelet logs, static Pod logs, and kubeadm output to identify the failed phase |
| Treating `kubectl delete pod` as static Pod removal | kubelet recreates the mirror Pod because the manifest still exists | Move, edit, or restore the manifest in `/etc/kubernetes/manifests/` |
| Keeping long-lived join tokens for convenience | Old tokens make node admission state harder to reason about | Generate short-lived tokens and delete unused ones after the join window |
| Using `kubeadm reset` as a first troubleshooting step | You remove local state before understanding the failure | Reset only for teardown, rebuild, or a documented rejoin procedure |
| Skipping a minor version in an upgrade | kubeadm refuses the target, or the cluster leaves the version-skew policy | Upgrade one minor at a time: control plane first, then each drained node's kubelet |

The scaling point is that kubeadm does not remove the need for operational design. A single-node lab can tolerate manual commands and brief outages, while a production-like cluster needs external API endpoints, tested backups, planned upgrade waves, and enough spare capacity for drains. The command names stay the same, but the risk surrounding each command changes with cluster size, workload criticality, and recovery requirements.

---

## Decision Framework

Use the framework below when you face a kubeadm cluster symptom and need to choose the next action. The goal is to avoid jumping straight to the most dramatic command. Start by identifying which layer is still trustworthy, then pick the least destructive action that can prove or repair the suspected contract. This is the same mental move you practiced in earlier architecture modules: locate ownership before applying a fix.

```text
Symptom observed
      |
      v
Can kubectl reach the API server?
      |
      +-- yes --> Is this a scheduling or workload-placement issue?
      |              |
      |              +-- yes --> inspect nodes, cordon/drain/uncordon, events
      |              |
      |              +-- no  --> inspect kube-system pods, CNI, certificates, joins
      |
      +-- no  --> Can you SSH to the affected control-plane node?
                     |
                     +-- yes --> inspect kubelet, crictl, static pod manifests, local logs
                     |
                     +-- no  --> fix host/network access before Kubernetes diagnosis
```

| Situation | First Check | Likely Command Family | Avoid Until You Know More |
|-----------|-------------|-----------------------|---------------------------|
| Fresh cluster has `NotReady` node and pending CoreDNS | CNI Pods and pod CIDR | `kubectl get pods -n kube-system`, CNI install command | `kubeadm reset` |
| `kubeadm init` times out in `wait-control-plane` | kubelet status and logs: swap, cgroups, runtime socket | `systemctl status kubelet`, `journalctl -u kubelet`, `crictl ps -a` | Rerunning `kubeadm init` |
| Worker join fails immediately | `kubeadm join` output: discovery token, CA hash, or API reachability | `kubeadm token create --print-join-command` for an expired token, `journalctl -u kubelet` for failures after discovery | Reinitializing the control plane |
| API server unavailable after manifest edit | kubelet and static Pod logs | `journalctl`, `crictl logs`, edit manifest | `kubectl delete pod` |
| Planned node reboot | Workload controllers and disruption policy | `kubectl cordon`, `kubectl drain`, `kubectl uncordon` | Power cycling without drain |
| Certificates near expiry | `kubeadm certs check-expiration` output | `kubeadm certs renew`, static Pod restart, recopy `admin.conf` | Assuming renewal reloads every process automatically |
| Disruptive control-plane maintenance | Recent etcd snapshot, checked with `etcdutl`, and a restore plan | `etcdctl snapshot save`, `etcdutl snapshot status`, `kubeadm upgrade plan` | Upgrading without state protection |

Two rules keep this framework practical. First, do not use a cluster-level command to fix a node-local prerequisite until the node-local evidence says Kubernetes is ready for that command. Second, do not use a destructive local command to fix a cluster-level scheduling condition until you have checked the API view. That separation is what prevents a simple cordon oversight from turning into a reset, and it prevents a dead API server from wasting your time with repeated `kubectl` calls.

---

## Did You Know?

- Bootstrap tokens created by kubeadm expire after 24 hours by default, which is why `kubeadm token create --print-join-command` is a normal operational command rather than a rare recovery trick. The certificate key printed by `--upload-certs` lasts only two hours.
- kubeadm control-plane components run as static Pods, so kubelet watches `/etc/kubernetes/manifests/` and can restart the API server container even when the API server cannot answer `kubectl`.
- The default secure Kubernetes API server port is 6443, and a worker that cannot reach that endpoint cannot complete `kubeadm join` no matter how many times you regenerate the token.
- kubeadm signs leaf certificates for one year and CAs for ten years by default, and every `kubeadm upgrade apply` or `kubeadm upgrade node` renews the leaf certificates on that node unless told not to.
- kubeadm-specific feature gates are separate from the feature gates of the Kubernetes components and are set in `ClusterConfiguration.featureGates`. kubeadm 1.37 has only one left, the deprecated alpha `RootlessControlPlane`: `WaitForAllControlPlaneComponents`, `ControlPlaneKubeletLocalMode` and `NodeLocalCRISocket` each graduated to GA and were then removed, in 1.35, 1.36 and 1.37 respectively, so their behavior is now always on. <!-- exam-version-literal: historical 1.35 1.36 1.37 -->

---

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Running init with swap enabled | kubeadm's swap preflight check only warns, but kubelet's default `failSwapOn: true` stops kubelet, so `wait-control-plane` times out | Disable swap with `swapoff -a` and remove persistent swap entries (for example in `/etc/fstab`), or configure kubelet to tolerate swap on purpose |
| Using a `v1beta3` kubeadm config file | Old runbooks and templates predate `v1beta4`; kubeadm 1.37 rejects `v1beta3` with an error <!-- exam-version-literal: example 1.37 --> | Convert it with `kubeadm config migrate` using an older kubeadm (1.31 to 1.36), then check it with `kubeadm config validate` <!-- exam-version-literal: example 1.31 1.36 --> |
| Forgetting CNI after init | The API server works, so the cluster looks "installed" even though Pod networking is missing | Install exactly one intended CNI plugin and verify CNI Pods plus CoreDNS in `kube-system` |
| Token expired | The original join command was copied from old init output or stale notes | Run `kubeadm token create --print-join-command` and use the fresh command during the join window |
| Using kubectl delete on static Pods | Mirror Pods appear in the API, so they look like normal API-managed Pods | Edit, move, or restore files in `/etc/kubernetes/manifests/` because kubelet owns static Pod lifecycle |
| Not draining before maintenance | Cordon and drain are treated as interchangeable node commands | Cordon to stop new placement, drain to evict movable workloads, then uncordon after maintenance |
| Renewing certificates without restarting components | The command writes files, but running processes may still hold old certificate data | Restart or cycle the affected static Pods, recopy `admin.conf`, and verify expiration again after reload |
| Following an old etcd runbook verbatim | `ETCDCTL_API=3` and `etcdctl snapshot restore` come from older etcd releases | Run `etcdctl snapshot save` without the variable, and `etcdutl snapshot status` and `etcdutl snapshot restore` on the file |
| Resetting before collecting local evidence | Reset feels like a clean fix when kubelet or join behavior is confusing | Capture kubelet logs, `crictl` output, manifests, and kubeadm errors before using `kubeadm reset` |

---

## Quiz

<details>
<summary>Question 1: Your team initializes a control plane with <code>kubeadm init</code>, copies <code>admin.conf</code>, and sees the node, but CoreDNS remains pending. What do you check before rerunning kubeadm?</summary>

Check whether a CNI plugin has been installed and whether its configuration matches the pod CIDR used during `kubeadm init`. The API server can be reachable before Pod networking is ready, so pending CoreDNS is often a networking bootstrap symptom rather than a failed control-plane install. Inspect `kubectl get pods -n kube-system -o wide`, look for CNI DaemonSet Pods, and read their logs if they exist. Rerunning kubeadm would be the wrong first move because it ignores the missing or unhealthy networking layer.

</details>

<details>
<summary>Question 2: A worker join command from yesterday fails, and the error mentions bootstrap token validation. What should you do, and why is the CA hash still part of the command?</summary>

Generate a fresh join command on the control plane with `kubeadm token create --print-join-command`, then run that command on the prepared worker. The token is short-lived authentication material, 24 hours by default, so an old command can expire even though the cluster is healthy. The CA hash remains necessary because the worker must verify that the API server endpoint belongs to the intended cluster before trusting it. If the new token still fails, separate token errors from network reachability and kubelet preparation errors.

</details>

<details>
<summary>Question 3: You delete <code>kube-apiserver-controlplane</code> with <code>kubectl</code>, and it comes back almost immediately. What does that tell you about ownership?</summary>

It tells you the visible Pod is a mirror of a static Pod, not a normal Pod owned by a Deployment or ReplicaSet. kubelet is watching `/etc/kubernetes/manifests/kube-apiserver.yaml`, so when you delete the mirror Pod through the API, kubelet recreates the mirror Pod object, but the underlying container is never restarted, because the manifest has not changed. The static Pod process keeps running across the `kubectl delete` operation. To intentionally stop or change that static Pod, you must edit or move the manifest on the control-plane node. This is also why local node access matters when the API server is the component you are troubleshooting.

</details>

<details>
<summary>Question 4: During planned kernel maintenance, a junior admin suggests <code>kubectl cordon</code> and an immediate reboot. What safer workflow do you implement?</summary>

Cordon the node first to prevent new Pods from landing there, then drain it with the appropriate flags so managed Pods are evicted before the reboot. After maintenance, verify kubelet health, confirm the node returns to `Ready`, and uncordon it so scheduling can resume. Cordon alone does not move existing Pods, so rebooting immediately can interrupt workloads that could have been gracefully rescheduled. The exact drain flags depend on DaemonSets, local `emptyDir` data, and unmanaged Pods.

</details>

<details>
<summary>Question 5: You renew kubeadm certificates because the API server certificate is close to expiry, but clients still report the old date. What did you likely miss?</summary>

You likely wrote new certificate files but did not restart or cycle the component that loads them. kubeadm renewal changes files under `/etc/kubernetes/pki`, while static Pod processes need to reload those files before clients observe the new certificate. Check expiration with `kubeadm certs check-expiration`, restart or cycle the relevant static Pod, and verify with an openssl inspection of the serving certificate. Admin client credentials in `admin.conf` were renewed too, so also update the kubeconfig used by the administrator shell.

</details>

<details>
<summary>Question 6: After editing <code>kube-apiserver.yaml</code>, every <code>kubectl</code> command hangs. Which tools do you use next?</summary>

Switch to local node tools because the API server may be the broken component. SSH to the control-plane node, check `journalctl -u kubelet`, list containers with `crictl ps -a`, and inspect API server container logs with `crictl logs` or files under `/var/log/pods`. Then fix the manifest directly in `/etc/kubernetes/manifests/` and let kubelet restart the static Pod. Repeated `kubectl` retries do not help when the API server cannot start.

</details>

<details>
<summary>Question 7: Before a kubeadm control-plane upgrade, what state protection do you want in place, and how does it change your risk?</summary>

You want a recent etcd snapshot that has been inspected, plus copied static Pod manifests and a clear restore plan that matches the cluster topology. The snapshot protects cluster state, while manifest copies help reverse accidental flag or path changes. This does not make an upgrade risk-free, but it changes failure handling from improvisation to a practiced recovery path. You should still run `kubeadm upgrade plan`, move one minor version at a time, upgrade every control-plane node before any kubelet, and drain and upgrade one node at a time.

</details>

<details>
<summary>Question 8: A colleague's runbook runs <code>ETCDCTL_API=3 etcdctl snapshot save</code>, then <code>ETCDCTL_API=3 etcdctl snapshot status</code> on the file. On a cluster kubeadm built with its default etcd, which step fails, and what do you change?</summary>

`snapshot save` still works: `etcdctl` only logs the unused `ETCDCTL_API` variable as unrecognized, because it has had no other API version since etcd 3.6, so drop the prefix. `snapshot status` fails, because since etcd 3.6 the commands that work on a snapshot file, `snapshot status` and `snapshot restore`, exist only in `etcdutl`. Change the second step to `etcdutl snapshot status <file> --write-out=table`, and any restore step to `etcdutl snapshot restore`.

</details>

<details>
<summary>Question 9: You need to bring a cluster two minor versions forward. Why can you not run <code>kubeadm upgrade apply</code> once with the final version?</summary>

kubeadm upgrades one minor version at a time: it rejects a target more than one minor above the current control plane as too high, and the version-skew policy does not allow kube-apiserver to skip a minor even in a single-instance cluster. It also refuses a target newer than its own version, so you upgrade the kubeadm package first. Run the whole procedure twice: switch the package repository to the next minor, upgrade kubeadm, plan, apply on the first control-plane node, `kubeadm upgrade node` on the others, then each drained node's kubelet and kubectl; then repeat for the following minor.

</details>

---

## Hands-On Exercise

In this exercise you inspect the artifacts kubeadm builds, read its stored configuration and certificates, manage bootstrap tokens, take and check an etcd snapshot, prove that the manifest file and not the API object owns a static Pod, and drain a worker. It runs in a disposable two-node [kind](https://kind.sigs.k8s.io/) cluster. kind is a convenient kubeadm lab, because it bootstraps every node with `kubeadm init` and `kubeadm join` inside a container: the control-plane node container holds the same `/etc/kubernetes` files, static Pod manifests and `kubeadm` binary as a real control-plane host, and node commands run with `docker exec` inside those containers, never on your own machine. The steps that need real hosts, such as `kubeadm init` on an empty machine, `kubeadm join`, `kubeadm reset` and `kubeadm upgrade apply`, are read-and-predict steps in Task 7.

Each task gives you an expected result to compare with what your cluster shows. Record the evidence you see and use any difference to decide which part of the task to inspect.

Exercise scenario: you are preparing a kubeadm cluster for routine maintenance and need to prove that you can inspect bootstrap artifacts, generate a join command, protect state, restart a control-plane component the right way, drain a node, and recover scheduling afterward.

### Setup

You need Docker with a running daemon, kind v0.33.0, and a `kubectl` client from 1.36 to 1.38, which keeps it inside the one-minor version skew of the Kubernetes 1.37 node image. Use a host with cgroup v2: the 1.37 kubelet does not start on cgroup v1 by default. The tasks pull the `busybox:1.37` image, a BusyBox release tag rather than a Kubernetes version. Use one Bash session for the whole exercise. <!-- exam-version-literal: example 1.36 1.37 1.38 -->

Setup refuses a second run in the same shell while the first run's variables are set. It checks the `kubectl` client minor, checks that Docker answers, and records the Docker daemon ID in a `docker-id` file before creating the cluster. Cleanup checks that record if your Docker context or `DOCKER_HOST` changes. Each refusal prints its reason and returns a nonzero status, which stops an enclosing `&&` chain.

Setup makes a private, empty directory with `mktemp -d` and derives a cluster name from its lowercased random suffix. Two suffixes that differ only by letter case can yield the same cluster name. The kind configuration gives the cluster one control-plane node and one worker. The Docker provider uses the `kindest/node:v1.37.0` image digest from the kind v0.33.0 release notes, recorded in `docs/pins/kubernetes.yaml`. The kubeconfig goes into the run's directory, leaving your usual kubeconfig alone.

Before recording the names of `<cluster>-control-plane` and `<cluster>-worker`, Setup checks the cluster and role labels on both containers. It creates the `kubeadm-lab` namespace for exercise workloads and waits for both nodes to be `Ready`.

The block defines four helpers. `klab` runs `kubectl` with this run's kubeconfig, its context `kind-<cluster name>`, and a `kubectl` cache directory inside the run directory on every call, so discovery and HTTP caches for this cluster never land in your home directory; each command names its namespace. `klab_cp` and `klab_worker` run a command inside this run's verified control-plane or worker container. `klab_wait_pod` waits, for up to two minutes, until a Pod in `kube-system` is present or absent; it checks the exit status of each `kubectl` call before it reads the output, so a failing `kubectl` stops the wait with an error instead of counting as "absent".

```bash
klab() {
  command kubectl --kubeconfig "${KLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$KLAB_DIR/cache" \
    --context "kind-${KLAB_CLUSTER:?run the Setup block first}" "$@"
}
klab_cp() {
  docker exec "${KLAB_CP:?run the Setup block first}" "$@"
}
klab_worker() {
  docker exec "${KLAB_WORKER:?run the Setup block first}" "$@"
}
klab_wait_pod() {  # usage: klab_wait_pod <kube-system pod name> present|absent
  local attempt out
  for attempt in {1..60}; do
    if ! out=$(klab -n kube-system get pod "$1" -o name --ignore-not-found); then
      echo "kubectl failed while checking pod $1; read the error above." >&2
      return 1
    fi
    if [[ $2 == present && $out == "pod/$1" ]] || [[ $2 == absent && -z $out ]]; then
      return 0
    fi
    sleep 2
  done
  echo "Pod $1 did not become $2 within two minutes." >&2
  return 1
}
klab_minor=$(kubectl version --client 2>/dev/null | sed -n 's/^Client Version: v1\.\([0-9][0-9]*\)\..*/\1/p')
if [[ -n ${KLAB_CREATED:-} || -n ${KLAB_DIR:-} ]]; then
  echo "This shell already records lab cluster '${KLAB_CLUSTER:-unknown}'; run klab_cleanup first." >&2; false
elif [[ -z $klab_minor || $klab_minor -lt 36 || $klab_minor -gt 38 ]]; then
  echo "kubectl client minor '${klab_minor:-unknown}' is outside 1.36-1.38; install a supported client first." >&2; false
elif ! docker info >/dev/null 2>&1; then
  echo 'This lab needs a running Docker daemon; start it first.' >&2; false
elif ! KLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $KLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID; this lab needs it so Cleanup can refuse another daemon.' >&2
  unset KLAB_DOCKER_ID; false
else
  KLAB_DIR=$(mktemp -d /tmp/cka-kubeadm.XXXXXXXX) &&
    KLAB_CLUSTER=cka-kubeadm-$(printf %s "${KLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$KLAB_DOCKER_ID" > "$KLAB_DIR/docker-id" &&
    printf 'KLAB_DIR=%s\nKLAB_CLUSTER=%s\nKLAB_DOCKER_ID=%s\n' "$KLAB_DIR" "$KLAB_CLUSTER" "$KLAB_DOCKER_ID" &&
    printf '%s\n' 'kind: Cluster' 'apiVersion: kind.x-k8s.io/v1alpha4' 'nodes:' \
      '- role: control-plane' '- role: worker' >"$KLAB_DIR/kind.yaml" &&
    KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$KLAB_CLUSTER" \
      --kubeconfig "$KLAB_DIR/kubeconfig" --config "$KLAB_DIR/kind.yaml" \
      --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 &&
    KLAB_CREATED=true &&
    [[ $(docker inspect --format '{{ index .Config.Labels "io.x-k8s.kind.cluster" }}/{{ index .Config.Labels "io.x-k8s.kind.role" }}' "$KLAB_CLUSTER-control-plane") == "$KLAB_CLUSTER/control-plane" ]] &&
    [[ $(docker inspect --format '{{ index .Config.Labels "io.x-k8s.kind.cluster" }}/{{ index .Config.Labels "io.x-k8s.kind.role" }}' "$KLAB_CLUSTER-worker") == "$KLAB_CLUSTER/worker" ]] &&
    KLAB_CP=$KLAB_CLUSTER-control-plane &&
    KLAB_WORKER=$KLAB_CLUSTER-worker &&
    printf 'KLAB_CP=%s\nKLAB_WORKER=%s\n' "$KLAB_CP" "$KLAB_WORKER" &&
    klab create namespace kubeadm-lab &&
    klab wait --for=condition=Ready "node/$KLAB_CP" "node/$KLAB_WORKER" --timeout=180s &&
    klab version
fi
```

Expected results: `KLAB_DIR=...`, `KLAB_CLUSTER=...`, `KLAB_DOCKER_ID=...`, `KLAB_CP=...` and `KLAB_WORKER=...` identify the run. `namespace/kubeadm-lab created` is followed by two node readiness confirmations, and `klab version` shows a server version of `v1.37.0`.

<details>
<summary>If Setup stops before both nodes are ready</summary>

**Lesson advice.** Stop if `kind create cluster` fails. If kind reports that nodes already exist for this name, leave those nodes alone. Remove this run's files with `rm -f "$KLAB_DIR/kind.yaml"; kept_id=$(<"$KLAB_DIR/docker-id"); rm -f "$KLAB_DIR/docker-id" && rmdir "$KLAB_DIR" && unset KLAB_DIR KLAB_CLUSTER KLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$KLAB_DIR/docker-id"; false; }`, and try Setup again for a new name.

When provisioning or a cluster creation action fails, kind attempts to delete the nodes unless `--retain` was set. It can ignore an error from that attempt. It does not attempt cleanup when only the final kubeconfig export fails, so a cluster can survive a failed Setup.

**Lesson advice.** For other creation failures, check that `docker info --format '{{.ID}}'` still prints `$KLAB_DOCKER_ID`. Then use `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` to look for the cluster. If the listing fails, keep the files and variables until Docker answers. A listed name alone cannot identify its creator. Set `KLAB_CREATED=true` and run Cleanup only if you have confirmed this run created the cluster. Keep the directory and stop if you cannot confirm ownership.

**Lesson advice.** If the listing succeeds and the name is absent, clear this run's files before repeating Setup. Use `rm -f "$KLAB_DIR/kubeconfig" "$KLAB_DIR/kind.yaml"; kept_id=$(<"$KLAB_DIR/docker-id"); rm -f "$KLAB_DIR/docker-id" && rmdir "$KLAB_DIR" && unset KLAB_DIR KLAB_CLUSTER KLAB_DOCKER_ID || { printf '%s\n' "$kept_id" > "$KLAB_DIR/docker-id"; false; }`.

**Lesson advice.** If kind created the cluster but the label checks failed and `KLAB_CP=` never appeared, skip the node commands and run Cleanup. If readiness fails after those checks pass, inspect the node status and the local kubelet logs, then either wait for recovery or clean up the cluster you created.

</details>

`klab`, `klab_cp` and `klab_worker` refuse to run when their variables are unset, so a new terminal cannot silently fall back to another cluster or container: Bash prints `KLAB_DIR: run the Setup block first` (or the same for `KLAB_CP` or `KLAB_WORKER`) and runs nothing. kind names each Kubernetes node after its container, so `$KLAB_CP` and `$KLAB_WORKER` are also the node names.

### Task 1: Map What kubeadm Built

Start read-only. List the nodes, then look at the files kubeadm wrote on the control-plane node and on the worker, the static Pod path kubelet watches, and the Pods in `kube-system`.

```bash
klab get nodes -o wide
klab_cp ls /etc/kubernetes /etc/kubernetes/manifests
klab_cp ls /etc/kubernetes/pki /etc/kubernetes/pki/etcd
klab_cp grep staticPodPath /var/lib/kubelet/config.yaml
klab_worker ls /etc/kubernetes /etc/kubernetes/pki
klab -n kube-system get pods -o wide
```

Expected results: both nodes are `Ready` with VERSION `v1.37.0`; the control-plane node has ROLES `control-plane` and the worker `<none>`. The control-plane node's `/etc/kubernetes` holds `admin.conf`, `controller-manager.conf`, `kubelet.conf`, `scheduler.conf` and `super-admin.conf` beside the `manifests` and `pki` directories, and `manifests` holds `etcd.yaml`, `kube-apiserver.yaml`, `kube-controller-manager.yaml` and `kube-scheduler.yaml`. `pki` holds the cluster CA, front-proxy CA, API server and service-account key files, and `pki/etcd` holds `ca.crt`, `server.crt`, `peer.crt` and `healthcheck-client.crt` with their keys. kubelet's `staticPodPath` is `/etc/kubernetes/manifests`. The worker's `/etc/kubernetes` holds `kubelet.conf` and a `pki` directory with only `ca.crt`, and no control-plane manifests (an empty `manifests` directory may be listed): a joined worker gets the CA certificate to trust, not the CA key. In `kube-system`, `etcd`, `kube-apiserver`, `kube-controller-manager` and `kube-scheduler` each run once with the control-plane node's name as a suffix, `kube-proxy` runs on both nodes, CoreDNS has two Pods, and a `kindnet` Pod runs on each node. kindnet is the CNI that kind installs after `kubeadm init`; kubeadm itself installed no CNI.

- [ ] Named the control-plane files and the static Pod path.
- [ ] Explained why the worker has `ca.crt` but no `ca.key`.
- [ ] Identified which kube-system Pods are static Pods and which component installed the CNI.

### Task 2: Read kubeadm's Stored Configuration and Image Versions

kubeadm stored its configuration in the cluster during the `upload-config` phase. Read it, then compare the images this kubeadm version deploys with what is running.

```bash
klab -n kube-system get configmap kubeadm-config -o jsonpath='{.data.ClusterConfiguration}'; echo
klab_cp kubeadm version -o short
klab_cp kubeadm config images list --kubernetes-version v1.37.0
klab -n kube-system get pods -o custom-columns=NAME:.metadata.name,IMAGE:.spec.containers[0].image
```

Expected results: the stored configuration starts with `apiVersion: kubeadm.k8s.io/v1beta4` and `kind: ClusterConfiguration`. Among its fields are `kubernetesVersion: v1.37.0`, `controlPlaneEndpoint: <cluster>-control-plane:6443`, `podSubnet: 10.244.0.0/16`, `serviceSubnet: 10.96.0.0/16`, `certificateValidityPeriod: 8760h0m0s`, `caCertificateValidityPeriod: 87600h0m0s`, and a `local` etcd with `dataDir: /var/lib/etcd`. `kubeadm version -o short` prints `v1.37.0`. The image list names `registry.k8s.io/kube-apiserver`, `kube-controller-manager`, `kube-scheduler` and `kube-proxy` at `v1.37.0`, `registry.k8s.io/coredns/coredns:v1.14.6`, `registry.k8s.io/pause:3.10.2` and `registry.k8s.io/etcd:3.7.0-0`; it may first print a warning that no etcd version is mapped for this Kubernetes version and that kubeadm falls back to `3.7.0-0`. The running control-plane, kube-proxy, CoreDNS and etcd Pods use those same images; the `kindnet` Pods use kind's own image.

- [ ] Confirmed that the stored configuration uses `v1beta4` and recorded the two certificate validity periods.
- [ ] Matched each running system image to the list kubeadm printed.

### Task 3: Check Certificates and Bootstrap Tokens

Inside the control-plane node, read certificate expiry, list the existing bootstrap tokens, create a short-lived one with its join command, and delete it again. kind bootstraps every cluster with the fixed token `abcdef.0123456789abcdef`, and its workers join with `unsafeSkipCAVerification: true`, which the last command shows in kind's generated kubeadm configuration on the worker.

```bash
klab_cp kubeadm certs check-expiration
klab_cp kubeadm token list
KLAB_JOIN=$(klab_cp kubeadm token create --ttl 30m --print-join-command) && printf '%s\n' "$KLAB_JOIN"
KLAB_TOKEN=$(awk '{for (i = 1; i < NF; i++) if ($i == "--token") print $(i + 1)}' <<<"$KLAB_JOIN") &&
  printf 'KLAB_TOKEN=%s\n' "$KLAB_TOKEN"
klab_cp kubeadm token list
klab_cp kubeadm token delete "${KLAB_TOKEN:?no token was captured}"
klab_cp kubeadm token list
klab_worker grep 'unsafeSkipCAVerification' /kind/kubeadm.conf
```

Expected results: `check-expiration` prints a table with the columns CERTIFICATE, EXPIRES, RESIDUAL TIME, CERTIFICATE AUTHORITY and EXTERNALLY MANAGED. Its rows cover `admin.conf`, `apiserver`, `apiserver-etcd-client`, `apiserver-kubelet-client`, `controller-manager.conf`, `etcd-healthcheck-client`, `etcd-peer`, `etcd-server`, `front-proxy-client`, `scheduler.conf` and `super-admin.conf`, each with a residual time of `364d` on a new cluster and `no` under EXTERNALLY MANAGED. A second table lists the CAs `ca`, `etcd-ca` and `front-proxy-ca` with a residual time of `9y`. The first `token list` shows kind's token `abcdef.0123456789abcdef` with a TTL a little under `24h`, USAGES `authentication,signing`, and EXTRA GROUPS `system:bootstrappers:kubeadm:default-node-token`. `token create` prints one line, `kubeadm join <cluster>-control-plane:6443 --token <new token> --discovery-token-ca-cert-hash sha256:<64 hex digits>`, and the next listing shows the new token with a TTL of about `30m`. `token delete` prints `bootstrap token "<token id>" deleted`, and the last listing shows only kind's token again. The `grep` on the worker prints the line `unsafeSkipCAVerification: true`: kind trades the CA pin for convenience, which a real cluster's join command does not.

- [ ] Recorded the leaf and CA residual times and explained the one-year and ten-year defaults.
- [ ] Created a 30-minute token, read its join command, and deleted it.
- [ ] Explained what `unsafeSkipCAVerification: true` gives up compared with `--discovery-token-ca-cert-hash`.

### Task 4: Take and Check an etcd Snapshot

The kubeadm etcd image contains `etcdctl` and `etcdutl` but no shell, so run each tool directly in the etcd Pod with `kubectl exec`. The snapshot goes to `/tmp` inside the etcd container, which belongs to this lab cluster only; there is no `rm` in the image, and deleting the cluster in Cleanup removes the file. The commands use the etcd CA and kubeadm's `healthcheck-client` certificate, and no `ETCDCTL_API` variable.

```bash
klab -n kube-system exec "etcd-$KLAB_CP" -- etcdctl version
klab -n kube-system exec "etcd-$KLAB_CP" -- etcdctl \
  --endpoints=https://127.0.0.1:2379 \
  --cacert=/etc/kubernetes/pki/etcd/ca.crt \
  --cert=/etc/kubernetes/pki/etcd/healthcheck-client.crt \
  --key=/etc/kubernetes/pki/etcd/healthcheck-client.key \
  snapshot save /tmp/klab-snapshot.db
klab -n kube-system exec "etcd-$KLAB_CP" -- etcdutl snapshot status /tmp/klab-snapshot.db --write-out=table
```

Expected results: `etcdctl version` prints `etcdctl version: 3.7.0` and an API version line. Find `Snapshot saved at /tmp/klab-snapshot.db` in the output from `snapshot save`. It can also report the server version. `etcdutl snapshot status` prints a one-row table with the columns HASH, REVISION, TOTAL KEYS, TOTAL SIZE and VERSION. Before you run the next line, predict what `etcdctl snapshot status` will do with the same file. Then compare its output with the table.

```bash
klab -n kube-system exec "etcd-$KLAB_CP" -- etcdctl snapshot status /tmp/klab-snapshot.db
```

Expected result: the command exits successfully and prints `Manages etcd node snapshots` and the `Available Commands:` help for `snapshot`. The only subcommand it lists is `save`. The status table belongs to the `etcdutl` command you ran above.

- [ ] Saved a snapshot without `ETCDCTL_API` and read its status with `etcdutl`.
- [ ] Showed that `etcdctl` no longer has `snapshot status`.

### Task 5: Prove Who Owns a Static Pod

Delete the scheduler's mirror Pod through the API and check whether its container restarted. Then remove the manifest from the watched directory, watch kubelet stop the scheduler, and restore it. Each step records a value and then compares; a command that fails stops the block before any comparison.

```bash
KLAB_SCHED=kube-scheduler-$KLAB_CP
KLAB_UID1=$(klab -n kube-system get pod "$KLAB_SCHED" -o jsonpath='{.metadata.uid}') &&
  KLAB_CID1=$(klab_cp crictl ps --name '^kube-scheduler$' -q) &&
  printf 'mirror UID %s, container %s\n' "$KLAB_UID1" "$KLAB_CID1"
klab -n kube-system delete pod "$KLAB_SCHED"
klab_wait_pod "$KLAB_SCHED" present &&
  KLAB_UID2=$(klab -n kube-system get pod "$KLAB_SCHED" -o jsonpath='{.metadata.uid}') &&
  KLAB_CID2=$(klab_cp crictl ps --name '^kube-scheduler$' -q) &&
  printf 'mirror UID %s, container %s\n' "$KLAB_UID2" "$KLAB_CID2" &&
  [[ -n $KLAB_CID1 && $KLAB_CID1 == "$KLAB_CID2" && $KLAB_UID1 != "$KLAB_UID2" ]] &&
  echo 'Same container, new mirror Pod object.'
```

Expected results: the first line prints the mirror Pod UID and one container ID. `kubectl delete` reports that `pod "kube-scheduler-<node>"` was deleted, the Pod is back within seconds, and the second line shows a new UID with the same container ID, followed by `Same container, new mirror Pod object.` The API object was replaced; the process was not touched.

Now remove the manifest from the watched directory and put it back. The copy outside the directory is the backup; the last command checks that the restored file is identical to it before the backup is removed.

```bash
klab_wait_scheduler_stop() {
  local containers
  for _ in {1..30}; do
    containers=$(klab_cp crictl ps --name '^kube-scheduler$' -q) || return
    if [[ -z $containers ]]; then
      printf 'Running scheduler containers: [%s]\n' "$containers"
      return
    fi
    sleep 2
  done
  printf 'The scheduler container did not stop within the wait window.\n' >&2
  return 1
}
klab_cp cp /etc/kubernetes/manifests/kube-scheduler.yaml /etc/kubernetes/kube-scheduler.yaml.klab-backup &&
  klab_cp mv /etc/kubernetes/manifests/kube-scheduler.yaml /etc/kubernetes/kube-scheduler.yaml.klab-moved &&
  klab_wait_pod "$KLAB_SCHED" absent &&
  klab_wait_scheduler_stop
klab_cp mv /etc/kubernetes/kube-scheduler.yaml.klab-moved /etc/kubernetes/manifests/kube-scheduler.yaml &&
  klab_wait_pod "$KLAB_SCHED" present &&
  klab -n kube-system wait --for=condition=Ready "pod/$KLAB_SCHED" --timeout=180s &&
  KLAB_CID3=$(klab_cp crictl ps --name '^kube-scheduler$' -q) &&
  [[ -n $KLAB_CID3 && $KLAB_CID3 != "$KLAB_CID1" ]] &&
  klab_cp cmp /etc/kubernetes/manifests/kube-scheduler.yaml /etc/kubernetes/kube-scheduler.yaml.klab-backup &&
  klab_cp rm /etc/kubernetes/kube-scheduler.yaml.klab-backup &&
  echo "Scheduler restored in new container $KLAB_CID3."
```

Expected results: after the move, the mirror Pod disappears. The runtime can still list the scheduler container while it stops. When a successful listing shows no running scheduler, the block prints `Running scheduler containers: []`. After the move back, the Pod reappears, becomes `Ready` (`pod/kube-scheduler-<node> condition met`), runs in a new container, and the last line reads `Scheduler restored in new container <id>.`

<details>
<summary>If the scheduler inspection or restore stops</summary>

**Lesson advice.** Inspect `/etc/kubernetes/manifests` and `/etc/kubernetes` with `klab_cp ls` before you retry. If the manifest is outside the watched directory, put it back from `kube-scheduler.yaml.klab-moved` or `kube-scheduler.yaml.klab-backup`. If it is already back, leave it in place. Start the remaining checks at `klab_wait_pod "$KLAB_SCHED" present` and verify the scheduler is `Ready` before continuing.

</details>

- [ ] Showed that deleting the mirror Pod changed the UID but not the container.
- [ ] Stopped and restarted the scheduler by moving its manifest, and verified the restore.

#### Diagnose an API server that cannot start

In the same disposable control-plane container, simulate an invalid API server flag. Before you inject the fault, predict which command can still distinguish a manifest decode failure from a server argument error if `kubectl` cannot reach the API. The block keeps the original manifest outside the watched directory and checks the injected line before replacing the active file.

```bash
klab_cp sh -eu -c '
  active=/etc/kubernetes/manifests/kube-apiserver.yaml
  backup=/etc/kubernetes/kube-apiserver.yaml.klab-backup
  stage=/etc/kubernetes/kube-apiserver.yaml.klab-stage
  test ! -e "$backup"
  cp "$active" "$backup"
  sed "s/^    - kube-apiserver$/&\n    - --klab-invalid-flag/" "$backup" > "$stage"
  grep -Fxq -- "    - --klab-invalid-flag" "$stage"
  mv "$stage" "$active"
'

klab_apiserver_error() {
  local ids id log
  for _ in {1..60}; do
    ids=$(klab_cp crictl ps -a --name '^kube-apiserver$' -q) || return
    for id in $ids; do
      if log=$(klab_cp crictl logs "$id" 2>&1) &&
        grep -F 'unknown flag: --klab-invalid-flag' <<< "$log"; then
        return 0
      fi
    done
    sleep 2
  done
  echo 'No API server container reported the injected flag error.' >&2
  return 1
}
klab_apiserver_error
klab_cp journalctl -u kubelet -n 20 --no-pager
klab --request-timeout=5s get --raw=/livez
```

The runtime log identifies `unknown flag: --klab-invalid-flag`. That output comes from an API server process that started and rejected an argument. A YAML decode error would instead identify the manifest in the kubelet journal before any container started from it. The last request is expected to fail with a refused connection while the invalid flag is present. Use the same restore block if the diagnostic commands stop early.

```bash
klab_restore_apiserver() {
  local ready
  klab_cp sh -eu -c '
    active=/etc/kubernetes/manifests/kube-apiserver.yaml
    backup=/etc/kubernetes/kube-apiserver.yaml.klab-backup
    stage=/etc/kubernetes/kube-apiserver.yaml.klab-stage
    cp "$backup" "$stage"
    mv "$stage" "$active"
  ' || return
  for _ in {1..60}; do
    if ready=$(klab --request-timeout=3s get --raw=/readyz 2>/dev/null) && [[ $ready == ok ]]; then
      klab_cp cmp /etc/kubernetes/manifests/kube-apiserver.yaml /etc/kubernetes/kube-apiserver.yaml.klab-backup &&
        klab_cp rm /etc/kubernetes/kube-apiserver.yaml.klab-backup &&
        echo 'API server ready with the original manifest.'
      return
    fi
    sleep 2
  done
  echo 'API server did not become ready. The original manifest backup is still available.' >&2
  return 1
}
klab_restore_apiserver
```

**Lesson advice.** If the restore refuses or times out, check the manifest and backup paths and read the kubelet journal locally before you retry the restore block. Continue after the health request succeeds and the block confirms that the active manifest matches the backup.

- [ ] Explained which process rejected the flag and verified API recovery after restoring the manifest.

### Task 6: Cordon, Drain, and Uncordon the Worker

Run a two-replica Deployment, then take the worker out of service and back. The control-plane node keeps kubeadm's `node-role.kubernetes.io/control-plane:NoSchedule` taint (kind removes it only from single-node clusters), so ordinary Pods can run only on the worker.

```bash
klab -n kubeadm-lab create deployment drain-test --image=busybox:1.37 --replicas=2 -- sleep 3600
klab -n kubeadm-lab rollout status deployment/drain-test --timeout=180s
klab -n kubeadm-lab get pods -o wide
klab cordon "$KLAB_WORKER"
klab get node "$KLAB_WORKER"
klab drain "$KLAB_WORKER" --ignore-daemonsets --delete-emptydir-data --timeout=180s
klab -n kubeadm-lab get pods -o wide
klab uncordon "$KLAB_WORKER"
klab -n kubeadm-lab rollout status deployment/drain-test --timeout=180s
klab -n kubeadm-lab get pods -o wide
klab get nodes
```

Expected results: both `drain-test` Pods run on the worker. After `cordon`, the worker's STATUS is `Ready,SchedulingDisabled`. The drain warns that it is ignoring the DaemonSet-managed `kindnet` and `kube-proxy` Pods, evicts both `drain-test` Pods and any other evictable Pod on the worker (a CoreDNS Pod there, for example, moves to the control-plane node, because CoreDNS tolerates the control-plane taint), and ends with `node/<worker> drained`. The replacement `drain-test` Pods stay `Pending`, because the worker is cordoned and the control-plane node is tainted. After `uncordon`, the rollout completes, both Pods run on the worker again, and `klab get nodes` shows both nodes `Ready` with no `SchedulingDisabled`.

**Lesson advice.** If drain fails in this task or in a drill, read its error and restore scheduling on the worker before retrying. Check the disruption policy and the controller for the Pods named in the error. Use the rollout status to confirm that the workload recovered.

```bash
klab uncordon "$KLAB_WORKER"
klab get node "$KLAB_WORKER"
```

- [ ] Showed `SchedulingDisabled` and explained why the replacement Pods waited.
- [ ] Uncordoned the worker and confirmed that no node stays cordoned.

### Task 7: Predict the Host-Only Commands

These commands need real hosts, so do not run them in the kind containers: `kubeadm reset` or `init` inside a kind node would break the lab cluster. Read each prompt, write your prediction, then open the answer, which comes from the cited kubeadm 1.37 behaviour. <!-- exam-version-literal: example 1.37 -->

1. On a fresh host with swap enabled and default kubelet settings, you run `sudo kubeadm init`. Where does it stop?
2. A colleague's `kubeadm-config.yaml` starts with `apiVersion: kubeadm.k8s.io/v1beta3`. What does `kubeadm init --config kubeadm-config.yaml` with kubeadm 1.37 do? <!-- exam-version-literal: example 1.37 -->
3. A worker runs `kubeadm join` with a token created 30 hours ago. What fails, and what do you run on the control plane?
4. A cluster runs Kubernetes 1.36.4. After installing kubeadm 1.37.x on the first control-plane node, you run `kubeadm upgrade apply v1.37.x`. What does kubeadm do to certificates and to the static Pod manifests, and which node components still run 1.36 afterwards? <!-- exam-version-literal: example 1.36 1.37 -->
5. You run `sudo kubeadm reset -f` on a worker. Which of these remain: `/etc/kubernetes/kubelet.conf`, `/var/lib/kubelet`, `/etc/cni/net.d`, kube-proxy's packet-filter rules, `$HOME/.kube/config`?

<details>
<summary>Answers</summary>

1. The `Swap` preflight check prints a warning. If the other checks pass, `init` continues through `certs`, `kubeconfig`, `etcd`, `control-plane` and `kubelet-start`. kubelet then exits because `failSwapOn` defaults to `true`. `wait-control-plane` times out at the kubelet health check, before it checks the control-plane components. Correct the host's swap state or the kubelet configuration.
2. It stops before changing anything, with an error that the file uses an old API spec, `kubeadm.k8s.io/v1beta3`, and that you should convert it with `kubeadm config migrate` using an older kubeadm that still reads it.
3. Discovery fails, because the bootstrap token expired after its default 24-hour TTL, so the API server no longer accepts it. Run `kubeadm token create --print-join-command` on the control plane and use the new command.
4. kubeadm checks the version skew and the cluster's health, backs up the etcd data and the static Pod manifests under `/etc/kubernetes/tmp`, renews the node's leaf certificates (unless you pass `--certificate-renewal=false`), and rewrites the static Pod manifests one component at a time, with kubelet restarting each one. CoreDNS and kube-proxy are upgraded too. The kubelet on every node, including this one, is still the 1.36 package until you drain the node and upgrade kubelet and kubectl. <!-- exam-version-literal: example 1.36 -->
5. `/etc/kubernetes/kubelet.conf` and `/var/lib/kubelet` are gone: reset stops kubelet, unmounts and deletes `/var/lib/kubelet`, and deletes the kubeconfig files and `pki` and `manifests` under `/etc/kubernetes`. `/etc/cni/net.d`, kube-proxy's packet-filter rules and `$HOME/.kube/config` remain, and reset prints a reminder that it does not clean CNI configuration, network filtering rules or kubeconfig files.

</details>

### Practice Drills

Use these timed drills after the guided tasks, in the same lab cluster and Bash session. The targets are planning estimates. Allow enough time to read the output and explain the result before you advance.

#### Drill 1: Node Management Commands (Target: 3 minutes)

```bash
# List nodes with details
klab get nodes -o wide

# Get node labels
klab get nodes --show-labels

# Describe a node
klab describe node "$KLAB_WORKER" | head -50

# Check node conditions
klab get nodes -o jsonpath='{range .items[*]}{.metadata.name}{"\t"}{.status.conditions[?(@.type=="Ready")].status}{"\n"}{end}'

# Check node resources
klab describe node "$KLAB_WORKER" | grep -A10 "Allocated resources"
```

Expected results: two nodes, each with `True` in the Ready column; the worker's labels include `kubernetes.io/hostname=<worker>`, and its allocated resources list the requests of the Pods running there.

#### Drill 2: Cordon and Uncordon (Target: 5 minutes)

```bash
# Cordon the worker (prevent new pods)
klab cordon "$KLAB_WORKER"
klab get nodes   # worker shows SchedulingDisabled

# Try to schedule a pod
klab -n kubeadm-lab run cordon-test --image=busybox:1.37 --restart=Never -- sleep 600
klab -n kubeadm-lab get pod cordon-test -o wide   # Pending: no schedulable node

# Uncordon
klab uncordon "$KLAB_WORKER"
klab -n kubeadm-lab wait --for=condition=PodScheduled pod/cordon-test --timeout=120s
klab -n kubeadm-lab get pod cordon-test -o wide   # scheduled to the worker

# Cleanup
klab -n kubeadm-lab delete pod cordon-test
```

Expected results: `cordon-test` stays `Pending` while the worker is cordoned, because the only other node is the tainted control plane; after `uncordon` it is scheduled to the worker. Delete it at the end: a bare Pod with no controller would make a later drain without `--force` stop with an error.

#### Drill 3: Drain and Recover (Target: 5 minutes)

```bash
# Create test deployment
klab -n kubeadm-lab create deployment drain-drill --image=busybox:1.37 --replicas=3 -- sleep 3600

# Wait for pods
klab -n kubeadm-lab wait --for=condition=available deployment/drain-drill --timeout=120s
klab -n kubeadm-lab get pods -o wide

# Drain the worker
klab drain "$KLAB_WORKER" --ignore-daemonsets --delete-emptydir-data --timeout=180s

# Watch the pods wait for a schedulable node
klab -n kubeadm-lab get pods -o wide

# Uncordon the node
klab uncordon "$KLAB_WORKER"
klab -n kubeadm-lab rollout status deployment/drain-drill --timeout=180s

# Cleanup
klab -n kubeadm-lab delete deployment drain-drill
```

Expected results: the same pattern as Task 6 with three replicas: they are evicted, wait `Pending` while the worker is cordoned, and run on the worker again after `uncordon`.

#### Drill 4: kubeadm Token Management (Target: 3 minutes)

```bash
# List existing tokens
klab_cp kubeadm token list

# Create a new token with a specific TTL and capture it
KLAB_DRILL_TOKEN=$(klab_cp kubeadm token create --ttl 2h) && printf '%s\n' "$KLAB_DRILL_TOKEN"

# Generate a full join command (creates one more token)
KLAB_DRILL_JOIN=$(klab_cp kubeadm token create --ttl 30m --print-join-command) && printf '%s\n' "$KLAB_DRILL_JOIN"

# Delete both tokens you created
klab_cp kubeadm token delete "${KLAB_DRILL_TOKEN:?no token was captured}"
klab_cp kubeadm token delete "$(awk '{for (i = 1; i < NF; i++) if ($i == "--token") print $(i + 1)}' <<<"$KLAB_DRILL_JOIN")"
klab_cp kubeadm token list
```

Expected results: each `token create` prints a new token in the `[a-z0-9]{6}.[a-z0-9]{16}` form, each `token delete` prints `bootstrap token "<id>" deleted`, and the final listing shows only kind's own token.

#### Drill 5: Static Pod Exploration (Target: 5 minutes)

```bash
# Find the static pod manifest directory
klab_cp grep staticPodPath /var/lib/kubelet/config.yaml

# List static pod manifests
klab_cp ls -la /etc/kubernetes/manifests/

# View one manifest
klab_cp head -30 /etc/kubernetes/manifests/kube-apiserver.yaml

# Create your own static pod on the control-plane node
printf '%s\n' 'apiVersion: v1' 'kind: Pod' 'metadata:' '  name: klab-static' '  namespace: kubeadm-lab' \
  'spec:' '  containers:' '  - name: sleep' '    image: busybox:1.37' '    command: ["sleep", "3600"]' |
  docker exec -i "${KLAB_CP:?run the Setup block first}" tee /etc/kubernetes/manifests/klab-static.yaml >/dev/null

# Wait and verify (the mirror pod name ends with the node name)
klab -n kubeadm-lab wait --for=create "pod/klab-static-$KLAB_CP" --timeout=120s
klab -n kubeadm-lab wait --for=condition=Ready "pod/klab-static-$KLAB_CP" --timeout=120s
klab -n kubeadm-lab get pods -o wide

# Remove the static pod and confirm it is gone
klab_cp rm /etc/kubernetes/manifests/klab-static.yaml
klab -n kubeadm-lab wait --for=delete "pod/klab-static-$KLAB_CP" --timeout=120s
klab -n kubeadm-lab get pods -o wide
```

Expected results: the waits confirm the `klab-static-<control-plane node>` mirror Pod exists and becomes `Ready`. The `kubeadm-lab` namespace shows it running on the control-plane node despite that node's `NoSchedule` taint, because kubelet starts this static Pod without the scheduler. After the `rm`, the delete wait confirms that the mirror Pod is gone.

#### Drill 6: Certificate Inspection (Target: 5 minutes)

```bash
# Check certificate expiration (on the control-plane node)
klab_cp kubeadm certs check-expiration

# List the certificate files and their permissions
klab_cp ls -la /etc/kubernetes/pki/ /etc/kubernetes/pki/etcd/

# The validity periods kubeadm used
klab -n kube-system get configmap kubeadm-config -o jsonpath='{.data.ClusterConfiguration}' | grep -i validity
```

Expected results: the same tables as Task 3, private key files readable only by root (`-rw-------`), and the two validity periods `8760h0m0s` and `87600h0m0s`. The kind node image has no `openssl`; on a kubeadm host you administer, `sudo openssl x509 -in /etc/kubernetes/pki/apiserver.crt -noout -subject -issuer -dates -ext subjectAltName` shows the same expiry plus the subject alternative names.

#### Drill 7: Troubleshooting - Node NotReady (Target: 5 minutes)

Stop the worker's kubelet inside its kind node container, diagnose from the API, and restore it. Restart the kubelet within five minutes, before the default 300-second toleration lets the taint-eviction controller delete Pods from the worker.

```bash
# Simulate: stop kubelet on the worker
klab_worker systemctl stop kubelet

# Diagnose from the API
klab wait --for=condition=Ready=Unknown node/"$KLAB_WORKER" --timeout=180s
klab get nodes   # the worker shows NotReady
klab describe node "$KLAB_WORKER" | grep -A10 Conditions
klab -n default get events --field-selector involvedObject.kind=Node,involvedObject.name="$KLAB_WORKER"
klab_worker systemctl show -p ActiveState --value kubelet
klab_worker journalctl -u kubelet -n 20 --no-pager

# Fix: restart kubelet on the worker, then verify recovery
klab_worker systemctl start kubelet
klab wait --for=condition=Ready node/"$KLAB_WORKER" --timeout=180s
klab get nodes
```

Expected results: after the stop, `Ready` becomes `Unknown` and `kubectl get nodes` shows the worker as `NotReady`. The conditions carry the reason `NodeStatusUnknown` and the message `Kubelet stopped posting node status.` The service state is `inactive`, and the local journal records the stop. After the restart, the worker returns to `Ready`. Module 5.4 explores this failure in depth.

**Lesson advice.** If the worker stays `NotReady` after the restart, compare the local service state and the latest journal entries with the Node condition before moving on. If the service is still inactive, retry the start and wait for `Ready` after diagnosing the journal error.

#### Drill 8: Challenge - Node Maintenance Workflow

Perform a complete maintenance workflow:

1. Cordon the node
2. Drain the evictable workloads
3. Simulate maintenance by waiting 30 seconds
4. Uncordon the node
5. Verify Pods can be scheduled again

```bash
# YOUR TASK: Complete this without looking at the solution
klab -n kubeadm-lab create deployment maint-test --image=busybox:1.37 --replicas=2 -- sleep 3600
klab -n kubeadm-lab rollout status deployment/maint-test --timeout=180s

# Start timer - Target: 3 minutes total
```

<details>
<summary>Hint: check placement before starting maintenance</summary>

**Lesson advice.** Use the worker's scheduling state and the deployment's Pod placement as separate checks. Find the command that stops new placement and the one that requests eviction. Before uncordoning, predict where a replacement Pod can be placed in this two-node cluster.

</details>

<details>
<summary>Solution</summary>

```bash
# 1. Cordon
klab cordon "$KLAB_WORKER"

# 2. Drain
klab drain "$KLAB_WORKER" --ignore-daemonsets --delete-emptydir-data --timeout=180s

# 3. Verify the pods were evicted (they wait Pending: the control plane is tainted)
klab -n kubeadm-lab get pods -o wide

# 4. Simulate maintenance
echo "Performing maintenance..."
sleep 30

# 5. Uncordon
klab uncordon "$KLAB_WORKER"

# 6. Verify scheduling works
klab -n kubeadm-lab scale deployment maint-test --replicas=4
klab -n kubeadm-lab rollout status deployment/maint-test --timeout=180s
klab -n kubeadm-lab get pods -o wide   # all four run on the worker

# Cleanup
klab -n kubeadm-lab delete deployment maint-test
```

</details>

### Transfer the diagnosis to a different cluster

Use the bootstrap, diagnosis, and maintenance outcomes to choose a next check for each hypothetical case. State what evidence would change that next step before opening the feedback.

**Card A: CoreDNS is pending after CNI installation.** The API is reachable and the intended CNI has a DaemonSet, but its Pod on the worker is crash-looping. CoreDNS is still pending. What should you check before deciding to reinstall the CNI or restart the control plane?

<details>
<summary>Compare the CNI's configuration with the cluster</summary>

**Lesson advice.** Read the CNI Pod's logs on the affected node and compare its required subnet and host prerequisites with the values you used at bootstrap. An installed plugin can still fail to configure Pod networking. Correct the incompatible input and verify the CNI and CoreDNS before touching the control plane.

</details>

**Card B: The edited scheduler manifest looks right.** An operator saved `kube-scheduler.yaml.bak` alongside `kube-scheduler.yaml` before making a change. Both files describe the same Pod and have different arguments. What would you inspect locally before deciding which definition kubelet is using?

<details>
<summary>Find duplicate inputs in the watched directory</summary>

**Lesson advice.** Inspect every non-dot file in the watched directory and compare the manifest arguments with the running container. Move the backup outside that directory. Check which arguments and container ID kubelet leaves running before you decide whether a restart is needed.

</details>

**Card C: A drain cannot evict the last healthy replica.** A system administrator cordons a worker for kernel patching. The eviction is refused, and the PodDisruptionBudget permits zero disruptions because the other replica is unready. What would make the drain safe to retry?

<details>
<summary>Restore the healthy capacity the disruption budget requires</summary>

**Lesson advice.** Inspect the unready replica and the other nodes' available capacity. Wait until enough replicas are healthy for the budget to allow the eviction. Confirm that drain finishes before rebooting the host.

</details>

**Card D: A fresh token does not resolve a trust error.** A junior engineer uses a newly generated join command but changes the endpoint to a different load-balancer address. Discovery then rejects the certificate authority pin. What evidence should they compare before deciding whether to reset the worker?

<details>
<summary>Verify the endpoint and cluster CA before retrying discovery</summary>

**Lesson advice.** Keep the join command's error. Confirm that the new endpoint routes to the intended control plane and compare the configured pin with a digest derived from that cluster's CA public key. Correct the discovery input before you consider resetting local state.

</details>

**Success Criteria**:

- [ ] Design a kubeadm bootstrap sequence that includes host preparation, preflight checks, `kubeadm init`, kubeconfig setup, CNI installation, and worker join tokens.
- [ ] Diagnose static Pod and kubelet failures with `/etc/kubernetes/manifests/`, `journalctl`, `crictl`, and local control-plane logs.
- [ ] Evaluate certificate and etcd maintenance risk by checking expiry, saving and checking an etcd snapshot with the right tool, and planning component restarts.
- [ ] Implement safe node maintenance with `kubectl cordon`, `kubectl drain`, `kubectl uncordon`, and a clear cleanup step.
- [ ] Explain when `kubeadm reset` is appropriate and why it should not be the first response to every kubeadm problem.

### Cleanup

Cleanup deletes this run's kind cluster, including its exercise objects, the in-container snapshot and any manifest backups left in the node container. The node image remains cached by Docker.

The function checks the run's creation state, the relationship between the cluster name and directory, and the recorded Docker daemon ID. kind finds nodes on the daemon the Docker CLI selects. It can report success when the selected daemon has no matching nodes, so the daemon check comes first.

The delete uses the run's kubeconfig. Once kind can list clusters and the run's name is absent, Cleanup removes the run's local kubeconfig, cache, configuration and directory. Those paths are separate from your usual kubeconfig and cache.

```bash
klab_cleanup() {
  local clusters daemon recorded extra
  [[ ${KLAB_CREATED:-} == true && -n ${KLAB_CLUSTER:-} && -d ${KLAB_DIR:-} && -n ${KLAB_DOCKER_ID:-} ]] || {
    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;
  }
  if [[ ! $KLAB_DIR =~ ^/tmp/cka-kubeadm\.[[:alnum:]]{8}$ ||
    $KLAB_CLUSTER != "cka-kubeadm-$(printf %s "${KLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ]]; then
    echo "$KLAB_DIR and $KLAB_CLUSTER are not a run directory and cluster name Setup made together; nothing removed." >&2; return 1
  fi
  if ! recorded=$(<"$KLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$KLAB_DOCKER_ID" ]]; then
    echo "The daemon record $KLAB_DIR/docker-id is missing or differs from KLAB_DOCKER_ID; nothing removed." >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded); point Docker back at it and run klab_cleanup again." >&2; return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$KLAB_CLUSTER" --kubeconfig "$KLAB_DIR/kubeconfig" || return
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters; kept $KLAB_DIR until deletion of $KLAB_CLUSTER is confirmed." >&2; return 1
  fi
  if grep -qx -- "$KLAB_CLUSTER" <<<"$clusters"; then
    echo "kind still lists $KLAB_CLUSTER; run klab_cleanup again." >&2; return 1
  fi
  rm -rf -- "$KLAB_DIR/cache" && rm -f -- "$KLAB_DIR/kubeconfig" "$KLAB_DIR/kind.yaml" &&
    if ! extra=$(find "$KLAB_DIR" -mindepth 1 -maxdepth 1 ! -name docker-id -print -quit) || [[ -n $extra ]]; then echo "Cluster is gone, but $KLAB_DIR holds files this lab did not create (${extra:-unreadable}); move them out and run the Cleanup block again." >&2; return 1; fi && rm -f -- "$KLAB_DIR/docker-id" && rmdir -- "$KLAB_DIR" || { printf '%s\n' "$recorded" > "$KLAB_DIR/docker-id"; false; } || return
  echo "Removed kind cluster $KLAB_CLUSTER and $KLAB_DIR."
  unset KLAB_CREATED KLAB_CLUSTER KLAB_DIR KLAB_DOCKER_ID KLAB_CP KLAB_WORKER klab_minor KLAB_JOIN KLAB_TOKEN \
    KLAB_SCHED KLAB_UID1 KLAB_UID2 KLAB_CID1 KLAB_CID2 KLAB_CID3 KLAB_DRILL_TOKEN KLAB_DRILL_JOIN
  unset -f klab klab_cp klab_worker klab_wait_pod klab_wait_scheduler_stop klab_apiserver_error klab_restore_apiserver
}
if ! klab_cleanup; then
  echo "klab_cleanup stopped before it finished; this shell keeps the run variables, so fix the reason above and run the Cleanup block again." >&2
  false
fi
```

Expected result: kind prints `Deleting cluster "cka-kubeadm-..."`, then the final line reads `Removed kind cluster cka-kubeadm-<suffix> and /tmp/cka-kubeadm.<suffix>.` There is no automatic EXIT cleanup, so interrupting the exercise leaves it available for inspection.

<details>
<summary>If Cleanup stops or you lose the shell</summary>

**Lesson advice.** If the run's directory holds files you saved, move those files out, leave the `docker-id` file in place, and retry Cleanup.

`failed to update kubeconfig` can occur when kind cannot read or lock the run's kubeconfig, for example after a failed export. kind treats a missing kubeconfig as empty. Before removing the run directory, Cleanup still requires a successful listing in which the cluster name is absent.

**Lesson advice.** For the failed kubeconfig case, remove this run's file and lock with `rm -f "$KLAB_DIR/kubeconfig" "$KLAB_DIR/kubeconfig.lock"`, then retry Cleanup.

**Lesson advice.** If the daemon differs, switch your Docker context or `DOCKER_HOST` back until `docker info --format '{{.ID}}'` prints the recorded ID. Retry Cleanup then.

**Lesson advice.** If you lose the Bash session, recover the `KLAB_DIR=...`, `KLAB_CLUSTER=...` and `KLAB_DOCKER_ID=...` values that Setup printed. If you lost the output, `ls -d /tmp/cka-kubeadm.*` lists possible run directories. The corresponding cluster name uses the directory suffix in lowercase. Read the original daemon ID with `KLAB_DOCKER_ID=$(<"$KLAB_DIR/docker-id")`. Leave a directory without that record alone. Check the current daemon and use `KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters` to find the cluster. Set `KLAB_CREATED=true` and retry Cleanup only for a directory and a cluster you know this run created.

</details>

---

## Sources

Each entry names what it backs. Kubernetes and kubeadm behaviour was checked on 2026-11-30 against the current kubernetes.io pages (which serve the Kubernetes 1.37 documentation), the v1.37.0 source tag, and the 1.35 to 1.37 changelogs; kind behaviour against the kind v0.33.0 tag and release notes; etcd behaviour against the etcd v3.7.0 tag; the etcd image contents against the `registry.k8s.io/etcd:3.7.0-0` image configuration. <!-- exam-version-literal: historical 1.35 1.37 -->

- [CKA Curriculum v1.37 (CNCF)](https://github.com/cncf/curriculum/blob/main/CKA_Curriculum_v1.37.pdf) — the infrastructure preparation, kubeadm cluster creation and cluster lifecycle competencies under Cluster Architecture, Installation and Configuration. <!-- exam-version-literal: example 1.37 -->
- [Installing kubeadm](https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/install-kubeadm/) — host requirements (unique hostname, MAC and product_uuid, required ports), swap handling with `failSwapOn` and `swapBehavior`, and the per-minor `pkgs.k8s.io` repositories with `apt-mark hold`.
- [Container Runtimes](https://kubernetes.io/docs/setup/production-environment/container-runtimes/) — IPv4 forwarding, the `systemd` cgroup driver recommended on cgroup v2, `SystemdCgroup = true` for containerd 2.x, and the kubelet reading the cgroup driver from runtimes that implement `RuntimeConfig`.
- [Creating a cluster with kubeadm](https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/create-cluster-kubeadm/) — the init, kubeconfig, CNI and join sequence, and the CA hash computation with `openssl`.
- [kubeadm init](https://kubernetes.io/docs/reference/setup-tools/kubeadm/kubeadm-init/) and [kubeadm init phase](https://kubernetes.io/docs/reference/setup-tools/kubeadm/kubeadm-init-phase/) — init flags, `--upload-certs` and the certificate key, and the phases; the phase order is `cmd/kubeadm/app/cmd/init.go` at [v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/cmd/init.go). <!-- exam-version-literal: example 1.37 -->
- [kubeadm configuration (v1beta4)](https://kubernetes.io/docs/reference/config-api/kubeadm-config.v1beta4/) and [kubeadm config](https://kubernetes.io/docs/reference/setup-tools/kubeadm/kubeadm-config/) — `ClusterConfiguration` fields including `certificateValidityPeriod`, `caCertificateValidityPeriod` and list-form `extraArgs`, `kubeadm config print`, `validate`, `migrate` and `images list`.
- [kubeadm config loading, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/util/config/common.go) and [kubeadm API scheme, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/apis/kubeadm/scheme/scheme.go) — `v1beta3` rejected with the "old API spec" error naming `kubeadm config migrate`, `v1beta4` the only accepted API, and `v1` experimental behind `--allow-experimental-api`. <!-- exam-version-literal: example 1.37 -->
- [kubeadm constants, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/constants/constants.go) and [v1beta4 defaults, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/apis/kubeadm/v1beta4/defaults.go) — `DefaultEtcdVersion = "3.7.0-0"` with no etcd map entry for 1.37 and the nearest-version fallback warning, CoreDNS `v1.14.6`, pause `3.10.2`, one-year leaf and ten-year CA validity, the two-hour `kubeadm-certs` lifetime, the `registry.k8s.io` image repository, and the control-plane version skew kubeadm accepts. [Bootstrap token defaults, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/apis/bootstraptoken/v1/defaults.go) — the 24-hour token TTL. <!-- exam-version-literal: example 1.37 -->
- [kubeadm feature gates, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/features/features.go) — `RootlessControlPlane` (alpha, deprecated) as the only kubeadm feature gate left; the [v1.36.0](https://github.com/kubernetes/kubernetes/blob/v1.36.0/cmd/kubeadm/app/features/features.go), [v1.35.0](https://github.com/kubernetes/kubernetes/blob/v1.35.0/cmd/kubeadm/app/features/features.go) and [v1.34.0](https://github.com/kubernetes/kubernetes/blob/v1.34.0/cmd/kubeadm/app/features/features.go) files show `NodeLocalCRISocket`, `ControlPlaneKubeletLocalMode` and `WaitForAllControlPlaneComponents` as GA before their removal. <!-- exam-version-literal: example 1.34 1.35 1.36 1.37 -->
- [kubeadm preflight checks, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/preflight/checks.go) — the `Swap` check returning a warning, the IPv4 forwarding check, and the `ContainerRuntimeVersion` warning that the fallback to the kubelet's `cgroupDriver` will be removed in 1.38. <!-- exam-version-literal: example 1.37 1.38 -->
- [kubeadm upgrade policy, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/upgrade/policy.go) — one minor version per upgrade and the refusal of a target newer than kubeadm itself. <!-- exam-version-literal: example 1.37 -->
- [kubeadm reset](https://kubernetes.io/docs/reference/setup-tools/kubeadm/kubeadm-reset/) and the [v1.37.0 reset command](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/cmd/reset.go) with its [cleanup-node phase](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/cmd/phases/reset/cleanupnode.go) — what reset removes (kubelet directory, containers, manifests, `pki`, kubeconfigs in `/etc/kubernetes`, the local etcd member) and its printed reminder about CNI configuration, network filtering rules and kubeconfig files. <!-- exam-version-literal: example 1.37 -->
- [kubeadm join](https://kubernetes.io/docs/reference/setup-tools/kubeadm/kubeadm-join/) and [kubeadm token](https://kubernetes.io/docs/reference/setup-tools/kubeadm/kubeadm-token/) — token-based discovery with `--discovery-token-ca-cert-hash`, `unsafeSkipCAVerification`, control-plane join with `--certificate-key`, and `token create --print-join-command`, `--ttl`, `list` and `delete`; the [v1.37.0 token command](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/cmd/token.go) prints the TOKEN, TTL, EXPIRES, USAGES, DESCRIPTION and EXTRA GROUPS columns and `bootstrap token "<id>" deleted`. <!-- exam-version-literal: example 1.37 -->
- [Creating Highly Available Clusters with kubeadm](https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/high-availability/) — the stable control-plane endpoint and uploading certificates for additional control-plane nodes.
- [Certificate Management with kubeadm](https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-certs/) — `check-expiration`, `renew`, renewal during upgrades, `--certificate-renewal=false`, the `admin.conf` and `super-admin.conf` split, kubelet client certificate rotation, and CA rotation as a manual procedure. The `check-expiration` table columns are in the [v1.37.0 certs command](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/cmd/certs.go); the certificate list and usages, including the client-only `etcd-healthcheck-client` and the server-and-client `etcd-server`, are in [`certlist.go`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/certs/certlist.go). <!-- exam-version-literal: example 1.37 -->
- [Upgrading kubeadm clusters](https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-upgrade/) — the repository switch, kubeadm first, `upgrade plan`, `apply` and `node`, the backups under `/etc/kubernetes/tmp`, and kubelet and kubectl after a drain.
- [Version Skew Policy](https://kubernetes.io/releases/version-skew-policy/) — kube-apiserver must not skip minor versions, and kubectl is supported within one minor of the API server, so 1.36 to 1.38 for the lab cluster. <!-- exam-version-literal: example 1.36 1.38 -->
- [Kubernetes v1.37 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.37.md) — kubeadm `v1beta3` removed and `v1` added as an experimental placeholder (#136016), the `NodeLocalCRISocket` gate removed (#138645), kube-proxy `mode` set to `iptables` when empty (#139777), the `ipvs` deprecation warning (#139067), and the default etcd version 3.7.0 (#140333). <!-- exam-version-literal: historical 1.37 -->
- [Kubernetes v1.36 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md) — `NodeLocalCRISocket` GA (#135742) and the `ControlPlaneKubeletLocalMode` gate removed (#135773). <!-- exam-version-literal: historical 1.36 -->
- [Kubernetes v1.35 changelog](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md) — kubeadm's `SystemVerification` preflight error on cgroup v1 for kubelet 1.35 and newer, `ControlPlaneKubeletLocalMode` GA, and the `WaitForAllControlPlaneComponents` gate removed (#134781). <!-- exam-version-literal: historical 1.35 -->
- [kubelet feature gates, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go) — `KubeletCgroupDriverFromCRI` and `NodeSwap` GA since 1.34. <!-- exam-version-literal: historical 1.34 --> <!-- exam-version-literal: example 1.37 -->
- [Swap memory management](https://kubernetes.io/docs/concepts/cluster-administration/swap-memory-management/) — `failSwapOn` and `swapBehavior`.
- [Static Pods](https://kubernetes.io/docs/tasks/configure-pod-container/static-pod/) — `staticPodPath`, mirror Pods that cannot be controlled through the API, and files starting with a dot being ignored.
- [Operating etcd clusters for Kubernetes](https://kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/) — snapshot save with TLS flags, and restore with `etcdutl`. That page still prefixes commands with `ETCDCTL_API=3`; the etcd v3.7.0 source below shows the variable is unused.
- [etcd v3.4 changelog](https://github.com/etcd-io/etcd/blob/main/CHANGELOG/CHANGELOG-3.4.md) — "Make `ETCDCTL_API=3 etcdctl` default". In etcd v3.7.0, [`pkg/flags/flag.go`](https://github.com/etcd-io/etcd/blob/v3.7.0/pkg/flags/flag.go) logs an unused `ETCDCTL_` variable as "unrecognized environment variable", [`etcdctl/ctlv3/command/snapshot_command.go`](https://github.com/etcd-io/etcd/blob/v3.7.0/etcdctl/ctlv3/command/snapshot_command.go) has only `snapshot save` and prints `Snapshot saved at <path>`, and [`etcdutl/etcdutl/snapshot_command.go`](https://github.com/etcd-io/etcd/blob/v3.7.0/etcdutl/etcdutl/snapshot_command.go) has `snapshot status` and `snapshot restore`, with the table columns in [`printer.go`](https://github.com/etcd-io/etcd/blob/v3.7.0/etcdutl/etcdutl/printer.go).
- [etcd disaster recovery](https://etcd.io/docs/v3.7/op-guide/recovery/) — restore creates a new logical cluster and must respect member identity and quorum.
- `registry.k8s.io/etcd:3.7.0-0` image configuration (read from the registry's manifest and config blob, linux/amd64) — the image adds `etcd`, `etcdctl` and `etcdutl` to `/usr/local/bin` on a distroless base with no shell.
- [etcd static Pod manifest, v1.37.0](https://github.com/kubernetes/kubernetes/blob/v1.37.0/cmd/kubeadm/app/phases/etcd/local.go) — the etcd Pod mounts the data directory and `/etc/kubernetes/pki/etcd`. <!-- exam-version-literal: example 1.37 -->
- [Safely Drain a Node](https://kubernetes.io/docs/tasks/administer-cluster/safely-drain-node/) and [kubectl drain](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_drain/) — eviction, PodDisruptionBudgets, `--ignore-daemonsets`, `--delete-emptydir-data`, `--force` and `--timeout`.
- [Node Status](https://kubernetes.io/docs/reference/node/node-status/) — `Ready` `Unknown` after the 50-second grace period and `SchedulingDisabled`.
- [kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) — the `kindest/node:v1.37.0` digest used by the lab (also in `docs/pins/kubernetes.yaml`) and "You *must* use the `@sha256` digest". kind's [kubeadm config template](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/kubeadm/config.go) uses `v1beta4` for Kubernetes 1.36 and newer, the pod subnet `10.244.0.0/16`, and `unsafeSkipCAVerification: true` for joins; its [fixed token](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/kubeadm/const.go) is `abcdef.0123456789abcdef`; its [init action](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/create/actions/kubeadminit/init.go) runs `kubeadm init --config=/kind/kubeadm.conf` and removes the control-plane taint only from single-node clusters; and its [base image](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/images/base/Dockerfile) installs no `openssl`. <!-- exam-version-literal: example 1.36 -->
- [Calico Kubernetes requirements](https://docs.tigera.io/calico/latest/getting-started/kubernetes/requirements), [Calico quickstart guide](https://docs.tigera.io/calico/latest/getting-started/kubernetes/quickstart), [flannel project documentation](https://github.com/flannel-io/flannel) and [Cilium quick installation](https://docs.cilium.io/en/stable/gettingstarted/k8s-install-default/) — the CNI install pointers; check the current release of the plugin you choose.

---

## Next Module

Continue to [Part 2: Workloads & Scheduling](/k8s/cka/part2-workloads-scheduling/) to learn how Kubernetes places and runs application workloads after the cluster foundation exists.

### Part 1 Module Index

Quick links for review:

| Module | Topic | Key Skills |
|--------|-------|------------|
| [1.1](../module-1.1-control-plane/) | Control Plane Deep-Dive | Component roles, troubleshooting, static pods |
| [1.2](../module-1.2-extension-interfaces/) | Extension Interfaces | CNI/CSI/CRI, crictl, plugin troubleshooting |
| [1.3](../module-1.3-helm/) | Helm | Install, upgrade, rollback, values |
| [1.4](../module-1.4-kustomize/) | Kustomize | Base/overlay, patches, `kubectl -k` |
| [1.5](../module-1.5-crds-operators/) | CRDs & Operators | Create CRDs, manage custom resources |
| [1.6](../module-1.6-rbac/) | RBAC | Roles, bindings, ServiceAccounts, `can-i` |
| [1.7](../module-1.7-kubeadm/) | kubeadm Basics | Init, join, certificates, etcd snapshots, upgrades, cordon, drain |
