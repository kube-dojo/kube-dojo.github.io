# Modern DevOps 1.4 preparation repair

Recorded 2026-12-09T04:46:51Z. Updated 2026-12-09T06:30:54Z after the confirmation editorial passed. No source round in this change. The canonical seed is `docs/citation-seeds/prerequisites-modern-devops-module-1.4-observability.json`, file SHA-256 `755fe84639e482ded7036e3d091c54dfa661dfc5f3b8c1b92a339a5b57ae26a7`, bound to page commit `b99c078c2e21658cae5dfeefeb658035279de36e` and page SHA-256 `825d7be16569d35e3a17002b070be20a1abd0baae82703b9555162f29aa7bb09`. The scratch packet built by the main builder exited 0 at 2026-12-09T06:15:55Z, packet SHA-256 `dd5a4f64eaffd6686abf7e4749983764bfbf03a7cc7abcd823a55a3e46c88e6e`, with zero literal gaps, zero uncaptured links, and no coverage waivers. The seed has 52 claims, 58 sources, and 11 `author_guidance` claims (23 premises). No lab-proof file is a candidate. There is no `lab_run` claim. A later page edit requires a reseed and a new proof binding in the same PR. Superseded seeds, which do not bind this page: the 589-line seed `1c81f1940f192174e5c673e23dfe765f5518729b3a7b6de0dbafdd2cac5254dd` (page `4ea615e0a721b480cd05dd45c8e2045c64d9fbf26d3c299480ea7e1b1890c35d`, packet `a362d20696609320312855ec7106d2a1e25856239df50bee137bd31b7d4b56a3` at 2026-12-09T05:38:12Z) and the 498-line seed `24e5276602ba4dcd99ce0ffc5bddf27634a471fc48342c12a3f76520e9f6f708` (packet `054681b916500e8b8dce14924b9a928984d4c0b39d5e5bcbdc8728b590a91214` at 2026-12-09T05:01:26Z).

## Digests

Page SHA-256 before `1f6ff2a47c0bc31096c0cd76ee229ce9c04c72f13c95d2431537a049650a874c` (733 lines on origin/main at the dispatch probe). The first repair was `2e9e3c57cb42073fee6668c4250a8a2126950efa4bcf4c900774e48ca31bc4f6` (498 lines). The editorial repair was `4ea615e0a721b480cd05dd45c8e2045c64d9fbf26d3c299480ea7e1b1890c35d` (589 lines). Page SHA-256 now `825d7be16569d35e3a17002b070be20a1abd0baae82703b9555162f29aa7bb09` (823 lines, commit `b99c078c2e21658cae5dfeefeb658035279de36e`).

Lab proof `scripts/labs/proofs/md-1.4-observability.json` SHA-256 `ee858064b3128fc6f4dfd5e99edab700cd6b7935679f533fcb56a7bcb03c3417`. `scripts/labs/lab_proof.py check` exited 0 at 2026-12-09T06:14:27Z against page SHA-256 `825d7be16569d35e3a17002b070be20a1abd0baae82703b9555162f29aa7bb09`. That check does not start a cluster. The hosted "Lab proofs on kind" run is the execution proof. The superseded proof SHA-256 `158c3bbbddcf2a16f1c5c1270abbfaea4bdaae8c26f78d5998c36e60db6070b7` bound the 589-line page. Setup, Task 1, and Task 2 fence bodies are unchanged. Task 3 is a new required Bash block. Cleanup's fence body changed because it also deletes the probe manifest.

The kubectl version link is the raw changelog at tag v1.37.4, whose file contains the v1.37.3 client-binaries section. The GitHub HTML page at tag v1.37.3 is navigation, not the changelog body.

Baseline editorial: `docs/content-upgrade/reviews/2026-12-09-modern-devops-module-1.4-baseline-editorial.md`. Reviewer `gemini-4-neon-high`, native AGY, high effort, read-only. Task `turn-kd-39-md14prep-ed1`, nonce `8bdd347309ea47d7a223fb8bdf284528`, pinned head `e463a15e45625da7c714d68a06255339afc3086e`, finished 2026-12-09T04:25:11.566531+00:00, sealed reply SHA-256 `f336fd2a8f82fdd719175e6472b3bee645a1158de4736b9b0dec3648a7640501`. Verdict NEEDS_CHANGES. Module 24/40. Lab 10/25.

## Lab decision

