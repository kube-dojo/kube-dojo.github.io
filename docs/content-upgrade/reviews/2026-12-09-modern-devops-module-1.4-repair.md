# Modern DevOps 1.4 preparation repair

Recorded 2026-12-09T04:46:51Z. Seed and census recorded 2026-12-09T05:02:09Z. One scoped repair of `src/content/docs/prerequisites/modern-devops/module-1.4-observability.md` on the main-baseline bytes. No source round in this change. The canonical seed is `docs/citation-seeds/prerequisites-modern-devops-module-1.4-observability.json`, file SHA-256 `24e5276602ba4dcd99ce0ffc5bddf27634a471fc48342c12a3f76520e9f6f708`, bound to page commit `001e562c7739c9c154933e79981ddf24225f58c6` and the page SHA below. The scratch packet built by the main builder exited 0 at 2026-12-09T05:01:26Z, packet SHA-256 `054681b916500e8b8dce14924b9a928984d4c0b39d5e5bcbdc8728b590a91214`, with zero literal gaps, zero uncaptured links, and no coverage waivers. The seed has 47 claims, 53 sources, and 10 `author_guidance` claims. No lab-proof file is a candidate. There is no `lab_run` claim. A later page edit requires a reseed and a new proof binding in the same PR.

## Digests

Page SHA-256 before `1f6ff2a47c0bc31096c0cd76ee229ce9c04c72f13c95d2431537a049650a874c` (733 lines on origin/main `fe71556ae17764df992242436bcfac9a38c50eac`; the page blob is unchanged from the dispatch probe). Page SHA-256 after `2e9e3c57cb42073fee6668c4250a8a2126950efa4bcf4c900774e48ca31bc4f6` (498 lines).

Lab proof `scripts/labs/proofs/md-1.4-observability.json` SHA-256 `ca77ec97d106b617dab0809d15a8485a8465e56cbd25d6050868adc7612ad0e2`. `scripts/labs/lab_proof.py check` exited 0 at 2026-12-09T04:53:37Z and printed the page SHA above. That check does not start a cluster. The hosted "Lab proofs on kind" run is the execution proof.

The kubectl version link is the raw changelog at tag v1.37.4, whose file contains the v1.37.3 client-binaries section. The GitHub HTML page at tag v1.37.3 is navigation, not the changelog body.

Baseline editorial: `docs/content-upgrade/reviews/2026-12-09-modern-devops-module-1.4-baseline-editorial.md`. Reviewer `gemini-4-neon-high`, native AGY, high effort, read-only. Task `turn-kd-39-md14prep-ed1`, nonce `8bdd347309ea47d7a223fb8bdf284528`, pinned head `e463a15e45625da7c714d68a06255339afc3086e`, finished 2026-12-09T04:25:11.566531+00:00, sealed reply SHA-256 `f336fd2a8f82fdd719175e6472b3bee645a1158de4736b9b0dec3648a7640501`. Verdict NEEDS_CHANGES. Module 24/40. Lab 10/25.

## Lab decision

Applicable. The Hands-On section asks the learner to run Bash. The proof has four required Bash blocks (setup, ConfigMap record, Deployment phase/log/events, cleanup) and one skipped `text` block. The skipped block quotes the Prometheus v3.16.0 functions-page classic-histogram example. The kind cluster has no Prometheus server, so the fence is not executed. The proof file is not a citation candidate.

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

The page is shorter (733 lines to 498) because those cuts remove tours, cards, and an incident narrative. Each of the five outcomes still has a section and a quiz or exercise check.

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

## Author omission census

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

Batch 1 also carries this whole-page omission census.
