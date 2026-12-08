# Philosophy & Design 1.3 source repair for fix round 1

## Repair scope

GPT-6.2 Sol (OpenAI, Codex) repaired the English lesson for [#2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278). The first source round supported 32 of 36 claims, found four unsupported claims and identified five omissions. The repair preserves the practice outcome of classifying resources and revising a calendar after a work interruption. [Round 1 record](2026-12-08-philosophy-design-module-1.3-round1-round-record.md)

| Finding class | Repair and evidence |
| --- | --- |
| Planning estimate and hub consistency | `PD13-G01` now labels 45–60 minutes as study advice and explains the split across reading, quiz, four resource decisions and calendar revision. Its candidate is the lesson. The stream lead owns the separate hub refresh. |
| Advice and example framing | `PD13-G03` and `G20` cover the labelled table and flowchart. `G21` covers choosing practice by the questions the illustrative commands answer. `PD13-023` records the fictional premise, `G22` covers inspecting real exercises and `G19` includes the sample calendar's advice label. |
| Learning outcomes | `PD13-018` through `022` cover the five curricular outcomes. The classification method and exercise tasks 1–2 cover evaluation and comparison. The worked calendar and task 3 cover time-boxed planning. The runbook example and task 4 cover scope creep and a written scheduling boundary. |
| Technical premises in the backlog | `PD13-024` through `029` cover CNI setup, plugin authoring, control-plane availability, traffic policy, encryption and routing. The Kubernetes capture specifies that the runtime loads CNI plugins for the Kubernetes network model. The Istio traffic management guide describes request matching and routing to a destination. |
| Encryption configuration and verification | `PD13-G07.P2` now refers to the Istio migration task, which demonstrates enforcing STRICT mutual TLS and checking traffic encryption under its stated setup. The CKS objective cell still names Cilium and Istio. The repair checked the other multi-source premises against each of their candidate captures. |

## Exact inputs and packet plan

The lesson changed from SHA-256 `0305ff741cfdd26ee2a0b6dc3b9226d1996595e0ff5b499e181a94bfa24fb0af` to `f3161c54439b112fed51dcaada8bb764408f2e83173f35abad29ad681e22e172`, with Git blob `19173f20d82001b257497ad414d97f554d3ea09f`. The seed changed from SHA-256 `eb2c08704e287fed9779c4f7ba9fc27185d1caeec114161d3bb21251f5517c29` to `c56afbfd3f81f0565f91d9a395c655cb38573d043b51d6fc86f9ff312730bb4d`. The new seed references the former seed as its parent. The prior verdicts have SHA-256 `20d90a681dc941816af8f98fed3b32a4a80c4614e924f256f395bff81cc64fe7`. [Canonical seed](../../citation-seeds/prerequisites-philosophy-design-module-1.3-what-we-dont-cover.json) · [Prior verdicts](2026-12-08-philosophy-design-module-1.3-round1-source-verdicts.json)

Main's builder, blob `12b396707ad4093f3030d8ea684670253619699c`, produced a scratch packet at SHA-256 `684855431c273c7e9622b20d45d2f34098dd86b9f67c05397215c1f88da9b88c`. It exited 0 with zero literal gaps, unwaived link gaps or waivers. The packet holds 51 claims, including 22 guidance claims. It carries zero prior verdicts and schedules all 51 claims for verification, including 15 additions. Editing the introduction changes the context of every section. The prior omissions require a whole-page census.

| Batch | Claims | Claim span and census |
| --- | ---: | --- |
| 1 | 12 | `PD13-001` through `G03` in seed order, including all outcomes. Owns the census across lines 1–203. |
| 2 | 12 | `PD13-G04` through `G21` in seed order, including the exam snapshot and encryption guidance. |
| 3 | 12 | `PD13-008` through `G14` in seed order, including the illustrative commands, related routes and first two quiz responses. |
| 4 | 12 | `PD13-G15` through `G18` in seed order, including the starter backlog and exercise hints. |
| 5 | 3 | `PD13-G19`, `016` and `017`, covering the sample calendar, sources and next route. |

The additional Kubernetes Network Plugins capture has snapshot SHA-256 `14191025f9d078dd6c3ae0ad21c92ad075432ac5f5044ee9a20730bf68f5ab49`. The Istio Traffic Management capture has snapshot SHA-256 `97241907531b90eeacf78df6e33ddca677738d4f5869c18894f0d1e23d7f2345`. The retained Istio Mutual TLS Migration capture has snapshot SHA-256 `39cf228d7eeb12848e6dfaf8a034252642ec424673f06b0904613928514f2b4a`. `verify_retained` replayed all 21 external captures. [Network Plugins](https://kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/) · [Traffic Management](https://istio.io/latest/docs/concepts/traffic-management/) · [Mutual TLS Migration](https://istio.io/latest/docs/tasks/security/authentication/mtls-migration/)

## Independent editorial review

Gemini 4 Neon High (Google, native AGY) approved the exact lesson and seed at pin `c49390819a8632af1c618dab03ecf0fef53e95bf`, task `turn-kd-35-pd13fix1-ed1`, run nonce `d11976de2f62475fb72e94760254d1a8`. The run finished at `2026-12-08T02:19:14Z`. The teaching scores were 5, 4, 5, 4, 5, 4, 4, 4 (35/40). The practice scores were 4, 5, 5, 4, 5 (23/25). The editor approved all 22 guidance claims. Every advice label and line in the reply matched the page. The reply contains zero material findings.

The sealed reply SHA-256 is `23cd073d7c7cd584ccc83ab4eed05b6f96e3aa9972777060da91151d0a307afd`. The separate approval JSON has file SHA-256 `08130acd34810c21db1d7a324c656c39ce60fbec881538abfcb334dfdbe00cac` and canonical digest `sha256:10dc648e1a78f3b733e58fe7b9e969558d63bb1a9815572fdca0aeaaf4f69e8e`. Both files are retained in the repair evidence archive. The editor noted four optional improvements covering prerequisite link text, terminology glosses, Service terminology and calendar layout.

## Lab applicability and local checks

`lab_proof.py inventory` found zero executable blocks in the exercise and the worked example on blob `19173f20d82001b257497ad414d97f554d3ea09f`. The page has a single Mermaid fence at lines 36–43, which the inventory marks `skip`. The exercise produces a planning document. Proposed `lab_execution: not_applicable` binds this blob.

`scripts/test_pipeline.py` ran 166 tests and returned `OK`. `scripts/check_site_health.py` checked 8,228 links with zero errors and four unrelated warnings. `verify_module` passed arithmetic, outcome alignment and section presence. Its legacy heading-order rule still failed. The verifier's live URL probe failed, while separate GET requests to all three linked command references returned HTTP 200. The render and schema check runs in PR CI.