Applicable. The Hands-On section asks the learner to run Bash. The proof has five required Bash blocks (setup, ConfigMap record, healthy Deployment phase/log/events, readiness-probe diagnosis, cleanup) and one skipped `text` block. The skipped block quotes the Prometheus v3.16.0 functions-page classic-histogram example beside the form that drops `le`. The kind cluster has no Prometheus server, so that fence is not executed. Timeout is 900 seconds. The proof file is not a citation candidate. The readiness block waits until the container is running, Ready is False, the current log contains `404`, and the events contain `Unhealthy`, then deletes `web-probe`. It does not run `rollout status` on that Deployment. A failed check returns from the function and leaves the shell open.

Setup copies the accepted Module 1.1 isolation pattern with an `obs_` prefix: refuse a set `DOCKER_HOST`, require a `unix://` Docker context, pin kind v0.33.0 and kubectl client `v1.37.3`, create `dojo-obs-<suffix>` with the kind v0.33.0 node image, and record the Docker info ID and the node container `Id`. Cleanup deletes the exercise objects, deletes the cluster with `--name` and `--kubeconfig`, and unsets the lab variables. The exercise does not install metrics-server and does not follow logs.

## Outcome map

The five outcomes stay. The wording is narrower so each one names a check the cited pages support.

| Before | After | Effect |
| --- | --- | --- |
| Compare traditional monitoring with modern observability across complex distributed architectures. | Compare a check of signals chosen in advance with a record you can query for a question you did not chart. | The comparison remains. The unsourced "complex distributed architectures" tour is cut. |
| Evaluate health by designing Prometheus queries for Counters, Gauges, and Histograms without distorting the math. | Evaluate a counter, a gauge, and a histogram query without swapping their math: `rate()` before aggregate, keep `le`. | The math rule remains and now quotes the functions page. Invented metric names are cut. |
| Diagnose distributed failures by tracing requests with span correlation, context propagation, and OpenTelemetry. | Diagnose a request by which span is the parent and which log record shares its `TraceId`. | Parent/child and the shared trace id remain. Head versus tail sampling is cut because the pinned overview does not define those terms. |
| Implement structured JSON logging for high-pressure incidents. | Implement one structured record using `SeverityText`, `Body`, and `TraceId`. | The implementation remains and is now one ConfigMap the learner writes and reads back. The lab no longer asks the learner to treat default nginx text as that record. |
| Design SLIs and SLOs that measure user experience instead of infrastructure symptoms. | Design an SLI, an SLO, and an error budget for a user-visible result, using this lesson's definitions, rather than a CPU or memory gauge. | The design outcome remains. The terms are labelled as this lesson's names. No vendor is credited with inventing them, and no numeric target is invented. |

Planning time stays 70–100 minutes so the hub time cell does not drift. The title stays `Module 1.4: Observability Fundamentals`.

## Baseline findings

1. GitHub 10 August 2021 dates, 77 minutes, 3 hours, and the Actions misconfiguration are cut. The isolation lesson stays as a labelled hypothetical whose premise is the overview's standalone-server sentence, plus the logging page's eviction sentence.
2. Tool facts sit in one snapshot dated 2026-12. Rows are peers. No ranking and no market-share sentence. Grafana and Alertmanager appear only as roles the Prometheus overview names. Jaeger and Prometheus appear only as the collector overview's own examples.
3. `kubectl` flags, histogram series, and events are limited to captured reference text. The exercise runs `kubectl get events` and does not teach Event field names.
4. Next Module is the title and route of Module 1.5 only.
5. The lab no longer installs metrics-server, uses `releases/latest`, `nginx:1.27`, `sleep`, `--kubelet-insecure-tls`, or `kubectl logs -f`, and it does not print a fabricated `kubectl top` table.
6. Practice statements that tell the learner what to do are labelled `Lesson advice.` Factual premises in those paragraphs are the cited measurement pages.
7. "Only", "always", "never", and "all" that remain are either the upstream sentence (counter "can only increase", `rate` "should only be used with counters", TraceId "group all spans", eviction "all corresponding containers") or a labelled hypothetical. The diagram no longer says it shows "only" the edges; it names the spans it draws and the spans it leaves out.
8. The span diagram is labelled as a drawing of the overview's six-span example, not a captured trace. The trace id in the exercise is labelled exercise data.
9. The complexity line is the canonical `` > **Complexity**: `[MEDIUM]` `` with no suffix.
10. Cards A–D are removed. The quiz answers are the sourced facts.

## Material cuts

