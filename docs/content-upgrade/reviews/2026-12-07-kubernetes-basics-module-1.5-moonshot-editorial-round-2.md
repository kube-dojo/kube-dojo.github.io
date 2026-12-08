# Kubernetes Basics 1.5 Services moonshot candidate: editorial review, round 2

Independent editorial review of PR #4391 at head `639af21bcb06ad5fb144aa586d219e2f5206ba23`, page SHA-256 `ffb4181f501368e69f996069b090adbb6d9e059da681eb20d9a132de4333bc50`. Reviewer: dispatch task `turn-kd-34-moon1w-opus-ed2-a1`, run nonce `94faf8be1bae4d15bdcd18a12b5c3abb`, `gemini-4-neon-high` through native AGY (google), attested by `agy-stream-json`, read-only at the pinned head. Author: `claude-opus-5-5` (anthropic). Sealed reply SHA-256 `f6d81b48ac478b5efbbe4080f38e41aaacb9ecbfae01ba9193821707f2604b1d`.

Round 1 (task `turn-kd-34-moon1w-opus-ed1-a1`, page SHA-256 `225dc547d5d9014cf83fd1a100acba10d52b8c54035d3420789484390ec3977e`, sealed reply SHA-256 `3101fba6ec323999a5649318de7532894d2042472e0374e870e52ae6bb372821`) returned NEEDS_CHANGES with 36/40 and 23/25 and two material findings on KB15-107 and KB15-108. Round 2 reports both resolved.

## Verbatim reply

# Whole-Page Editorial Review (Round 2): Kubernetes Basics 1.5 — Services

## Summary & Verdict

- **Verdict**: `APPROVE`
- **Material findings**: `0`
- **Round-1 findings**: `F1` **RESOLVED**, `F2` **RESOLVED**
- **Module score (D1–D8)**: **37/40** (floor `>= 4` met on all 8 dimensions; pass threshold `>= 33/40`)
- **Lab score (L1–L5)**: **23/25** (floor `>= 4` met on all 5 dimensions; pass threshold `>= 21/25`)
- **Guidance dispositions**: **35/35 `APPROVE`** (`0 NEEDS_CHANGES`)
- **Residual editorial gap**: None (editorial owner: none). Separate gates outside this editorial scope remain: independent source verification rounds and the CI rerun of `Lab proofs on kind` on this head.

---

## Bindings, Provenance, and Evidence Boundary

- **Reviewed timestamp (UTC)**: `2026-12-07T19:49:28Z` (`date -u`)
- **Target**: PR #4391, commit `639af21bcb06ad5fb144aa586d219e2f5206ba23`
- **Page**: `src/content/docs/prerequisites/kubernetes-basics/module-1.5-services.md`
  - **SHA-256**: `ffb4181f501368e69f996069b090adbb6d9e059da681eb20d9a132de4333bc50`
  - **Line count**: `661` lines
  - **Denominator**: 1 English lesson + 8 executable bash practice blocks under `## Hands-On Exercise`
- **Guidance input**: attached `kubedojo.editorial_guidance_input.v1`
  - **SHA-256**: `fd648423bbc42ea767352ba34eb4e0c935933335e7eb6cc771ff99cf6f6f0613`
  - **Claims**: `35` unique `author_guidance` claims (exact 1:1 match with `docs/citation-seeds/prerequisites-kubernetes-basics-module-1.5-services.json`, `0` span mismatches against the page; `0` uncaptured `Lesson advice` lines)
- **Author provenance**: `claude-opus-5-5` (family: `anthropic`)
- **Reviewer provenance**: `Gemini 4 Neon (High)` via native AGY (family: `google`; independent editorial scoring, distinct from review of record and source verifier batches)
- **Research classification**: `quality`, `lesson-quality`, `prerequisites`, `src/content/docs/prerequisites/kubernetes-basics/module-1.5-services.md`
- **Worktree state**: clean read-only checkout (`## agy/turn-kd-34-moon1w-opus-ed2-a1`, no modifications made)

