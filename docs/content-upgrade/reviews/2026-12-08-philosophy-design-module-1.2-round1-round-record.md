# Declarative vs Imperative source verification, round 1

Claude Opus 5.5 supported 117 of the 134 English lesson claims and marked 17 unsupported. The round had zero contradictions or unreadable judgments, two unsupported guidance premises, and five census omissions. The receipt builder refused issuance with `material_omissions`. [Combined verdicts](2026-12-08-philosophy-design-module-1.2-round1-source-verdicts.json)

## Frozen inputs and replay

The preparation merged at `3f105905f684237495bc41e84224487a81063cf1`. The lesson blob is `889f9f4819851b98d4331fd52b01c03907c46243` and its SHA-256 is `38149ebb9c32ab0b0fe999a4fd88476304022af941805f20f76dd256aaba9fcd`. The canonical seed SHA-256 is `083e81a044b65095981b6b6788307f5476e16afe5c59b5dcc981b7650ddc39b8`. GPT-6.2 Sol (OpenAI, Codex) prepared the lesson and authored the seed. [Preparation PR #4415](https://github.com/kube-dojo/kube-dojo.github.io/pull/4415) · [Canonical seed](../../citation-seeds/prerequisites-philosophy-design-module-1.2-declarative-vs-imperative.json)

Main's builder reproduced packet SHA-256 `fe4885112c92791c862e53dbb5d82cd833a6e28dae7992b502623053a9742180` byte for byte. It covers 134 claims, including 25 guidance claims, against 69 external captures and eight Git snapshots. The runner replayed all 69 retained captures and re-derived four redaction spans in two captures with TruffleHog 3.99.0. Batch 1 independently checked the full 588-line page for omissions. [Source receipt procedure](../source-receipt-procedure.md)

The 12 reduced packets shared unpublished pin `67d52b4dcf2cd94efdea7b3e5739c6191127127e`. The formal budget CLI requires an open PR. The driver confirmed that the shared source pin uses one head of the five-head branch budget, leaving four heads. The review plan allows at least two formal review heads. The formal budget check runs on the open record PR before formal review dispatch.

## Editorial, lab, and deployment

Gemini 4 Neon High's final editorial reply binds the same page bytes at `91f5f15b162bce48c4e5595498ad0e8ba09465cc`. It records 36/40 for the lesson, 23/25 for the lab and 25/25 guidance approvals. The reply SHA-256 is `365acb826b0f7b6c478b81891443972f80f06fe941e511099764a3489c08e21e`. The guidance editorial record SHA-256 is `3363dd7c19e4c48bdbecc66ec8b6e3de542f2ca1e16da9b2aa2cfe78043aeca0`. [Preparation record](2026-12-07-philosophy-design-module-1.2-source-repair.md)

The successful main-push lab ran on the preparation merge with the same page and proof bytes. The proof SHA-256 is `b8f26f57c9b74fe520763222ebd6fbb40e52f46ca6581bf5d8edb7ab0d2935b1`. Artifact `16124019756` contains nine passed blocks, 41 learner statements and 23 state checks. Its lesson index SHA-256 is `a233448095418e10caf561ea13c4eae4de0077f671d72885bc9412941fc700b6`. The frozen seed draws on external and Git snapshots. The hosted lab proof records execution separately. [Main lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47960955701/job/147122907269)

The live lesson returned HTTP 200 and passed all five text checks at `2026-12-08T01:28:53.171373+00:00`. Pages deployed `87e0714619bd92f1fe05aa975e126dd5c9d8f66e` with the same page bytes. The smoke record SHA-256 is `bdd265ecfde583a56455d5aa8aa3f9d299d3471a7b66abea9c6ef481f8a754de`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47961947170) · [Deployed smoke](2026-12-08-philosophy-design-module-1.2-round1-deployed-smoke.json)

## Validated batches

