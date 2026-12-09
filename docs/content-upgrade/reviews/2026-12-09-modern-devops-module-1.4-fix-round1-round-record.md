# Modern DevOps 1.4 Observability source fix round 1

The source receipt refused with `material_omissions`. The verdict set covers 73 claims (66 supported, 7 unsupported, 0 contradicted) and 79 guidance premises (76 supported, 3 unsupported, 0 contradicted). The verifier reported 2 material omissions.

## Frozen inputs

The lesson and proof came from repair PR [4622](https://github.com/kube-dojo/kube-dojo.github.io/pull/4622), merged at `a32acc966ccb249e8f3d30d9857560b058dade66`. The page blob is `45c7771d6f6f72874706c2e27bda435b8e1aece9` and the page SHA-256 is `35c20371f2ae7cd1033f7bb85a9aed444eeffbee471a39658b92dca3782bb10e`. The seed SHA-256 is `42444059768c58af8e228620a4889cbcccbb318cd4822e659bd43a86b8164c33`. The proof SHA-256 is `302bc6fb175ad4ddfff38ac3ae0b126c33ba367739554c6fa95af8dbbc33c37a`.

The builder carried 3 verdicts and reopened 70. Batch 1 reviewed the full page for omissions. All accepted batches used the same local pin `934ddad17968621a2cd21203a1596944dce3ecb4` and Claude Opus 5.5 (Anthropic, native Claude Code) at high effort in read-only mode. GPT-6.2 Sol (OpenAI, Codex) authored the repair and seeded its claims. The independent editorial also used Anthropic and scored 34/40 teaching and 21/25 lab, with 31/31 advice claims approved.

The combined verdict SHA-256 is `df4875d686f5f9c27128e4dc47326baff2393b7d4de9c9d52611acda394699f1`. The packet SHA-256 is `a2fd9e08be33fd97f4a077bee2df95a5099f9dd56aad45521eda2df3792812f9`. [Editorial](2026-12-09-modern-devops-module-1.4-fix1-editorial.md) · [Guidance approval](2026-12-09-modern-devops-module-1.4-fix1-guidance.json)

## Hosted lab and Pages

The main-push kind run used checkout `a32acc966ccb249e8f3d30d9857560b058dade66`. Five required blocks passed with 23 statements and 33 retained observations. The optional stretch was skipped. Artifact `16325404599` binds the page and proof digests. [Lab run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48383832874/job/148588766789)

Observation `b4s4` recorded HTTP 404, an `Unhealthy` event, and `Ready=False`. Its recorded SHA-256 is `e6106a3f36d394fa712c437c57962e35cd6b7a7593d1b1306afc3570cd85de75`.

The active Pages deployment returned HTTP 200 on the exact repair merge. All 5 smoke checks passed. The HTML SHA-256 is `1ee0c98f6d871c99dc01d9456849d403b76e015304fa8038aa116d229f42bfbb`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48383832738) [Deployed smoke](2026-12-09-modern-devops-module-1.4-fix-round1-deployed-smoke.json)

## Validated batches

| Batch | Task | Nonce | Claims | Premises | Omissions |
| --- | --- | --- | --- | --- | ---: |
| 1 | `turn-kd-39-md14fix1-f1-b01b` | `35fb6fcbf1eb4080a68a15f9705e4c43` | 12/0/0 | 8/0/0 | 2 |
| 2 | `turn-kd-39-md14fix1-f1-b02b` | `3007a32ec27a45cdb89835996425529e` | 10/2/0 | 8/1/0 | 0 |
| 3 | `turn-kd-39-md14fix1-f1-b03a` | `51bde1aa961d4623b61f75e3981bbab5` | 12/0/0 | 22/0/0 | 0 |
| 4 | `turn-kd-39-md14fix1-f1-b04a` | `86de683facae4582aacf812e69eaa094` | 10/2/0 | 16/1/0 | 0 |
| 5 | `turn-kd-39-md14fix1-f1-b05a` | `f7c01b69f233468bb12da3b2d8555f93` | 12/0/0 | 6/0/0 | 0 |
| 6 | `turn-kd-39-md14fix1-f1-b06a` | `b35f242738a64d70a19d51f35f44e87e` | 7/3/0 | 13/1/0 | 0 |

Batch counts use supported, unsupported, contradicted order.

## Rejected attempts and flips

