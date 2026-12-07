# Kubernetes Basics 1.1 source verification round 1

The source receipt builder refused a receipt for **Your First Cluster** with `material_omissions`. Gemini 4 Neon High provided 82 validated judgments across seven batches. It supported 48 claims and returned 34 unsupported, 0 contradicted, and 0 unreadable. The census reported 4 omissions. [Combined verdicts](2026-12-07-kubernetes-basics-module-1.1-round1-source-verdicts.json)

## Frozen inputs

The English lesson has Git blob `34ecfd59990f59254e5ba96fdac854ad479346f4` and SHA-256 `7eddd92e15f2b3286c57b085122d9f76c6972bd091da7d14ddbb8e41edccf8a2` at repair merge `44edc7bb16981d58c3aa2b390a33ae3be91d22a5`. [Repair PR #4331](https://github.com/kube-dojo/kube-dojo.github.io/pull/4331)

The canonical seed SHA-256 is `bea82e0e6c15b13abd10363e6631d30b01446ec3aceb4e83cf0d86ea39360d4b`. It has 82 initial-round claims, including 30 labelled as author guidance, and 55 snapshots. The runner replayed all 48 retained upstream captures, including the capture with recorded redactions. The one link waiver covers the optional Killercoda scenario (`KB11-001`). [Canonical seed](../../citation-seeds/prerequisites-kubernetes-basics-module-1.1-first-cluster.json) · [Repair record](2026-12-07-kubernetes-basics-module-1.1-source-repair.md)

Main's builder reproduced packet SHA-256 `59521a985718154c7beb6776b53e0558650288eb6c877b1deff0f61a2c977177` byte for byte. Seven reduced packets shared unpublished Git pin `43d4b0c2dd5783ad40f1edae2f08f4b2717bf010`. Batch 1 included the omission census. [Source receipt procedure](../source-receipt-procedure.md)

## Validated batches

All accepted replies used `gemini-4-neon-high` through AGY, attested by the provider stream. Concurrency peaked at two.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Unreadable | Omissions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `6c48fd64bf3a42ceb13c9790269dd79b` | 7 | 5 | 0 | 0 | 4 |
| 2 | `e3cf375de96e4353a7d6201158463fd5` | 12 | 0 | 0 | 0 | 0 |
| 3 | `75af5fce66ed44be8787deaa2ab3cae6` | 6 | 6 | 0 | 0 | 0 |
| 4 | `85085b3a7bfe47a38190e8d81c6aecfd` | 6 | 6 | 0 | 0 | 0 |
| 5 | `a1aeb251d550443cbd805b55695dd5ad` | 4 | 8 | 0 | 0 | 0 |
| 6 | `e9854801ce3f4c1688f7a9367467e383` | 9 | 3 | 0 | 0 | 0 |
| 7 | `a5b60fae6831465287364488c9de9e1c` | 4 | 6 | 0 | 0 | 0 |

The combined verdicts have SHA-256 `04e3f6bc518aacde4ffd548750d1c0b8435b96f51154243735fa861d767c791f` and include 21 negative premises. The receipt builder requires a complete census with zero omissions. The full verdict file and the census below retain every negative judgment, premise, and omission. A receipt check requires a receipt file.

## Finding classes

| Class | Meaning | Claims, premises, and omissions |
| --- | --- | --- |
| Browser scenario publication and difficulty | The scenario manifest and URL convention omit hosted publication evidence or difficulty calibration. | KB11-001 |
| Planning and module metadata | A duration estimate repeats the page without an independent basis or a displayed rating is absent from the claim inventory. | KB11-002, O1 |
| Prerequisites and guidance labels | An exercise prerequisite or instruction lacks evidence, a guidance label, or a claim in the inventory. | KB11-003, KB11-026, KB11-049, KB11-052, KB11-054, KB11-055, O3 |
| CLI arguments and fields | The captured references omit an accepted argument form or output field used in the claim. | KB11-004, KB11-004.P3, KB11-033, KB11-033.P3, KB11-056 |
| Control-plane roles and interactions | The source omits a stated component role or an interaction between components. | KB11-007 |
| Kubeconfig fields and defaults | A context, cluster, user, or namespace mapping lacks a claim or supporting evidence. | O2 |
| Lab cleanup command coverage | An executable cleanup step or asserted cleanup behavior lacks a claim or supporting evidence. | KB11-062, KB11-082, KB11-082.I2, O4 |
| Shell command lookup | The captured install instructions omit how PATH ordering chooses a binary. | KB11-025, KB11-025.P4 |
| Cluster creation and bootstrap | The candidates omit bootstrap phases, image-pull dependencies, or how the setup resolves the node container identity and internal API port. | KB11-028, KB11-028.P1, KB11-028.P2, KB11-050, KB11-053 |
| Cluster status and event inspection | The sources omit a specific listing, status observation, event, or API reachability distinction needed for diagnosis. | KB11-030, KB11-030.P2, KB11-034, KB11-034.P2, KB11-046, KB11-046.P1, KB11-046.P3, KB11-048, KB11-051, KB11-072, KB11-072.I1, KB11-074, KB11-074.P2, KB11-080, KB11-081 |
| Container and daemon identity | The captured reference omits an identity field, a daemon selection rule, or how IDs distinguish recreated containers. | KB11-037, KB11-037.P3, KB11-037.I1, KB11-042, KB11-047, KB11-047.P2, KB11-075, KB11-075.P2, KB11-075.I1 |
| CLI output and version checks | The source omits an exact command, flag, output string, or output schema used by a scripted check. | KB11-043, KB11-073.P2 |
| Tool context selection | The candidates omit how kind selects a Docker endpoint or how kubectl resolves KUBECONFIG or its default API destination. | KB11-061, KB11-061.P3, KB11-061.P6, KB11-073, KB11-073.P1 |

## Verifier findings

### KB11-001, UNSUPPORTED

Browser scenario publication and difficulty. Page line 8–12.

> The scenario manifest index.json confirms id prereq-k8s-1.1-first-cluster, time "25 minutes", and backend imageid "kubernetes-kubeadm-1node", and check_lab_urls.py plus dual-repo.md confirm the URL syntax convention. However, two material gaps remain: (1) no captured Killercoda page verifies hosted publication at https://killercoda.com/kubedojo/scenario/prereq-k8s-1.1-first-cluster, and dual-repo.md explicitly states that index.json only proves "Scenario exists" whereas "Hosted publication" requires the Killercoda page to show the real title; (2) difficulty "beginner" does not appear in index.json, and docs/labs-project-plan.md is an unchecked planning document assigning Beginner to a different planned ID (prereq-k8s-1-first-cluster) without captured step files to verify beginner calibration.

### KB11-002, UNSUPPORTED

Planning and module metadata. Page line 16.

> The sole candidate source (src/content/docs/prerequisites/kubernetes-basics/index.md) lists "80–110 min" in its module table (line 16), but explicitly states on line 25: "These are planning estimates copied from the eight module headers, not measured learner completion times." Because the table value is copied from this module header itself, it is circular rather than independent evidence, and the lesson presents the range as "Time to Complete" without the index page's planning-estimate qualification.

### KB11-003, UNSUPPORTED

Prerequisites and guidance labels. Page line 18.

> Line 18 is labelled "Prerequisites", not lesson guidance, so it is evaluated as a factual claim. None of the four candidate sources substantiates the module's combined operational requirements (a Bash terminal, an authorized local Docker engine with registry pull access, and resources to run two local nodes at once): bash(1) only documents Bash itself, docker system info only documents querying daemon info, and kind Quick Start supports PowerShell and alternative runtimes (podman/nerdctl) without stating this module's two-node or Bash requirement. In addition, cloud-native-101/index.md line 23 directs CN101 module 1.3 learners to complete Your First Cluster "if needed" before finishing Cloud Native 101, which is in tension with an unqualified "Complete Cloud Native 101" prerequisite.

### KB11-004, UNSUPPORTED

CLI arguments and fields. Page line 30.

> Line 30 explicitly labels the disposable-cluster recommendation with "**Lesson guidance.**". Premises P1, P2, and implied premise P4 are supported by the captured kind and Kubernetes kubeconfig documentation, but author-declared premise P3 ("Docker stops a named container or container ID.") is UNSUPPORTED because the captured docker container stop reference never states that a container ID is accepted. Per policy, an unresolved premise blocks acceptance.

### KB11-004.P3, UNSUPPORTED

CLI arguments and fields. Page line 30.

> The captured docker container stop reference shows usage "docker container stop [OPTIONS] CONTAINER [CONTAINER...]" (line 449) and example "$ docker stop my_container" (line 468), supporting stopping a named container, but nowhere in the captured candidate sources does it state that docker stop accepts a container ID.

### KB11-007, UNSUPPORTED

Control-plane roles and interactions. Page line 40.

> The sole candidate source (Kubernetes Components) states only that kube-apiserver is "The core component server that exposes the Kubernetes HTTP API." (line 14). While this supports "Exposes the Kubernetes API.", the captured overview page never mentions kubectl, clients, other control-plane components using the API server, or reading and writing objects.

### KB11-025, UNSUPPORTED

Shell command lookup. Page line 110.

> Label confirmed at line 110; P1-P3 and I1 are supported, but P4 is unsupported.

### KB11-025.P4, UNSUPPORTED

Shell command lookup. Page line 110.

> Install docs mention adding kubectl to PATH, but no candidate states shell PATH order resolves multiple installed kubectl binaries.

### KB11-026, UNSUPPORTED

Prerequisites and guidance labels. Page line 135.

> Line 135 has no advice label, so it is verified as factual. While kind Quick Start, Node Status, and kubeconfig docs support the first three factual sentences, "Inspect the two signals separately." is unlabelled advice unsupported by any candidate source.

### KB11-028, UNSUPPORTED

Cluster creation and bootstrap. Page line 140.

> Label confirmed at line 137 and P3 is supported, but P1 and P2 are unsupported.

### KB11-028.P1, UNSUPPORTED

Cluster creation and bootstrap. Page line 140.

> Candidates support kind export logs, but none document distinct cluster-creation phases/stages.

### KB11-028.P2, UNSUPPORTED

Cluster creation and bootstrap. Page line 140.

> No candidate documents Docker image pull dependency on registry access and storage.

### KB11-030, UNSUPPORTED

Cluster status and event inspection. Page line 142.

> Label confirmed at line 137 and P1 is supported, but P2 is unsupported on node events.

### KB11-030.P2, UNSUPPORTED

Cluster status and event inspection. Page line 142.

> Candidates document Node .status via the API, but none document Kubernetes node Events (kubectl get only mentions --output-watch-events).

### KB11-033, UNSUPPORTED

CLI arguments and fields. Page line 149.

> Label confirmed at line 149 and P1-P2 are supported, but P3 is unsupported.

### KB11-033.P3, UNSUPPORTED

CLI arguments and fields. Page line 149.

> The captured docker inspect doc accepts ID or name as input and shows size/network/log/config examples, but never documents exposing a container object ID field (such as .Id).

### KB11-034, UNSUPPORTED

Cluster status and event inspection. Page line 155.

> Label confirmed at line 153 and P1 is supported, but P2 is unsupported.

### KB11-034.P2, UNSUPPORTED

Cluster status and event inspection. Page line 155.

> None of KB11-034's three candidate sources document listing nodes or system Pod state with kubectl.

### KB11-037, UNSUPPORTED

Container and daemon identity. Page line 158.

> Labelled under 'Lesson guidance' (line 153) with P1-P2 supported, but P3 and implied premise I1 lack support in KB11-037's candidate sources.

### KB11-037.P3, UNSUPPORTED

Container and daemon identity. Page line 158.

> docker inspect docs note matching by ID or name and resolving same-name ambiguity across different object types with --type; no candidate states container IDs distinguish objects that reused a name.

### KB11-037.I1, UNSUPPORTED

Container and daemon identity. Page line 158.

> Advising learners to confirm the daemon presupposes selectable daemons or an inspectable daemon ID, which none of KB11-037's four candidate sources documents.

### KB11-042, UNSUPPORTED

Container and daemon identity. Page line 196.

> Candidate sources cover nested bash isolation, DOCKER_HOST/Unix sockets, mktemp -d u+rwx dirs, and kind --kubeconfig/--name, but none of KB11-042's six candidates documents a Docker daemon ID (docker system info is missing from this claim's candidates).

