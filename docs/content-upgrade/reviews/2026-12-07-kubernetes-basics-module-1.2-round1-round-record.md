# Kubernetes Basics 1.2 source verification round 1

The source receipt builder refused a receipt for **kubectl Basics** with `claim_verdict`. Gemini 4 Neon High provided 112 validated judgments across 10 batches. It supported 90 claims and found insufficient evidence for 22. The census reported zero omissions. The review found no contradicted or unreadable claims. [Combined verdicts](2026-12-07-kubernetes-basics-module-1.2-round1-source-verdicts.json)

## Frozen inputs

The English lesson has Git blob `056e3eee5f8b45e246f1266dc74aa058f68f2233` and SHA-256 `b114abb8d22f84d12b610fa024e4383b8aa8c089ffbd3d7a622364a0909d80c3` at repair merge `aa3d378ec75855c8c761f8402c97b32b679f139e`. [Repair PR #4330](https://github.com/kube-dojo/kube-dojo.github.io/pull/4330)

The canonical seed SHA-256 is `4c2ec7dea1048e5efc0c649b78295115ff0ddfa90b0001376b5b0c2a4e5b5844`. It has 112 initial-round claims, including 30 labelled as author guidance, and 75 snapshots. The runner replayed all 65 retained upstream captures against main's packet, including the capture with recorded redactions. The one link waiver covers the optional Killercoda scenario (`KB12-002`). [Canonical seed](../../citation-seeds/prerequisites-kubernetes-basics-module-1.2-kubectl-basics.json) · [Repair record](2026-12-07-kubernetes-basics-module-1.2-source-repair.md)

Main's builder reproduced packet SHA-256 `e5985f00feb91b2fe23bb648030e1e54c533b5d29a350c87503e63a5845f1906` byte for byte. Ten reduced packets shared unpublished Git pin `eb1ee5e38e183ed12238b684de5f6097bb713e09`. The full page and omission census were in batch 1. [Source receipt procedure](../source-receipt-procedure.md)

## Validated batches

All accepted replies used `gemini-4-neon-high` through AGY, attested by the provider stream. Concurrency peaked at two and dropped to one after the one-minute load reached 29.10.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Unreadable | Omissions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `6fde25f51e7c463ea2dbd14218d01281` | 10 | 2 | 0 | 0 | 0 |
| 2 | `64a35676eec443fe8dfffaa0d3df64a0` | 9 | 3 | 0 | 0 | 0 |
| 3 | `c71eb68bd2cd4568a470e24e66423f95` | 9 | 3 | 0 | 0 | 0 |
| 4 | `478d4717b6e445088e936cd46f1d881e` | 10 | 2 | 0 | 0 | 0 |
| 5 | `120169c946d54e9aad1cdc2a97056ed1` | 9 | 3 | 0 | 0 | 0 |
| 6 | `2aeabb50a6294c2b87675119f77f7696` | 11 | 1 | 0 | 0 | 0 |
| 7 | `1e65fb6193c94ce7b061402695ed2040` | 11 | 1 | 0 | 0 | 0 |
| 8 | `066721079422476687759bd7c0fbd158` | 7 | 5 | 0 | 0 | 0 |
| 9 | `dc46cc00896c4277956e9794b6763cd9` | 10 | 2 | 0 | 0 | 0 |
| 10 | `1c5e274599d34c80aecc11b379d80ea8` | 4 | 0 | 0 | 0 | 0 |

The combined verdicts have SHA-256 `6c1cb1464d91f3f4e6568663bd067d171093df3633c73dc6777110963fce61c8`. The receipt builder stopped at `KB12-001`. The full verdict file and the census below retain every negative judgment and premise. A receipt check requires a receipt file.

## Finding classes

| Class | Meaning | Claims, premises, and omissions |
| --- | --- | --- |
| Page metadata | The cited sibling or hub does not establish a frontmatter field on the reviewed lesson. | KB12-001 |
| Request scope and access | The captured reference does not establish the namespace fallback, optionality, or access qualifier in the claim. | KB12-006, KB12-046, KB12-046.P2 |
| CLI output fields | The captured command reference omits an output column or value named in the claim. | KB12-017, KB12-027 |
| Container and rollout diagnosis | The sources omit an asserted image-pull event, log result, waiting reason, or interpretation of a rollout timeout. | KB12-019, KB12-021, KB12-021.P1, KB12-053, KB12-053.P2, KB12-081, KB12-084, KB12-084.P1 |
| Execution and routing scope | A command reference supports an operation but omits an executable precondition or the production routing boundary. | KB12-025 |
| Imperative and declarative workflow evidence | A navigation index or generated command reference omits the workflow semantics in the claim. | KB12-033, KB12-039, KB12-039.P1 |
| Lab setup and ownership evidence | The sources do not establish the asserted kind or Docker identity rules, failure phase, or exercise-specific safeguard. | KB12-058, KB12-059, KB12-061, KB12-061.P1, KB12-061.P2, KB12-061.P3, KB12-097 |
| Pinned image and tunnel behavior | The candidates omit image-specific paths, permissions, listening or HTTP behavior, or a required shell exit-status mapping. | KB12-088, KB12-089, KB12-091, KB12-093 |
| Container filesystem lifetime | The captured Pod Lifecycle excerpt omits what happens to files written inside a replaced container. | KB12-095, KB12-095.P2 |

## Verifier findings

### KB12-001, UNSUPPORTED

Page metadata. Page line 2–6.

> index.md supports module 1.2's title ('kubectl Basics') and relative slug ('module-1.2-kubectl-basics/'), but neither candidate non-circularly establishes sidebar.order: 3 (index.md only has order: 0 and no sibling page order is in KB12-001's candidates) or revision_pending: false (absent from index.md; citing module-1.2-kubectl-basics.md itself is circular).