- `turn-kd-39-md14fix1-f1-b01a` (`1ff609312c7b46339198b3a5576e14be`) refused `guidance_label_unconfirmed`. It supplied the label as a string and put its line in a separate field. The next attempt used the required object.
- `turn-kd-39-md14fix1-f1-b02a` (`e57c6cabd6ee47e58e81a98c61ef0272`) refused `guidance_premise_mismatch`. It rewrote declared premise text. The next attempt copied the exact premise IDs and text.

## Repair classes

| Class | Fix-round claims and lineage | Disposition |
| --- | --- | --- |
| 1. Unlabelled advice and missing premise reviews | `MD14-C017` (touched, SUPPORTED), `MD14-G012` (added, SUPPORTED), `MD14-G013` (added, SUPPORTED), `MD14-G014` (added, SUPPORTED), `MD14-G015` (added, SUPPORTED), `MD14-G016` (added, SUPPORTED), `MD14-G017` (added, SUPPORTED), `MD14-G018` (added, SUPPORTED), `MD14-G019` (added, SUPPORTED), `MD14-G020` (added, SUPPORTED), `MD14-G021` (added, SUPPORTED), `MD14-G022` (added, SUPPORTED), `MD14-G023` (added, SUPPORTED), `MD14-G024` (added, SUPPORTED), `MD14-G025` (added, SUPPORTED), `MD14-G026` (added, SUPPORTED), `MD14-G027` (added, SUPPORTED), `MD14-G028` (added, SUPPORTED), `MD14-G029` (added, UNSUPPORTED), `MD14-C026` (touched, UNSUPPORTED), `MD14-G030` (added, SUPPORTED), `MD14-G031` (added, UNSUPPORTED) | Labelled the material recommendations in O1 through O4 and the extra Task 1 hint. Replaced the aggregate factual MD14-C025 with row-level guidance. The last census found two remaining implicit premises in the Event advice. |
| 2. Cardinality costs | `MD14-G002` (source_changed, SUPPORTED), `MD14-G030` (added, SUPPORTED) | Bound the resource cost of additional series to pinned Prometheus instrumentation guidance. Explicit premise P2 of MD14-G002 covers the prior missing cost premise. |
| 3. Structured logging policy | `MD14-G004` (touched, UNSUPPORTED) | Retained collector scrubbing before export. Cut the unsupported request-body policy and its prior implied premise. The captured overview still lacks present-day log-record export evidence. |
| 4. OpenTelemetry specification evidence | `MD14-C019` (source_changed, SUPPORTED) | Bound signals, tracing, the collector and logs to pinned specification captures. The release page supplies the version. |
| 5. PromQL type error | `MD14-C015` (source_changed, UNSUPPORTED), `MD14-C028` (source_changed, SUPPORTED), `MD14-G014` (added, SUPPORTED), `MD14-G019` (added, SUPPORTED) | Identified the range-vector input to an instant-vector aggregation and retained separate reset-order advice. Checked the quiz expressions with Prometheus 3.16.0. The source verifier requested a direct basis for the type-check failure in the worked contrast. The local Prometheus run observed the exact error, and the separate quiz claim was supported. |
| 6. Service and checklist definitions | `MD14-C020` (source_changed, SUPPORTED), `MD14-G005` (source_changed, SUPPORTED), `MD14-C021` (source_changed, SUPPORTED), `MD14-G006` (source_changed, SUPPORTED), `MD14-C022` (source_changed, SUPPORTED), `MD14-C031` (source_changed, SUPPORTED) | Added captured definitions, scoped the SLI and SLO to a success percentage and a time window, and worked the budget arithmetic. |
| 7. Diagnostic output | `MD14-G009` (source_changed, SUPPORTED), `MD14-C037` (touched, SUPPORTED), `MD14-C043` (touched, UNSUPPORTED), `MD14-G031` (added, UNSUPPORTED), `MD14-C044` (added, SUPPORTED) | Bound the Event reason and message and gave rollout status its documented monitoring role. The readiness hint uses the supported probe diagnostic signals. The captures leave gaps for eviction Events and the exercise's expected nginx response. |
| 8. Docker and kind identity | `MD14-C034` (source_changed, SUPPORTED), `MD14-G008` (guidance_label_changed, SUPPORTED), `MD14-G010` (source_changed, SUPPORTED), `MD14-C039` (source_changed, SUPPORTED) | Described the setup and cleanup guard as comparison of saved and current Docker server and container IDs. Bound context selection and its endpoint. |
| 9. Cleanup and expected exercise state | `MD14-C039` (source_changed, SUPPORTED), `MD14-C044` (added, SUPPORTED), `MD14-C045` (added, UNSUPPORTED) | Bound both removal tools. Moved the exercise recap to separate expected predicates and success criteria. The hosted lab proof records execution separately. The main-push lab observed the 404 and the unready pod. The recap's source claim still lacks a bound candidate for the expected 404. |

