---
revision_pending: false
title: "Module 0.2: Security Lab Setup"
slug: k8s/cks/part0-environment/module-0.2-security-lab
sidebar:
  order: 2
lab:
  id: cks-0.2-security-lab
  url: https://killercoda.com/kubedojo/scenario/cks-0.2-security-lab
  duration: "45-60 min"
  difficulty: advanced
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - Multiple tools to install
>
> **Time to Complete**: 45-60 minutes
>
> **Prerequisites**: Working Kubernetes cluster (from CKA), `kubectl` and Docker configured

---

## What You'll Be Able to Do

After completing this module, you will be able to:

1. **Deploy** a reproducible CKS security lab with audit logging, Trivy, Falco, kube-bench, kubesec, and vulnerable practice targets.
2. **Configure** Kubernetes {{exam-version cks}} nodes and API server settings for audit logging, AppArmor, and seccomp validation.
3. **Diagnose** security tool installation failures by comparing driver choice, node support, log output, and expected cluster state.
4. **Evaluate** lab findings from scanners, runtime alerts, and CIS checks to choose a safe remediation practice path.

---

## Why a Dedicated Security Lab Matters

Imagine you sit down for your first CKS practice drill. The task asks you to scan a container image, trace a Pod creation in the API audit log, harden a risky manifest, and explain a runtime alert under a two-hour clock. None of those tasks is mysterious when your lab is ready, yet every one stalls if the vulnerability database cannot download, the API server writes no audit log, or Falco crashes because its kernel driver cannot load. Building a reliable security lab separates learning Kubernetes security from debugging your study laptop.

Unlike CKA, where a generic cluster suffices, CKS tests how you gather security evidence across the whole lifecycle of a workload. That requires a small, disposable environment arranged in three distinct layers:

```text
┌─────────────────────────────────────────────────────────────┐
│              CKS SECURITY LAB                               │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │           Kubernetes Cluster                        │   │
│  │                                                     │   │
│  │  Observation Tools:                                 │   │
│  │  ┌─────────┐ ┌─────────┐ ┌───────────┐ ┌─────────┐ │   │
│  │  │ Trivy   │ │ kubesec │ │kube-bench │ │ Falco   │ │   │
│  │  │(images) │ │ (YAML)  │ │(CIS audit)│ │(runtime)│ │   │
│  │  └─────────┘ └─────────┘ └───────────┘ └─────────┘ │   │
│  │                                                     │   │
│  │  Cluster and Node Security Surfaces:                │   │
│  │  ┌─────────┐ ┌─────────┐ ┌───────────┐             │   │
│  │  │ Audit   │ │ AppArmor│ │ seccomp   │             │   │
│  │  │ Logging │ │ profiles│ │ profiles  │             │   │
│  │  └─────────┘ └─────────┘ └───────────┘             │   │
│  │                                                     │   │
│  │  Practice Targets (isolated namespace):             │   │
│  │  ┌─────────────────────────────────────────┐       │   │
│  │  │ Intentionally weak Pods for scanning,   │       │   │
│  │  │ admission testing, and hardening drills │       │   │
│  │  └─────────────────────────────────────────┘       │   │
│  │                                                     │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

Three design principles keep this lab useful across months of practice:

1. **Containment.** Intentionally privileged containers, root workloads, and weak images belong in a dedicated practice namespace inside a disposable local cluster—never in a shared development cluster or anywhere holding real credentials.
2. **Traceable evidence.** Think of the lab as an evidence factory. Every drill should produce one concrete artifact you can inspect: a scanner report, an audit JSON line, a CIS check result, a static score, or a runtime alert. When that artifact is missing, the missing signal tells you which layer is misconfigured.
3. **Reproducibility.** A lab that works once and slowly accumulates mystery tweaks teaches the wrong lessons. Keep cluster creation, policy manifests, and cleanup steps short enough that rebuilding from scratch takes under two minutes.

> **Stop and think**: Why is API audit logging disabled by default in Kubernetes? Before reading further, consider disk growth, high-volume watch traffic from controllers, and the risk of writing sensitive Secret or ConfigMap bodies into log files.

---

## Cluster Setup and API Audit Logging

Your first decision is the cluster substrate: `kind` or `kubeadm`. A [`kind`](https://kind.sigs.k8s.io/docs/user/configuration/) cluster runs Kubernetes nodes inside Docker containers, boots in under a minute, and is ideal for repeated scanner, manifest, and admission drills. A `kubeadm` cluster on Linux virtual machines takes longer to rebuild, but exposes host paths, systemd units, and static pod manifests exactly as the CKS exam does. Start with `kind` for rapid repetition, then repeat node-level drills on `kubeadm` before exam day.

### How Kubernetes Audit Logging Works

[Kubernetes auditing](https://kubernetes.io/docs/tasks/debug/debug-cluster/audit/) records a chronological JSON trail of requests handled by `kube-apiserver`. Every request moves through **stages**—`RequestReceived` (as soon as the handler sees it), `ResponseStarted` (for long-running watches), `ResponseComplete` (after the response body is sent), and `Panic` (if a panic occurs). Because logging both `RequestReceived` and `ResponseComplete` doubles event volume, most policies set `omitStages: [RequestReceived]`.

A policy object ([`audit.k8s.io/v1`](https://kubernetes.io/docs/reference/config-api/apiserver-audit.v1/)) evaluates rules from top to bottom and stops at the **first matching rule**, choosing one of four **levels**:

| Level | What Is Recorded | When to Use It |
|-------|------------------|----------------|
| `None` | Nothing | Suppress noisy controller traffic such as `system:kube-proxy` watches |
| `Metadata` | User, verb, timestamp, resource, namespace, status code—no bodies | Secrets and ConfigMaps (avoids leaking secret payloads into logs) and catch-all defaults |
| `Request` | Metadata plus the request body, without the response body | Pod creation or RBAC writes where you need the submitted spec |
| `RequestResponse` | Metadata, request body, and response body | Narrow forensic rules where you also need the API server's returned object |

To turn auditing on, `kube-apiserver` needs two things that must agree on exact paths: command-line flags (`--audit-policy-file`, `--audit-log-path`, plus rotation flags `--audit-log-maxage`, `--audit-log-maxbackup`, and `--audit-log-maxsize`) and mounted host paths so the container can read the policy file and write the log directory.

### Enabling Audit Logging in `kind`

In Kubernetes {{exam-version cks}} with `kind v0.33.0`, `kind` renders kubeadm configuration using [`kubeadm.k8s.io/v1beta4`](https://kubernetes.io/docs/reference/config-api/kubeadm-config.v1beta4/), where `apiServer.extraArgs` is a list of `{name, value}` items rather than the key-value map used before Kubernetes 1.31. <!-- exam-version-literal: historical 1.31 --> Because the API server runs inside the `kind` control-plane container, two layers of mounts must line up: `extraMounts` maps files from your workstation into the `kind` node container, and `extraVolumes` mounts those same node paths into the `kube-apiserver` static Pod.

First, write a compact `audit-policy.yaml` and create the host log directory:

```bash
mkdir -p audit-logs
cat <<'EOF' > audit-policy.yaml
apiVersion: audit.k8s.io/v1
kind: Policy
omitStages:
  - RequestReceived
