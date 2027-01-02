---
revision_pending: false
title: "Module 0.1: CKAD Overview & Strategy"
slug: k8s/ckad/part0-environment/module-0.1-ckad-overview
sidebar:
  order: 1
lab:
  id: ckad-0.1-ckad-overview
  url: https://killercoda.com/kubedojo/scenario/ckad-0.1-ckad-overview
  duration: "30 min"
  difficulty: intermediate
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - Orientation, exam strategy, and practice workflow
>
> **Time to Complete**: 20-30 minutes
>
> **Prerequisites**: CKA curriculum completed (recommended) or Kubernetes fundamentals. For the local Kubernetes v1.37 kind image, have Bash, a running container provider such as Docker, kind v0.33.0 and `kubectl` v1.37 ready. <!-- exam-version-literal: example 1.37 -->

---

## Learning Outcomes

After completing this module, you will be able to:

- **Compare** CKAD and CKA responsibilities using exam domains, weights, and developer-facing resource patterns.
- **Design** a weighted study plan that prioritizes environment, configuration, security, deployment, networking, observability, and design-build practice.
- **Implement** a Kubernetes v1.37 practice environment with kind, kubectl dry-run manifests, Jobs, CronJobs, probes, and context checks. <!-- exam-version-literal: example 1.37 -->
- **Debug** exam workflow pitfalls involving context switching, task triage, probes, multi-container pods, logs, and cleanup.

## Why This Module Matters

Suppose you join a team that already runs Kubernetes clusters, yet every release still waits on a platform engineer to translate application needs into manifests. A developer asks for a background worker, a readiness check, a small Secret, and a rollback plan, then waits while someone else wires up Pods, Deployments, Services, Jobs, and configuration objects. The Certified Kubernetes Application Developer (CKAD) exam exists because that handoff is too slow for teams that expect application engineers to ship safely on Kubernetes without becoming full cluster administrators.

Think of a restaurant. CKA tests the restaurant manager who keeps the building open: nodes join, networking functions, storage attaches, and RBAC guards the kitchen. CKAD tests the chef who cooks the meal: packaging the application, attaching configuration, choosing the right workload object, signaling when the dish is ready to serve, and diagnosing why an order failed. Both roles work inside the same cluster, yet the exam pressure lands in different places.

This module gives you the map before you start the drills. You will compare CKAD against CKA, turn the official domain weights into a study plan, learn how the exam desktop and local practice workflow work, apply a three-pass pacing strategy, and prove your baseline developer workflow on a disposable practice cluster.

## CKAD vs. CKA: Same Cluster, Different Job

The quickest way to misprepare for CKAD is to treat it as a smaller CKA. Both exams share the same control plane, the same `kubectl` client, and many of the same object kinds—Pods, Deployments, Services, ConfigMaps, Secrets, PersistentVolumeClaims, NetworkPolicies, Helm, Kustomize, and RBAC. The difference is the task you are asked to solve. A CKA prompt begins from cluster operations ("repair this node, storage class, or control-plane component"); a CKAD prompt begins from application intent ("make this web app expose port 8080, fail readiness until `/ready` responds, and read its configuration from a ConfigMap").

