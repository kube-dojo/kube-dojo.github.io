# Modern DevOps 1.6 baseline editorial (#2278)

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google, native AGY, high effort, read-only) |
| Task and run nonce | `turn-kd-39-md16prep-ed1`, `2400febb669d4a30afe27b3f43827e5a` |
| Pinned head | `f4de804f03b19e6eaf25842403d67f2ca71e0540` |
| Page SHA-256 | `3927a1a9346cf9b599f02ca81c48de6f94711f417951af196cb12008489095c1` |
| Page lines | 882 |
| Finished UTC | `2026-12-09T05:01:40.136426+00:00` |
| Sealed reply SHA-256 | `3063cf4337dc325b9a35da6014226936193bd8d6caf041bdb42ec4491903edd1` |
| Verdict | NEEDS_CHANGES, D 25/40 and L 9/25 |

The reply is reproduced verbatim with local checkout locations redacted. This call is the baseline editorial, not the review of record.

---

### Target Verification

Verified in `[redacted]` via `git status --short --branch && git rev-parse HEAD && sha256sum src/content/docs/prerequisites/modern-devops/module-1.6-devsecops.md && wc -l src/content/docs/prerequisites/modern-devops/module-1.6-devsecops.md && date -u`:

- **Checked-out commit**: `f4de804f03b19e6eaf25842403d67f2ca71e0540` (worktree branch `agy/turn-kd-39-md16prep-ed1`; matches the requested commit SHA)
- **Target page**: [module-1.6-devsecops.md]([redacted]/src/content/docs/prerequisites/modern-devops/module-1.6-devsecops.md)
- **Page SHA-256**: `3927a1a9346cf9b599f02ca81c48de6f94711f417951af196cb12008489095c1` (matches expected)
- **Line count**: `882` (matches expected)
- **UTC read timestamp**: `Wed Dec  9 04:56:40 AM UTC 2026` (`2026-12-09T04:56:40Z`)
- **Exam pin checked**: [kubernetes.yaml]([redacted]/docs/pins/kubernetes.yaml) (`exam_pin.kubernetes_minor: "1.37"`, `supported_minors: ["1.37", "1.36", "1.35"]`, verified `2026-11-28`)

---

## 1. Verdict and Score Tables

**Verdict:** `NEEDS_CHANGES`

- **Citation Gate**: **FAIL** (uncited war-story scope specifics, missing primary sources for NIST SP 800-218, Sigstore 2021 history, K8s 1.25 PSP removal, KubeLinter, Kubescape, NSA-CISA guidance, and SOPS, plus invented scanner outputs).
- **Module Rubric**: **25/40 — FAIL** (floor >= 4 on every D and sum >= 33/40; D2–D8 all below floor).
- **Lab Rubric** (`## Hands-On Exercise`, L683–L861): **9/25 — FAIL** (floor >= 4 on every L and sum >= 21/25; L1–L5 all below floor).

## Module: Module 1.6: Security Practices (DevSecOps)
**File**: `src/content/docs/prerequisites/modern-devops/module-1.6-devsecops.md`
**Lines**: 882
**Track**: `prerequisites/modern-devops`
**Complexity**: `[MEDIUM]`

### Module Scores (1-5)

**Pass threshold**: sum >= 33/40 AND every dimension >= 4