All accepted replies used Claude Opus 5.5 through native Claude Code, attested by its provider stream. Concurrency stayed at one after host load crossed the brief's threshold.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | ---: | ---: | ---: | ---: |
| 1 | `d283cd9edae548ba939156f9c11cf0a1` | 12 | 0 | 0 | 5 |
| 2 | `8cb06ce115cf4dd0b0d1dd06577f0105` | 12 | 0 | 0 | 0 |
| 3 | `eea355936fbf4a0dbb389753774ac709` | 9 | 3 | 0 | 0 |
| 4 | `7e80b2c9fa5c4bdf8a84939242177fd7` | 12 | 0 | 0 | 0 |
| 5 | `f2493063f922437e880c7e9c401c97d0` | 12 | 0 | 0 | 0 |
| 6 | `3b517516e573400d8ba1a327dbd6a624` | 8 | 4 | 0 | 0 |
| 7 | `b0ac126830844d98bd9815d203fda8fc` | 11 | 1 | 0 | 0 |
| 8 | `f2c675c2fd2d4f5fb7df51a36fab7725` | 10 | 2 | 0 | 0 |
| 9 | `f1536aac3a3e4eeb8ea9c33222f91517` | 9 | 3 | 0 | 0 |
| 10 | `9b1bffe5b1d143aa9770ff3f8375f97d` | 8 | 4 | 0 | 0 |
| 11 | `98713b84514246aea55315091bd4ca67` | 12 | 0 | 0 | 0 |
| 12 | `ffbf072f2b4f4ef09713cf7d6a12711b` | 2 | 0 | 0 | 0 |

Batch 10's first reply, nonce `d7fb262ea1c54537bf59b7019d74db3b`, used a Docker reference excerpt for `PD12-116` that crossed a recorded redaction. Quote validation rejected the reply. A fresh attempt on the same packet passed. The archive retains both replies and the revised prompt.

## Receipt decision

The combined verdicts have SHA-256 `d1458a73aeabede281ccc655b163c26a8e784139a916ae14d44e4451bf3d23f4`. The receipt builder exited 1 with `material_omissions` and produced no receipt for `check`. Main at `07804da286f67b3b4898815ba99bbb5ddb076d40` contains zero rows for the lesson. Its ledger SHA-256 is `aefd31907fb0d1dff7be833770bef51049a9fde4cf46eecc08f1dcfb4610209a`. The Prerequisites lead owns the source repair and any eventual adoption.

The 24 findings include 17 claim verdicts, two premise verdicts and five omissions. A finding can belong to more than one class. The census located every affected seed claim and each cited omission span on the pinned lesson. The findings below preserve the accepted batch replies. Batch 1 flags the placement described in `PD12-034.P2`. Batch 3 marks the premise supported but describes selector and replica count as fields of `DeploymentSpec`. The omission remains open for the repair round.

## Finding classes

| Class | Meaning | Findings |
| --- | --- | --- |
| Unlabelled operational guidance | The census identified advice inside factual entries about rollout checks, diagnosis, readiness or the review workflow. | `Omission 1`, `Omission 2`, `Omission 3`, `Omission 4` |
| Deployment field placement | The census flagged a premise that describes selector and replica count as Pod-template fields. | `Omission 5` |
| Apply failure conditions and diagnostics | The assigned candidates omit grounds for an apply failure or the precise contents of a conflict diagnostic. | `PD12-027`, `PD12-029`, `PD12-106`, `PD12-110` |
| Pod event contents | The assigned command references describe fetching events without establishing the scheduling behavior in the premise. | `PD12-035`, `PD12-035.P1` |
| Exercise-specific output or state | The assigned sources document a command or API shape and omit the exercise's expected literal output or exact object state. | `PD12-069`, `PD12-092`, `PD12-115` |
| kind engine binding | The assigned Docker and kubeconfig sources omit which Docker engine kind uses for nodes and cleanup. | `PD12-070`, `PD12-070.P2` |
| Docker context default | The Docker CLI reference omits which context inspect selects without a context argument. | `PD12-071` |
| kind context naming | The claim's assigned candidates omit the kind context name constructor. | `PD12-072` |
| Container identity inspection | The assigned inspect sources omit the container ID field and exact value format used by the guard. | `PD12-075`, `PD12-115`, `PD12-117` |
| Shell utility semantics | The assigned shell reference omits options or behavior of external utilities invoked by the exercise. | `PD12-090`, `PD12-102`, `PD12-115`, `PD12-117`, `PD12-118` |
| Unified diff direction | The candidates omit how kubectl orders the comparison operands and how unified diff marks additions and removals. | `PD12-099` |