- Product tour of Grafana, Loki, Jaeger as a visualizer, Tempo, Elasticsearch, Fluent Bit, and Promtail. Effect: the learner still meets the three signals, collection direction, and the snapshot roles the overview names. No stated outcome required those product names.
- Kalman and any other named filter. Effect: none of the five outcomes names a filter.
- Head sampling and tail sampling. Effect: outcome 3 still uses parent and child spans, the sampling bit, and the collector's "smart sampling".
- metrics-server install and fabricated CPU numbers in the timed lab. Effect: outcome 5 still contrasts a CPU or memory gauge with a request rate, in prose and in the quiz. The lab uses objects the cluster already stores.
- "Four Golden Signals" and any "Google defines" attribution. `sre.google` is not an allowlisted source. Effect: RED, USE, SLI, SLO, and error budget stay as this lesson's labelled terms. Their premises are `rate()`, counters, histograms, and the Metrics API.
- Kubernetes "v1.35+" urgency paragraph. Effect: the exam pin is not taught as a page fact. The lab pins kind's published node image and the kubectl client the workflow installs.
- A paraphrase of what Module 1.5 teaches. Effect: the route remains.

The first repair is shorter (733 lines to 498) because those cuts remove tours, cards, and an incident narrative. Each of the five outcomes still has a section and a quiz or exercise check. The editorial repair below then added the missing teaching. The page this seed binds is 589 lines.

## Classes this repair pre-empts

- Snapshot exclusive-placement: the snapshot says to verify pins before relying on a newer release. It does not say the facts exist only in the table.
- Combined YAML: the alerting fence is the v3.16.0 alerting-rules example, including `groups`, `name: example`, and `HighRequestLatency`. It is not labelled an Alertmanager rule.
- Ambiguous "that page": sentences name the overview, the metric-types page, the functions page, the logging page, or the logs model.
- Missing field or definition: ConfigMap `data`, pod phase `Running`, histogram `_bucket` / `le` / `+Inf`, and the log-record field names are the upstream words.
- Unsupported alternatives inside advice: advice rows do not offer an unsourced second procedure.
- Lesson cited as the only premise: guidance premises are the upstream sentences, not this page.
- Changelog or release text that is only site navigation: version sentences use the captured release pages and the client-version formatter.
- Shell and wrapper behaviour: the exercise wrappers cite Bash, `mktemp`, `grep`, and `tr` through the captures the seed will bind. They are not claimed as kubectl behaviour.
- Docker context and `DOCKER_HOST`: the hint matches the contexts page (a set `DOCKER_HOST` overrides the active context; the inspect example uses a `unix://` endpoint).
- Version output and runtime identity: `kind version` is "kind v" plus the core version; `kubectl version --client` prints `Client Version:` and the git version; the node `Id` is the Engine API field, 64 hex characters from `hex.EncodeToString` of 32 bytes.
- `kind delete cluster --kubeconfig`: the delete command's help text defines the flag. The proof runs that command.
- Command output the manual does not state: the exercise does not require a particular nginx log line or a particular event. `kubectl get` prints a table of the named type. Event is a cluster report with limited retention. PromQL fences are quoted examples and labelled illustrative.

## Author omission census of the superseded 498-line bytes

This table is the census of page SHA-256 `2e9e3c57cb42073fee6668c4250a8a2126950efa4bcf4c900774e48ca31bc4f6`. It does not bind the current page. The current census is the section "Author omission census of the repaired bytes" below.

| Surface | Author coverage |
| --- | --- |
| Frontmatter, banner, time, and prerequisites | MD14-C001 through MD14-C004. The complexity marker cites the committed rubric line. Prerequisite links are title and route only. |
| Outcomes | MD14-C005. Each outcome names a check the later sections source. |
| Why this module matters | MD14-C006, MD14-C007, and guidance MD14-G001. The isolation story is labelled `Hypothetical scenario:`. The advice premises are the overview's standalone server and the logging page's eviction sentence. |
| Signals, metrics, collection, logs, and traces | MD14-C008 through MD14-C015 and guidance MD14-G002 through MD14-G004. OpenTelemetry and Prometheus sentences use the pinned overview, metric types, data model, functions, exposition, and logs model. |
| Landscape snapshot | MD14-C016. Each pin is a captured release, documentation page, changelog, install page, or the 2018 graduation announcement. `kubectl logs` in that row has the logs command page as a candidate. |
| Service objectives, alerting, patterns, mistakes, and the decision framework | MD14-C017 through MD14-C021 and guidance MD14-G005 through MD14-G007. SLI, SLO, error budget, RED, and USE are labelled as this lesson's names. The alerting fence is the v3.16.0 example. |
| Quiz | MD14-C022 through MD14-C026. Each answer is a sourced fact from the section it checks. |
| Hands-on exercise | MD14-C027 through MD14-C035 and guidance MD14-G008 through MD14-G010. Runnable fences are in the lab proof. The histogram fence is labelled illustrative. Success criteria cite the command pages. The proof file is not a candidate. |
| Sources and next module | MD14-C036 and MD14-C037. Every external destination in the list has a capture. Next Module is the Module 1.5 title and route only. |