| Dimension | Score | Notes |
|-----------|-------|-------|
| D1 Learning Outcomes | 4/5 | L21–L25 state five measurable Bloom's 4–6 outcomes (`Design`, `Evaluate`, `Implement`, `Compare`, `Debug`), though L23 pins a stale `1.35+` version and L22/L25 name exposed dashboards and audit evidence that the body/lab do not fully deliver. |
| D2 Scaffolding | 3/5 | L37–L526 progress logically from pipeline to runtime and L13 lists prerequisites, but five Clause-5 transition disclaimers (L91, L120, L184, L288, L453), unbridged overlap with Modules 1.2–1.3, and unheaded post-solution cards (L819–L853) break structural flow. |
| D3 Active Learning | 3/5 | Five in-body prompts (L82, L111, L175, L279, L444) and a scenario quiz (L635–L681) exist, but Cards A–D (L819–L853) duplicate four in-body prompts while violating Clauses 1–4, five transitions violate Clause 5, and the exercise script (L700–L805) prints the finished solution without learner effort. |
| D4 Real-World Connection | 3/5 | The page links controls to realistic tradeoffs and the Codecov incident (L31), but fails the Citation Gate (L31, L148, L457–L480, L615–L618, L863–L878), uses invented scanner outputs (L151–L153, L463–L466), and includes broken configs (`nginx:1.27-alpine` L136, `cosign verify` L166, NetworkPolicy DNS L421–L440). |
| D5 Assessment Alignment | 3/5 | Quiz questions (L635–L681) test analysis well, but RBAC and image signing are untested in the quiz, and the copy-paste exercise (L700–L805) fails to exercise Outcome 3 (PSS, NetworkPolicy, RBAC) or prove Outcome 5's deployability and audit evidence. |
| D6 Cognitive Load | 3/5 | Core concepts are chunked into clear sections with diagrams, but a prose-only 13-paragraph Worked Example (L528–L555) followed by three overlapping summary tables (L560–L631), a `Secret`/`ConfigMap` mismatch (L292–L302), and missing default-deny YAML add bloat and under-explanation. |
| D7 Engagement | 3/5 | Tone is clear and respectful, but pacing drags across repeated summaries (L528–L632), Codecov is repeated verbatim (L31 vs L615), and five mechanical transition disclaimers (L91, L120, L184, L288, L453) plus broken examples erode authority. |
| D8 Practitioner Depth | 3/5 | (`[MEDIUM]`) Dedicated Patterns/Anti-Patterns (L556–L575) and Decision Framework (L576–L612) sections exist, but broken production manifests/CLIs (L136, L166, L421–L440, L479, L729, L809) and missing Gatekeeper-vs-Kyverno / scanner comparisons prevent a practitioner from defending or running these designs. |
| **Sum** | **25/40** | **FAIL** (below 33/40 sum and 7 dimensions below the >= 4 floor) |

### Lab Scores (1-5)

**Scope**: `## Hands-On Exercise` through `Success criteria` (L683–L861)  
**Pass threshold**: sum >= 21/25 AND every dimension >= 4

| Dimension | Score | Notes |
|-----------|-------|-------|
| L1 Scenario-Based Design | 2/5 | L685–L687 give brief context before a monolithic copy-paste bash script (L700–L805) that writes both the insecure and complete secure manifests and immediately deletes them. |
| L2 Progressive Difficulty | 1/5 | All seven steps run linearly inside one flat code fence (L700–L805) with no warm-up-to-integration progression and no stretch task. |
| L3 Understanding Over Memorization | 2/5 | Checklist/criteria ask conceptual "why" questions (L694, L697, L857–L860), but the script never verifies security behavior, mislabels `--dry-run=server` as "just syntax" (L729), never applies `secure-deployment.yaml`, and masks `diff` via `|| true` (L801). |
| L4 Hint & Feedback Quality | 2/5 | There are no tiered hints or error-recovery guidance; the full answer YAML is unhidden in L744–L797 and L807–L817 provide only two `<details>` solution summaries. |
| L5 Transfer Potential | 2/5 | Manifest hardening transfers partially, but the lab omits PSS enforcement, NetworkPolicy, RBAC, and any generalization/reflection/transfer challenge (Cards A–D at L819–L853 only duplicate earlier body prompts). |
| **Sum** | **9/25** | **FAIL** (below 21/25 sum and all 5 dimensions below the >= 4 floor) |

---

## 2. Prediction-and-Transfer Review

| Field | Evidence |
|-------|----------|
| Reviewed page revision and digest | Commit `f4de804f03b19e6eaf25842403d67f2ca71e0540`; `src/content/docs/prerequisites/modern-devops/module-1.6-devsecops.md`; SHA-256 `3927a1a9346cf9b599f02ca81c48de6f94711f417951af196cb12008489095c1` |
| Card heading and opening outcome or task line | **Missing.** Cards A–D (L819–L853) appear directly under `## Hands-On Exercise` after the two `<details>` solution blocks (L807–L817) with no dedicated heading, no opening outcome/task sentence, and no shared instruction. |
| Card count and placement (record zero if there are no cards) | **4 cards** (Cards A–D, L819–L853). **Misplaced**: located *after* solution guidance (L807–L817) and before success criteria (L855–L861), violating Clause 4 ("before the first of the success criteria and solution guide that exists"). In-body prompts: **5** (L82–L89, L111–L118, L175–L182, L279–L286, L444–L451). |