rules:
  - level: Metadata
    resources:
      - group: ""
        resources: ["secrets", "configmaps"]
  - level: Request
    resources:
      - group: ""
        resources: ["pods"]
  - level: None
    users: ["system:kube-proxy"]
    verbs: ["watch"]
    resources:
      - group: ""
        resources: ["endpoints", "services"]
  - level: Metadata
EOF
```

Next, create `kind-cks.yaml` with `v1beta4` `extraArgs`, `extraVolumes`, and matching `extraMounts`, then launch the cluster:

```bash
cat <<'EOF' > kind-cks.yaml
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
nodes:
- role: control-plane
  kubeadmConfigPatches:
  - |
    apiVersion: kubeadm.k8s.io/v1beta4
    kind: ClusterConfiguration
    apiServer:
      extraArgs:
        - { name: audit-policy-file, value: /etc/kubernetes/audit-policy.yaml }
        - { name: audit-log-path, value: /var/log/kubernetes/audit.log }
        - { name: audit-log-maxage, value: "30" }
        - { name: audit-log-maxbackup, value: "3" }
        - { name: audit-log-maxsize, value: "100" }
      extraVolumes:
        - name: audit-policy
          hostPath: /etc/kubernetes/audit-policy.yaml
          mountPath: /etc/kubernetes/audit-policy.yaml
          readOnly: true
          pathType: File
        - name: audit-logs
          hostPath: /var/log/kubernetes
          mountPath: /var/log/kubernetes
          pathType: DirectoryOrCreate
  extraMounts:
    - { hostPath: ./audit-policy.yaml, containerPath: /etc/kubernetes/audit-policy.yaml, readOnly: true }
    - { hostPath: ./audit-logs, containerPath: /var/log/kubernetes }
EOF
```

Create the cluster with `kind create cluster --name cks-audit --config kind-cks.yaml` and immediately prove auditing works before installing any other tool: create a test Pod (`kubectl run audit-test --image=registry.k8s.io/pause:3.10`), search `audit-logs/audit.log` for `"verb":"create"` and `"audit-test"`, then delete the Pod. Because `kind` binds `./audit-logs` on your host to `/var/log/kubernetes` inside the node, you can read the JSON events right from your workstation.

### Enabling Audit Logging on a `kubeadm` Control Plane

On a `kubeadm` cluster (and on the CKS exam), `kube-apiserver` is a static Pod launched by `kubelet` from `/etc/kubernetes/manifests/kube-apiserver.yaml`. Prepare the host files first—create `/etc/kubernetes/audit-policy.yaml` and `sudo mkdir -p /var/log/kubernetes`—and only then add the flags, `volumeMounts`, and `volumes` to the manifest so `kubelet` never tries to mount a missing path:

```yaml
# Flags under spec.containers[0].command
- --audit-policy-file=/etc/kubernetes/audit-policy.yaml
- --audit-log-path=/var/log/kubernetes/audit.log
- --audit-log-maxage=30
- --audit-log-maxbackup=3
- --audit-log-maxsize=100

# Entries under spec.containers[0].volumeMounts
- name: audit-policy
  mountPath: /etc/kubernetes/audit-policy.yaml
  readOnly: true
- name: audit-logs
  mountPath: /var/log/kubernetes

# Entries under spec.volumes
- name: audit-policy
  hostPath:
    path: /etc/kubernetes/audit-policy.yaml
    type: File
- name: audit-logs
  hostPath:
    path: /var/log/kubernetes
    type: DirectoryOrCreate
