# Kubernetes Basics 1.1 source verification fix round 1

The source receipt builder refused a receipt for **Your First Cluster** with `claim_verdict`. The final set has 82 supported and 5 unsupported claims out of 87. It has 0 contradictions, 0 unreadable claims, and zero omissions. [Combined verdicts](2026-12-07-kubernetes-basics-module-1.1-fix1-source-verdicts.json)

## Inputs

The English lesson has Git blob `e7f2a4030d56c718dc03afb2c4a618e9b9e1cb2e` and SHA-256 `9afc932edf54164e50472dabae1872b3f245f55a321a5fee48c2fb3e03686aee` at repair merge `ad1bdf0bffd7ade9b4472c15acfb9c5df76fff68`. The canonical seed has SHA-256 `85a5d43caa693716b402e331342b51ced6aca11c21644af66dc4762742524a77`. [Repair PR #4350](https://github.com/kube-dojo/kube-dojo.github.io/pull/4350) · [Repair record](2026-12-07-kubernetes-basics-module-1.1-fix1-repair.md)

The builder on main reproduced packet `88d65948b1ddfd08f029d6b9a26a26599fbb2c1281cbda79c7cf5948023a1275` byte for byte. It reopened 82 claims and added five, with zero carries. The earlier round reported four omissions, so batch 1 checked the whole lesson. The retained source replay verified 82 upstream captures and rederived the one recorded redaction. [Round 1 record](2026-12-07-kubernetes-basics-module-1.1-round1-round-record.md) · [Source receipt procedure](../source-receipt-procedure.md)

## Batch results before adjudication

Gemini 4 Neon High supplied all eight AGY replies at unpublished pin `b256c2b0877b5ba6b0fdfd2446e3691b755d6b85`. Concurrency peaked at two. Each reply passed the model, packet, claim coverage, and literal quote checks.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Unreadable | Omissions |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | `0d156c4009644e10af7975a0547c2f97` | 11 | 1 | 0 | 0 | 0 |
| 2 | `3c2014962a624a3f854c5dabb58936e1` | 12 | 0 | 0 | 0 | 0 |
| 3 | `56e87d05e9c046079d1d9a54b881815d` | 12 | 0 | 0 | 0 | 0 |
| 4 | `e6f6fb21fea6411cb8edc9509bde7046` | 11 | 1 | 0 | 0 | 0 |
| 5 | `497538d0a2a545ebac88678398695dd6` | 11 | 1 | 0 | 0 | 0 |
| 6 | `d9e1f5618e1f473e88c39332d5e789e3` | 12 | 0 | 0 | 0 | 0 |
| 7 | `cf470b38a8f14df18c3e9cc9b8d014a8` | 12 | 0 | 0 | 0 | 0 |
| 8 | `8f1046224626455fb33f1df331da325a` | 1 | 2 | 0 | 0 | 0 |

The combined verdicts have SHA-256 `b936eb2f9bfab0b4bb3ccc034e9044f28c0696aaadc44360ca28bd7052c0b6f9`. Neon supported `KB11-002` as an explicitly labelled planning estimate. Its rationale cites the committed estimate and the arithmetic for both ends of the range.

## Adjudication

`KB11-044` changed from `SUPPORTED` to `UNSUPPORTED` at an unchanged claim digest. Claude Opus 5.5 independently returned `UNSUPPORTED` on blind packet `647e87a13b035faca03ce8f70f073ffec597a09e9112c7a1836b8c2121bd196a`. The adjudication run nonce is `8f023139ea88426c88668de83438380f`. The combined verdicts retain the decision and the provenance of both earlier judgments.

## Finding classes

| Class | Meaning | Claim and premise IDs |
| --- | --- | --- |
| Published lesson metadata | The attached sources do not independently establish all lesson frontmatter or browser scenario fields. | `KB11-001`, `KB11-086` |
| Docker port and API endpoint | The attached sources leave a gap between the published Docker port, the kind kubeconfig, and the API endpoint seen by kubectl. | `KB11-044`, `KB11-044.P2` |
| CLI operands and option syntax | The attached sources omit support for a container ID as a `docker port` operand or `--` as the `rmdir` end-of-options marker. | `KB11-050`, `KB11-085` |

## Verifier findings

### KB11-001, UNSUPPORTED

Published lesson metadata. Lesson lines 8–12.

> Schema fields match src/content.config.ts, duration ('25 min') matches index.json ('25 minutes'), environment ('kubernetes') matches imageid 'kubernetes-kubeadm-1node', and id matches the kubedojo-labs path. However, no non-circular candidate verifies url 'https://killercoda.com/kubedojo/scenario/prereq-k8s-1.1-first-cluster' (only the reviewed page contains it, which is circular), and index.json states no difficulty ('beginner' is only an allowed schema enum in content.config.ts).

### KB11-044, UNSUPPORTED

Docker port and API endpoint. Lesson line 228.

> Line 228 sits under the page's '### Hints' heading (line 226). That heading labels it as a hint for the exercise, so it is advice: 'Compare what the host publishes with what the client sees.' The captured kind docs support the first factual premise, that a kind node is a container on a Docker host. The cited docker port and kubectl cluster-info pages describe what each command displays. The advice depends on a link between those two outputs: that kind exposes the node's API server through a port Docker publishes on the host, and that this published host port is the endpoint kubectl uses (P2). No captured source establishes that link. The kind page says the API server listens on a random open port at 127.0.0.1. It does not say that this is a Docker port mapping of the node container, or that the generated kubeconfig points kubectl at it. Its only reference to a host port forward for the API server covers IPv6 clusters on Docker for Windows or Mac. Neither command reference mentions kind. P2 is unresolved, and that blocks support for the advice.

### KB11-044.P2, UNSUPPORTED

Docker port and API endpoint. Lesson line 228.

> The docker port page only says the command lists a container's port mappings. The kubectl cluster-info page only says the command displays control-plane addresses. On the kind page, 'By default the API server listens on a random open port' gives a host listen address and port. It never says that kind implements this as a Docker-published mapping of the node's API port, or that kubeconfig or kubectl targets that mapping. The phrase 'must use' is also stronger than any captured source supports: kubectl uses the server in the selected kubeconfig context.

### KB11-050, UNSUPPORTED

CLI operands and option syntax. Lesson lines 287–295.

> Most commands, flags, templates, and Bash constructs in lines 287-295 are supported (kind get clusters, grep -Fxq, kind create cluster flags/digest, docker inspect '{{.Id}}' on '<cluster>-control-plane', kubectl cluster-info/get nodes/get pods, 6443/tcp). However, line 293 runs 'docker port "$primary_id" 6443/tcp' with a container ID, and no candidate attached to KB11-050 documents that docker port accepts a container ID: docker/container/port/ gives only placeholder CONTAINER with name-only examples ('docker port test 7890/tcp'), docker/inspect/ scopes ID-or-name matching only to docker inspect, and neither containers/run/, daemon/container.go, nor CLI port.go is attached.

### KB11-085, UNSUPPORTED

CLI operands and option syntax. Lesson lines 379–382.

> Fenced bash cleanup block at lines 379-382 (not a Lesson guidance prose label). The Bash constructs in lines 379-381 (`[[ ... ]]`, `-d`, `-f`, `&&`, quoted `==`, `||`, `exit 1`, `if ...; then ...; fi`, `for ... in ...; do ...; done`), `rm --` in lines 380-381 (`rm -- -foo` in rm.1.html), and `rmdir` removing an empty directory are supported by bash.1.html, rm.1.html, and rmdir.1.html. However, line 382 invokes `rmdir -- "$lab_dir"` with the `--` end-of-options delimiter, and rmdir.1.html documents only `--ignore-fail-on-non-empty`, `-p`/`--parents`, `-v`/`--verbose`, `--help`, and `--version` without mentioning `--` (or POSIX/GNU common option termination). Neither bash.1.html (which covers `--` only for bash itself and notes builtins like `echo` do not treat `--` as end of options) nor rm.1.html establishes that `rmdir` accepts `--`. Because the attached candidates do not support `rmdir --`, the claim is UNSUPPORTED.

### KB11-086, UNSUPPORTED

Published lesson metadata. Lesson lines 2–6.

> YAML frontmatter block at lines 2-6 (`title`, `slug`, `revision_pending: false`, `sidebar.order: 2`). Of the two candidates, `src/content/docs/prerequisites/kubernetes-basics/module-1.1-first-cluster.md` is the reviewed page itself and is circular evidence for its own frontmatter. The only non-page candidate, `src/content.config.ts`, defines `revision_pending: z.boolean().optional()` and configures the `docs` collection loader under `content/docs/` using imported `docsSchema` from `@astrojs/starlight/schema`, but does not define `title`, `slug`, or `sidebar.order` (no Starlight `docsSchema`/frontmatter documentation is attached), nor is any hub index or sibling page attached to verify the title, slug, or `sidebar.order: 2` placement. Because the attached non-circular evidence does not support the `title`, `slug`, and `sidebar.order: 2` declarations, the claim is UNSUPPORTED.

## Neon findings before adjudication

### KB11-044, UNSUPPORTED

Docker port and API endpoint. Lesson line 228.

> Labeled '### Hints' (L226). P1 is supported, but P2 is UNSUPPORTED by the three attached candidates (none connects Docker's published host port to kind's kubeconfig or proves kubectl must use it; provider.go and kubeconfig docs are absent). An unresolved premise blocks support.

### KB11-044.P2, UNSUPPORTED

Docker port and API endpoint. Lesson line 228.

> None of the three attached candidates supports this premise: kind Configuration documents apiServerAddress/apiServerPort without mentioning kubectl, kubeconfig, or docker port; docker container port only documents generic container port mappings; kubectl cluster-info only says it displays control-plane addresses and inherits --server.

## Published lesson and lab

The Pages workflow served the repaired lesson over HTTP 200 and all five content checks passed. [Deployed smoke](2026-12-07-kubernetes-basics-module-1.1-fix1-deployed-smoke.json) · [Pages run 47815432133](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47815432133)

The main-push lab job ran at `ad1bdf0bffd7ade9b4472c15acfb9c5df76fff68`. All eight blocks passed. The retained artifact binds the same page and proof digests, and all 76 statement digests matched its index. [Lab run 47815432123](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47815432123/job/146616309597)