| Card | Prompt and reveal lines | Distinct inference, diagnosis, or action | Feedback and rendered disclosure | Disposition and destination of any preserved content |
|------|-------------------------|------------------------------------------|----------------------------------|----------------------------------------------------|
| Card A: One local secret scan is enough. | Case L819; `<details>` L821–L826 | **Duplicate** of in-body prompt 1 (L82–L89): same hardcoded DB password on feature branch, same local + server-side layered secret scan reasoning. | Closed `<details>` with generic `<summary>Check your prediction</summary>`; no question or instruction precedes the reveal; terse two-sentence feedback. | Retire duplicate card; distinct reasoning already lives in in-body prompt 1 (L82–L89). |
| Card B: Block every medium finding or the program is unsafe. | Case L828; `<details>` L830–L835 | **Duplicate** of in-body prompt 3 (L175–L182): same medium-blocking vs reachable-blocking + tracked ownership/aging/escalation tradeoff (reuses "delayed risk"). | Closed `<details>` with generic `<summary>Check your prediction</summary>`; no question precedes the reveal. | Retire duplicate card; distinct reasoning already lives in in-body prompt 3 (L175–L182). |
| Card C: The restricted namespace schedules the pod, and the kubelet rejects it. | Case L837; `<details>` L839–L844 | **Duplicate** of in-body prompt 4 (L279–L286) (also overlaps Quiz Q5 L659–L663): same insecure pod submitted to `enforce=restricted` -> API server admission rejection before scheduling. | Closed `<details>` with generic `<summary>Check your prediction</summary>`; no question precedes the reveal. | Retire duplicate card; distinct reasoning already lives in in-body prompt 4 (L279–L286). Note: if retained/replaced, use the Deployment-vs-Pod PSA distinction instead. |
| Card D: Default-deny restarts the pods. | Case L846; `<details>` L848–L853 | **Duplicate** of in-body prompt 5 (L444–L451): same first-time default-deny NetworkPolicy -> pods do not restart, disallowed traffic fails, map dependencies first. | Closed `<details>` with generic `<summary>Check your prediction</summary>`; no question precedes the reveal. | Retire duplicate card; distinct reasoning already lives in in-body prompt 5 (L444–L451). |

| Clause | Result | Page lines and evidence |
|--------|--------|-------------------------|
| 1. Heading and outcome or task | **FAIL** | L819–L853 have no dedicated heading, no opening sentence naming a stated learning outcome or exercise task, and no shared prompt instruction. |
| 2. Distinct reasoning and preserved content | **FAIL** | All four cards duplicate in-body prompts verbatim in decision logic: Card A (L819–L826) = Prompt 1 (L82–L89); Card B (L828–L835) = Prompt 3 (L175–L182); Card C (L837–L844) = Prompt 4 (L279–L286); Card D (L846–L853) = Prompt 5 (L444–L451). |
| 3. Card and in-body prompt order, feedback and rendered disclosure | **FAIL** | Cards A–D (L819–L853) state declarative scenarios with no question or response instruction before `<details>` and reuse generic `<summary>Check your prediction</summary>`. In-body prompt 2 (L111–L118: `"before running a new security gate in blocking mode, ask what the developer will do when it fails"`) is phrased as imperative advice rather than a concrete prediction question. In-body prompts 1, 3, 4, 5 (L82–L89, L175–L182, L279–L286, L444–L451) do put question before closed `<details>`. |
| 4. Count and placement | **FAIL** | Card count is 4 (within 0–4), but placement (L819–L853) comes *after* the two exercise solution guides (L807–L817) instead of after the exercise tasks and before the first of success criteria / solution guide. |
| 5. Transition and scope copy | **FAIL** | Five transition disclaimers after every in-body prompt merely disclaim what the next paragraph/section covers: L91 (`"The next paragraph is about how noisy a scanner becomes..."`), L120 (`"The next section starts at the image the cluster will run..."`), L184 (`"The next section asks what a trusted image is allowed to do..."`), L288 (`"The next section leaves workload profiles..."`), and L453 (`"The next paragraph separates network reachability from authentication..."`). |

