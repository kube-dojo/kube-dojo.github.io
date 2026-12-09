# Modern DevOps 1.4 baseline editorial (#2278)

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (native AGY, high effort, read-only) |
| Task and run nonce | `turn-kd-39-md14prep-ed1`, `8bdd347309ea47d7a223fb8bdf284528` |
| Pinned head | `e463a15e45625da7c714d68a06255339afc3086e` |
| Page | `src/content/docs/prerequisites/modern-devops/module-1.4-observability.md` |
| Page SHA-256 | `1f6ff2a47c0bc31096c0cd76ee229ce9c04c72f13c95d2431537a049650a874c` |
| Page lines | 733 |
| Finished UTC | `2026-12-09T04:25:11.566531+00:00` |
| Started UTC | `2026-12-09T04:20:54.498003+00:00` |
| Duration | 246.71 s |
| Return code | 0 |
| Sealed reply SHA-256 | `f336fd2a8f82fdd719175e6472b3bee645a1158de4736b9b0dec3648a7640501` |
| Verdict | NEEDS_CHANGES, D 24/40 and L 10/25 |

The reply below is the sealed result, verbatim. It is a baseline editorial, not a review of record.

---

## 1. Verdict

`NEEDS_CHANGES`

## 2. Session Verification

- **Checkout commit:** `e463a15e45625da7c714d68a06255339afc3086e` (checked out on worktree branch `agy/turn-kd-39-md14prep-ed1`; `refs/heads/grok/turn-kd-39-md14prep` and `refs/remotes/origin/grok/turn-kd-39-md14prep` resolve to the same commit `e463a15e45625da7c714d68a06255339afc3086e`; working tree clean)
- **Target page:** `src/content/docs/prerequisites/modern-devops/module-1.4-observability.md` (733 lines)
- **Page SHA-256:** `1f6ff2a47c0bc31096c0cd76ee229ce9c04c72f13c95d2431537a049650a874c` (matches expected digest and line count)
- **Session timestamp (`date -u`):** `Wed Dec  9 04:21:16 AM UTC 2026`

> **Citation Gate status:** **FAIL** (`docs/quality-rubric.md`, lines 7–17). Uncited war stories (lines 28, 189, 439, 513), unsourced chronology/adoption/tool claims, invented command output (lines 350–353), and missing inline citations or candidate sources in `## Sources` (lines 716–729) block any `4/5` or `5/5` module validity until remediated. The baseline scores below diagnose current content quality against each rubric table.

## 3. Module Scores (D1–D8)

