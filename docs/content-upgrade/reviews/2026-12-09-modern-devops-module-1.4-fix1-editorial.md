# Modern DevOps 1.4 Observability fix 1 editorial

**PASS.** Teaching 34/40, lab 21/25, and 31/31 advice claims approved. Claude Opus 5.5 (Anthropic, Claude Code, high effort, read-only) reviewed the repaired lesson. Anthropic is also the source verifier family. OpenAI authored the repaired lesson and seed.

| Field | Value |
| --- | --- |
| Pinned Git head | `221b6846cdbaec30353c43da9483754dcb8144f4` |
| Page SHA-256 | `35c20371f2ae7cd1033f7bb85a9aed444eeffbee471a39658b92dca3782bb10e` |
| Seed SHA-256 | `42444059768c58af8e228620a4889cbcccbb318cd4822e659bd43a86b8164c33` |
| Task and nonce | `turn-kd-39-md14fix1-ed1-local`, `eae6537c45014d7db51f6ff2aa8ca316` |
| Prompt SHA-256 | `39c5ff85dcdc37a0e8865d1c27dfa25a9c92703017fcfa1a12aa5fa25378f91f` |
| Sealed reply SHA-256 | `612c5c25d580bb9f671bac2e3481d84f5d600043fdb6f11fce5a637c2959a3ad` |
| Finished UTC | `2026-12-09T18:52:43.688568+00:00` |
| Recorded UTC | `2026-12-09T18:54:22Z` |

| Dimension | Score | Review evidence |
| --- | ---: | --- |
| D1 | 5/5 | L17-21: five testable outcomes at Bloom levels 4-6 (Compare, Evaluate, Diagnose, Implement, Design). Each is taught and assessed: O1 in Q1 (L341) and the lab scenario (L429); O2 in L142-154, Q2 (L349) and the stretch; O3 in L88-108 and Q3 (L365); O4 in Task 1 (L501) and Q4 (L397); O5 in L234-238 and Q5 (L411). O5 no longer contains the CPU-substitution wording. |
| D2 | 4/5 | Most sections open with a bridge from the previous one (L52, L116, L166, L190, L232, L264). A worked trace (L88-108) comes before Q3, and the worked contrast (L142-154) comes before Q2. The Landscape Snapshot (L214-228) sits between Traces and Service Objectives without a bridge. Several captions (L42, L71, L252, L337) only restate the diagram. |
| D3 | 5/5 | Four in-body Pause-and-predict prompts with closed reveals (L156, L198, L254, plus the lab prompts). Six analysis quiz items. Every lab task asks for a prediction before any hint (L503, L552, L611, L700). Each task has a 'What breaks if' prompt (L540, L599, L690). The lab ends with Reflection and an open challenge (L786-788). |
| D4 | 4/5 | The scenarios are concrete and bounded: a checkout missing from the rate chart (L31), a graph store that is down (L46), the error-budget arithmetic (L238), afternoon CPU paging (L286), and eviction removing logs (L316). Cardinality costs are named (L124). The mistakes table pairs each mistake with its consequence (L298-304). Every scenario is hypothetical, with no sourced incident. |
| D5 | 4/5 | Q2 asks for type reasoning: a range vector reaches sum by, and dropping le leaves samples that are ignored (L349-363). Q3 asks the learner to identify the parent span and the matching log among distractors (L365-395). Q6 asks for the pending vs firing state (L419-425). Q5 asks the learner to design an SLI, SLO and error budget. Its answer gives 99.9% and 0.1% correctly (L415) but asks for no failure count. Lab validation uses checks of real state (L531-533, L590, L668). |
| D6 | 4/5 | Concepts arrive in chunks, and each diagram has a caption. The trace records are split into three small fences (L90-106). Some paragraphs are dense with facts: L120 (histogram series, native, flattening), L170 (metrics pipeline) and L192 (eight logging facts in one paragraph). The repeated phrase 'SeverityText, Body, and TraceId' adds redundancy rather than load. |
| D7 | 4/5 | The prose is precise and restrained and uses useful bold signposts ('Lesson advice', 'Worked contrast', 'Pause and predict'). The short declarative sentences are sometimes stilted, for example L25 ('The prerequisite links above are the route into this module') and the restating captions. Clarity is not harmed. |
| D8 | 4/5 | MEDIUM tier. There are dedicated patterns (L290-296), anti-patterns with reasons (L298-304) and a decision guide table plus flow (L306-335). The page explains why before how: types before the PromQL fences, and SLI before alerting. Alerting on the SLI rather than the resource gauge is argued at L284-286. It falls short of a 5 because it gives no burn-rate or alert-threshold design guidance. |
| L1 | 4/5 | L429-431: a checkout timed out, and the rate chart does not name it. The learner has to find the record that can answer instead. Task 3 starts with a deliberately failing probe (L611). Commands are inside hints after the prediction prompts. The steps are still largely fixed in advance rather than leaving room for several valid approaches. |
| L2 | 4/5 | Setup, then writing a record (Task 1), reading a healthy workload (Task 2), diagnosing a failing probe that combines the phase, Ready condition, log and events (Task 3), and an optional PromQL stretch (L698). Difficulty increases smoothly. |
| L3 | 4/5 | Each task requires a prediction and has a What-breaks-if prompt: the label cardinality question (L540-547), the server log vs the stored record (L599-604) and a probe in the success range (L690-695). The validation tests the values themselves: the ConfigMap values via JSONPath, phase=Running, and Running+Ready=False+404+Unhealthy (L668). Expected checks stay separate from observed outcomes (L538, L597, L688, L723). |
| L4 | 4/5 | Each task has three hint tiers (Concept, Approach, Command). The Concept hints reuse the module's teaching (L507, L615). The guards print actionable messages (L458-460, L464, L470, L483). The loop prints its latest evidence to stderr on timeout (L676-678). Recovery advice covers a refused endpoint, a failed phase check and cleanup ID mismatches (L499, L607, L727). |
| L5 | 5/5 | There is a Generalization paragraph for clusters the learner did not create (L784), a Reflection question (L786), and an open-ended challenge about a different service's readiness status outside 200-399 (L788). The learner practises transfer, not repetition. |