The 47 claims are contiguous and cover lines 1 through 498. The author census lists zero uncovered statements. Ten claims are `author_guidance` (MD14-G001 through MD14-G010) with 20 premises. The first source round has 4 batches of at most 12 claims:

| Batch | Claim IDs |
| --- | --- |
| 1 | MD14-C001, MD14-C002, MD14-C003, MD14-C004, MD14-C005, MD14-C006, MD14-C007, MD14-G001, MD14-C008, MD14-C009, MD14-G002, MD14-C010 |
| 2 | MD14-C011, MD14-C012, MD14-G003, MD14-C013, MD14-C014, MD14-C015, MD14-G004, MD14-C016, MD14-G005, MD14-G006, MD14-C017, MD14-C018 |
| 3 | MD14-G007, MD14-C019, MD14-C020, MD14-C021, MD14-C022, MD14-C023, MD14-C024, MD14-C025, MD14-C026, MD14-C027, MD14-C028, MD14-C029 |
| 4 | MD14-C030, MD14-G008, MD14-C031, MD14-C032, MD14-G009, MD14-C033, MD14-G010, MD14-C034, MD14-C035, MD14-C036, MD14-C037 |

Batch 1 of that superseded plan carried the 498-line census above. It is not the batch plan for the current page.

## Seeded-bytes editorial, input to this repair

`docs/content-upgrade/reviews/2026-12-09-modern-devops-module-1.4-editorial-ed2.md` records the editorial on the 498-line bytes. Reviewer `gemini-4-neon-high`, native AGY, high effort, read-only. Task `turn-kd-39-md14prep-ed2`, nonce `71d8fc9302774909accc36536c4faff6`, pinned head `9f857bbbed6d2293fb656feacea82e3974529ead`, page SHA-256 `2e9e3c57cb42073fee6668c4250a8a2126950efa4bcf4c900774e48ca31bc4f6`. Finished 2026-12-09T05:08:53.718630+00:00. Sealed reply SHA-256 `881e89f366452ce2a23b67e0c683005fc92b03dac4571223c8aeb7447332928d`. Verdict NEEDS_CHANGES. D1 3, D2 3, D3 3, D4 4, D5 2, D6 3, D7 3, D8 3, sum 24/40. L1 2, L2 2, L3 2, L4 3, L5 3, sum 12/25. All ten guidance claims on that digest were approved. Those approvals do not bind page SHA-256 `4ea615e0a721b480cd05dd45c8e2045c64d9fbf26d3c299480ea7e1b1890c35d`. This record is the input to the repair below. It is not the final editorial.

## Material additions and their effect on the five outcomes

The editorial repair adds teaching the 498-line page omitted. It does not remove a stated outcome.

| Addition | Effect on the stated outcomes |
| --- | --- |
| Why this module matters now teaches that Prometheus stores metrics as time series, that alerting rules define conditions in the Prometheus expression language and send notifications, and that the logs model names `SeverityText`, `Body`, and `TraceId`. Quiz question 1 asks the learner to compare the chart with the log record. | Outcome 1 is taught and assessed. It was previously only listed. |
| Quiz `<summary>` labels name the comparison, not the answer. The six answers stay sourced facts. | All five outcomes keep a check. The learner sees the question before the fact. |
| Native histogram is the metric-types sentence about composite samples. HPA and VPA are the resource-metrics names. CRI stays the logging page's name for the format and is not expanded. The recording-rule sentence is the data-model note that colons are reserved for user-defined recording rules. The worked contrast quotes `rate()` before aggregate and the functions page's `le` rule. | Outcomes 2 and 5 keep their checks and use the upstream wording the editorial said was missing. |
| The SLI hypothetical sets no numeric target. The sentence says this lesson does not assign a number to the target. | Outcome 5 stays a design task. No availability percentage and no latency number were added. |
| The exercise is a labelled hypothetical: a checkout timed out and the rate chart does not name it. Visible steps say what to predict. Concept, approach, and command sit in closed details. The Bash fence bodies are unchanged. | The learner still runs the same commands. Outcome 1's comparison is now the exercise question as well as the quiz. |
| Guidance MD14-G011 labels the time-series, alert-expression, and log-record sentences as lesson advice. Its premises are the overview, the alerting page, and the logs model. This page is not a premise. | Outcome 1's comparison stays advice plus sourced measurements. |