### KB11-043, UNSUPPORTED

CLI output and version checks. Page line 199–216.

> Script checks lack candidate-source support for: (1) 'docker context show'; (2) '--format' on 'docker context inspect'; (3) the literal 'kind version' output prefix 'kind v0.33.0 '; and (4) the two-space-indented 'gitVersion:' YAML schema matched against 'kubectl version --client -o yaml'.

### KB11-046, UNSUPPORTED

Cluster status and event inspection. Page line 230.

> Labelled under '### Hints' (line 226) with P2 supported, but P1 and P3 lack support in KB11-046's candidate sources.

### KB11-046.P1, UNSUPPORTED

Cluster status and event inspection. Page line 230.

> docker inspect docs do not document a state/status field reporting whether a container is running, and no KB11-046 candidate establishes that a Kubernetes node runs as a Docker container.

### KB11-046.P3, UNSUPPORTED

Cluster status and event inspection. Page line 230.

> None of KB11-046's four candidate sources discusses causes of failed API connections or multiple causes such as wrong context versus a stopped node.

### KB11-047, UNSUPPORTED

Container and daemon identity. Page line 231.

> Labelled under '### Hints' (line 226) with P1 and P3 supported, but P2 lacks support in KB11-047's candidate sources.

### KB11-047.P2, UNSUPPORTED