```

> **Warning**: Back up `/etc/kubernetes/manifests/kube-apiserver.yaml` to a separate directory such as `/root/kube-apiserver.yaml.bak` before editing it. Never leave a `.bak` copy inside `/etc/kubernetes/manifests/` because `kubelet` treats every file there as a static Pod, and a YAML syntax mistake will take down the API server until you restore the valid manifest.

Always write down the exact resource name, namespace, and verb you just triggered before searching audit logs. On a busy control plane, controllers emit hundreds of metadata events per minute; searching for a known `verb` and `objectRef.name` turns raw JSON into verifiable evidence.

---

## Four Observation Tools as One Feedback Loop

Each security tool in the lab inspects a different stage of a workload's life. None replaces the others; together they answer where a weakness entered, where it should have been blocked, and where it was observed:

| Tool | Stage | What It Inspects | What It Cannot See |
|------|-------|------------------|--------------------|
| **Trivy** | Build / Registry | OS and language packages inside images, filesystems, and IaC manifests against CVE databases | Live container syscalls or admission policy enforcement |
| **kubesec** | Pre-deploy YAML | Static Pod/Deployment security risk fields (`privileged`, capabilities, `readOnlyRootFilesystem`, UID) | Runtime behavior, package CVEs, or mutating admission webhooks |
| **kube-bench** | Cluster Config | Control-plane flags, file permissions, etcd, and `kubelet` settings against the CIS Kubernetes Benchmark | Vulnerabilities inside application images or Pod runtime behavior |
| **Falco** | Runtime | Live Linux kernel system calls and Kubernetes metadata against behavioral rules | Unstarted manifests or dormant unexecuted CVEs in images |

### Trivy: Image and Manifest Vulnerability Scanning

[Trivy](https://trivy.dev/docs/latest/guide/) is the quickest tool to verify because it needs no cluster access to scan an image. It has two separate readiness conditions: the binary must run (`trivy --version`), and it must download its vulnerability database to inspect real image layers.

Install the CLI using the [official Trivy Debian/Ubuntu repository](https://trivy.dev/docs/latest/getting-started/installation/) (which uses the distribution-agnostic `generic` suite) or Homebrew on macOS, or run the official container image directly with Docker so your workstation stays untouched:

```bash
# Ubuntu / Debian (official generic APT repository)
sudo apt-get update && sudo apt-get install -y wget gnupg
wget -qO - https://aquasecurity.github.io/trivy-repo/deb/public.key | gpg --dearmor | sudo tee /usr/share/keyrings/trivy.gpg > /dev/null
echo "deb [signed-by=/usr/share/keyrings/trivy.gpg] https://aquasecurity.github.io/trivy-repo/deb generic main" | sudo tee /etc/apt/sources.list.d/trivy.list
sudo apt-get update && sudo apt-get install -y trivy

# macOS
brew install trivy

# Container invocation (no host install needed)
docker run --rm aquasec/trivy:0.77.0 image --severity HIGH,CRITICAL --no-progress nginx:1.30-alpine
```

Raw CVE counts are a misleading metric. A general-purpose Debian image may list dozens of low-severity advisories, while a smaller image can still ship one critical, exploitable flaw with an available patch. Build the habit of filtering by `--severity HIGH,CRITICAL`, checking whether a fixed version exists (`--ignore-unfixed`), and verifying whether the affected package is actually used by the workload before deciding to upgrade or swap base images. Trivy can also scan filesystems, Git repositories, and [Kubernetes manifests](https://trivy.dev/docs/latest/guide/target/kubernetes/).

### kubesec: Static Manifest Risk Scoring

[kubesec](https://github.com/controlplaneio/kubesec) scores Kubernetes YAML manifests statically before they reach the API server. Dangerous settings such as `privileged: true` subtract large negative points (`-30`), while hardening controls (`runAsNonRoot: true`, `readOnlyRootFilesystem: true`, `capabilities.drop: ["ALL"]`, `runAsUser` above `10000`) add positive points. Importantly, `kubesec scan` exits with status `2` whenever a manifest scores `0` or lower and exits `0` only on a positive score—making it immediately usable as a CI check.

The Docker image works identically across Linux and macOS (both amd64 and arm64) without downloading platform binaries:

```bash
# Scan a Pod manifest via Docker (exits 2 for score <= 0, exits 0 for score > 0)
docker run --rm -i kubesec/kubesec:v2.15.0 scan /dev/stdin <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: privileged-pod
spec:
  containers:
  - name: web
    image: nginx:1.30-alpine
    securityContext:
      privileged: true
EOF
```

Pre-built binaries for Linux and macOS (`amd64` and `arm64`) are published on the [kubesec v2.15.0 release page](https://github.com/controlplaneio/kubesec/releases/tag/v2.15.0). Treat kubesec as a training mirror rather than an enforcement boundary: it tells you a manifest is risky, while Pod Security Admission or an admission policy actually blocks it.

### kube-bench: CIS Kubernetes Benchmark Auditing

[kube-bench](https://github.com/aquasecurity/kube-bench) evaluates cluster components against the [CIS Kubernetes Benchmark](https://www.cisecurity.org/benchmark/kubernetes) (over 200 controls spanning the control plane, etcd, worker nodes, and policies) and marks each check `PASS`, `FAIL`, `WARN`, or `INFO`.

Run it inside any cluster as a pinned Kubernetes Job (`v0.17.0`), or download the binary directly onto a `kubeadm` Linux control-plane node when you need direct host inspection:

```bash
# Inside a cluster as a Job (pinned release v0.17.0)
kubectl apply -f https://raw.githubusercontent.com/aquasecurity/kube-bench/v0.17.0/job.yaml
kubectl wait --for=condition=complete job/kube-bench --timeout=180s
kubectl logs job/kube-bench | head -n 40
kubectl delete job kube-bench