## Advice decisions

| Claim | Verdict | Review evidence |
| --- | --- | --- |
| `MD14-G001` | APPROVE | L48. Labelled. Premises P1 (standalone server) and P2 (eviction removes logs) support both sentences. |
| `MD14-G002` | APPROVE | L124. Labelled. The series cost matches the instrumentation page (RAM, CPU, disk, network). The Body and TraceId fields match the logs model. |
| `MD14-G003` | APPROVE | L186. Labelled. Pull over HTTP and push via a gateway match P1 and P2. The lab scope statement is accurate: no metrics pipeline is installed. |
| `MD14-G004` | APPROVE | L212. Labelled. The advice follows from P1, the collector's ability to scrub PII and export, and claims nothing beyond that capability. |
| `MD14-G005` | APPROVE | L236. Labelled. The SLI as a success measurement and the Metrics API as an investigation aid match P1 and P2. The CPU-substitution framing is removed. |
| `MD14-G006` | APPROVE | L240-253. Labelled. RED and USE definitions match P1 and P2, and the counter and histogram supply match P3. Queue length is no longer tied explicitly to saturation (nit N1). |
| `MD14-G007` | APPROVE | L284. Labelled. Paging on the SLI with for, and keeping the resource gauge as a chart, follows from P1-P3. The for semantics are consistent with L282 and Q6. |
| `MD14-G008` | APPROVE | L499. Labelled. The DOCKER_HOST override and the unix:// context match P1 and P2. The order 'unset, then fresh terminal' could reintroduce a variable set in the shell profile (nit N2). |
| `MD14-G009` | APPROVE | L607. Labelled. rollout status for progress and the Event reason and message for cause match P1-P3. Diagnosing with events vs rollout stays coherent with Task 2 running rollout status before the phase test (L589-590). |
| `MD14-G010` | APPROVE | L727. Labelled. The saved IDs match the cleanup guard at L747 and L754. The advice to stop or leave the container alone matches what the guard does. |
| `MD14-G011` | APPROVE | L29. Labelled. Treating a series or alert as a check chosen in advance, and a log record as queryable, follows from P1-P3. |
| `MD14-G012` | APPROVE | L204. Labelled, inside the reveal. --previous applies only if a previous instance exists (P1). Events are supplemental reports (P2). |
| `MD14-G013` | APPROVE | L292. The row is labelled. The type choices match the metric-types definitions in P1. |
| `MD14-G014` | APPROVE | L293. The row is labelled. rate before aggregation, so that resets per series are detected, matches the rate() note on the functions page (P1). |
| `MD14-G015` | APPROVE | L294. The row is labelled. The functions page says float samples without le are silently ignored and le must be kept in by. |
| `MD14-G016` | APPROVE | L295. The row is labelled. The MUST for propagation to children and across process boundaries matches P1. |
| `MD14-G017` | APPROVE | L296. The row is labelled. The SHOULD for TraceId when SpanId is present matches P1, and Q4 assesses it. |
| `MD14-G018` | APPROVE | L300. The row is labelled. A decrease being read as a reset is quoted from functions.md (P2). |
| `MD14-G019` | APPROVE | L301. The row is labelled. Sum-first can mask one series' reset behind another's growth. That is a correct consequence of P1. |
| `MD14-G020` | APPROVE | L302. The row is labelled. le encodes the bucket bound, and samples without it are ignored (P1). |
| `MD14-G021` | APPROVE | L303. The row is labelled. The rationale is restricted to the standalone property in P1 and does not overclaim. |
| `MD14-G022` | APPROVE | L304. The row is labelled. A success SLI vs CPU as resource usage matches P1 and P2. |
| `MD14-G023` | APPROVE | L310. The cell is labelled. A series or alert first, then Body or TraceId for a specific checkout, follows from P1 and P2. |
| `MD14-G024` | APPROVE | L311. The cell is labelled. rate gives the per-second increase of a counter (P1). |
| `MD14-G025` | APPROVE | L312. The cell is labelled. histogram_quantile over a duration histogram (P1). |
| `MD14-G026` | APPROVE | L313. The cell is labelled. ParentSpanId holds the parent's SpanId (P1), and the records at L90-100 and Q3 demonstrate it. |
| `MD14-G027` | APPROVE | L314. The cell is labelled. Current vs --previous matches the kubectl logs reference (P1). |
| `MD14-G028` | APPROVE | L315. The cell is labelled. The Metrics API via kubectl top matches P1. L170 states that metrics-server is a prerequisite. |
| `MD14-G029` | APPROVE | L316. The cell is labelled. Eviction removes node-local logs (P1), and Events have limited retention (P2). The diagram node 'Event, if still available' (L334) agrees. |
| `MD14-G030` | APPROVE | L546. Labelled, inside the reveal. A Body string and a new series per label value match P1 and P2. |
| `MD14-G031` | APPROVE | L623. Labelled, inside the Approach hint before the command. The kubelet emits the ContainerUnhealthy (Unhealthy) Warning with the probe output (P1). 404 is outside 200-399 (P2). The access log goes to stdout (P3). |

