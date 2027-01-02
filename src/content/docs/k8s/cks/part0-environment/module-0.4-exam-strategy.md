---
revision_pending: false
title: "Module 0.4: CKS Exam Strategy"
slug: k8s/cks/part0-environment/module-0.4-exam-strategy
sidebar:
  order: 4
lab:
  id: cks-0.4-exam-strategy
  url: https://killercoda.com/kubedojo/scenario/cks-0.4-exam-strategy
  duration: "30 min"
  difficulty: advanced
  environment: kubernetes
---
> **Complexity**: `[MEDIUM]` - Exam-strategy module with time-budget design, 30-second task triage, and a timed security drill
>
> **Time to Complete**: 20-25 minutes
>
> **Prerequisites**: Active CKA certification, Modules 0.1–0.3

---

## What You'll Be Able to Do

After completing this module, you will be able to:

1. **Implement** the three-pass strategy adapted for security-specific CKS tasks
2. **Evaluate** task complexity to decide skip-or-solve within the first 30 seconds
3. **Design** a time budget that maximizes points across all CKS domains
4. **Create** a personal exam-day checklist covering environment setup and kubectl shortcuts

## Why This Module Matters

Imagine starting the CKS exam well prepared: you have practiced NetworkPolicies, RBAC, security contexts, Pod Security Admission, seccomp, AppArmor, Trivy, kube-bench, and Falco. The first prompt asks for a custom Falco rule. The syntax looks almost familiar, so you stay with it—tweaking conditions, restarting the service, checking logs—until 18 minutes vanish and the alert still has not fired. Nothing about Kubernetes security became unfamiliar, yet the exam silently shifted from a technical test into portfolio management, where every minute must buy verified points.