## Verifier findings

### PD12-027, UNSUPPORTED

Apply failure conditions and diagnostics. Page line 118.

> Line 118. Supported parts: apply updates existing objects (declarative-config), one object per kind/name (names doc), and validation can fail the request (kubectl apply --validate). Missing: no captured candidate states that an apply request can fail for lack of permissions (the declarative-config PATCH/CREATE/UPDATE permission note concerns kubectl diff) or because the API server is unavailable. Repair: cite an apply/API-access source for authorization and API availability failures, or drop those two causes.

### PD12-029, UNSUPPORTED

Apply failure conditions and diagnostics. Page line 122.

> Line 122. Supported: SSA stores field ownership in metadata.managedFields; changing a field controlled by another manager is rejected unless forced; ownerReferences with controller=true point to the managing controller. Unsupported: that the rejection error names the manager. The captured sources only show kubectl wording 'Please review the fields above--they currently have other managers' and a FieldManagerConflict cause type; no captured text shows the error includes the other manager's name. Repair: cite a source showing conflict output with the manager name, or say the error identifies the conflicting fields.

### PD12-035, UNSUPPORTED

Pod event contents. Page line 140.

> Labelled advice (line 140). P2 is supported. Declared P1 is only partly supported: kubectl logs prints container logs, but no captured candidate (events, describe, logs docs) states that Pod events describe scheduling behavior. Material declared premise unresolved, so the advice is not accepted. Repair: cite a source showing Pod events report scheduling/container state, or narrow P1 to container logs and events in general.

### PD12-035.P1, UNSUPPORTED

Pod event contents. Page line 140.

> Container-log part supported by kubectl logs ('Print the logs for a container in a pod or specified resource.'). kubectl events/describe only say they display events for a resource; no captured text ties events to scheduling behavior.

### PD12-069, UNSUPPORTED

Exercise-specific output or state. Page line 231.

> Cluster/kubeconfig/context wiring is supported (kind --kubeconfig flag; kind context key 'kind-'+name; kubectl --kubeconfig/--context rules). Unsupported: the asserted Setup output 'namespace/declarative-lab created'. kubectl create namespace reference shows no output form and the packet has no lab_run; add an execution capture or an output-format source.

### PD12-070, UNSUPPORTED

kind engine binding. Page line 233.

> P1 and I1 supported by Docker context docs. P2 (cluster lifecycle runs on the selected engine) has no external candidate: kind docs/code showing kind nodes are containers on the selected Docker engine are not in this claim's refs. Blocks support.

### PD12-070.P2, UNSUPPORTED

kind engine binding. Page line 233.

> Only the reviewed page shows kind create/delete; no candidate outside the page (Docker contexts, Docker CLI ref, kubeconfig concept) states that kind clusters are Docker containers on the selected engine. Add kind quick-start to this claim's refs.

### PD12-071, UNSUPPORTED

Docker context default. Page lines 239–244.

> Supported parts: ${DOCKER_HOST+x} tests only for unset (bash), [[ == ]] pattern match (bash), DOCKER_HOST overrides contexts, and the Endpoints.docker.Host path with a unix:// local default (Docker docs). Unsupported: that docker context inspect with no CONTEXT argument reports the currently selected context (incl. DOCKER_CONTEXT); the inspect reference shows [CONTEXT] optional but never states the default. Add a source for the no-argument behaviour.