# Directly on a kubeadm Linux amd64 control-plane node
curl -fsSLO https://github.com/aquasecurity/kube-bench/releases/download/v0.17.0/kube-bench_0.17.0_linux_amd64.tar.gz
tar -xzf kube-bench_0.17.0_linux_amd64.tar.gz
./kube-bench run --targets=master
```

Do not treat `kube-bench` output as a raw score to chase blindly. In `kind`, several host-path and control-plane checks differ from a standard `kubeadm` node because the cluster runs inside containers. On every `[FAIL]` item, practice reading the evidence chain: control ID, file or flag inspected, current value, expected value, and whether changing it applies to your environment.

### Falco: Runtime Threat Detection

[Falco](https://falco.org/docs/setup/kubernetes/)—originally released by Sysdig in [May 2016](https://sysdig.com/blog/sysdig-falco) and now a [CNCF Graduated project](https://www.cncf.io/projects/falco/)—watches Linux kernel system calls to detect suspicious behavior such as an interactive shell spawned inside a container or a process reading `/etc/shadow`.

Because Falco hooks into the node kernel, **driver compatibility** determines whether it starts cleanly. The official Helm chart defaults to `driver.kind=auto`, which prefers the modern CO-RE eBPF probe (`modern_ebpf`) bundled directly inside the Falco binary. On Linux kernels `5.8+` with BTF enabled (including Ubuntu 24.04 hosts and most modern VMs), `modern_ebpf` requires no kernel headers and no driver-loader init container. Only when a node kernel cannot run `modern_ebpf` should you fall back to the loadable kernel module (`kmod`), which requires matching kernel headers or a prebuilt module on the host ([Falco kernel event sources](https://falco.org/docs/concepts/event-sources/kernel/)).

```bash
# Install Falco via the official Helm chart
helm repo add falcosecurity https://falcosecurity.github.io/charts
helm repo update

# Default auto selection prefers modern_ebpf on Linux 5.8+ kernels with BTF
helm install falco falcosecurity/falco \
  --namespace falco \
  --create-namespace \
  --set driver.kind=auto \
  --set falcosidekick.enabled=true \
  --set falcosidekick.webui.enabled=true

# Verify Falco pods and driver initialization logs
kubectl get pods -n falco
kubectl logs -n falco -l app.kubernetes.io/name=falco
```

A Helm release can report `STATUS: deployed` while every Falco pod sits in `CrashLoopBackOff`. Always inspect `kubectl logs -n falco -l app.kubernetes.io/name=falco` and pod events first: if the logs report missing BTF, unsupported eBPF features, or missing kernel headers, tweaking unrelated Helm values will not help—you must switch `driver.kind` or run on a Linux node whose kernel supports the driver. Once Falco is running, trigger one harmless test event in your lab namespace (such as `kubectl exec` into a test pod to open `sh`) and confirm the alert names the pod, container, process, and rule.

---

## Node-Level Security Primitives: AppArmor and seccomp

Unlike RBAC or NetworkPolicies, **AppArmor** and **seccomp** are enforced by the Linux kernel and container runtime on the specific node where a Pod lands. The API server will gladly accept a Pod manifest that names a custom localhost profile even if that profile exists on zero nodes; the failure surfaces only when `kubelet` tries to start the container on the scheduled node.

### AppArmor

[AppArmor](https://kubernetes.io/docs/tutorials/security/apparmor/) attaches named mandatory-access-control profiles to processes to restrict file paths, capabilities, and network access. In Kubernetes {{exam-version cks}}, configure AppArmor with the stable `securityContext.appArmorProfile` field—it reached GA in Kubernetes v1.30 (with its feature gate locked and removed in v1.31), replacing the deprecated `container.apparmor.security.beta.kubernetes.io/<container>` annotation. <!-- exam-version-literal: historical 1.30 1.31 --> Valid `type` values are `RuntimeDefault`, `Localhost` (paired with `localhostProfile`), and `Unconfined`.

AppArmor is standard on Ubuntu/Debian-family Linux nodes (RHEL-family systems typically use SELinux instead). Remember that when running `kind` from macOS or Windows, the node kernel lives inside the `kind` container's Linux VM rather than your laptop OS—always inspect inside the node container:

```bash
# On kind: inspect inside the control-plane node container
docker exec kubedojo-cks02-control-plane cat /sys/module/apparmor/parameters/enabled
docker exec kubedojo-cks02-control-plane aa-status 2>/dev/null | head -n 20 || true

# On a kubeadm Linux node shell
cat /sys/module/apparmor/parameters/enabled   # Expected: Y
sudo aa-status
```

### seccomp

[seccomp](https://kubernetes.io/docs/tutorials/security/seccomp/) filters the Linux system calls a process may invoke. The native `securityContext.seccompProfile` field has been GA since Kubernetes v1.19, and cluster-wide `SeccompDefault` reached GA in v1.27. <!-- exam-version-literal: historical 1.19 1.27 --> Use `type: RuntimeDefault` as your everyday hardening baseline; use `type: Localhost` with `localhostProfile` when a drill asks you to load a custom JSON profile under the `kubelet` seccomp root directory (default `/var/lib/kubelet/seccomp/` on the target node).

To verify kernel seccomp support reliably inside both `kind` containers (which do not ship `/boot/config-*`) and full Linux nodes, check `/proc/self/status`:

```bash
# Works on both kind nodes and kubeadm Linux nodes (Seccomp: 0 or 2 means kernel support is present)
docker exec kubedojo-cks02-control-plane grep Seccomp /proc/self/status
docker exec kubedojo-cks02-control-plane ls -la /var/lib/kubelet/seccomp/ 2>/dev/null || true