| Dimension | Score | Line Evidence and Rationale |
|---|---|---|
| **D1: Learning Outcomes** | **3/5** | Lines 18–24 state five Bloom's Level 3–6 outcomes (`Compare`, `Evaluate`, `Diagnose`, `Implement`, `Design`), but alignment with instruction and practice fails: Outcome 4 promises `"Implement structured JSON logging"` (line 23), yet the page shows only one malformed `` ```json ```` block (lines 195–209) and the lab inspects default NGINX logs (line 648); Outcome 2 promises PromQL `"without distorting the underlying math"` (line 21), yet the histogram exposition omits `le="+Inf"`, `_sum`, and `_count` (lines 165–167) and `histogram_quantile` omits `sum by (le)` (line 184); Outcome 3 (OpenTelemetry tracing, line 22) has a broken trace diagram (lines 256–275) and zero hands-on tracing practice. |
| **D2: Scaffolding & Structure** | **3/5** | Macro order moves sensibly from monitoring vs. observability through pillars, stack, SLIs/SLOs, patterns, decision framework, quiz, and lab, with prerequisites at line 14. However, no prior track modules are referenced; lines 70–76 abruptly insert `kubectl` checks and a shell-alias note before the pillars section; lines 356–364 repeat that alias note and `kubectl top` directly after lines 340–354; line 302 adds redundant transition copy; lines 443–460 repeat sampling, ownership, and release-readiness advice; Cards A–D (lines 671–705) appear without a heading; and `## Next Module` (line 733) paraphrases Module 1.5 inaccurately. |
| **D3: Active Learning** | **3/5** | Includes four in-body `**Pause and predict:**` prompts (lines 59–66, 114–121, 240–247, 293–300), a 7-question scenario quiz (lines 530–566), an 8-step exercise (lines 568–669), and four cards (lines 671–705). Misses `4/5` because all four cards duplicate the earlier in-body prompts, lack a heading and decision prompt, and give terse answers; the exercise is purely prescriptive copy-paste commands inside `<details>` (lines 574–669); and all eight disclosure summaries use the generic label `Check your prediction`. |
| **D4: Real-World Connection** | **3/5** | Connects concepts to concrete operational tradeoffs (label cardinality at lines 170–172, head vs. tail sampling at line 291, alert fatigue at lines 409–422, privacy/retention at lines 447–451, Common Mistakes at lines 518–528). Fails `4/5` (and the Citation Gate) because concrete examples are not evidence-backed: the GitHub August 10, 2021 outage (lines 28, 513) has no source; the search-service CPU incident (line 189) and Black Friday timeout (line 439) have neither sources nor `Hypothetical scenario:` labels; command output at lines 350–353 is invented; and volatile tool facts are woven into prose without a dated snapshot. |
| **D5: Assessment Alignment** | **3/5** | Quiz questions 1–7 (lines 532–566) test analysis/application with explanatory answers across Outcomes 1, 2, 3, and 5, though Outcome 4 (*implementing* structured JSON logging) is not assessed. The lab (lines 568–669) is strictly step-by-step command execution ("follow these steps") and covers none of PromQL, structured JSON logging, OpenTelemetry tracing, or SLI/SLO design; its checklist (lines 707–714) checks command execution only. Cards A–D (lines 671–705) add no new assessment beyond the earlier in-body prompts. |
| **D6: Cognitive Load Management** | **3/5** | Reasonable section chunking with five Mermaid diagrams and tables, but several extraneous-load and ordering defects prevent `4/5`: `kube_pod_status_phase` is used in Prompt 1 (line 59) 279 lines before `kube-state-metrics` is introduced (line 338) and 311 lines before the metric table (line 370); the trace `sequenceDiagram` (lines 255–275) shows the User calling every downstream service directly rather than nested parent-child calls, contradicting line 277; `jsonpath` appears cold in Step 7 (line 657) without prior instruction; lines 195–209 put plain text inside a `json` fence; lines 340–354 mix commands and fake output inside a `bash` fence; and lines 443–460 repeat earlier guidance. |
| **D7: Engagement & Motivation** | **3/5** | Clear, respectful, readable prose with relevant operational framing. Misses `4/5` because pacing bogs down in repetitive unlabelled advice (lines 441–460) and duplicate alias lectures (lines 76, 356), while technical slips (broken JSON fence, inaccurate trace diagram, `# Prometheus AlertManager rule` at line 385, `# Check events (kubernetes logs)` at line 622, invented `kubectl top` output) weaken authority. |
| **D8: Practitioner Depth (`[MEDIUM]`)** | **3/5** | Has dedicated `## Patterns & Anti-Patterns` (lines 461–479), `## Decision Framework` (lines 481–509), and `## Common Mistakes` (lines 518–528). Fails `[MEDIUM]` `4/5` due to technical inaccuracies and shallow mechanics: Counter described as `"always increases"` (line 132), incomplete histogram exposition (lines 165–167), unaggregated `histogram_quantile` (line 184), Prometheus alerting rules mislabelled as Alertmanager rules (line 385), Tempo described as visualizing traces (line 336), `"trace IDs ... across all pillars"` (line 479) contradicting cardinality rules, unpinned/volatile tools including Promtail woven into prose (lines 223, 308–336), and multi-window burn-rate alerts / exemplars named without explanation (lines 304, 409). |

**Module Sum:** `24/40` (misses pass floors: every D >= 4 and sum >= 33/40; Citation Gate also fails).

## 4. Lab Scores (L1–L5) — `## Hands-On Exercise` (lines 568–715)

| Dimension | Score | Line Evidence and Rationale |
|---|---|---|
| **L1: Scenario-Based Design** | **2/5** | Lines 570–572 give a brief two-paragraph overview, followed by eight prescriptive copy-paste command blocks (Steps 1–8, lines 574–669). There is no realistic broken starting state or operational problem to diagnose; Step 4's "critical failure" is simply scaling the deployment to zero yourself (`kubectl scale deployment web --replicas=0`, line 620). |
| **L2: Progressive Difficulty** | **2/5** | Starts simple (Steps 1–2: create deployment, view logs), jumps abruptly in Step 3 (lines 598–611) to installing and JSON-patching cluster-wide `metrics-server` with `--kubelet-insecure-tls` and `sleep 60`, drops back to basic `scale`/`describe`/`exec` in Steps 4–6, and jumps abruptly in Step 7 (lines 653–659) to an untaught `jsonpath` query with no scaffolding or stretch challenge. |
| **L3: Understanding Over Memorization** | **2/5** | Every step prescribes exact commands with no prediction, diagnosis, or "why" questions tied to the lab actions. The success criteria checklist (lines 707–714) checks only mechanical command completion (`Deployed...`, `Successfully installed...`, `Executed the JSONPath query...`). Cards A–D (lines 671–705) duplicate earlier body prompts rather than probing the lab's workload or commands. |
| **L4: Hint & Feedback Quality** | **2/5** | All eight steps place the complete answer command directly inside a single `<details>` tag (lines 574–669). There are no tiered hints (concept → component → command) and no error-diagnosis guidance (e.g., `Metrics API not available`, non-ready `metrics-server`, or why `-f` in Step 2 blocks until Ctrl+C). Step 8 cleanup (lines 664–668) also omits removing `metrics-server`. |
| **L5: Transfer Potential** | **2/5** | `kubectl logs`, `kubectl top`, `kubectl get events`, and `kubectl describe` are transferable primitives, but the lab never generalizes them into an investigation workflow, provides no reflection or open-ended transfer challenge, and does not practice the module's core outcomes (PromQL, structured JSON logging, OpenTelemetry tracing, or SLI/SLO design). Cards A–D repeat prior body prompts instead of testing transfer. |

