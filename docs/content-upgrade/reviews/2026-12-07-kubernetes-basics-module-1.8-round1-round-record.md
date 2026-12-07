# Kubernetes Basics 1.8 YAML for Kubernetes source verification round 1

The source receipt builder refused a receipt with `claim_verdict`. Gemini 4 Neon High supported 109 of 127 claims. It found 18 unsupported claims and four unsupported guidance premises. The whole-page census found zero omissions. The round had zero contradictions, unreadable judgments or verdict flips. [Combined verdicts](2026-12-07-kubernetes-basics-module-1.8-round1-source-verdicts.json)

## Inputs and checks

The reviewed English page has Git blob `9e8ee7487b0606d671a364e25a357e9c198b9a13` and SHA-256 `6e6d698cbb81470473f56fa705757bd271686652ceb2164584684220626a73b6` at merge `71bfab9e34c2185db66ead119b827a92b512fa98`. The seed SHA-256 is `0bc207ec6c0b788d2dba13c75fb7030c8f2e228e16c246818fd40401e732baf1`. Its 127 claims include 15 labelled guidance claims and cite 65 distinct snapshots. The runner replayed all 59 retained external captures with both redactions re-derived using the pinned scanner. [Preparation PR #4366](https://github.com/kube-dojo/kube-dojo.github.io/pull/4366) · [Canonical seed](../../citation-seeds/prerequisites-kubernetes-basics-module-1.8-yaml-kubernetes.json)

The main builder reproduced packet SHA-256 `5db7af3419cd5cea086caf5dbad102784de264b75280424fab9a74257d98e3ab` byte for byte. It admitted the inventory with zero literal or link gaps and zero waivers. All 11 reduced packets share unpublished pin `52036ed784f7446c298b3d63817edc02c081c53e`. Batch 1 carried the full lesson and the remaining 115 census entries. Its packet SHA-256 is `805ff64561dfb415f77a07cff1c97aad2484cd574193e3143ae2ba159183f84c`. [Source receipt procedure](../source-receipt-procedure.md)

The final editorial review returned `APPROVE_WITH_NITS` on head `415392eb7b606f1d71c6ce6bddd0c1d140e49b53`. It bound the same page bytes and scored the lesson 35/40 and the lab 22/25. The reviewer approved all 15 guidance claims. The retained editorial export has SHA-256 `dd39445e1ce23501d9bd7c9c3703bb646f3ed8d5f02c4855b9ad7a76c9060d6a`. The guidance editorial record has SHA-256 `3d99c707b79a6581cd188490f46b5797bf5f41daae9f3756bc29121ac1bce3c8`. [Preparation record](2026-12-07-kubernetes-basics-module-1.8-source-repair.md) · [Editorial disposition](https://github.com/kube-dojo/kube-dojo.github.io/pull/4366)

The main-push lab artifact bound the page digest and proof SHA-256 `e166833581e57dac8bb73fee506d341dc4b86955ecb7666ec2cca05226f54e19` to the preparation merge. It recorded eight passing required blocks, 32 exercise statements, nine verification statements and four expected rejections. The source seed uses external and Git snapshots. Pages served the reviewed lesson with HTTP 200 and passed all five checks on the preparation merge. [Main lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47867431475/job/146797439549) · [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47867431111) · [Deployed smoke](2026-12-07-kubernetes-basics-module-1.8-round1-deployed-smoke.json)

## Validated batches

Each selected reply came from `gemini-4-neon-high` on native AGY, attested by its provider stream. Concurrency stayed at one. The runner validated each accepted packet binding and literal source quote before counting it.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | ---: | ---: | ---: | ---: |
| 1 | `ef6f16e7c570490084cf1236d5b9197d` | 12 | 0 | 0 | 0 |
| 2 | `68e57efb51df417b8253c260503bf959` | 11 | 1 | 0 | 0 |
| 3 | `9f4791bea013495fa934c7bde3a782b8` | 11 | 1 | 0 | 0 |
| 4 | `2508f26f0a0343ce9dfbbb2c67743b6d` | 11 | 1 | 0 | 0 |
| 5 | `c76deaf17d9943f59981d015ff375e8f` | 10 | 2 | 0 | 0 |
| 6 | `41259cf1035a4c0490d6cd5086279e87` | 9 | 3 | 0 | 0 |
| 7 | `a5362b88303b415bbc32357f226173f1` | 11 | 1 | 0 | 0 |
| 8 | `35d4df6f4388454ca02f121cefa26124` | 10 | 2 | 0 | 0 |
| 9 | `c6192a419e344b2193a75b5bbf52eba9` | 8 | 4 | 0 | 0 |
| 10 | `04966e983ea64aaab1de858b1bb401ad` | 9 | 3 | 0 | 0 |
| 11 | `e810df591d80483f8debdccd704e06fe` | 7 | 0 | 0 | 0 |

The combined verdicts have SHA-256 `62cdc5ebc650cf93e93371ae0c59b2b612f02056bb876738180d82ad04dbbffa`.

## Finding classes

| Class | Meaning | Claims, premises, and omissions |
| --- | --- | --- |
| Core API group membership | The selected captures do not name a resource as a member of the core API group. | `KB18-024` |
| Custom resource schema publication | The captures establish schema definition and validation without establishing publication by the cluster. | `KB18-034` |
| Missing ConfigMap lifecycle | The captures leave Deployment acceptance and eventual Pod startup with a missing required ConfigMap unresolved. | `KB18-047`, `KB18-062` |
| Admission policy diagnostics | The captures do not establish that an admission rejection can identify a cluster policy. | `KB18-049` |
| YAML error location | The captures describe error reporting without establishing that the parser reports a location. | `KB18-055` |
| Lab shell state evidence | Independent sources omit the lab-specific reliance on shared shell variables between setup and cleanup. | `KB18-066`, `KB18-066-P2` |
| kind kubeconfig context naming | The selected captures do not establish the kind- prefix used for the kubeconfig context. | `KB18-069` |
| Lab node and container identity | The captures omit the kind control-plane container name and the Docker container identifier field or format. | `KB18-074` |
| Dry-run evidence for exercise manifests | The selected captures omit relevant validation behavior or a run-bound observation for the specific manifests. | `KB18-089`, `KB18-093` |
| Client dry-run and diff evidence | The captures omit client dry-run non-persistence or proof of the exact diff output. | `KB18-101`, `KB18-105` |
| Lab cleanup and recovery evidence | Independent sources omit the lab-specific shell state, identity checks or printed names used for recovery. | `KB18-106`, `KB18-106-P1`, `KB18-106-P2`, `KB18-106.I1` |
| Cleanup command behavior | The captures omit kind and Docker identity details or shell filtering and deletion utility behavior used in cleanup. | `KB18-108`, `KB18-109` |
| Cleanup output observation | The seed has no eligible run-bound stdout candidate for the expected cleanup line. | `KB18-110` |
| Exercise checklist tool evidence | The checklist combines tool behavior without captured evidence for explain, client dry run or diff. | `KB18-114` |

## Verifier findings

### KB18-024, UNSUPPORTED

Core API group membership. Page line 110.

> The candidates support apiVersion as group/version (api-concepts), apps/v1 as group apps version v1 (kubernetes-api, deployment-v1), and Pods and Services in the Core group using v1 (pod-v1, service-v1). However, none of the six candidates explicitly establishes that ConfigMaps belong to the core API group: concepts/configuration/configmap/ and api-concepts show ConfigMap examples with apiVersion: v1 without naming its group, and api-concepts only states that core resources omit the GROUP segment in Resource URIs rather than stating ConfigMap is a core resource. Without a candidate such as the ConfigMap API reference or core/v1/types.go, core-group membership for ConfigMaps is unsupported.

### KB18-034, UNSUPPORTED

Custom resource schema publication. Page line 147.

> Although kubectl_explain and plaintext.tmpl support that --recursive lists field names and types (lines 148-161, 183, 211-216) and a specific field lookup includes its description (lines 75-85, 104-105), none of the four candidate sources for KB18-034 states that a cluster can publish OpenAPI schemas for custom resources. kubectl_explain and plaintext.tmpl do not mention custom resources; custom-resource-definition-versioning only shows defining openAPIV3Schema in CRD manifests for validation/pruning; api-concepts only mentions a CRD's OpenAPI schema in passing for server-side field validation/pruning (lines 948-950), not schema publication.

### KB18-047, UNSUPPORTED

Missing ConfigMap lifecycle. Page line 233.

> visitor.go, apply.go, controller docs, and configure-pod-configmap support sequential per-object apply, asynchronous controller reconciliation, and that referencing a missing non-optional ConfigMap means 'the Pod won't start'. However, none of the four candidates proves that a Deployment can be accepted by the API server before its ConfigMap exists (configure-pod-configmap never mentions Deployments and opens Restrictions with 'You must create the ConfigMap object before you reference it in a Pod specification', and controller docs only note Deployments create Pods), nor do they attest that a blocked Pod starts once the missing required ConfigMap becomes available.

### KB18-049, UNSUPPORTED

Admission policy diagnostics. Page line 239.

> Candidates support YAML syntax errors (decoder.go), RESTMapper kind/version mismatch (errors.go), field validation errors (api-concepts), and inspecting Pod/controller state and events (debug-pods). None supports 'An admission rejection can identify a cluster policy': api-concepts only notes admission controllers run during dry-run and fail on unsupported side effects, and debug-pods only advises validating-webhook authors not to block finalizers on UPDATE.

### KB18-055, UNSUPPORTED

YAML error location. Page line 256.

> YAML 1.2.2 supports multi-line flow scalars and delimited flow sequences, but neither candidate supports 'The parser reports where it detected a problem': YAML 1.2.2 Section 3.3.1 only states a processor 'must provide a mechanism for reporting such errors' without specifying detection-location reporting, and decoder.go merely wraps sigs.k8s.io/yaml errors in YAMLSyntaxError.

### KB18-062, UNSUPPORTED

Missing ConfigMap lifecycle. Page line 290.

> The second sentence is supported by configure-pod-configmap ('If you reference a ConfigMap that doesn't exist\nand you don't mark the reference as optional, the Pod won't start.'). However, no candidate source proves the first sentence that a Deployment can be accepted by the API server before the referenced ConfigMap exists: configure-pod-configmap never mentions Deployment, controller/ discusses control loops without API acceptance or ConfigMaps, and apps/v1/types.go defines only Go struct types without validation or admission logic.

### KB18-066, UNSUPPORTED

Lab shell state evidence. Page line 306.

> Line 306 is explicitly labeled lesson advice, but declared premise KB18-066-P2 lacks non-page evidence establishing that this lesson's setup and cleanup functions depend on shared shell variables.

### KB18-066-P2, UNSUPPORTED

Lab shell state evidence. Page line 306.

> Guidance premises require captured evidence outside the reviewed page. Non-page candidates prove only general Bash function scoping (bash.1.html) and that lab_proof.py runs blocks in one shell (lab-pilot.yml), not that this lesson's setup and cleanup functions depend on shared shell variables.

### KB18-069, UNSUPPORTED

kind kubeconfig context naming. Page lines 321–324.

> While kubectl and kubeconfig docs verify --kubeconfig, --context, and --namespace flags, yaml_lab hardcodes --context "kind-$YAML_CLUSTER". None of KB18-069's candidate sources documents kind or proves that kind create cluster --name "$YAML_CLUSTER" creates a kubeconfig context prefixed with kind- (reviewed-page bytes cannot prove external kind tool semantics).

### KB18-074, UNSUPPORTED

Lab node and container identity. Page lines 348–353.

> Although kubectl version.go and create_namespace.go support 'Server Version: v1.37.0' and 'kubectl create namespace yaml-lab', two material external assertions lack candidate support: (1) kind's constants.go defines only label keys ('io.x-k8s.kind.cluster' and 'io.x-k8s.kind.role') and does not evidence the '<cluster>-control-plane' container name; (2) docker inspect reference documents --type container and --format templates, but never documents the '.Id' field or 64-hex-character container ID format ('^[0-9a-f]{64}$').

### KB18-089, UNSUPPORTED

Dry-run evidence for exercise manifests. Page line 450.

> Multiple execution and client-preview subassertions lack support in the admitted candidates. First, for 'The client preview can still print a dry-run result for that mapping', apply.go passes `o.Validator` to `o.Builder.Unstructured().Schema(o.Validator)` (lines 469-471) before client dry-run printing, and factory_client_access.go wraps `validation.NewSchemaValidation(f)` in `validation.NewParamVerifyingSchema(schema, fallback, string(validationDirective))` (lines 146-179) without including `ParamVerifyingSchema`'s implementation (to show client-side schema validation is skipped when server-side `fieldValidation` is supported) or the default `--validate` value (`kubectl_apply` is absent). Second, 'Removing the quotes from `replicas` allows the Deployment dry run to pass' and 'The server rejects the shape until the hyphen is restored' assert specific server dry-run outcomes for the exercise Deployment without an admitted `lab_run` observation or API server dry-run documentation (`api-concepts` is absent).

### KB18-093, UNSUPPORTED

Dry-run evidence for exercise manifests. Page line 484.

> 'Expect both objects to pass the dry run' predicts the execution outcome of `yaml_check` (`kubectl apply --dry-run=server --validate=strict -f "$YAML_FILE"`) for both the Deployment and Service documents in Task 3. No `lab_run` observation is admitted in this packet, and KB18-093's candidate sources omit any Deployment schema source (`deployment-v1` or `apps/v1/types.go`) needed to validate the Deployment object itself. In addition, while `service/` notes the Service controller continuously scans for matching Pods to update EndpointSlices and `api-concepts/` describes dry-run stages, none of the candidates explicitly states that Service API validation accepts an unmatched selector or proves both exercise objects pass server dry run.

### KB18-101, UNSUPPORTED

Client dry-run and diff evidence. Page lines 565–568.

> kubectl_diff/ and diff.go confirm diff compares live and would-be applied state and exits 1 for differences, and api-concepts/ confirms server-side ?dryRun=All requests are not persisted, but none of this claim's external candidates documents kubectl apply --dry-run=client. Because the task instructs running client dry run and diff (and Task 2 also ran client dry run), the candidates do not establish that client dry run leaves all application objects absent before diff runs.

### KB18-105, UNSUPPORTED

Client dry-run and diff evidence. Page line 582.

> Two gaps remain in the captured candidates: (1) kubectl_diff/ and diff.go state diff runs with -u -N on YAML output and exits 1 for differences, but no captured candidate documents unified-diff + addition-line prefixing (diff(1) is absent) and no lab_run stdout capture is admitted to verify literal +kind: ConfigMap output; (2) saying the previews left the namespace without these objects covers Task 5's apply --dry-run=client, yet neither kubectl_apply/ nor apply.go is among this claim's candidates (api-concepts/ covers only server-side ?dryRun=All).

### KB18-106, UNSUPPORTED

Lab cleanup and recovery evidence. Page line 588.

> Explicitly labeled lesson advice at line 588, but both declared premises and the implied premise about printed names rely on the reviewed page itself rather than captured non-page sources, leaving them unverified under the guidance policy.

### KB18-106-P1, UNSUPPORTED

Lab cleanup and recovery evidence. Page line 588.

> That yaml_cleanup depends on shell variables and helper functions defined by yaml_setup (YAML_DIR, YAML_CLUSTER, YAML_DOCKER_ID, YAML_NODE) is shown only on the reviewed page itself, which cannot serve as evidence for a guidance premise; bash(1) documents general shell variable scope, not what this lesson's cleanup function requires.

### KB18-106-P2, UNSUPPORTED

Lab cleanup and recovery evidence. Page line 588.

> The daemon and node identity checks exist only in yaml_cleanup on the reviewed page (ineligible for guidance premises). Captured non-page Docker docs do not establish cleanup checks, and docker/inspect/ does not document a container .Id field.

### KB18-106.I1, UNSUPPORTED

Lab cleanup and recovery evidence. Page line 588.

> Implied by instructing learners to retain the printed cluster and workspace names, but this printing occurs only on line 339 of the reviewed page with no captured non-page source.

### KB18-108, UNSUPPORTED

Cleanup command behavior. Page lines 600–611.

> While clusters.go and deletecluster.go support kind get clusters and kind delete cluster --name --kubeconfig, and docker/inspect/ documents --type container and --format, multiple material elements lack captured external support: (1) neither kind source documents KIND_EXPERIMENTAL_PROVIDER=docker (both delegate to runtime.GetDefault); (2) docker/inspect/ does not document a container .Id template field and no external candidate documents kind's <cluster>-control-plane container naming; (3) neither grep (-Fxq) nor bash(1) (here-strings, conditionals, command substitution) is among this claim's candidate sources.

### KB18-109, UNSUPPORTED

Cleanup command behavior. Page lines 612–622.

> bash.1.html covers for/if/[[ -e ]]/return/printf/unset/functions, the reviewed page defines the listed paths and YAML_* variables, and mktemp.c only covers mktemp creation. Neither bash.1.html nor mktemp.c documents the external utilities `rm --` (line 614) or `rmdir --` (line 617) or their removal/option-terminator semantics; invoking `yaml_cleanup` (line 622) also executes earlier docker/kind/grep steps outside this claim's candidates.

### KB18-110, UNSUPPORTED

Cleanup output observation. Page line 625.

> Predicting observed stdout `Lab cluster and workspace absent` from running `yaml_cleanup` requires lab execution evidence (`lab_run`), which is not admitted in this packet. The reviewed page cannot prove actual execution, and kind's deletecluster.go only documents `kind delete cluster` (logging `Deleting cluster %q ...`), not the docker/kind-get/grep/rm/rmdir/printf sequence needed to reach line 618.

### KB18-114, UNSUPPORTED

Exercise checklist tool evidence. Page lines 642–645.

> Although the reviewed page and its author repair note confirm these checklist items mirror Tasks 1-5 and Cleanup, the checklist asserts external tool semantics that lack upstream candidate sources here: `kubectl explain` has no captured upstream candidate in this claim (citing the reviewed page is circular), and `api-concepts/` only covers server-side dry-run non-persistence and server-side field validation, not client-side validation/dry-run (`kubectl apply --dry-run=client`) or `kubectl diff` leaving objects absent.
