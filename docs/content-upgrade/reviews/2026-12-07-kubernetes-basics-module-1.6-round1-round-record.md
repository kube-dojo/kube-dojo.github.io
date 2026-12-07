# Kubernetes Basics 1.6 source verification round 1

The source receipt builder refused a receipt for **ConfigMaps and Secrets** with `claim_verdict`. Gemini 4 Neon High provided 111 validated claim judgments across 10 batches. It supported 97, found insufficient evidence for 14, contradicted 0, and returned 0 unreadable. The census reported 0 omissions. The guidance judgments contain 4 negative premises. [Combined verdicts](2026-12-07-kubernetes-basics-module-1.6-round1-source-verdicts.json)

## Frozen inputs

The lesson has Git blob `7893f37511e381e1584bc4ee14db987283b2bf3c` and SHA-256 `ad8740999a5469a0f1bfcac1b7da16f43656cd49e66bc8293a13b42d9bc4c127` at repair merge `21c56270711f09d60e18df77a70bbdfd1fd833e3`. [Repair PR #4353](https://github.com/kube-dojo/kube-dojo.github.io/pull/4353)

The canonical seed SHA-256 is `d1a1b83e7e51c858f31a4b8627a3345c28801137fd4ef09cc6a858b3a90b3ea6`. It has 111 initial-round claims, including 25 proposed as author guidance, and 89 snapshots. The runner replayed 80 external captures, including two with redactions, and bound nine Git snapshots. The author census covered 643 lines with zero uncovered and the packet had zero waivers. [Canonical seed](../../citation-seeds/prerequisites-kubernetes-basics-module-1.6-configmaps-secrets.json) · [Repair record](2026-12-07-kubernetes-basics-module-1.6-source-repair.md)

Main's builder reproduced packet SHA-256 `743c790d56a7e3636716ff54bc470e668ea48282914ed61e66882755c5b3fe48` byte for byte. Ten reduced packets shared unpublished Git pin `9ddb8f4e95263c7e641d7b9a5b4259af483ce76d`. Batch 1 included the whole-page census. [Source receipt procedure](../source-receipt-procedure.md)

## Validated batches

All counted replies were attested as `gemini-4-neon-high` on AGY. Concurrency peaked at two.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Unreadable | Omissions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `a48d7bd85b0e46d591b54c7b2936f324` | 12 | 0 | 0 | 0 | 0 |
| 2 | `2b5c8debb3cc4b5ea9ae5f9ac43cb131` | 12 | 0 | 0 | 0 | 0 |
| 3 | `5e184252b4814a89ae88641557c4ee20` | 8 | 4 | 0 | 0 | 0 |
| 4 | `7c40410f1c3c478fa4111aaf3c44a54a` | 10 | 2 | 0 | 0 | 0 |
| 5 | `e01fdbd881104f4c9b9307e4ac05da64` | 12 | 0 | 0 | 0 | 0 |
| 6 | `d60b618a01a44e468fe53a76326ffca5` | 6 | 6 | 0 | 0 | 0 |
| 7 | `3ae1ab9696a34967afee452ab4907c3a` | 12 | 0 | 0 | 0 | 0 |
| 8 | `a1af4c543e1149b49e7cd2789cd0b47e` | 10 | 2 | 0 | 0 | 0 |
| 9 | `a7c40982573e441a8d4b9eca5957e900` | 12 | 0 | 0 | 0 | 0 |
| 10 | `a581a181ee594feebcfefc8bf5f348c3` | 3 | 0 | 0 | 0 | 0 |

The combined verdicts have SHA-256 `f56b62e9d9d190cf28eca598517f478bc26c61da5dcb3f70a402295b369ce890`. This first round had no prior verdict set and no flips.

The builder reported `claim KB16-026 is not SUPPORTED (UNSUPPORTED)`.

## Negative findings

| Class | Meaning | Claims and premises |
| --- | --- | --- |
| secret-volume-refresh | Standalone Secret refresh, subPath staleness and application reread behavior are incompletely supported. | KB16-026, KB16-027, KB16-034, KB16-034.P1, KB16-034.I1, KB16-048, KB16-048.P2 |
| secret-exec-permissions | The captures lack the link between the pods/exec permission, execution in the container and readable Secret values. | KB16-035 |
| immutable-secret-lifecycle | The captures omit standalone immutable Secret watch, load, mount retention and Pod recreation behavior. | KB16-042 |
| version-pin-filter | The captures lack the exact command or filter behavior used to validate a tool version. | KB16-061 |
| kind-and-docker-identity | The captures lack container or context naming, identity fields or how kind chooses the Docker endpoint. | KB16-065, KB16-066, KB16-067, KB16-067.P1, KB16-089, KB16-090 |
| pinned-image-command | The assigned sources do not establish that the pinned BusyBox image provides the command used in the exercise. | KB16-071 |
| lab-output-binding | The assigned sources omit the technical behavior needed to establish parts of the example's expected output. | KB16-072 |

### KB16-026 (line 106)

UNSUPPORTED. Evidence class `secret-volume-refresh`.

````text
While configmap/ supports periodic-sync and cache-propagation updates for mounted ConfigMaps (and mentions configMapAndSecretChangeDetectionStrategy), two material clauses lack support in the four assigned candidates: (1) none of configmap/, secret-v1/, volumes/, or secret.go states that the application must reread the file to use an update; and (2) for ordinary Secret volumes, secret.go only shows RequiresRemount returning true and SetUpAt calling getSecret and AtomicWriter, with no captured source establishing kubelet periodic sync and cache-propagation timing for mounted Secret files.
````

### KB16-027 (line 107)

UNSUPPORTED. Evidence class `secret-volume-refresh`.

````text
While configmap/ confirms that a ConfigMap mounted with subPath does not receive updates and projected-volumes/ confirms the same for a projected volume source, none of the five assigned candidates establishes that a standalone Secret volume mounted with subPath does not receive source updates (secret-v1/ and secret.go do not mention subPath, and volumes/ covers only subPath syntax and PVC/hostPath examples).
````

### KB16-034 (line 137)

UNSUPPORTED. Evidence class `secret-volume-refresh`.

````text
Line 137 is explicitly labelled '**Lesson advice.**', and premises KB16-034.P2 and KB16-034.P3 are supported, but declared premise KB16-034.P1 and implied premise KB16-034.I1 are unsupported by the eight assigned candidates, preventing top-level support.
````

### KB16-034.P1 (line 137)

UNSUPPORTED. Evidence class `secret-volume-refresh`.

````text
None of the eight assigned candidates explicitly states this for a standalone Secret volume: configmap/ states it only for ConfigMaps, projected-volumes/ states it only for projected volume sources, secret-v1/ and volumes/ omit it, and while secret.go invokes volumeutil.NewAtomicWriter and subpath_linux.go evaluates symlinks and bind-mounts the resolved fd on Linux, atomic_writer.go is not captured to establish symlink-swap updates for standalone Secret volumes.
````

### KB16-034.I1 (line 137)

UNSUPPORTED. Evidence class `secret-volume-refresh`.

````text
The advice ('If future rotations use live refresh, mount the directory without subPath') assumes a non-subPath Secret directory mount automatically receives live updates. While secret.go sets RequiresRemount to true and secret_manager.go caches Secrets, none of the eight captured candidates states that the kubelet automatically updates mounted standalone Secret files when the Secret changes.
````

### KB16-035 (line 145)

UNSUPPORTED. Evidence class `secret-exec-permissions`.

````text
While rbac-good-practices/ and secrets-good-practices/ support that Secret get/list/watch can reveal payloads and workload-creation authorization in the same namespace grants indirect Secret access, the security claim 'Access to pods/exec can expose the values a running container can read' is unsupported by the five assigned candidates: rbac/ mentions pods/exec only once as a resourceNames example without stating its effect, kubectl_exec/ documents the CLI command without linking it to the pods/exec RBAC subresource or Secret exposure, and rbac-good-practices/, secrets-good-practices/, and secret-v1/ do not mention pods/exec.
````

### KB16-042 (line 158)

UNSUPPORTED. Evidence class `immutable-secret-lifecycle`.

````text
The assigned candidates support immutability preventing data updates irreversibly for ConfigMaps and Secrets, and document closing watches, API server load reduction for many mounts, retained mounts after deletion, and recreating Pods for ConfigMaps. None proves watch closing, load reduction, retained mounts, or Pod recreation for Secrets: configmap/ states these only for ConfigMaps (without naming kubelets), secret-v1/ and types.go omit watches and mounts, and secret_manager.go only passes isImmutable to uncaptured manager.NewWatchBasedManager.
````

### KB16-048 (line 173)

UNSUPPORTED. Evidence class `secret-volume-refresh`.

````text
Line 173 is labelled Lesson advice (line 169) and KB16-048.P1 is supported, but KB16-048.P2 is unsupported for standalone Secret subPath mounts in the assigned candidates.
````

### KB16-048.P2 (line 173)

UNSUPPORTED. Evidence class `secret-volume-refresh`.

````text
configmap/ documents that ConfigMap subPath mounts do not receive updates and projected-volumes/ documents this for projected volume sources (including projected secret sources), but neither secret-v1/ nor any other assigned candidate documents that standalone Secret volume subPath mounts do not receive updates (and subpath_linux.go does not show how standalone Secret volumes update).
````

### KB16-061 (lines 256–262)

UNSUPPORTED. Evidence class `version-pin-filter`.

````text
Assigned candidates support Bash syntax, docker info --format with the daemon ID field, kind version output ('kind v0.33.0 ...'), and kubectl version --client, but none of the eight assigned candidates document grep or grep -E used on line 261 ('kind version | grep -E '^kind v0\.33\.0([[:space:]]|$)' || return 1') to enforce the pinned kind version.
````

### KB16-065 (lines 278–283)

UNSUPPORTED. Evidence class `kind-and-docker-identity`.

````text
While kubectl version output, grep -x, kubectl create namespace, and docker inspect --type container/--format are documented, none of the six assigned candidates document kind's '$CFG_CLUSTER-control-plane' container naming convention (no kind source is assigned), and docker/inspect/ does not document the '.Id' Go-template/JSON field name for containers.
````

### KB16-066 (lines 285–290)

UNSUPPORTED. Evidence class `kind-and-docker-identity`.

````text
Bash function syntax and kubectl --kubeconfig, --context, and --namespace flags are supported, but none of the four assigned candidates document kind's kubeconfig context naming convention ('kind-$CFG_CLUSTER'); no kind source is assigned to this claim.
````

### KB16-067 (line 297)

UNSUPPORTED. Evidence class `kind-and-docker-identity`.

````text
Labelled lesson advice on line 297 cannot be supported because premise KB16-067.P1 is unsupported by the assigned candidates: none of the captured kind sources state that kind resolves and follows the selected Docker CLI context/endpoint.
````

### KB16-067.P1 (line 297)

UNSUPPORTED. Evidence class `kind-and-docker-identity`.

````text
Docker CLI docs describe contexts and DOCKER_HOST for the docker CLI and kind docs state kind uses Docker containers as nodes, but none of the assigned kind sources document that kind honors the selected Docker CLI context or endpoint.
````

### KB16-071 (lines 339–347)

UNSUPPORTED. Evidence class `pinned-image-command`.

````text
While kubectl wait/get/exec/logs, jsonpath, base64 -d, cmp -s -, and Bash pipefail/process substitution are supported, line 345 runs 'printenv DB_PASSWORD' inside the busybox:1.36.1 container; the assigned BusyBox manual (Debian Bookworm BusyBox 1.35.0) does not list printenv among available applets or command descriptions (mentioning it only in AUTHORS credits), and printenv.1 documents GNU coreutils printenv rather than BusyBox 1.36.1.
````

### KB16-072 (line 352)

UNSUPPORTED. Evidence class `lab-output-binding`.

````text
Assigned candidates support expecting base64 'ZGVtbw==' from the Secret query, Secret delivery to a container environment variable, and checking etcd storage encryption separately, but none of the seven assigned candidates document ConfigMap envFrom/configMapRef environment-variable injection to support expecting 'LOG_LEVEL=debug' from the startup log (nor do they include cmp, base64, or BusyBox printenv sources for the placeholder match messages).
````

### KB16-089 (line 571)

UNSUPPORTED. Evidence class `kind-and-docker-identity`.

````text
The claim that cleanup compares the kind node ID before deleting a cluster relies on docker inspect --type container --format '{{.Id}}' "$CFG_CLUSTER-control-plane", but the assigned docker/inspect candidate never documents the .Id template/JSON field and the assigned kind candidates only show kind-control-plane as a default example rather than documenting a <cluster>-control-plane container naming rule for named clusters.
````

### KB16-090 (lines 576–605)

UNSUPPORTED. Evidence class `kind-and-docker-identity`.

````text
While docker info --format, kind get clusters, kind delete cluster --name --kubeconfig, grep -Fxq, rm, rmdir, and bash constructs are documented, the assigned candidates do not support line 588 (docker inspect --type container --format '{{.Id}}' "$CFG_CLUSTER-control-plane"): docker/inspect never documents the container .Id field, and the kind sources do not establish that a named cluster's control-plane Docker container is named <cluster>-control-plane.
````

## Editorial, lab and deployment

The final independent editorial on repair head `732ab1ef506aecbfa35dee61bf381198c380d546` scored 34/40 for the lesson and 21/25 for the lab. It approved all 25 proposed guidance claims for the frozen bytes. The sealed reply SHA-256 is `a393be4e64f4f7a1dee594d9ba6fa56ee9402a451a41c1e254ea626e5af37bd5`, and the retained guidance table SHA-256 is `e16a19ab7cc9c04ad04356d5cfc4d7a3cd15dc37f3023280764451bf969e2505`. The source refusal leaves whole-page acceptance pending.

The **Lab proofs on kind** main-push run at the repair merge was successful. The lesson passed nine required blocks and finished all 52 statements. The proof SHA-256 is `c3573047ed423c0fe4261d04dcc637c915e1c8fe9246c77050c8df159b0c5140`. This run proves execution of the lesson; the frozen seed contains no `lab_run` claim. [Main-push lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47834728865/job/146685294950)

The live page returned HTTP 200 and passed 5 of 5 checks. The deployed-smoke record has SHA-256 `aff6b10c8417c6a04a4be52e2d566f0a058f13ab7e58557cc67d9806218ab8d8`. [Smoke record](2026-12-07-kubernetes-basics-module-1.6-round1-deployed-smoke.json) · [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47838481382)