**Lab Sum:** `10/25` (misses pass floors: every L >= 4 and sum >= 21/25; additionally blocked for kind proof execution by interactive `-f`, unpinned `releases/latest` and `nginx:1.27`, missing rollout timeout, `sleep 60`, and incomplete cleanup).

## 5. Prediction and Transfer Review

| Field | Evidence |
|---|---|
| Reviewed page revision and digest | Commit `e463a15e45625da7c714d68a06255339afc3086e`; SHA-256 `1f6ff2a47c0bc31096c0cd76ee229ce9c04c72f13c95d2431537a049650a874c` |
| Card heading and opening outcome or task line | **Missing.** Cards A–D (lines 671–705) sit directly after Step 8 (line 669) inside `## Hands-On Exercise` with no dedicated heading, no opening sentence naming a stated learning outcome or exercise task, and no shared instruction telling the learner what to predict or decide. |
| Card count and placement | 4 cards (lines 671–705), placed after Step 8 (line 669) and before `**Success criteria checklist**:` (line 707). Count and position match Clause 4, but the missing section heading fails Clause 1 and all 4 cards fail Clause 2 as duplicates. |

### Per-Card Audit

| Card | Prompt and Reveal Lines | Duplicates Earlier Prompt? | Distinct Inference, Diagnosis, or Action | Feedback and Rendered Disclosure | Disposition (Keep / Retire) |
|---|---|---|---|---|---|
| **Card A** | Prompt: line 671 (`**Card A: A flat memory gauge means the pod was never killed.** The graph stays calm across the scrape window...`)<br>Reveal: lines 673–678 | **Yes — duplicates in-body Prompt 1 (lines 59–66)** (stable Prometheus memory gauge, dropped connections, changing `kube_pod_status_phase`, pod killed between scrapes → add restart counters, Kubernetes events, and shutdown logs). | None beyond Prompt 1; omits any question asking the learner what to decide. | Closed `<details>` with generic `<summary>Check your prediction</summary>`; terse 2-line answer (`Failure layer: ... Next action: ...`) without explaining *why* the answer follows from the case. | **Retire Card A.** Keep in-body Prompt 1 (lines 59–66), which already preserves the fuller explanation (line 64); refine Prompt 1's `<summary>` to be descriptive and move or define `kube_pod_status_phase` before using it. |
| **Card B** | Prompt: line 680 (`**Card B: Logging every request body is the only safe design.** The team is afraid of missing a single field...`)<br>Reveal: lines 682–687 | **Yes — duplicates in-body Prompt 2 (lines 114–121)** (logging every HTTP request body vs. request counters plus structured logs for errors/sampled slow requests; storage cost, privacy, query latency). | None beyond Prompt 2; declarative vignette with no decision prompt. | Closed `<details>` with generic `<summary>Check your prediction</summary>`; terse 2-line answer without explaining *why*. | **Retire Card B.** Keep in-body Prompt 2 (lines 114–121), which already preserves the explanation of why measurement and diagnosis are separated (line 119); make `<summary>` descriptive. |
| **Card C** | Prompt: line 689 (`**Card C: \`kubectl logs --previous\` always holds the crash.** The pod is running and has never restarted...`)<br>Reveal: lines 691–696 | **Yes — duplicates in-body Prompt 3 (lines 240–247)** (`kubectl logs --previous` when a pod has never restarted → Kubernetes reports no previous terminated container exists); also overlaps Quiz Q7 (lines 562–566). | None beyond Prompt 3; no question asked before `<details>`. | Closed `<details>` with generic `<summary>Check your prediction</summary>`; terse 2-line answer without explaining *why*. | **Retire Card C.** Keep in-body Prompt 3 (lines 240–247) and fold the single extra hint from line 694 (`inspect the current logs and events`) into line 245 if needed; make `<summary>` descriptive. |
| **Card D** | Prompt: line 698 (`**Card D: Every microsecond trade must be fully traced.** The platform processes operations so quickly...`)<br>Reveal: lines 700–705 | **Yes — duplicates in-body Prompt 4 (lines 293–300)** (microsecond trading platform, full trace retention latency/cost → sample ordinary successes, keep failed/slow traces, run collector near workload). | None beyond Prompt 4; no question asked before `<details>`. | Closed `<details>` with generic `<summary>Check your prediction</summary>`; terse 2-line answer repeating line 298's unqualified `"always keep"`. | **Retire Card D.** Keep in-body Prompt 4 (lines 293–300), expand its reveal (line 298) to explain *why* and qualify `"always keep"` against collector buffer/rate-limit bounds, and make `<summary>` descriptive. |