# On a kubeadm Linux node, prepare the custom profile directory
sudo mkdir -p /var/lib/kubelet/seccomp/profiles
```

When a Pod referencing a custom AppArmor or seccomp profile fails during container creation, diagnose from the outside in: run `kubectl describe pod` to read the `kubelet` event and note the scheduled node (`Node:`), then inspect that exact node's loaded AppArmor profiles (`aa-status`) or `/var/lib/kubelet/seccomp/` directory. If a profile exists on only one node, pair it with a `nodeSelector` or distribute the profile to every worker before scheduling.

---

## Isolated Practice Targets and Lab Tradeoffs

Security scanners and admission controls are easiest to learn when they have known-bad targets to report on. Place all intentionally weak workloads inside a plainly named namespace such as `insecure-apps` so you never mistake a drill target for real application infrastructure.

> **Warning**: Never deploy privileged containers, root-running test Pods, or intentionally vulnerable images into a shared, cloud, or credential-bearing cluster. Keep them strictly inside a disposable local cluster, avoid exposing them with `NodePort` or `LoadBalancer` Services, and delete the namespace or cluster when your drill ends.

Four lightweight target archetypes cover the core CKS drills:

- **Privileged container (`privileged: true`)**: Triggers `kubesec` critical findings (`-30` points) and is blocked immediately by [Pod Security Admission](https://kubernetes.io/docs/concepts/security/pod-security-admission/) at both `baseline` and `restricted` levels.
- **Root user (`runAsUser: 0`)**: Teaches identity hardening and is blocked by the `restricted` [Pod Security Standard](https://kubernetes.io/docs/concepts/security/pod-security-standards/) (`runAsNonRoot: true`).
- **Unlimited resources (no `requests` or `limits`)**: Teaches how `LimitRange` and `ResourceQuota` protect cluster stability against noisy-neighbor denial of service.
- **Outdated or vulnerable image**: Gives Trivy real CVEs to triage by severity and fixed-version availability.

### Choosing `kind` vs. `kubeadm`

| Study Goal | Use `kind` When | Use `kubeadm` When | Watch Out For |
|------------|-----------------|--------------------|---------------|
| Audit logging | You want fast, repeatable policy drills with host-mounted logs | You want to practice editing `/etc/kubernetes/manifests/kube-apiserver.yaml` under exam conditions | In `kind` for Kubernetes {{exam-version cks}}, use `kubeadm.k8s.io/v1beta4` list-style `extraArgs` |
| Trivy and kubesec | You need quick image and YAML feedback loops | You are running the same tools alongside a longer-lived node lab | Chasing total CVE counts instead of filtering severity and fixability |
| kube-bench | You want fast practice reading `[PASS]` / `[FAIL]` / `[WARN]` output | You need realistic host-file and static-manifest CIS checks | Containerized jobs on `kind` report distribution differences that are not real misconfigurations |
| Falco | Your Linux host kernel is `5.8+` with BTF (`driver.kind=auto` or `modern_ebpf`) | You need realistic per-node syscall monitoring and kernel module fallback | `CrashLoopBackOff` usually means a driver/kernel mismatch, not a broken Helm chart |
| AppArmor and seccomp | Testing `RuntimeDefault` and Pod Security Admission enforcement | Loading custom `Localhost` profiles and debugging per-node placement | Profiles live on nodes, not in etcd—scheduling onto another node breaks them |

### Common Setup Pitfalls

| Symptom | Root Cause | Fix |
|---------|------------|-----|
| Audit log file is empty or missing | API server flags and mounted paths disagree, or a test Pod was created before `kube-apiserver` restarted | Verify `kube-apiserver` command flags and host mounts match, then create a fresh test Pod |
| `kind` rejects `kubeadmConfigPatches` | Using legacy `v1beta3` map syntax for `extraArgs` on Kubernetes {{exam-version cks}} | Set `apiVersion: kubeadm.k8s.io/v1beta4` and write `extraArgs` as `- name:` / `value:` entries |
| Falco pods enter `CrashLoopBackOff` | Selected driver (`modern_ebpf` or `kmod`) is unsupported by the host kernel or lacks headers | Read `kubectl logs -n falco -l app.kubernetes.io/name=falco`, switch `driver.kind`, or use a Linux `5.8+` host |
| `seccomp` localhost profile not found | Profile was saved under `/etc/seccomp/` instead of `/var/lib/kubelet/seccomp/` (or on the wrong node) | Move the JSON file under `/var/lib/kubelet/seccomp/` on the scheduled node and match `localhostProfile` |
| `/boot/config-$(uname -r)` missing in `kind` | Containerized `kind` nodes omit `/boot/config-*` | Check `grep Seccomp /proc/self/status` inside the node container instead |
| Stale insecure pods pollute later drills | Forgot to remove `insecure-apps` or delete the practice cluster | Delete `insecure-apps` after each drill or run Cleanup to destroy the disposable cluster |

---

## Quiz

Test whether you can route each lab failure to the right layer before running commands.

<details>
<summary>1. You run <code>trivy image nginx:latest</code> and see dozens of advisories. A teammate wants to switch every service to Alpine immediately. What should you check first?</summary>

Filter by severity (`HIGH,CRITICAL`), check whether fixed versions exist, and verify whether the vulnerable packages are actually reachable in your workload. Switching base images can shrink the package footprint, but Alpine, distroless, and slim images each carry compatibility tradeoffs—triage real risk first, then update deliberately and re-scan to prove the risk dropped.

</details>

<details>
<summary>2. You save a custom seccomp profile under <code>/etc/seccomp/profiles/audit.json</code>, reference it in a Pod, and container creation fails. Why?</summary>

`kubelet` resolves `localhostProfile` paths relative to its seccomp root directory (default `/var/lib/kubelet/seccomp/`) on the specific node where the Pod is scheduled. Move the file under `/var/lib/kubelet/seccomp/` on the target node and ensure the Pod schedules onto a node that has the file.

</details>

<details>
<summary>3. A reviewer sees an intentionally privileged Pod in your <code>insecure-apps</code> namespace and asks why it is there. How do you justify it safely?</summary>

Intentionally weak Pods are controlled targets that prove scanners (`kubesec`), admission controls (Pod Security Admission), and hardening steps actually catch real risks. They are safe only when isolated in a clearly named namespace inside a disposable local cluster with no real credentials, no external exposure, and cleanup built into every session.

</details>

<details>
<summary>4. Falco installs cleanly with Helm, but every Falco pod enters <code>CrashLoopBackOff</code> and logs mention unsupported eBPF features. What do you change?</summary>

Helm succeeded in creating the Kubernetes manifests, so the failure is at the node kernel layer, not the chart syntax. Inspect the Falco pod logs to confirm the kernel requirement, then either switch `driver.kind` (for example to `kmod` if matching kernel headers are available) or move the lab onto a Linux `5.8+` node with BTF support for `modern_ebpf`.

</details>

<details>
<summary>5. <code>kube-bench</code> reports several <code>[FAIL]</code> controls when run as a Job in a <code>kind</code> cluster. Should you immediately change every flagged setting?</summary>

No. Containerized `kind` nodes package control-plane files differently from a bare-metal or VM `kubeadm` cluster, so some failures reflect the lab substrate rather than an actionable misconfiguration. Pick one failed control, trace it to the exact flag or host file it checked, and decide whether it applies to your environment before editing anything.

</details>

<details>
<summary>6. Your audit policy file exists and <code>kube-apiserver</code> is running, yet no Pod creation events appear in your host log file. What do you verify next?</summary>

Verify three links in order: `kube-apiserver` actually has `--audit-policy-file` and `--audit-log-path` in its running flags, both paths are mounted from the host into the container (and on `kind`, mapped to your workstation via `extraMounts`), and a matching policy rule logs Pod `create` events above `None`. After fixing any mismatch, create a new Pod so you test the reloaded server.

</details>

<details>
<summary>7. <code>kubesec</code> flags a Pod with a score of <code>-30</code>, yet the Pod is already running in the cluster. What is the difference between what kubesec does and what prevents the Pod from running?</summary>

`kubesec` is a static analyzer—it scores YAML before deployment (and exits `2` on scores `<= 0` for CI gates), but it does not stop or evict running Pods. To prevent risky Pods from entering the cluster, pair static scanning with an enforcement layer such as Pod Security Admission (`restricted`) or a ValidatingAdmissionPolicy, then replace the running Pod with a hardened spec.

</details>

---

## Hands-On Exercise

Build and validate a disposable Kubernetes 1.37 security lab using plain `kind`, `kubectl`, and `docker` commands. <!-- exam-version-literal: example 1.37 --> Try each task before opening the **Solution**, then run **Check** to verify your result.

### Setup

You need Docker, `kind`, and `kubectl` installed locally. Run Setup in one terminal:

```bash
kind get clusters            # kubedojo-cks02 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-cks02.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-cks02 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

