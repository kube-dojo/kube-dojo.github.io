---
title: "OTCA - OpenTelemetry Certified Associate"
sidebar:
  order: 0
  label: "OTCA"
---
> **Multiple-choice exam** | 60 questions in 90 minutes | Passing score: 75% | Valid for 2 years | $250 USD | **CNCF Certification**

Exam facts checked on 2026-12-23 against the [Linux Foundation OTCA page](https://training.linuxfoundation.org/certification/opentelemetry-certified-associate-otca/), its [multiple-choice exam FAQ](https://docs.linuxfoundation.org/tc-docs/certification/faq-mc) and [exam instructions](https://docs.linuxfoundation.org/tc-docs/certification/important-instructions-mc). Check them again before you book.

## Overview

The OTCA (OpenTelemetry Certified Associate) validates your understanding of OpenTelemetry concepts, architecture, and the OTel ecosystem. Unlike CKA/CKS, this is a **knowledge-based exam** — multiple-choice questions, not hands-on tasks. But don't let that fool you: Domain 2 (API & SDK) is 46% of the exam and requires deep understanding of TracerProviders, MeterProviders, span processors, sampling strategies, and context propagation internals.

**KubeDojo covers ~90% of OTCA topics** through existing observability modules plus two dedicated OTCA modules covering SDK pipeline internals and advanced Collector configuration.

> **OpenTelemetry is the second most active CNCF project** after Kubernetes. If you work with observability in any capacity, OTCA validates the skill that matters most: understanding the universal telemetry standard.

---

## OTCA-Specific Modules

These modules cover the areas between KubeDojo's existing observability modules and the OTCA exam requirements:

| # | Module | Topic | Domains Covered |
|---|--------|-------|-----------------|
| 1 | [OTel SDK Deep Dive](module-1.1-otel-sdk-deep-dive/) | TracerProvider, MeterProvider, span processors, sampling, context propagation | Domain 2 (46%) |
| 2 | [OTel Collector Advanced](module-1.2-otel-collector-advanced/) | Collector pipelines, deployment patterns, connectors, distributions | Domain 3 (26%) |

---

## Exam Domains

| Domain | Weight | KubeDojo Coverage |
|--------|--------|-------------------|
| Fundamentals of Observability | 18% | Excellent (4 foundation modules) |
| The OpenTelemetry API and SDK | 46% | Excellent ([OTel SDK Deep Dive](module-1.1-otel-sdk-deep-dive/) + overview module) |
| The OpenTelemetry Collector | 26% | Excellent ([OTel Collector Advanced](module-1.2-otel-collector-advanced/) + overview module) |
| Maintaining and Debugging Observability Pipelines | 10% | Good (both OTCA modules, plus [schema management](#schema-management-in-brief) on this page) |

---

## Domain 1: Fundamentals of Observability (18%)

### Competencies
- Understanding the three pillars of observability (metrics, logs, traces)
- Applying semantic conventions for consistent telemetry
- Distinguishing instrumentation approaches (auto vs. manual)
- Understanding signals and their relationships
- Analyzing telemetry and choosing an action from it

### KubeDojo Learning Path

**Theory (start here):**

| Module | Topic | Relevance |
|--------|-------|-----------|
| [Observability 3.1](../../platform/foundations/observability-theory/module-3.1-what-is-observability/) | What is Observability? Observability vs. monitoring | Direct |
| [Observability 3.2](../../platform/foundations/observability-theory/module-3.2-the-three-pillars/) | Metrics, Logs, Traces — the three pillars | Direct |
| [Observability 3.3](../../platform/foundations/observability-theory/module-3.3-instrumentation-principles/) | Instrumentation principles: auto vs. manual, what to measure | Direct |
| [Observability 3.4](../../platform/foundations/observability-theory/module-3.4-from-data-to-insight/) | From data to insight | Partial |

**Tools (context):**

| Module | Topic | Relevance |
|--------|-------|-----------|
| [OpenTelemetry](../../platform/toolkits/observability-intelligence/observability/module-1.2-opentelemetry/) | OTel architecture overview, signals, auto-instrumentation | Direct |
| [Tracing](../../platform/toolkits/observability-intelligence/observability/module-1.5-tracing/) | Distributed tracing concepts, Jaeger/Tempo | Direct |
| [Prometheus](../../platform/toolkits/observability-intelligence/observability/module-1.1-prometheus/) | Metrics fundamentals, metric types, PromQL | Partial |

### Key Exam Topics — Additional Study
- **Semantic conventions** — Covered in [OTel SDK Deep Dive](module-1.1-otel-sdk-deep-dive/); supplement with the [official semconv reference](https://opentelemetry.io/docs/specs/semconv/)
- **Signal relationships** — Exemplars linking metrics to traces are covered in [OTel SDK Deep Dive](module-1.1-otel-sdk-deep-dive/)
- **Resource vs. attribute semantics** — Resource describes the entity, attributes describe the event — covered in [OTel SDK Deep Dive](module-1.1-otel-sdk-deep-dive/)

---

## Domain 2: The OpenTelemetry API and SDK (46%)

> **This is the exam.** Nearly half your score comes from this domain. You need to understand the SDK pipeline architecture at a level deeper than "it collects telemetry."

### Competencies
- Understanding the OTel data model (traces, metrics, logs, baggage)
- Configuring TracerProvider, MeterProvider, and LoggerProvider
- Understanding span processors (Simple vs. Batch) and their trade-offs
- Implementing sampling strategies (AlwaysOn, AlwaysOff, TraceIdRatio, ParentBased)
- Working with context propagation (W3C TraceContext, B3, Baggage)
- Understanding metric instruments (Counter, Histogram, Gauge, UpDownCounter)
- Configuring exporters and SDK pipelines
- Composing and extending the SDK with your own processors, samplers and exporters
- Using the OTel agent for auto-instrumentation

### KubeDojo Learning Path

**Existing coverage:**

| Module | Topic | Relevance |
|--------|-------|-----------|
| [OpenTelemetry](../../platform/toolkits/observability-intelligence/observability/module-1.2-opentelemetry/) | OTel SDK overview, auto-instrumentation basics | Partial |
| [Tracing](../../platform/toolkits/observability-intelligence/observability/module-1.5-tracing/) | Spans, trace context, propagation basics | Partial |
| [Observability 3.3](../../platform/foundations/observability-theory/module-3.3-instrumentation-principles/) | Instrumentation theory and principles | Partial |
| [OTel SDK Deep Dive](module-1.1-otel-sdk-deep-dive/) | TracerProvider, MeterProvider, span processors, sampling, context propagation, metric instruments | Direct |

### Key Exam Topics — Now Covered

All of the following are covered in the [OTel SDK Deep Dive](module-1.1-otel-sdk-deep-dive/):

- **TracerProvider pipeline**: `TracerProvider` -> `SpanProcessor` -> `SpanExporter` — how spans flow from creation to export
- **MeterProvider pipeline**: `MeterProvider` -> `MetricReader` -> `MetricExporter` — push vs. pull metric export
- **LoggerProvider pipeline**: `LoggerProvider` -> `LogRecordProcessor` -> `LogRecordExporter`
- **Span processors**: `SimpleSpanProcessor` (sync, for debugging) vs. `BatchSpanProcessor` (async, for production) — know the trade-offs cold
- **Sampling strategies**: `AlwaysOnSampler`, `AlwaysOffSampler`, `TraceIdRatioBasedSampler`, `ParentBasedSampler`, head vs. tail sampling
- **Context propagation internals**: `TextMapPropagator`, `TextMapGetter/Setter`, injection/extraction, composite propagators
- **Metric instruments in detail**: Synchronous (Counter, UpDownCounter, Histogram) and Asynchronous (ObservableCounter, ObservableGauge, ObservableUpDownCounter), aggregation temporality
- **Exemplars**: Linking metrics to trace samples
- **Baggage**: Cross-cutting concerns propagated through context (not telemetry data itself)
- **SDK configuration**: Environment variables (`OTEL_SERVICE_NAME`, `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_TRACES_SAMPLER`), programmatic vs. file-based config

---

## Domain 3: The OpenTelemetry Collector (26%)

### Competencies
- Understanding Collector architecture and deployment patterns
- Configuring receivers, processors, and exporters
- Building pipelines for traces, metrics, and logs
- Deploying Collector as agent (DaemonSet) vs. gateway (Deployment)
- Understanding Collector distributions (core vs. contrib)
- Scaling the Collector
- Transforming data with processors

### KubeDojo Learning Path

**Existing coverage:**

| Module | Topic | Relevance |
|--------|-------|-----------|
| [OpenTelemetry](../../platform/toolkits/observability-intelligence/observability/module-1.2-opentelemetry/) | Collector overview, receiver/processor/exporter basics | Partial |
| [Prometheus](../../platform/toolkits/observability-intelligence/observability/module-1.1-prometheus/) | Prometheus receiver/exporter context | Partial |
| [Tracing](../../platform/toolkits/observability-intelligence/observability/module-1.5-tracing/) | Trace pipeline concepts | Partial |
| [OTel Collector Advanced](module-1.2-otel-collector-advanced/) | Pipeline configuration, deployment patterns, connectors, distributions, processors | Direct |

### Key Exam Topics — Now Covered

All of the following are covered in the [OTel Collector Advanced](module-1.2-otel-collector-advanced/):

- **Collector configuration deep dive**: Full pipeline YAML (receivers, processors, exporters, service.pipelines)
- **Deployment patterns**: Agent (sidecar/DaemonSet) vs. Gateway (Deployment) — when to use each
- **Collector distributions**: `otelcol` (core) vs. `otelcol-contrib` (200+ components) vs. custom builds with `ocb` (OpenTelemetry Collector Builder)
- **Key processors**: `batch`, `memory_limiter`, `filter`, `attributes`, `resource`, `tail_sampling`, `transform`
- **Connector component**: Connects two pipelines (e.g., `spanmetrics` connector generates RED metrics from traces)
- **OTLP protocol**: gRPC and HTTP/protobuf transports
- **OTel Operator for Kubernetes**: Auto-instrumentation injection, Collector CRD management
- **Health and observability**: Collector's own metrics, `zpages` extension, health check extension

---

## Domain 4: Maintaining and Debugging Observability Pipelines (10%)

### Competencies
- Context propagation
- Debugging pipelines
- Error handling
- Schema management

### KubeDojo Learning Path

| Competency | Where to study | What to be able to do |
|------------|----------------|-----------------------|
| Context propagation | [OTel SDK Deep Dive](module-1.1-otel-sdk-deep-dive/), Part 4 | Explain why one request shows up as two separate traces, starting from the `traceparent` header |
| Debugging pipelines | [OTel Collector Advanced](module-1.2-otel-collector-advanced/), "Debugging and Operating a Multi-Signal Pipeline" | Find the stage that loses data with the `debug` exporter, zPages and the Collector's own metrics |
| Error handling | [OTel Collector Advanced](module-1.2-otel-collector-advanced/), "Exporters, Connectors, and OTLP Transport Choices"; [Collector resiliency](https://opentelemetry.io/docs/collector/resiliency/); [SDK error handling](https://opentelemetry.io/docs/specs/otel/error-handling/) | Say what happens to data while a backend is down, and what the application notices |
| Schema management | [Schema management in brief](#schema-management-in-brief), below | Explain how old and new attribute names can exist side by side |

Two rules help with most error-handling questions:

- **In the application,** the SDK must not throw unhandled exceptions at runtime. Losing telemetry is better than changing how the application behaves ([specification](https://opentelemetry.io/docs/specs/otel/error-handling/)).
- **In the Collector,** an exporter normally puts data in a sending queue and retries. Data is still lost when the queue is full or when the retry time runs out, which is 5 minutes by default ([resiliency guide](https://opentelemetry.io/docs/collector/resiliency/)).

### Schema management in brief

Semantic conventions change over time. Version 1.27.0, for example, [renamed](https://opentelemetry.io/schemas/1.27.0) the resource attribute `deployment.environment` to `deployment.environment.name`. A service that uses the new conventions sends the new name. A dashboard that filters on the old name then shows nothing for that service, although every span arrived.

[Telemetry schemas](https://opentelemetry.io/docs/specs/otel/schemas/) handle such changes with three parts:

1. **A schema URL travels with the telemetry.** It names the version that the data follows, for example `https://opentelemetry.io/schemas/1.27.0`. The last part of the path is the version.
2. **A schema file sits at that URL.** It lists the changes between versions, such as the rename above.
3. **A consumer translates.** A backend, or the Collector on its behalf, reads the schema URL and converts the data to the version it expects.

In the Collector, the contrib [schema processor](https://github.com/open-telemetry/opentelemetry-collector-contrib/tree/main/processor/schemaprocessor) does this. It was still in alpha on 2026-12-23. You give it a target version:

```yaml
processors:
  schema:
    targets:
      - https://opentelemetry.io/schemas/1.27.0
```

By default, it removes the old name and writes the new one, so a query on the old name silently stops matching. Its optional `migration` setting writes both names until you have updated your dashboards and alerts.

A schema does not describe all of your telemetry, and it does not check values. It only describes what changed between versions.

<details>
<summary>Check yourself: after a library upgrade, one service disappears from a dashboard that filters on <code>deployment.environment</code>. Collector metrics show that its spans are still accepted and exported. What do you check first, and what is a safe fix?</summary>

Look at one exported span with the `debug` exporter at `verbosity: detailed`. Compare its schema URL and attribute names with those of a service that still appears. If the service now sends `deployment.environment.name`, the data is complete and only the name changed. A safe fix keeps both names for a while, updates the dashboard and alerts, and then drops the old name. Raising the queue size or the sampling rate would change nothing, because no data was lost.

</details>

### Useful Background

The official list does not name these topics as a domain, but they help you to read the documentation: [signal and component maturity](https://opentelemetry.io/status/) and the [versioning and stability guarantees](https://opentelemetry.io/docs/specs/otel/versioning-and-stability/). OTLP and the Operator belong to Domain 3.

---

## Study Strategy

```
OTCA PREPARATION PATH (recommended order)
══════════════════════════════════════════════════════════════

Week 1: Observability Foundations (Domain 1 — 18%)
├── Observability Theory 3.1-3.4 (existing KubeDojo modules)
├── Review semantic conventions: https://opentelemetry.io/docs/specs/semconv/
└── Understand signal types and their relationships

Week 2-3: OTel API and SDK (Domain 2 — 46%!)
├── OTel module 1.2 (existing KubeDojo overview)
├── OTel docs: https://opentelemetry.io/docs/concepts/
├── Study TracerProvider/MeterProvider/LoggerProvider pipelines
├── Practice: instrument a simple app in your preferred language
├── Deep dive: sampling strategies (ParentBased wrapping TraceIdRatio)
├── Deep dive: context propagation (W3C TraceContext headers)
└── Memorize: environment variable configuration options

Week 4: OTel Collector (Domain 3 — 26%)
├── Deploy a Collector locally (Docker or K8s)
├── Build pipelines: receivers -> processors -> exporters
├── Practice: agent vs. gateway deployment patterns
├── Configure: batch, memory_limiter, filter processors
├── Know: core vs. contrib distributions, ocb builder
└── Study the connector component (spanmetrics, count)

Week 5: Pipelines in trouble + Review (Domain 4 — 10%)
├── Break context propagation on purpose, then find the split trace
├── Stop a backend and watch the exporter's queue and retries
├── Read "Schema management in brief" and answer its question
├── Practice exam questions (see resources below)
└── Final review: focus 60% of time on Domain 2 + Domain 3
```

---

## Exam Tips

- **Domain 2 is nearly half the exam** — you cannot pass without solid SDK knowledge. Understand the provider/processor/exporter pipeline pattern for all three signal types.
- **Know the configuration** — environment variables like `OTEL_SERVICE_NAME`, `OTEL_TRACES_SAMPLER`, `OTEL_EXPORTER_OTLP_ENDPOINT` are heavily tested.
- **Understand sampling trade-offs** — head sampling (SDK-side, cheaper) vs. tail sampling (Collector-side, more intelligent but requires all spans).
- **Collector config is YAML** — know the structure: `receivers`, `processors`, `exporters`, `connectors`, `extensions`, `service.pipelines`.
- **Don't confuse API and SDK** — the API defines interfaces (safe for libraries), the SDK implements them (configured by applications). Libraries use the API; applications configure the SDK.
- **Baggage is NOT telemetry** — it's context propagation for application data, not observability data. This distinction is commonly tested.
- **Study the specification** — the exam tests OTel concepts, not specific language implementations. Focus on the language-agnostic spec.

---

## Gap Analysis

KubeDojo's observability modules plus the two dedicated OTCA modules cover all four domains. Error handling and schema management are the thinnest parts, so read the linked official pages for them.

| Topic | Status | Notes |
|-------|--------|-------|
| Three pillars / observability theory | Covered | Existing foundation modules 3.1-3.4 |
| Semantic conventions | Covered | [OTel SDK Deep Dive](module-1.1-otel-sdk-deep-dive/) |
| TracerProvider / MeterProvider pipelines | Covered | [OTel SDK Deep Dive](module-1.1-otel-sdk-deep-dive/) |
| Span processors (Simple vs. Batch) | Covered | [OTel SDK Deep Dive](module-1.1-otel-sdk-deep-dive/) |
| Sampling strategies (head vs. tail) | Covered | [OTel SDK Deep Dive](module-1.1-otel-sdk-deep-dive/) |
| Context propagation internals | Covered | [OTel SDK Deep Dive](module-1.1-otel-sdk-deep-dive/) |
| Metric instruments (sync vs. async) | Covered | [OTel SDK Deep Dive](module-1.1-otel-sdk-deep-dive/) |
| Exemplars | Covered | [OTel SDK Deep Dive](module-1.1-otel-sdk-deep-dive/) |
| Collector configuration deep dive | Covered | [OTel Collector Advanced](module-1.2-otel-collector-advanced/) |
| Collector deployment patterns | Covered | [OTel Collector Advanced](module-1.2-otel-collector-advanced/) |
| Collector connectors | Covered | [OTel Collector Advanced](module-1.2-otel-collector-advanced/) |
| OTLP protocol details | Covered | [OTel Collector Advanced](module-1.2-otel-collector-advanced/) |
| OTel Operator for Kubernetes | Covered | [OTel Collector Advanced](module-1.2-otel-collector-advanced/) |
| Pipeline debugging | Covered | [OTel Collector Advanced](module-1.2-otel-collector-advanced/) |
| Error handling and data loss | Partly covered | Retries are in the Collector module; read the [resiliency guide](https://opentelemetry.io/docs/collector/resiliency/) for queues and persistent storage |
| Schema management | Partly covered | [In brief on this page](#schema-management-in-brief), without a lab |

---

## Essential Study Resources

- **OpenTelemetry Documentation**: [opentelemetry.io/docs](https://opentelemetry.io/docs/) — the primary source of truth
- **OTel Specification**: [github.com/open-telemetry/opentelemetry-specification](https://github.com/open-telemetry/opentelemetry-specification) — the exam tests spec concepts
- **OTel Collector Docs**: [opentelemetry.io/docs/collector](https://opentelemetry.io/docs/collector/)
- **Semantic Conventions**: [opentelemetry.io/docs/specs/semconv](https://opentelemetry.io/docs/specs/semconv/)
- **Official OTCA pages**: [Linux Foundation](https://training.linuxfoundation.org/certification/opentelemetry-certified-associate-otca/) — exam details; [CNCF curriculum](https://github.com/cncf/curriculum/tree/main/otca) — domains and competencies

---

## Related Certifications

```
CERTIFICATION PATH
══════════════════════════════════════════════════════════════

Observability Track:
├── KCNA (Cloud Native Associate) — includes observability basics
└── OTCA (OTel Certified Associate) ← YOU ARE HERE

Complementary Certifications:
├── CKA (K8s Administrator) — deploy/manage observability stacks
├── CNPE (Platform Engineer) — 20% observability & operations
└── Prometheus Certified Associate (PCA) — deep metrics expertise

Recommended Order:
  KCNA → OTCA → PCA → CKA → CNPE
```

The OTCA pairs naturally with PCA (Prometheus Certified Associate) — together they cover the full metrics pipeline from instrumentation (OTel) through storage and querying (Prometheus/PromQL). If you've completed KubeDojo's observability toolkit modules, you have a head start on both.