### Rubric Clause Results (`docs/quality-rubric.md`, lines 92–96)

| Clause | Result | Page Lines and Evidence |
|---|---|---|
| **1. Heading and outcome or task** | **FAIL** | Lines 671–705 have no dedicated descriptive heading, no opening sentence naming the stated learning outcome or exercise task practised, and no shared instruction before Card A. |
| **2. Distinct reasoning and preserved content** | **FAIL** | All four cards (lines 671–705) duplicate the four earlier in-body prompts (lines 59–66, 114–121, 240–247, 293–300) with equivalent conditions and reasoning. Retiring all four preserves all teaching content in Prompts 1–4 (with one minor action detail from Card C line 694 portable to line 245). If a later pass wants transfer cards, author 2–4 genuinely new scenarios tied to unpractised outcomes (e.g., SLO burn-rate vs. threshold alert, broken `traceparent` propagation, high-cardinality label review, or lab event/pod correlation). |
| **3. Card and in-body prompt order, feedback and rendered disclosure** | **FAIL** | Cards A–D (lines 671, 680, 689, 698) omit any question or decision prompt before `<details>`, use generic `<summary>Check your prediction</summary>` (lines 674, 683, 692, 701), and give terse answers without explaining *why* the answer follows from the case (lines 676, 685, 694, 703). In-body Prompts 1–4 (lines 59–66, 114–121, 240–247, 293–300) correctly place the question before closed-by-default `<details>`, but all four also use generic `<summary>Check your prediction</summary>` and Prompt 4's reveal (line 298) lacks a *why* explanation. |
| **4. Count and placement** | **PARTIAL** | Card count (4) is within `0–4` and placement (lines 671–705, after Step 8 and before `**Success criteria checklist**:` at line 707) follows Clause 4, but the missing section heading violates Clause 1. Retiring all 4 duplicates leaves `0` cards, which is valid under Clause 4. |
| **5. Transition and scope copy** | **FAIL** | Line 302 (`"The next paragraphs connect a slow span to the log line that shares its identifier, which is a different decision from how much of the trace stream you choose to retain."`) merely disclaims/announces what line 304 covers and should be removed. Lines 68, 123, and 249 are acceptable conceptual bridges (line 68 can be tightened); line 572 (`"The goal is not to build a full Prometheus stack in one lab; it is to practice asking better questions from the evidence Kubernetes already provides."`) is a valid task-scope boundary and should be kept. |

## 6. Material Findings