---

## 3. Material Findings

### M1 — Stale and misleading `Kubernetes 1.35+` version claims (grouped version claims)
- **Lines**: L23, L244, L618, L661, L685
- **Quotes**:
  - L23: `"controls for Kubernetes 1.35+ workloads."`
  - L244: `"so Kubernetes 1.35+ clusters should use Pod Security Standards through Pod Security Admission."`
  - L618: `"Pod Security Policy was removed in Kubernetes 1.25 after being deprecated, so modern Kubernetes 1.35+ clusters should rely on Pod Security Admission"`
  - L661: `"In Kubernetes 1.35+, this native admission path can reject pods"`
  - L685: `"Use Kubernetes 1.35+ semantics when thinking about Pod Security Admission behavior."`
- **Why wrong / source-round impact**: [kubernetes.yaml]([redacted]/docs/pins/kubernetes.yaml) pins performance exams to Kubernetes **`1.37`** (`verified_date: "2026-11-28"`, supported minors `1.37`, `1.36`, `1.35`). Moreover, Pod Security Admission became stable in Kubernetes 1.25 (when PSP was removed), not 1.35; repeating `1.35+` misleads learners into thinking PSA semantics began in 1.35 and creates version drift against the repo pin.
- **Smallest correction**: Reference Kubernetes `1.37` (matching `docs/pins/kubernetes.yaml`) where a current target release is needed (L23, L685), and describe Pod Security Admission as the built-in Kubernetes mechanism since 1.25 (L244, L618, L661) without inventing a `1.35+` boundary.

### M2 — Broken container and image-signing examples (`nginx:1.27-alpine` non-root crash, `cosign verify` missing flags + tag signing, floating `myapp` tag)
- **Lines**: L136–L140, L163–L166, L227 (plus older minor tag `1.27` at L136, L149, L767)
- **Quotes**:
  - L136–L140: ``FROM nginx:1.27-alpine`` / ``RUN adduser -D -u 1000 appuser`` / ``USER appuser`` / ``EXPOSE 8080``
  - L163–L166: ``cosign sign myregistry/myapp:v1.0`` / ``cosign verify myregistry/myapp:v1.0``
  - L227: ``image: myapp`` (inside `# GOOD: Secure pod configuration`)
- **Why wrong / source-round impact**:
  1. Standard `nginx:1.27-alpine` listens on port 80 and writes to root/UID-101-owned `/var/cache/nginx` and `/var/run/nginx.pid`; `EXPOSE 8080` is documentation metadata only, so running as UID 1000 (`appuser`) fails at startup (`Permission denied`). The exercise (L767) switches to `nginxinc/nginx-unprivileged` + `emptyDir` mounts, contradicting L136.
  2. Current Cosign requires explicit verification flags (`--key cosign.pub` or `--certificate-identity` + `--certificate-oidc-issuer`) on `cosign verify`; bare `cosign verify myregistry/myapp:v1.0` fails. Signing and verifying a mutable tag (`:v1.0`) also contradicts the page's own digest rule at L145 and L171.
  3. L227 uses an implicit `:latest` tag (`image: myapp`) in a `# GOOD` manifest right after warning against floating tags (L143–L145).
- **Smallest correction**: Update L136–L140 to use `nginxinc/nginx-unprivileged` (with a verified current tag) or a non-root app listening on 8080; update L163–L166 to sign/verify a digest reference (`myregistry/myapp@sha256:<digest>`) with explicit key or keyless OIDC flags verified against Sigstore Cosign docs; pin an explicit version/digest tag on L227.

