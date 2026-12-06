# Cloud Native 101 Module 1.5 source round

The builder refused a source acceptance receipt with `material_omissions`. The verifier judged all 86 seeded claims. The set contains 69 supported, 17 unsupported, 0 contradicted, and 0 unreadable. The whole-page census found 8 material omissions. [Combined verdicts](2026-12-06-cloud-native-101-module-1.5-round1-source-verdicts.json)

## Frozen page and evidence

- Repair PR #4278 merged at `29d9e913e3078b9dd255454b613ae23038d50da2`. The lesson has blob `883083d07bc2a04d7e2e18bcfce9beee75a5aeb4` and SHA-256 `81bf192100c2191951457bd13a9783211b91bda34a7ce6edcd48b2ead6241388`. [Repair PR #4278](https://github.com/kube-dojo/kube-dojo.github.io/pull/4278) · [Lesson](../../../src/content/docs/prerequisites/cloud-native-101/module-1.5-monolith-to-microservices.md)
- The seed has SHA-256 `1b12f63e66cd7ed4f66d2b94fb2da2495e39986fde786ec4407e82db4bbfa9ee` and no parent verdict set. Main's packet builder rebuilt the repairer's packet byte for byte, with SHA-256 `05aff8f1eb9f254ce59323d632cbe70e034ec9e8c8a2229cf32e72842abc8c98`. It binds 86 claims, 3 Git snapshots and 22 external snapshots. The receipt build refused before its raw-capture check, so the builder's `verify_retained` check was run on its own: all 22 external snapshots reproduced from the retained raw captures, none with redactions. [Seed](../../citation-seeds/prerequisites-cloud-native-101-module-1.5-monolith-to-microservices.json) · [Repair record](2026-12-06-cloud-native-101-module-1.5-source-repair.md)
- The final independent editorial call (Claude Opus 5.5, Anthropic family, read-only at high effort) reviewed `28d87b24eaa2821e62ce8fe8e53c8de96d59de10`, the head of PR #4278, whose lesson bytes have the SHA-256 above. It returned `APPROVE_WITH_NITS`, 33/40 for the lesson and 21/25 for practice, with every dimension at 4 or above. Its run nonce is `b09446c61bba4a77b1b0213708fd637c` and its reply SHA-256 is `1bc73ba0e04d4747ce8671d6860415e60716476edcb4f28f8f58d876992956ec`. The repair's handoff archive retains the reply.
- The lesson has no executable lab. The exercise is a written design review, and the repair's static inventory found zero fenced blocks in it. No claim lists a lab proof file.
- The live lesson returned HTTP 200 and matched all five expected strings. The recorder matched the deployment's lesson bytes to the round input. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47690702288) · [Deployed smoke](2026-12-06-cloud-native-101-module-1.5-round1-source-deployed-smoke.json)

## Sibling page bindings

Five claims cite committed Git objects. CN15-001, CN15-002 and CN15-003 cite the lesson's own blob. CN15-004 links to Module 1.3, seeded at blob `d37ebaf316d8ef6f5011fd156b8270f3ce0d9633`. CN15-083 links to Kubernetes Basics Module 1.1, seeded at blob `dbf771c5541bdfb60876db314ad1d7ba6e525ba5`. Both sibling blobs are unchanged on main `c025ad7428129de2510c1b70e3eb8f29571fed49`, so no seed refresh was needed before batching.

## Independent source verification