In another terminal, run the `export` line first.

### Task 1: Deploy Isolated Practice Targets

**Goal:** Create a clearly labeled `insecure-apps` namespace and deploy two intentionally weak `nginx:1.30-alpine` Pods: `unlimited-pod` (no resource limits) and `privileged-pod` (`privileged: true`).

<details>
<summary>Hint</summary>

Create and label the namespace with `kubectl create namespace` and `kubectl label namespace`, start `unlimited-pod` with `kubectl run`, and apply `privileged-pod` with `kubectl apply -n insecure-apps -f -`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl create namespace insecure-apps
kubectl label namespace insecure-apps lab=cks-0.2
kubectl run unlimited-pod -n insecure-apps --image=nginx:1.30-alpine
kubectl apply -n insecure-apps -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: { name: privileged-pod }
spec:
  containers:
  - { name: web, image: nginx:1.30-alpine, securityContext: { privileged: true } }
EOF
```

</details>

**Check:** Verify both targets are running and inspect their privilege and resource limit fields:

```bash
kubectl get pods -n insecure-apps
kubectl get pods -n insecure-apps -o custom-columns=NAME:.metadata.name,PRIV:.spec.containers[0].securityContext.privileged,LIMITS:.spec.containers[0].resources.limits
```

Expected output: both `privileged-pod` and `unlimited-pod` show `1/1 Running`; the custom columns show `PRIV=true` on `privileged-pod`, `PRIV=<none>` on `unlimited-pod`, and `LIMITS=<none>` on both. A wrong result leaves a Pod `Pending` or `ImagePullBackOff`, or shows `<none>` for `privileged-pod`'s `PRIV` column.

### Task 2: Scan an Image with Trivy

**Goal:** Run Trivy in a container to scan `nginx:1.30-alpine` for `HIGH` and `CRITICAL` vulnerabilities, proving both the scanner binary and vulnerability database download work.

<details>
<summary>Hint</summary>

Use `docker run --rm aquasec/trivy:0.77.0 image --severity HIGH,CRITICAL --no-progress nginx:1.30-alpine`.

</details>

<details>
<summary>Solution</summary>

```bash
docker run --rm aquasec/trivy:0.77.0 image --severity HIGH,CRITICAL --no-progress nginx:1.30-alpine
```

</details>

**Check:** Confirm the pinned scanner version matches your run:

```bash
docker run --rm aquasec/trivy:0.77.0 --version
```

Expected output: the scan prints the `nginx:1.30-alpine` target and a `Total:` summary line for `HIGH` and `CRITICAL` findings, and `--version` prints `Version: 0.77.0`. A wrong result exits with a database download or registry connection error instead of printing `Total:`.

### Task 3: Statically Analyze a Risky Manifest with kubesec

**Goal:** Pipe a privileged Pod manifest into `kubesec` via Docker and observe both the `-30` critical score and the non-zero exit status that static analysis returns.

<details>
<summary>Hint</summary>

Run `docker run --rm -i kubesec/kubesec:v2.15.0 scan /dev/stdin` with a heredoc Pod containing `privileged: true`.

</details>

<details>
<summary>Solution</summary>

```bash
docker run --rm -i kubesec/kubesec:v2.15.0 scan /dev/stdin <<'EOF'
apiVersion: v1
kind: Pod
metadata: { name: privileged-pod }
spec:
  containers:
  - { name: web, image: nginx:1.30-alpine, securityContext: { privileged: true } }