### KB12-006, UNSUPPORTED

Request scope and access. Page line 33.

> Candidates support kubectl as an API client, kubeconfig contexts grouping cluster/user/namespace, current-context display, --context/-n flags, and unscoped listing using the current context's namespace outside a cluster. However, none of the five candidate sources states that an unscoped Pod listing falls back to the 'default' namespace when the context supplies none, nor explicitly documents a context's namespace parameter as optional.

### KB12-017, UNSUPPORTED

CLI output fields. Page line 67.

> The sole captured candidate source (kubectl api-resources) states that it prints supported API resources on the server and supports --namespaced filtering and sorting by name or kind, but it never mentions short names or documents default output columns showing short names or namespaced scope.

### KB12-019, UNSUPPORTED

Container and rollout diagnosis. Page line 73.

> While Images confirms ImagePullBackOff means a container could not start because Kubernetes could not pull the image and retries with an increasing back-off delay, none of the four candidate sources states or shows that kubectl describe pod reports a failed pull for the requested image (Debug Running Pods shows only successful pull events and FailedScheduling) or states that a never-started container has no application output to retrieve.

### KB12-021, UNSUPPORTED

Container and rollout diagnosis. Page line 89.

> Declared premise P1 is unsupported by the five captured candidate sources, blocking acceptance of this guidance even though P2 and P3 are supported.

### KB12-021.P1, UNSUPPORTED

Container and rollout diagnosis. Page line 89.

> None of the five candidate sources (Images, kubectl describe, kubectl set image, kubectl rollout status, Deployments) states or shows that Pod events report image pull failures or name the requested image.

### KB12-025, UNSUPPORTED

Execution and routing scope. Page line 97.

> Captured kubectl_exec and kubectl_port-forward docs support running a command in a container and forwarding local ports to a selected Pod (including via Deployment or Service), but no candidate source states that a kubectl exec executable must be present in the image (distroless README only notes distroless images omit shells/package managers and even mentions copying/downloading ldd) or addresses testing an Ingress route (debug-service only discusses Services and Network Policy Ingress rules).

### KB12-027, UNSUPPORTED

CLI output fields. Page line 105.

> Both candidate sources (kubectl_get and kubectl reference) document that -o wide outputs plain-text listings with additional information such as pod node name (placement), but neither candidate source mentions that -o wide includes IP addresses.

### KB12-033, UNSUPPORTED

Imperative and declarative workflow evidence. Page line 116.

> kubectl_create_deployment supports --dry-run=client with -o yaml printing the object without sending or creating it, and bash.1 supports output redirection truncating an existing file; however, manage-kubernetes-objects/ is only an index page of links, so none of the candidate sources substantiate that a manifest records desired state in a file that can be reviewed and applied against the target cluster.

### KB12-039, UNSUPPORTED

Imperative and declarative workflow evidence. Page line 128.

> Labelled Lesson advice (line 126). P2 is supported by kubectl delete, but P1 is unsupported: manage-kubernetes-objects/ is an index stub of titles without defining imperative commands, and kubectl_create_deployment/ never identifies kubectl create as imperative.

### KB12-039.P1, UNSUPPORTED

Imperative and declarative workflow evidence. Page line 128.

> Captured manage-kubernetes-objects/ only lists link titles ('Managing Kubernetes Objects Using Imperative Commands') with no prose, and kubectl_create_deployment/ never references imperative commands.

### KB12-046, UNSUPPORTED

Request scope and access. Page line 150.