All eight batches used the same attested Gemini 4 Neon High identity (Google family) on AGY at high effort. The dispatcher resolved the model from the AGY stream. Page author and repairer are GPT-6.2 Sol (OpenAI family). Each batch was pinned to the unpushed packet commit `a12818765210594ae9bb2e05f7b83831f4e308ca` and read its matching mounted packet. At most two batches were in flight, between 19:29 and 19:53 UTC. Batch 1 also checked the complete lesson for omissions. Every reply was checked for packet binding, claim coverage, candidate sources, snapshot digests and literal quotes before merging, including the sources cited on negative judgments. No reply needed a rerun.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Unreadable | Omissions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `7a3f2474b93a451ea237dd1314e5ef31` | 9 | 3 | 0 | 0 | 8 |
| 2 | `c8cf19338e9b470e81b81f67853ed85a` | 5 | 7 | 0 | 0 | 0 |
| 3 | `7331660e3ef745f2be19981b46fb4eb8` | 10 | 2 | 0 | 0 | 0 |
| 4 | `45cfec8fa63a4b5487d08d297256b921` | 9 | 3 | 0 | 0 | 0 |
| 5 | `927b255602774f0c9209f32d8d217edb` | 11 | 1 | 0 | 0 | 0 |
| 6 | `3927f40c5b064cac8517c21198fd85e1` | 11 | 1 | 0 | 0 | 0 |
| 7 | `ee09f9ed44804d809a9f8d06a7fe2afa` | 12 | 0 | 0 | 0 | 0 |
| 8 | `d208c0c272d843b68a36540c4e41da0e` | 2 | 0 | 0 | 0 | 0 |

The combined verdict SHA-256 is `fc6dae32d10c78451d624c229618309596aa3ffa2ea2f1517d7209dc2bc31be3`.

Every batch prompt carried the same general rule. A claim whose only candidate is the page's own blob can be supported only for what the page itself displays, and never for an external technical fact. CN15-001 to CN15-003 (frontmatter, complexity label and time estimate) were judged `SUPPORTED` under that rule.

## Findings for repair

Each finding gives its class, lesson lines and the verifier's rationale verbatim.

| Class | Meaning | Claims |
| --- | --- | --- |
| A | Term definition without a defining source. The page defines a term, and no candidate defines it that way. Repair adds a source that defines the term or rewords to what the candidates state. | CN15-006, CN15-007, CN15-010, CN15-019 |
| B | Operating duty no source states. The page names a troubleshooting or tracing duty for a gateway or mesh, and no candidate states it. Repair adds a source that states the duty or narrows the wording. | CN15-041, CN15-043, CN15-053 |
| C | Design or pilot advice no source states. The page gives a recommendation, pilot step or return path that the candidates do not state. Repair rewords to what the sources state or adds a source that states it. | CN15-018, CN15-021, CN15-022, CN15-023, CN15-045, CN15-062 |
| D | Partly supported. A candidate supports one part, and another part is missing or stated differently. Repair aligns the unsupported part with the sources or removes it. | CN15-015, CN15-020 |
| E | Definition and advice, neither supported. The claim defines a term and gives advice, and the verifier found no candidate support for either part. Repair supplies evidence for both parts or rewords both. | CN15-026, CN15-029 |
| O | Material omission. The batch 1 census found a page statement outside the claim inventory. Repair adds a claim with a candidate source to the seed, or rewords or removes the statement. | Omissions 1–8 below |

### CN15-006 · Modular monolith with internal module interfaces

Lesson line 27. Verdict `UNSUPPORTED`. Class A.

> Candidate source supports the first sentence (a monolith is deployed as a single unit) and describes horizontal technical layers (N-Layer, Clean Architecture) and projects/components inside one deployment, but never mentions or defines a "modular monolith" or "internal modules" with clear module interfaces.

### CN15-007 · Definition of an interface

Lesson line 27. Verdict `UNSUPPORTED`. Class A.

> Neither candidate source defines an "interface" as describing what a caller can ask a module to do and what it returns; common-web-application-architectures only references interfaces as abstractions in Application Core or a persistence layer, and the microservices style guide does not mention "interface" or return values.

### CN15-010 · Definition of a service contract

Lesson line 29. Verdict `UNSUPPORTED`. Class A.

> Neither candidate source uses the term "contract" or defines a service contract as specifying the requests or messages the service accepts and what they mean; both only state generally that services communicate through well-defined/well-designed APIs or asynchronous messaging.