EOF
```

</details>

**Check:** Confirm the exit code immediately after running the scan:

```bash
echo "kubesec exit status: $?"
```

Expected output: the JSON report contains `"message": "Failed with a score of -30 points"` and a `"Privileged"` critical finding, and the check prints `kubesec exit status: 2`. A wrong result prints `exit status: 0` or a schema validation error, which means `privileged: true` was omitted or the YAML was malformed.

### Task 4: Run a CIS Benchmark Audit with kube-bench

**Goal:** Run the pinned `kube-bench` `v0.17.0` Job on your practice cluster, inspect the top CIS checks, and remove the finished Job.

<details>
<summary>Hint</summary>

Apply `https://raw.githubusercontent.com/aquasecurity/kube-bench/v0.17.0/job.yaml`, wait with `kubectl wait --for=condition=complete job/kube-bench`, read `kubectl logs job/kube-bench`, and delete the Job.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl apply -f https://raw.githubusercontent.com/aquasecurity/kube-bench/v0.17.0/job.yaml
kubectl wait --for=condition=complete job/kube-bench --timeout=180s
```

</details>

**Check:** Read the first 20 benchmark lines and clean up the Job:

```bash
kubectl logs job/kube-bench | grep -E '^\[(INFO|PASS|FAIL|WARN)\]' | head -n 20
kubectl delete job kube-bench
```

Expected output: `kubectl logs` displays CIS section `[INFO]` headers alongside `[PASS]`, `[FAIL]`, or `[WARN]` findings, and `kubectl delete` prints `job.batch "kube-bench" deleted`. A wrong result times out waiting for completion or prints no `[PASS]`/`[FAIL]` lines because the Job pod failed to schedule or pull its image.

### Task 5: Verify Node Primitives and API Server Audit Flags

**Goal:** Inspect the `kubedojo-cks02-control-plane` node for kernel AppArmor and seccomp support, and inspect the running `kube-apiserver` flags to confirm audit logging is not yet configured on a default cluster.

<details>
<summary>Hint</summary>

Use `docker exec kubedojo-cks02-control-plane` to read `/sys/module/apparmor/parameters/enabled` and `/proc/self/status`, and use `kubectl get pod -n kube-system -l component=kube-apiserver` with `jsonpath` to list the API server command flags.

</details>

<details>
<summary>Solution</summary>

```bash
docker exec kubedojo-cks02-control-plane cat /sys/module/apparmor/parameters/enabled
docker exec kubedojo-cks02-control-plane grep Seccomp /proc/self/status
kubectl get pod -n kube-system -l component=kube-apiserver -o jsonpath='{range .items[0].spec.containers[0].command[*]}{@}{"\n"}{end}'
```

</details>

**Check:** Confirm the static Pod manifest exists at the standard `kubeadm` path inside the control-plane node:

```bash
docker exec kubedojo-cks02-control-plane ls /etc/kubernetes/manifests/kube-apiserver.yaml
```

Expected output: on a Linux host with AppArmor enabled, the first command prints `Y` (on Docker Desktop for macOS/Windows or SELinux hosts, that sysfs file is absent, which confirms AppArmor drills need an AppArmor-enabled Linux node); `grep Seccomp` prints `Seccomp:` and `Seccomp_filters:`; the API server flag list omits `--audit-policy-file`; and `ls` prints `/etc/kubernetes/manifests/kube-apiserver.yaml`. A wrong result omits `Seccomp:` from `/proc/self/status` or reports no `kube-apiserver` pod.

### Challenge: Enforce Pod Security Admission and Harden the Pod

**Goal:** Turn static findings into cluster enforcement. Create a `hardened-apps` namespace enforcing the `restricted` Pod Security Standard, verify that a default `nginx:1.30-alpine` Pod is rejected at admission, and then deploy a `hardened-pod` running `registry.k8s.io/pause:3.10` that satisfies every `restricted` requirement plus `readOnlyRootFilesystem: true`.

<details>
<summary>Hint</summary>

Label `hardened-apps` with `pod-security.kubernetes.io/enforce=restricted`, test `kubectl run bad-pod -n hardened-apps --image=nginx:1.30-alpine` (expect a `Forbidden` error citing `violates PodSecurity`), then set `runAsNonRoot: true`, `runAsUser: 10001`, `seccompProfile.type: RuntimeDefault`, `allowPrivilegeEscalation: false`, `readOnlyRootFilesystem: true`, and `capabilities.drop: ["ALL"]` on `hardened-pod`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl create namespace hardened-apps
kubectl label namespace hardened-apps pod-security.kubernetes.io/enforce=restricted
kubectl run bad-pod -n hardened-apps --image=nginx:1.30-alpine
```