> Labelled Lesson advice (line 148). P1 is supported, but P2 is unsupported because none of the captured sources establish the 'subject to access' qualifier for -A / --all-namespaces.

### KB12-046.P2, UNSUPPORTED

Request scope and access. Page line 150.

> kubectl get defines -A/--all-namespaces as listing across all namespaces while ignoring current context/--namespace, but none of the three captured sources discuss authorization, RBAC, or access-limited listing.

### KB12-053, UNSUPPORTED

Container and rollout diagnosis. Page line 197.

> Explicitly labelled lesson advice on line 197, but author premise P2 is UNSUPPORTED: debug-running-pod shows FailedScheduling and only successful Pulling/Pulled events, images describes ImagePullBackOff only as a Waiting status without mentioning events, and pod-lifecycle does not document failed pull events.

### KB12-053.P2, UNSUPPORTED

Container and rollout diagnosis. Page line 197.

> debug-running-pod shows FailedScheduling and normal Pulling/Pulled events, while images describes ImagePullBackOff only as a Waiting status; none of the captured sources documents failed pull events in Events.

### KB12-058, UNSUPPORTED

Lab setup and ownership evidence. Page line 232–239.

> While kind v0.33.0 flags, the pinned kindest/node:v1.37.0 digest, docker inspect --type/--format, and Bash =~ are supported, the captured docker inspect reference does not document the .Id Go template field or its 64-hex-character format contract, and the captured kind sources do not specify the general <cluster-name>-control-plane container naming convention beyond the default kind-control-plane example.

### KB12-059, UNSUPPORTED

Lab setup and ownership evidence. Page line 241–248.

> The captured Bash and kubectl sources support the labctl() function syntax, command builtin, --kubeconfig, --context, and kubectl version, but none of KB12-059's candidate_source_refs includes a kind source verifying that kind creates a kubeconfig context named kind-$LAB_CLUSTER for lab_setup && labctl version.

### KB12-061, UNSUPPORTED

Lab setup and ownership evidence. Page line 258.

> Advice label confirmed on line 258, but none of its three author-declared factual premises are supported by captured external sources.

### KB12-061.P1, UNSUPPORTED

Lab setup and ownership evidence. Page line 258.

> Captured kind Quick Start and createcluster.go note bootstrapping from a pre-built image and generic creation errors, but do not document image-download or bootstrap failure phases.

### KB12-061.P2, UNSUPPORTED

Lab setup and ownership evidence. Page line 258.

> Captured external kind and Docker docs cover naming and listing clusters but do not establish cluster-ownership proof semantics.

### KB12-061.P3, UNSUPPORTED

Lab setup and ownership evidence. Page line 258.

> This exercise-internal script behavior appears only in the reviewed lesson itself, which cannot serve as evidence for its own guidance premises.

### KB12-081, UNSUPPORTED

Container and rollout diagnosis. Page line 370.

> Two material parts lack support in KB12-081's 6 captured candidates: (1) `ErrImagePull` does not appear in any of the 6 candidates (only `ImagePullBackOff` is attested in `concepts/containers/images/`); and (2) none of the 6 candidates establishes that a rollout timeout leaves several possible causes (`concepts/workloads/controllers/deployment/` is absent from this claim's candidate_source_refs, and `kubectl_rollout_status` only documents `--timeout`).

### KB12-084, UNSUPPORTED

Container and rollout diagnosis. Page line 387.

> Labelled as lesson advice on line 387, but required premise P1 is unsupported by the external candidates: rollout status reports progress rather than why Pods are unready, and no external candidate establishes that Pod Events expose why replacement Pods are unready.

### KB12-084.P1, UNSUPPORTED

Container and rollout diagnosis. Page line 387.

> kubectl_rollout_status and deployment docs show rollout status reporting rollout progress/stuck state rather than why replacement Pods are unready; deployment docs show kubectl get pods (ImagePullBackOff) and Deployment events/conditions rather than Pod Events, and kubectl_describe only notes displaying related events (--show-events) without stating Pod Events explain unready replacement Pods. The reviewed page cannot support its own premise.

### KB12-088, UNSUPPORTED

Pinned image and tunnel behavior. Page line 409–412.

> While kubectl get --field-selector=status.phase=Running, jsonpath, kubectl wait --for=condition=Ready --timeout=60s, Bash ${parameter:?word} and test -r, kubectl exec, and nginx -v are supported, no captured candidate establishes that /usr/share/nginx/html/index.html exists inside nginx:1.30.8: the captured Dockerfile targets mainline 1.31.10 (not 1.30.8) and never mentions /usr/share/nginx/html or index.html, and nginx.8 gives only %%PREFIX%%.

### KB12-089, UNSUPPORTED