## Optional findings

- N1 L240: USE saturation is no longer tied to queue length. Add 'a saturation measure such as' before 'A queue length' so the RED/USE mapping is complete.
- N2 L499: 'unset DOCKER_HOST, and start again in a fresh terminal' loses the unset if a shell profile exports DOCKER_HOST. Say: unset it in this terminal (and in your profile if it sets it) and rerun Setup.
- N3 L413: the Q5 reveal summary 'Choose what to page on' no longer matches the question, which asks about SLI, SLO, budget and CPU. Rename it, for example 'Compare your SLI, SLO and budget'.
- N4 L411-415: Q5 says the success share 'still meets your weekly target' and then asks the learner to choose an SLO. Drop 'weekly target' or ask for a failure count (e.g. 0.1% of N searches) so the budget arithmetic is practised, not only shown at L238.
- N5 L419: 'After it has fired, the condition becomes false.' is not phrased as a question. Ask 'How long does it keep firing?'.
- N6 L142/L153: the third expression mirrors the functions page's correct native-histogram form 'sum by (job) (rate(...seconds[10m]))'. One clause noting that only the classic _bucket series needs le would prevent overgeneralising.
- N7 L771: the cleanup loop variable 'file' is not declared local and leaks into the learner's shell.
- N8 L42, L71, L252, L337: the captions only restate their diagrams and can be removed. L112 'This lesson does not describe head sampling or tail sampling...' is disclaimer copy of the kind rubric clause 5 says to remove.

The rubric assesses lesson and lab design. The hosted lab run records execution separately.