The page grew from 498 lines to 589 because of these additions. The cuts in "Material cuts" stay cut.

## Author omission census of the repaired bytes

Read at page SHA-256 `4ea615e0a721b480cd05dd45c8e2045c64d9fbf26d3c299480ea7e1b1890c35d` (589 lines, commit `9d54c345724985ad202bcc34b5ef4ac44f4f534f`). Every statement outside code fences is inside one claim span. The 53 claims are contiguous from line 1 through line 589. Zero uncovered statements.

| Surface | Lines | Author coverage |
| --- | --- | --- |
| Frontmatter | 1–7 | MD14-C001, internal. |
| Complexity banner | 8–9 | MD14-C002, internal. The marker cites the committed rubric line. |
| Planning time | 10–11 | MD14-C003, internal. |
| Prerequisites | 12–13 | MD14-C004, internal. Title and route only, including Kubernetes Basics and Module 1.1. |
| Outcomes | 14–21 | MD14-C005, mixed. |
| Why: measurements | 22–28 | MD14-C006, mixed. Overview, alerting page, and logs model. |
| Why: lesson advice | 29–30 | MD14-G011, `author_guidance`. Three premises. |
| Checkout hypothetical | 31–32 | MD14-C007, mixed. Labelled `Hypothetical scenario:`. |
| Standalone server | 33–34 | MD14-C008, external. Prometheus overview. |
| Graphs hypothetical | 35–36 | MD14-C009, mixed. Labelled `Hypothetical scenario:`. |
| Eviction advice | 37–38 | MD14-G001. Overview standalone server and the logging page's eviction sentence. |
| Signals and the span drawing | 39–59 | MD14-C010, mixed. OpenTelemetry overview. The drawing is not a captured trace. |
| Illustrative log record | 60–68 | MD14-C011, mixed. Labelled illustrative exercise data, not a running-system capture. |
| Conventions and collector | 69–73 | MD14-C012, external. OpenTelemetry overview. |
| Metric types and the data model | 74–83 | MD14-C013, external. Metric types and the data model. |
| Cardinality advice | 84–85 | MD14-G002. A label change creates a series. `TraceId` is the request trace id. |
| Worked `rate()` and histogram contrast | 86–111 | MD14-C014, external. Functions page and metric types. |
| Collection directions | 112–119 | MD14-C015, external. Overview, exposition, logging, and resource metrics. |
| Direction advice | 120–121 | MD14-G003. Pull over HTTP. Push of time series through an intermediary gateway. |
| Logs | 122–131 | MD14-C016, external. |
| Logs pause | 132–139 | MD14-C017, external. |
| Traces and log records | 140–143 | MD14-C018, external. |
| Scrub advice | 144–145 | MD14-G004. The collector can scrub. |
| Landscape snapshot | 146–161 | MD14-C019, external. Dated 2026-12. Tools are peers. Commands in the row have command-page candidates. |
| Lesson-name frame for SLI, SLO, error budget, RED, and USE | 162–165 | MD14-C020, internal. This span does not cite an external page. |
| Service-objective advice | 166–167 | MD14-G005. |
| SLI hypothetical | 168–169 | MD14-C021, mixed. No numeric target. |
| RED and USE advice | 170–171 | MD14-G006. |
| RED and USE pause | 172–179 | MD14-C022, external. |
| Alerting rules and the v3.16.0 example | 180–201 | MD14-C023, external. Alerting page and the data-model colon note. |
| Alert advice | 202–203 | MD14-G007. |
| CPU hypothetical | 204–205 | MD14-C024, mixed. |
| Patterns and mistakes | 206–223 | MD14-C025, external. |
| Decision framework | 224–235 | MD14-C026, external. Includes logs, events, and `kubectl` command pages. |
| Quiz questions 1–6 | 236–285 | MD14-C027 through MD14-C032. Summaries do not name the answer. |
| Exercise introduction | 286–293 | MD14-C033, mixed. Labelled hypothetical. |
| Setup approach hints | 294–313 | MD14-C034, external. kind, kubectl, nginx, and Docker context captures. |
| Setup fence and its teaching | 314–357 | MD14-C035, external. The Bash fence is lab proof block 1. |
| Docker recovery advice | 358–359 | MD14-G008. |
| Task 1 | 360–406 | MD14-C036, external. ConfigMap, logs model, and `kubectl` pages. Lab proof block 2. |
| Task 2 | 407–463 | MD14-C037, external. Rollout, pod phase, logs, events, and the nginx pin. Lab proof block 3. |
| Rollout advice | 464–465 | MD14-G009. |
| Task 3 | 466–491 | MD14-C038, external. The text fence quotes the functions-page example and is lab proof block 4, skipped. |
| Cleanup advice | 492–495 | MD14-G010. |
| Cleanup fence | 496–547 | MD14-C039, external. Lab proof block 5. |
| Generalization, reflection, and success criteria | 548–553 | MD14-C040, mixed. |
| Sources list | 554–586 | MD14-C041, external. Every listed destination has a capture. The proof file is not a candidate. |
| Next module | 587–589 | MD14-C042, internal. Module 1.5 title and route only. |