### CN15-015 · Following a request inside the monolith

Lesson line 36. Verdict `UNSUPPORTED`. Class D.

> OpenTelemetry context propagation supports passing a trace ID between services and correlating logs across service boundaries, but none of the candidate sources states the modular monolith half on how to follow or trace a request's calls inside a monolithic application (the .NET guide mentions in-process execution and method calls, not request tracing).

### CN15-018 · When to keep work in the modular monolith

Lesson line 51. Verdict `UNSUPPORTED`. Class C.

> The candidate sources support independent scaling, extracting frequently changing business areas, and weighing trade-offs such as interservice network latency and correlated logging, but neither candidate source states keeping work with unclear boundaries inside a modular monolith or names a data contract as an operating cost.

### CN15-019 · Status endpoint in the preview boundary

Lesson line 57. Verdict `UNSUPPORTED`. Class A.

> The candidate sources support defining bounded contexts, keeping each service's data private to its owner, and communicating via APIs/endpoints, but neither candidate source defines a status endpoint as an address for requests or describes querying a status endpoint to check whether an asynchronous job is ready.

### CN15-020 · Pending preview after an accepted request

Lesson line 58. Verdict `UNSUPPORTED`. Class D.

> The candidate sources support using a message queue as an asynchronous buffer so a worker processes requests at its own pace while callers stay responsive, but neither states confirming acceptance and showing the preview as pending while the worker generates it (the load-leveling guide explicitly notes queues are one-way).

### CN15-021 · Pilot routing and measurements

Lesson line 59. Verdict `UNSUPPORTED`. Class C.

> The Strangler Fig guide describes routing requests by API URL through a proxy to migrate features gradually, and the microservices assessment mentions progressive exposure and canary releases only as assessment factors; neither candidate source states routing only new requests for a pilot group while measuring monolith response time and queue wait time.

### CN15-022 · Return path and draining the pilot queue

Lesson line 60. Verdict `UNSUPPORTED`. Class C.

> None of the candidate sources describes setting up-front latency or queue-wait rollback limits for a pilot, routing new requests back to the monolith when exceeded, or keeping pilot workers and a status endpoint running to drain already-queued jobs while users check status.

### CN15-023 · Keeping the data boundary in a small test

Lesson line 62. Verdict `UNSUPPORTED`. Class C.

> The Azure microservices style guide supports private data storage per service, API access, and avoiding shared-schema coupling, but neither candidate source states keeping the data boundary in the plan even when the first test uses very little traffic (the assessment guide notes shared databases may be used when immediate decomposition is impractical).

### CN15-026 · Call timeout and the checkout fallback

Lesson line 66. Verdict `UNSUPPORTED`. Class E.

> The sole candidate source (interservice-communication) mentions configuring a timeout period only to bound retry attempts or maximum latency in retry/service-mesh settings and does not define a call timeout as how long a caller waits for a response; more importantly, it never states deciding what the calling service should show a user when a synchronous downstream call cannot obtain a result.

### CN15-029 · Pending status and queue wait monitoring

Lesson line 68. Verdict `UNSUPPORTED`. Class E.

> Neither candidate source states that a pending status tells a user which step has completed (interservice-communication mentions delivery status APIs/events and queue checkpointing, and queue-based-load-leveling notes queues are one-way without discussing a pending status). In addition, queue-based-load-leveling recommends monitoring queue depth (and dead-letter queue depth) rather than specifically monitoring how long work waits in the queue.

### CN15-041 · Tracing client failures through the gateway

Lesson line 93. Verdict `UNSUPPORTED`. Class B.

> The Azure API gateway source states that an API gateway acts as a centralized entry point and reverse proxy routing client requests behind a single endpoint, but it never states the operational guidance/cost to include the gateway when tracing client failures.

### CN15-043 · Planning for mesh proxy and certificate problems