### Performed vs. Supplied Evidence
- **Performed directly in this turn**:
  - Verified commit SHA, clean worktree status, page SHA-256, page line count (661), and guidance input SHA-256.
  - Inspected `git diff 7a0c89de336b9b65b9908d2d81c4f0e42c7ee42d..HEAD` on the page (confirming only lines 161–190 changed since round 1) and `git diff 7858433c9..HEAD` on `scripts/labs/proofs/kb-1.5-services.json` (confirming all 8 block SHA-256 hashes, `expect_output`, and `verify` checks are byte-identical to baseline `7858433c9`, with only `page_sha256` and line offsets updated).
  - Verified all 8 `bash` blocks under `## Hands-On Exercise` hash directly to the 8 SHA-256 entries in `scripts/labs/proofs/kb-1.5-services.json` at exact starting lines (`296, 360, 409, 470, 509, 532, 548, 565`).
  - Verified sibling module links (`module-1.4-deployments.md`, `module-1.6-configmaps-secrets.md`) exist in `src/content/docs/prerequisites/kubernetes-basics/`.
  - Read the complete 661-line page, `docs/quality-rubric.md`, `docs/review-contract.md`, `docs/rubric-profiles/prerequisites.yaml`, `scripts/labs/proofs/kb-1.5-services.json`, and all 35 guidance claims in full.
- **Supplied (not executed locally in this read-only review)**:
  - Live kind cluster execution evidence relies on the supplied PR CI run `47896980063` (`Lab proofs on kind`) on candidate head `7a0c89de336b9b65b9908d2d81c4f0e42c7ee42d` (page SHA-256 `225dc547...`) with the same 8 byte-identical blocks, currently rerunning in CI on head `639af21bcb06ad5fb144aa586d219e2f5206ba23`.
  - Independent factual/source verification of the 94 factual spans and separated premises belongs to the separate source verifier batches.

---

## Disposition of Round-1 Findings (F1 & F2)

| ID | Round-1 Finding | Round-2 Disposition | Evidence on Head `639af21b` |
|---|---|---|---|
| **F1** | Flowchart direct-request branch omitted NetworkPolicy and disagreed with the table on the Service proxy (`KB15-107`, `KB15-108`). | **RESOLVED** | In the flowchart (L177–179), `Q5 -->|No|` now reads `F5[Compare targetPort with the process listener, and check NetworkPolicy]` and `Q5 -->|Yes|` reads `F6[Check the Service port, protocol, NetworkPolicy and Service proxy]`. The replacement numbered items agree on both links: item 4 (L185, `KB15-129`) states a direct request "fails when no process listens on that port, or when a NetworkPolicy blocks the traffic," and item 5 (L186, `KB15-130`) directs readers to "Check `spec.ports`, the `protocol` and any NetworkPolicy before suspecting the Service proxy." `Q4 -->|No|` (L176) also aligns cleanly with item 3 (`kubectl describe pod`). |
| **F2** | Flowchart and table lacked their own advice label, overstated "a different address means a different Service answered", and left factual premises unseparated (`KB15-107`, `KB15-108`). | **RESOLVED** | An explicit advice label now precedes the flowchart at L165 (`KB15-131`: `**Lesson advice.** For a normal Service with a cluster IP, follow this order. Each "No" branch names what to check next.`). The flowchart's wrong-IP branch at L172 no longer overstates the cause (`Name reached another record, often a same-named Service in the caller's namespace: qualify the name`). The old unlabelled table (`KB15-108`) is removed and replaced by five numbered items (`KB15-126`–`KB15-130`, L182–186), each stating factual mechanics first before an explicit `**Lesson advice.**` sentence, with item 1 accurately phrasing: "A different address shows that the name did not reach the intended Service; a same-named Service in the caller's namespace is one cause." All factual premises are separated into `premises` in the seed. |

No regressions or new material issues were introduced by the lines 161–190 revision or elsewhere on the page.

---

## Module & Lab Rubric Scores

**Complexity marker**: `> **Complexity**: \`[MEDIUM]\` - Design and diagnose a Service.` (L14; canonical format per `docs/quality-rubric.md`).  
**Citation gate**: `## Sources` present (L647–657, 9 primary Kubernetes/kind/API sources); hypothetical scenarios (`**Hypothetical scenario.**`, L31, L194, L280) and illustrative traces (L152–159, L198–204) are explicitly labelled; no fabricated logs or uncited war stories.

### Module Scores (D1–D8) — **37/40 (PASS)**