### PD12-072, UNSUPPORTED

kind context naming. Page lines 246–249.

> Bash -n/-s guards and 'command' builtin, and kubectl --kubeconfig/--context/--namespace semantics are supported by the bash man page, kubeconfig concept and kubectl get options. Unsupported: the context name 'kind-$DECL_CLUSTER'. No candidate for this claim states kind's kubeconfig context naming (kind helpers.go KINDClusterKey is captured but not in this claim's refs).

### PD12-075, UNSUPPORTED

Container identity inspection. Page lines 271–280.

> Lines 271-280. Supported parts: --kubeconfig/--wait/--image flags (createcluster.go), the v1.37.0 node image digest (kind v0.33.0 release notes), node container name <cluster>-control-plane (namer.go, quick-start), the 'Server Version:' line (kubectl version.go), the kind-<name> context, and 'kubectl create namespace'. Unsupported material premise: line 273-274 rely on 'docker inspect --format {{.Id}}' exposing a container field named Id whose value is a 64-character lowercase hex string; setup aborts if not. No candidate documents the Id field or its format (docker inspect docs and inspector.go show neither; the only 64-hex string is a 'docker run -d' output example). Repair: cite Docker Engine API container-inspect (Id) or equivalent docker/cli source.

### PD12-090, UNSUPPORTED

Shell utility semantics. Page lines 373–392.

> The loop's logic depends on grep -Fxq (fixed-string, whole-line, quiet match) to tell new name/UID rows from the pre-deletion list, and on sleep for pacing. No candidate source documents grep's -F, -x or -q options or the sleep command; bash(1) does not cover them. The other parts are documented: bash for ((...)), read -r, here-strings and local, kubectl wait --for=condition=Ready, and ownerReferences. Repair: add a grep(1) (and sleep(1)) man-page candidate, or rewrite the check using documented bash constructs only. Not executed (no lab_run).

### PD12-092, UNSUPPORTED

Exercise-specific output or state. Page line 398.

> Most sentences are supported. The ReplicaSet replaces the deleted Pod with a new-UID Pod from its template; Deployments own their ReplicaSets; the desired and available counts are separate fields; and an unschedulable or Pending Pod is not yet ready. But 'Each Pod in this lab has one owner reference' asserts the lab's actual object state. Candidate sources only say a ReplicaSet's Pods carry its identity in ownerReferences and show one illustrative YAML; meta/v1 types limit managing controllers to one, not owner references to one. There is no lab_run, so the exact-count claim (which justifies ownerReferences[0]) is unproven. Repair: add execution evidence, or restate it as an assumption.

### PD12-099, UNSUPPORTED

Unified diff direction. Page line 442.

> Most of line 442 is supported. Scale changes live replicas. The diff previews an apply, and kubectl diff documents exit 1 for differences and >1 for failure. Apply would set the file's replicas: 3 because the file value differs from live. Unsupported: the direction of the replica lines, with live `replicas: 5` removed (-) and proposed `replicas: 3` added (+). The kubectl diff capture says only that it runs `diff -u -N` comparing live against would-be-applied. No captured source states the argument order (LIVE first, MERGED second) or that unified diff marks first-operand lines with '-'. Repair: cite kubectl diff source showing the LIVE/MERGED argument order plus GNU diff unified-format docs.

### PD12-102, UNSUPPORTED

Shell utility semantics. Page lines 452–453.

> Lines 452-453 depend on sed `s///` substitution with anchored regex and on `mv --` replacing the file. The only candidate source is the bash man page. It supports `&&` (run mv only if sed succeeds) and `>` (create or truncate the output file). sed and mv are external utilities, and their semantics are not in any captured source. Repair: add POSIX or GNU sed (s command, ^ and $ anchors) and coreutils mv (`--` option terminator, rename over target) sources.

### PD12-106, UNSUPPORTED

