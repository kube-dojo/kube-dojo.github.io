---
title: "ICA - Istio Certified Associate"
sidebar:
  order: 0
  label: "ICA"
---
> **Performance-based exam** | 15-20 tasks in 120 minutes | Passing score: 68% | Valid for 2 years | $250 USD

## Overview

The ICA (Istio Certified Associate) validates your ability to install, configure, and operate Istio service mesh in Kubernetes environments. It's a **hands-on exam** — you'll configure real Istio resources on live clusters, not answer multiple-choice questions.

This track has four modules, and this page maps them to the four official domains. One topic is thin: the exam includes installing Istio in ambient mode, and only Module 1.1 covers it.

> **Why ICA matters**: Istio is the most widely deployed service mesh. As microservice architectures grow, service mesh skills become essential for traffic management, security (mTLS), and observability. ICA proves you can actually do the work, not just talk about it.

---

## Exam Details

| Aspect | Details |
|--------|---------|
| **Format** | Performance-based (hands-on), on the command line |
| **Questions** | 15-20 tasks |
| **Duration** | 120 minutes |
| **Passing Score** | 68% |
| **Validity** | 2 years |
| **Cost** | $250 USD (includes one retake) |
| **Istio Version** | 1.31 |
| **Kubernetes Version** | Not stated by the Linux Foundation. Istio 1.31 [supports Kubernetes 1.32 to 1.37](https://istio.io/latest/docs/releases/supported-releases/) |
| **Allowed during the exam** | [Istio documentation](https://istio.io/docs/), [Istio blog](https://istio.io/blog/), [Kubernetes documentation](https://kubernetes.io/docs/) |

Checked on 2026-12-23 against the [Linux Foundation ICA page](https://training.linuxfoundation.org/certification/istio-certified-associate-ica/), its [FAQ](https://docs.linuxfoundation.org/tc-docs/certification/frequently-asked-questions-ica), its [exam instructions](https://docs.linuxfoundation.org/tc-docs/certification/important-instructions-ica) and the [allowed resources](https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed). Check them again before you book.

### Three-Pass Strategy for ICA

Like CKA/CKS, the three-pass approach works well:

```
Pass 1 (0-40 min):  Quick wins — label namespaces, apply basic policies
Pass 2 (40-90 min): Medium tasks — VirtualService routing, DestinationRules
Pass 3 (90-120 min): Complex tasks — multi-step traffic management, debugging
```

> **Tip**: `istioctl` is your best friend. Unlike kubectl-only exams, ICA expects you to use `istioctl` for installation, diagnostics, and proxy inspection.

---

## Exam Domains

| Domain | Weight | Module |
|--------|--------|--------|
| Installation, Upgrade & Configuration | 20% | [Module 1.1: Istio Installation & Architecture](module-1.1-istio-installation-architecture/) |
| Traffic Management | 35% | [Module 1.2: Istio Traffic Management](module-1.2-istio-traffic-management/) |
| Securing Workloads | 25% | [Module 1.3: Istio Security & Troubleshooting](module-1.3-istio-security-troubleshooting/) |
| Troubleshooting | 20% | [Module 1.3: Istio Security & Troubleshooting](module-1.3-istio-security-troubleshooting/), with evidence from [Module 1.4: Istio Observability](module-1.4-istio-observability/) |

The official competencies in each domain:

- **Installation, Upgrade & Configuration:** install with `istioctl` or Helm, in sidecar or ambient mode; customize the installation; upgrade in place or with a canary.
- **Traffic Management:** ingress and egress traffic, routing inside the mesh, traffic policies with destination rules, traffic shifting, connections to external workloads and services, resilience features (circuit breaking, failover, outlier detection, timeouts, retries), and fault injection.
- **Securing Workloads:** authorization, authentication with mTLS and JWT, and TLS for edge traffic.
- **Troubleshooting:** configuration, the control plane, and the data plane.

Earlier versions of this page listed six domains, with Security at 15% and separate domains for Resilience and Observability. That list is wrong for the current exam. Resilience and fault injection belong to Traffic Management. Observability is not a domain, but metrics, logs and traces are how you find a fault.

---

## Learning Path

### Step 1: Prerequisites

Before starting ICA prep, ensure you have:

| Prerequisite | Where to Learn |
|-------------|----------------|
| Kubernetes Services & Networking | [CKA Part 3](../cka/part3-services-networking/) |
| Gateway API | [CKA Module 3.5](../cka/part3-services-networking/module-3.5-gateway-api/) |
| Service Mesh Concepts | [Platform Networking 5.2](../../platform/toolkits/infrastructure-networking/networking/module-5.2-service-mesh/) |
| TLS/mTLS Fundamentals | [Security Principles](../../platform/foundations/security-principles/) |

### Step 2: ICA Modules (This Track)

Follow these in order:

| # | Module | Domain | Time |
|---|--------|--------|------|
| 1 | [Module 1.1: Istio Installation & Architecture](module-1.1-istio-installation-architecture/) | Installation, Upgrade & Configuration (20%) | 50-60 min |
| 2 | [Module 1.2: Istio Traffic Management](module-1.2-istio-traffic-management/) | Traffic Management (35%) | 60-75 min |
| 3 | [Module 1.3: Istio Security & Troubleshooting](module-1.3-istio-security-troubleshooting/) | Securing Workloads (25%) + Troubleshooting (20%) | 70-90 min |
| 4 | [Module 1.4: Istio Observability](module-1.4-istio-observability/) | Supports Troubleshooting (20%) | 50-70 min |

### Step 3: Cross-Reference Modules

These existing KubeDojo modules cover ICA-relevant topics:

**Observability (deeper dives):**

| Module | Topic | Relevance |
|--------|-------|-----------|
| [Platform Observability Theory](../../platform/foundations/observability-theory/) | Metrics, logs, traces fundamentals | Background |
| [Platform Observability Tools](../../platform/toolkits/observability-intelligence/observability/) | Prometheus, Grafana, Jaeger | Direct — Istio integrates with all three |

**Service Mesh Foundations:**

| Module | Topic | Relevance |
|--------|-------|-----------|
| [Service Mesh](../../platform/toolkits/infrastructure-networking/networking/module-5.2-service-mesh/) | When to use service mesh, Istio vs Linkerd | Background |
| [Cilium](../../platform/toolkits/infrastructure-networking/networking/module-5.1-cilium/) | eBPF networking (alternative to sidecar mesh) | Contextual |

---

## ICA vs Other Certifications

| Aspect | ICA | CKA | CKS |
|--------|-----|-----|-----|
| Focus | Service mesh | Cluster admin | Cluster security |
| Tool | istioctl + kubectl | kubectl | kubectl + security tools |
| Resources | VirtualService, DestinationRule, etc. | Pods, Services, etc. | NetworkPolicy, RBAC, etc. |
| Overlap | Networking, TLS | Foundation for ICA | mTLS concepts overlap |
| Recommended Order | After CKA | First | After CKA |

---

## Exam Tips

1. **Know `istioctl` cold** — Installation, diagnostics, proxy inspection. This is not optional.
2. **Traffic Management is 35% of the exam** — Practice traffic splitting, fault injection, retries and egress with VirtualService, DestinationRule, Gateway and ServiceEntry until it's muscle memory.
3. **Label your namespaces** — In sidecar mode, `istio-injection=enabled` is fundamental. Miss it and nothing works.
4. **Security is 25% of the exam** — Know STRICT vs PERMISSIVE mTLS, JWT checks, AuthorizationPolicy and TLS at the gateway.
5. **Use `istioctl analyze`** — It catches misconfigurations faster than staring at YAML.
6. **Practice on the exam's Istio version** — The [setup below](#practice-environment-setup) installs 1.31 on kind.
7. **Learn your way around the Istio docs** — You can open them during the exam. Know where things are.

---

## Practice Environment Setup

You need Docker, [kind](https://kind.sigs.k8s.io/), `kubectl`, `curl` and `sha256sum`. The setup keeps its files in `~/ica-practice` and uses its own kind cluster and its own kubeconfig file, so your other clusters and your usual `kubectl` settings stay as they are.

**1. Download Istio 1.31,** the version that the exam runs. If `mkdir` says that the directory exists, stop and look inside it. If it is an older practice environment from this page, remove it with the clean-up at the end and start again. If it holds anything else, move your files first, because the clean-up deletes this directory. The build name is for Linux on x86-64. On another system, choose `linux-arm64`, `osx-amd64` or `osx-arm64` from the [release page](https://github.com/istio/istio/releases/tag/1.31.6).

```bash
mkdir ~/ica-practice
cd ~/ica-practice
BUILD=istio-1.31.6-linux-amd64.tar.gz
curl -fsSLO "https://github.com/istio/istio/releases/download/1.31.6/$BUILD"
curl -fsSLO "https://github.com/istio/istio/releases/download/1.31.6/$BUILD.sha256"
sha256sum -c "$BUILD.sha256"
tar xzf "$BUILD"
export PATH="$HOME/ica-practice/istio-1.31.6/bin:$PATH"
istioctl version --remote=false
```

`sha256sum` must say `OK`, and the last command prints `client version: 1.31.6`. Stop if either differs.

**2. Create the cluster.**

```bash
export KUBECONFIG="$HOME/ica-practice/kubeconfig"
kind create cluster --name ica-practice --config - <<EOF
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
nodes:
- role: control-plane
- role: worker
- role: worker
EOF
```

**3. Install Istio and a sample application.** The `demo` profile turns on many features for learning. It is not meant for production.

```bash
istioctl install --set profile=demo -y
kubectl label namespace default istio-injection=enabled
kubectl apply -f ~/ica-practice/istio-1.31.6/samples/bookinfo/platform/kube/bookinfo.yaml
kubectl wait --for=condition=Available deployment --all --timeout=300s
```

**4. Check the result.**

```bash
kubectl get pods
istioctl analyze
```

Each Bookinfo Pod shows `2/2` under `READY`: the application and its Envoy sidecar. If a Pod shows `1/1`, it started before the namespace had its label, and `kubectl rollout restart deployment` creates it again. `istioctl analyze` reports no validation issues.

When you come back in a new terminal, run the two `export` lines again.

**Clean up.** These commands remove only this cluster and this directory. You can run them again if they were interrupted.

```bash
kind delete cluster --name ica-practice
cd ~
rm -rf ~/ica-practice
unset KUBECONFIG
```

---

## Start Learning

Begin with [Module 1.1: Istio Installation & Architecture](module-1.1-istio-installation-architecture/) to understand how Istio works under the hood, then proceed through modules in order.

Good luck on your ICA journey!