The [Linux Foundation CKA/CKAD/CKS FAQ](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks) and [Important Instructions for CKA and CKAD](https://docs.linuxfoundation.org/tc-docs/certification/tips-cka-and-ckad) publish the exam structure for both certifications:

| Aspect | CKA | CKAD |
|--------|-----|------|
| **Focus** | Cluster administration | Application delivery |
| **Exam duration** | 2 hours | 2 hours |
| **Passing score** | 66% | 66% |
| **Format** | 15–20 performance-based tasks | 15–20 performance-based tasks |
| **Task access** | SSH from `base` to each task's designated host | SSH from `base` to each task's designated host |
| **Kubernetes version** | v{{exam-version cka}} | v{{exam-version ckad}} |

If you recently completed CKA, do not spend your first week relearning what a Pod is or how a Deployment manages ReplicaSets. Treat shared fundamentals as prerequisite muscles and focus on where CKAD goes deeper: shaping container workloads, wiring configuration and security boundaries, exposing ports, checking health, and debugging failing applications.

> **Pause and predict**: Before reading the table below, name three Kubernetes topics you expect CKAD to emphasize more heavily than CKA, then compare your list with the official developer topics.

| Topic | CKA Coverage | CKAD Coverage |
|-------|--------------|---------------|
| **Multi-container Pods** | Mentioned | Deep focus ([init containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/init-containers/), [sidecar containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/), shared volumes) |
| **Probes** | Basic | Detailed ([liveness, readiness, startup](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/)) |
| **Jobs and CronJobs** | Covered | Developer focus ([finite](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/job/) and [scheduled](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/) work) |
| **Container images** | Not a focus | Define, build, and modify OCI container images |
| **API deprecations** | Not a focus | Identify deprecated or removed API versions |
| **Deployment strategies** | Rolling updates | Rolling updates, rollbacks, blue/green, canary, Helm, Kustomize |
| **Debugging** | Cluster and node view | Application, container, probe, and Service view |

One habit pays off immediately: organize your study notes by **developer task** rather than by object kind. Group commands under "run finite work," "inject configuration," "gate traffic on readiness," "share files between containers," and "expose an app." Kubernetes objects are the vocabulary; application outcomes are the sentences you write under time pressure.

## Exam Domains and Your Study Plan

The [official CNCF CKAD curriculum](https://github.com/cncf/curriculum/blob/main/ckad/README.md) ([PDF](https://github.com/cncf/curriculum/blob/main/CKAD_Curriculum.pdf)) divides the exam into five weighted domains. Use those weights to budget your study hours so familiar topics do not crowd out the largest section.

```text
┌──────────────────────────────────────────────────────────────────┐
│                    CKAD Exam Breakdown                           │
├──────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ Application Environment, Configuration & Security   25%  │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                  │
│  ┌────────────────────────────┐ ┌───────────────────────────┐   │
│  │ Application Design & Build │ │ Application Deployment    │   │
│  │            20%             │ │           20%             │   │
│  └────────────────────────────┘ └───────────────────────────┘   │
│                                                                  │
│  ┌────────────────────────────┐ ┌───────────────────────────┐   │
│  │ Services & Networking      │ │ Observability/Maintenance │   │
│  │            20%             │ │           15%             │   │
│  └────────────────────────────┘ └───────────────────────────┘   │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘
```

| Domain | Weight | Official Competencies | Evidence You Are Ready |
|--------|--------|-----------------------|------------------------|
| **Application Environment, Configuration and Security** | 25% | CRDs/Operators, authentication/authorization/admission control, requests/limits/quotas, ConfigMaps, Secrets, ServiceAccounts, SecurityContexts and capabilities | You can inject configuration, assign least-privilege identity and security settings, constrain resources, and discover custom resources without cluster-admin assumptions. |
| **Application Design and Build** | 20% | Container images, workload selection (Deployment, DaemonSet, Job, CronJob), multi-container Pod patterns, persistent and ephemeral volumes | You can pick the right workload kind from a scenario and generate a clean starter manifest quickly. |
| **Application Deployment** | 20% | Deployment strategies (blue/green, canary), Deployments and rolling updates, Helm, Kustomize | You can roll out, inspect, and roll back an application or adjust a Helm/Kustomize release without losing track of selectors. |
| **Services and Networking** | 20% | NetworkPolicies, Services and traffic troubleshooting, Ingress rules | You can prove which Pods receive traffic, fix broken selectors or ports, and verify allowed versus blocked traffic. |
| **Application Observability and Maintenance** | 15% | API deprecations, probes and health checks, built-in CLI monitoring, container logs, debugging | You can tell whether a failure is scheduling, image/startup, readiness, liveness, or Service routing—and prove it with events and logs. |

Do not split study time evenly across five rows. Observability and Maintenance is only 15% by weight, yet it protects points across every other domain whenever a manifest applies cleanly but the app misbehaves. Environment, Configuration and Security is the largest single domain at 25% and deserves the largest dedicated block.

A practical four-block study plan over two weeks balances domain weight against personal weak spots:

1. **Block 1 — Baseline fluency:** Confirm fast creation and inspection of Pods, Deployments, Services, ConfigMaps, Secrets, and namespaces.
2. **Block 2 — Largest domain (25%):** Drill ConfigMaps, Secrets, resource requests and limits, ServiceAccounts, SecurityContexts, and discovering CRDs.
3. **Block 3 — Developer differentiators:** Practice Jobs, CronJobs, probes, init and sidecar containers, container images, Helm, Kustomize, and debugging.
4. **Block 4 — Timed mixed drills:** Combine multiple domains under a timer, practice skipping slow tasks for a later pass, and log every mistake by cause.

## Exam Environment and Practice Workflow

### Your computer and the exam desktop

Before exam day, run the [PSI Online Proctoring System Check](https://syscheck.bridge.psiexams.com/) on the exact machine you will use. The [Linux Foundation Important Instructions for CKA and CKAD](https://docs.linuxfoundation.org/tc-docs/certification/tips-cka-and-ckad) require one active monitor (dual monitors are not supported), a movable webcam, a microphone, a reliable internet connection, and local privileges to install the PSI Secure Browser and close other applications. Virtual machines are not permitted for taking the exam. Leave your local kind cluster and editors closed.

Inside the exam, the [Performance-Based ExamUI guide](https://docs.linuxfoundation.org/tc-docs/certification/lf-handbook2/exam-user-interface/examui-performance-based-exams) describes a remote Linux desktop with Firefox, a terminal emulator (`Ctrl+Shift+C` to copy, `Ctrl+Shift+V` to paste), and VSCodium (including its integrated terminal; installing extensions is prohibited).

Every task follows one host-isolation loop documented in [Important Instructions: CKA and CKAD](https://docs.linuxfoundation.org/tc-docs/certification/tips-cka-and-ckad):

1. You start on `base`. That host does **not** have the exam toolkit installed.
2. Run the SSH command in the task's infobox (`ssh <nodename>`) to connect to that task's designated host. Switching a local `kubectl` context on `base` cannot replace SSHing to the task host.
3. Complete and verify the task on that host. Each SSH host provides `kubectl` with the `k` alias and Bash completion, `yq`, `curl`, `wget`, `man`, and elevated privileges via `sudo -i`. Check any context or namespace instructions given in the task before applying changes.
4. Run `exit` to return to `base` before connecting to the next task's host. Nested SSH is not supported.

In Firefox inside the exam desktop, use only the [allowed CKAD resources](https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed#certified-kubernetes-administrator-cka-and-certified-kubernetes-application-developer-ckad): [Kubernetes documentation](https://kubernetes.io/docs), the [Kubernetes blog](https://kubernetes.io/blog/), [Helm documentation](https://helm.sh/docs), and task-specific Quick Reference links. Searching inside `kubernetes.io/docs` is allowed, but opening external search results is not. (Gateway API documentation is listed for CKA only.)

### Local practice

The CKAD exam currently runs Kubernetes v{{exam-version ckad}}, as published on the [Linux Foundation FAQ](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks#what-application-version-is-running-in-the-exam-environment) and [CKAD product page](https://training.linuxfoundation.org/certification/certified-kubernetes-application-developer-ckad/). Recheck the FAQ before your exam date.

For local practice, install a [kind container provider](https://kind.sigs.k8s.io/docs/user/quick-start/) such as Docker, [kind v0.33.0](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), and a `kubectl` client matching Kubernetes v1.37. <!-- exam-version-literal: example 1.37 --> The [Hands-On Exercise Setup](#setup) below creates a single-node `kubedojo-ckad01` cluster pinned to the kind v0.33.0 Kubernetes v1.37 node image and points `KUBECONFIG` at its own file so your default `~/.kube/config` is never modified. <!-- exam-version-literal: example 1.37 -->

### Developer command habits

Speed on CKAD comes from matching the creation method to the shape of the task, using full `kubectl` commands while you learn so every block works reliably in scripts and plain shells:

- **Imperative creation** fits simple Pods, Deployments, Services, Jobs, CronJobs, ConfigMaps, and Secrets when every required field is a standard flag.
- **Dry-run generation (`--dry-run=client -o yaml`)** fits tasks that add probes, volumes, environment references, SecurityContexts, or extra containers. Generate the valid skeleton, inspect it, edit only the fields the prompt adds, and apply.
- **Direct YAML** is only for resources that `kubectl create` does not scaffold cleanly, such as NetworkPolicies or custom resources.

Predict what a generated manifest contains before you open it. `kubectl run app --image=nginx:1.30 --dry-run=client -o yaml` gives you `apiVersion`, `kind`, `metadata`, and one container—nothing else. It will not add probes, volumes, labels beyond `run=app`, or security settings unless you write them.

Four Kubernetes building blocks show up repeatedly across CKAD tasks:

1. **Match workload kind to lifecycle.** Use a [Deployment](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/) for long-running replicated services, a [Job](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/job/) for work that runs to completion, and a [CronJob](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/) for recurring finite work. When creating a Job or CronJob imperatively, place `--` between `kubectl` flags and the container command.
2. **Choose the right multi-container pattern.** Use an [init container](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/init-containers/) for setup that must finish before the main container starts (downloading config, waiting for a dependency, rendering files into a shared volume). Use a native [sidecar container](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/)—an entry in `initContainers` with `restartPolicy: Always`, stable since Kubernetes 1.33—for helper processes such as log shippers or local proxies that must start before the main container, run beside it, and shut down after it. <!-- exam-version-literal: historical 1.33 -->
3. **Connect each probe type to its failure mode.** In Kubernetes [probe configuration](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/), a **startupProbe** protects a slow-starting process so liveness checks do not restart it during boot; a **readinessProbe** removes the Pod from Service endpoints while it cannot serve traffic; a **livenessProbe** restarts a container whose process has wedged. Memorize one minimal HTTP probe block:

```yaml
readinessProbe:
  httpGet:
    path: /healthz
    port: 8080
  initialDelaySeconds: 5
  periodSeconds: 10
```

4. **Verify the full Service traffic path.** A [Service](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/) object existing does not prove traffic reaches your app. Compare `spec.selector` with Pod labels in the same namespace, inspect the Service's [EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/) (`kubectl get endpointslices -l kubernetes.io/service-name=<name> -o yaml`), and test from an in-cluster Pod (for example, `kubectl run test --image=busybox:1.36 --rm -it --restart=Never -- wget -qO- http://<service>` in an interactive terminal). Watch for a subtle trap in Kubernetes v1.37: when a Service specifies a [numeric `targetPort`](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/utils.go#L404-L405), the EndpointSlice controller records that number without probing whether the container listens there, and it [computes `conditions.ready` from Pod readiness](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/utils.go#L38-L48) separately. <!-- exam-version-literal: example 1.37 --> A wrong numeric `targetPort` therefore leaves endpoints `Ready: true` while connections fail with `Connection refused`.

## Three-Pass Exam Strategy

CKAD is a time-allocation test as much as a Kubernetes test. Every task carries points, yet tasks have very different risk profiles: an imperative Deployment and Service take two minutes, while a multi-container debugging puzzle with a subtle YAML mistake can drain fifteen. Sequencing your work in three passes protects high-certainty points first.

```text
┌─────────────────────────────────────────────────────────────────┐
│                    CKAD Three-Pass Method                       │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Pass 1: Quick Wins (40-50 min)                                │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ • Create Pod, Deployment, Service (imperative)          │   │
│  │ • Add labels or annotations                             │   │
│  │ • Expose a Deployment                                   │   │
│  │ • Simple ConfigMap or Secret creation                   │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
│  Pass 2: Medium Tasks (40-50 min)                              │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ • Add probes to Pods or Deployments                     │   │
│  │ • Create multi-container Pods                           │   │
│  │ • Jobs and CronJobs                                     │   │
│  │ • NetworkPolicies                                       │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
│  Pass 3: Complex Tasks (20-30 min)                             │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ • Debugging failing applications                        │   │
│  │ • Complex multi-container patterns                      │   │
│  │ • Helm charts with value overrides                      │   │
│  │ • Multi-symptom troubleshooting                         │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

- **Pass 1** harvests low-risk points and warms you up on the exam desktop (copy-paste, SSH workflow, documentation search) while the tasks are straightforward.
- **Pass 2** handles familiar tasks that require YAML editing and exact field names (probes, Jobs, CronJobs, init/sidecar containers, NetworkPolicies).
- **Pass 3** reserves remaining time for ambiguous debugging, multi-object troubleshooting, or unfamiliar chart/overlay tasks. Flagging a slow task in Pass 1 is not giving up; it is preventing one hard question from costing three easy ones.

> **Stop and think**: Classify these five tasks before continuing: creating a NetworkPolicy, running an `nginx` Pod, adding an init container with a shared volume, exposing a Deployment, and diagnosing why a multi-container Pod fails readiness. Which belong in Pass 1, Pass 2, and Pass 3?

### Turning a prompt into evidence

Treat every task as a short checklist of claims you must prove against live cluster state:

1. **Check location first.** On the exam, SSH into the task's designated host, confirm the context if directed, and either set the task namespace on the current context (`kubectl config set-context --current --namespace=<ns>`) or pass `-n <ns>` explicitly on every command. A flawless manifest in the wrong namespace scores zero.
2. **Choose the smallest reliable creation path.** Use imperative commands for plain objects and `--dry-run=client -o yaml` when editing fields.
3. **Read the exact verb.** "Create a ConfigMap" and "configure the Deployment to consume a ConfigMap" are different deliverables—if the app must consume it, verify `printenv` or the mounted file inside the running container, not only `kubectl get configmap`.
4. **Verify relationships before moving on.** Confirm rollout convergence (`kubectl rollout status`), Pod readiness (`kubectl get pods`), EndpointSlice addresses and ports, and actual responses from inside the cluster. If a cross-namespace call fails with a DNS error, test the fully qualified name (`<service>.<namespace>.svc.cluster.local`) before blaming the app.
5. **Log delays during practice.** After a timed drill, label every slow step—command recall, YAML editing, namespace error, selector mismatch, or probe syntax—and make that category your next drill.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Studying CKA admin topics first | Cluster-ops habits feel familiar even though CKAD grades application delivery | Review shared basics briefly, then focus on configuration, probes, Jobs, multi-container Pods, Services, and app debugging. |
| Creating objects in the wrong namespace | Context namespaces persist across commands, and API creation still succeeds in `default` | Verify context and namespace before applying, and run your verification command against that exact namespace. |
| Stopping after `kubectl apply` succeeds | A valid API response does not prove Pods are Ready, ConfigMaps are consumed, or traffic flows | Always follow creation with live state checks (`get`, `describe`, `logs`, EndpointSlices, or an in-cluster request). |
| Confusing probe responsibilities | Setting a long liveness delay looks easier than separating startup, readiness, and liveness | Use `startupProbe` for slow boot, `readinessProbe` to gate traffic, and `livenessProbe` only to restart wedged containers. |
| Using a Deployment for finite or scheduled work | Deployments are the most familiar workload kind | Reach for a `Job` for one-off work and a `CronJob` for scheduled work, keeping the command after `--`. |
| Treating a Service as working because it exists | A Service with a mismatched selector has no endpoints, and a wrong numeric `targetPort` still shows ready endpoints | Inspect `spec.selector`, Pod labels, EndpointSlices (`ports` and `conditions.ready`), and test from an in-cluster Pod. |
| Practicing objects in isolation | Standalone notes hide how labels, selectors, ConfigMaps, probes, and DNS interact | Run mixed scenarios that link at least two objects together and verify the connection between them. |

## Quiz

<details>
<summary>Question 1: You passed CKA last month and have ten study evenings before CKAD. You are fast with Pods, Deployments, and Services, but slow with ConfigMaps, Secrets, probes, Jobs, and CronJobs. How should you structure your study plan?</summary>

Prioritize your weak developer-facing areas using the official domain weights. Application Environment, Configuration and Security is the largest domain at 25%, so dedicate your largest block to ConfigMaps, Secrets, resource requests and limits, ServiceAccounts, and SecurityContexts. Put Jobs, CronJobs, probes, and multi-container patterns next because they are core CKAD differentiators. Keep one or two short mixed sessions so Pods, Deployments, and Services stay sharp without consuming the schedule.
</details>

<details>
<summary>Question 2: During a timed mock, you start with a multi-container Pod requiring an init container, a shared volume, a probe, and log verification. After ten minutes it still fails. What should you do next?</summary>

Flag the task and move on unless the fix is immediately obvious. Multi-field debugging tasks belong in Pass 3. Fighting one stubborn task early costs simple Pass 1 points from Deployments, Services, ConfigMaps, and Jobs. Return after harvesting quick wins, then debug methodically with `kubectl describe`, container statuses, and `kubectl logs -c`.
</details>

<details>
<summary>Question 3: A Service named <code>orders</code> exists and its Deployment Pods are <code>Running</code>, yet an in-cluster test Pod cannot reach <code>http://orders</code>. What do you check before changing the application image, and why can endpoints still look ready when connections fail?</summary>

First compare the Service `spec.selector` with Pod labels in the same namespace and inspect the Service's EndpointSlices (`kubectl get endpointslices -l kubernetes.io/service-name=orders -o yaml`). If there are no addresses, fix the selector or Pod labels. If addresses have `conditions.ready: false`, check Pod readiness probes and termination state. If addresses have `conditions.ready: true`, check the slice's `ports[].port` against the port the container actually listens on: for a numeric `targetPort`, the EndpointSlice controller records the configured number without checking whether anything listens there, while computing readiness from Pod status separately.
</details>

<details>
<summary>Question 4: A task asks for a cleanup command to run every hour and print the current date. Why is a Deployment the wrong choice?</summary>

A Deployment maintains long-running replicated Pods, whereas the requirement describes scheduled finite work. Use a `CronJob`, which creates a `Job` on each schedule tick and runs each container to completion. Choosing the right workload primitive for the lifecycle is directly tested in Application Design and Build.
</details>

<details>
<summary>Question 5: You apply a manifest and receive <code>pod/api created</code>, yet <code>kubectl get pods -n billing</code> shows nothing. What caused this, and how do you prevent it?</summary>

The Pod was created in whichever namespace the current context pointed to (often `default`) instead of `billing`. A successful `kubectl apply` only proves the API server accepted the object somewhere. Prevent this by checking your host, context, and namespace before creating resources—either passing `-n billing` explicitly or setting the context namespace deliberately—and verifying in `billing` immediately afterward.
</details>

<details>
<summary>Question 6: After you add a <code>livenessProbe</code>, a slow-starting application enters <code>CrashLoopBackOff</code> even though it works fine when given 45 seconds to boot. Which probe should you add?</summary>

Add a `startupProbe` with enough `failureThreshold * periodSeconds` to cover the worst-case startup time. Kubernetes holds liveness and readiness probes until the startup probe succeeds, letting `livenessProbe` stay tight for post-startup hangs without killing a slow boot.
</details>

<details>
<summary>Question 7: A teammate says CKAD should be trivial after CKA because both use Pods, Services, ConfigMaps, Secrets, and NetworkPolicies. What does that miss?</summary>

Shared object names do not mean shared tasks. CKA tests whether you can operate and repair the cluster; CKAD tests whether you can package, configure, probe, expose, and debug applications on it under time pressure, adding deeper focus on container images, multi-container Pods, probes, Jobs, CronJobs, deployment strategies, and API deprecations.
</details>

## Hands-On Exercise

Practice the full CKAD baseline loop—context isolation, imperative creation, `--dry-run=client` manifest editing, probes, Jobs, CronJobs, init containers, Service port diagnosis, and cross-namespace delivery—on a disposable Kubernetes v1.37 kind cluster using plain `kubectl`. <!-- exam-version-literal: example 1.37 --> Try each task before opening **Solution**, then run **Check** and compare your output.

### Setup

> **Warning:** Always export the dedicated `KUBECONFIG` path below before creating or touching resources so this terminal talks only to the disposable practice cluster and never modifies your default `~/.kube/config` or any real cluster. Never put real credentials in practice Secrets.

```bash
kind get clusters
export KUBECONFIG="$HOME/kubedojo-ckad01.yaml"   # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-ckad01 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

If `kind get clusters` already lists `kubedojo-ckad01`, run [Cleanup](#cleanup) first. In another terminal, run the `export` line first.

### Task 1: Isolate a Namespace and Deploy a Baseline App

**Goal:** Confirm you are on context `kind-kubedojo-ckad01`, create namespace `ckad-lab` and set it as your current context namespace, deploy a 2-replica `nginx:1.30` Deployment named `orders`, expose it as ClusterIP Service `orders` on port `80`, and create ConfigMap `orders-config` (`MODE=practice`) plus Secret `orders-secret` (`API_KEY=demo-key-01`, training placeholder).

<details>
<summary>Hint</summary>

Use `kubectl config set-context --current --namespace=ckad-lab`, then `kubectl create deployment`, `kubectl expose deployment`, `kubectl create configmap`, `kubectl create secret generic`, and `kubectl rollout status`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl config current-context
kubectl create namespace ckad-lab
kubectl config set-context --current --namespace=ckad-lab
kubectl create deployment orders --image=nginx:1.30 --replicas=2
kubectl expose deployment orders --port=80 --target-port=80
kubectl create configmap orders-config --from-literal=MODE=practice
kubectl create secret generic orders-secret --from-literal=API_KEY=demo-key-01
kubectl rollout status deployment/orders --timeout=120s
```

</details>

**Check:** Confirm the active context and namespace, list the four created objects, and inspect `orders`'s EndpointSlice:

```bash
kubectl config view --minify --output 'jsonpath={.current-context}/{.contexts[0].context.namespace}{"\n"}'
kubectl get deploy,svc,cm,secret
kubectl get endpointslices -l kubernetes.io/service-name=orders
```

Expected output: the first command prints `kind-kubedojo-ckad01/ckad-lab`; `get` lists `deployment.apps/orders` (`2/2`), `service/orders`, `configmap/orders-config`, and `secret/orders-secret`; `get endpointslices` shows an `IPv4` slice on port `80` with two `10.244.x.y` Pod IPs. A wrong result prints a blank namespace (resources landed in `default`), shows `0/2` ready replicas, or shows `<unset>` under `ENDPOINTS`.

### Task 2: Generate a Pod With `--dry-run=client` and Add Probes

**Goal:** Scaffold `probed-app.yaml` with `kubectl run --dry-run=client -o yaml`, inspect the generated manifest, then add HTTP `startupProbe`, `readinessProbe`, and `livenessProbe` checks on path `/` port `80` for an `nginx:1.30` Pod named `probed-app` and apply it.

<details>
<summary>Hint</summary>

Run `kubectl run probed-app --image=nginx:1.30 --port=80 --dry-run=client -o yaml > probed-app.yaml`, read the top lines, add all three probe blocks under `spec.containers[0]`, apply, and wait with `kubectl wait --for=condition=Ready`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl run probed-app --image=nginx:1.30 --port=80 --dry-run=client -o yaml > probed-app.yaml
head -n 12 probed-app.yaml
cat <<'EOF' > probed-app.yaml
apiVersion: v1
kind: Pod
metadata:
  name: probed-app
spec:
  containers:
  - name: app
    image: nginx:1.30
    ports:
    - containerPort: 80
    startupProbe:
      httpGet: { path: /, port: 80 }
      failureThreshold: 12
      periodSeconds: 5
    readinessProbe:
      httpGet: { path: /, port: 80 }
      periodSeconds: 5
    livenessProbe:
      httpGet: { path: /, port: 80 }
      periodSeconds: 10
EOF
kubectl apply -f probed-app.yaml
kubectl wait --for=condition=Ready pod/probed-app --timeout=120s
```

</details>

**Check:** Verify `probed-app` is running and inspect all three configured probes:

```bash
kubectl get pod probed-app
kubectl describe pod probed-app | grep -E 'Liveness:|Readiness:|Startup:'
```

Expected output: `probed-app` is `1/1 Running` with `0` restarts, and `describe` prints `Liveness:`, `Readiness:`, and `Startup:` lines pointing to `http-get http://:80/`. A wrong result omits one of the three probe lines or leaves the Pod `0/1` or restarting because a probe path or port does not match what nginx serves.

### Task 3: Run a Job and Create a CronJob

**Goal:** Create a one-time `busybox:1.36` Job named `backup` that prints `backup-complete`, create an hourly `busybox:1.36` CronJob named `hourly-check` running `date` on schedule `0 * * * *`, and wait for `backup` to complete.

<details>
<summary>Hint</summary>

Use `kubectl create job` and `kubectl create cronjob`, placing `--` before the container command, then wait with `kubectl wait --for=condition=Complete job/backup`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl create job backup --image=busybox:1.36 -- sh -c "echo backup-complete"
kubectl create cronjob hourly-check --image=busybox:1.36 --schedule="0 * * * *" -- date
kubectl wait --for=condition=Complete job/backup --timeout=120s
```

</details>

**Check:** Verify Job completion, inspect its log output, and confirm the CronJob schedule:

```bash
kubectl get job backup
kubectl logs job/backup
kubectl get cronjob hourly-check
```

Expected output: `backup` shows `Complete` (`1/1`), `kubectl logs job/backup` prints `backup-complete`, and `hourly-check` shows schedule `0 * * * *` with `SUSPEND: False`. A wrong result leaves `backup` at `0/1` or `Failed`, or prints an unexpected command error because `--` was placed incorrectly.

### Task 4: Build a Multi-Container Pod With an Init Container

**Goal:** Create Pod `multi-app` where init container `prep-page` (`busybox:1.36`) writes `Prepared by init` to `/work/index.html` on an `emptyDir` volume and prints `init-done`, and main container `web` (`nginx:1.30`) mounts that same volume at `/usr/share/nginx/html`.

<details>
<summary>Hint</summary>

Define one `emptyDir: {}` volume named `site`, mount it in `initContainers` at `/work` and in `containers` at `/usr/share/nginx/html`, then inspect the init container logs with `kubectl logs multi-app -c prep-page`.

</details>

<details>
<summary>Solution</summary>

```bash
cat <<'EOF' > multi-app.yaml
apiVersion: v1
kind: Pod
metadata:
  name: multi-app
spec:
  initContainers:
  - name: prep-page
    image: busybox:1.36
    command: ["sh", "-c", "echo 'Prepared by init' > /work/index.html && echo init-done"]
    volumeMounts:
    - name: site
      mountPath: /work
  containers:
  - name: web
    image: nginx:1.30
    volumeMounts:
    - name: site
      mountPath: /usr/share/nginx/html
  volumes:
  - name: site
    emptyDir: {}
EOF
kubectl apply -f multi-app.yaml
kubectl wait --for=condition=Ready pod/multi-app --timeout=120s
```

</details>

**Check:** Read the init container logs, verify the rendered file inside `web`, and check Pod status:

```bash
kubectl logs multi-app -c prep-page
kubectl exec multi-app -c web -- cat /usr/share/nginx/html/index.html
kubectl get pod multi-app
```

Expected output: `prep-page` logs print `init-done`, `web` prints `Prepared by init`, and `multi-app` is `1/1 Running`. A wrong result stalls at `Init:0/1` or `Init:Error` (the init command failed, blocking `web` from starting) or reports `No such file or directory` because the two containers mounted different volumes.

### Task 5: Diagnose a Wrong Service Target Port From Inside the Cluster

**Goal:** Start a `busybox:1.36` test Pod named `client`, change `orders`'s `targetPort` to `8080` to observe ready endpoints paired with a refused connection, then repair `targetPort` back to `80` and confirm HTTP succeeds.

<details>
<summary>Hint</summary>

Run `client` with `kubectl run client --image=busybox:1.36 --restart=Never -- sleep 3600`, patch `/spec/ports/0/targetPort` on `service/orders` with `kubectl patch`, and test with `kubectl exec client -- wget -qO- -T 2 http://orders`.

</details>

#### Step A: Break `targetPort` and inspect the symptom

<details>
<summary>Solution</summary>

```bash
kubectl run client --image=busybox:1.36 --restart=Never -- sleep 3600
kubectl wait --for=condition=Ready pod/client --timeout=120s
kubectl patch service orders --type=json -p '[{"op":"replace","path":"/spec/ports/0/targetPort","value":8080}]'
```

</details>

**Check:** Inspect `orders`'s EndpointSlice and try fetching `http://orders` from `client` (expect `wget` to fail):

```bash
kubectl get endpointslices -l kubernetes.io/service-name=orders
kubectl exec client -- wget -qO- -T 2 http://orders
```

Expected output: `get endpointslices` still lists two Pod IPs—now on port `8080`—while `wget` fails with `Connection refused` because nginx listens on port `80`. A wrong result returns HTML (the patch did not take effect) or shows `<unset>` endpoints (selectors broke instead of `targetPort`).

#### Step B: Repair `targetPort` and verify recovery

<details>
<summary>Solution</summary>

```bash
kubectl patch service orders --type=json -p '[{"op":"replace","path":"/spec/ports/0/targetPort","value":80}]'
```

</details>

**Check:** Confirm the EndpointSlice returns to port `80` and `client` receives the nginx page:

```bash
kubectl get endpointslices -l kubernetes.io/service-name=orders
kubectl exec client -- wget -qO- -T 2 http://orders
```

Expected output: `get endpointslices` shows port `80` with two Pod IPs and `wget` prints the nginx HTML page containing `<title>Welcome to nginx!</title>`. A wrong result still shows port `8080` or `Connection refused`.

### Challenge: Deliver a Configured, Probed App in a Separate Namespace

**Goal:** Without changing your current context namespace from `ckad-lab`, create namespace `checkout`, create ConfigMap `checkout-cfg` (`APP_ENV=staging`) in `checkout`, deploy a 2-replica `nginx:1.30` Deployment named `checkout-api` in `checkout` that injects `checkout-cfg` via `envFrom` and has an HTTP `readinessProbe` on `/` port `80`, expose it as ClusterIP Service `checkout-api` on port `80`, and reach it from `client` in `ckad-lab`.

<details>
<summary>Hint</summary>

Pass `-n checkout` on every creation command instead of switching your context namespace, and query `http://checkout-api.checkout.svc.cluster.local` from `client` because `client` runs in `ckad-lab`.

</details>

<details>
<summary>Solution</summary>

```bash
kubectl create namespace checkout
kubectl create configmap checkout-cfg -n checkout --from-literal=APP_ENV=staging
kubectl apply -n checkout -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: checkout-api
spec:
  replicas: 2
  selector: { matchLabels: { app: checkout-api } }
  template:
    metadata: { labels: { app: checkout-api } }
    spec:
      containers:
      - name: api
        image: nginx:1.30
        envFrom:
        - configMapRef: { name: checkout-cfg }
        readinessProbe:
          httpGet: { path: /, port: 80 }
          periodSeconds: 5
EOF
kubectl expose deployment checkout-api -n checkout --port=80 --target-port=80
kubectl rollout status deployment/checkout-api -n checkout --timeout=120s
```

</details>

**Check:** Prove `checkout-api` received `APP_ENV`, verify its EndpointSlice in `checkout`, and reach it across namespaces from `client`:

```bash
kubectl exec -n checkout deploy/checkout-api -- printenv APP_ENV
kubectl get endpointslices -n checkout -l kubernetes.io/service-name=checkout-api
kubectl exec client -- wget -qO- -T 2 http://checkout-api.checkout.svc.cluster.local
```

Expected output: `printenv APP_ENV` prints `staging`; `get endpointslices` shows an `IPv4` slice on port `80` with two Pod IPs; `wget` prints the nginx page containing `<title>Welcome to nginx!</title>`. A wrong result prints nothing for `APP_ENV` (ConfigMap not wired into `envFrom`), fails with `bad address` (using the short name `http://checkout-api` from another namespace instead of the FQDN), or creates the resources in `ckad-lab` because `-n checkout` was omitted.

### Cleanup

Delete the disposable practice cluster, its dedicated kubeconfig, and the local manifest files:

```bash
kind delete cluster --name kubedojo-ckad01
rm -f "$HOME/kubedojo-ckad01.yaml" probed-app.yaml multi-app.yaml
```

## Sources

- [CNCF CKAD Certification Overview](https://www.cncf.io/training/certification/ckad/)
- [CNCF CKAD Curriculum (README)](https://github.com/cncf/curriculum/blob/main/ckad/README.md) and [CKAD Curriculum PDF](https://github.com/cncf/curriculum/blob/main/CKAD_Curriculum.pdf)
- [Linux Foundation Candidate Handbook](https://docs.linuxfoundation.org/tc-docs/certification/lf-handbook2)
- [Important Instructions: CKA and CKAD](https://docs.linuxfoundation.org/tc-docs/certification/tips-cka-and-ckad)
- [Frequently Asked Questions: CKA, CKAD & CKS](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks#what-application-version-is-running-in-the-exam-environment)
- [Linux Foundation CKAD Product Page](https://training.linuxfoundation.org/certification/certified-kubernetes-application-developer-ckad/)
- [ExamUI: Performance-Based Exams](https://docs.linuxfoundation.org/tc-docs/certification/lf-handbook2/exam-user-interface/examui-performance-based-exams)
- [Resources Allowed: CKA and CKAD](https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed#certified-kubernetes-administrator-cka-and-certified-kubernetes-application-developer-ckad)
- [kind v0.33.0 Release Notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) and [kind Quick Start](https://kind.sigs.k8s.io/docs/user/quick-start/)
- [Kubernetes v1.37: Pods](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/), [Init Containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/init-containers/), and [Sidecar Containers](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Deployments](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/deployment/), [Jobs](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/job/), and [CronJobs](https://v1-37.docs.kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Configure Liveness, Readiness and Startup Probes](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: ConfigMaps](https://v1-37.docs.kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/) and [Secrets](https://v1-37.docs.kubernetes.io/docs/concepts/configuration/secret/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: Services](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/service/) and [EndpointSlices](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/endpoint-slices/) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: EndpointSlice Controller Source (`utils.go`)](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/endpointslice/utils.go#L38-L48) <!-- exam-version-literal: example 1.37 -->
- [Kubernetes v1.37: kubectl Reference](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/) <!-- exam-version-literal: example 1.37 -->

## Next Module

[Module 0.2: Developer Workflow](../module-0.2-developer-workflow/) - Optimize your kubectl patterns for CKAD speed.