### F1. Unsourced factual claims, incident timelines/durations, adoption claims, and invented command output
- **Lines:** 28, 127, 189, 308, 350–353, 409, 424–437, 439, 513–516, 716–729
- **Defect class:** Citation Gate violation / unsourced factual & chronological claims / unlabelled hypotheticals / invented command output (`docs/quality-rubric.md`, lines 7–17; `docs/review-contract.md`, line 133; `durable-vendor-content.md` §3, §5)
- **Evidence:**
  - **Uncited incident timelines and durations (lines 28, 513):** `"On August 10, 2021, an edge-case slow query ... degraded one of GitHub's primary MySQL databases ... The first wave lasted seventy-seven minutes; a second related incident occurred later that day, lasting three hours"` and `"GitHub published a public availability report ... naming the secondary-incident root cause (a service-discovery misconfiguration during GitHub Actions setup)"`. No GitHub availability report appears in `## Sources` (lines 716–729) or on an inline `Source:` line.
  - **Unlabelled war stories (lines 189, 439):** `"A practical war story shows the difference. A team once paged on high container CPU for a search service every afternoon..."` (line 189) and `"Consider a Black Friday checkout incident. ... an external payment gateway taking 30 seconds to time out"` (line 439) have neither an upstream citation nor a `Hypothetical scenario:` label.
  - **Uncited historical / standards claims (lines 514–516):** Kalman's 1960 control-theory origin (line 514) has no source; `"W3C Trace Context reached Recommendation status in 2020"` (line 516) points only to a floating `/TR/trace-context/` link (line 727) and states a date that must be verified against the W3C Recommendation date in the source round; Prometheus CNCF graduation (line 515) has no inline attribution to line 729.
  - **Unsourced adoption/prevalence claims (lines 127, 308):** `"In Kubernetes, Prometheus is the common standard"` (line 127); `"Prometheus commonly collects metrics... Grafana often provides the shared investigation surface"` (line 308).
  - **Uncited SRE frameworks (lines 409, 424–437):** Multi-window SLO burn-rate alerts (line 409) and the Four Golden Signals (lines 424–437) lack their upstream Google SRE Book / SRE Workbook source links (`## Sources` line 728 links only `service-level-objectives/`).
  - **Invented command output (lines 350–353):** Inside a `bash` fence, `# Resource usage` prints `NAME CPU(cores) MEMORY(bytes) / node-1 250m 1024Mi / node-2 100m 512Mi` — synthetic output that omits real `kubectl top nodes` percentage columns (`CPU(%)`, `MEMORY(%)`) and has no `Illustrative output` label or execution receipt.
- **Smallest repair:** In the source round, cite GitHub's August 2021 availability report (or drop/replace unverified details), verify and cite Kalman (1960), the W3C Trace Context Recommendation date, Google SRE Book *Monitoring Distributed Systems*, and Google SRE Workbook *Alerting on SLOs*. Prefix lines 189 and 439 with `Hypothetical scenario:`. Remove the invented `node-1`/`node-2` output from lines 350–353 (or separate real kind-captured output into a labelled non-executable `text` block). Move any retained adoption/prevalence statements into a dated snapshot with attribution or replace them with structural comparisons.

### F2. Volatile tool, version, and CNCF maturity facts not isolated in one dated snapshot
- **Lines:** 30, 76, 127, 223, 289, 308–336, 338, 341–342, 515, 579, 601
- **Defect class:** Durable-content architecture violation (`agents_extensions/claude/rules/durable-vendor-content.md` §§1–3, §6)
- **Evidence:**
  - Kubernetes minor version `"v1.35+"` is woven into prose at lines 30 and 76 without a date or pin alignment (`docs/pins/kubernetes.yaml` pins `exam_pin` to `1.37` and `latest_stable_track.supported_minors` to `["1.37", "1.36", "1.35"]` as of `2026-11-28`; `docs/labs/README.md` uses kind `v0.33.0` and kubectl `v1.37.3`).
  - Product rosters, capabilities, and maturity facts for Prometheus, Grafana, Loki, Elasticsearch, Jaeger, Tempo, Fluent Bit, Fluentd, Promtail, OpenTelemetry Collector, `metrics-server`, and `kube-state-metrics` are scattered across lines 127, 223, 289, 308–338, and 515 with **no** `as of YYYY-MM` snapshot or "verify before relying" note.
  - Line 223 lists `Promtail` alongside current collectors with no deprecation/status check; line 336 claims `"Jaeger and Tempo help visualize traces"` (Tempo is a trace storage backend typically viewed via Grafana rather than a standalone visualizer) and `"Loki can make Kubernetes logs cheaper by indexing labels rather than every word"` as timeless prose.
- **Smallest repair:** Keep the body focused on the durable spine (signal types, collection/storage/visualization/alerting separation, pull vs. push, label indexing vs. full-text indexing, OTLP/W3C Trace Context). Quarantine the tool roster, capabilities, Kubernetes version assumption, and CNCF maturity notes into one dated Rosetta/snapshot table (`as of YYYY-MM` + "verify against upstream docs before relying"), verify Promtail's status and Tempo's role in the source round, and label any worked-example tool as illustrative.

