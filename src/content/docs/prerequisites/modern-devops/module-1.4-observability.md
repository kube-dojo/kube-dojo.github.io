---
revision_pending: false
title: "Module 1.4: Observability Fundamentals"
slug: prerequisites/modern-devops/module-1.4-observability
sidebar:
  order: 5
---

> **Complexity**: `[MEDIUM]`
>
> **Time to Complete**: 70–100 minutes (planning estimate for reading, the exercise, and cleanup).
>
> **Prerequisites**: [Kubernetes Basics](/prerequisites/kubernetes-basics/) and [Module 1.1: Infrastructure as Code](/prerequisites/modern-devops/module-1.1-infrastructure-as-code/).

## What You'll Be Able to Do

- **Compare** a check of signals you chose in advance with a record you can query for a question you did not chart ahead of time.
- **Evaluate** a counter, a gauge, and a histogram query without swapping their math: take `rate()` before you aggregate, and keep `le` when you aggregate a classic histogram.
- **Diagnose** a request that crosses process boundaries by reading which span is the parent and which log record shares its `TraceId`.
- **Implement** one structured log record that uses the OpenTelemetry field names `SeverityText`, `Body`, and `TraceId`.
- **Design** an SLI, an SLO, and an error budget for a user-visible result, using this lesson's definitions, rather than substituting a CPU or memory gauge.

## Why This Module Matters

The prerequisite links above are the route into this module. This module adds the records you keep about a running workload.

Prometheus collects and stores its metrics as time series data: metrics information is stored with the timestamp at which it was recorded, alongside optional key-value pairs called labels. Metrics are numerical measurements. Alerting rules define alert conditions based on Prometheus expression language expressions and send notifications about firing alerts to an external service. The OpenTelemetry logs model names `SeverityText` (the severity text, also called log level), `Body` (the body of the log record), and `TraceId` (the request trace id).

**Lesson advice.** Treat a time series, or an alert expression written against one, as a check you chose in advance. Treat a log record that carries `SeverityText`, `Body`, and `TraceId` as a record you can query when that series does not name the question.

**Hypothetical scenario:** The only chart is the request-rate series. One checkout times out. The series has no label for that checkout, so the chart does not name it. A log record that carries `SeverityText`, `Body`, and `TraceId` can still be read for that checkout.

```mermaid
flowchart TD
  Q["Did the series name the question?"]
  Y["Time series or alert expression: a check chosen in advance"]
  N["Log record with SeverityText, Body, and TraceId"]
  Q -->|named| Y
  Q -->|not named| N
```

The drawing asks the same question as the scenario above.

Each Prometheus server is standalone and does not depend on network storage or other remote services. You can rely on it when other parts of your infrastructure are broken. Prometheus is not a good choice when you need complete per-request accuracy, such as billing, because the collected data will likely not be detailed and complete enough.

**Hypothetical scenario:** The only copy of a team's graphs is stored in the database that just stopped answering. The graphs will not open. A Prometheus server that does not use that database can still answer questions about samples it has already scraped.

**Lesson advice.** Keep the measurements you will need during a failure on a path that does not depend on the failing component. A container log that exists only on the node is removed with the pod when the pod is evicted.

## Signals You Can Record

The series in the previous section answers a check you already chose. A trace answers which operation called which, including across processes.

The OpenTelemetry specification v1.63.0 overview organizes clients into signals. It names tracing, metrics, and baggage as examples of separate signals, and it also defines a log signal. Signals share a context-propagation subsystem and function independently from each other. This lesson works with metrics, logs, and traces. Baggage is the specification's mechanism for propagating name/value pairs. It indexes events in one service with attributes from a prior service in the same transaction. The exercises below do not propagate baggage.

```mermaid
flowchart TD
  subgraph sig ["Signals that function independently"]
    M["Metrics"]
    T["Tracing"]
    B["Baggage"]
    L["Log signal"]
  end
  C["Shared context-propagation subsystem"]
  M --> C
  T --> C
  B --> C
  L --> C
```

The drawing names the signals in that overview, including baggage, and the subsystem they share.

A distributed trace is a set of events from one logical operation, consolidated across components. Those events can cross process, network, and security boundaries. A trace is a directed acyclic graph of spans. The edges are parent and child relationships.

```mermaid
sequenceDiagram
  participant A as Span A
  participant B as Span B
  participant D as Span D
  A->>B: parent to child
  B->>D: parent to child
```

The diagram draws two parent-to-child edges: Span A to Span B, and Span B to Span D. A span represents an operation. The drawing shows a parent and a child. It is not a trace captured from a running system.

SpanContext identifies the span in the trace and MUST be propagated to child spans and across process boundaries. `TraceId` is 16 randomly generated bytes. It groups all spans for one trace across all processes. `SpanId` is 8 randomly generated bytes. When a span id is passed to a child span, it becomes that child's parent span id. TraceFlags includes a sampling bit for whether the trace is sampled.

**Illustrative records.** Not a capture from a running system. A trace id is 16 bytes and a span id is 8 bytes, written here as hexadecimal exercise data. `ParentSpanId` is the parent's `SpanId`, or empty for a root span. When an operation creates a child span, it records the parent's `SpanId` as its `ParentSpanId` and generates a new `SpanId`. The log record carries the same `TraceId`.

```text
TraceId: 00112233445566778899aabbccddeeff
SpanId: aabbccddeeff0011
ParentSpanId:
```

```text
TraceId: 00112233445566778899aabbccddeeff
SpanId: 0011223344556677
ParentSpanId: aabbccddeeff0011
```

```text
SeverityText: Error
Body: checkout timed out
TraceId: 00112233445566778899aabbccddeeff
```

The empty `ParentSpanId` is the root span. The second span's `ParentSpanId` is that root's `SpanId`, so the root caused the child. The logs model calls `TraceId` the request trace id. The shared trace id connects the log line to both spans.