Container and daemon identity. Page line 231.

> docker inspect docs state only that it matches objects by ID or name and uses --type for same-name ambiguity across different object types; no candidate states container IDs disambiguate objects that reused a name.

### KB11-048, UNSUPPORTED

Cluster status and event inspection. Page line 268.

> None of KB11-048's four unique candidates includes kind or establishes that a Kubernetes node runs in a Docker container with a published API port that changes across clusters/recreations, that a Docker ID distinguishes recreated nodes, or that a running container alone does not prove an API server is responding.

### KB11-049, UNSUPPORTED

Prerequisites and guidance labels. Page line 284.

> Line 284 carries no advice label on the page, so it is judged as factual. Its three candidate sources (kind Quick Start, createcluster.go, docker inspect) do not document checking for a cluster-name collision before creation, saving a node container ID after creation, keeping a workspace to inspect a failing stage, or treating an unrecorded node as unconfirmed; they also do not state that kind create cluster defaults to a single-node cluster (that default is in kind Configuration, not a candidate here).

### KB11-050, UNSUPPORTED

Cluster creation and bootstrap. Page line 287–295.

> While kind get clusters, kind create cluster flags (--name, --kubeconfig, --wait, --image), the v1.37.0 node image digest, kubectl cluster-info/get commands, and docker port syntax are documented, three load-bearing details in the script lack support in its candidate sources: (1) docker inspect docs do not document the {{.Id}} template field; (2) no candidate source establishes kind's general <cluster-name>-control-plane container naming convention for a custom --name (Quick Start only cites 'e.g. kind-control-plane' for the default cluster); and (3) no candidate source establishes that kind's control-plane container exposes the API server on internal container port 6443/tcp (kind Configuration shows apiServerPort: 6443 only as an optional host port override).