Pinned image and tunnel behavior. Page line 417.

> Although nginx.8 confirms nginx -v prints the version and kubectl get supports the placement/IP columns, no captured candidate or recorded lab observation establishes that /usr/share/nginx/html/index.html exists and is readable inside nginx:1.30.8 so the final command exits successfully. Docker Hub tag JSON gives only tag/digest metadata, the captured Dockerfile is for mainline 1.31.10 and omits that path, nginx.8 omits it, and no lab observation is included.

### KB12-091, UNSUPPORTED

Pinned image and tunnel behavior. Page line 427–433.

> Although the Bash syntax (printf, ${parameter:?word}, subshell function, local, coproc TUNNEL { exec ...; }, TUNNEL_PID) and kubectl exec -i / port-forward flags (--kubeconfig, --context, -n, --address 127.0.0.1, :80) are supported, the command assumes /usr/share/nginx/html exists as a writable webroot and that nginx:1.30.8 listens on port 80; none of KB12-091's four candidates provides any evidence about the nginx container's filesystem paths or listening port.

### KB12-093, UNSUPPORTED

Pinned image and tunnel behavior. Page line 441–454.

> While curl flags (--noproxy '*', --fail, --silent, --show-error, --max-time 5) and Bash features (BASH_REMATCH, command substitution newline stripping, kill default SIGTERM, wait 128+N status, trap - EXIT) are supported, two required facts lack candidate evidence: (1) no candidate or recorded lab observation proves nginx serves /usr/share/nginx/html/lesson.txt at HTTP /lesson.txt on port 80; (2) bash.1 states 128+N and default SIGTERM without specifying that SIGTERM is signal 15 (exit status 143).

### KB12-095, UNSUPPORTED

Container filesystem lifetime. Page line 464.

> Premise P1 is supported by kubectl port-forward documentation, but premise P2 is unsupported by the captured candidate sources, which blocks acceptance of this guidance claim.

### KB12-095.P2, UNSUPPORTED

Container filesystem lifetime. Page line 464.

> Pod Lifecycle documents that Pods are ephemeral, replacement Pods receive a new UID, and Pod-lifetime resources such as volumes are destroyed and created anew, but none of the captured candidates document container filesystems or establish that a file written inside a container's filesystem is absent in a replacement Pod (and the reviewed lesson cannot serve as evidence for its own guidance premise).

### KB12-097, UNSUPPORTED

Lab setup and ownership evidence. Page line 473–483.

> While docker/system/info supports 'docker info --format' and the 'ID' field, docker/inspect supports '--type container' and Go template '--format', and bash.1.html supports the shell constructs, none of the external candidate sources document the exact docker inspect container template field '.Id' or kind's '<cluster>-control-plane' container naming convention (the lesson text in git-object cannot establish external tool behavior).

## Editorial, lab, and deployment evidence

The final editorial review approved the page at `a36d1f1e7b17f04002386dfde8e888eb6af7b775`. Gemini 4 Neon High scored the lesson 33/40 and the lab 21/25. The archived original reply SHA-256 is `aaee2974fec5886fb1104ddea6b7659ddbbfb57ff68eb16274a126c53cecc293`. Its evidence approves all 30 guidance IDs. The runner supplied the guidance record, SHA-256 `9369823cdfefbcff6a6af9c43fc82c6d85dad02b2506e504cd1a5a49204478f9`, to the receipt builder. [Final editorial summary](https://github.com/kube-dojo/kube-dojo.github.io/pull/4330)

The main-push lab at `aa3d378ec75855c8c761f8402c97b32b679f139e` passed all 10 required blocks and finished all 35 statements. The retained artifact manifest binds the exact page and proof SHA-256 `48199a12690bb93b8550593d1cc6cbae93011a79976e629e9150154eaff3d30c`. [Main workflow and job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47770856034/job/146466726321)

Pages deployed the repair merge. The live smoke returned HTTP 200 and passed all five HTML checks at `2026-12-07T07:31:31Z`. The smoke record SHA-256 is `20bf48e008b0bdaa8a2696190e6cc968fd1b0e8b01e67041eb4e35d38a6b921d`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47770855921) · [Smoke record](2026-12-07-kubernetes-basics-module-1.2-round1-deployed-smoke.json)

## Excluded replies

Batch 3 cited snapshot digests that differed from the packet. Its replacement kept the same claim verdicts. Batch 6 cited the lesson itself for three guidance premises. Its valid replacement recorded `KB12-061` as unsupported. This was the first round, so there was no prior verdict set to adjudicate. Batch 8 had one malformed digest in `KB12-092`. Its replacement corrected that citation and preserved every verdict. The evidence archive retains all three excluded replies.