The Semantic Conventions define the keys and values that describe commonly observed concepts, protocols, and operations. Those conventions live in their own repository. The key list is in that repository, not in this module.

A collector can collect traces, metrics, and eventually logs, do aggregation and smart sampling, and export to a backend. It can also enrich or transform telemetry, including scrubbing personal information. Jaeger and Prometheus are examples of other libraries a collector can collect from. That list is not a ranking. This lesson does not describe head sampling or tail sampling. The sampling words in that overview are the sampling bit and smart sampling.

## Metrics

A check you chose in advance is often one of the three metric types below: a counter, a gauge, or a histogram.

A counter is a cumulative metric that can only increase or be reset to zero on restart. Do not use a counter for a value that can decrease, such as the number of currently running processes. Use a gauge for that. A gauge is a single numerical value that can arbitrarily go up and down.

A classic histogram counts observations in configurable buckets and also exposes a sum. For a base name `<basename>` the series are `<basename>_bucket{le="<upper inclusive bound>"}`, `<basename>_sum`, and `<basename>_count`. The count series is identical to the bucket whose `le` is `"+Inf"`. A native histogram is exposed and ingested as composite samples. Each sample represents the count and sum of observations together with a dynamic set of buckets. The server flattens types other than native histograms into untyped float series. Use `histogram_quantile()` for a quantile from a classic or native histogram.

Every time series is uniquely identified by its metric name and optional labels. The change of any label's value, including adding or removing a label, creates a new time series.

**Lesson advice.** Do not put an unbounded identifier, such as a distinct user id, into a label. Each distinct value creates another series. Keep high-cardinality identifiers in a log or a span, where the logs model already has a `TraceId` field, rather than in a metric label.

`rate(v range-vector)` calculates the per-second average rate of increase. It adjusts for breaks in monotonicity, such as counter resets when a target restarts, and it extrapolates to the ends of the range so a missed scrape does not have to line up with the range. `rate` should only be used with counters. When you combine `rate()` with an aggregation such as `sum()`, take `rate()` first and then aggregate. Otherwise `rate()` cannot detect counter resets when a target restarts. Any decrease between two consecutive float samples is interpreted as a counter reset.

**Illustrative query.** The functions page at Prometheus v3.16.0 gives this expression. It is not a query against the lab cluster.

```text
rate(http_requests_total{job="api-server"}[5m])
```

`histogram_quantile(φ scalar, b instant-vector)` calculates the φ-quantile. For a classic histogram each sample needs an `le` label. Aggregate with `sum()` around `rate()`, and include `le` in the `by` clause. Float samples without `le` are ignored.

**Illustrative query.** Classic histogram, 90th percentile over 10 minutes, aggregated by `job`. Quoted from the same functions page.

```text
histogram_quantile(0.9, sum by (job, le) (rate(http_request_duration_seconds_bucket[10m])))
```

**Worked contrast.** Three illustrative expressions. They are not queries against the lab cluster. The first is the functions-page example: `rate()` is inside `sum by`, and `le` stays in the `by` clause. The second puts `rate()` around the sum. That is the order the functions page rejects: otherwise `rate()` cannot detect counter resets when a target restarts. The third drops `le`. Float samples without an `le` label are ignored, so they do not enter `histogram_quantile()`.

```text
histogram_quantile(0.9, sum by (job, le) (rate(http_request_duration_seconds_bucket[10m])))
```

```text
histogram_quantile(0.9, rate(sum by (job, le) (http_request_duration_seconds_bucket[10m])))
```

```text
histogram_quantile(0.9, sum by (job) (rate(http_request_duration_seconds_bucket[10m])))
```

**Pause and predict.** A memory gauge stays flat across two scrapes, and the process restarted between them. Which type can show that the process restarted, and which sample can miss it?

<details><summary>Compare the two samples</summary>

A gauge is the current value and can go up or down, so a later sample can match the earlier one. A counter resets to zero on restart. `rate()` adjusts for that reset. The flat gauge does not record the reset.

</details>

## Collection Directions

The checks above still have to be collected. Prometheus and Kubernetes do that in different directions.

Time series collection happens via a pull model over HTTP, and pushing time series is supported through an intermediary gateway. The Prometheus server scrapes metrics from instrumented jobs, either directly or through that gateway. As of Prometheus 2.0, processes that expose metrics to Prometheus use a text format by default, transmitted over HTTP.

The logging agent is a dedicated tool that exposes logs or pushes logs to a backend. metrics-server collects resource metrics pulled from each kubelet. The Metrics API offers CPU and memory for nodes and pods. The HorizontalPodAutoscaler (HPA) and the VerticalPodAutoscaler (VPA) both use data from the metrics API to adjust workload replicas and resources. That API offers the minimum CPU and memory metrics for automatic scaling with HPA or VPA, and `kubectl top` can read them. metrics-server is a reference implementation of the Metrics API.

```mermaid
flowchart LR
  subgraph pull ["Pull"]
    P1["Prometheus scrapes metrics over HTTP"]
    P2["metrics-server collects resource metrics pulled from each kubelet"]
  end
  subgraph push ["Push"]
    G["Pushing time series through an intermediary gateway"]
    A["A logging agent exposes logs or pushes logs to a backend"]
  end
```

The drawing separates the pull path from the push path. It is not a ranking of products.

**Lesson advice.** Name which direction a pipeline uses before you depend on it. A scrape is the pull over HTTP. A push of time series goes through an intermediary gateway. The lab below does not install a metrics pipeline. It uses records Kubernetes already stores on the cluster.

## Logs

A metric series answers the check you chose. A container log is the line you can still read when that series does not name the question, for as long as the file is still on the node.