### KB11-051, UNSUPPORTED

Cluster status and event inspection. Page line 298.

> Although kind Configuration confirms the default single control-plane node and default 127.0.0.1 API server bind address, and Node Status defines Ready, none of the candidate sources (nor any source in the packet) establish that kube-apiserver runs as a Pod in the kube-system namespace or appears in the system Pod list (Kubernetes Components lists kube-apiserver as a control-plane component and notes deployment flexibility, and kind Configuration only shows a kube-controller-manager Pod patch example). In addition, kubeconfig.go is not a candidate for this claim, and provider.go shows that a desktop.docker.io/ports/<PORT>/tcp label can override .NetworkSettings.Ports with a non-127.0.0.1 address.

### KB11-052, UNSUPPORTED

Prerequisites and guidance labels. Page line 305.

> Line 305 has no advice label on the page, so it is judged as factual. While kind Quick Start and kind v0.33.0 release notes support creating a second cluster with an older image and kubeconfig.go comments that ContextForCluster's key is used for all list entries of kind clusters, none of the candidate sources support the operational advice to keep the redacted view local, nor does kubectl config view documentation state what remains visible without --raw (specifically that context names and server addresses remain present in default output).

### KB11-053, UNSUPPORTED

Cluster creation and bootstrap. Page line 308–318.