### M3 — Broken `NetworkPolicy` egress (DNS blocked) and missing default-deny manifest
- **Lines**: L408, L410–L443, L444–L451, L548, L574, L626, L667, L846–L853
- **Quotes**:
  - L421–L440: `policyTypes: [Ingress, Egress]` with `egress` allowing only `app: database` on TCP `5432`.
  - L408: `"A default-deny policy removes ambient connectivity, then narrow allow rules restore the traffic the application actually needs."`
- **Why wrong / source-round impact**: Including `Egress` in `policyTypes` without permitting UDP/TCP port 53 to cluster DNS (`kube-system` / CoreDNS) blocks DNS lookups, breaking Service-name resolution (`database`) in any NetworkPolicy-enforcing cluster. In addition, "default-deny NetworkPolicy" is taught in prose and assessed in Prompt 5, Quiz Q6, and Card D without ever showing a default-deny YAML manifest (under-explanation under `docs/review-contract.md`).
- **Smallest correction**: Add a short default-deny `NetworkPolicy` YAML block (`podSelector: {}`, `policyTypes: [Ingress, Egress]`) before the allow example, and add a DNS egress rule (UDP/TCP 53 to `kube-system`) plus a two-sentence warning about DNS breakage in `api-network-policy` (L410–L443).

### M4 — Inaccurate Kubernetes admission mechanics (`--dry-run=server` mischaracterized; Deployment vs Pod PSA behavior conflated)
- **Lines**: L728–L729, L809
- **Quotes**:
  - L728–L729: ``kubectl apply -f insecure-deployment.yaml --dry-run=server`` / ``# Note: This won't catch security issues, just syntax``
  - L809: `"Server-side dry-run can confirm that the manifest is syntactically acceptable to the API server, but it does not replace policy or security scanning. In a namespace with PSS restricted, the privileged and root-related settings should be rejected before the pod is scheduled."`
- **Why wrong / source-round impact**:
  1. `--dry-run=server` executes the full API server admission chain (mutating/validating webhooks and Pod Security Admission), NOT "just syntax" (`--dry-run=client` skips server admission). It passes in an unlabeled namespace because no admission policy is active there, not because server dry-run ignores security.
  2. For a `Deployment` (`insecure-deployment.yaml`), PSA `enforce=restricted` does **not** reject `kubectl apply` of the Deployment object; the API server persists the Deployment with a `Warning:` and then rejects Pod creation when the ReplicaSet controller reconciles (unlike a bare `Pod`, which is rejected immediately). Learners testing `insecure-deployment.yaml` in a `restricted` namespace will see warnings + success on Deployment creation, contradicting a literal reading of L809.
- **Smallest correction**: Correct L729 and L809 to explain that `--dry-run=server` runs server-side admission (so it passes only when the namespace has no enforcing policy), and explicitly explain that PSA `enforce=restricted` rejects bare `Pod` submissions directly while admitting `Deployment` objects with warnings and blocking their ReplicaSet's Pod creation.

### M5 — Invented scanner outputs, unsourced superlative, and unverified/inaccurate CLI commands (grouped scanner/CLI claims)
- **Lines**: L147–L154, L334, L459–L467, L471–L480, L484–L493
- **Quotes**:
  - L148, L151–L153: ``# Trivy - most popular open-source scanner`` / ``# nginx:1.27 (debian 12.0)`` / ``# Total: 142 (UNKNOWN: 0, LOW: 89, MEDIUM: 45, HIGH: 7, CRITICAL: 1)``
  - L461, L463–L466: ``kube-linter lint deployment.yaml`` / ``# Example output:`` / ``# - container "app" does not have a read-only root file system``
  - L473, L475–L479: ``kubescape scan framework nsa`` / ``# Scans for: ... - Image vulnerabilities``
  - L492: ``trivy k8s --report summary``
  - L334: ``kubeseal --format yaml < secret.yaml > sealed-secret.yaml``