| Dimension | Score | Notes |
|---|---:|---|
| D1 Learning Outcomes | 5/5 | Four measurable Level 3–6 outcomes (**Design**, **Compare**, **Implement**, **Diagnose**; L20–25) plus a clear scope boundary on Ingress/Gateway API (L27). Every outcome—including reading legacy `Endpoints` listings (L25, L150)—is taught, practiced, and assessed. |
| D2 Scaffolding & Structure | 5/5 | Smooth progression from Pod IP churn motivation (L29–57) → manifest fields (L59–111) → Service type trade-offs (L113–134) → DNS (L136–146) → EndpointSlices & healthy trace (L148–159) → 5-link first-principles diagnosis + flowchart + worked trace (L161–206) → Common Mistakes & Quiz → 5-task lab → 4 transfer cases. Links back to Module 1.4 (L18) and forward to Module 1.6 (L661). |
| D3 Active Learning | 5/5 | Active learning throughout: 4 in-body `**Pause and predict.**` prompts (L50, L104, L127, L196), 7 analysis-level quiz questions (L227–276), a 5-task prediction-driven lab with live fault injection and recovery (L278–556), and 4 distinct transfer cases (L599–637). All 5 prediction/transfer clauses pass. |
| D4 Real-World Connection | 4/5 | Consistent checkout/payments scenario across theory, traces, and lab. Connects Service types to realistic operational trade-offs (ClusterIP is not access control; NodePort firewall/routing exposure; LoadBalancer external integrations, billing, `<pending>` status, `allocateLoadBalancerNodePorts`), `containerPort` non-enforcement, mixed-version port rollouts, and transient EndpointSlice duplication. |
| D5 Assessment Alignment | 5/5 | Zero pure-recall quiz items; all 7 questions test analysis/evaluation with why-based explanations. Tasks 1–5 and the 4 transfer cards cover every failure class required by the outcomes (selector mismatch, omitted/drifted `targetPort`, empty vs. `ready: false` endpoints, cross-namespace DNS shadowing and lookup failure, UDP protocol mismatch, pending LoadBalancer). |
| D6 Cognitive Load Management | 4/5 | Clean chunking, dual coding (2 clear Mermaid diagrams backed by equivalent structured prose for accessibility), healthy worked trace before failure trace, and zero bloat. Collapsing the defensive Bash lab helpers (`slab_setup`, `slab_wait_ready`, `slab_wait_http`, `slab_cleanup`) in `<details>` protects beginners from shell complexity while keeping the scripts copy-runnable. |
| D7 Engagement & Motivation | 4/5 | Crisp, authoritative, beginner-respectful prose with purposeful signposting, accurate restraint, and no filler analogies or fluff. |
| D8 Practitioner Depth (`[MEDIUM]`) | 5/5 | Teaches mechanisms and decision criteria before commands. Beginners leave able to defend a Service type choice (entry point vs. NetworkPolicy/authorization, NodePort source restriction, LoadBalancer integration checks) and systematically isolate unfamiliar Service failures from first principles without guessing. |
| **Sum** | **37/40** | All dimensions `>= 4`; total `37 >= 33`. |

### Lab Scores (L1–L5) — **23/25 (PASS)**

