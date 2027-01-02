---
revision_pending: false
title: "Module 0.1: CKS Exam Overview"
slug: k8s/cks/part0-environment/module-0.1-cks-overview
sidebar:
  order: 1
lab:
  id: cks-0.1-cks-overview
  url: https://killercoda.com/kubedojo/scenario/cks-0.1-cks-overview
  duration: "25 min"
  difficulty: advanced
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - Orientation module covering exam scope, domain weights, allowed resources, and a first cluster security audit
>
> **Time to Complete**: 20-25 minutes
>
> **Prerequisites**: CKA certification (must have taken and passed CKA before attempting CKS)

---

## What You'll Be Able to Do

After completing this module, you will be able to:

1. **Compare** CKA and CKS exam scope, domain weights, and operational expectations.
2. **Evaluate** CKS readiness by mapping official prerequisites, exam format, allowed resources, and domain weights to your current skills.
3. **Design** a CKS study plan that prioritizes high-weight security domains without ignoring Linux hardening.
4. **Diagnose** security posture gaps in a Kubernetes {{exam-version cks}} practice cluster using CKS-style inspection commands.
5. **Implement** a repeatable exam strategy for triaging quick wins, tool-heavy tasks, and complex security scenarios.

---

## Why This Module Matters

Suppose you have just passed the Certified Kubernetes Administrator (CKA) exam. Your cluster operations habits are solid: you can repair a broken Deployment, rotate a certificate, and bring back a failed control plane. A product team then asks a harder question: would that same cluster survive a compromised container image, a workload running as `root` with an open network path, or a ServiceAccount token with broad API access? The Certified Kubernetes Security Specialist (CKS) exam lives in that gap between "the cluster runs" and "the cluster resists abuse."

CKS is not a harder replay of CKA. It assumes you already move comfortably through `kubeadm` clusters, Pods, Services, RBAC, and `kubectl` debugging, then tests whether you can shrink attack surface across build, deployment, and runtime. A Deployment can sit cleanly at `3/3 Running` while running as UID `0`, talking to every Pod in the cluster, mounting an API token it never needs, and pulling an unscanned image.

This module lays out the map before you install tools or harden nodes. You will see how CKS differs from CKA and KCSA, read the official exam rules and allowed resources as practical engineering constraints, translate the six domain weights into a study plan, learn a three-pass execution routine, and run your first posture audit on a practice cluster.