### F3. Command flags, Kubernetes fields, PromQL, metric names, and alerting syntax lacking candidate sources (plus technical inaccuracies)
- **Lines:** 59, 72–73, 129–132, 147, 158–167, 174–185, 227–231, 240, 277, 304, 342–348, 360–363, 366–372, 384–407, 564, 579–667, 716–729
- **Defect class:** Missing candidate primary sources for technical specifics / factual-technical inaccuracy (`docs/review-contract.md`, lines 133, 174–179; `docs/quality-rubric.md`, D8)
- **Evidence:**
  - **Command flags with no candidate doc in `## Sources`:** `kubectl version`, `kubectl cluster-info` (lines 72–73); `kubectl logs` flags `-c`, `--previous`, `-f`, `-l`, `--all-containers` (lines 227–231, 240, 564, 590–591, 648); `kubectl top nodes`/`pods` (lines 347–348, 609–610); `metrics-server` `--kubelet-insecure-tls` and manifest URL (lines 342–345, 601–603); `kubectl patch --type=json -p`, `kubectl get events -A --sort-by='.lastTimestamp'`, `kubectl create deployment`, `kubectl expose`, `kubectl wait --for=condition=available`, `kubectl rollout status`, `kubectl scale`, `kubectl get pods -o wide`, `kubectl describe`, `kubectl exec`, `kubectl get pods -o jsonpath=...`, `kubectl delete` (lines 344–363, 579–667).
  - **Kubernetes fields and metrics with no candidate doc or API mismatch:**
    - `--sort-by='.lastTimestamp'` (lines 363, 564, 623) is paired with `event-v1` (`events.k8s.io/v1`, line 721), where the field is `deprecatedLastTimestamp` / `eventTime` rather than core `v1` Event's `lastTimestamp`.
    - JSONPath fields `.items[*]`, `.metadata.name`, `.status.phase` (line 657) and Deployment patch path `/spec/template/spec/containers/0/args/-` (lines 345, 603) have no candidate API/JSONPath docs in `## Sources`.
    - Metric names `container_cpu_usage_seconds_total`, `container_memory_usage_bytes`, `kube_pod_status_phase`, `kube_deployment_status_replicas_available`, `kube_pod_container_status_restarts_total`, and `apiserver_request_duration_seconds` (lines 59, 368–372, 390, 671) have no `kube-state-metrics`, cAdvisor, or Kubernetes system-metrics docs in `## Sources`.
  - **PromQL, exposition format, and alerting defects:**
    - `## Sources` (line 723) cites only `querying/basics/` — missing `querying/functions/` (`rate()`, `histogram_quantile()`), `querying/operators/` (`sum`), `practices/histograms/`, and `instrumenting/exposition_formats/`.
    - Lines 163–167 omit `request_duration_seconds_bucket{le="+Inf"}`, `request_duration_seconds_sum`, and `request_duration_seconds_count`, which Prometheus classic histograms require.
    - Line 184 (`histogram_quantile(0.99, rate(request_duration_seconds_bucket[5m]))`) omits `sum by (le) (...)`, which is required when aggregating across pods/instances/labels.
    - Line 385 mislabels Prometheus alerting rules as `# Prometheus AlertManager rule` (Prometheus evaluates alerting rules; Alertmanager routes/groups/silences firing alerts).
    - Line 622 mislabels Kubernetes events as `# Check events (kubernetes logs)`, contradicting line 236.
- **Smallest repair:** Add candidate upstream docs to `## Sources` (kubectl command references, JSONPath support, core `v1` Event vs. `events.k8s.io/v1`, `metrics-server`, `kube-state-metrics`, Kubernetes system metrics, Prometheus functions/histograms/exposition format, OpenTelemetry Collector & sampling). Fix the technical defects directly: add `le="+Inf"`, `_sum`, `_count` to lines 165–167; wrap line 184 in `sum by (le) (...)`; rename line 385 to `# Prometheus alerting rule`; fix line 622 to `# Check Kubernetes events`; and reconcile `--sort-by` with the cited Event API version.