```bash
kubectl apply -n hardened-apps -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: { name: hardened-pod }
spec:
  securityContext: { runAsNonRoot: true, runAsUser: 10001, seccompProfile: { type: RuntimeDefault } }
  containers:
  - name: app
    image: registry.k8s.io/pause:3.10
    securityContext:
      allowPrivilegeEscalation: false
      readOnlyRootFilesystem: true
      capabilities: { drop: ["ALL"] }
EOF
```

</details>

**Check:** Confirm `hardened-pod` is running with its hardened security context active:

```bash
kubectl get pod hardened-pod -n hardened-apps
kubectl get pod hardened-pod -n hardened-apps -o jsonpath='{.spec.securityContext.runAsNonRoot} {.spec.securityContext.seccompProfile.type} {.spec.containers[0].securityContext.readOnlyRootFilesystem}{"\n"}'
```

Expected output: the `bad-pod` attempt fails with `violates PodSecurity "restricted:latest"`, while `hardened-pod` shows `1/1 Running` and prints `true RuntimeDefault true`. A wrong result either admits `bad-pod` (meaning the namespace label was missed or misspelled) or rejects `hardened-pod` for a missing `restricted` field.

### Cleanup

```bash
kind delete cluster --name kubedojo-cks02
rm -f "$HOME/kubedojo-cks02.yaml"
```

---

## Learner Check

> Host-mounted audit log (`kind` maps `/var/log/kubernetes` inside the node to `./audit-logs`)

Before moving on, explain why running `grep` against `./audit-logs/audit.log` on your workstation can show Pod creation events even though `kube-apiserver` runs inside a container inside a `kind` node. A solid answer connects all three layers: the `--audit-log-path=/var/log/kubernetes/audit.log` flag on `kube-apiserver`, the `extraVolumes` hostPath mount exposing the node's `/var/log/kubernetes` directory to the static Pod, and the `kind` `extraMounts` mapping that binds that node directory back to `./audit-logs` on your workstation.

---

## Sources

- [Kubernetes Auditing](https://kubernetes.io/docs/tasks/debug/debug-cluster/audit/)
- [Kubernetes Audit Policy API (`audit.k8s.io/v1`)](https://kubernetes.io/docs/reference/config-api/apiserver-audit.v1/)
- [kubeadm Configuration (`kubeadm.k8s.io/v1beta4`)](https://kubernetes.io/docs/reference/config-api/kubeadm-config.v1beta4/)
- [Kubernetes AppArmor Tutorial](https://kubernetes.io/docs/tutorials/security/apparmor/)
- [Kubernetes seccomp Tutorial](https://kubernetes.io/docs/tutorials/security/seccomp/)
- [Kubernetes Pod Security Standards](https://kubernetes.io/docs/concepts/security/pod-security-standards/)
- [Kubernetes Pod Security Admission](https://kubernetes.io/docs/concepts/security/pod-security-admission/)
- [kind Configuration Documentation](https://kind.sigs.k8s.io/docs/user/configuration/)
- [Trivy Documentation](https://trivy.dev/docs/latest/guide/)
- [Trivy Installation Guide](https://trivy.dev/docs/latest/getting-started/installation/)
- [Trivy Kubernetes Scanning](https://trivy.dev/docs/latest/guide/target/kubernetes/)
- [Falco Kubernetes Setup](https://falco.org/docs/setup/kubernetes/)
- [Falco Kernel Event Sources](https://falco.org/docs/concepts/event-sources/kernel/)
- [CNCF Falco Project](https://www.cncf.io/projects/falco/)
- [Sysdig Falco Release Announcement (May 2016)](https://sysdig.com/blog/sysdig-falco)
- [kube-bench Repository](https://github.com/aquasecurity/kube-bench)
- [kube-bench v0.17.0 Release](https://github.com/aquasecurity/kube-bench/releases/tag/v0.17.0)
- [kube-bench v0.17.0 Job Manifest](https://raw.githubusercontent.com/aquasecurity/kube-bench/v0.17.0/job.yaml)
- [CIS Kubernetes Benchmark](https://www.cisecurity.org/benchmark/kubernetes)
- [kubesec Repository](https://github.com/controlplaneio/kubesec)
- [kubesec v2.15.0 Release](https://github.com/controlplaneio/kubesec/releases/tag/v2.15.0)
- [Linux Foundation CKA/CKAD/CKS Exam FAQ](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks)

## Next Module

[Module 0.3: Security Tool Mastery](../module-0.3-security-tools/) - Deep dive into Trivy, Falco, and kube-bench usage.