| Dimension | Score | Notes |
|---|---:|---|
| L1 Scenario-Based Design | 4/5 | Realistic checkout/web scenario (L280) with goal-oriented task prompts telling the learner *what* to achieve and predict before revealing the command block. Starts from a clean cluster rather than a pre-broken one (appropriate for prerequisites). |
| L2 Progressive Difficulty | 5/5 | Warm-up (Setup + Task 1 Deployment with readiness probe) → core implementation (Task 2 ClusterIP + EndpointSlices) → end-to-end client verification (Task 3 DNS + HTTP) → comparison (Task 4 NodePort dry-run diff) → live fault diagnosis and recovery (Task 5 selector mismatch) → transfer (4 unfamiliar failure cases). |
| L3 Understanding Over Memorization | 5/5 | Every task requires explicit predictions and reasoning (readiness probe conditions, ready-address count and slice port, DNS vs. listener test separation, why ClusterIP suffices, why DNS stays valid when selector breaks and why changing DNS won't fix it). |
| L4 Hint & Feedback Quality | 4/5 | Conceptual hints precede command solutions in Tasks 1, 2, 3, and 5 without leaking commands; every section includes concrete troubleshooting guidance for failures/timeouts. Single-tier hints (Task 4 omits a separate hint block, proportionate to its two-command preview). |
| L5 Transfer Potential | 5/5 | Ends with four distinct transfer diagnosis cases (L599–637) applying the 5-link model to unfamiliar failures not executed verbatim in Tasks 1–5 (rollout port drift, pending LoadBalancer on kind, failing readiness probe, cross-namespace bare name). |
| **Sum** | **23/25** | All dimensions `>= 4`; total `23 >= 21`. |

---

## Outcome Coverage & Technical Check (Kubernetes v1.37)

- **Outcome 1 — Design (Pod IP churn → stable DNS & virtual IP)**: Taught in L29–57 and L136–146; practiced in Tasks 2, 3, 5; assessed in Quiz Q1 (L230), Q4 (L251), and Success Criterion 1 (L641).
- **Outcome 2 — Compare (ClusterIP, NodePort, LoadBalancer)**: Taught in L113–134 (access scope, security/NetworkPolicy, cost, operational fit, `allocateLoadBalancerNodePorts`); practiced in Task 4 (L501–515); assessed in Quiz Q2 (L237), Q6 (L265), Transfer Card 2 (L612), and Success Criterion 2 (L642).
- **Outcome 3 — Implement (selectors, `port`, numeric & named `targetPort`, protocols)**: Taught in L59–111 and L222, L225; practiced in Tasks 1–2 (named `targetPort: http`, `port: 8080`, `protocol: TCP`); assessed in Quiz Q3 (L244), Q5 (L258), Q7 (L272), Transfer Card 1 (L603), and Success Criterion 3 (L643).
- **Outcome 4 — Diagnose (labels, selectors, EndpointSlices, DNS, port mapping, legacy Endpoints)**: Taught in L148–206 (EndpointSlices + deprecated `Endpoints` API, healthy trace, 5-link model, flowchart, 5 numbered checks, `containerPort` reality, external-caller triage, worked omitted-`targetPort` trace); practiced in Task 5 (live selector mismatch & recovery); assessed in Quiz Q3, Q4, Q7, Transfer Cards 1, 3, 4, and Success Criterion 4 (L644).
- **Unfamiliar failure classes check**: Selector mismatch (L183, L219, Q3, Task 5), wrong/omitted/drifted `targetPort` (L185, L192–206, L220, Transfer Card 1), empty vs. `ready: false` endpoints (L48, L183–184, Transfer Card 3), DNS name/namespace mistakes (L140–146, L182, L221, Q4, Transfer Card 4), and protocol mismatch (L102, L186, L222, Q7) are all taught and exercised from first principles.
- **Kubernetes v1.37 accuracy & accessibility**: Accurate for v1.37 (kube-proxy iptables/nftables or equivalent networking implementation, EndpointSlices primary and `Endpoints` deprecated, `allocateLoadBalancerNodePorts`, `containerPort` informational, transient multi-slice endpoint duplication). Clean H2→H3 heading hierarchy with no skipped levels; both Mermaid diagrams have plain, unquoted-safe node labels and full prose equivalents; all `<details>` disclosures are closed by default with non-leaking `<summary>` text.

---

## Prediction and Transfer Checklist

| Field | Evidence |
|---|---|
| Reviewed page revision and digest | Commit `639af21bcb06ad5fb144aa586d219e2f5206ba23`; page SHA-256 `ffb4181f501368e69f996069b090adbb6d9e059da681eb20d9a132de4333bc50` (661 lines) |
| Card heading and opening outcome or task line | `### Transfer. Diagnose four Service failures` (L599); L601: "Practise the comparison and diagnosis outcomes with four cases that build on Tasks 4 and 5 and the diagnosis path above. For each case, write your decision before opening the feedback." |
| Card count and placement | 4 cards (L603–637), placed after `### Cleanup` (L557–597) and immediately before `### Success criteria` (L639–645). |

| Card | Prompt and reveal lines | Distinct inference, diagnosis, or action | Feedback and rendered disclosure | Disposition and destination of any preserved content |
|---|---|---|---|---|
| 1. A failure during rollout | Prompt L603; `<details>` L605–610 | Mixed-revision rollout with numeric `targetPort: 8080` while new Pods bind `9090` (distinct from single-revision omitted `targetPort` in L192–206 and static mapping in Quiz Q5). | Closed `<details>`, non-leaking summary (`Check the rollout diagnosis`), explains why new-Pod requests fail and how to sequence named `targetPort` migration. | Retained as Card 1 (no removals). |
| 2. An external address is pending | Prompt L612; `<details>` L614–619 | Diagnoses `<pending>` `EXTERNAL-IP` on local kind with healthy internal path and selects ClusterIP for an internal caller (distinct from Quiz Q6's pre-selection checklist for an external requirement). | Closed `<details>`, non-leaking summary (`Check the external-address diagnosis`), separates internal path health from missing external LB integration. | Retained as Card 2 (no removals). |
| 3. Labels match, but nothing is ready | Prompt L621; `<details>` L623–628 | Isolates `ready: false` endpoints with `/healthz` probe failures from selector mismatch (distinct from Task 5 and Quiz Q3). | Closed `<details>`, non-leaking summary (`Check the readiness diagnosis`), identifies readiness as the broken link and gives remediation + verification. | Retained as Card 3 (no removals). |
| 4. A name that works in one namespace only | Prompt L630; `<details>` L632–637 | Diagnoses cross-namespace bare-name lookup failure (`default` → `shop`) using a working same-namespace check to exonerate the Service (distinct from Quiz Q4's same-name collision across namespaces). | Closed `<details>`, non-leaking summary (`Check the namespace diagnosis`), explains search-list completion and smallest client config fix. | Retained as Card 4 (no removals). |

| Clause | Result | Page lines and evidence |
|---|---|---|
| 1. Heading and outcome or task | **PASS** | Dedicated heading at L599 (`### Transfer. Diagnose four Service failures`); L601 names the comparison and diagnosis outcomes, Tasks 4 and 5, and the shared write-before-reveal instruction. |
| 2. Distinct reasoning and preserved content | **PASS** | All 4 cards, 4 in-body `**Pause and predict.**` prompts (L50, L104, L127, L196), and 7 quiz items (L227–276) test distinct conditions and inferences with zero duplicates. |
| 3. Card and in-body prompt order, feedback and rendered disclosure | **PASS** | All 4 cards (L603–637) and 3 standalone in-body prompts (L50–57, L104–111, L127–134) place the full prompt before a closed-by-default `<details>` with a descriptive, non-leaking `<summary>` and why-based feedback. The worked-trace prompt at L196 gives a clear stopping cue ("Before reading the steps...") before a separated inline table reveal (L198–204), compliant with Clause 3. |
| 4. Count and placement | **PASS** | 4 cards (within 0–4), placed after all exercise tasks/Cleanup and immediately before `### Success criteria` (L639). |
| 5. Transition and scope copy | **PASS** | Scope boundaries at L27 (Service API vs. Ingress/Gateway), L115 (cluster-IP Services vs. Headless/ExternalName), and L282 (browser vs. local exercise) aid learner decisions; no filler disclaimer transitions. |

---

## Material Findings

None (`0` material findings).

```json
{"verdict":"APPROVE","head":"639af21bcb06ad5fb144aa586d219e2f5206ba23","findings":[]}
```

---

## Independent Dispositions for All 35 `author_guidance` Claims

| # | Claim ID | Location | Disposition | Reason |
|---:|---|---|---|---|
| 1 | `KB15-105` | L95 | `APPROVE` | Explicitly labelled (`**Lesson advice.**`); practical pre-apply check preventing common beginner selector/port bugs; factual premises P1–P2 complete and separated. |
| 2 | `KB15-023` | L123 | `APPROVE` | Explicitly labelled; concrete scenario-based Service type selection with security/source-restriction guidance; factual premises P1–P4 complete and separated. |
| 3 | `KB15-106` | L163 | `APPROVE` | Factual 5-link model precedes explicit `**Lesson advice.**` stop-at-first-disagreement rule; all four link facts captured in P1–P4. |
| 4 | `KB15-131` | L165 | `APPROVE` | Explicitly labels and scopes the flowchart to a normal ClusterIP Service; pure reading/order guidance with no unpremised factual assertions. |
| 5 | `KB15-107` | L168–L179 | `APPROVE` | Governed by L165's `**Lesson advice.**` label; round-1 F1/F2 fixed (NetworkPolicy added to F5, F2 no longer overstates, F6 aligns with item 5); all branch facts captured in P1–P8. |
| 6 | `KB15-126` | L182 | `APPROVE` | States DNS/CLUSTER-IP facts accurately (without F2 overstatement) before `**Lesson advice.**` to query the app's exact name from the caller's namespace; P1–P3 complete. |
| 7 | `KB15-127` | L183 | `APPROVE` | States selector/empty-slice/DNS facts before `**Lesson advice.**` to compare `describe service` with `--show-labels` and not edit DNS; P1–P4 complete. |
| 8 | `KB15-128` | L184 | `APPROVE` | States `ready` condition, Pod readiness, and kubelet probe events before `**Lesson advice.**` to inspect `kubectl describe pod`; P1–P5 complete. |
| 9 | `KB15-129` | L185 | `APPROVE` | States slice port, Service bypass, listener, and NetworkPolicy facts before `**Lesson advice.**` to run the direct request and compare bound port; P1–P5 complete. |
| 10 | `KB15-130` | L186 | `APPROVE` | States `spec.ports`/`protocol` fact before `**Lesson advice.**` to check `spec.ports`, `protocol`, and NetworkPolicy before suspecting the Service proxy; P1–P3 complete. |
| 11 | `KB15-109` | L188 | `APPROVE` | States `containerPort` / `0.0.0.0` reachability facts before `**Lesson advice.**` to verify the actual bound port, not only the Pod spec; P1 complete. |
| 12 | `KB15-110` | L190 | `APPROVE` | Explicitly labelled (`**Lesson advice.**`); useful external-caller triage by Service type; all three supporting Service-type facts separated into P1–P3. |
| 13 | `KB15-111` | L194 | `APPROVE` | Explicitly labelled (`**Hypothetical scenario.**` + `**Lesson advice.**`); sound evidence-first discipline with no unpremised factual assertions. |
| 14 | `KB15-116` | L206 | `APPROVE` | States direct-request bypass explanation before `**Lesson advice.**` to restore/name `targetPort` and verify slice port + Service request; P1–P3 complete. |
| 15 | `KB15-035` | L210 | `APPROVE` | States transient multi-slice endpoint fact before `**Lesson advice.**` to combine slices and deduplicate; P1–P2 complete. |
| 16 | `KB15-117` | L214 | `APPROVE` | Explicitly labelled (`**Lesson advice.**`) governing the Common Mistakes table below; pure evidence-first framing with no unpremised facts. |
| 17 | `KB15-118` | L218 | `APPROVE` | Common Mistakes row governed by L214; sound Pod-IP-churn fix; factual premise P1 separated. |
| 18 | `KB15-119` | L219 | `APPROVE` | Common Mistakes row governed by L214; sound selector-mismatch fix and verification; P1–P2 complete. |
| 19 | `KB15-120` | L220 | `APPROVE` | Common Mistakes row governed by L214; sound omitted/stale `targetPort` fix; P1–P3 complete. |
| 20 | `KB15-121` | L221 | `APPROVE` | Common Mistakes row governed by L214; sound cross-namespace qualification fix; P1–P2 complete. |
| 21 | `KB15-122` | L222 | `APPROVE` | Common Mistakes row governed by L214; sound UDP protocol fix; P1–P2 complete. |
| 22 | `KB15-123` | L223 | `APPROVE` | Common Mistakes row governed by L214; sound ClusterIP vs. access-control fix; P1–P2 complete. |
| 23 | `KB15-038` | L232 | `APPROVE` | Explicitly labelled quiz advice to use Service DNS name; rationale facts separated into P1–P2. |
| 24 | `KB15-039` | L239 | `APPROVE` | States ClusterIP entry-point fact before `**Lesson advice.**` on NetworkPolicy and application authorization; P1–P2 complete. |
| 25 | `KB15-043` | L267 | `APPROVE` | Explicitly labelled pre-choice LoadBalancer checklist (integration, exposure, cost, forwarding path); facts separated into P1–P3. |
| 26 | `KB15-058` | L343 | `APPROVE` | Verification cue before `**Lesson advice.**` on Docker context checks and safe abort handling; P1–P2 complete. |
| 27 | `KB15-063` | L392 | `APPROVE` | States Deployment/probe expectations before `**Lesson advice.**` on inspecting Pods and Events on rollout failure; P1–P4 complete. |
| 28 | `KB15-070` | L453 | `APPROVE` | States Service/slice/wait expectations before `**Lesson advice.**` to compare selector, labels, and readiness on timeout; P1–P4 complete. |
| 29 | `KB15-076` | L499 | `APPROVE` | States DNS/HTTP check expectations before `**Lesson advice.**` splitting lookup vs. request troubleshooting; P1–P4 complete. |
| 30 | `KB15-079` | L515 | `APPROVE` | States dry-run NodePort selector/non-creation facts before `**Lesson advice.**` to compare against Task 2; P1–P3 complete. |
| 31 | `KB15-091` | L597 | `APPROVE` | Explicitly labelled non-destructive cleanup failure advice; P1–P2 complete. |
| 32 | `KB15-092` | L608 | `APPROVE` | States rollout port-mismatch diagnosis before `**Lesson advice.**` on sequencing named `targetPort` across revisions; P1–P4 complete. |
| 33 | `KB15-093` | L617 | `APPROVE` | States internal-path and missing-LB-integration facts before `**Lesson advice.**` to choose ClusterIP for internal callers; P1–P2 complete. |
| 34 | `KB15-124` | L626 | `APPROVE` | States ready-endpoint/selector/readiness diagnosis before `**Lesson advice.**` to fix the probe path or health endpoint and re-verify; updated P1–P3 complete and accurate. |
| 35 | `KB15-125` | L635 | `APPROVE` | States namespace search-list diagnosis before `**Lesson advice.**` to configure `catalog.shop` or FQDN and retest; P1–P2 complete. |

### Machine-Readable Guidance Approval Payload

```json
{
  "schema": "kubedojo.editorial_guidance_verdict.v1",
  "verdict": "APPROVE",
  "head": "639af21bcb06ad5fb144aa586d219e2f5206ba23",
  "page": "src/content/docs/prerequisites/kubernetes-basics/module-1.5-services.md",
  "page_sha256": "ffb4181f501368e69f996069b090adbb6d9e059da681eb20d9a132de4333bc50",
  "input_sha256": "fd648423bbc42ea767352ba34eb4e0c935933335e7eb6cc771ff99cf6f6f0613",
  "guidance_policy": "author-guidance-v1",
  "reviewed_at_utc": "2026-12-07T19:49:28Z",
  "scores": {
    "module": {
      "D1": 5,
      "D2": 5,
      "D3": 5,
      "D4": 4,
      "D5": 5,
      "D6": 4,
      "D7": 4,
      "D8": 5,
      "total": 37,
      "max": 40
    },
    "lab": {
      "L1": 4,
      "L2": 5,
      "L3": 5,
      "L4": 4,
      "L5": 5,
      "total": 23,
      "max": 25
    }
  },
  "provenance": {
    "author_model": "claude-opus-5-5",
    "author_family": "anthropic",
    "reviewer_model": "Gemini 4 Neon (High)",
    "reviewer_family": "google",
    "reviewer_harness": "agy",
    "review_role": "independent_editorial_scoring",
    "editorial_round": 2
  },
  "approved_ids": [
    "KB15-105",
    "KB15-023",
    "KB15-106",
    "KB15-131",
    "KB15-107",
    "KB15-126",
    "KB15-127",
    "KB15-128",
    "KB15-129",
    "KB15-130",
    "KB15-109",
    "KB15-110",
    "KB15-111",
    "KB15-116",
    "KB15-035",
    "KB15-117",
    "KB15-118",
    "KB15-119",
    "KB15-120",
    "KB15-121",
    "KB15-122",
    "KB15-123",
    "KB15-038",
    "KB15-039",
    "KB15-043",
    "KB15-058",
    "KB15-063",
    "KB15-070",
    "KB15-076",
    "KB15-079",
    "KB15-091",
    "KB15-092",
    "KB15-093",
    "KB15-124",
    "KB15-125"
  ],
  "needs_changes_ids": []
}
```

---

## Optional Nits (Non-Blocking)

1. **L186 (minor phrasing)**: In item 5, "When a Pod answers directly but the Service address does not, request the Service address on the Service port with the backend's protocol" slightly echoes the trigger condition; clarifying that you are re-testing from the same client Pod with the explicit Service port and protocol to rule out a client-side port/protocol mistake would make the step even crisper.
2. **L190, L232, L267 (style consistency)**: Items 1–5 (L182–186) place factual sentences before `**Lesson advice.**`, whereas L190 (`KB15-110`), L232 (`KB15-038`), and L267 (`KB15-043`) place `**Lesson advice.**` first followed by factual rationale sentences. Because those facts are already separated into `premises` in the seed and taught in factual spans earlier on the page, this is purely stylistic.
3. **L409–412 (lab helper vs. L210 note)**: `slab_ready_addresses` prints ready addresses across slices without deduplicating, whereas L210 notes transient cross-slice duplication during updates. Because `slab_wait_ready` retries every second until the count equals `expected` (`3` or `0`), a transient duplicate self-heals on retry and does not break the lab.