### F4. `"Next Module"` paraphrases Module 1.5 instead of linking its exact title and route
- **Lines:** 731–733
- **Defect class:** Cross-module navigation / paraphrase drift
- **Evidence:** Line 733 reads: `"Ready to automate the provisioning of the observability stacks you just learned about? Proceed to [Module 1.5: Platform Engineering Concepts](../module-1.5-platform-engineering/) to learn how Internal Developer Platforms deliver complex toolchains as a reliable service for application teams."` This paraphrases Module 1.5 inaccurately (Module 1.5's stated outcomes cover IDP architecture/cognitive load, comparing Platform Engineering/SRE/DevOps, readiness evaluation, Golden Paths, and adoption measurement, not automating observability-stack provisioning).
- **Smallest repair:** Replace line 733 with a direct link stating only the exact title and route: `[Module 1.5: Platform Engineering Concepts](../module-1.5-platform-engineering/)`.

### F5. Runnable fences that are interactive, unpinned, syntactically invalid, or unable to finish cleanly in a kind lab
- **Lines:** 195–209, 225–232, 340–354, 358–364, 577–668
- **Defect class:** Lab execution / reproducibility / fence validity (`docs/labs/README.md`, lines 46–99)
- **Evidence:**
  - **Interactive blocking command in lab (line 591):** `kubectl logs -l app=web -f  # Follow logs (Press Ctrl+C to exit)` hangs until timeout under `scripts/labs/lab_proof.py` (stdin closed, non-interactive shell).
  - **Unpinned external manifest and container image in lab (lines 579, 601):** `nginx:1.27` is a floating minor tag; `https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml` fetches an unpinned floating release from GitHub at runtime and patches container index `0` non-idempotently (lines 602–603).
  - **Missing timeout and brittle sleep in lab (lines 605, 608):** `kubectl rollout status deployment/metrics-server -n kube-system` has no `--timeout`; `sleep 60` is a blind wait rather than a bounded readiness poll for `kubectl top`.
  - **Fragile `exec` and missing cleanup in lab (lines 644–645, 665–667):** Line 644 uses unquoted `$(kubectl get pod -l app=web -o name | head -1)` and assumes `curl` is installed in the floating `nginx:1.27` image while suppressing errors (`curl -s ... > /dev/null`); Step 8 (lines 665–667) deletes `deployment web` and `service web` but leaves `metrics-server` and its `APIService`/RBAC installed in `kube-system` and runs everything in `default` instead of an isolated lab namespace.
  - **Broken or non-runnable fences in body (lines 195–209, 225–232, 340–354, 358–364):** Lines 195–209 tag plain text + unstructured log + JSON together as `` ```json ````; lines 225–232 put placeholder commands (`pod-name`, `-f`) in a `bash` fence; lines 340–354 duplicate the unpinned `metrics-server` install, use `# Wait ~60 seconds` instead of waiting, and embed invented `kubectl top nodes` output inside the `bash` fence; lines 358–364 then duplicate `kubectl top` again.
- **Smallest repair:**
  - In `## Hands-On Exercise`: use a dedicated namespace; pin the container image (tag + digest) and pin `metrics-server` to a specific verified release tag (or scope the lab to signals available without unpinned remote manifests); replace `-f` (line 591) with a finite flag such as `--tail=20` or `--since=2m` (moving `-f` to prose or a clearly skipped reference note); add `--timeout=120s` to `rollout status` and replace `sleep 60` with a bounded retry loop; quote command substitution and use `curl -fsS`; and clean up the lab namespace and `metrics-server` (if installed) in Step 8 so `scripts/labs/lab_proof.py` can execute every required block cleanly on kind.
  - In the body: split lines 195–209 into `text` (unstructured) and valid `json` (structured); mark lines 225–232 as syntax examples (e.g., `text` or explicit placeholder note); remove the duplicate `metrics-server`/`kubectl top` blocks at lines 340–364 or convert the illustrative snippet to non-runnable `text` without fake output.

### F6. Prescriptive lesson advice not labelled as advice (plus repetitive advice bloat)
- **Lines:** 28, 76, 108, 172, 213–221, 238, 356, 380, 409–422, 441–460
- **Defect class:** Unlabelled editorial advice / BLOAT (`docs/review-contract.md`, lines 126–130)
- **Evidence:**
  - Editorial rules of thumb and operational preferences are stated as universal rules rather than labelled guidance or attributed SRE recommendations: `"observability tooling must be architecturally isolated"` (line 28), `"shared curriculum and production runbooks should avoid assuming that alias exists"` (line 76, repeated at line 356), `"The safest rule is to label by bounded operational categories"` (line 172), `"DEBUG | Detailed info for debugging (disabled in prod)"` (line 217), `"The most useful logging architecture enriches records at collection time"` (line 238), `"The most common mistake is defining SLIs around infrastructure"` (line 380), `Good alerts / Bad alerts` (lines 411–422), `"The best alert is not merely true..."` (line 441), and lines 443–460 (`"Runbooks should be written..."`, `"If a new service launches without..., it is not operationally complete"`, `"The healthiest teams also review..."`, `"A deployment is not truly complete until..."`).
  - Lines 443–460 also bloat the SLO section by repeating sampling (already at line 291), ownership (line 443 repeated at line 459), and release readiness (line 453 repeated at line 457).
- **Smallest repair:** Label operational recommendations explicitly as practice guidance/rules of thumb (e.g., `"Operational guideline:"` / `"Common SRE practice:"`, attributing SRE Book/Workbook concepts where applicable), qualify absolute table entries like `DEBUG (typically disabled by default in production)`, remove the duplicate alias commentary (lines 76, 356), and condense lines 441–460 so each operational practice (runbooks, retention, privacy, ownership/release readiness) is stated once.

### F7. Universal words (`all`, `always`, `never`, `only`) that upstream manuals qualify
- **Lines:** 129, 132, 298, 324, 449, 451, 479, 527, 703
- **Defect class:** Overstatement / unqualified universals contradicting manual semantics
- **Evidence:**
  - Line 132 (`"Counter (always increases):"`) and line 129 (`"only increases until the process restarts"`): Prometheus's manual states a counter increases **or resets to zero on restart** (so it does not "always increase").
  - Lines 298 and 703 (`"always keep failed or unusually slow traces"`): OpenTelemetry tail-sampling manuals qualify retention by collector memory/buffer limits, decision wait timeouts, and rate-limiting during error storms.
  - Line 479 (`"Standardize service labels, trace IDs, and dashboard links across all pillars"`): Contradicts Prometheus cardinality rules (line 172); high-cardinality `trace_id` values belong in logs, traces, and metric **exemplars**, not as labels across *all* pillars.
  - Line 324 (`"GRAFANA - Dashboards for all three pillars"`): Depends on configured external data sources/plugins.
  - Line 527 (`"page only when availability or error SLOs burn"`): Manuals still recognize bounded non-SLO pages (e.g., imminent certificate expiry, data-loss/corruption invariants, monitoring dead-man's switches).
  - Lines 449 (`"should never discard audit records..."`) and 451 (`"ships all of that detail to every dashboard"`): Overstated absolute phrasing where policy/compliance scope and specific high-risk fields should be named instead.
- **Smallest repair:** Qualify each statement to match upstream manuals: change line 132 to `"Counter (monotonically increases; resets to zero on restart)"`; qualify tail-sampling retention (line 298) with buffer/rate-limit bounds; revise line 479 to specify shared low-cardinality service labels across metrics/logs/traces plus `trace_id` in logs/traces and metric exemplars; clarify Grafana queries configured metric/log/trace backends (line 324); and replace `"only"` / `"never"` / `"all ... every"` at lines 449, 451, and 527 with scoped conditions.

### F8. Broken trace sequence diagram and lab-to-outcome coverage gap
- **Lines:** 21–24, 255–275, 568–669
- **Defect class:** Technical diagram error / UNDER-EXPLANATION and outcome-assessment gap (`docs/review-contract.md`, lines 87–90, 127–130)
- **Evidence:**
  - In the Mermaid `sequenceDiagram` (lines 255–275), `U` (User Request) calls `F` (`U->>F`), `A` (`U->>A`), `US` (`U->>US`), and `OS` (`U->>OS`) directly in four separate calls rather than chained parent-child hops (`U -> F -> A -> US / OS`), contradicting the parent-child span propagation explained at lines 253 and 277.
  - The module's five outcomes (lines 20–24) include PromQL query design, distributed tracing with OpenTelemetry, implementing structured JSON logging, and designing SLIs/SLOs, yet the lab (lines 568–669) practices only imperative `kubectl` commands on NGINX and `metrics-server` and never connects to Outcomes 2–5.
- **Smallest repair:** Fix the Mermaid `sequenceDiagram` arrows to show chained parent-child calls with return spans (matching line 277). Either expand the lab/assessment so Outcomes 2–5 have genuine practice (e.g., querying structured JSON logs or emitting one, evaluating a PromQL query/SLO case, and diagnosing a real broken pod instead of manual `scale --replicas=0`), or tighten Outcome 4 (`Implement` → `Design` / `Inspect`) only if the track scope explicitly excludes writing application logging code — keeping every stated outcome mapped to teaching and assessment.

### F9. Non-canonical complexity marker suffix
- **Lines:** 10
- **Defect class:** Metadata convention drift (`docs/quality-rubric.md`, lines 21–44)
- **Evidence:** Line 10 reads `> **Complexity**: \`[MEDIUM]\` - Critical operational skill`, whereas `docs/quality-rubric.md` (lines 26–28) locks the canonical complexity marker line to `> **Complexity**: \`[MEDIUM]\``.
- **Smallest repair:** Remove the trailing ` - Critical operational skill` suffix on line 10 (keep `> **Complexity**: \`[MEDIUM]\``).

## 7. Non-Goals

- This report does **not** rewrite `src/content/docs/prerequisites/modern-devops/module-1.4-observability.md` or edit any repository file.
- This report does **not** propose a word-count, line-count, or density target (`docs/review-contract.md`, lines 105–113).
- This report is a **read-only baseline editorial diagnosis**, not a source-round verification verdict, a lab execution receipt, or a formal review of record.