Lesson line 95. Verdict `UNSUPPORTED`. Class B.

> The Istio and Azure sources support that a service mesh handles service-to-service traffic through proxies, applies shared policy, provides mTLS encryption and peer identity verification, and adds setup/configuration complexity, but none of the three candidate sources states the operational requirement to plan for investigating proxy or certificate problems.

### CN15-045 · Decision step 2, keeping the modular monolith

Lesson line 109. Verdict `UNSUPPORTED`. Class C.

> Neither candidate source recommends keeping a modular monolith when the same team can release the work together and cannot identify a worthwhile split; the microservices-assessment guide only references a modular architecture as a pre-decomposition starting point, and the microservices architecture style guide states cohesion for functions that change together without recommending retaining a modular monolith under those criteria.

### CN15-053 · Mesh troubleshooting in the gateway and mesh answer

Lesson line 153. Verdict `UNSUPPORTED`. Class B.

> The candidate sources support API gateways for centralized entry/routing, service meshes for inter-service mTLS/connection policies, and mesh setup/configuration complexity (plus Istio mentioning troubleshooting security policy issues), but no candidate source states that a mesh requires troubleshooting when a proxy or certificate fails.

### CN15-062 · Return path in the sample review

Lesson line 215. Verdict `UNSUPPORTED`. Class C.

> None of the three candidate sources describes comparing monolith response time and extracted-service queue wait time under the same test load against a threshold to trigger rollback, routing new requests back to the monolith/portal if exceeded, or keeping the extracted service processing its existing queue and answering status requests until already-accepted jobs finish. Strangler Fig only covers forward migration routing and service data ownership; Queue-Based Load Leveling covers load testing and queue latency; Microservices Assessment covers high-level readiness factors.

### Material omissions

Batch 1 returned these omissions, each led by its lesson line. Class O.

1. L38: "One way to test a proposed boundary is to ask what else must change when one team updates its code or data." — Material architectural boundary-validation heuristic sitting outside CN15-016 on the same line, extending beyond shared tables to code-or-data change coupling.
2. L45: "Check whether checkout is waiting for its own database queries." — Material operational diagnostic prescription (first check for shared-database CPU contention) omitted from CN15-017 on the same line.
3. L53: "In the retailer scenario, measure which work is consuming CPU before splitting anything." and "Give the preview service one job. ... Leave checkout and catalog editing in the monolith." — Material extraction prescriptions (measure the bottleneck before decomposing; scope an extracted service to a single responsibility while leaving unrelated capabilities in the monolith) with no claim covering L53.
4. L87: "Define who owns preview status and what to show while a preview is pending in the application design. Use the Deployment, Service, and probes to run that design." — Material architectural separation statement distinguishing application-design responsibilities (data ownership, pending-state UX) from Kubernetes runtime primitives, with no claim covering L87.
5. L108: "1. List which changes ship together and which work needs capacity at a different time from the rest of the application." — Material decision-framework rule for identifying co-deployment and asymmetric scaling drivers; uncovered even though step 2 (L109) is in the census.
6. L110: "3. When you can name one bottleneck, sketch a single extraction. Name its owner and what callers need from it." — Material decision-framework rule prescribing incremental single-service extraction with explicit ownership and caller requirements; uncovered in the census.
7. L111: "4. Draw the normal request path and one failure path. Check which work finishes during the request and which work can finish later." — Material decision-framework rule prescribing normal and failure path mapping to classify synchronous vs. asynchronous work; uncovered in the census.
8. L112: "5. State what you will measure, when you would stop the pilot, and how you would handle accepted work." — Material decision-framework rule requiring upfront pilot metrics, stop criteria, and in-flight work handling; uncovered in the census.

The 17 unsupported claims and 8 omissions require a separate repair under #2278 before the lesson can receive source acceptance. The next round is a section 3 fix round with this verdict set as its prior set.