> While kind get clusters, kind create cluster flags, the v1.36.4 image digest, and the kubectl config view/get-contexts/use-context and kubectl version commands are supported, line 311 (docker inspect --type container --format '{{.Id}}' "$compare-control-plane") has two material gaps in the candidate sources: docker inspect docs do not document the {{.Id}} template field, and no candidate source documents kind's general <cluster-name>-control-plane container naming convention for a custom --name.

### KB11-054, UNSUPPORTED

Prerequisites and guidance labels. Page line 321.

> Line 321 has no advice label on the page, so it is judged as factual. The troubleshooting instruction ('If the servers are reversed, compare the selected context names before changing any image pin') is unlabelled advice unsupported by any candidate source. In addition, KB11-054's candidate sources omit kind Quick Start and kubeconfig.go (needed to connect --image to the cluster's Kubernetes version and kind-<name> context bindings), and kubectl version docs do not specify the exact printed version string format.

### KB11-055, UNSUPPORTED

Prerequisites and guidance labels. Page line 328.

> Line 328 has no advice label on the page, so it is judged as factual. While kind Configuration and docker container stop support that stopping the sole control-plane node container stops that cluster's control plane, the procedural instructions to re-check the daemon ID, use the recorded container ID, and record which cluster answered are unsupported by the candidate sources (docker system info is not even a candidate here). Furthermore, none of KB11-055's candidate sources state that an unqualified kubectl read uses the kubeconfig current-context (Organizing Cluster Access Using kubeconfig Files is not in KB11-055's candidates).

### KB11-056, UNSUPPORTED

CLI arguments and fields. Page line 331–337.

> While docker info --format '{{.ID}}' (with ID shown in docker system info), docker stop, kubectl get nodes, kubectl config current-context, and kubectl config view --minify are supported by the candidate sources, line 334 (docker inspect --type container --format '{{.State.Status}}' "$primary_id") relies on the container inspect template path .State.Status, which is not documented in the captured docker inspect reference or any other candidate source.

### KB11-061, UNSUPPORTED

Tool context selection. Page line 357.

> Line 357 is explicitly labelled '**Lesson guidance.**'. Premises P1, P2, P4, P5 and implied premises I1–I3 are supported by the captured candidates, but P3 and P6 are UNSUPPORTED: none of KB11-061's seven candidates states that kind uses the active Docker context/endpoint to discover containers (P3), and none documents how kubectl uses KUBECONFIG (P6; only kind's kubeconfig handling is documented, and the Kubernetes kubeconfig guide is absent from KB11-061's candidates).

### KB11-061.P3, UNSUPPORTED

Tool context selection. Page line 357.

> Docker contexts docs state that docker commands target the active context's endpoints, and kind docs state kind uses Docker containers and supports KIND_EXPERIMENTAL_PROVIDER=docker, but none of KB11-061's seven candidate sources states that kind invokes the docker CLI or honors the active Docker context/endpoint when discovering or deleting containers.

### KB11-061.P6, UNSUPPORTED

Tool context selection. Page line 357.

> None of KB11-061's seven candidate sources documents how kubectl resolves KUBECONFIG; kind Quick Start and createcluster.go/deletecluster.go describe only how kind writes, merges, or overrides kubeconfig paths, and the Kubernetes kubeconfig guide is absent from KB11-061's candidates.

### KB11-062, UNSUPPORTED

Lab cleanup command coverage. Page line 360–373.

> Supported parts: docker info alias, --format Go templates, and daemon ID field (docker/system/info); docker inspect --type container and --format (docker/inspect); kind get clusters (kind/quick-start); kind delete cluster --name and --kubeconfig (deletecluster.go). Unsupported parts: (1) docker/inspect never documents the case-sensitive '.Id' field name used in "docker inspect --type container --format '{{.Id}}'" (unlike docker info's uppercase 'ID'); (2) kind/quick-start illustrates 'kind-control-plane' only as an example for the default cluster named 'kind', without documenting a general '<cluster>-control-plane' container naming rule for arbitrary names; (3) Bash-specific syntax ('[[ ... ]]', '${!target}' indirect expansion, '${daemon_id:-}', '${lab_dir:?}', '<<<') and 'grep -Fxq -e' have no Bash or grep candidate sources attached to KB11-062.

### KB11-072, UNSUPPORTED

Cluster status and event inspection. Page line 236.

> Line 236 sits inside the '### Hints' section (line 226) as a hint disclosure for Task 1. Author premises P1, P2, and P3 are supported by the captured Docker and Kubernetes docs. However, the advice also relies on an unstated factual premise (I1) that a Kubernetes node exposes readable events alongside its status for diagnosing a NotReady state; none of the four candidate sources mentions Kubernetes events on a node (nor the 'NotReady' table status string).

### KB11-072.I1, UNSUPPORTED

Cluster status and event inspection. Page line 236.

> Node Status and Nodes docs state that 'kubectl describe node <insert-node-name-here>' views a node's status and other details and list Addresses, Conditions, Capacity and Allocatable, Info, Declared Features, and Heartbeats, but none of the four candidate sources mentions Kubernetes events for a node (or the 'NotReady' display label).

### KB11-073, UNSUPPORTED

Tool context selection. Page line 243.

> Labelled under ### Hints (line 226). P3, I1 and I2 are supported, but P1 and P2 lack support in KB11-073 candidate sources.

### KB11-073.P1, UNSUPPORTED

Tool context selection. Page line 243.

> Candidate sources show use-context sets current-context, but none states that current-context determines kubectl's default API destination.

### KB11-073.P2, UNSUPPORTED

CLI output and version checks. Page line 243.

> No candidate source documents client/server version reporting; version-skew-policy only defines allowed minor-version skew.

### KB11-074, UNSUPPORTED

Cluster status and event inspection. Page line 250.

> Labelled under ### Hints (line 226). P1, P3, I1 and I2 are supported, but P2 is unsupported because docker inspect does not document reporting container state.

### KB11-074.P2, UNSUPPORTED

Cluster status and event inspection. Page line 250.

> The captured docker inspect page states it returns low-level JSON info by ID or name (and mentions --size works on stopped containers), but never documents reporting container state/status fields.

### KB11-075, UNSUPPORTED

Container and daemon identity. Page line 257.

> Labelled under ### Hints (line 226). P1 and P3 are supported, but P2 and embedded factual claim I1 lack source support for container ID uniqueness relative to names.

### KB11-075.P2, UNSUPPORTED

Container and daemon identity. Page line 257.

> docker inspect only notes matching by ID or name and name ambiguity across different object types (e.g. container vs volume); no candidate source documents container ID uniqueness independently of reused names.

### KB11-075.I1, UNSUPPORTED

Container and daemon identity. Page line 257.

> No candidate source documents container identity uniqueness or recreation under the same cluster name.

### KB11-080, UNSUPPORTED

Cluster status and event inspection. Page line 128.

> Candidate sources confirm kubectl get prints a resource table, kind defaults to one control-plane node, and Nodes have a Ready condition, but none attests that kubectl get nodes displays node readiness (nodes and node-status only show kubectl describe node).

### KB11-081, UNSUPPORTED

Cluster status and event inspection. Page line 129.

> Candidate sources cover kubectl get pods, --namespace, and kube-apiserver as a control-plane component, but none mentions kube-system, identifies it as the system Pod list, or states the API server runs as a Pod there.

### KB11-082, UNSUPPORTED

Lab cleanup command coverage. Page line 131.

> Line 131 carries **Lesson guidance.** (its opening factual sentence precedes the label and is verified as I1). P1-P4 and I1 are supported, but I2 (that kind delete cluster --kubeconfig FILE updates the file) is unattested.

### KB11-082.I2, UNSUPPORTED

Lab cleanup command coverage. Page line 131.

> deletecluster.go passes flags.Kubeconfig to provider.Delete and Quick Start mentions --kubeconfig only for cluster creation; neither documents that kind delete cluster modifies the specified kubeconfig file.

### O1, OMISSION

Planning and module metadata.

> Line 14: "> **Complexity**: `[MEDIUM]`" — Omitted module-level complexity rating (unverified by any seed claim, and contrasts with frontmatter `difficulty: "beginner"` in KB11-001).

### O2, OMISSION

Kubeconfig fields and defaults.

> Lines 93-96: "| Context | Cluster entry | User entry | Default namespace |" with rows "| `kind-first` | `kind-first` | `kind-first` | `default` |" (line 95) and "| `kind-compare` | `kind-compare` | `kind-compare` | `default` |" (line 96) — Omitted kubeconfig example table asserting `kind-<name>` context/cluster/user mappings and `default` as the default namespace.

### O3, OMISSION

Prerequisites and guidance labels.

> Line 192: "Work in a fresh Bash shell on a local Docker engine you control, using the tools above. Run each block in order in that shell. Stop at an unexpected error and keep the workspace until you have identified any resources that need cleanup." — Omitted unlabelled operational and cleanup-safety advice in the Hands-On Exercise Scenario paragraph.

### O4, OMISSION

Lab cleanup command coverage.

> Lines 379-382: "[[ -d $lab_dir && $KUBECONFIG == "$lab_dir/config" ]] || exit 1" / "if [[ -f $KUBECONFIG ]]; then rm -- "$KUBECONFIG" || exit 1; fi" / "for record in "$lab_dir/primary.id" "$lab_dir/compare.id"; do if [[ -f $record ]]; then rm -- "$record" || exit 1; fi; done" / "rmdir -- "$lab_dir"" — Omitted executable Bash workspace-cleanup code block in Task 4 Solutions (all other lab command blocks have seed claims).

## Editorial, lab, and deployment evidence

The final editorial returned APPROVE_WITH_NITS at `6ded5581a9ca18b4fde3163c27d4aad89c133bf8`. Gemini 4 Neon High scored the lesson 34/40 and the lab 21/25. The archived original reply SHA-256 is `c2ed6a705c84fd1277382e72326fdb0707d1875da16901356afbe142d513dd61`. Its evidence approves all 30 guidance IDs. The runner supplied the guidance record, SHA-256 `fc8033a887f79e3baee92b72184e20280a9fc9485d87f2e4c0d504057523a850`, to the receipt builder. [Final editorial summary](https://github.com/kube-dojo/kube-dojo.github.io/pull/4331)

The main-push lab at `44edc7bb16981d58c3aa2b390a33ae3be91d22a5` passed all eight required blocks and finished all 57 statements. The retained artifact manifest binds the exact page and proof SHA-256 `0b0be8f9282e50af750222a3a90babe76395ee8e8605092c5e2448ced52c41d5`. [Main workflow and job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47773765521/job/146476042980)

Pages deployed the same page bytes at `ff51d3445e7819ea3076a830db471a15054baf08`. The live smoke returned HTTP 200 and passed all five HTML checks at `2026-12-07T09:28:43Z`. The smoke record SHA-256 is `5825c1074dfe362312022f254f3960fd20678f8f9b761e153d2546b25f375527`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47784990896) · [Smoke record](2026-12-07-kubernetes-basics-module-1.1-round1-deployed-smoke.json)

## Excluded reply

The first attempt for batch 2 ended with a provider error and had no readable reply. Its replacement used the same pin and verifier and passed all evidence checks.