Eleven claims are `author_guidance` (MD14-G001 through MD14-G011) with 23 premises. No lab-proof file is a candidate. There is no `lab_run` claim.

The first source round on these bytes has 5 batches of at most 12 claims. Batch 1 also carries this census of the repaired bytes.

| Batch | Claim IDs |
| --- | --- |
| 1 | MD14-C001, MD14-C002, MD14-C003, MD14-C004, MD14-C005, MD14-C006, MD14-G011, MD14-C007, MD14-C008, MD14-C009, MD14-G001, MD14-C010 |
| 2 | MD14-C011, MD14-C012, MD14-C013, MD14-G002, MD14-C014, MD14-C015, MD14-G003, MD14-C016, MD14-C017, MD14-C018, MD14-G004, MD14-C019 |
| 3 | MD14-C020, MD14-G005, MD14-C021, MD14-G006, MD14-C022, MD14-C023, MD14-G007, MD14-C024, MD14-C025, MD14-C026, MD14-C027, MD14-C028 |
| 4 | MD14-C029, MD14-C030, MD14-C031, MD14-C032, MD14-C033, MD14-C034, MD14-C035, MD14-G008, MD14-C036, MD14-C037, MD14-G009, MD14-C038 |
| 5 | MD14-G010, MD14-C039, MD14-C040, MD14-C041, MD14-C042 |

The 589-line census and the batch table above do not bind page SHA-256 `825d7be16569d35e3a17002b070be20a1abd0baae82703b9555162f29aa7bb09`. The binding census is the next section.

## Confirmation-editorial repair (2026-12-09T06:16:34Z)

The repeat editorial is `docs/content-upgrade/reviews/2026-12-09-modern-devops-module-1.4-editorial-ed3.md`. Verdict NEEDS_CHANGES. D 27/40, L 16/25. Its guidance approvals bind digest `4ea615e0a721b480cd05dd45c8e2045c64d9fbf26d3c299480ea7e1b1890c35d` only. The lead ruling MD14P-ED4 (2026-12-09T05:47:17Z) refused a floor waiver and authorized one repair push, then one confirmation editorial. This section is that repair. It does not trim the page.

### Class 8, protected diagrams

origin/main has 6 Mermaid fences (lines 40, 82, 255, 310, 426, 485 of the 733-line page). The 589-line repair had 1. This page has 6 (lines 33, 56, 75, 172, 238, 314). A diagram whose nodes were not in a capture was corrected, not copied.

| Main drawing | This page | Why |
| --- | --- | --- |
| Monitoring versus observability, with the WHAT/WHY slogan | Lines 33–42. Asks whether the series named the question. | No capture states that slogan. The drawing uses the overview's time series and the logs model's `SeverityText`, `Body`, and `TraceId`. |
| Three pillars, including "CPU at 90%" and a 300 ms trace | Lines 56–71. Metrics, tracing, baggage, and the log signal, sharing context propagation. | The v1.63.0 overview names those signals. It does not use "pillars" or those numbers. |
| Request sequence with invented millisecond splits | Lines 75–84. Parent and child spans. The prose says it is not a captured trace. | No capture states those timings. The parent/child edge is the trace model. |
| A typical stack through Fluentd, Elasticsearch, Loki, Jaeger, Tempo, and Grafana | Lines 172–184. Pull over HTTP versus push through a gateway or a logging agent. | No capture states that stack as the architecture. The drawing is not a ranking. Grafana and Alertmanager stay roles in the overview sentence. |
| Four golden signals and a catch-most-problems slogan | Lines 238–248. This lesson's SLI, SLO, error budget, RED, and USE names. | Those names are lesson advice. The brand and the slogan are not in a capture. |
| Decision flow ending at dashboards and kube-state-metrics | Lines 314–333. The same questions as the decision table. | The table's records are the time series, `rate()`, the histogram quantile, the parent span id, the container log, the Metrics API, and an Event. kube-state-metrics is not that record. |

### Outcome effect of this repair

The five outcomes in the outcome map stay. None was removed. The page grew from 589 lines to 823.