## Verifier findings

### MD14-C015, UNSUPPORTED

Class 5, PromQL type error.

> rate(), resets, examples, ignored le-less floats and by dropping labels are supported. Gap: no capture says sum by over a [10m] range vector fails type checking; operators only says aggregation applies to an instant vector.

### MD14-G004, UNSUPPORTED

Class 3, structured logging policy.

> Scrubbing and export are supported, but implied premise I1 (log-record handling) is not, which blocks the guidance.

### MD14-G004.I1, UNSUPPORTED

Class 3, structured logging policy.

> The only candidate says logs are collected 'eventually' and names export for traces and metrics only; no capture establishes current log-record export.

### MD14-G029, UNSUPPORTED

Class 1 and 7, guidance premises and diagnostic output.

> P1 and P2 are supported, but the advice to answer an eviction question by looking for an Event presupposes that eviction is reported as an Event; no captured candidate establishes that, so the guidance is not supported as a whole.

### MD14-G029.I1, UNSUPPORTED

Class 1 and 7, guidance premises and diagnostic output.

> Event v1 defines Events generically as cluster reports and best-effort data; neither it nor the logging page says eviction produces an Event (e.g. an Evicted reason). This link is absent from the captured evidence.

### MD14-C026, UNSUPPORTED

Class 7, diagnostic output.

> Most mappings are supported: timestamped series and log fields, rate on counters, histogram quantiles, ParentSpanId, current/previous container logs, Metrics API CPU/memory. The leg mapping 'Did eviction take the logs?' to an Event lacks evidence: Event v1 is generic and no candidate says eviction is reported as an Event.

### MD14-C043, UNSUPPORTED

Class 7 and 9, readiness diagnostics and expected state.

> Probe success range, unready-without-traffic, condition values, readiness gates, rollout status, alpine-slim base with EXPOSE 80 and stdout access log, CrashLoopBackOff and Pending are all supported. Gap: no capture shows nginx answering GET /missing outside 200-399, so the heading premise that this probe does not succeed is unestablished.

### MD14-G031, UNSUPPORTED

Class 1, 7 and 9, guidance premises, diagnostics and expected state.

> Declared premises are supported, but implied premise I2 (an HTTP 404 for /missing) has no captured evidence and blocks acceptance.

### MD14-G031.I2, UNSUPPORTED

Class 1, 7 and 9, guidance premises, diagnostics and expected state.

> No capture shows the nginx default configuration or its response to a missing path. prober.go shows the message embeds probe output, but no captured code shows HTTP probe output text or a 404.

### MD14-C045, UNSUPPORTED

Class 9, expected exercise state.

> The 200-399 rule, Unhealthy events, kubectl logs --previous and the cleanup sequence are supported. Gap: the success criteria expect a 404 log entry for web-probe, but no capture shows nginx answering /missing with 404 or logging it; this is a material expected outcome without evidence.

### Omission 1

Class 1, 7 and 9, guidance premises, diagnostics and expected state.

> Line 623 (MD14-G031): advice says check the `Unhealthy` Event reason, and the lab greps 'Unhealthy' (lines 668, 688, 790), but declared P1 names reason 'ContainerUnhealthy'. No premise states the literal Event reason string is `Unhealthy`, nor that nginx answers GET /missing with HTTP 404 recorded in its access log.

### Omission 2

Class 1 and 7, guidance premises and diagnostic output.

> Line 316 (MD14-G029): advice 'Look for an Event' to detect eviction implies Kubernetes records an Event when a pod is evicted; declared P1/P2 cover log loss and Event retention but no premise states eviction produces an Event.

## Receipt check and disposition

The unchanged receipt builder exited 1 with `material_omissions` and the detail “verifier found omitted or unreviewed material claims.” The builder requires an issued receipt for the direct ledger check, one-row overlay, and contradicted control. Those checks have no result for this round.
The hosted run records exercise behavior. The published round preserves the separate verifier judgments on the captured candidates.

The Prerequisites lead owns the remaining source evidence and the next repair decision under #2278. The live acceptance row remains pending.