Containers write to stdout and stderr with no agreed format. A container runtime handles and redirects any output generated to those streams. The integration with the kubelet is standardized as the CRI logging format. This lesson uses CRI as that page's name for the format. By default, if a container restarts, the kubelet keeps one terminated container with its logs. If a pod is evicted from the node, all corresponding containers are also evicted, along with their logs. The kubelet handles a `kubectl logs` request and reads the log file. Only the contents of the latest log file are available through `kubectl logs`. `kubectl logs --previous` retrieves logs from a previous instantiation of a container. `-c` selects a container.

Log rotation has been stable since Kubernetes v1.21. `containerLogMaxSize` defaults to 10Mi and `containerLogMaxFiles` defaults to 5.

The OpenTelemetry logs data model names `SeverityText` (also called log level), `Body`, and `TraceId` (request trace id). If `SpanId` is present, `TraceId` SHOULD also be present. The model does not assign production on or off states to severity strings.

**Pause and predict.** The pod is running and has never restarted. Which command reads the current container log, and which command asks for a previous instantiation?

<details><summary>Which command reads which log</summary>

`kubectl logs` reads the current container log. `kubectl logs --previous` asks for a previous instantiation. A pod that has never restarted has no previous instantiation for that flag to read. Read the current log and the namespace events instead of expecting a previous log to exist.

</details>

## Traces and Log Records

A log record can carry the same `TraceId` as a span. The logs model calls that field the request trace id. `TraceId` groups the spans of one trace across processes. Matching the two identifiers is how this lesson connects a log line to a trace. It does not put `TraceId` into a metric label. A new label value creates a new series.

**Lesson advice.** When a collector can scrub personal information, remove the sensitive fields before the record is stored. The overview names that scrub as something a collector can do. Do not treat "send every request body to every store" as a requirement of structured logging.

## Landscape Snapshot — as of 2026-12

Verify these pins against the upstream pages before you rely on a newer release. The rows are peers in this lesson. None of them is a ranking or a market share.

