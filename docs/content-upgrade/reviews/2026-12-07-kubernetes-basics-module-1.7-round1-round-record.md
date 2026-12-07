# Kubernetes Basics 1.7 source verification round 1

Gemini 4 Neon High supported 134 of 154 claims for **Namespaces and Labels** across 13 validated batches. It rated 17 unsupported and three contradicted, with no unreadable claims. Two guidance premises were unsupported. The whole-page census found one material omission, and the source receipt builder refused with `material_omissions`. [Combined verdicts](2026-12-07-kubernetes-basics-module-1.7-round1-source-verdicts.json)

## Frozen inputs

The English page has Git blob `53cc63657319d6e9f4a7aa17fef6b84088d14e34` and SHA-256 `e399f27aaa7864ffb2d7c5de1ec51a7451951d20dc1976edf62999af706b4d35` at repair merge `4e88cd23c54ce68369d1584549c8929ad0aaeb6c`. [Repair PR #4362](https://github.com/kube-dojo/kube-dojo.github.io/pull/4362) · [Preparation and editorial record](2026-12-07-kubernetes-basics-module-1.7-source-repair.md)

The canonical seed has SHA-256 `cf780738dc2a82300b01fe541e4c21b7c7cd146b0763cff0b654e39aa706bee2` and covers 154 claims, including 13 author-guidance claims, with 109 candidate snapshots. The runner replayed all 101 retained upstream captures and re-derived the redactions on two sources. Main's builder reproduced packet SHA-256 `b6c7a55cd4772b9349a09d5aaae126b2e992bd5e0c74d368b6541ccc91343f5c`. The reduced packets shared unpublished pin `5751dfca8b50b31887e4fc023646df7ad706fb9f`. [Canonical seed](../../citation-seeds/prerequisites-kubernetes-basics-module-1.7-namespaces-labels.json) · [Source receipt procedure](../source-receipt-procedure.md)

## Validated batches

Every counted reply used `gemini-4-neon-high` through native AGY, attested by the provider stream. Concurrency peaked at 2. Launches ran one at a time after the one-minute load exceeded 16. Two slots resumed after load receded. Batch 12 used a fresh attempt after the first stopped before verifier execution during a GitHub rate limit. Batch 1 checked the full 667-line page for omissions. This initial round had no prior verdict set or flips.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Unreadable | Omissions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `ad0b9da0819642d1a95d80a68ab7f7df` | 10 | 2 | 0 | 0 | 1 |
| 2 | `07cc66c463174e19a89a9c16eab1c67d` | 10 | 2 | 0 | 0 | 0 |
| 3 | `3097474f5f6842e289f3785a6eb083bb` | 10 | 1 | 1 | 0 | 0 |
| 4 | `948133ab8f8049fd84eb3c814340efa0` | 12 | 0 | 0 | 0 | 0 |
| 5 | `bea9d9fbd39248b380b46561c135c02d` | 9 | 1 | 2 | 0 | 0 |
| 6 | `71291f17e6f344b5a8cc25888eb31d63` | 12 | 0 | 0 | 0 | 0 |
| 7 | `e44e5924d07149a39aaa16a7374f2bd5` | 9 | 3 | 0 | 0 | 0 |
| 8 | `798b6b3df16649a0b556338bc7b1f586` | 12 | 0 | 0 | 0 | 0 |
| 9 | `576734cd3b9848fa9cd80ce32bf8a0ce` | 9 | 3 | 0 | 0 | 0 |
| 10 | `5e94d1735db347f1a8dfac0e745b855e` | 11 | 1 | 0 | 0 | 0 |
| 11 | `0f9989b67cfa4e4099e81fab59fc0c6d` | 10 | 2 | 0 | 0 | 0 |
| 12 | `874399f81c54416c8d0c6a1cc4663ceb` | 10 | 2 | 0 | 0 | 0 |
| 13 | `dcf126aefa78469a864e80ece9e4aac4` | 10 | 0 | 0 | 0 | 0 |

The combined verdicts have SHA-256 `0e8b0cac184015dc6bb119b5661c5439242df8bfbf5b94cd8dcb40649e731141`. The builder produced no receipt to pass to `check`. The round retained the guidance editorial record for all 13 approved guidance IDs on these page bytes. The source verifier independently judged each premise.

## Finding classes

| Class | Meaning | Claims, premises, and omissions |
| --- | --- | --- |
| Placement across namespaces | The candidate sources omit whether workloads from separate namespaces may share a node. | KB17-C008 |
| Namespace selection precedence | The candidate sources omit the namespace fallback, optional context namespace, or precedence of an explicit namespace flag. | KB17-C010 |
| Unlisted policy interpretation | The census found a material instruction for interpreting the lab's policy output that was missing from the frozen claim inventory. | O1 |
| CLI output shape | The captured command or API reference omits an output form or literal value claimed by the lesson. | KB17-C013, KB17-C075 |
| Service selector scope | The candidates explain matching by label or Service scope without establishing the namespace boundary for selected Pods. | KB17-C016, KB17-C030 |
| CLI selector syntax | The lesson applies the structured selector's nonempty value requirement to CLI syntax even though the CLI parser handles empty parentheses. | KB17-C026 |
| Scheduling failure evidence | The troubleshooting sources do not tie Pod Events to scheduling failures. | KB17-G004, KB17-G004.P3 |
| Events for multiple objects | The command omits the option needed to show Events when multiple ReplicaSets match. | KB17-C049, KB17-C050 |
| Lab cluster identity and version | The sources omit kind's container and context naming rules, Docker ID format, or the server version observed in this exercise. | KB17-C071, KB17-C121 |
| Cleanup premise evidence | The advice cites behavior of the authored cleanup function or a naming rule absent from the external candidates. | KB17-G009, KB17-G009.P2 |
| Template and shell syntax | The candidate set omits the inline Go-template output form, template expressions, required field layout, or Bash syntax used by the command. | KB17-C090, KB17-C091 |
| Observed lab output | The candidates do not contain the exact eligible hosted observation or other evidence establishing the example's stated output. | KB17-C096, KB17-C102, KB17-C111, KB17-C117, KB17-C124 |

## Verifier findings

### KB17-C008, UNSUPPORTED

Placement across namespaces. Page line 38.

> Four of the five sentences are supported by the candidates (distinct namespaced objects in namespaces/, default allow-all pod traffic and plugin-dependent NetworkPolicy enforcement in services-networking/ and network-policies/, and RBAC API authorization in rbac/), but none of the four candidate snapshots establishes the behavioral placement claim 'The Pods can still run on the same node' across namespaces; namespaces/ only states that Node objects themselves are cluster-scoped ('not in any namespace'), and services-networking/ only states that all pods can communicate whether on the same node or on different nodes.

### KB17-C010, UNSUPPORTED

Namespace selection precedence. Page line 42.

> None of the four candidate snapshots (namespaces/, organize-cluster-access-kubeconfig/, configure-access-multiple-clusters/, kubectl_get/) establishes that a kubeconfig context without a namespace defaults to default, that the namespace field in a context is optional, or the explicit flag-over-context precedence rule for --namespace/-n; organize-cluster-access-kubeconfig/ defines precedence chains only for --context, --user, --cluster, and cluster/user fields, while configure-access-multiple-clusters/ explicitly sets --namespace=default on its example context.

### KB17-C013, UNSUPPORTED

CLI output shape. Page line 49.

> kubectl_api-resources confirms --namespaced=false, --namespaced=true, and -o name as an output option; namespaces states Nodes and namespace resources are not in a namespace; core/v1/types.go marks Node and Namespace +genclient:nonNamespaced. No captured candidate defines kubectl api-resources -o name output formatting or shows that it lists the literal names `nodes` and `namespaces`.

### KB17-C016, UNSUPPORTED

Service selector scope. Page line 66.

> Captured candidates support labels on metadata, selectors matching by labels, Deployment Pod templates with labels, ReplicaSet selectors identifying Pods, Service selectors producing endpoints, and controllers creating Pods from the template. However, no candidate states that a Service with a selector matches Pods only in its own namespace (service/ only cites selectorless Services for pointing to another namespace, and service-v1/ only shows Service is a namespaced API object).

### KB17-C026, CONTRADICTED

CLI selector syntax. Page line 96.

> Equality (`=`/`==`), comma-AND, lack of a general cross-key OR, and both example explanations are supported by Labels and Selectors. However, in this CLI selector context (lowercase `in`/`notin` under the CLI selector table and above `kubectl get -l` examples), "Set lists for `in` and `notin` must be nonempty" is contradicted by labels/selector.go: `Parse` explicitly gives `"x in (foo,,baz),y,z notin ()"` as valid syntax, and `parseValues()` handles empty parentheses `()` (`case ClosedParToken`) by returning `sets.NewString("")` (a one-element set containing the empty-string value). `NewRequirement`'s `len(vals) == 0` check applies to the Go slice / `matchExpressions` array, not to forbidding `()` in CLI selector syntax.

### KB17-C030, UNSUPPORTED

Service selector scope. Page line 112.

> Labels and Selectors supports that a Service selector is an equality-based map where all listed pairs must match, and Service / Service v1 support mapping Service `port` to backend `targetPort`. However, no captured candidate establishes "in the Service's namespace" (that a Service selector restricts Pod matching to the Service's own namespace): Service says it targets "any Pod with the app.kubernetes.io/name: MyApp label" and scans "for Pods that match its selector" (its "Services without selectors" example refers to pointing to another Service in a different Namespace, not restricting Pod selectors); Service v1 states only "Route service traffic to pods with label keys and values matching this selector" and shows namespaced REST paths; Labels and Selectors states only "The set of pods that a service targets is defined with a label selector."

### KB17-G004, UNSUPPORTED

Scheduling failure evidence. Page line 197.

> Explicitly labelled as lesson advice on line 197. Declared premises P1-P2 and implicit premises P4-P5 are supported, but declared premise P3 is UNSUPPORTED because none of the six candidate sources state that Pod Events record scheduling failures.

### KB17-G004.P3, UNSUPPORTED

Scheduling failure evidence. Page line 197.

> None of the six candidate sources state that Pod Events record scheduling failures. pod-lifecycle mentions Pod events only under CrashLoopBackOff troubleshooting (configuration or resource issues), and kubectl_describe notes only generally that describe displays related events.

### KB17-C049, CONTRADICTED

Events for multiple objects. Page line 199.

> In page context this refers to line 202 (`kubectl describe replicaset -n team-backend -l app.kubernetes.io/name=payment-processor`), which omits `--show-events=true`. The v1.37 kubectl describe reference states `--show-events` defaults to false for multiple objects and prefix matching, and describe.go queries ReplicaSet Events only when `describerSettings.ShowEvents` is true, so matching multiple ReplicaSets does not show Events.

### KB17-C050, CONTRADICTED

Events for multiple objects. Page line 202.

> While the base `kubectl describe TYPE -n ... -l ...` syntax is valid, in page context (line 199) this command is given to show Events in the description of matching ReplicaSets. Because it omits `--show-events=true`, it is contradicted by the v1.37 kubectl describe reference (`--show-events` defaults to false for multiple objects and prefix matching) and describe.go (Events are fetched only when `describerSettings.ShowEvents` is true).

### KB17-C071, UNSUPPORTED

Lab cluster identity and version. Page lines 303–306.

> Three material parts lack support in KB17-C071's candidates: (1) none of its candidates (nor any snapshot in the packet) establishes that kind names the control-plane Docker container "$NS_CLUSTER-control-plane" for a custom --name cluster; (2) neither docker inspect docs nor moby container.go specifies that container IDs always match ^[0-9a-f]{64}$ (container.go only declares ID string `json:"Id"` and docker inspect shows one example); and (3) while kubectl version.go prints "Server Version: %s\n", none of KB17-C071's candidates establishes that the kind cluster uses context kind-$NS_CLUSTER or reports Server Version: v1.37.0.

### KB17-G009, UNSUPPORTED

Cleanup premise evidence. Page line 317.

> Line 317 explicitly marks the sentence with "**Lesson advice.**". Premise P1 is supported by kind and Docker inspect sources, but declared premise P2 is UNSUPPORTED because it describes the lesson's authored ns_cleanup script rather than a fact established by any captured external candidate.

### KB17-G009.P2, UNSUPPORTED

Cleanup premise evidence. Page line 317.

> This premise asserts the behavior of the lesson's own ns_cleanup function (lines 608-613). None of KB17-G009's six external candidate snapshots describes ns_cleanup, the reviewed page cannot serve as external guidance-premise evidence, and none establishes that a custom-named kind cluster's container is named "$NS_CLUSTER-control-plane".

### KB17-C075, UNSUPPORTED

CLI output shape. Page line 328.

> The four candidate snapshots establish that namespace resources are non-namespaced, that kubectl api-resources accepts --namespaced=false and -o name, that Kubernetes sets the immutable label kubernetes.io/metadata.name to the namespace name, and that kubectl get --show-labels shows labels in the last column. However, none of KB17-C075's four candidates documents what kubectl api-resources -o name prints or establishes the exact output token `namespaces`, nor do they establish the literal `--show-labels` rendering `kubernetes.io/metadata.name=namespace-lab`.

### KB17-C090, UNSUPPORTED

Template and shell syntax. Page line 477.

> KB17-C090's candidates establish kubectl get -l with comma-AND selectors, List.items/ObjectMeta.name, and Bash $(...) with &&, but none of its candidates documents the inline -o go-template='<template>' form (kubectl_get only documents -o=go-template paired with --template; kubectl/#output-options omits go-template; kubectl/jsonpath documents JSONPath rather than Go templates) or Go text/template's {{range .items}}...{{"\n"}}{{end}} syntax on kubectl get pods (debug-service is not in KB17-C090's candidates).

### KB17-C091, UNSUPPORTED

Template and shell syntax. Page lines 443–446.

> KB17-C091's candidates establish kubectl get endpointslices -l kubernetes.io/service-name=..., --request-timeout=5s, -o go-template='{{range .items}}...', and EndpointSliceList.items / EndpointSlice.endpoints / Endpoint.conditions.ready / Endpoint.addresses / Endpoint.targetRef (*v1.ObjectReference). However, none of KB17-C091's candidates defines v1.ObjectReference's .name JSON field for .targetRef.name (core/v1/types.go is omitted from its candidates), documents Go text/template's 'if and' built-in conditional semantics, or documents Bash function definition syntax (bash(1) is omitted from its candidates).

### KB17-C096, UNSUPPORTED

Observed lab output. Page line 482.

> Upstream candidates support that multiple EndpointSlices can exist for one Service (discovery/v1/types.go, endpoint-slices) and that kubectl get endpointslices prints a table (kubectl_get, debug-service). However, the claim asserts concrete observed output for running the repaired Task 3 block ('Expect `Ready endpoints match` and three stable Pod names, followed by the table of slices') and the runtime behavior of the lesson's helpers. No candidate snapshot provides execution output or a hosted final run proof for the repaired lab; git-object://177caaffca10a739e171943e5821609df6cb5014 records only a failed baseline ('No workload block ran'), a proof specification calling for a hosted final run, and a synthetic-fixture summary, which does not establish observed output.

### KB17-C102, UNSUPPORTED

Observed lab output. Page line 529.

> No post-repair execution output is captured in the packet: git-object://177caaffca10a739e171943e5821609df6cb5014 records only the failed baseline run (5/27 statements; no workload block ran), describes the intended synthetic fixture, and specifies a hosted final run without including one. Even from the captured upstream candidates alone, no source establishes that the EndpointSlice controller populates endpoint.targetRef.name with Pod names (endpoint-slices/ never mentions targetRef, and discovery/v1/types.go defines TargetRef only as an optional *v1.ObjectReference) or sets a non-nil endpoint.conditions.ready=true (discovery/v1/types.go documents Ready *bool as optional where nil means true, whereas the page's ns_ready_endpoints Go template requires a truthy non-nil .conditions.ready to print Pod names and trigger 'Ready endpoints match'), nor that the pinned nginx:1.30.8 Pod passes its HTTP '/' port 80 readiness probe.

### KB17-C111, UNSUPPORTED

Observed lab output. Page line 562.

> Observed-output claim for Task 5 (`Build annotation: checkout-canary`, annotation check confirmation, and single-row table for `web-v2-canary` with `canary` in the release column), but no hosted execution proof or observed output of the repaired lab is captured in the packet. `git-object://177caaffca10a739e171943e5821609df6cb5014` is only the source-repair planning doc recording a failed baseline run where no workload block ran, and candidate sources also omit `kubectl label`, `kubectl annotate`, and `kubectl` JSONPath references.

### KB17-C117, UNSUPPORTED

Observed lab output. Page line 585.

> RFC 7396 supports removing a JSON key with `null` while leaving sibling keys intact, and Kubernetes docs support EndpointSlice reconciliation and UID immutability, but the claim also asserts the observed lab transition from three stable Pods back to four including the canary and the expected output `Service UID unchanged`. No hosted execution proof or observed output of the repaired stretch block is in the packet (`git-object://177caaffca10a739e171943e5821609df6cb5014` is only the source-repair planning doc recording a failed baseline run where no workload block ran).

### KB17-C121, UNSUPPORTED

Lab cluster identity and version. Page lines 607–612.

> Candidate sources establish KIND_EXPERIMENTAL_PROVIDER=docker, kind get clusters, grep -Fxq --, Bash here-strings/conditionals, docker inspect --type container --format '{{.Id}}' (matching ContainerJSONBase JSON tag "Id"), and kind delete cluster --name/--kubeconfig. However, no candidate establishes that a kind cluster created with a custom --name "$NS_CLUSTER" names its Docker control-plane container "$NS_CLUSTER-control-plane"; kind quick-start only shows "kind-control-plane" as an example for the default cluster name "kind".

### KB17-C124, UNSUPPORTED

Observed lab output. Page line 630.

> This asserts an observed runtime output of running ns_cleanup. No execution proof or stdout capture is in the packet, and the upstream candidates (deletecluster.go, clusters.go, rm/rmdir/bash man pages) do not show provider.Delete's implementation, do not prove that kind delete cluster removes the cluster from kind get clusters and leaves $NS_DIR empty after deleting $NS_CONFIG so rmdir succeeds, and do not establish the earlier $NS_CLUSTER-control-plane container lookup required to reach printf.

### O1, OMISSION

Unlisted policy interpretation. Whole-page census.

> lines 335-335: Look for the default and default request in the LimitRange. Read the hard values in the ResourceQuota as namespace totals.

## Lab and deployed evidence

The main-push lab at `4e88cd23c54ce68369d1584549c8929ad0aaeb6c` passed all 11 required blocks and retained 42 statements. The artifact manifest SHA-256 `72206f1b5f3e71a921f5f61793a2fdb0935d2c75287983b6f8749c9aa254b6ac` binds the tested page and proof SHA-256 `e0c3d64da2e1cf116d0f4b79d9feb60d067deb6bed930d1299818ca162d3d82a`. [Main lab run and job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47857578529/job/146762615024)

The active Pages deployment returned HTTP 200 and passed all 5 HTML checks at `2026-12-07T15:59:58.270563+00:00`. The smoke record SHA-256 is `d7962191166b7cbe7bc42f670f3e2fdb43bbc0e546d3b4f87d19364f2080b66a`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47859001065) · [Smoke record](2026-12-07-kubernetes-basics-module-1.7-round1-deployed-smoke.json)