The Certified Kubernetes Security Specialist (CKS) exam lasts **2 hours** (120 minutes), includes roughly **15 to 20 performance-based CLI tasks**, requires an active **CKA** certification, and sets a passing score of **67%** ([Linux Foundation CKS](https://training.linuxfoundation.org/certification/certified-kubernetes-security-specialist/), [CKA/CKAD/CKS FAQ](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks)). The exam runs **Kubernetes {{exam-version cks}}** ([Exam version policy](/k8s/releases/exam-version-policy/)). That format rewards steady, verified execution across many independent tasks rather than heroics on one hard investigation.

This module turns your technical preparation into an exam-day operating plan: a 120-minute time budget, a security-specific three-pass sweep, 30-second task triage, allowed documentation and `kubectl` shortcuts, and a fast verification loop.

## The Scoreboard Mental Model and 120-Minute Time Budget

Many prepared engineers fail their first attempt because they treat a performance exam like a production incident. In production, you stay with the highest-severity failure until you know the root cause, because an unresolved vulnerability keeps exposing users. In the CKS exam, the scoring model is independent per task: each question is a separate scoring opportunity, and you win by crossing 67% with clean, verified cluster state before the clock hits zero.

The right mental model is a **scoreboard**, not a checklist. A checklist asks, "Did I finish the next item in order?" A scoreboard asks, "How many verified points have I banked, how much time is left, and which remaining task gives the best return per minute right now?" Seen through a scoreboard, skipping a slow prompt on your first sweep is neither panic nor avoidance. It is deliberate risk management: you postpone a high-uncertainty investment until you have banked the faster points sitting behind it.

Security tasks are especially deceptive because they involve real tools and multi-layer failures. A Falco condition, a kube-bench fix on a static Pod, a custom seccomp profile path, or a cross-namespace NetworkPolicy can absorb 15 minutes with zero visible score if you start it cold. Splitting the 120-minute clock into three guarded time windows keeps one stubborn prompt from taking over the entire exam.

```text
┌─────────────────────────────────────────────────────────────┐
│              120 MINUTE TIME BUDGET                         │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  0:00  ─────── Pass 1 Start ───────                        │
│  │                                                          │
│  │     Quick wins: RBAC, basic NetworkPolicy,              │
│  │     securityContext, existing AppArmor/seccomp          │
│  │                                                          │
│  0:50  ─────── Pass 2 Start ───────                        │
│  │                                                          │
│  │     Tool & multi-step tasks: custom seccomp, PSA,       │
│  │     kube-bench fixes, egress NetworkPolicies,           │
│  │     ServiceAccount hardening                            │
│  │                                                          │
│  1:40  ─────── Pass 3 Start ───────                        │
│  │                                                          │
│  │     Complex: custom Falco rules, incident               │
│  │     investigation, multi-step cluster hardening         │
│  │                                                          │
│  2:00  ─────── Exam End ───────                            │
│                                                             │
│  Reserve 5 min at end for verification!                    │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

Treat these minute marks as guardrails rather than rigid quotas, because task counts and point weights vary across exam forms. If Pass 1 finishes in 35 minutes, you have bought extra time for Pass 2 and Pass 3. If Pass 1 runs past 50 minutes, tighten your skip threshold immediately so you still see every remaining prompt before investing deeply in any single one.

Notice the **5-minute end reserve** at the bottom of the budget. Automated grading checks final cluster state, not your intent. A misspelled namespace, an unmatched `podSelector` label, or a `RoleBinding` subject pointing to `default` instead of the target namespace turns a mostly right solution into zero points. The reserve is not optional polish—it is part of the cost of banking your score.

**Pause and predict:** You finish Pass 1 at 45 minutes with an estimated 35% of the total points verified, and 75 minutes remain on the clock. Are you on track to pass, or in trouble?

You are in a strong position. You have already banked more than half of the passing score using less than 40% of your time, and you have seen every remaining prompt. The only risk at that point is relaxing and sinking 30 minutes into a single complex Pass 3 item before clearing the predictable Pass 2 tasks.

The opposite situation is far more dangerous because of the **sunk-cost trap**. Suppose you spend 20 minutes on a custom Falco rule during Pass 1 and get it halfway working, leaving only 55 minutes for 12 unseen tasks. That half-finished rule feels valuable because of the effort you already paid, yet an unverified rule can still score zero while several 2-minute tasks wait untouched. Break sunk cost mechanically: save your partial file so it does not break the cluster, flag the question, and move on to capture predictable points first.

## The Security Three-Pass Strategy

The three-pass strategy sweeps the exam in order of **certainty**, not question number: quick security wins first, predictable tool or multi-step tasks second, and open-ended investigations last. Its main benefit is removing decision fatigue under pressure—you never waste mental energy inventing a fresh priority rule for each prompt.

Security exams need their own version of the three-pass split because CKS tasks carry more **environmental friction** than pure workload tasks. Two prompts on the same topic can belong in different passes. A single-namespace NetworkPolicy with clear labels is Pass 1; a multi-namespace NetworkPolicy that must restrict egress while preserving CoreDNS lookups is Pass 3. Likewise, applying an existing `appArmorProfile` or `seccompProfile` field is Pass 1, while authoring a custom profile JSON on a worker node, placing it under `/var/lib/kubelet/seccomp/`, and debugging a rejected Pod is Pass 2.

```text
┌─────────────────────────────────────────────────────────────┐
│              CKS THREE-PASS STRATEGY                        │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  PASS 1: Quick Security Wins (40-50 min)                   │
│  Target: 1-3 min per task                                  │
│  ─────────────────────────────────────────────────────────  │
│  ✓ Single-namespace NetworkPolicy                          │
│  ✓ Scoped RBAC Role / RoleBinding fix                      │
│  ✓ Apply existing AppArmor or seccomp profile              │
│  ✓ Set Pod / container securityContext fields              │
│  ✓ Label a namespace for Pod Security Admission            │
│  ✓ Run a Trivy scan and report matching CVEs               │
│                                                             │
│  PASS 2: Tool-Based & Multi-Step Tasks (40-50 min)         │
│  Target: 4-6 min per task                                  │
│  ─────────────────────────────────────────────────────────  │
│  ✓ Write a custom seccomp profile and bind a Pod           │
│  ✓ Configure PSA and verify compliant/blocked Pods         │
│  ✓ Run kube-bench and remediate named findings             │
│  ✓ NetworkPolicy with egress and DNS rules                 │
│  ✓ Harden ServiceAccount + RBAC + token automount          │
│                                                             │
│  PASS 3: Complex Scenarios (20-30 min)                     │
│  Target: 7+ min per task                                   │
│  ─────────────────────────────────────────────────────────  │
│  ✓ Write and test a custom Falco rule                      │
│  ✓ Investigate and remediate a runtime incident            │
│  ✓ Multi-step control-plane or audit hardening             │
│  ✓ Multi-namespace NetworkPolicy with layered selectors    │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

Grouping by pass also cuts **context-switching cost** across the six CKS curriculum domains—Minimize Microservice Vulnerabilities (20%), Supply Chain Security (20%), Monitoring, Logging and Runtime Security (20%), Cluster Setup (15%), Cluster Hardening (15%), and System Hardening (10%) ([CNCF CKS Curriculum](https://github.com/cncf/curriculum)). Each domain uses a distinct vocabulary (RBAC verbs, syscall filters, audit stages, image severities, selector logic). Sweeping quick declarative edits first, structured tool tasks second, and deep investigations third keeps your working memory calm and accurate.

**Stop and think:** Question 1 asks you to write a custom Falco rule to detect cryptomining, worth 7% of the exam. Do you solve it immediately or flag it?

Flag it and move on unless you have recently rehearsed that exact rule pattern and can see an immediate one-command trigger to verify the alert. Seven percent is attractive, but an uncertain 7% that eats 18 minutes can cost you three 4% quick wins that are worth 12% combined.

## Classify Any Task in 30 Seconds

A three-pass strategy works only if you can sort each prompt fast enough to stay on schedule. In the first 30 seconds of reading a task, check three concrete signals:

1. **Scope:** How many namespaces, clusters, or objects does the prompt touch?
2. **Friction:** Does it require SSH to a node, editing a static Pod manifest (with a restart wait), writing a host-level profile file, or running an unfamiliar CLI tool?
3. **Verification clarity:** Can you name the exact one-line verification command before typing your first edit?

If a task touches one namespace, needs no node restart, and has an obvious verification command, solve it in Pass 1. If it coordinates multiple objects, edits a node file, or restarts a static Pod, mark it Pass 2. If the root cause or exact rule syntax is not yet clear after 30 seconds, mark it Pass 3 and keep scanning.

### Quick Tasks (Pass 1 — 1 to 3 Minutes)

| Prompt Signal | Typical Action | Typical Time |
|---------------|----------------|--------------|
| "Set `runAsNonRoot` / drop capabilities" | Edit `securityContext` on one workload | 1–2 min |
| "Allow traffic from pod A to pod B" | Single-namespace `NetworkPolicy` | 2–3 min |
| "Grant SA permission to list pods" | Imperative `Role` + `RoleBinding` | 2–3 min |
| "Apply existing AppArmor / seccomp profile" | Set `appArmorProfile` or `seccompProfile` field | 1–2 min |
| "Scan image with Trivy for CRITICAL CVEs" | Run `trivy image`, record/act on output | 2–3 min |

*Note on API fields:* Both `securityContext.seccompProfile` (stable since Kubernetes v1.19) and `securityContext.appArmorProfile` (beta in v1.30, stable since Kubernetes v1.31) are first-class fields on Kubernetes {{exam-version cks}}—do not use the deprecated beta AppArmor annotations ([AppArmor tutorial](https://v1-37.docs.kubernetes.io/docs/tutorials/security/apparmor/), [Seccomp tutorial](https://v1-37.docs.kubernetes.io/docs/tutorials/security/seccomp/)). <!-- exam-version-literal: historical 1.19 1.30 1.31 -->

### Medium Tasks (Pass 2 — 4 to 6 Minutes)

| Prompt Signal | Typical Action | Typical Time |
|---------------|----------------|--------------|
| "Create a custom seccomp profile" | Write JSON under `/var/lib/kubelet/seccomp/`, bind Pod | 4–5 min |
| "Fix specific kube-bench failures" | Run check, edit manifest/kubelet config, wait for reload | 5–6 min |
| "Enforce Pod Security Admission" | Label namespace + verify rejected and compliant Pods | 4–5 min |
| "Restrict ServiceAccount access" | Disable token automount + bind minimal Role | 4–5 min |
| "Restrict ingress and egress" | Multi-rule `NetworkPolicy` including DNS egress | 5–6 min |

Pod Security Admission (stable since Kubernetes v1.25) uses `pod-security.kubernetes.io/enforce`, `audit`, and `warn` namespace labels ([Pod Security Admission](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-admission/)). <!-- exam-version-literal: historical 1.25 --> Always budget a minute to test both a blocked and an accepted Pod so you prove enforcement rather than just label spelling.

### Complex Tasks (Pass 3 — 7+ Minutes)

| Prompt Signal | Typical Action | Typical Time |
|---------------|----------------|--------------|
| "Write a Falco rule to detect..." | Custom condition + output format + live trigger test | 7–10 min |
| "Investigate runtime incident" | Inspect logs, audit trail, processes, then remediate | 8–12 min |
| "Harden cluster based on audit / CIS" | Multi-component edits across API server and nodes | 10–15 min |
| "Isolate compromised multi-ns workload" | Analysis + cross-namespace `NetworkPolicy` | 8–10 min |

### Worked Example: First-Scan Triage of Eight Tasks

Suppose your first scan surfaces eight independent prompts. Rather than solving Question 1 automatically, you build a compact triage map in under two minutes:

| Task | 30-Second Signal | Pass | Verification Command Idea |
|------|------------------|------|---------------------------|
| A | One ServiceAccount, one verb, one resource | Pass 1 | `kubectl auth can-i list pods -n <ns> --as=...` |
| B | Two `securityContext` fields on one Pod | Pass 1 | Rendered `securityContext` + `Running` status |
| C | Custom Falco rule with unfamiliar event field | Pass 3 | Trigger event + inspect Falco log line |
| D | Trivy scan reporting `CRITICAL` CVEs on one image | Pass 1 | `trivy image --severity CRITICAL <image>` output |
| E | Custom seccomp JSON profile on worker node | Pass 2 | Pod starts + `/proc/1/status` shows `Seccomp: 2` |
| F | `kube-bench` fix editing `kube-apiserver.yaml` | Pass 2 | API server restarts + finding passes on re-run |
| G | Multi-namespace NetworkPolicy with DNS egress | Pass 3 | Positive and negative `wget`/`nslookup` probes |
| H | Pod Security Admission `restricted` namespace | Pass 2 | Labels + `--dry-run=server` rejects insecure Pod |

Notice two traps in this scan: read the entire prompt before classifying (a "Trivy" task that asks you to edit a Dockerfile and rebuild is Pass 2, not Pass 1), and calibrate estimates to your own speed (include static Pod restart time for `kube-bench` edits). On the exam scratchpad, condense that map to one line: `P1: A RBAC, B ctx, D Trivy | P2: H PSA, E seccomp, F bench | P3: C Falco, G netpol`.

### The Stall Checkpoint

When a Pass 1 verification fails, separate **mechanical errors** (namespace typo, wrong label, YAML syntax—make one fast repair) from **structural surprises** (image requires root, missing tool, wrong control—flag and move on). After each timed practice run, compare your estimated pass against actual clock time so your triage improves before exam day.

## Exam Documentation, Shortcuts, and Security Templates

The CKS exam is open book, which helps only when you already understand the concept and need exact field names or a YAML skeleton. Reading documentation from scratch while the clock runs is the slowest way to spend exam minutes.

### Allowed CKS Resources (No Home Bookmarks)

In the remote PSI Secure Browser environment, you work inside a clean Linux desktop VM and **cannot import personal browser bookmarks from home**. Instead, practice navigating the allowed sites by heart and using the exam interface's Quick Reference links. Under the [Linux Foundation Allowed Resources policy](https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed), CKS candidates may access:

- Kubernetes Documentation (`https://kubernetes.io/docs/`) and Kubernetes Blog (`https://kubernetes.io/blog/`)
- Falco Documentation (`https://falco.org/docs/`)
- Helm Documentation (`https://helm.sh/docs/`), etcd Documentation (`https://etcd.io/docs/`), and Bom CLI Reference (`https://kubernetes-sigs.github.io/bom/cli-reference/`)
- Task-specific Quick Reference links provided inside the exam UI, plus local `man` pages and `/usr/share/doc`

Notice what is **not** on that general browser allowlist: external documentation sites for **Trivy** (`https://trivy.dev/docs/latest/`) and **kube-bench** (`https://github.com/aquasecurity/kube-bench`). Do not plan on opening those websites in the exam browser unless a task explicitly supplies a link; instead, rehearse their core flags and use `--help` in the terminal.

Key Kubernetes documentation pages to practice navigating on Kubernetes {{exam-version cks}}:

- [Network Policies](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/)
- [Pod Security Standards](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-standards/) and [Pod Security Admission](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-admission/)
- [Seccomp tutorial](https://v1-37.docs.kubernetes.io/docs/tutorials/security/seccomp/)
- [AppArmor tutorial](https://v1-37.docs.kubernetes.io/docs/tutorials/security/apparmor/)
- [Auditing](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/audit/)
- [RBAC authorization](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/rbac/)

### Terminal Setup and `kubectl` Shortcuts

Spend the first 30 seconds of the exam setting up two or three shell shortcuts that you already type by muscle memory—nothing fancy that could surprise you later:

```bash
alias k=kubectl
export do='--dry-run=client -o yaml'
export now='--force --grace-period=0'
```

Interactive aliases save keystrokes when generating manifests (`k -n secure run app --image=busybox:1.36 $do > pod.yaml`) or replacing a Pod cleanly (`k -n secure delete pod web $now`). However, **always write full `kubectl` inside saved scripts and runbooks**, because Bash does not expand aliases in non-interactive shells by default.

### Security Tool Command Patterns

Rehearse the base syntax of each recurring CKS tool so you do not lose minutes remembering flags:

```bash
# Trivy: filter by severity (add --ignore-unfixed only if asked)
trivy image --severity HIGH,CRITICAL <image>

# kube-bench: scope to the target named in the prompt
kube-bench run --targets=master
kube-bench run --targets=node

# Node LSM & kernel checks (on the target worker/control-plane node)
cat /sys/kernel/security/apparmor/profiles
grep SECCOMP /boot/config-$(uname -r)

# Falco custom rules override file and Kubernetes audit log path
# /etc/falco/falco_rules.local.yaml
# /var/log/kubernetes/audit.log
```

Match every flag to the prompt verbatim. If the task asks for `CRITICAL` vulnerabilities only, including `HIGH` produces the wrong answer; if it asks for worker-node CIS findings, `--targets=master` inspects the wrong component ([Trivy CLI docs](https://trivy.dev/docs/latest/docs/target/container_image/), [kube-bench docs](https://github.com/aquasecurity/kube-bench), [Falco rules docs](https://falco.org/docs/concepts/rules/)).

### Reusable YAML Patterns—and Their Traps

Keep two compact YAML skeletons in working memory, along with the real-world caveats that trip up careless copy-pasting.

**1. Hardened `securityContext` skeleton:**

```yaml
securityContext:
  runAsNonRoot: true
  runAsUser: 1000
  readOnlyRootFilesystem: true
  allowPrivilegeEscalation: false
  capabilities:
    drop: ["ALL"]
  seccompProfile:
    type: RuntimeDefault
```

*Trap:* Do not over-harden beyond what the prompt requests. Setting `readOnlyRootFilesystem: true` or `runAsNonRoot: true` breaks images that expect to write to `/var/cache` or bind port 80 as root without a writable `emptyDir` or non-root image variant. Start from the skeleton, then keep only the controls that match the prompt and leave the Pod `Running`.

**2. Default-deny and targeted-allow `NetworkPolicy` skeleton:**

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-ingress
  namespace: <namespace>
spec:
  podSelector: {}
  policyTypes:
  - Ingress
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-api-to-web
  namespace: <namespace>
spec:
  podSelector:
    matchLabels:
      app: web
  policyTypes:
  - Ingress
  ingress:
  - from:
    - podSelector:
        matchLabels:
          app: api
    ports:
    - protocol: TCP
      port: 80
```

*Trap:* **Always inspect live Pod and Namespace labels first** (`kubectl -n <ns> get pods --show-labels`) before writing a `NetworkPolicy`. An applied policy with a misspelled label exits `0` and silently selects nothing ([Network Policies](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/)).

## Exam-Day Checklist, Context Discipline, and Verification Loop

An exam-day checklist must be short enough to run from memory on every task without becoming another document to read:

1. **Switch and verify context/node:** Run the exact `kubectl config use-context <ctx>` command given in the prompt. If a task tells you to `ssh <node>`, check `hostname` before editing files and run `exit` back to the base host as soon as the node work finishes so the next task does not run on the wrong machine.
2. **Restate target state and namespace:** Read the prompt twice and name the namespace, object names, and required end state before typing.
3. **Classify in 30 seconds:** Pass 1 (solve now), Pass 2 (flag for second sweep), or Pass 3 (flag for final sweep).
4. **Apply cleanly, then verify grader-visible state:** Never leave a task after `created` or `configured` without checking actual cluster behavior.
5. **Protect the 5-minute reserve:** Re-check flagged tasks, contexts, and Pod status before submitting.

### Key Control-Plane and Security Paths

> **Warning:** Editing `/etc/kubernetes/manifests/kube-apiserver.yaml` or `/var/lib/kubelet/config.yaml` with a typo stops the API server or kubelet and can make the cluster unreachable. Always copy the file to a backup path **outside** `/etc/kubernetes/manifests/` (such as `$HOME/kube-apiserver.yaml.bak`) before editing—kubelet attempts to run every YAML file left inside `/etc/kubernetes/manifests/`.

| Component / Artifact | Typical Exam Path or Location |
|----------------------|-------------------------------|
| API server static Pod manifest | `/etc/kubernetes/manifests/kube-apiserver.yaml` |
| kubelet configuration | `/var/lib/kubelet/config.yaml` |
| Audit policy & log (check API server flags) | `/etc/kubernetes/audit-policy.yaml`, `/var/log/kubernetes/audit.log` |
| kubelet seccomp profiles root | `/var/lib/kubelet/seccomp/` |
| AppArmor profiles on node | `/etc/apparmor.d/` |
| Falco custom rules override | `/etc/falco/falco_rules.local.yaml` |
| CLI tools (`trivy`, `kube-bench`, `falco`, `bom`) | Pre-installed on the designated host or linked in the task prompt |

Always confirm paths against the task prompt and live process flags (`ps aux | grep kube-apiserver` or the static Pod manifest) rather than assuming every cluster uses identical defaults.

### Explicit Skip Rule

Flag a task immediately and move on during Pass 1 if:

- It requires writing a custom Falco condition or investigating an open-ended runtime incident.
- It requires editing control-plane static manifests and waiting for component restarts while quick wins remain unseen.
- You still cannot name the verification command after 30 seconds of reading.

### Fast Verification Loop

Use the smallest command that proves what the grader actually inspects:

```bash
# Workload running in the right namespace
kubectl -n <ns> get pods

# NetworkPolicy selector and rules
kubectl -n <ns> describe networkpolicy <name>

# Effective RBAC decision (test both allowed and denied actions)
kubectl auth can-i <verb> <resource> -n <ns> --as=system:serviceaccount:<ns>:<sa>

# Rendered securityContext (after defaults and admission)
kubectl -n <ns> get pod <name> -o jsonpath='{.spec.containers[0].securityContext}{"\n"}'

# Pod Security Admission enforcement (without leaving a leftover Pod)
kubectl -n <ns> run test-psa --image=nginx:1.27-alpine --dry-run=server
```

`kubectl auth can-i` queries the API server's actual authorizer (`yes` exits 0; `no` exits 1), which catches `RoleBinding` subject-namespace typos that reading the `Role` alone misses ([`kubectl auth can-i`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_auth/kubectl_auth_can-i/)). Reading the rendered Pod spec catches defaults and admission rejections that your local YAML file cannot show.

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|---------|----------------|---------------|
| Solving Question 1 no matter how hard | Treating exam order as priority order | Classify every prompt in 30 seconds; flag Pass 2/3 tasks during Pass 1 |
| Running commands in the wrong context or node | Forgetting `use-context` or staying SSH'd into a previous node | Verify `kubectl config current-context` and `hostname` at the start of every task, and `exit` after node tasks |
| Leaving a backup YAML inside `/etc/kubernetes/manifests/` | Copying `kube-apiserver.yaml` to `kube-apiserver.yaml.bak` in the same folder | Store backups in `$HOME/` or `/tmp/`, never inside `staticPodPath` |
| Applying a NetworkPolicy without checking labels | Guessing `app: web` from memory | Run `kubectl -n <ns> get pods --show-labels` before drafting YAML |
| Skipping verification after `apply` exits `0` | Confusing valid YAML syntax with working security enforcement | Run one grader-visible check (`auth can-i`, `describe`, `--dry-run=server`, or live probe) before moving on |
| Over-hardening beyond the prompt | Adding `readOnlyRootFilesystem` or `runAsNonRoot` when not asked | Apply the exact controls requested and confirm the Pod stays `Running` |
| Counting on unallowed websites in the exam browser | Practicing with Trivy/kube-bench web docs instead of `--help` | Rehearse `trivy --help`, `kube-bench --help`, and allowed `kubernetes.io/docs/` navigation |

## Quiz

<details><summary>Question 1: Thirty minutes into the exam you have finished six Pass 1 tasks. The next prompt asks you to write a custom seccomp JSON profile on a worker node and bind it to a Deployment. What should you do?</summary>

Flag it for Pass 2 and finish your Pass 1 sweep. Custom seccomp profiles involve SSHing to the node, writing JSON under `/var/lib/kubelet/seccomp/`, setting `localhostProfile`, and verifying Pod startup—predictable work, but slower than remaining 1–3 minute Pass 1 wins.
</details>

<details><summary>Question 2: With 30 minutes left, five tasks remain: a custom Falco rule, a runtime incident investigation, a multi-namespace NetworkPolicy, a kube-bench fix, and a Pod Security Admission setup. How do you order them?</summary>

Take Pod Security Admission and kube-bench first if practiced (predictable mechanics and verification), then a time-boxed multi-namespace NetworkPolicy if labels and DNS needs are clear. Leave Falco and open-ended incident response for last because their debugging variance is highest.
</details>

<details><summary>Question 3: You apply a NetworkPolicy worth 6%, see <code>created</code>, and move on. At the end you discover a misspelled <code>podSelector</code> label. Why did <code>kubectl apply</code> accept it, and what prevents this?</summary>

`kubectl apply` checks schema validity, not whether a selector matches live Pods—an unmatched selector silently enforces nothing. Inspect `kubectl -n <ns> get pods --show-labels` first, then run `kubectl -n <ns> describe networkpolicy <name>` (and a live probe when time permits) before leaving the task.
</details>

<details><summary>Question 4: Why does dividing 120 minutes equally across all tasks underperform a three-pass budget on CKS?</summary>

Equal time ignores task variance: a 90-second `securityContext` edit and a 12-minute runtime investigation do not carry the same risk. A three-pass budget banks predictable points first to protect the 67% passing line before investing in uncertain investigations.
</details>

<details><summary>Question 5: Before editing <code>/etc/kubernetes/manifests/kube-apiserver.yaml</code> for a kube-bench fix, where must you save the backup and why?</summary>

Outside `/etc/kubernetes/manifests/`, such as `$HOME/kube-apiserver.yaml.bak`. The kubelet watches `staticPodPath` and attempts to run every manifest file inside it, so a `.bak` copy left in that directory causes conflicting static Pod startup failures.
</details>

<details><summary>Question 6: A prompt asks only for <code>runAsNonRoot: true</code> and <code>runAsUser: 1000</code>. Should you also add <code>readOnlyRootFilesystem: true</code> and drop <code>ALL</code> capabilities from your hardened template?</summary>

No—apply only the controls requested unless the workload also needs them. Extra restrictions like `readOnlyRootFilesystem: true` can crash a container that writes temporary files, turning a passing answer into a `CrashLoopBackOff` failure.
</details>

<details><summary>Question 7: In a practice exam, a Trivy scan task took 9 minutes because you forgot <code>trivy.dev</code> is not on the general CKS browser allowlist. How do you fix this before exam day?</summary>

Rehearse `trivy image --severity HIGH,CRITICAL <image>` and `trivy image --help` offline, and align your study routine with the official Linux Foundation Allowed Resources list (`kubernetes.io/docs/`, `falco.org/docs/`, etc.) so you never depend on an unallowed site.
</details>

---

## Hands-On Exercise

This timed drill practices the CKS three-pass workflow—Pass 1 quick wins, Pass 2 admission and label-checked networking, and a Pass 3 multi-defect audit—inside a disposable single-node [kind](https://kind.sigs.k8s.io/) cluster (`kubedojo-cks04`) pinned to Kubernetes 1.37 ([kind v0.33.0 release notes](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0)). You need `kind` `v0.33.0`, `kubectl` within one minor version of `1.37` (`1.36`–`1.38`, per the [Version Skew Policy](https://v1-37.docs.kubernetes.io/releases/version-skew-policy/#kubectl)), and a running Docker daemon. <!-- exam-version-literal: example 1.37 -->

Set a 15-minute timer before Task 1 and classify each task's pass before opening the solution. Third-party CLI tools (`trivy`, `kube-bench`, `falco`) and host-kernel AppArmor enforcement are not installed in a stock `kind` node and are practiced in Modules 0.2 and 0.3; this drill exercises core Kubernetes security controls natively enforced on Kubernetes {{exam-version cks}}.

### Setup

```bash
kind get clusters            # kubedojo-cks04 must not be in the list, otherwise run Cleanup first
export KUBECONFIG="$HOME/kubedojo-cks04.yaml"    # this terminal talks only to the practice cluster
kind create cluster --name kubedojo-cks04 --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 --wait 2m
kubectl get nodes
```

In another terminal, run the export line first.

---

### Task 1 (Pass 1 — 2 min): Namespace Isolation and Default-Deny Ingress

**Goal:** Create namespace `secure` and apply a `NetworkPolicy` named `deny-all` that blocks all ingress traffic to every Pod in `secure`.

<details><summary>Hint</summary>

Create the namespace imperatively, then apply a `networking.k8s.io/v1` `NetworkPolicy` in `secure` with an empty `podSelector: {}` and `policyTypes: [Ingress]`.
</details>

<details><summary>Solution</summary>

```bash
kubectl create namespace secure
kubectl apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: deny-all
  namespace: secure
spec:
  podSelector: {}
  policyTypes: [Ingress]
EOF
```

</details>

**Check:**

```bash
kubectl -n secure get networkpolicy deny-all
kubectl -n secure describe networkpolicy deny-all | grep -E 'PodSelector|Policy Types'
```

You should see `deny-all` listed in `secure`, with `PodSelector: <none>` (matching all Pods) and `Policy Types: Ingress`. If `NotFound` appears or `PodSelector` restricts to a specific label, re-apply the policy in namespace `secure` with `podSelector: {}`.

---

### Task 2 (Pass 1 — 2 min): Least-Privilege RBAC Verified With `auth can-i`

**Goal:** In namespace `secure`, create ServiceAccount `app-sa`, Role `pod-reader` granting `get`, `list`, and `watch` on `pods`, and RoleBinding `read-pods` binding `app-sa` to `pod-reader`.

<details><summary>Hint</summary>

Use the three imperative `kubectl create` commands (`serviceaccount`, `role`, `rolebinding`) with `--serviceaccount=secure:app-sa`, then verify both an allowed and a denied permission with `kubectl auth can-i`.
</details>

<details><summary>Solution</summary>

```bash
kubectl -n secure create serviceaccount app-sa
kubectl -n secure create role pod-reader --verb=get,list,watch --resource=pods
kubectl -n secure create rolebinding read-pods --role=pod-reader --serviceaccount=secure:app-sa
```

</details>

**Check:**

```bash
kubectl auth can-i list pods -n secure --as=system:serviceaccount:secure:app-sa
kubectl auth can-i get secrets -n secure --as=system:serviceaccount:secure:app-sa
```

The first command prints `yes` (exit 0) and the second prints `no` (exit 1). If the first prints `no`, check the subject namespace in `read-pods`; if the second prints `yes`, your Role grants more than `pods`.

---

### Task 3 (Pass 1 — 2 min): Harden a Pod `securityContext` With Seccomp

**Goal:** Deploy Pod `hardened-app` (`busybox:1.36`, `sleep 3600`) in namespace `secure` with `runAsNonRoot: true`, `runAsUser: 1000`, `readOnlyRootFilesystem: true`, `allowPrivilegeEscalation: false`, `capabilities.drop: ["ALL"]`, and `seccompProfile.type: RuntimeDefault`.

<details><summary>Hint</summary>

Set all six controls inside the container `securityContext` (including `seccompProfile.type: RuntimeDefault`), wait a few seconds for `hardened-app` to reach `Running`, then inspect both its rendered `securityContext` and `/proc/1/status` (`Seccomp: 2` confirms filter mode).
</details>

<details><summary>Solution</summary>

```bash
kubectl apply -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: hardened-app
  namespace: secure
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ["sleep", "3600"]
    securityContext:
      runAsNonRoot: true
      runAsUser: 1000
      readOnlyRootFilesystem: true
      allowPrivilegeEscalation: false
      capabilities: {drop: ["ALL"]}
      seccompProfile: {type: RuntimeDefault}
EOF
```

</details>

**Check:**

```bash
kubectl -n secure get pod hardened-app -o jsonpath='{.spec.containers[0].securityContext}{"\n"}'
kubectl -n secure exec hardened-app -- grep '^Seccomp:' /proc/1/status
```

You should see the JSON `securityContext` containing all six fields and `Seccomp:	2` (kernel filter mode, `SECCOMP_MODE_FILTER`). If `Seccomp:` prints `0` or the Pod stays in `CreateContainerConfigError`, check `seccompProfile.type` and `runAsUser`.

---

### Task 4 (Pass 2 — 4 min): Enforce Pod Security Admission on a Namespace

**Goal:** Create namespace `psa-strict`, label it to enforce and warn on the `restricted` Pod Security Standard, and verify live admission rejects an unhardened Pod via server-side dry run.

<details><summary>Hint</summary>

Apply `pod-security.kubernetes.io/enforce=restricted` and `pod-security.kubernetes.io/warn=restricted` with `kubectl label namespace`, then test a bare `kubectl run ... --dry-run=server`.
</details>

<details><summary>Solution</summary>

```bash
kubectl create namespace psa-strict
kubectl label namespace psa-strict pod-security.kubernetes.io/enforce=restricted pod-security.kubernetes.io/warn=restricted
```

</details>

**Check:**

```bash
kubectl get ns psa-strict --show-labels
kubectl -n psa-strict run blocked-test --image=nginx:1.27-alpine --dry-run=server
```

The first command shows both `pod-security.kubernetes.io/enforce=restricted` and `warn=restricted` labels, and the second exits non-zero with `violates PodSecurity "restricted:latest"`. If the second command prints `pod/blocked-test created (server dry run)`, the `enforce=restricted` label is missing or misspelled.

---

### Task 5 (Pass 2 — 4 min): Inspect Labels First, Then Open One NetworkPolicy Path

**Goal:** In namespace `secure`, launch `web` (`nginx:1.27-alpine`, label `app=web`) and `client` (`busybox:1.36`, label `app=api`), inspect their live labels, and create `NetworkPolicy` `allow-api-to-web` allowing only `app=api` Pods to reach `app=web` on TCP port 80 while `deny-all` keeps every other Pod blocked.

<details><summary>Hint</summary>

Run `kubectl -n secure get pods --show-labels` before applying `allow-api-to-web`, then verify live HTTP access from `client` to `web`'s Pod IP using `wget`.
</details>

<details><summary>Solution</summary>

```bash
kubectl -n secure run web --image=nginx:1.27-alpine --labels=app=web
kubectl -n secure run client --image=busybox:1.36 --labels=app=api -- sleep 3600
kubectl -n secure get pods --show-labels
kubectl apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-api-to-web
  namespace: secure
spec:
  podSelector: {matchLabels: {app: web}}
  policyTypes: [Ingress]
  ingress:
  - from: [{podSelector: {matchLabels: {app: api}}}]
    ports: [{protocol: TCP, port: 80}]
EOF
```

</details>

**Check:**

```bash
kubectl -n secure describe networkpolicy allow-api-to-web | grep -E 'PodSelector|Port'
kubectl -n secure exec client -- wget -q -O - -T 3 "http://$(kubectl -n secure get pod web -o jsonpath='{.status.podIP}')" | grep -o '<title>[^<]*</title>'
```

You should see `PodSelector: app=web`, `Port: 80/TCP`, `PodSelector: app=api`, and `<title>Welcome to nginx!</title>`. If `wget` times out or `grep` exits non-zero, check that `web` and `client` are `Running` and their labels match the policy selectors.

---

### Challenge (Pass 3 — 6 min): Audit and Repair Three Silent Exam Defects

A rushed candidate left three silent mistakes in namespace `triage`: ServiceAccount `auditor` still automounts tokens, RoleBinding `auditor-cm` references `default:auditor` instead of `triage:auditor`, and NetworkPolicy `protect-web` selects `app: wb` instead of `app: web`.

First, create the broken state:

```bash
kubectl create namespace triage
kubectl -n triage create serviceaccount auditor
kubectl -n triage create role cm-lister --verb=list --resource=configmaps
kubectl -n triage create rolebinding auditor-cm --role=cm-lister --serviceaccount=default:auditor
kubectl apply -f - <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: protect-web
  namespace: triage
spec:
  podSelector: {matchLabels: {app: wb}}
  policyTypes: [Ingress]
EOF
```

**Goal:** Disable token automounting on `serviceaccount/auditor`, fix `rolebinding/auditor-cm` so `system:serviceaccount:triage:auditor` can list ConfigMaps in `triage`, and fix `networkpolicy/protect-web` to select `app: web`.

<details><summary>Hint</summary>

Patch `serviceaccount/auditor` with `{"automountServiceAccountToken": false}`, recreate `rolebinding/auditor-cm` with `--serviceaccount=triage:auditor`, and merge-patch `networkpolicy/protect-web`'s `spec.podSelector.matchLabels.app` to `"web"`.
</details>

<details><summary>Solution</summary>

```bash
kubectl -n triage patch serviceaccount auditor -p '{"automountServiceAccountToken": false}'
kubectl -n triage delete rolebinding auditor-cm
kubectl -n triage create rolebinding auditor-cm --role=cm-lister --serviceaccount=triage:auditor
kubectl -n triage patch networkpolicy protect-web --type=merge -p '{"spec":{"podSelector":{"matchLabels":{"app":"web"}}}}'
```

</details>

**Check:**

```bash
kubectl -n triage get sa auditor -o jsonpath='{.automountServiceAccountToken}{"\n"}'
kubectl auth can-i list configmaps -n triage --as=system:serviceaccount:triage:auditor
kubectl -n triage get networkpolicy protect-web -o jsonpath='{.spec.podSelector.matchLabels.app}{"\n"}'
```

You should see `false`, `yes`, and `web`. An empty first line means token automounting is still unset, `no` means `auditor-cm` still binds the wrong namespace, and `wb` means the NetworkPolicy selector typo remains.

---

### Cleanup

```bash
kind delete cluster --name kubedojo-cks04
rm -f "$HOME/kubedojo-cks04.yaml"
```

## Sources

- [Certified Kubernetes Security Specialist (CKS)](https://training.linuxfoundation.org/certification/certified-kubernetes-security-specialist/) — Linux Foundation exam duration (2 hours), passing score (67%), CKA prerequisite, and exam version
- [CKA, CKAD, and CKS FAQ](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks) — Exam environment version and format rules
- [Linux Foundation Certification Allowed Resources](https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed) — Official in-exam documentation allowlist for CKS
- [CNCF Curriculum Repository](https://github.com/cncf/curriculum) — Official CKS exam domain weights
- [Kubernetes Network Policies](https://v1-37.docs.kubernetes.io/docs/concepts/services-networking/network-policies/) — Selectors, default-deny, and additive rule semantics
- [Kubernetes Pod Security Standards](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-standards/) and [Pod Security Admission](https://v1-37.docs.kubernetes.io/docs/concepts/security/pod-security-admission/) — `enforce`, `audit`, and `warn` namespace labels
- [Kubernetes RBAC Authorization](https://v1-37.docs.kubernetes.io/docs/reference/access-authn-authz/rbac/) and [`kubectl auth can-i`](https://v1-37.docs.kubernetes.io/docs/reference/kubectl/generated/kubectl_auth/kubectl_auth_can-i/) — Roles, RoleBindings, and live authorization verification
- [Kubernetes Auditing](https://v1-37.docs.kubernetes.io/docs/tasks/debug/debug-cluster/audit/) — Audit policies and API server flags
- [Restrict a Container's Syscalls with seccomp](https://v1-37.docs.kubernetes.io/docs/tutorials/security/seccomp/) — `seccompProfile` (`RuntimeDefault`, `Localhost`) and `/var/lib/kubelet/seccomp/`
- [Restrict a Container's Access to Resources with AppArmor](https://v1-37.docs.kubernetes.io/docs/tutorials/security/apparmor/) — Native `appArmorProfile` field (beta v1.30, stable v1.31) <!-- exam-version-literal: historical 1.30 1.31 -->
- [Trivy Documentation](https://trivy.dev/docs/latest/) — Container image vulnerability scanning CLI
- [kube-bench](https://github.com/aquasecurity/kube-bench) — CIS Kubernetes Benchmark runner and targets
- [Falco Documentation](https://falco.org/docs/) — Runtime security rules and `/etc/falco/falco_rules.local.yaml`
- [Killercoda Scenario: CKS Exam Strategy](https://killercoda.com/kubedojo/scenario/cks-0.4-exam-strategy)

## Next Module

[Module 1.1: Network Policies](../../part1-cluster-setup/module-1.1-network-policies/) — Start Part 1 by turning the exam strategy into concrete network isolation skills.
