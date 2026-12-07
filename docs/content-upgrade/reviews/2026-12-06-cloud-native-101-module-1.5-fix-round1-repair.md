# Cloud Native 101 Module 1.5 fix-round repair

The first source round found 17 unsupported claims and 8 material omissions. This repair keeps the preview extraction, five-step decision framework and support-portal design exercise. The page grew from 244 to 251 lines. The time estimate stays at 45–60 minutes. [Round 1 findings](2026-12-06-cloud-native-101-module-1.5-round1-source-round.md) · [Repair-first record](2026-12-06-cloud-native-101-module-1.5-source-repair.md) · [Scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

## Whole-page census

The census searched the entire baseline lesson and all 86 claim rows for definitions, operating duties, design prescriptions, partial support and material gaps. The same issue can recur in an assessment answer. The queue quiz and portal sample are included below. Quoted source fragments identify the retained captures bound in the canonical seed. Quoted learner questions identify where a design decision remains in the lesson.

| Class | Round 1 findings | Disposition |
| --- | --- | --- |
| A · Definition | 006, 007, 010, 019 | Bind definitions of a modular deployment, an interface method, an API contract and a status endpoint. |
| B · Operating duty | 041, 043, 053 | Bind how a gateway assigns a request ID and give a documented example of inspecting a proxy's certificates. |
| C · Design and pilot advice | 018, 021, 022, 023, 045, 062 | Ground the design in independent scaling, routing and service-owned data. Keep pilot and return-path choices in the worked scenario, framework and sample. |
| D · Partial support | 015, 020 | Bind trace steps and the asynchronous acknowledgement and pending response. |
| E · Definition and advice | 026, 029 | Bind the timeout and pending semantics. Ask the learner to reason about the timed-out price and the growing queue. |
| O · Omitted material | Baseline lines 38, 45, 53, 87, 108, 110, 111, 112 | Convert six locations into questions. Bind the runtime distinction at line 87 as CN15-087 and the diagnostic feedback at line 45 as CN15-095. |
| Related assessment claims | 048, 051, 054, 055 | Add asynchronous response evidence for acknowledgement, change the quiz signal to queue growth, and bind the report sample's in-process trace. |

### Unsupported claims

All claim IDs use the prefix `CN15-`. The line numbers refer to the repaired page.

| Claim | Line | Repair and literal evidence |
| --- | ---: | --- |
| 006 | 27 | Describes the retailer's modular monolith as modules in one application. The .NET architecture guide states “deploying applications as single units even if they're composed of multiple modules”. |
| 007 | 27 | Narrows the interface definition to a C# example. The language guide says the interface declares “related methods” that a class or struct “must implement.” The image method is hypothetical. |
| 010 | 29 | Defines the contract as the API and distinguishes HTTP formats from message types. The .NET guide states “A microservice API is a contract between the service and its clients.” |
| 015 | 36 | Describes recording calls as steps in one trace. OpenTelemetry's trace example follows “three units of work, represented as Spans”. The retained context propagation capture still supports the between-service trace ID. |
| 018 | 51 | States separate scaling and distributed observability costs, then asks “If you cannot point to one, what would you gain from a split?” The microservices style guide describes “more interservice communication” and “Correlated logging across services can be challenging”. |
| 019 | 57 | The catalog receives a job-status URL. The asynchronous request-reply guide describes “a location reference that points to an endpoint”. The image identifier and data owner belong to the example. |
| 020 | 58 | The example now acknowledges acceptance and reads pending through the status URL while a worker runs. The guide says “acknowledge that it received the request for processing” and describes offloading to a message queue. |
| 021 | 59 | Anchors routing in the incremental migration pattern, which “routes them to either the legacy system or the new system.” The hypothetical pilot compares checkout response time and acceptance-to-completion time at the same import load. |
| 022 | 60 | The worked pilot agrees on a preview wait limit up front and sends new requests back when that limit is exceeded. Prior jobs use their existing status URLs while the worker finishes the queue. The retained guides state old-or-new routing and checking an accepted operation at its status URL. |
| 023 | 62 | Narrows the assertion to coupling from another service's tables. The style guide lists “shared database schemas and rigid communication protocols” as causes of coupling. The learner explains what a small pilot would change if it used tables or an API. |
| 026 | 66 | Defines the time limit. The transient-fault guide states “A timeout value in the client typically sets this time.” The retailer's sample timeout response shows that the price is unavailable and leaves the order unsubmitted. |
| 029 | 68 | Pending means accepted with an outstanding result. The request-reply guide distinguishes an accepted request and the operation “pending”. The lesson asks what a growing queue indicates, using the established worker/queue relationship. |
| 041 | 93 | Replaces the blanket tracing instruction with a specific gateway capability. The readiness guide says “the API gateway or the first service assigns” a correlation ID and describes passing the same identifier in logs. |
| 043 | 95 | Retains the shared policy and mutual TLS explanation. The Istio guide says “you can inspect the contents from any pod” under “Keys and certificates errors” and shows the proxy certificate inspection. |
| 045 | 109 | Retires the affirmative claim ID. Step 2 still asks “If the same team releases the work together, what would a split improve enough to justify running another service?” |
| 053 | 153 | The answer gives the same concrete mesh configuration and certificate troubleshooting example as the lesson, with the same Istio source. |
| 062 | 215 | The sample names its own stop condition at the same test load. “Agents continue to check the status URL they received for each job.” The live worker and status route are choices in the sample design. |

### Omissions

| Baseline line | Repair |
| ---: | --- |
| 38 | “If the catalog team changes how it stores image records, what other code or data would need to change?” follows the bound shared-table premise in CN15-016. |
| 45 | New CN15-095 answers the prediction directly by comparing how long checkout waits during an import with its usual wait. The noisy-neighbor guide says to “record baseline performance metrics for comparison purposes.” CN15-017 retains the shared-resource explanation. |
| 53 | “What would you measure to tell whether preview generation or catalog editing drives the CPU spike?” The worked scenario explicitly assumes a confirmed bottleneck and extracts only preview generation. |
| 87 | New CN15-087 binds job status to the application, Pod management to the Deployment, caller addressing to the Service and traffic eligibility to readiness. The Kubernetes capture specifies that a failed readiness check means the “Pod stops receiving traffic from matching Services.” |
| 108 | Framework step 1 asks “Which changes ship together? Which work needs more capacity while the rest of the application does not?” |
| 110 | Step 3 asks “If you can name one bottleneck, what would you extract? Who would own its data, and what would callers need from it?” |
| 111 | Step 4 asks the learner to sketch success and failure, then identify what callers wait for in each path. |
| 112 | Step 5 asks “What will you measure, what result would make you stop the pilot, and how would you handle work the pilot has already accepted?” |

### Editorial findings

The first Neon editorial pass scored 32/40 (D1–D8: 5, 4, 3, 4, 4, 4, 4, 4). It found one material issue and three related improvements in the repair. The follow-up census read the lesson's prediction and assessment disclosures, the pilot and return-path examples, and both mesh explanations.

| Editorial finding | Census and repair |
| --- | --- |
| CN15-ED-01 · Missing feedback | The shared-database prediction at lines 40–47 now answers the prompt. The sidecar prompt, quiz and appointment transfer already provide direct feedback. |
| CN15-ED-02 · Incomplete pilot example | Lines 59–60 now model the same import load and a stop limit chosen before the pilot. Line 215 applies the same reasoning to the report workload. |
| CN15-ED-03 · Unintroduced mesh example | Line 95 introduces Istio as a mesh and states the operational check. Line 153 applies that same certificate check. |
| CN15-ED-04 · Inconsistent sample voice | Line 215 uses the same direct explanation as the other sample steps and names which status URL an agent keeps using. |

Line 66 also gives a concrete sample price-timeout response before the appointment transfer asks the learner to reason about a different timeout.

## Exact-byte preparation

GPT-6.2 Sol (OpenAI, Codex) prepared the fix. The page changed from blob `883083d07bc2a04d7e2e18bcfce9beee75a5aeb4` (SHA-256 `81bf192100c2191951457bd13a9783211b91bda34a7ce6edcd48b2ead6241388`) to `51c8433fbd0dc9f73824e9e558959bc21071f592` (SHA-256 `3915f50644d267e49368c1c742eb46a7675645659605257f5b130a94d31a3673`). [Lesson](../../../src/content/docs/prerequisites/cloud-native-101/module-1.5-monolith-to-microservices.md)

Main's builder accepted the parent seed `1b12f63e66cd7ed4f66d2b94fb2da2495e39986fde786ec4407e82db4bbfa9ee` and the prior Gemini 4 Neon High verdict file `fc6dae32d10c78451d624c229618309596aa3ffa2ea2f1517d7209dc2bc31be3`. It generated seed `6f06cfbf1b0a738bbcb34b3b7b5f9106e092743e202113bdcbf87e8afb65e79a` and packet `d70d63eb123849f4a619bd3115cbde55caa457fe2b455b66523b02ee08fea5af`. The packet has 94 claims, 29 external captures, 3 Git snapshots, zero literal gaps and zero link gaps. All 29 external snapshots reproduced from raw captures. The 22 inherited external snapshots kept their digests. [Seed](../../citation-seeds/prerequisites-cloud-native-101-module-1.5-monolith-to-microservices.json)

The builder carried 6 supported judgments (046, 047, 049, 063, 083, 084). It reopened 63 previously supported claims and the 16 remaining negative IDs, added 9 IDs and confirmed that 045's old assertion no longer appears. Among the previously supported claims:

- The lesson's new blob reopened 001–003. The unchanged prerequisite link 004 reopened because its target module acquired a new blob on main. The linked route and title still match.
- Claims 048, 051, 054 and 055 have new source candidates after the assessment census. Claim 051 also changes the signal to queue growth. Claim 054 now distinguishes the portal's own trace from cross-service log matching.
- Claims 008, 009, 011, 016, 017, 024, 025, 027 and 028 kept their exact quoted text and candidates. Their containing lines changed.
- Claims 005, 012–014, 030–040, 042, 044, 050, 052, 056–061, 064–082, 085 and 086 kept their text and candidates. The builder reopened them because the containing Markdown section or its enclosing context changed.

The next verifier has 88 claims to judge in 8 batches (seven batches of 12 and a final batch of 4). Batch 1 checks the whole page for omissions. No technical source-verification batch ran in this repair.

The module verifier returned T0 with all applicable gates passing and 27 reachable source links. The design exercise has zero fenced blocks. The static site-health check reported zero errors and four warnings on unrelated paths. The four targeted citation pipeline tests passed. The branch CI provides the build and broader test evidence.

Changes for the Ukrainian mirror are at English lines 27, 29, 36, 38, 45, 51, 53, 57–60, 62, 66, 68, 87, 93, 95, 108–112, 137, 139, 153, 204, 215 and 241–247.
