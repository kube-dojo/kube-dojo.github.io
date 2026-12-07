# Kubernetes Basics 1.5 Services source verification round 1

The source receipt builder refused a receipt with `material_omissions`. Gemini 4 Neon High supported 96 of 104 claims and found insufficient evidence for eight. Five guidance premises were unsupported. The whole-page census found one omission. There were zero contradicted claims, unreadable judgments or verdict flips. [Combined verdicts](2026-12-07-kubernetes-basics-module-1.5-round1-source-verdicts.json)

## Frozen inputs and checks

The English Services page has Git blob `d786ff0c5f8e65a4ab6ff37d2d084e5ecd7fc00d` and SHA-256 `50c436ab3fb1cd95bcf48d25deed25869b50bb067f17d8f4f6394c8f67f642f5` at preparation merge `bd0a37d9e33d6522d28be41b0506f3dbc06f05af`. The seed SHA-256 is `ea53f2fd544f8f604203a60f8284af2cbaf251c33d6305cb6211ed7d198cb384`. It covers 104 claims, including 14 guidance claims, against 84 external snapshots and nine Git snapshots. The runner replayed all 84 retained captures, including the recorded redactions, and kept the single optional browser scenario link waiver. [Preparation PR #4352](https://github.com/kube-dojo/kube-dojo.github.io/pull/4352) · [Canonical seed](../../citation-seeds/prerequisites-kubernetes-basics-module-1.5-services.json)

Main's builder reproduced packet SHA-256 `db88da8b5127c1c41987ee71af9dc2e305addcc16f82f002d2f01dba397d8f13` byte for byte. All nine reduced packets shared unpublished Git pin `aa6c82df3e58ff07c213d3fe1ab48687bd21f0c3`. Batch 1 included the whole-page census with SHA-256 `47d78b9cb6e6f2ce571735232c363529b03a0ca196124e2b4a1cddcf278fc70a`. [Source receipt procedure](../source-receipt-procedure.md)

The final editorial reply binds the same page bytes at `023384027cc0b8897326ec066832ed79fc645277` and records 35/40 for the lesson, 22/25 for the lab and 14/14 guidance approvals. Its SHA-256 is `1c4fb2d04cec32a724127940bbe47d44ac43ae94ec763944d768ac899c48a86b`. The guidance editorial record supplied to the receipt builder has SHA-256 `0624724e308edc0dea0ed92f900bd1ebf73e48ac6f848b4ddeef1feb7ad53ccf`. [Preparation record](2026-12-07-kubernetes-basics-module-1.5-source-repair.md)

The main-push lab job ran at the preparation merge and passed eight required blocks, all 42 exercise statements and 18 verification statements. Its proof SHA-256 is `d0b6dd14ac33ad351f9abca1b752604aec7ade989eb8551769211d9618f06462`. The seed draws on external and Git snapshots. Pages served the reviewed lesson with HTTP 200 and all five smoke strings present on the deployed head `36badf268886280e6e26a606c9ce3ab42f303864`. [Main lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47833149360/job/146677009981) · [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47859001065) · [Deployed smoke](2026-12-07-kubernetes-basics-module-1.5-round1-deployed-smoke.json)

## Validated batches

Each accepted reply came from `gemini-4-neon-high` through native AGY, attested by its provider stream. Concurrency stayed at one. Normal admission deferred the first launch of batch 2 before provider execution. The next launch ran on the same pin.

| Batch | Run nonce | Supported | Unsupported | Omissions |
| --- | --- | ---: | ---: | ---: |
| 1 | `21919b33b31a4b689eafe8fcbb1192bf` | 12 | 0 | 1 |
| 2 | `f2924a6a95ad4b2ba0de4a8d1c2d941e` | 10 | 2 | 0 |
| 3 | `36f89b9510b64a46bdc99689bbc8906a` | 12 | 0 | 0 |
| 4 | `3b5187a241154d1aa468daf561232ba4` | 11 | 1 | 0 |
| 5 | `8097f33dc20e4cceaeb85da3337efb6b` | 8 | 4 | 0 |
| 6 | `d27fe524d50b47bd9a4acd98d644e746` | 12 | 0 | 0 |
| 7 | `b74e639f08464453854081251f05ddfb` | 11 | 1 | 0 |
| 8 | `e06773fdc3934f9092468e462cdec4fe` | 12 | 0 | 0 |
| 9 | `42d06451c05f4c16ae461a4470415d6d` | 8 | 0 | 0 |

The combined verdicts have SHA-256 `7bbacde1712d6f317e93cccfc908e215256cb9d16f3c36b9e3f43e3de4bfafaa`. The builder refused receipt creation and left no receipt to pass to `check`. The class census accounts for every negative claim, unsupported premise and omission.

## Finding classes

| Class | Meaning | Claims, premises, and omissions |
| --- | --- | --- |
| Unlabelled operational guidance | The whole-page census found an instruction to check the workload before applying a manifest without an advice label or a seeded claim. | `Omission 1` |
| Service field semantics | The captured sources omit a behavior asserted for a Service field, including selector matching or the client transport. | `KB15-017` |
| Application authorization evidence | The network-policy sources omit the claimed caller restriction at the application layer. | `KB15-023`, `KB15-023.P2`, `KB15-039`, `KB15-039.P2` |
| Docker current-context default | The captured CLI reference omits which context is inspected when the context argument is absent. | `KB15-049` |
| kind kubeconfig context naming | The pinned implementation delegates construction of the context name to an uncaptured function. | `KB15-054` |
| CoreDNS and namespace selection | The captured sources omit a required CoreDNS deployment binding or the precedence of repeated namespace flags. | `KB15-057` |
| Exercise setup and cleanup behavior | Independent candidates omit exercise-specific setup state, interrupted-run output, or conditions for cleanup. | `KB15-058`, `KB15-058.P3`, `KB15-058.I2` |
| Exercise fixture evidence | The captured sources omit an exact property of the exercise fixture that an advice premise relies on. | `KB15-079`, `KB15-079.P4` |

## Verifier findings

### KB15-017, UNSUPPORTED

Service field semantics. Page lines 99–102.

> port, targetPort, and TCP default / UDP and SCTP support are backed by core/v1 types.go, service-v1, and Service docs. However, KB15-017's three candidates do not establish two assertions: (1) selector "Every selector key and value must occur on the Pod. Extra Pod labels are allowed."—they state only that traffic routes to pods with matching label keys and values, omitting AND semantics and extra-label allowance (in Labels and Selectors, not a candidate here); (2) protocol "A UDP listener needs UDP traffic and a UDP-capable client."—no candidate states this UDP client/traffic requirement.

### KB15-023, UNSUPPORTED

Application authorization evidence. Page line 123.

> Line 123 carries "**Lesson advice.**". Declared premises P1, P3, P4 and implied premises I1, I2 are supported, but declared premise P2 is UNSUPPORTED because none of the four candidates establishes application authorization restricting access to intended callers.

### KB15-023.P2, UNSUPPORTED

Application authorization evidence. Page line 123.

> Network Policies docs confirm a supported plugin enforces L3/L4 NetworkPolicy rules, but none of the four captured candidates establishes application authorization restricting access to intended callers.

### KB15-039, UNSUPPORTED

Application authorization evidence. Page line 183.

> Confirmed Lesson advice label at line 183. P1 is supported by Service docs. P2 is UNSUPPORTED because neither captured candidate (service/ or network-policies/) mentions or establishes that application authorization further restricts access.

### KB15-039.P2, UNSUPPORTED

Application authorization evidence. Page line 183.

> Network Policies doc supports restricting traffic with a supported NetworkPolicy plugin, but neither network-policies/ nor service/ establishes that application authorization further restricts access.

### KB15-049, UNSUPPORTED

Docker current-context default. Page lines 240–245.

> Bash constructs, DOCKER_HOST, unix:// socket scheme, and the Endpoints.docker.Host JSON field with --format are supported. However, `docker context inspect --format '{{.Endpoints.docker.Host}}'` omits [CONTEXT] to inspect the currently selected context, and none of the three candidates states what `docker context inspect` inspects when [CONTEXT] is omitted (docker/context/inspect/ shows only `[CONTEXT]` in Usage, says 'Inspects one or more contexts.', and gives only an explicit-name example). Missing evidence for zero-argument current-context selection.

### KB15-054, UNSUPPORTED

kind kubeconfig context naming. Page lines 270–273.

> Bash constructs and kubectl's --kubeconfig, --context, and --namespace flags are supported. However, `--context "kind-$SLAB_CLUSTER"` depends on kind naming its kubeconfig context with a `kind-` prefix. The only kind candidate for KB15-054 (pkg/cluster/internal/kubeconfig/kubeconfig.go) delegates ContextForCluster to `kubeconfig.KINDClusterKey(kindClusterName)` in an uncaptured internal package and never documents the `kind-` prefix. Missing evidence for the `kind-<cluster>` context name.

### KB15-057, UNSUPPORTED

CoreDNS and namespace selection. Page lines 281–282.

> `kubectl create namespace NAME`, `kubectl rollout status (TYPE NAME | TYPE/NAME)`, `--timeout`, and `--namespace` are supported. However, `deployment/coredns` in `kube-system` is not established: kubeadm's dns/manifests.go sets CoreDNSDeployment `metadata.name` to template placeholder `{{ .DeploymentName }}` and never defines its value as `coredns` (only container, ConfigMap, and ServiceAccount are named `coredns`). Candidates also do not establish that kind uses kubeadm's CoreDNS manifest or that repeating `--namespace kube-system` after `slab`'s `--namespace service-lab` overrides it.

### KB15-058, UNSUPPORTED

Exercise setup and cleanup behavior. Page line 287.

> Line 287 carries `**Lesson advice.**` before sentences 2-3 (sentence 1 is a check instruction whose factual premises are checked in P1 and I1). P1, P2, and I1 are SUPPORTED, but P3 and I2 are UNSUPPORTED: no captured source outside the reviewed page establishes that setup records a Docker node container ID after cluster creation, prints cluster/workspace names beforehand, leaves resources on abort, or refuses cleanup deletion without that ID. Unresolved premises block acceptance.

### KB15-058.P3, UNSUPPORTED

Exercise setup and cleanup behavior. Page line 287.

> The reviewed page is ineligible for guidance premises. The only Git note (git-object://8e60a6e7b1cc7844b7ba0e489d23f97057046e74, ED-03) says only 'Check Docker context, daemon and node identity... Record enough state for same-shell cleanup and fresh setup.' It never states that setup records a Docker node container ID after cluster creation or that cleanup refuses deletion without it; upstream candidates do not describe this lesson's scripts.

### KB15-058.I2, UNSUPPORTED

Exercise setup and cleanup behavior. Page line 287.

> No captured source outside the reviewed page states what names setup prints before recording the node ID or what resources remain if setup aborts before that step; createcluster.go also shows `--retain` defaults to false on cluster creation failure.

### KB15-079, UNSUPPORTED

Exercise fixture evidence. Page line 459.

> Line 459 labels the advice '**Lesson advice.**'. P1, P2, P3, and implied I1 (type NodePort) are supported, but declared premise P4 is UNSUPPORTED: git-object://8e60a6e7b1cc7844b7ba0e489d23f97057046e74 states only that the named-port fixture maps TCP Service port 8080 to port 80 on nginx Pods and Task 2 uses a declarative named-port Service, without stating ClusterIP for Task 2, selector app=web, or target port name http; the other four candidates are upstream Kubernetes docs/code.

### KB15-079.P4, UNSUPPORTED

Exercise fixture evidence. Page line 459.

> No captured candidate establishes ClusterIP for the Task 2 fixture, selector app=web, or named target http. git-object://8e60a6e7b1cc7844b7ba0e489d23f97057046e74 states only that the named-port fixture maps TCP Service port 8080 to port 80 on nginx Pods and Task 2 uses a declarative named-port Service (ClusterIP appears only for the browser scenario), omitting app=web and port name http. Upstream docs/code do not describe the exercise fixture, and the lesson page is ineligible as guidance-premise evidence.

### Omission 1, OMISSION

Unlabelled operational guidance.

> Line 95: "Check each field against the workload before applying the manifest." — Unlabelled operational pre-apply advice in '## Creating Services' (introducing the general Service-field table at lines 97-102) with no '**Lesson advice.**' label and no seed claim covering line 95.