- **Why wrong / source-round impact**:
  1. The Trivy CVE counts (`Total: 142 ... CRITICAL: 1`, `debian 12.0`) and KubeLinter bulleted output are fabricated/unverified examples with no tool version, capture date, or illustrative disclaimer (and KubeLinter does not format findings as hyphenated bullets).
  2. `"most popular open-source scanner"` (L148) is an unsourced superlative.
  3. `kubescape scan framework nsa` (L473) evaluates NSA-CISA cluster/manifest posture controls, not container image CVE scanning (`kubescape scan image` scans images), making L479 inaccurate.
  4. `kube-linter`, `kubescape`, `trivy k8s`, and `kubeseal` CLI commands lack source-backed CLI docs (KubeLinter and Kubescape are absent from `## Sources`; `trivy k8s` subcommand syntax varies across versions; `kubeseal` assumes live controller reachability or `--cert` without saying so).
- **Smallest correction**: Drop `"most popular"` (L148); replace fabricated counts/outputs with either verified, dated captures or clearly marked illustrative schemas without invented numbers; remove `"Image vulnerabilities"` from L479; verify and cite the exact CLI documentation pages for `trivy`, `kube-linter`, `kubescape`, and `kubeseal` (and note `kubeseal`'s controller/`--cert` requirement).

### M6 — Citation Gate failures: uncited war-story details and missing primary sources for named standards/tools (grouped source gaps)
- **Lines**: L24, L31, L101, L321, L457, L472, L544, L615–L618, L655, L677, L863–L878
- **Quotes**:
  - L31: `"In April 2021... The Codecov bash uploader — a script that thousands of CI pipelines piped directly into bash — was modified... harvested credentials, deploy keys, and signed-artifact secrets"` (no inline citation or `Source:` line)
  - L616: `"NIST SP 800-218 (the Secure Software Development Framework, finalized 2022)"`
  - L617: `"The Sigstore project (Linux Foundation, 2021)"`
  - L618: `"Pod Security Policy was removed in Kubernetes 1.25"`
  - L24, L457, L472, L544, L655, L677: KubeLinter, Kubescape, NSA-CISA guidance, and SOPS named in outcomes/body/quiz with no entries in `## Sources` (L863–L878).
- **Why wrong / source-round impact**: Violates `docs/quality-rubric.md` Citation Gate (every war story requires an explicit inline citation or `Source:` line; concrete chronology, standards, and capability claims must trace to cited sources). A source round currently has no candidate URLs in `## Sources` for NIST SP 800-218, Sigstore's 2021 Linux Foundation announcement, Kubernetes 1.25 PSP removal, KubeLinter, Kubescape, NSA-CISA guidance, or SOPS, and must check whether Codecov's security update actually supports `"thousands"` and `"deploy keys, and signed-artifact secrets"`.
- **Smallest correction**: Add an inline link or `Source:` line to L31 and align its scope wording with the Codecov security update; add primary-source entries to `## Sources` for NIST SP 800-218, Sigstore project/announcement, Kubernetes PSP deprecation/removal, KubeLinter, Kubescape, NSA-CISA Kubernetes Hardening Guidance, and SOPS; point generic repo/doc roots (e.g., `bitnami-labs/sealed-secrets`, `trivy.dev/docs/latest/guide/`) to specific reference pages where CLI commands or mechanics are claimed.

### M7 — Prediction-and-transfer cards violate Clauses 1–5 and duplicate four in-body prompts
- **Lines**: L82–L91, L111–L120, L175–L184, L279–L288, L444–L453, L807–L861
- **Quotes**:
  - L819–L853: `**Card A: One local secret scan is enough.**` through `**Card D: Default-deny restarts the pods.**` (no heading, no outcome line, no prompt question, placed after L807–L817 solution guides)
  - L91, L120, L184, L288, L453: `"The next paragraph is about..."`, `"The next section starts at..."`, `"The next section asks..."`, `"The next section leaves..."`, `"The next paragraph separates..."`
  - L111: `"**Pause and predict:** before running a new security gate in blocking mode, ask what the developer will do when it fails."`
- **Why wrong / source-round impact**: Fails all five clauses of `docs/quality-rubric.md` (L88–L96). Learners face four redundant cards that repeat earlier in-body prompts without asking a question before the reveal, placed *after* solution guidance, plus five mechanical transition disclaimers and one non-scenario imperative prompt (L111).
- **Smallest correction**: Remove all five transition disclaimers (L91, L120, L184, L288, L453) and reframe L111 as a concrete scenario question. Retire duplicate Cards A–D (preserving their reasoning in Prompts 1, 3, 4, 5), or replace them with 2–4 *distinct* transfer cases (e.g., RBAC over-privilege, NetworkPolicy DNS egress failure, Deployment vs Pod under PSA `restricted`) under a dedicated heading with an opening outcome/task line and explicit learner prompt, placed after exercise tasks and before both solution guidance and success criteria.

### M8 — Hands-On Exercise fails `docs/labs/README.md` runnability, Lab Rubric L1–L5, and Outcomes 3 & 5
- **Lines**: L23, L25, L683–L861
- **Quotes**:
  - L23: `"- **Implement** Pod Security Standards, NetworkPolicies, and least-privilege RBAC controls"`
  - L25: `"- **Debug** insecure Kubernetes manifests and refactor them into deployable configurations that reduce privilege, limit blast radius, and produce clear audit evidence."`
  - L700–L805: monolithic bash block creating `insecure-deployment.yaml`, running `--dry-run=server`, commenting out `# trivy config`, echoing 6 text checkboxes, printing complete `secure-deployment.yaml`, running `diff ... || true`, and deleting both files.
- **Why wrong / source-round impact**:
  1. Prints the finished `secure-deployment.yaml` inside the same script as setup, eliminating debugging/refactoring.
  2. Never validates or deploys `secure-deployment.yaml` and never applies PSA `restricted` labels, leaving deployability and audit evidence (Outcome 5) unproven.
  3. Never exercises PSS enforcement, NetworkPolicy, or RBAC despite Outcome 3's **Implement** verb (and Quiz L635–L681 has zero RBAC questions).
  4. Not structured for `scripts/labs/lab_proof.py` ([docs/labs/README.md]([redacted]/docs/labs/README.md)): no isolated namespace/preconditions, commented-out `trivy`, `diff ... || true` hiding exit codes, no behavioral `verify` checks, no tiered hints (L4), and no transfer/stretch step (L5).
- **Smallest correction**: Break the exercise into staged, `lab_proof.py`-compatible bash blocks inside a dedicated namespace (cleaned up at the end): (1) label the namespace `restricted` and test the insecure manifest to observe real PSA warnings/ReplicaSet rejection events (audit evidence); (2) have the learner refactor the manifest using tiered `<details>` hints (moving the full solution YAML out of the setup script) and apply + verify the hardened pod runs; (3) add bounded implementation + verification steps for a least-privilege `Role`/`RoleBinding` (`kubectl auth can-i`) and a `NetworkPolicy` (with DNS egress), plus a short transfer/reflection prompt; add an RBAC quiz question.

### M9 — Unbridged cross-lesson overlap, internal bloat, `Secret`/`ConfigMap` mismatch, and thin Outcome 2/4 coverage (grouped structure/duplication)
- **Lines**: L13, L22, L24, L29, L31, L147–L171, L292–L302, L457–L495, L524, L528–L632, L615
- **Quotes**:
  - L13: `"Prerequisites: Modern DevOps modules 1.1-1.5"`
  - L292–L302: prose explains `"Kubernetes Secret objects... base64-encoded by default"` then immediately shows `kind: ConfigMap` with plaintext `DATABASE_PASSWORD` without noting the switch.
  - L528–L555: 13-paragraph prose-only `Worked Example` with zero code/manifests, followed by overlapping tables at L560–L574, L598–L605, and L622–L631.
  - L615: repeats the Codecov April 2021 incident already covered in full at L31.
- **Why wrong / source-round impact**:
  - Cross-lesson overlap: [module-1.3-cicd-pipelines.md]([redacted]/src/content/docs/prerequisites/modern-devops/module-1.3-cicd-pipelines.md#L161-L176) already teaches Trivy, KubeLinter, blocking thresholds, and Cosign + Kyverno/Gatekeeper, and [module-1.2-gitops.md]([redacted]/src/content/docs/prerequisites/modern-devops/module-1.2-gitops.md#L115-L119) already teaches base64 Secrets in Git and external secret stores / Secrets Store CSI Driver — yet Module 1.6 re-teaches both without bridging to them.
  - Internal bloat vs under-explanation (`docs/review-contract.md`): the same 6–8 points (Git secrets, `cluster-admin` CI SA, default-allow networking, floating tags, noisy rules, Falco playbooks) are repeated across the body, the prose-only Worked Example, Patterns/Anti-Patterns, Decision Framework, and Common Mistakes, while Outcome 4 lacks a concise side-by-side comparison of the 7 named tools (OPA Gatekeeper vs Kyverno gets one sentence at L524) and Outcome 2's `"exposed dashboards"` is only cross-linked at L29.
- **Smallest correction**: Add one-sentence bridges to Modules 1.2 and 1.3 and tighten repeated CI/Secret basics; fix L294–L302 to show a base64 `Secret` (or explicitly contrast `ConfigMap` vs `Secret`); condense L528–L555 and deduplicate overlapping rows across L560–L631 into one concrete tool-comparison table covering all 7 Outcome 4 tools (including Gatekeeper vs Kyverno); delete the duplicate Codecov bullet at L615; either briefly cover exposed-dashboard evaluation or narrow Outcome 2 accordingly.

---

## 4. Non-Material Nits

1. **L9 — Trailing period on complexity marker**: ``> **Complexity**: `[MEDIUM]`.`` — canonical format in [docs/quality-rubric.md]([redacted]/docs/quality-rubric.md#L27) omits the trailing period (``> **Complexity**: `[MEDIUM]` ``).
2. **L325 — Misspelled component name**: `CSI Secret Store Driver` in the Mermaid diagram should be `Secrets Store CSI Driver`.
3. **L70–L74 — Inconsistent `$` escaping in Mermaid**: L70–L72 use literal `"$"`, `"$$"`, `"$$$"` while L73–L74 use `"#36;#36;#36;#36;"` and `"#36;#36;#36;#36;#36;#36;"`; standardize label text/escaping so renderers do not choke on `$$`.
4. **L268 & L272–L277 — Abrupt `kubectl` alias note and missing cleanup**: L268 interrupts the PSS rollout prose with an unrelated alias tip, and the `devsecops-demo` namespace snippet (L272–L277) omits a `kubectl delete namespace devsecops-demo` cleanup command.
5. **L234–L237 — `secure-pod` omits `resources.requests`**: Valid in Kubernetes (defaults to limits), but inconsistent with the exercise checklist at L696 requiring both requests and limits.
6. **L97 — Dated tool example**: `git-secrets` in the pipeline diagram is largely superseded in current pipelines by tools such as `gitleaks` or `trufflehog`.
7. **L511 — Broad Falco rule label**: `Process running as root` is listed alongside concrete anomaly rules; framing it as unexpected privilege escalation or container root-shell execution is closer to real Falco usage.

---

## 5. Strengths Worth Keeping

1. **Clear "delivery system" framing (L27–L66, L105–L109, L526)**: Positioning DevSecOps as layered feedback ("shift left + enforce right + monitor runtime") rather than a single scanner or manual approval gate gives learners an accurate, durable mental model.
2. **Strong tradeoff reasoning in core Kubernetes sections (L188–L266, L340–L401, L442, L522–L524)**: Clearly explains *why* individual `securityContext` fields reduce blast radius, contrasts Sealed Secrets key-backup risk vs External Secrets operational dependencies (L342), emphasizes that the CNI plugin—not the API alone—enforces NetworkPolicy (L442), and cleanly separates detection (Falco) from admission prevention (Gatekeeper/Kyverno).
3. **Disciplined incident cross-referencing (L29)**: Linking to CKS 1.5 (exposed dashboard) and CKS 1.4 (node metadata) avoids duplicating full incident write-ups while anchoring the prerequisite track to downstream CKS material.
4. **High-quality scenario-based Quiz (L635–L681)**: All eight questions test analysis, diagnosis, and tradeoff judgment rather than flag memorization, with clear explanations of *why* inside the disclosures.
5. **Useful visual scaffolding (L43–L62, L95–L103, L308–L326, L499–L520, L580–L594)**: The five Mermaid diagrams provide helpful dual coding for pipeline stages, secret management tiers, detection vs prevention, and risk-to-control routing once minor label nits are cleaned up.
