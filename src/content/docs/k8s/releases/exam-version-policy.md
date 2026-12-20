---
title: "Exam version policy"
description: "Dual-track rules: exam-pinned certifications vs latest-stable Release Radar."
sidebar:
  order: 2
  label: "Exam version policy"
---

KubeDojo runs **two tracks** on purpose. Mixing them is how learners fail exams and how agents rewrite the wrong files.

## Track A — Exam pin (certifications)

| Field | Value |
|-------|-------|
| Current performance-based pin | **Kubernetes 1.37** |
| Applies to (1.37 live cluster) | CKA, CKAD, CKS, CKNE, CNPE |
| Multiple-choice (no pinned cluster minor) | KCNA, KCSA |
| Verified | 2026-11-28 (LF FAQ, product pages, and Important Instructions) |
| Source of truth | `docs/pins/kubernetes.yaml` → `exam_pin` |

### Verified per-exam versions (2026-11-28)

| Exam | Format | Exam environment version | Official LF source |
|------|--------|--------------------------|--------------------|
| **CKA** | Performance-based | **Kubernetes v1.37** | [LF FAQ](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks#what-application-version-is-running-in-the-exam-environment) · [CKA page](https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/) |
| **CKAD** | Performance-based | **Kubernetes v1.37** | [LF FAQ](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks#what-application-version-is-running-in-the-exam-environment) · [CKAD page](https://training.linuxfoundation.org/certification/certified-kubernetes-application-developer-ckad/) |
| **CKS** | Performance-based | **Kubernetes v1.37** | [LF FAQ](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks#what-application-version-is-running-in-the-exam-environment) · [CKS page](https://training.linuxfoundation.org/certification/certified-kubernetes-security-specialist/) |
| **CKNE** | Performance-based | **Kubernetes v1.37** | [Important Instructions: CKNE](https://docs.linuxfoundation.org/tc-docs/certification/important-instructions-ckne) · [CKNE page](https://training.linuxfoundation.org/certification/certified-kubernetes-network-engineer-ckne/) |
| **CNPE** | Performance-based | **Kubernetes v1.37** | [Important Instructions: CNPE](https://docs.linuxfoundation.org/tc-docs/certification/important-instructions-cnpe) · [CNPE page](https://training.linuxfoundation.org/certification/certified-cloud-native-platform-engineer-cnpe/) |
| **KCNA** | Multiple choice | No pinned cluster minor | [KCNA page](https://training.linuxfoundation.org/certification/kubernetes-cloud-native-associate/) · [Multiple Choice FAQ](https://docs.linuxfoundation.org/tc-docs/certification/faq-mc) |
| **KCSA** | Multiple choice | No pinned cluster minor | [KCSA page](https://training.linuxfoundation.org/certification/kubernetes-and-cloud-native-security-associate-kcsa/) · [Multiple Choice FAQ](https://docs.linuxfoundation.org/tc-docs/certification/faq-mc) |

**Rules**

- Cert modules teach the **exam environment** version, not “whatever is newest on kubernetes.io”.
- Upstream GA of a new Kubernetes minor does **not** by itself authorize a cert-corpus rewrite.
- Bump an exam’s pin only after web-verified evidence on the same day that the Linux Foundation / CNCF exam environment moved.
- The LF note that exam environments “align with the most recent K8s minor version within approximately 4 to 8 weeks” is a **forecast**. It is not proof that today’s exam already moved.

### How to verify the exam pin

Agents and editors must re-check these official pages on the same day before changing `exam_pin` (performance-based exams require FAQ/Important Instructions and product pages to agree where both publish a version):

| Source | What to read |
|--------|----------------|
| [LF FAQ — exam environment](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks#what-application-version-is-running-in-the-exam-environment) | “What application version is running in the Exam Environment?” (CKA, CKAD, CKS) |
| [CKA](https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/) | “The exam is based on Kubernetes v…” |
| [CKAD](https://training.linuxfoundation.org/certification/certified-kubernetes-application-developer-ckad/) | same sentence |
| [CKS](https://training.linuxfoundation.org/certification/certified-kubernetes-security-specialist/) | same sentence |
| [Important Instructions: CKNE](https://docs.linuxfoundation.org/tc-docs/certification/important-instructions-ckne) | “The CKNE environment is currently running Kubernetes v…” |
| [Important Instructions: CNPE](https://docs.linuxfoundation.org/tc-docs/certification/important-instructions-cnpe) | “The CNPE environment is currently running Kubernetes v…” |
| [Multiple Choice FAQ](https://docs.linuxfoundation.org/tc-docs/certification/faq-mc) | Confirms multiple-choice format for KCNA and KCSA (no live cluster minor pinned) |

Re-verified **2026-11-28**: CKA, CKAD, CKS, CKNE, and CNPE run **Kubernetes v1.37**; KCNA and KCSA are multiple-choice exams with no pinned cluster minor. Record the date, official URL, and a verbatim quote per exam in `docs/pins/kubernetes.yaml` whenever any pin moves.

Link here from exam hub and strategy pages rather than duplicating separate version stories per lesson.

### Writing the exam version in lessons

Lessons in English and Ukrainian state the exam environment version with a marker instead of a number:

```markdown
The CKA exam environment runs Kubernetes {{exam-version cka}}.
Іспит CKA працює на Kubernetes {{exam-version cka}}.
```

The build replaces `{{exam-version cka}}` with that exam's `kubernetes_minor` from `docs/pins/kubernetes.yaml`, so an exam bump is a pin edit. The keys are the performance-based exams in the pin: `cka`, `ckad`, `cks`, `ckne`, `cnpe`.

- The marker renders the minor only, for example `1.37`. Write "Kubernetes" or "v" around it as the sentence needs.
- Use it in body prose, lists, tables, quiz `<summary>` text, and asides. Code blocks and inline code are never changed, so a code example can show the raw marker.
- The build fails on an unknown or malformed key, on an exam without a pinned minor (KCNA, KCSA), and on a marker in a heading, a link or image target, or frontmatter.
- The marker states what the **exam** runs. It does not claim a lab was tested on that version. Keep lab versions explicit: a kind node image, a kubeadm `kubernetesVersion`, or a versioned docs link names its own version.

### Version literals check

CI (`node scripts/quality/check-exam-version-literals.mjs`) rejects new hard-coded Kubernetes minors such as `1.35`, `v1.35`, `1.35.8`, or `1.35+` in CKA, CKAD, and CKS lesson prose, in both languages. Code and inline code are not checked. Every minor counts, not only the current pin, so a stale minor is still caught after the pin moves.

Two narrow exceptions keep a literal in prose. Add the comment to the same paragraph, table cell, or HTML block, naming each minor it covers:

| Comment | Use for |
|---------|---------|
| `<!-- exam-version-literal: historical 1.33 -->` | A dated fact about a past release, such as "became stable in 1.33" |
| `<!-- exam-version-literal: example 1.35 -->` | Prose tied to a version-specific artifact: a kind node image, a kubeadm config, a versioned docs link, a version-skew or compatibility example, or another project's own version number (for example Istio 1.32) |

The check reports an exception with another reason, or one that names a minor its block does not contain.

Existing occurrences are grandfathered one by one in `scripts/quality/exam-version-literal-baseline.yaml` (path, literal, and the nearby text). A new literal fails even in a file that has baseline entries. When a lesson is renewed, convert its exam-version claims to the marker, annotate historical and example literals, and drop the file's entries with `node scripts/quality/check-exam-version-literals.mjs --prune`. The check also fails on an entry whose literal is gone, and `--prune` only removes entries, so the baseline shrinks with each renewal and never grows.

## Track B — Latest-stable (Release Radar)

| Field | Value |
|-------|-------|
| Supported minors | **1.38, 1.37, 1.36** as of 2026-12-20 ([check upstream branches](https://kubernetes.io/releases/)) |
| Home | [Release Radar](/k8s/releases/) |
| Source of truth | `docs/pins/kubernetes.yaml` → `latest_stable_track` |

**Rules**

- Teach **deltas**: Stable graduations, removals, on-by-default betas that change operator behavior.
- Do **not** clone CKA/CKAD/CKS per minor.
- When a minor leaves upstream support, archive it on the Release Radar index; keep history, drop “supported now”.

## Shared fundamentals

Pods, Deployments, Services, RBAC, scheduling basics, and troubleshooting method stay in the cert and prerequisites tracks. Release Radar assumes that foundation and shows **what changed**.

## What agents must not do

- Rewrite every cert module on each Kubernetes minor.
- Treat `busybox:1.36` image tags as a cluster version pin.
- Document every alpha feature as production guidance.
- Silently bump `exam_pin` without LF/CNCF verification.

Standing playbook: `docs/release-maintenance/kubernetes-minor-release-playbook.md`.