| Change | Effect |
| --- | --- |
| "The page says" sentences are restated as the engineering fact. Real boundaries stay: head and tail sampling, no number on the target, `0.5` and `10m` are not a universal target, and the lab does not run Prometheus. | No outcome removed. The same facts remain, without pointing at the page as a source. |
| The checkout hypothetical is a walkthrough: two counters, `rate()` of each before the comparison, the comparison as the SLI, the target as the SLO, the remaining shortfall as the error budget. No number is assigned. | Outcome 5 is practiced on one window. |
| Mistake row 1 states that any decrease between two consecutive float samples is a counter reset, and that a value which can fall belongs on a gauge. | Outcome 2 names the reset the functions page states. |
| Quiz items are new scenarios. No question names its answer. | The five outcomes stay assessed. |
| Task 3 adds Deployment `web-probe`. Its readiness probe requests `/missing` on port 80. The learner reads Ready, the current log, and the events, then deletes it. The healthy `web` path stays. The old recall prompt is the skipped stretch, and the functions-page expression stays. | The exercise still practices a question the rate chart does not name. The probe is an added diagnosis, not a replacement of an outcome. |
| The five corrected diagrams restate sourced sentences. | Each section that had a drawing on main has one again. |

### Author omission census of the 823-line bytes

Read at page SHA-256 `825d7be16569d35e3a17002b070be20a1abd0baae82703b9555162f29aa7bb09` (823 lines, commit `b99c078c2e21658cae5dfeefeb658035279de36e`). Every line, including text inside fences, is inside one claim span. The 52 claims are contiguous from line 1 through line 823. Zero uncovered statements. No lab-proof file is a candidate. There is no `lab_run` claim.

| Surface | Lines | Author coverage |
| --- | --- | --- |
| Frontmatter | 1–7 | MD14-C001, internal. |
| Complexity banner | 8–9 | MD14-C002, internal. |
| Planning time | 10–11 | MD14-C003, internal. |
| Prerequisites | 12–13 | MD14-C004, internal. Title and route only. |
| Outcomes | 14–21 | MD14-C005, mixed. |
| Why: measurements | 22–28 | MD14-C006, mixed. |
| Why: lesson advice | 29–30 | MD14-G011. Three premises. |
| Checkout hypothetical and its drawing | 31–43 | MD14-C007, mixed. Labelled `Hypothetical scenario:`. |
| Standalone server | 44–45 | MD14-C008, external. |
| Graphs hypothetical | 46–47 | MD14-C009, mixed. |
| Eviction advice | 48–49 | MD14-G001. |
| Signals and the signal drawing | 50–72 | MD14-C010, mixed. OpenTelemetry overview. |
| Trace model and the span drawing | 73–87 | MD14-C011, mixed. Overview and the trace specification. |
| Illustrative span and log records | 88–109 | MD14-C012, mixed. Labelled illustrative exercise data. |
| Conventions and collector | 110–113 | MD14-C013, external. Head and tail sampling stay out of scope. |
| Metric types | 114–123 | MD14-C014, external. |
| Cardinality advice | 124–125 | MD14-G002. |
| `rate()`, histogram, and the worked contrast | 126–163 | MD14-C015, mixed. The two broken expressions are labelled illustrative. |
| Collection directions and the pull/push drawing | 164–185 | MD14-C016, external. |
| Direction advice | 186–187 | MD14-G003. |
| Logs | 188–205 | MD14-C017, external. |
| Trace id on a log record | 206–209 | MD14-C018, external. |
| Scrub advice | 210–211 | MD14-G004. |
| Landscape snapshot | 212–227 | MD14-C019, external. Dated 2026-12. Peers, not a ranking. |
| Lesson-name frame | 228–231 | MD14-C020, internal. |
| SLI, SLO, and error-budget advice | 232–233 | MD14-G005. |
| Checkout walkthrough | 234–235 | MD14-C021, mixed. No numeric target. |
| RED, USE, and their drawing | 236–249 | MD14-G006. |
| Checklist pause | 250–257 | MD14-C022, external. |
| Alerting example | 258–279 | MD14-C023, external. |
| Alert advice | 280–281 | MD14-G007. |
| CPU hypothetical | 282–283 | MD14-C024, mixed. |
| Patterns and mistakes | 284–301 | MD14-C025, external. |
| Decision table and drawing | 302–334 | MD14-C026, external. |
| Quiz 1 | 335–344 | MD14-C027, mixed. |
| Quiz 2 | 345–361 | MD14-C028, mixed. Illustrative expressions. |
| Quiz 3 | 362–393 | MD14-C029, mixed. |
| Quiz 4 | 394–406 | MD14-C030, external. |
| Quiz 5 | 407–414 | MD14-C031, mixed. |
| Quiz 6 | 415–422 | MD14-C032, external. |
| Exercise introduction | 423–428 | MD14-C033, mixed. The lab does not run Prometheus. |
| Setup | 429–494 | MD14-C034, external. Lab proof block 1. |
| Docker recovery advice | 495–496 | MD14-G008. |
| Task 1 | 497–543 | MD14-C036, external. Lab proof block 2. |
| Task 2 | 544–600 | MD14-C037, external. Lab proof block 3. |
| Rollout advice | 601–602 | MD14-G009. |
| Task 3 readiness diagnosis | 603–689 | MD14-C043, external. Pod API, lifecycle, probes task, both nginx Dockerfiles, and the kubectl pages. Lab proof block 4. The proof file is not a candidate. |
| Stretch | 690–718 | MD14-C038, external. Lab proof block 5, skipped. |
| Cleanup advice | 719–720 | MD14-G010. |
| Cleanup, generalization, reflection, challenge, success criteria | 721–783 | MD14-C039, external. Lab proof block 6. |
| Sources list | 784–820 | MD14-C041, external. Every listed destination has a capture. |
| Next module | 821–823 | MD14-C042, internal. Module 1.5 title and route only. |