The CKS exam environment currently runs **Kubernetes {{exam-version cks}}** ([Linux Foundation FAQ](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks#what-application-version-is-running-in-the-exam-environment); [Exam version policy](/k8s/releases/exam-version-policy/)). Always re-verify the exam version and rules on the Linux Foundation pages close to your booking date, because the live exam environment updates roughly 4 to 8 weeks after a new Kubernetes minor release.

---

## CKS vs CKA: From Making It Work to Making It Resist Abuse

CKA trains you to keep Kubernetes available under time pressure. You create workloads, wire networking, fix broken nodes, and restore failing control-plane components. CKS keeps every one of those operational skills active, but it changes the question you ask after `kubectl` reports success. Instead of stopping when a Pod reaches `Running`, you ask what that Pod could do if an attacker gained code execution inside it—and what evidence the cluster would leave behind.

```text
┌─────────────────────────────────────────────────────────────┐
│              CKA → CKS PROGRESSION                          │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  CKA (Kubernetes Administrator)                             │
│  ├── Build and maintain clusters                            │
│  ├── Deploy and manage workloads                            │
│  ├── Troubleshoot failures                                  │
│  └── "Make it work"                                         │
│                                                             │
│            ↓ Foundation for ↓                               │
│                                                             │
│  CKS (Kubernetes Security Specialist)                       │
│  ├── Harden clusters against attack                         │
│  ├── Secure the software supply chain                       │
│  ├── Detect and respond to runtime threats                  │
│  └── "Make it resist abuse"                                 │
│                                                             │
│  Key shift:                                                 │
│  CKA asks "Does it run?"                                    │
│  CKS asks "What happens if it is compromised?"              │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

That progression explains why CKA is a mandatory prerequisite rather than paperwork. Hardening means narrowing permissions, network paths, and kernel calls in systems you already understand. If you cannot tell whether a ServiceAccount token is mounted, whether a NetworkPolicy label selector actually matches a Pod, or where static Pod manifests live on a control-plane node, security work turns into guesswork.

CKS also adds two layers that CKA barely touches:

- **Below Kubernetes (host and kernel):** AppArmor profiles, seccomp syscall filters, host OS footprint, and container runtime isolation constrain what a process can do after the container starts.
- **Before and after deployment (supply chain and runtime):** Image scanning, Software Bills of Materials (SBOMs), manifest static analysis, Kubernetes audit logs, and runtime threat detection (such as Falco) evaluate artifacts before admission and watch behavior once workloads run.

Pause and predict: when a previously healthy Pod stops starting right after you tighten security controls, what separates an application bug from a security control rejection? A CKA check starts with container logs and Pod events; a CKS check also asks *which* layer intervened—admission (Pod Security Admission or a validating webhook), container startup (`runAsNonRoot` or `readOnlyRootFilesystem`), kernel policy (AppArmor or seccomp), or network policy blocking DNS.

### Choosing Between CKS, CKA, and KCSA

Pick the certification track that matches the job you need next:

- **Start with CKS** when you have already passed CKA and want to prove hands-on, vendor-neutral Kubernetes security skills under terminal time pressure.
- **Reinforce CKA first** if `kubectl` flags, YAML editing, RBAC debugging, or control-plane troubleshooting still feel slow—CKS stacks security controls directly on top of administration speed.
- **Choose KCSA** ([Kubernetes and Cloud Native Security Associate](https://training.linuxfoundation.org/certification/kubernetes-and-cloud-native-security-associate-kcsa/)) when you need multiple-choice security concepts and vocabulary without CKA-level CLI speed.

---

## Exam Format, Rules, and Allowed Resources

The CKS exam (launched for general availability on November 17, 2020; [CNCF announcement](https://www.cncf.io/announcements/2020/11/17/kubernetes-security-specialist-certification-now-available/)) is a two-hour, online, proctored, performance-based exam solved at the command line inside a remote Linux desktop ([Linux Foundation CKS page](https://training.linuxfoundation.org/certification/certified-kubernetes-security-specialist/)). Every detail in the table below implies an exam habit.

| Aspect | Official Specification | Source |
|--------|------------------------|--------|
| **Duration** | 2 hours (120 minutes) | [LF CKS page](https://training.linuxfoundation.org/certification/certified-kubernetes-security-specialist/) |
| **Format** | Performance-based (hands-on CLI tasks) | [LF Important Instructions: CKS](https://docs.linuxfoundation.org/tc-docs/certification/important-instructions-cks) |
| **Questions** | 15–20 performance-based tasks | [LF FAQ](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks) |
| **Passing Score** | 67% | [LF FAQ](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks) |
| **Validity** | 2 years | [LF FAQ](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks) |
| **Prerequisite** | Must have taken and passed CKA prior to attempting CKS | [LF FAQ](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks) |
| **Exam Environment** | Kubernetes v{{exam-version cks}} | [LF FAQ](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks#what-application-version-is-running-in-the-exam-environment) |

Two operational consequences stand out immediately:

1. **Time and partial credit:** Fifteen to twenty hands-on tasks in 120 minutes averages 6 to 8 minutes per task, including reading the prompt, switching contexts, editing manifests, and verifying results. A 67% pass mark means partial progress counts—if you can fix the RBAC piece of a multi-part question even when you are unsure about an audit rule, save the verified fix rather than abandoning the whole task.
2. **Prerequisite nuance:** The Linux Foundation requires that you have taken and passed CKA before attempting CKS. Always check the [LF FAQ](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks) before booking for the latest prerequisite and CARE recertification rules.

### Remote Desktop Rules That Trip Candidates Up

Before exam day, read the [Important Instructions: CKS](https://docs.linuxfoundation.org/tc-docs/certification/important-instructions-cks) verbatim. Three practical constraints catch unprepared candidates:

- You must take the exam on a physical workstation (not inside a virtual machine) in a private, closed room with a clear desk.
- Inside the remote desktop, do not reboot the `base` node, and avoid `Ctrl+W` (which closes the browser tab—use `Ctrl+Alt+W` inside terminal workflows where needed). The `Insert` key is disabled; use standard Vim/Nano commands such as `i`.
- Every task tells you which cluster context or host to use. Verify your context before making any change so you never edit the wrong cluster.

### Official Allowed Resources

CKS allows a wider documentation set than CKA, because security tasks span tools outside core Kubernetes. Per the official [Linux Foundation Resources Allowed](https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed) page, CKS candidates may use the **in-VM browser** to access:

- Kubernetes Documentation: `https://kubernetes.io/docs/` (on-site search is allowed, but you must not open external search results)
- Kubernetes Blog: `https://kubernetes.io/blog/`
- Falco Documentation: `https://falco.org/docs/`
- Bom CLI Reference: `https://kubernetes-sigs.github.io/bom/cli-reference/`
- etcd Documentation: `https://etcd.io/docs/`
- NGINX Ingress Controller Documentation: `https://kubernetes.github.io/ingress-nginx/user-guide/nginx-configuration/`
- Cilium Documentation: `https://docs.cilium.io/`
- Istio Documentation: `https://istio.io/latest/docs/`
- Task-specific documentation linked in the exam's Quick Reference box

Inside the exam terminal itself, candidates may also read the exam instructions, consult distribution documentation under `/usr/share` (such as man pages), and use packages that are part of the distribution.

Notice what is **not** on the standalone browser list: Trivy docs, kube-bench docs, kubesec docs, and AppArmor wikis. Unless a specific task links them in its Quick Reference box, rely on `<tool> --help`, local man pages, and practiced command shapes rather than expecting open web search.

Build a mental navigation map during practice instead of a private cheat sheet you cannot bring into the exam. Memorize short commands and common YAML fields; look up long schemas (such as Audit Policy rules, Pod Security Admission labels, or Falco condition fields) directly inside the allowed docs so navigating them becomes muscle memory.

---

## Domain Weights and Study Economics

The official [CNCF CKS Curriculum](https://github.com/cncf/curriculum/blob/main/cks/README.md) divides the exam across six domains. Three domains account for **60% of the score**, while the remaining three split the other **40%**.

```text
┌───────────────────────────────────────────────────────────────────┐
│              CKS DOMAIN WEIGHTS (OFFICIAL CNCF)                   │
├───────────────────────────────────────────────────────────────────┤
│                                                                   │
│  Cluster Setup                              ██████░░░░░░░░ 15%    │
│  Network policies, CIS benchmarks, Ingress TLS, metadata, binaries│
│                                                                   │
│  Cluster Hardening                          ██████░░░░░░░░ 15%    │
│  RBAC, ServiceAccounts, API access, Kubernetes upgrades           │
│                                                                   │
│  System Hardening                           ████░░░░░░░░░░ 10%    │
│  Host OS footprint, IAM, network access, AppArmor, seccomp        │
│                                                                   │
│  Minimize Microservice Vulnerabilities      ████████░░░░░░ 20%    │
│  Pod Security Standards, Secrets, sandboxing, Pod-to-Pod mTLS/enc │
│                                                                   │
│  Supply Chain Security                      ████████░░░░░░ 20%    │
│  Base images, SBOM, signing, registries, static analysis          │
│                                                                   │
│  Monitoring, Logging and Runtime Security   ████████░░░░░░ 20%    │
│  Falco behavioral analytics, audit logs, immutability, forensics  │
│                                                                   │
└───────────────────────────────────────────────────────────────────┘
```

Here is what each domain tests according to the CNCF curriculum competencies, and how it maps to KubeDojo's CKS track:

| Part | Official Domain | Weight | Core Competencies |
|------|-----------------|--------|-------------------|
| 0 | Environment Setup | — | Exam format, security lab setup, tool drills, exam strategy |
| 1 | Cluster Setup | 15% | NetworkPolicies, CIS benchmark (`etcd`, `kubelet`, `kubedns`, `kube-apiserver`), Ingress with TLS, node metadata and endpoints, verifying platform binaries |
| 2 | Cluster Hardening | 15% | Least-privilege RBAC, ServiceAccount hygiene (disable defaults, minimize permissions), restricting Kubernetes API access, upgrading Kubernetes |
| 3 | System Hardening | 10% | Minimizing host OS footprint, least-privilege IAM, minimizing external network access, kernel hardening (AppArmor, seccomp) |
| 4 | Minimize Microservice Vulnerabilities | 20% | Pod Security Standards & Admission, Secrets management, isolation and sandboxing (multi-tenancy, RuntimeClass/gVisor), Pod-to-Pod encryption (Cilium, Istio) |
| 5 | Supply Chain Security | 20% | Minimizing base images, SBOMs and artifact repositories, permitted registries and image signing/validation, static analysis of workloads and images (Kubesec, KubeLinter) |
| 6 | Monitoring, Logging and Runtime Security | 20% | Behavioral analytics (Falco), detecting threats across infrastructure/apps/networks/data/users, investigating attack phases, container immutability, Kubernetes audit logs |

### Turning Weights into a Study Plan

The scoring economy creates a classic study trap: candidates over-practice what already feels comfortable from CKA. RBAC, upgrades, and basic NetworkPolicies feel familiar, so it is tempting to spend extra evenings polishing them while postponing SBOM generation, Falco rules, Pod-to-Pod encryption, or AppArmor profiles.

Before you schedule study blocks, run a quick self-audit across all six domains and label each competency as:

1. **Can solve under time** (needs short maintenance reps only).
2. **Can solve with allowed docs** (needs lookup speed and manifest practice).
3. **Cannot solve yet** (needs dedicated lab sessions and intentional failure drills).

Put the largest share of your study hours into high-weight (20%) competencies in category 3—especially workload hardening, supply chain checks, Falco rules, and audit logging. Do not skip System Hardening just because it is 10%: AppArmor and seccomp errors are easy to recognize in prose and surprisingly slow to debug live unless you have practiced loading profiles and reading kernel/runtime rejections.

---

## Tooling Map and Security Mindset

CKS tools inspect different moments in a workload's life—before deployment, during cluster configuration, and while containers run. Think of this table as a map of **where security evidence comes from**, not a fixed list of binaries to memorize.

| Lifecycle Phase | Tool | What It Inspects | Typical CKS Task |
|-----------------|------|------------------|------------------|
| **Build / Pre-deploy** | **Trivy** | Container images and filesystems | Scan images for critical/high CVEs and switch to a safer image |
| **Build / Pre-deploy** | **Bom** | Container images and artifacts | Generate or inspect an SPDX SBOM for supply chain visibility |
| **Build / Pre-deploy** | **Kubesec / KubeLinter** | YAML manifests | Run static analysis and fix flagged risky Pod fields |
| **Cluster Setup** | **kube-bench** | Control-plane and node config | Audit components against the CIS Kubernetes Benchmark and remediate flags |
| **Cluster / Network** | **Cilium / Istio** | Pod-to-Pod network traffic | Verify or enable in-cluster encryption and identity-based policy |
| **Host / Kernel** | **AppArmor / seccomp** | Process file, capability, and syscall access | Load profiles onto nodes and attach them to Pod security contexts |
| **Runtime** | **Falco** | Kernel syscalls and runtime events | Write or adjust rules, read alerts, and trace the offending container |

The exact tool named in an exam task can vary, so focus on the portable workflow: identify the security question, pick the narrowest command that produces evidence, apply the smallest defensible fix, and verify the specific control changed.

```text
┌─────────────────────────────────────────────────────────────┐
│              ADMINISTRATOR vs SECURITY THINKING             │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Administrator sees:          Security specialist sees:     │
│  ─────────────────────────────────────────────────────────  │
│  "Pod is Running"             "Pod has no runAsNonRoot"     │
│  "Service routes traffic"     "Namespace has no NetPol"     │
│  "Deployment rolled out"      "Image has unpatched CVEs"    │
│  "API server is healthy"      "Audit logging is off"        │
│  "Secrets are mounted"        "Broad RBAC reads all Secrets"│
│                                                             │
│  Core habit: separate the CONTROL from the EVIDENCE.        │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

Separating the **control** from the **evidence** prevents false confidence. For example:

- **Control:** [Pod Security Admission](https://kubernetes.io/docs/concepts/security/pod-security-admission/) rejects new Pods that violate the [Restricted Pod Security Standard](https://kubernetes.io/docs/concepts/security/pod-security-standards/).
- **Evidence:** The namespace carries `pod-security.kubernetes.io/enforce=restricted`, *and* a dry-run creation of a non-compliant Pod returns `Forbidden` with `violates PodSecurity "restricted:latest"`.
- **What that evidence does *not* prove:** Existing Pods created before the label was added keep running until replaced—admission checks creation and updates, not already-running containers.

Practice breaking controls on purpose in your lab. Deploy a Pod that violates a `restricted` namespace, apply a NetworkPolicy that forgets DNS egress, or mount a read-only root filesystem on an app that writes to `/tmp`. Seeing the exact error message in practice makes exam troubleshooting dramatically faster.

---

## Exam Execution: The Three-Pass Strategy

CKS mixes two-minute configuration fixes with ten-minute investigations. Working strictly from question 1 to question 20 risks getting stuck on an early Falco or audit-log investigation while easy points sit untouched at the end of the exam. Use a three-pass routine during mock exams until it becomes automatic.

```text
┌─────────────────────────────────────────────────────────────┐
│              CKS THREE-PASS STRATEGY                        │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  PASS 1: Quick Security Wins (1–3 min each)                 │
│  ├── Add a default-deny or simple NetworkPolicy             │
│  ├── Label a namespace for Pod Security Admission           │
│  ├── Fix an obvious RBAC or ServiceAccount token issue      │
│  └── Harden Pod securityContext fields                      │
│                                                             │
│  PASS 2: Tool-Based Tasks (4–6 min each)                    │
│  ├── Scan images with Trivy or generate an SBOM with Bom    │
│  ├── Apply an AppArmor or seccomp profile                   │
│  ├── Run kube-bench and fix targeted API/kubelet flags      │
│  └── Edit an API server audit policy                        │
│                                                             │
│  PASS 3: Complex Scenarios (7+ min each)                    │
│  ├── Write or tune a custom Falco rule                      │
│  ├── Investigate a live runtime incident and mitigate it    │
│  ├── Multi-step supply chain or admission-webhook fixes     │
│  └── Multi-namespace NetworkPolicy or mesh encryption tasks │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

1. **Pass 1 (first 25–30 minutes):** Sweep through every task with clear, narrow acceptance criteria. Flag anything that requires reading long logs, editing `kube-apiserver` static Pod manifests (which trigger an API server restart), or writing custom Falco rules.
2. **Pass 2 (next 45–55 minutes):** Tackle tool-driven tasks. Once the scanner or benchmark points to the specific finding the prompt asks for, make the exact fix and verify it—do not waste time fixing unrelated warnings the question never mentioned.
3. **Pass 3 (final 35–45 minutes):** Return to flagged multi-step scenarios with a solid score base already banked. Always verify control-plane pods (`kube-apiserver`, `kube-controller-manager`, `kube-scheduler`) come back `Ready` after any static manifest edit.

After every practice session, keep a tiny log of three items: which domain slowed you down, which doc page you needed, and what error caught you off guard. Two weeks of that feedback loop beats rereading generic checklists.

---

## Worked Example: Turning One Running Pod into Six Security Findings

Consider a namespace running a healthy web Deployment. All replicas are `Running`, the Service routes HTTP traffic cleanly, and application logs show zero errors. A CKA check stops here. A CKS review walks through **six lenses** to turn that healthy workload into concrete findings:

1. **Identity ([ServiceAccounts](https://kubernetes.io/docs/concepts/security/service-accounts/) and [RBAC](https://kubernetes.io/docs/reference/access-authn-authz/rbac/)):** Does the Pod use the `default` ServiceAccount with auto-mounted tokens, or a dedicated ServiceAccount with `automountServiceAccountToken: false`? Does `kubectl auth can-i --as=system:serviceaccount:<ns>:<sa>` reveal unexpected `get`/`list` rights on Secrets or cluster resources?
2. **Process privilege ([Security Contexts](https://kubernetes.io/docs/tasks/configure-pod-container/security-context/) and [Pod Security Standards](https://kubernetes.io/docs/concepts/security/pod-security-standards/)):** Are `runAsNonRoot: true`, `allowPrivilegeEscalation: false`, `capabilities.drop: ["ALL"]`, `seccompProfile.type: RuntimeDefault`, and `readOnlyRootFilesystem: true` set? Leaving them unset delegates security to whatever defaults the container image shipped with.
3. **Network reachability ([Network Policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/)):** By default in Kubernetes, Pods are non-isolated—all ingress and egress traffic is allowed unless a `NetworkPolicy` selects them (and a policy-enforcing CNI is installed). Ask whether ingress and egress are scoped to real dependencies, including DNS egress on UDP/TCP port 53 when egress is restricted.
4. **Data exposure (Secrets):** Are Secrets mounted only into containers that need them, protected by least-privilege RBAC, and backed by encryption at rest in `etcd` where required?
5. **Supply chain evidence:** Is the image pinned cleanly, minimal (no unneeded shell or package manager where avoidable), free of critical known CVEs in scope, and accompanied by an SBOM or signature when policy demands it?
6. **Runtime and audit evidence ([Auditing](https://kubernetes.io/docs/tasks/debug/debug-cluster/audit/) and Falco):** If someone spawns a shell inside the container or reads `/etc/shadow`, does `kube-apiserver` record the `exec` request in an audit log, and does a runtime detector flag the process behavior?

Running those six lenses against one ordinary Pod is the core CKS habit. You will practice lenses 1, 2, 3, and 6 directly with plain `kubectl` in the Hands-On Exercise below, and build out lenses 4, 5, and full runtime tooling across Parts 1 through 6.

---

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Studying only familiar CKA objects | RBAC and Pods feel concrete while SBOMs, Falco, and AppArmor feel foreign | Weight study hours by the 20% domains and your weakest competencies |
| Treating `Running` as proof of security | Availability is visible immediately; privilege and network gaps are silent | Inspect securityContext, ServiceAccounts, PSA labels, NetworkPolicies, and audit flags separately |
| Assuming `NetworkPolicy` blocks traffic on every cluster | The API server accepts `NetworkPolicy` objects even if the CNI ignores them | Confirm your cluster runs a policy-enforcing CNI (such as Calico or Cilium) before relying on isolation |
| Practicing only with open web search | Search engines hide the exam browser's domain allowlist | Navigate directly inside `kubernetes.io/docs/`, `falco.org/docs/`, and the other officially allowed sites |
| Thinking a PSA `enforce` label kills existing bad Pods | Pod Security Admission evaluates new and updated Pods, not running ones | Test with `kubectl label --dry-run=server` first, then replace non-compliant workloads |
| Spending 20 minutes on one early investigation | Complex Falco or audit tasks expand quickly under pressure | Follow the three-pass strategy: bank quick wins first, then return to multi-step scenarios |

---

## Quiz

<details>
<summary>1. Your colleague passed CKA three years ago and wants to sit CKS next month, studying only RBAC and NetworkPolicies because those were their strongest CKA topics. How do you evaluate their readiness?</summary>

They meet the CKA prerequisite (having taken and passed CKA prior to attempting CKS; they should still verify current recertification rules on the LF FAQ), but their study plan is not ready. RBAC and NetworkPolicies cover only portions of Cluster Hardening (15%) and Cluster Setup (15%). Sixty percent of the exam sits in Minimize Microservice Vulnerabilities (20%), Supply Chain Security (20%), and Monitoring, Logging and Runtime Security (20%), plus System Hardening (10%) for AppArmor and seccomp.

</details>

<details>
<summary>2. In mock exams you finish Cluster Setup tasks quickly, but you repeatedly fail SBOM and runtime detection tasks. How should you rebalance your study plan?</summary>

Shift the bulk of your remaining sessions to Supply Chain Security (20%) and Monitoring, Logging and Runtime Security (20%). Those high-weight domains have little CKA overlap and are where your practice evidence shows real gaps. Keep short maintenance drills for Cluster Setup so speed stays sharp, and spend focused lab time generating SBOMs with `bom`, reading Falco rules, and debugging audit policies.

</details>

<details>
<summary>3. A Pod reaches <code>Running</code>, its Service routes traffic, and application logs are clean, yet a CKS review rejects the workload. What evidence should you check?</summary>

Inspect the Pod and container `securityContext` (`runAsNonRoot`, `allowPrivilegeEscalation`, dropped capabilities, `seccompProfile`, `readOnlyRootFilesystem`), the assigned `ServiceAccount` (`automountServiceAccountToken` and RBAC bindings via `kubectl auth can-i`), namespace Pod Security Admission labels, `NetworkPolicy` coverage, mounted Secrets, image provenance, and whether audit logging or runtime monitoring covers the workload. Operational health does not prove least privilege.

</details>

<details>
<summary>4. During the exam, you need Falco rule field syntax and cannot find it in Kubernetes documentation. Which allowed-resource rule solves this, and what if you need Trivy flag syntax instead?</summary>

Official Falco documentation (`https://falco.org/docs/`) is explicitly on the CKS browser allowlist, so navigate directly there inside the exam VM browser. By contrast, Trivy documentation is not on the standalone CKS browser allowlist; unless the task provides a Quick Reference link, use `trivy --help` (and subcommand `--help`) directly in the terminal.

</details>

<details>
<summary>5. You label an existing namespace with <code>pod-security.kubernetes.io/enforce=restricted</code>, yet a previously deployed root Pod stays <code>Running</code>. Did Pod Security Admission fail?</summary>

No. Pod Security Admission evaluates Pod creation and updates, not already-running Pods. Running `kubectl label --dry-run=server` beforehand emits a warning listing existing Pods that violate the new enforce level, and new non-compliant Pods are rejected immediately. To bring the namespace into compliance, replace or roll out hardened versions of the existing workloads.

</details>

<details>
<summary>6. Halfway through the exam, a runtime investigation has already taken 15 minutes while several shorter hardening tasks remain untouched. What should you do?</summary>

Record any verified partial fix or notes you already have, flag the task, and move immediately to Pass 1 and Pass 2 tasks. Because CKS requires 67% across 15–20 tasks, finishing three or four narrow configuration tasks reliably earns more points than sinking half the exam into one open-ended investigation. Return to the flagged task in Pass 3.

</details>

<details>
<summary>7. You apply a default-deny ingress <code>NetworkPolicy</code> in a default <code>kind</code> cluster and confirm it exists with <code>kubectl describe</code>. Does that alone prove Pod traffic is blocked at the packet level?</summary>

No. The Kubernetes API server stores and validates `NetworkPolicy` objects regardless of which CNI plugin runs on the nodes. `kind`'s default CNI (`kindnet`) does not enforce `NetworkPolicy` rules in the data plane; real traffic blocking requires a policy-enforcing CNI such as Calico or Cilium. Always separate "policy object exists" from "data plane enforces policy."

</details>

---

## Hands-On Exercise

In this exercise you will audit a fresh Kubernetes {{exam-version cks}} practice cluster using plain `kubectl` commands—turning ordinary cluster output into CKS security evidence—then harden a namespace and replace an unhardened Pod under `restricted` Pod Security Admission.

### Setup

Create an isolated single-node `kind` cluster so every command stays strictly inside your practice environment.

```bash
kind get clusters            # kubedojo-cks01 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-cks01.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-cks01 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

In another terminal, run the `export` line first.

> **Warning:** Running cluster mutations or `kind delete cluster` against the wrong `KUBECONFIG` can destroy real workloads. Keep `KUBECONFIG` pointed at `$HOME/kubedojo-cks01.yaml` and confirm the cluster name `kubedojo-cks01` before deleting anything.

---

### Task 1: Inspect the API Server's Admission and Audit Posture

**Goal:** Check the `kube-apiserver` static Pod in `kube-system` to see which authorization modes and admission plugins are active, and verify whether API audit logging flags are configured.

**Hint:** List the Pod labeled `component=kube-apiserver` in `kube-system`, then filter its YAML for `--authorization-mode`, `--enable-admission-plugins`, and `--audit-` flags.

<details>
<summary>Solution</summary>

```bash
kubectl get pod -n kube-system -l component=kube-apiserver -o custom-columns=NAME:.metadata.name,STATUS:.status.phase
kubectl get pod -n kube-system -l component=kube-apiserver -o yaml | grep -E -- '--(authorization-mode|enable-admission-plugins|audit-)'
```

</details>

**Check:**

```bash
kubectl get pod -n kube-system -l component=kube-apiserver -o yaml | grep -- '--audit-' | wc -l
```

The Solution output shows `kube-apiserver-kubedojo-cks01-control-plane` in `Running` phase with `--authorization-mode=Node,RBAC` and `--enable-admission-plugins=NodeRestriction`, and no `--audit-` flags; the Check prints `0`, confirming audit logging is disabled by default. A wrong result returns `No resources found` (meaning `KUBECONFIG` points to the wrong cluster or a managed control plane hides static Pods) or omits the `--authorization-mode` and `--enable-admission-plugins` lines.

---

### Task 2: Audit NetworkPolicy Coverage and Add Default-Deny Ingress

**Goal:** Verify that the fresh cluster starts with zero `NetworkPolicy` objects, create a `payments` namespace, and add a `default-deny-ingress` `NetworkPolicy` selecting all Pods in `payments`. Note that `kind`'s default CNI (`kindnet`) stores and validates `NetworkPolicy` objects via the API server without filtering packets; Module 1.1 installs a policy-enforcing CNI to test live packet blocking.

**Hint:** Check `kubectl get networkpolicies -A`, create the namespace, and apply a `networking.k8s.io/v1` `NetworkPolicy` with `podSelector: {}` and `policyTypes: [Ingress]`.

<details>
<summary>Solution</summary>

```bash
kubectl get networkpolicies -A
kubectl create namespace payments
kubectl apply -n payments -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-ingress
spec:
  podSelector: {}
  policyTypes:
  - Ingress
EOF
```

</details>

**Check:**

```bash
kubectl get networkpolicies -A
kubectl describe networkpolicy default-deny-ingress -n payments
```

The Check lists `default-deny-ingress` in `payments` and `describe` shows `PodSelector: <none>` (matching every Pod in the namespace), no allowed ingress traffic (`<none>`), and `Policy Types: Ingress`. A wrong result shows `No resources found` or displays a label under `PodSelector` that leaves other Pods in `payments` unselected.

---

### Task 3: Find Privileged Containers and Unset `runAsNonRoot` Fields

**Goal:** Deploy an unhardened Pod named `legacy-api` (`busybox:1.36`, `sleep 3600`) in `payments`, then inspect both privileged containers across all namespaces and unset `runAsNonRoot` fields in `payments`.

**Hint:** Use `kubectl run` and `kubectl wait --for=condition=Ready`, then query with `-o custom-columns` for `.spec.containers[*].securityContext.privileged` across `-A` and both Pod-level and container-level `runAsNonRoot` in `payments`.

<details>
<summary>Solution</summary>

```bash
kubectl run legacy-api -n payments --image=busybox:1.36 --restart=Never -- sleep 3600
kubectl wait -n payments --for=condition=Ready pod/legacy-api --timeout=60s
kubectl get pods -A -o custom-columns=NAMESPACE:.metadata.namespace,POD:.metadata.name,PRIVILEGED:.spec.containers[*].securityContext.privileged | grep true
kubectl get pods -n payments -o custom-columns=POD:.metadata.name,POD_NONROOT:.spec.securityContext.runAsNonRoot,CTR_NONROOT:.spec.containers[*].securityContext.runAsNonRoot
```

</details>

**Check:**

```bash
kubectl get pod legacy-api -n payments -o custom-columns=STATUS:.status.phase,POD_NONROOT:.spec.securityContext.runAsNonRoot,CTR_NONROOT:.spec.containers[*].securityContext.runAsNonRoot
kubectl get pods -A -o custom-columns=NAMESPACE:.metadata.namespace,POD:.metadata.name,PRIVILEGED:.spec.containers[*].securityContext.privileged | grep true | wc -l
```

The first Check prints `Running`, `<none>`, and `<none>`—proving a `Running` Pod can omit non-root controls at both Pod and container levels—and the second Check prints at least `1` (from `kube-system/kube-proxy-*`). A wrong result shows `Pending` for `legacy-api`, or prints `0` privileged containers because you omitted `-A`.

---

### Task 4: Test and Enforce `restricted` Pod Security Admission

**Goal:** Inspect namespace Pod Security Admission labels, run a server-side dry run to see how `restricted` enforcement reacts to the running `legacy-api` Pod, then label `payments` with `enforce=restricted` and `warn=restricted`.

**Hint:** Use `kubectl label --dry-run=server` first to preview warnings against existing Pods, then apply the labels for real and test a dry-run creation of an unhardened Pod.

<details>
<summary>Solution</summary>

```bash
kubectl get namespaces -L pod-security.kubernetes.io/enforce
kubectl label --dry-run=server namespace payments pod-security.kubernetes.io/enforce=restricted
kubectl label namespace payments pod-security.kubernetes.io/enforce=restricted pod-security.kubernetes.io/warn=restricted
```

</details>

**Check:**

```bash
kubectl get namespace payments -L pod-security.kubernetes.io/enforce,pod-security.kubernetes.io/warn
kubectl run blocked-test -n payments --image=busybox:1.36 --restart=Never --dry-run=server -- sleep 3600
```

The dry-run label in the Solution emits a warning that existing Pod `legacy-api` violates `restricted:latest`; the Check shows `restricted` in both label columns and rejects `blocked-test` with `Forbidden` and `violates PodSecurity "restricted:latest"`. A wrong result lets `blocked-test` print `pod/blocked-test created (server dry run)`, which means the `enforce` label is missing or misspelled.

---

### Task 5: Lock Down ServiceAccount Token Exposure and Verify RBAC

**Goal:** Create a dedicated ServiceAccount `payments-reader` in `payments` with automatic API token mounting disabled, then verify with `kubectl auth can-i` that it cannot list Secrets in `payments`.

**Hint:** Use `kubectl create serviceaccount` and `kubectl patch` with `{"automountServiceAccountToken": false}`, then verify effective permissions with `kubectl auth can-i list secrets -n payments --as=system:serviceaccount:payments:payments-reader`.

<details>
<summary>Solution</summary>

```bash
kubectl create serviceaccount payments-reader -n payments
kubectl patch serviceaccount payments-reader -n payments -p '{"automountServiceAccountToken": false}'
```

</details>

**Check:**

```bash
kubectl get serviceaccount payments-reader -n payments -o jsonpath='automount={.automountServiceAccountToken}{"\n"}'
kubectl auth can-i list secrets -n payments --as=system:serviceaccount:payments:payments-reader
```

The Check prints `automount=false` and `no` (note that `kubectl auth can-i` exits `1` whenever the answer is `no`). A wrong result prints `automount=` (empty, leaving tokens auto-mounted by default) or `yes` (meaning an existing RoleBinding or ClusterRoleBinding grants Secret access to this identity).

---

### Challenge: Replace the Unhardened Pod Under `restricted` Enforcement

**Goal:** Delete `legacy-api` from `payments` and deploy a replacement Pod named `hardened-api` (`busybox:1.36`, `sleep 3600`) that passes `restricted` Pod Security Admission, uses `serviceAccountName: payments-reader`, runs as non-root UID `1000`, sets `seccompProfile.type: RuntimeDefault`, disables privilege escalation, drops `ALL` capabilities, and mounts its root filesystem read-only.

**Hint:** Place `runAsNonRoot`, `runAsUser`, and `seccompProfile` in Pod `spec.securityContext`, and place `allowPrivilegeEscalation: false`, `readOnlyRootFilesystem: true`, and `capabilities.drop: ["ALL"]` in the container `securityContext`.

<details>
<summary>Solution</summary>

```bash
kubectl delete pod legacy-api -n payments
kubectl apply -n payments -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: hardened-api
spec:
  serviceAccountName: payments-reader
  securityContext:
    runAsNonRoot: true
    runAsUser: 1000
    seccompProfile:
      type: RuntimeDefault
  containers:
  - name: app
    image: busybox:1.36
    command: ["sleep", "3600"]
    securityContext:
      allowPrivilegeEscalation: false
      readOnlyRootFilesystem: true
      capabilities:
        drop: ["ALL"]
EOF
kubectl wait -n payments --for=condition=Ready pod/hardened-api --timeout=60s
```

</details>

**Check:**

```bash
kubectl get pod hardened-api -n payments -o jsonpath='{.status.phase} sa={.spec.serviceAccountName} nonRoot={.spec.securityContext.runAsNonRoot} seccomp={.spec.securityContext.seccompProfile.type} roRoot={.spec.containers[0].securityContext.readOnlyRootFilesystem} drop={.spec.containers[0].securityContext.capabilities.drop[*]}{"\n"}'
kubectl exec -n payments hardened-api -- id -u
kubectl exec -n payments hardened-api -- ls /var/run/secrets/kubernetes.io/serviceaccount
```

The Check shows `Running sa=payments-reader nonRoot=true seccomp=RuntimeDefault roRoot=true drop=ALL`, prints UID `1000`, and fails `ls` with `No such file or directory` because no ServiceAccount token was mounted. A wrong result prints UID `0`, lists a `token` file under `/var/run/secrets/kubernetes.io/serviceaccount`, or leaves `roRoot=` or `drop=` empty.

---

### Cleanup

Delete the practice cluster and its kubeconfig file when you finish.

```bash
kind delete cluster --name kubedojo-cks01
rm -f "$HOME/kubedojo-cks01.yaml"
```

---

## Sources

- [CNCF: Certified Kubernetes Security Specialist (CKS) Curriculum](https://github.com/cncf/curriculum/blob/main/cks/README.md)
- [CNCF: CKS General Availability Announcement (November 17, 2020)](https://www.cncf.io/announcements/2020/11/17/kubernetes-security-specialist-certification-now-available/)
- [Linux Foundation: Certified Kubernetes Security Specialist (CKS)](https://training.linuxfoundation.org/certification/certified-kubernetes-security-specialist/)
- [Linux Foundation: Frequently Asked Questions (CKA, CKAD, CKS)](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks)
- [Linux Foundation: Important Instructions — CKS](https://docs.linuxfoundation.org/tc-docs/certification/important-instructions-cks)
- [Linux Foundation: Certification Resources Allowed](https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed)
- [Kubernetes Documentation: Pod Security Standards](https://kubernetes.io/docs/concepts/security/pod-security-standards/)
- [Kubernetes Documentation: Pod Security Admission](https://kubernetes.io/docs/concepts/security/pod-security-admission/)
- [Kubernetes Documentation: Configure a Security Context for a Pod or Container](https://kubernetes.io/docs/tasks/configure-pod-container/security-context/)
- [Kubernetes Documentation: Configure Service Accounts for Pods](https://kubernetes.io/docs/tasks/configure-pod-container/configure-service-account/)
- [Kubernetes Documentation: Network Policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/)
- [Kubernetes Documentation: Using RBAC Authorization](https://kubernetes.io/docs/reference/access-authn-authz/rbac/)
- [Kubernetes Documentation: Auditing](https://kubernetes.io/docs/tasks/debug/debug-cluster/audit/)
- [Falco Documentation](https://falco.org/docs/)
- [Bom CLI Reference](https://kubernetes-sigs.github.io/bom/cli-reference/)
- [etcd Documentation](https://etcd.io/docs/)
- [NGINX Ingress Controller Configuration](https://kubernetes.github.io/ingress-nginx/user-guide/nginx-configuration/)
- [Cilium Documentation](https://docs.cilium.io/)
- [Istio Documentation](https://istio.io/latest/docs/)
- [Trivy Documentation](https://trivy.dev/latest/docs/)

## Next Module

[Module 0.2: Security Lab Setup](../module-0.2-security-lab/) - Build your CKS practice environment with the security tools and cluster access patterns this overview references.