Apply failure conditions and diagnostics. Page line 471.

> Two parts are supported. A conflicting apply fails at request time unless forced, so the stored value is unchanged and readable with get. Unsupported: 'Use the error to identify the field and the current manager'. The SSA capture defines a conflict as a 'special status error' and notes that managers are 'useful on conflicts'. No captured source shows the conflict error naming the field path and the owning manager. Repair: cite kubectl/apimachinery conflict-message source or documented sample output (e.g. 'conflict with "<manager>": .data.mode').

### PD12-110, UNSUPPORTED

Apply failure conditions and diagnostics. Page line 498.

> Line 498. The SSA doc supports rejection of a non-forced apply that changes a field another manager owns, so the stored mode stays normal. But no candidate shows the conflict error text, so nothing supports the claim that it names `lesson-release` and `.data.mode`. That is the evidence the lab and checklist rely on. The packet has no lab_run, so `Mode: normal` is an expectation, not an observation. Repair: capture kubectl/apiserver conflict-message source or a hosted run.

### PD12-115, UNSUPPORTED

Exercise-specific output or state, Container identity inspection, Shell utility semantics. Page line 525.

> Line 525. Some parts are supported: kind delete cluster deletes the cluster (deletecluster.go), bash unset removes variables, docker info --format accepts templates, and Setup's guard is DECL_DIR. Three mechanisms behind the prose have no candidate: the presence test uses grep -Fxq, the node check reads docker inspect `{{.Id}}` (the inspect doc never documents the Id field), and file removal uses rm and rmdir. With no lab_run, the success line is unobserved. Repair: add grep, coreutils rm/rmdir and docker container-inspect Id sources, or a hosted run.

### PD12-117, UNSUPPORTED

Container identity inspection, Shell utility semantics. Page lines 537–543.

> Lines 537–543. Supported parts: KIND_EXPERIMENTAL_PROVIDER=docker selects Docker (runtime.go), get clusters prints names one per line (clusters.go), node containers are named <cluster>-<role> (namer.go, quick-start kind-control-plane), and delete has --name and --kubeconfig. Unsupported: grep -F/-x/-q semantics (no grep candidate) and the container `.Id` field in `docker inspect --format '{{.Id}}'`, which neither the inspect doc nor inspector.go documents. Repair: add grep and Docker container-inspect schema sources.

### PD12-118, UNSUPPORTED

Shell utility semantics. Page lines 544–560.

> Lines 544–560. Bash -e, printf, unset and loop semantics are documented, and kind get clusters lists names. But the absence check relies on grep -Fxq, and workspace removal relies on rm -- and rmdir -- (rmdir fails on a non-empty directory). No candidate documents grep, rm or rmdir. The packet has no lab_run. Repair: add grep and coreutils rm/rmdir sources or hosted execution evidence.

### Omission 1, OMISSION

Unlabelled operational guidance.

> Line 122: 'You can trace the owner to find the Pod template and check managed fields to understand a rejected API write.' is unlabelled diagnostic advice inside factual census row PD12-029; label it or bind its premises.

### Omission 2, OMISSION

Unlabelled operational guidance.

> Line 118: 'Successful submission also leaves rollout and application checks to do.' prescribes follow-up checks without a Lesson advice label (census PD12-027 is factual).

### Omission 3, OMISSION

Unlabelled operational guidance.

> Line 354 (Task 2 hint): 'check readiness separately so a replacement that cannot start does not count as recovery' is unlabelled recovery advice generalising beyond the lab (census PD12-088).

### Omission 4, OMISSION

Unlabelled operational guidance.

> Line 460: 'In the reviewed workflow from the lesson, that edit would go through review and a commit before release.' restates workflow advice without a label (census PD12-104).

### Omission 5, OMISSION

Deployment field placement.

> Line 136 (PD12-034): declared premise P2 places selector and replica count in the Pod template; they are Deployment spec fields, so the advice's implied premise about where the generator output sets them is unbound.