| Cited item | Pin this lesson uses | What the cited page supports |
| --- | --- | --- |
| Prometheus query functions and alerting rules | [v3.16.0](https://github.com/prometheus/prometheus/releases/tag/v3.16.0) | The `rate()` and `histogram_quantile()` expressions, and the alerting-rule example |
| Prometheus overview, metric types, data model, and exposition formats | The four Prometheus documentation pages linked in Sources | Pull over HTTP, scrape, label identity, text exposition |
| OpenTelemetry specification | [v1.63.0](https://github.com/open-telemetry/opentelemetry-specification/releases/tag/v1.63.0) | Signals, spans, SpanContext, log-record fields, collector |
| Kubernetes logs and the resource metrics pipeline | The kubernetes.io pages in Sources, read in 2026-12 | stdout and stderr, `kubectl logs`, Metrics API, `kubectl top` |
| Lab client tools | [kind v0.33.0](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) and [kubectl v1.37.3](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.4/CHANGELOG/CHANGELOG-1.37.md) | Used by the hands-on exercise. kubectl install steps are on the [Linux install page](https://kubernetes.io/docs/tasks/tools/install-kubectl-linux/) |
| CNCF maturity | [Announcement of 9 August 2018](https://www.cncf.io/announcements/2018/08/09/prometheus-graduates/) | Prometheus was the second project to graduate, following Kubernetes |
| CNCF hosting | Prometheus overview | Prometheus joined the CNCF in 2016 as the second hosted project, after Kubernetes |

Grafana or other API consumers can visualize collected data, and Alertmanager is the component that handles alerts. Those are roles in the Prometheus overview, not a requirement to install either product for this lesson.

## Service Objectives

The measurements above are the signals. The three names below are how this lesson talks about a target for a user-visible result.

**Lesson advice.** This lesson uses three terms for a user-visible target. An SLI is the measurement, such as the rate of failed requests compared with the rate of all requests. An SLO is the target you set for that SLI. An error budget is the shortfall that target still allows. A CPU or memory gauge from the Metrics API is a resource measurement. It can move while the request rates do not, so it is a poor substitute when the question is whether users succeeded.

**Hypothetical scenario:** One checkout window has two counters, failed checkouts and all checkouts. Take `rate()` of each counter before you compare them. That comparison is the SLI: the rate of failed checkouts compared with the rate of all checkouts. The SLO is the target you set for that comparison. While the failed-checkout rate stays within the target, the shortfall the target still allows remains. When the failed-checkout rate is worse than the target, that shortfall is what you have already spent. A CPU gauge from the Metrics API in the same window can be high while the comparison still meets the target. This lesson does not assign a number to the target.

**Lesson advice.** This lesson uses two checklists. RED is the request checklist: rate, errors, and duration. USE is the resource checklist: utilization, saturation, and errors. A request counter, an error counter, and a duration histogram can feed RED, using `rate()` and `histogram_quantile()`. The Metrics API's CPU and memory can feed the utilization part of USE. Saturation, such as work waiting for a worker, needs its own gauge if you expose one. RED and USE are names this lesson uses for those checklists.

```mermaid
flowchart TD
  SLI["SLI: the measurement"]
  SLO["SLO: the target you set for that SLI"]
  EB["Error budget: the shortfall that target still allows"]
  SLI --> SLO --> EB
  RED["RED: rate, errors, and duration"]
  USE["USE: utilization, saturation, and errors"]
```

The drawing uses this lesson's names for the target and the two checklists.

**Pause and predict.** Container CPU is high and the error rate is not. Which checklist is already answering the user-visible question?

<details><summary>Match the checklist to the question</summary>

RED's error rate is the user-visible failure measurement. The CPU gauge is utilization on the USE checklist. A high gauge does not by itself mean users are failing.

</details>

## Alerting Rules

An alert expression is one way to write the check you chose in advance. Alerting rules define alert conditions based on Prometheus expression language expressions and send notifications about firing alerts to an external service. The example below is quoted from the Prometheus v3.16.0 alerting rules. It is not a rule from this lesson's cluster.

```yaml
groups:
- name: example
  labels:
    team: myteam
  rules:
  - alert: HighRequestLatency
    expr: job:request_latency_seconds:mean5m{job="myjob"} > 0.5
    for: 10m
    keep_firing_for: 5m
    labels:
      severity: page
    annotations:
      summary: High request latency
```

The optional `for` clause makes Prometheus wait before counting the alert as firing. Until then the element is pending. An alerting rule without `for` becomes active on the first evaluation. `keep_firing_for` keeps the alert firing for that duration after the condition was last met. That clause can be used to prevent situations such as flapping alerts. The expression compares a series whose name contains colons with `0.5`. Colons are reserved for user-defined recording rules. They should not be used by exporters or direct instrumentation. This lesson does not define that rule and does not treat `0.5` or `10m` as a universal target.

**Lesson advice.** Write the alert expression for the user-visible measurement you chose as the SLI, and set `for` when one evaluation is not enough evidence to page. A resource gauge can still be a chart. It does not have to be the page.

**Hypothetical scenario:** A gauge of container CPU is high every afternoon. The request error rate for the same window is not. Paging on the gauge would wake someone while the user-visible rate still meets the target you set.

## Patterns and Mistakes

| Pattern | Why it holds |
| --- | --- |
| Count events that accumulate with a counter. Measure a level that can fall with a gauge. Measure a distribution with a histogram. | A counter can only increase or reset to zero. A gauge can go up and down. A classic histogram counts observations in buckets and also exposes a sum. |
| Take `rate()` before you aggregate a counter. | Otherwise `rate()` cannot detect counter resets when a target restarts. |
| Keep `le` in `sum by` when you aggregate a classic histogram for `histogram_quantile()`. | `histogram_quantile()` ignores float samples that lack `le`. |
| Propagate SpanContext to the child span. | SpanContext MUST be propagated to child spans and across process boundaries. |
| Put `TraceId` on the log record when you have a span id. | If `SpanId` is present, `TraceId` SHOULD also be present. |

| Mistake | Why it misleads |
| --- | --- |
| Using a counter for a value that decreases | A counter can only increase or be reset to zero on restart. Any decrease between two consecutive float samples is interpreted as a counter reset. Use a gauge for a value that can go down, such as the number of currently running processes. |
| Aggregating a counter before `rate()` | Otherwise `rate()` cannot detect counter resets when a target restarts. |
| Dropping `le` while aggregating a classic histogram | `histogram_quantile()` ignores float samples that lack `le`. |
| Storing the only copy of a graph on the component you are diagnosing | A standalone Prometheus server is there so you can rely on it when other parts are broken. |
| Treating a CPU gauge as the user-visible SLI | The gauge can move while request rates do not. |

## Decision Framework

| Question | Record that can answer it |
| --- | --- |
| Was this question charted in advance? | A time series, or an alert expression, answers a check you chose. A log record with `SeverityText`, `Body`, and `TraceId` answers a question that series does not name. |
| How fast is this counter increasing? | `rate()` on that counter |
| How long did the slow requests take? | `histogram_quantile()` on a duration histogram |
| Which span is the parent of this operation? | The child span's parent span id |
| What did the process write? | `kubectl logs` for the current container, or `--previous` for a previous instantiation |
| How much CPU and memory is a pod or node using now? | The Metrics API, which `kubectl top` reads |
| Did this pod get evicted, taking its logs with it? | The containers and their logs are gone, so `kubectl logs` cannot read them. An Event is a separate report, and events have a limited retention time. |

```mermaid
flowchart TD
  Q["What are you trying to answer?"]
  A["Charted in advance?"]
  B["How fast is the counter increasing?"]
  C["How long did the slow requests take?"]
  D["Which span is the parent?"]
  E["What did the process write?"]
  F["How much CPU and memory now?"]
  G["Did eviction take the logs?"]
  Q --> A --> A1["Time series, or a log record with SeverityText, Body, and TraceId"]
  Q --> B --> B1["rate on that counter"]
  Q --> C --> C1["A quantile from a duration histogram"]
  Q --> D --> D1["The child span parent span id"]
  Q --> E --> E1["Current container log, or a previous instantiation"]
  Q --> F --> F1["The Metrics API"]
  Q --> G --> G1["Logs are gone. An Event is a separate report"]
```

The drawing asks the same questions as the table.

## Quiz

**Question 1.** A payment chart stores only the request-rate series. One payment is declined, and that series has no label for the payment. Which record can still be queried for the decline?

<details><summary>Compare the chart with a log record</summary>

The rate series is a check stored as time series data. It does not name the payment. A log record that carries `SeverityText`, `Body`, and `TraceId` can still be read for that decline.

</details>

**Question 2.** These two expressions are illustrative. They are not queries against the lab cluster. What fails in each one when a target restarts or when a classic histogram is aggregated?

```text
histogram_quantile(0.9, rate(sum by (job, le) (http_request_duration_seconds_bucket[10m])))
```

```text
histogram_quantile(0.9, sum by (job) (rate(http_request_duration_seconds_bucket[10m])))
```

<details><summary>Diagnose the two expressions</summary>

The first puts `rate()` around the sum. `rate()` then cannot detect counter resets when a target restarts. The second drops `le` from `sum by`. `histogram_quantile()` ignores float samples that lack `le`, so those samples never enter the quantile. The functions-page example keeps `rate()` inside `sum by (job, le)`.

</details>

**Question 3.** These records are illustrative exercise data, not a capture. Which span caused the other, and which log line is in that trace?

```text
TraceId: ffeeddccbbaa99887766554433221100
SpanId: 1122334455667788
ParentSpanId:
```

```text
TraceId: ffeeddccbbaa99887766554433221100
SpanId: 99aabbccddeeff00
ParentSpanId: 1122334455667788
```

```text
SeverityText: Error
Body: payment declined
TraceId: ffeeddccbbaa99887766554433221100
```

```text
SeverityText: Error
Body: disk full
TraceId: 00112233445566778899aabbccddeeff
```

<details><summary>Match the parent and the log line</summary>

An empty `ParentSpanId` is a root span. The second span records that root's `SpanId` as its `ParentSpanId`, so the root caused the child. `TraceId` groups the spans of one trace. The payment log carries that same trace id. The disk-full log carries a different trace id, so it is not this trace. `TraceId` is not a metric label.

</details>

**Question 4.** A stored record looks like this. What is incomplete about it before you store it?

```text
SeverityText: Error
Body: payment declined
SpanId: 0011223344556677
```

<details><summary>Audit the record</summary>

`SeverityText` is the severity text, also called log level. `Body` is the body of the log record. `SpanId` is present and `TraceId` is not. If `SpanId` is present, `TraceId` SHOULD also be present. `TraceId` is the request trace id.

</details>

**Question 5.** A search handler's CPU gauge is high. The rate of failed searches, compared with the rate of all searches, still meets the target you set. Someone proposes paging on the CPU gauge. Which measurement tells you whether users got search results, what you would set as the target, and what shortfall that target still allows? Why is the gauge the wrong page?

<details><summary>Choose what to page on</summary>

The measurement is the SLI: the rate of failed searches compared with the rate of all searches. The target you set for that SLI is the SLO. The shortfall that target still allows is the error budget. The CPU gauge is a resource measurement from the Metrics API. It can move while the search rates still meet the target, so paging on it wakes someone while users are still succeeding. This lesson does not assign a number to the target.

</details>

**Question 6.** The example rule sets `for` to 10 minutes and `keep_firing_for` to 5 minutes. The condition is true on the first evaluation and still true five minutes later. What state is the alert in, and has it fired? After it has fired, the condition becomes false. What would you refuse to copy from `0.5` and `10m` into every other rule?

<details><summary>Trace the alert across evaluations</summary>

Elements that are active but not firing yet are pending. `for` waits 10 minutes before the alert fires, so five minutes of a true condition is still pending. After the alert has fired, `keep_firing_for` keeps it firing for 5 minutes after the condition was last met. The example compares a series whose name contains colons with `0.5`. Colons are reserved for user-defined recording rules. This lesson does not define that rule and does not treat `0.5` or `10m` as a universal target.

</details>

## Hands-On Exercise

**Hypothetical scenario:** A checkout timed out. The only chart you have is request rate, and that series does not name the checkout. You have the pod, its current log, and the namespace events. You also write one structured record with the field names this lesson uses. Before each task, predict the answer. The closed hints below conceal it.

The goal is to practice a question the chart does not answer, using Kubernetes objects and one log record you write yourself. The lab does not run Prometheus, and it does not install metrics-server.

### Setup

**Lab tool snapshot — as of 2026-12.** Use Bash, a local Docker Engine, [kind v0.33.0](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0), and [kubectl v1.37.3](https://kubernetes.io/docs/tasks/tools/install-kubectl-linux/). The kind release publishes the node image digest used below. The web server image is pinned by digest. For kubectl, use the download and checksum procedure on that install page.

Start in a fresh Bash terminal and keep it open through cleanup. Setup creates a private kind cluster, kubeconfig, and namespace. `obs_kubectl` calls `kubectl` with that file, context, and namespace. Setup records the Docker daemon and node identities to check before cleanup.

Predict, before you open a hint, what must be true of the Docker endpoint so the commands talk to the local engine.

<details><summary>Concept</summary>

A set `DOCKER_HOST` overrides the active context. The context inspect example uses a `unix://` endpoint for the local socket.

</details>

<details><summary>Approach</summary>

Refuse a set `DOCKER_HOST`. Require a `unix://` endpoint. Check the kind and kubectl client pins, create a private cluster with the pinned node image, and record the daemon and node identifiers.

</details>

<details><summary>Command</summary>

```bash
obs_local_docker() {
  local endpoint
  [[ ! ${DOCKER_HOST+x} ]] || { echo 'Unset DOCKER_HOST before this lab.' >&2; return 1; }
  endpoint=$(docker context inspect --format '{{.Endpoints.docker.Host}}') || return 1
  [[ $endpoint == unix://* ]] || { echo 'Select a local Unix-socket Docker context.' >&2; return 1; }
}

obs_kubectl() {
  [[ -n ${OBS_NODE:-} && -s $OBS_CONFIG ]] || { echo 'Complete Setup first.' >&2; return 1; }
  command kubectl --kubeconfig "$OBS_CONFIG" --context "kind-$OBS_CLUSTER" --namespace obs-lab "$@"
}

obs_setup() {
  local clusters client temp_root
  [[ -z ${OBS_DIR:-} ]] || { echo 'Use Cleanup before repeating Setup.' >&2; return 1; }
  obs_local_docker || return 1
  OBS_DOCKER_ID=$(docker info --format '{{.ID}}') && [[ -n $OBS_DOCKER_ID ]] || return 1
  kind version | grep -E '^kind v0\.33\.0([[:space:]]|$)' || return 1
  client=$(command kubectl version --client) || return 1
  grep -Fx 'Client Version: v1.37.3' <<<"$client" || return 1
  temp_root=$(CDPATH='' cd -P -- "${TMPDIR:-/tmp}" >/dev/null && pwd -P) || return 1
  OBS_DIR=$(mktemp -d "${temp_root%/}/dojo-obs.XXXXXXXX") || return 1
  OBS_CLUSTER=dojo-obs-$(printf '%s' "${OBS_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') || return 1
  OBS_CONFIG=$OBS_DIR/kubeconfig
  printf 'Lab cluster: %s\nLab workspace: %s\n' "$OBS_CLUSTER" "$OBS_DIR"
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$OBS_CLUSTER" <<<"$clusters"; then
    echo 'Cluster name in use. Stop here.' >&2
    return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$OBS_CLUSTER" \
    --kubeconfig "$OBS_CONFIG" --wait 180s \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 || return 1
  OBS_NODE=$(docker inspect --type container --format '{{.Id}}' "$OBS_CLUSTER-control-plane") || return 1
  [[ $OBS_NODE =~ ^[0-9a-f]{64}$ ]] || return 1
  obs_kubectl create namespace obs-lab
}

obs_setup
```

</details>

**Lesson advice.** If setup refuses a Docker endpoint, select a local Unix-socket context, unset `DOCKER_HOST`, and start again in a fresh terminal. If a later step fails, keep this terminal and the printed lab identifiers for cleanup.

### Task 1. Write one structured record

The checkout timed out, and the rate chart does not name it. Store one structured record you can read back. Before you open a hint, write down the three field names this lesson uses for the severity text, the message, and the request trace id.

<details><summary>Concept</summary>

The logs model names a severity text (also called log level), the body of the log record, and a request trace id.

</details>

<details><summary>Approach</summary>

ConfigMap `data` contains the configuration data. Each key is a string of alphanumeric characters, `-`, `_`, or `.`. Use the three field names as the keys. Read each key back with jsonpath. The value should match the file. The trace id in the solution is 16 bytes written as hexadecimal exercise data. It is not a captured production trace.

</details>

<details><summary>Command</summary>

```bash
cat > "${OBS_DIR:?Complete Setup first}/record.yaml" <<'EOF'
apiVersion: v1
kind: ConfigMap
metadata:
  name: checkout-log
data:
  SeverityText: Error
  Body: "checkout timed out"
  TraceId: "00112233445566778899aabbccddeeff"
EOF
obs_kubectl apply -f "$OBS_DIR/record.yaml"
test "$(obs_kubectl get configmap checkout-log -o jsonpath='{.data.SeverityText}')" = Error
test "$(obs_kubectl get configmap checkout-log -o jsonpath='{.data.Body}')" = "checkout timed out"
test "$(obs_kubectl get configmap checkout-log -o jsonpath='{.data.TraceId}')" = 00112233445566778899aabbccddeeff
```

</details>

The checks pass when the three keys match the file. That is the structured record this exercise implements.

**What breaks if** you put the checkout identifier into a metric label instead of this record? Name one label you would not add, and say why, using the label rule. No new command is required.

<details><summary>What the label rule implies</summary>

Each distinct label value creates another series. A checkout identifier is one value you would not add. The record you just stored can hold that identifier in `Body` instead.

</details>

### Task 2. Read the pod phase, the current log, and events

Apply a Deployment named `web` with one replica and the pinned nginx image. Predict the phase word for a pod that has been bound to a node and whose containers have been created, before you open a hint. Then read the current log and the namespace events. Do not follow the log. Following would wait until you interrupt it.

<details><summary>Concept</summary>

`rollout status` watches the status of the latest rollout until it is done. The phase is a field on the pod.

</details>

<details><summary>Approach</summary>

Apply the deployment and wait until the rollout is done. Then read the phase, the current log, and the events. Running means the pod has been bound to a node, and all of the containers have been created. At least one container is still running, or is in the process of starting or restarting. `kubectl logs` without `--previous` reads the current log.

</details>

<details><summary>Command</summary>

```bash
cat > "${OBS_DIR:?Complete Setup first}/deployment.yaml" <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 1
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
      - name: web
        image: nginx:1.30.8-alpine@sha256:8eb04fe3b385090e9aa02961f77398ad09b6bf33ab07f6669a5bb7acce22c0d3
EOF
obs_kubectl apply -f "$OBS_DIR/deployment.yaml"
obs_kubectl rollout status deployment/web --timeout=120s
test "$(obs_kubectl get pods -l app=web -o jsonpath='{.items[0].status.phase}')" = Running
obs_kubectl logs -l app=web --tail=20
obs_kubectl get events
```

</details>

The phase check passes when the value is `Running`. The log command returns the current container log, which may be empty if the process has not written yet. `kubectl get` prints a table of the resource type you name. Event is a report of an event somewhere in the cluster, and events have a limited retention time. A healthy server may not have written a line yet. Do not wait for one particular line or one particular event.

**What breaks if** you expected that server log to be the checkout record?

<details><summary>What the logging page implies</summary>

Containers write to stdout and stderr with no agreed format. The record you stored is the queryable line. The server log is not that record.

</details>

**Lesson advice.** If the phase check fails, read the events output and the rollout message before you change the image reference.

### Task 3. Diagnose a readiness probe that does not succeed

Keep the healthy `web` Deployment. Add a second Deployment, `web-probe`, with the same pinned image. Its readiness probe sends an HTTP GET to `/missing` on port 80. Before you open a hint, predict the Ready condition once the container is running, and name the two outputs that show why. Do not run `rollout status` on `web-probe`. That command waits until the rollout is done, and this probe does not succeed.

<details><summary>Concept</summary>

A readiness probe periodically checks whether the container is ready to accept traffic. For an HTTP probe, the kubelet sends an HTTP GET. Any status code greater than or equal to 200 and less than 400 indicates success. Any other code indicates failure. If the readiness probe fails, the Pod is marked unready and does not receive traffic from Services. A PodCondition status is True, False, or Unknown. A pod is ready when all its containers are ready and all conditions specified in its readiness gates have status equal to True. `rollout status` watches the latest rollout until it is done.

</details>

<details><summary>Approach</summary>

Apply the manifest and wait until the phase is Running and Ready is False. Read the current log and the events, then delete `web-probe`. The pinned image is built from `nginx:1.30.8-alpine-slim`, which exposes port 80 and links the access log to stdout. A failed readiness probe removes the container from service endpoints. It does not restart the container. CrashLoopBackOff is the backoff while a container fails and restarts. Pending means the pod has been accepted, but one or more container images have not been created. That includes time before scheduling and time spent downloading images. Read the events before you judge the probe.

</details>

<details><summary>Command</summary>

```bash
cat > "${OBS_DIR:?Complete Setup first}/broken.yaml" <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web-probe
spec:
  replicas: 1
  selector:
    matchLabels:
      app: web-probe
  template:
    metadata:
      labels:
        app: web-probe
    spec:
      containers:
      - name: web
        image: nginx:1.30.8-alpine@sha256:8eb04fe3b385090e9aa02961f77398ad09b6bf33ab07f6669a5bb7acce22c0d3
        readinessProbe:
          httpGet:
            path: /missing
            port: 80
          periodSeconds: 2
          failureThreshold: 1
EOF
obs_kubectl apply -f "$OBS_DIR/broken.yaml"
obs_wait_unready() {
  local deadline phase ready log events
  deadline=$((SECONDS + 90))
  phase=
  ready=
  log=
  events=
  while (( SECONDS < deadline )); do
    phase=$(obs_kubectl get pod -l app=web-probe -o jsonpath='{.items[0].status.phase}' 2>/dev/null || true)
    ready=$(obs_kubectl get pod -l app=web-probe -o jsonpath='{.items[0].status.conditions[?(@.type=="Ready")].status}' 2>/dev/null || true)
    log=$(obs_kubectl logs -l app=web-probe --tail=40 2>/dev/null || true)
    events=$(obs_kubectl get events 2>/dev/null || true)
    if [[ $phase == Running && $ready == False ]] && grep -F '404' <<<"$log" >/dev/null && grep -F 'Unhealthy' <<<"$events" >/dev/null; then
      printf '%s\n' "$log"
      printf '%s\n' "$events"
      printf 'Ready status: %s\n' "$ready"
      return 0
    fi
    sleep 3
  done
  echo "Diagnosis did not complete: phase=${phase:-missing} ready=${ready:-missing}" >&2
  printf '%s\n' "$log" >&2
  printf '%s\n' "$events" >&2
  return 1
}
obs_wait_unready
test "$(obs_kubectl get pod -l app=web-probe -o jsonpath='{.items[0].status.conditions[?(@.type=="Ready")].status}')" = False
obs_kubectl delete --ignore-not-found -f "$OBS_DIR/broken.yaml"
```

</details>

Ready is False while the container is running because the probe does not succeed. The log and the events are the two outputs that show the failed check. The delete removes `web-probe` without waiting for the rollout to finish. Every check above returns an error and leaves your shell open when the diagnosis does not complete.

**What breaks if** the probe path is one the server answers inside the success range?

<details><summary>What a successful probe changes</summary>

If the readiness probe succeeds, the Pod is marked ready and can receive traffic from Services. This exercise uses `/missing` so the probe stays failed. Delete `web-probe` either way. Do not leave the failing probe in the namespace.

</details>

### Stretch. Which classic-histogram sample is ignored

The lab cluster has no Prometheus server. This stretch is optional. Before you open the example, say which of the two expressions below ignores a classic-histogram sample, and what a decrease between two consecutive float samples is interpreted as. The fence is not executed.

<details><summary>Concept</summary>

`histogram_quantile()` ignores float samples that lack `le`. Any decrease between two consecutive float samples is interpreted as a counter reset. Take `rate()` before you aggregate so that reset stays visible.

</details>

<details><summary>Approach</summary>

Match the functions-page example: `rate()` stays inside `sum by (job, le)`. The other expression drops `le`.

</details>

<details><summary>Command</summary>

```text
histogram_quantile(0.9, sum by (job, le) (rate(http_request_duration_seconds_bucket[10m])))
histogram_quantile(0.9, sum by (job) (rate(http_request_duration_seconds_bucket[10m])))
```

</details>

The first expression is the functions-page example for a classic histogram aggregated by `job`. The second drops `le`, so those float samples do not enter `histogram_quantile()`. Neither line is a measurement from `web` or `web-probe`.

### Cleanup

**Lesson advice.** Run cleanup in the setup terminal. If a guard reports a different Docker daemon or node, stop and return to the original context before you retry.

```bash
obs_cleanup() {
  local clusters node expected temp_root
  if [[ ! ${OBS_DIR##*/} =~ ^dojo-obs\.[[:alnum:]]{8}$ || -z ${OBS_DOCKER_ID:-} ]]; then
    echo 'No lab workspace recorded.' >&2
    return 1
  fi
  temp_root=$(CDPATH='' cd -P -- "${TMPDIR:-/tmp}" >/dev/null && pwd -P) || return 1
  if [[ $OBS_DIR != "${temp_root%/}"/dojo-obs.???????? ]]; then
    echo 'Lab workspace does not match the temporary directory used for Setup.' >&2
    return 1
  fi
  expected=dojo-obs-$(printf '%s' "${OBS_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') || return 1
  if [[ $OBS_CLUSTER != "$expected" || $OBS_CONFIG != "$OBS_DIR/kubeconfig" ]]; then
    echo 'Lab cluster or kubeconfig does not match the setup workspace.' >&2
    return 1
  fi
  obs_local_docker || return 1
  if [[ $(docker info --format '{{.ID}}') != "$OBS_DOCKER_ID" ]]; then
    echo 'Docker daemon changed or could not be read.' >&2
    return 1
  fi
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$OBS_CLUSTER" <<<"$clusters"; then
    node=$(docker inspect --type container --format '{{.Id}}' "$OBS_CLUSTER-control-plane") || return 1
    [[ -n ${OBS_NODE:-} && $node == "$OBS_NODE" ]] || { echo 'Lab node changed.' >&2; return 1; }
    if [[ -f $OBS_DIR/deployment.yaml ]]; then
      obs_kubectl delete --ignore-not-found -f "$OBS_DIR/deployment.yaml" || return 1
    fi
    if [[ -f $OBS_DIR/broken.yaml ]]; then
      obs_kubectl delete --ignore-not-found -f "$OBS_DIR/broken.yaml" || return 1
    fi
    if [[ -f $OBS_DIR/record.yaml ]]; then
      obs_kubectl delete --ignore-not-found -f "$OBS_DIR/record.yaml" || return 1
    fi
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$OBS_CLUSTER" --kubeconfig "$OBS_CONFIG" || return 1
  fi
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$OBS_CLUSTER" <<<"$clusters"; then
    echo 'Lab cluster is still present.' >&2
    return 1
  fi
  for file in "$OBS_CONFIG" "$OBS_DIR/deployment.yaml" "$OBS_DIR/broken.yaml" "$OBS_DIR/record.yaml"; do
    if [[ -f $file ]]; then
      rm -- "$file" || return 1
    fi
  done
  rmdir -- "$OBS_DIR" || return 1
  printf 'Lab cluster and workspace removed: %s\n' "$OBS_CLUSTER"
  unset OBS_CLUSTER OBS_DIR OBS_CONFIG OBS_NODE OBS_DOCKER_ID
}

obs_cleanup
```

**Generalization.** The same three questions apply on a cluster you did not create in this exercise. Which check did you choose in advance? Which record still names the checkout? Which command reads the current log rather than a previous instantiation?

**Reflection.** A later checkout fails, and the only series you charted is request rate. Which record do you read, and which new label would you refuse to add? Say why, using the label rule and the log fields from this lesson.

**Open-ended challenge.** A different service's readiness path returns a status outside 200–399, and the only series you charted is request rate. Which condition do you read, which two outputs tell you the probe is failing, and which new label would you still refuse to add? There is no further command in this exercise.

**Success criteria.** Setup printed the lab cluster and workspace lines. The three ConfigMap checks matched the file. Rollout status completed for `web` and the phase check read `Running`. You ran `kubectl logs` and `kubectl get events` for that pod. For `web-probe`, Ready was False while the container was running, you read its log and the events, and you deleted it without `rollout status`. You can say which record answers a question the rate chart does not name, and what a new label value does to series identity. Cleanup printed that the lab cluster and workspace were removed.

## Sources

- [Prometheus overview](https://raw.githubusercontent.com/prometheus/docs/05422021747fe0809176829dd730cf35f01893fe/docs/introduction/overview.md)
- [Prometheus metric types](https://raw.githubusercontent.com/prometheus/docs/05422021747fe0809176829dd730cf35f01893fe/docs/concepts/metric_types.md)
- [Prometheus data model](https://raw.githubusercontent.com/prometheus/docs/05422021747fe0809176829dd730cf35f01893fe/docs/concepts/data_model.md)
- [Prometheus exposition formats](https://raw.githubusercontent.com/prometheus/docs/05422021747fe0809176829dd730cf35f01893fe/docs/instrumenting/exposition_formats.md)
- [Prometheus v3.16.0 query functions](https://raw.githubusercontent.com/prometheus/prometheus/v3.16.0/docs/querying/functions.md)
- [Prometheus v3.16.0 alerting rules](https://raw.githubusercontent.com/prometheus/prometheus/v3.16.0/docs/configuration/alerting_rules.md)
- [OpenTelemetry specification v1.63.0 overview](https://raw.githubusercontent.com/open-telemetry/opentelemetry-specification/v1.63.0/specification/overview.md)
- [OpenTelemetry logs data model v1.63.0](https://raw.githubusercontent.com/open-telemetry/opentelemetry-specification/v1.63.0/specification/logs/data-model.md)
- [Kubernetes logging](https://kubernetes.io/docs/concepts/cluster-administration/logging/)
- [Kubernetes resource metrics pipeline](https://kubernetes.io/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/)
- [Kubernetes pod API](https://kubernetes.io/docs/reference/kubernetes-api/workload-resources/pod-v1/)
- [Kubernetes pod lifecycle](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/)
- [Configure liveness, readiness and startup probes](https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/)
- [nginx 1.30.8 alpine image Dockerfile](https://raw.githubusercontent.com/nginx/docker-nginx/1.30.8/stable/alpine/Dockerfile)
- [nginx 1.30.8 alpine-slim image Dockerfile](https://raw.githubusercontent.com/nginx/docker-nginx/1.30.8/stable/alpine-slim/Dockerfile)
- [Kubernetes Deployment API](https://kubernetes.io/docs/reference/kubernetes-api/apps/deployment-v1/)
- [Kubernetes ConfigMap API](https://kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/config-map-v1/)
- [Kubernetes Event v1](https://kubernetes.io/docs/reference/kubernetes-api/cluster-resources/event-v1/)
- [kubectl logs](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/)
- [kubectl get](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_get/)
- [kubectl apply](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_apply/)
- [kubectl delete](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_delete/)
- [kubectl rollout status](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_status/)
- [kubectl create namespace](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_namespace/)
- [kubectl version](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_version/)
- [Install kubectl on Linux](https://kubernetes.io/docs/tasks/tools/install-kubectl-linux/)
- [Kubernetes v1.37 changelog (v1.37.3 section, pinned at v1.37.4)](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.4/CHANGELOG/CHANGELOG-1.37.md)
- [kind v0.33.0 release](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0)
- [kind quick start](https://kind.sigs.k8s.io/docs/user/quick-start/)
- [Docker context inspect](https://docs.docker.com/reference/cli/docker/context/inspect/)
- [Docker contexts](https://docs.docker.com/engine/manage-resources/contexts/)
- [Docker system info](https://docs.docker.com/reference/cli/docker/system/info/)
- [Docker inspect](https://docs.docker.com/reference/cli/docker/inspect/)
- [CNCF Prometheus graduation announcement](https://www.cncf.io/announcements/2018/08/09/prometheus-graduates/)

## Next Module

[Module 1.5: Platform Engineering Concepts](/prerequisites/modern-devops/module-1.5-platform-engineering/)
