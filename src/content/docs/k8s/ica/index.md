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
| **Allowed during the exam** | In the browser inside the exam desktop: [Istio documentation](https://istio.io/docs/), [Istio blog](https://istio.io/blog/), [Kubernetes documentation](https://kubernetes.io/docs/), and the links in a task's Quick Reference box. You may search these sites, but you must not open a search result that leads to another site |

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
7. **Learn your way around the Istio docs** — You can open them in the exam desktop's browser. Know where things are.

---

## Practice Environment Setup

You need Docker, [kind](https://kind.sigs.k8s.io/), `kubectl`, `curl` and `sha256sum`. **Open a new terminal for this practice and close it when you finish.** The settings below apply only to that terminal. The files stay in `~/ica-practice`, and the cluster has a name of its own, so your other clusters and your usual `kubectl` configuration stay as they are.

In each block, `&&` stops the rest when one command fails. If a block stops, read its last message before you go on.

**1. Download Istio 1.31,** the version that the exam runs. The build name is for Linux on x86-64. On another system, use `linux-arm64`, `osx-amd64` or `osx-arm64` from the [release page](https://github.com/istio/istio/releases/tag/1.31.6).

```bash
BUILD=istio-1.31.6-linux-amd64.tar.gz
URL=https://github.com/istio/istio/releases/download/1.31.6
mkdir ~/ica-practice && cd ~/ica-practice &&
  echo "ica-practice-$RANDOM" > cluster-name &&
  echo 'export KUBECONFIG="$HOME/ica-practice/kubeconfig"' > env.sh &&
  echo 'export PATH="$HOME/ica-practice/istio-1.31.6/bin:$PATH"' >> env.sh &&
  curl -fsSLO "$URL/$BUILD" &&
  curl -fsSLO "$URL/$BUILD.sha256" &&
  sha256sum -c "$BUILD.sha256" &&
  tar xzf "$BUILD" &&
  source ~/ica-practice/env.sh &&
  istioctl version --remote=false
```

The block ends with `istio-1.31.6-linux-amd64.tar.gz: OK` and `client version: 1.31.6`. If `mkdir` says that the directory exists, run the clean-up at the end of this section and start again. The clean-up refuses a directory that did not come from this page.

**2. Create the cluster.**

```bash
source ~/ica-practice/env.sh &&
  NAME=$(grep '^ica-practice-' ~/ica-practice/cluster-name) &&
  kind create cluster --name "$NAME" --config - <<EOF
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
source ~/ica-practice/env.sh &&
  istioctl install --set profile=demo -y &&
  kubectl label namespace default istio-injection=enabled &&
  kubectl apply -f ~/ica-practice/istio-1.31.6/samples/bookinfo/platform/kube/bookinfo.yaml &&
  kubectl wait --for=condition=Available deployment --all --timeout=300s
```

**4. Check the result.**

```bash
source ~/ica-practice/env.sh &&
  kubectl get pods &&
  istioctl analyze
```

Each Bookinfo Pod shows `2/2` under `READY`: the application and its Envoy sidecar. If a Pod shows `1/1`, it started before the namespace had its label, and `kubectl rollout restart deployment` creates it again. `istioctl analyze` reports no validation issues.

To continue in another terminal, run `source ~/ica-practice/env.sh` there first.

**Clean up.** This block deletes the cluster that you created here and, only if that worked, the directory. If it stops, for example because Docker is not running, fix the cause and run it again. After a complete clean-up, `grep` says that there is no such file, and nothing else happens.

```bash
NAME=$(grep '^ica-practice-' ~/ica-practice/cluster-name) &&
  kind delete cluster --name "$NAME" --kubeconfig ~/ica-practice/kubeconfig &&
  cd ~ &&
  rm -rf ~/ica-practice
```

Then close this terminal.

---

## Start Learning

Begin with [Module 1.1: Istio Installation & Architecture](module-1.1-istio-installation-architecture/) to understand how Istio works under the hood, then proceed through modules in order.

Good luck on your ICA journey!