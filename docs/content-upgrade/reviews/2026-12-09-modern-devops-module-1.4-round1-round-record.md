# Modern DevOps 1.4 Observability source round 1

The source receipt refused with `material_omissions` ("verifier found omitted or unreviewed material claims"). Of 52 claims, 44 supported, 8 unsupported and 0 contradicted. Of 36 guidance premises, 31 supported, 5 unsupported and 0 contradicted. The verifier found 4 material omissions. [Combined verdicts](2026-12-09-modern-devops-module-1.4-round1-source-verdicts.json)

## Frozen inputs

The 823-line lesson landed at `85388c75dbd65ea4f39cd8d8c4026a95c4304b2b` with Git blob `86eadcf652729d8509b412197ac6fe3452f97530` and SHA-256 `825d7be16569d35e3a17002b070be20a1abd0baae82703b9555162f29aa7bb09`. The canonical seed has 52 claims, 11 guidance claims and 58 sources. Its SHA-256 is `755fe84639e482ded7036e3d091c54dfa661dfc5f3b8c1b92a339a5b57ae26a7`. Grok 4.7 (xAI) authored the lesson and the seed. [Preparation PR #4581](https://github.com/kube-dojo/kube-dojo.github.io/pull/4581) · [Lesson](../../../src/content/docs/prerequisites/modern-devops/module-1.4-observability.md) · [Canonical seed](../../citation-seeds/prerequisites-modern-devops-module-1.4-observability.json)

Main’s builder reproduced the archived packet byte for byte with SHA-256 `dd5a4f64eaffd6686abf7e4749983764bfbf03a7cc7abcd823a55a3e46c88e6e`. The five partitions matched the preparation batch plan. Batch 1 carried the whole 823-line omission census, including the 40 claims outside its own partition. The runner replayed 53 external captures with original metadata, including one redaction, and verified the preparation manifest. All batches used one unpublished Git head, `1f5f0eb4f6c871e15aecea3d20fc49e7328338b9`. [Preparation census](2026-12-09-modern-devops-module-1.4-repair.md#author-omission-census-of-the-823-line-bytes) · [Source receipt procedure](../source-receipt-procedure.md)

## Editorial and deployment

Gemini 4 Neon High approved the frozen lesson at 33/40 and the lab at 21/25. Its guidance record approves 11 advice claims at page digest `sha256:825d7be16569d35e3a17002b070be20a1abd0baae82703b9555162f29aa7bb09` and has SHA-256 `c1d0ec28eabdf12db1bd407aae23eca12c6cb0a5960a67d06699fcd5f7d9f75f`. [Editorial review](2026-12-09-modern-devops-module-1.4-editorial-ed4.md) · [Guidance approval](2026-12-09-modern-devops-module-1.4-guidance-editorial.json)

The active Pages deployment at `85388c75dbd65ea4f39cd8d8c4026a95c4304b2b` served the lesson with HTTP 200. All 5 exact checks passed, including the alert example, the readiness exercise heading, the upstream log model link and the next-module link. The HTML SHA-256 is `d34c6f822e0fcab98ede50b11b4d1f9cc7cf0de1c94c7c1c2f29da7bb8c9165f`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48249422285) · [Deployed smoke](2026-12-09-modern-devops-module-1.4-round1-deployed-smoke.json)

## Hosted lab

The main-push kind job `148117540236` succeeded at `85388c75dbd65ea4f39cd8d8c4026a95c4304b2b`. Its summary names both the lesson digest above and proof digest `ee858064b3128fc6f4dfd5e99edab700cd6b7935679f533fcb56a7bcb03c3417`. Five required blocks passed with 23 of 23 commands finished. The workflow skipped the optional stretch block. Artifact `16259103191` binds 33 command and verification records to the lesson and proof. The seed contains zero `lab_run` claims, so this is separate evidence of the exercise run. [Main-push lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48249422278/job/148117540236)

## Validated batches

All accepted replies used attested Claude Opus 5.5 (Anthropic), read-only in Claude Code at high effort. The runner verified task IDs, nonces, exact pin and packet bindings, sealed reply hashes, claim coverage, and candidate digests and literal single-line quotations for every supplied citation, including negative judgments and premises. At most two batches ran concurrently.

| Batch | Task | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-39-md14r1-b01a` | `997ba1033c5f4c11b5f5a9eb86d5382f` | 12 | 0 | 0 | 4 |
| 2 | `turn-kd-39-md14r1-b02b` | `4cbc272bfe574bfd8cc64b4ac6add60d` | 9 | 3 | 0 | 0 |
| 3 | `turn-kd-39-md14r1-b03a` | `3ced8c35bc214ca9a72af962e5ae0716` | 11 | 1 | 0 | 0 |
| 4 | `turn-kd-39-md14r1-b04a` | `cd1bc57cc34b496db043964ed9200d6b` | 10 | 2 | 0 | 0 |
| 5 | `turn-kd-39-md14r1-b05a` | `e1c5cdd38e034a619bf588eedcf3cae0` | 2 | 2 | 0 | 0 |

The combined verdicts have SHA-256 `fc012a01529d6cbe0f4fa203f1d88c616365202dcb7e9e10110510fa185b3ec2`.

### Rejected attempts

- `turn-kd-39-md14r1-b02a` (nonce `202050b851b14b91a710ca586d5869b5`) failed `guidance_premises_missing`. It prefixed the declared premise IDs, so the exact `P1` and `P2` keys for `MD14-G002` were missing. The replacement explicitly cross-checked the packet’s premise keys and passed on the same pin.

### Verdict flips

`MD14-C016` changed from unsupported to supported, and `MD14-C019` from supported to unsupported, between the rejected and accepted replies. The runner prepared two blind, single-claim packets. Dispatcher admission refused the first Neon launch with `release_hold_active`. Both flips remain unadjudicated. The combined verdicts retain the five validated Opus replies.

## Verifier findings

The quotations below retain the verifier’s wording verbatim.

### MD14-G002, UNSUPPORTED

Page lines 124–125.

> P1 and P2 are supported, but the advice rests on an unstated premise that many label values harm a metrics system and that logs or spans avoid that harm. Neither candidate states any cost or limit of series growth, so I1 is unsupported and blocks the guidance as a whole.

### MD14-G002.I1, UNSUPPORTED

Page lines 124–125.

> Data model L26 only says each new label value creates a series; it states no storage, query or cardinality cost. Logs model defines fields but says nothing about cardinality. No candidate shows harm or that logs/spans avoid it.

### MD14-G004, UNSUPPORTED

Page lines 210–211.

> P1 is supported by the overview. The final sentence implies that structured logging carries no requirement to send every request body to every store; the only candidate never mentions structured logging or request bodies, so I1 is unsupported and blocks the guidance.

### MD14-G004.I1, UNSUPPORTED

Page lines 210–211.

> Overview L370-376 establishes only that a collector can scrub or transform telemetry before export. It defines no structured-logging requirements and never mentions request bodies or stores, so the negative is not established.

### MD14-C019, UNSUPPORTED

Page lines 212–227.

> Most rows are supported: release tags, the v1.37.3 changelog, Prometheus docs, Kubernetes pages, the CNCF 2018 graduation (L3) and 2016 hosting (overview L14-16), and Grafana/Alertmanager roles. Gap: the OTel row says its cited v1.63.0 release page supports signals, spans, SpanContext, log-record fields and the collector. That page has only navigation and release notes, and no OTel spec page is among this claim's candidates.

### MD14-C028, UNSUPPORTED

Page lines 345–361.

> Second diagnosis and functions-page example are supported (le required; samples lacking le ignored; line 371). Gap: the first expression applies sum by to a range vector [10m] and passes the result to rate(), whose signature requires a range-vector argument. No candidate shows it evaluates, so 'cannot detect counter resets' is unestablished; it is likely a type error.

### MD14-C031, UNSUPPORTED

Page lines 407–414.

> The Metrics API page supports CPU as resource usage, but no captured outside-page source defines SLI, SLO or error budget. Only the lesson's own definitions (page line 232) state them, which cannot establish those external terms.

### MD14-G009, UNSUPPORTED

Page lines 601–602.

> Labelled advice. P1 and P2 are supported, but the advice relies on events and rollout output explaining why the pod is not Running; candidates do not establish that, so unsupported I1 blocks the guidance.

### MD14-G009.I1, UNSUPPORTED

Page lines 601–602.

> rollout status page only says it shows rollout status and watches until done; kubectl get page only says it prints a table. Neither establishes that these outputs carry failure reasons such as image pull errors.

### MD14-G010, UNSUPPORTED

Page lines 719–720.

> The page labels this advice. P1 and P2 are supported. I1 and I2 are not: this claim's candidates do not show that the context selects the daemon, or that the docker info ID identifies one daemon. Those premises underpin the advice to stop and return, so the guidance cannot be supported.

### MD14-G010.I1, UNSUPPORTED

Page lines 719–720.

> This claim's two candidates, docker system info and moby container.go, say nothing about contexts or how they select a daemon. Without such evidence, the instruction to return to the original context has no captured basis.

### MD14-G010.I2, UNSUPPORTED

Page lines 719–720.

> The capture shows ID only as a sample value in the Server output. It never defines the field as a daemon identifier and does not say whether the value is stable or unique. Nothing else in the packet does either.

### MD14-C039, UNSUPPORTED

Page lines 721–783.

> Most commands in the block are supported: kind get and delete, the provider variable, control-plane naming, docker inspect with Id, kubectl delete --ignore-not-found, the bash/grep/tr features, the 200-399 probe range and the label series rule. However, nothing in the packet covers rm or rmdir, which perform the workspace removal. No capture states the Ready=False while Running outcome directly; the packet supports it only by inference.

### O1, material omission

> L286-L300 (MD14-C025): the Patterns and Mistakes tables give unlabelled prescriptive advice (e.g. L291 'Propagate SpanContext to the child span', L292 'Put TraceId on the log record when you have a span id', L296 'Use a gauge for a value that can go down', L299 against storing the only graph copy on the diagnosed component) seeded only as one factual claim; it needs guidance classification and per-row premise review.

### O2, material omission

> L304-L312 (MD14-C026): the Decision Framework table recommends which record answers each question (L306 restates the G011 advice; L312 asserts limited Event retention) without an advice label or premise list.

### O3, material omission

> L202 (MD14-C017): unlabelled advice 'Read the current log and the namespace events instead of expecting a previous log to exist' rests on the premise that a never-restarted pod has no previous instantiation for kubectl logs --previous; no guidance seed covers it.

### O4, material omission

> L615 (MD14-C043): unlabelled diagnostic advice 'Read the events before you judge the probe', plus the factual premise that a failed readiness probe does not restart the container, sits in a lab hint with no guidance seed.

## Finding classes

| Class | Meaning and page census | Members | Smallest fix |
| --- | --- | --- | --- |
| Unlabelled guidance and missing premise reviews | The advice surfaces in the log paragraph (202), the patterns and decision tables (286–312), and Task 3 (615). The existing labelled guidance is inventoried separately. | `O1`, `O2`, `O3`, `O4` | Label the recommendation rows and hints as lesson advice. Seed each material premise and keep the factual descriptions separately bound. |
| Cardinality advice lacks a cost premise source | Line 124 explains how label values add series and recommends logs or spans. The selected candidates establish the fields and series identity. | `MD14-G002`, `MD14-G002.I1` | Bind authoritative guidance on the cost of growing series count and scope the recommendation to that documented cost. |
| Structured logging policy exceeds collector evidence | Line 210 gives scrub guidance and a claim about request-body requirements. The collector overview only addresses scrubbing. | `MD14-G004`, `MD14-G004.I1` | Keep the documented scrub advice and remove the unsupported statement about logging requirements. |
| OpenTelemetry landscape evidence points to release notes | The dated landscape row (212–227) relies on a release capture for specification semantics. The separate signals and trace sections already name specification sources. | `MD14-C019` | Bind the retained OpenTelemetry specification sections directly to the landscape row and keep the release notes tied to the version statement. |
| PromQL quiz diagnosis misses a type error | Question 2 (345–361) aggregates the raw range vector inside `rate()`. The explanation discusses counter resets. Lines 126–163 and the patterns table also teach rate ordering. | `MD14-C028` | Explain the first example’s range-vector type error with the documented function and operator types. Ground the reset-order lesson in the sourced query example. |
| User-visible service terms lack an external candidate | The lesson defines SLI, SLO and error budget at 232–234 and repeats their meanings in Question 5 at 407–414. That quiz candidate only documents the resource gauge. | `MD14-C031` | Bind a captured authoritative definition for the three terms to the quiz and check the same terms in the service-objective section. |
| Diagnostic advice needs evidence for failure reasons | Line 601 relies on events and rollout output to help explain a failed phase check. The Task 2 and Task 3 commands and hints also direct learners to events and status. | `MD14-G009`, `MD14-G009.I1` | Bind the event fields that carry reasons and messages. Give rollout status its documented monitoring role and keep the event interpretation separately sourced. |
| Cleanup advice lacks source bindings for Docker identity | Setup selects the local context and records a Docker server ID. The cleanup advice at 719 compares the daemon and node before retry. The advice candidates omit context selection and only show a sample ID. | `MD14-G010`, `MD14-G010.I1`, `MD14-G010.I2` | Bind the Docker context selection documentation and a source defining the relevant identity field, or describe the guard as comparison of the saved and current values. |
| Cleanup record combines unsourced removal and readiness claims | Lines 721–783 cover directory cleanup and recap the Running/Ready=False exercise. Its candidates omit `rm` and `rmdir` semantics and lack direct evidence for that observed state. | `MD14-C039` | Split the cleanup commands from the exercise state recap. Bind the file-removal manuals and use the exact hosted observation if the recap asserts an observed result. |

The Prerequisites lead owns the repair classes.

## Receipt replay and disposition

The unchanged `receipt` command exited 1 at the omission gate, before judging whether it could issue a receipt for any claim. The first omitted item concerns `MD14-C025` at lines 286–300. `MD14-G002` is the first unsupported claim in the combined verdicts. The direct and overlay ledger checks require an issued receipt, so this round has no `check` result. Page acceptance remains pending repair and ledger adoption.

## Local module verifier

The local arithmetic gate passed. The section-order gate flagged the missing `Did You Know` marker and the `Patterns and Mistakes` heading, which the current verifier does not match as `Common Mistakes`. Its live-source probe reported 34 fetch failures because the project interpreter lacks `requests`. Retained raw captures supplied the source evidence for this round.