The first source round on these bytes has 5 batches of at most 12 claims. Batch 1 also carries this census.

| Batch | Claim IDs |
| --- | --- |
| 1 | MD14-C001, MD14-C002, MD14-C003, MD14-C004, MD14-C005, MD14-C006, MD14-G011, MD14-C007, MD14-C008, MD14-C009, MD14-G001, MD14-C010 |
| 2 | MD14-C011, MD14-C012, MD14-C013, MD14-C014, MD14-G002, MD14-C015, MD14-C016, MD14-G003, MD14-C017, MD14-C018, MD14-G004, MD14-C019 |
| 3 | MD14-C020, MD14-G005, MD14-C021, MD14-G006, MD14-C022, MD14-C023, MD14-G007, MD14-C024, MD14-C025, MD14-C026, MD14-C027, MD14-C028 |
| 4 | MD14-C029, MD14-C030, MD14-C031, MD14-C032, MD14-C033, MD14-C034, MD14-G008, MD14-C036, MD14-C037, MD14-G009, MD14-C043, MD14-C038 |
| 5 | MD14-G010, MD14-C039, MD14-C041, MD14-C042 |

## Confirmation editorial (2026-12-09T06:30:54Z)

Record `docs/content-upgrade/reviews/2026-12-09-modern-devops-module-1.4-editorial-ed4.md`. Guidance record `docs/content-upgrade/reviews/2026-12-09-modern-devops-module-1.4-guidance-editorial.json`. Reviewer `gemini-4-neon-high`, native AGY, high effort, read-only. Task `turn-kd-39-md14prep-ed4`, nonce `184430147a3c48989a5833f748f8a9e8`, pinned head `a94f2b44ef894eb8bbbd3b572fa7a04dbee33d79`. Admitted `2026-12-09T06:23:32.864693+00:00`, finished `2026-12-09T06:27:41.030679+00:00`, duration 238.482 s. Prompt SHA-256 `8ed15301babb6f289ce0d458fc081ff7086342b802c83fc87a7ef3fca108bd6d`. Sealed reply SHA-256 `4b964b897020b0261fabf652a462452ab39eee226ef81e94e7baeb6a5e56fa7c`. Verdict PASS. D 33/40 (D1 5, D2 4, D3 4, D4 4, D5 4, D6 4, D7 4, D8 4). L 21/25 (L1 4, L2 4, L3 4, L4 4, L5 5). All eleven guidance claims are APPROVE on page digest `825d7be16569d35e3a17002b070be20a1abd0baae82703b9555162f29aa7bb09`. Material findings: none.

Carried nits stay, because a page edit would move the bytes this PASS binds:

| Nit | Lines | Disposition |
| --- | --- | --- |
| Quiz 6 names the durations before the question clause | 415 | Carried. The answer still states the `keep_firing_for` window. |
| Quiz 1 summary says "a log record" before the disclosure | 339 | Carried. The question still asks which record can be queried. |
| "that page's" in the logs section | 192 | Carried. The CRI sentence remains a scope boundary. The guidance sentence at line 210 was approved. |
| Sources list omits the trace data-model filename | 784–820 | Carried. The seed already cites that page for `ParentSpanId`. |
| Stretch overlaps quiz 2 on dropping `le` | 690–715 | Carried. The stretch adds the counter-reset check beside the valid expression. |
