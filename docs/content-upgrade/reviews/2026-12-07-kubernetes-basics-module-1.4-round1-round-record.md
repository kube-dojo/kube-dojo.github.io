# Kubernetes Basics 1.4 source verification round 1

The source receipt builder refused acceptance for **Deployments** with `claim_verdict` at `KB14-005`. Gemini 4 Neon High supported 72 of 87 claims and found 15 unsupported. Eight guidance premises lacked support. The whole-page census reported zero omissions. The review found no contradicted or unreadable claims. [Combined verdicts](2026-12-07-kubernetes-basics-module-1.4-round1-source-verdicts.json)

## Frozen inputs

The English lesson has Git blob `293a9c6f0304779e3e03414eb01d12515734d156` and SHA-256 `15ee5799f222ebf4d1a4ba3f65f82e4c1fc31177fcda6433f5f12e21004068d2` at repair merge `a4de65239f6580975a3370909437e285a8d321da`. [Repair PR #4345](https://github.com/kube-dojo/kube-dojo.github.io/pull/4345)

The canonical seed SHA-256 is `99e57c5b80918f815b4452a84e213015102d67a11923ee71346404a68fbcd396`. The seed has 87 claims, including 24 labeled as author guidance, and 71 source snapshots. All 59 retained captures matched the seed in a fresh replay, including two with redactions. The single link waiver covers the optional Killercoda scenario in `KB14-002`. [Canonical seed](../../citation-seeds/prerequisites-kubernetes-basics-module-1.4-deployments.json) · [Repair record](2026-12-07-kubernetes-basics-module-1.4-source-repair.md)

The builder from main reproduced packet SHA-256 `f101b168e7fbee800eae6cef0db5c81184bcff462dc0e7839eaf12bb6ee30555`. The reduced packets shared unpublished Git pin `78738f3e90c0352c5afa769ced12f19d4d84c599`. Batch 1 independently checked the entire 486-line page for omissions. [Source receipt procedure](../source-receipt-procedure.md)

## Validated batches

All accepted replies used `gemini-4-neon-high` through AGY, attested by the provider stream. At most two batches ran concurrently.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Unreadable | Omissions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `98dd66096e944ec7891d65ef324f914d` | 11 | 1 | 0 | 0 | 0 |
| 2 | `b02824e3dd6d4a9eb18621ea7a32f2f4` | 10 | 2 | 0 | 0 | 0 |
| 3 | `12012de3a65b4eb6a4346ce18bbae13a` | 12 | 0 | 0 | 0 | 0 |
| 4 | `d90e72a00c4d4221b45540891662206c` | 11 | 1 | 0 | 0 | 0 |
| 5 | `ad4c8db4f59346548e785a944948b2cd` | 8 | 4 | 0 | 0 | 0 |
| 6 | `8b4dc7bee61e468ab8ffa129e90b18c9` | 10 | 2 | 0 | 0 | 0 |
| 7 | `cc19c73cbbd04303bec149b60be1ea2f` | 7 | 5 | 0 | 0 | 0 |
| 8 | `da933f6064024240b1c05681b5651d5a` | 3 | 0 | 0 | 0 | 0 |

The combined verdicts have SHA-256 `76884021755d2ad5b2c96ae639dc7497dade1b3dc9fb10b7996d17ac0fc4fb84`. This was the first verification round, so there were zero verdict flips. The refusal produced no source receipt for `check`.

## Finding classes

| Class | Meaning | Claims and premises |
| --- | --- | --- |
| Prerequisite shell version | The captured Bash manual describes the syntax but does not establish the Bash 4 minimum. | KB14-005 |
| Probe failure and readiness Events | The sources describe readiness conditions or probe behavior without establishing the stated failure Event or diagnostic field. | KB14-014, KB14-014.P2, KB14-066, KB14-066.P5 |
| Deployment creation model | The captured CLI references omit the imperative and declarative meanings and the role of desired state. | KB14-015 |
| Image pull and scheduling Events | The candidates omit an explicit image-pull Event or the FailedScheduling reason. | KB14-040, KB14-040.P2, KB14-068, KB14-068.P3 |
| Lab container and context identity | The candidates omit Docker container identity or the kind naming rule a lab command relies on. | KB14-051, KB14-052, KB14-075, KB14-076, KB14-077.P1 |
| Setup and cleanup control flow | The candidate set lacks external evidence for the lab sequence or guard used in a guidance premise. | KB14-054, KB14-054.P4, KB14-077, KB14-077.P3 |
| Resource short names | The selected command references omit the resource aliases the exercise uses. | KB14-059, KB14-073 |
| Cleanup command coverage | The claim candidate set omits the commands used to match the cluster name and remove workspace files. | KB14-075 |
| Application log evidence | The candidates omit Pod log inspection as a source of application debugging evidence. | KB14-078, KB14-078.P3 |

## Verbatim verifier findings

### KB14-005, UNSUPPORTED

Page line 18. Classes: Prerequisite shell version.

> Captured candidates support the Module 1.3 link (module-1.3-pods.md), Kubernetes 1.35 as the minimum supported minor (docs/pins/kubernetes.yaml), kind and kubectl usage (kind quick-start), local Unix-socket Docker daemon access (Docker CLI reference), and container image pulling (Kubernetes Images docs). However, no candidate establishes the specific 'Bash 4 or newer' minimum version requirement: bash.1.html is the GNU Bash 5.3 manual, documents case modification (${parameter,,pattern}) without stating which version introduced it, and mentions Bash-4.0 only for shell compatibility mode (compat40), which the exercise does not use.

### KB14-014, UNSUPPORTED

Page line 54. Classes: Probe failure and readiness Events.

> Line 54 carries the explicit '**Lesson advice.**' label. P1, P3, and implied I1 are supported, but necessary premise P2 fails: candidates support Waiting/ImagePullBackOff status and kubectl describe for image pull errors, yet none establishes that Pod status or Events report probe failures or identify a failed readiness probe (probes/ only states Ready is set to false and shows ProbeWarning only for successful HTTP-redirect probes).

### KB14-014.P2, UNSUPPORTED

Page line 54. Classes: Probe failure and readiness Events.

> images/ and debug-pods/ show Waiting/ImagePullBackOff status and kubectl describe for image pull errors, but no candidate states that Pod status or Events report probe failures or identify a failed readiness probe; probes/ only states a failed readiness probe sets Ready to false and mentions ProbeWarning solely for successful redirect probes.

### KB14-015, UNSUPPORTED

Page line 60. Classes: Deployment creation model.

> Candidates support kubectl create deployment, kubectl apply with manifests, and --dry-run=client -o yaml printing without sending, but none of the three candidates (kubectl_create_deployment, kubectl_apply, quick-reference) mentions or defines imperative creation, declarative creation, or manifests recording desired state.

### KB14-040, UNSUPPORTED

Page line 142. Classes: Image pull and scheduling Events.

> Line 142 is labeled Lesson advice. P1 and P3 are supported, but necessary premise P2 ('A failed pull is visible in Pod Events') is UNSUPPORTED: none of the four captured candidates states or shows image pull failures in Pod Events rather than container Waiting status.

### KB14-040.P2, UNSUPPORTED

Page line 142. Classes: Image pull and scheduling Events.

> No captured candidate establishes that a failed image pull appears in Pod Events. debug-pods states kubectl describe checks 'the current state of the Pod and recent events' and is 'informative' for Waiting pods (most commonly failed image pulls), without attributing pull failures to Pod Events rather than container Waiting status; images documents ImagePullBackOff only as a Waiting status; deployment and replicaset show no Pod Events.

### KB14-051, UNSUPPORTED

Page line 208–213. Classes: Lab container and context identity.

> kind create cluster flags, KIND_EXPERIMENTAL_PROVIDER=docker, pinned v1.37.0 node digest, docker inspect --type/--format flags, and Bash =~ regex are supported. Two material parts lack candidate support: (1) none documents that docker inspect exposes a top-level .Id field ({{.Id}}) returning the 64-hex container ID (docker/inspect never mentions .Id or container JSON schema); (2) none documents the general <cluster-name>-control-plane container naming convention for custom --name clusters (kind Quick Start only gives kind-control-plane as an example for the default cluster).

### KB14-052, UNSUPPORTED

Page line 215–218. Classes: Lab container and context identity.

> Bash syntax (function, [[ -n ... && -s ... ]], ||, { ...; }, command, "$@") and kubectl flags (--kubeconfig, --context, --namespace) are supported. However, --context "kind-$DLAB_CLUSTER" relies on kind naming kubeconfig contexts kind-<cluster-name>, and none of KB14-052's four candidates mentions kind or that context naming convention.

### KB14-054, UNSUPPORTED

Page line 228. Classes: Setup and cleanup control flow.

> Line 228 carries **Lesson advice.**. Premises P1-P3 are supported by external candidates, but P4 ('Setup records an ID only after kind returns success.') is UNSUPPORTED because the reviewed page cannot support a factual guidance premise and no external candidate documents Setup's control flow or Bash || return 1.

### KB14-054.P4, UNSUPPORTED

Page line 228. Classes: Setup and cleanup control flow.

> The reviewed page (git-object://293a9c6f...) cannot support a factual guidance premise, and no external candidate of KB14-054 documents Setup's control flow or Bash || return 1.

### KB14-059, UNSUPPORTED

Page line 283–287. Classes: Resource short names.

> sed s/regexp/replacement/, kubectl apply --dry-run=server -f -, kubectl apply -f, kubectl rollout status deployment/web --timeout=120s, and kubectl get comma-separated types with -o wide are supported. However, dlab get deploy,rs,pods -o wide uses the resource short names deploy and rs, and none of KB14-059's six captured candidates documents deploy or rs as kubectl resource names (kubectl get defers to kubectl api-resources and only uses deployments.apps, deployments.v1.apps, rc,services, and pods).

### KB14-066, UNSUPPORTED

Page line 355. Classes: Probe failure and readiness Events.

> P1-P4 are supported, but the advice contrasts 'a scheduling Event and a readiness Event' for an unready replacement; no candidate source establishes a readiness failure Event (implied P5).

### KB14-066.P5, UNSUPPORTED

Page line 355. Classes: Probe failure and readiness Events.

> probes docs state a failed readiness probe sets Ready=false and only show ProbeWarning for successful HTTP redirects; no candidate source establishes a readiness failure Event.

### KB14-068, UNSUPPORTED

Page line 364. Classes: Image pull and scheduling Events.

> P1 and P2 are supported, but declared premise P3 is unsupported because no candidate source mentions FailedScheduling (or a specific image-pull Event).

### KB14-068.P3, UNSUPPORTED

Page line 364. Classes: Image pull and scheduling Events.

> Captured sources document Waiting/ImagePullBackOff and scheduler messages for Pending Pods, but never mention FailedScheduling or an explicit image-pull Event.

### KB14-073, UNSUPPORTED

Page line 402–407. Classes: Resource short names.

> Factual command block. Rollout history, rollout undo, rollout status --timeout=120s, get deployment web -o wide, and global --kubeconfig/--context/--namespace flags match the supplied kubectl references. However, line 406 runs dlab get rs "$DLAB_BAD_RS", and none of KB14-073's six candidates documents rs as a kubectl resource type or shortname for ReplicaSet (the kubectl overview table mapping replicasets to rs is not among this claim's candidates).

### KB14-075, UNSUPPORTED

Page line 416. Classes: Lab container and context identity, Cleanup command coverage.

> Mixed factual claim describing dlab_cleanup's behavior. While the lesson script shows the guard order and early returns, its external operational claims are not fully supported by external candidates: docker/inspect never documents the .Id Go-template field used to read the node container ID, kind quick-start only cites kind-control-plane as an example rather than <cluster-name>-control-plane for custom cluster names, and grep, rm, and rmdir are absent from KB14-075's candidates.

### KB14-076, UNSUPPORTED

Page line 422–451. Classes: Lab container and context identity.

> Factual Bash cleanup block. Bash syntax/builtins, KIND_EXPERIMENTAL_PROVIDER=docker, kind get clusters, kind delete cluster --name/--kubeconfig, grep -Fxq, rm --, rmdir, and docker info --format with JSON field ID are supported. However, line 432 uses docker inspect --type container --format '{{.Id}}' "$DLAB_CLUSTER-control-plane", and no candidate documents that docker inspect exposes container IDs under .Id or that kind names custom-named clusters' control-plane containers <cluster-name>-control-plane (quick-start gives only kind-control-plane as an example).

### KB14-077, UNSUPPORTED

Page line 456. Classes: Setup and cleanup control flow.

> Line 456 carries the explicit '**Lesson advice.**' label. Premise P2 is supported by rmdir(1), but necessary premises P1 and P3 are unsupported by external candidates (the reviewed lesson cannot support factual guidance premises).

### KB14-077.P1, UNSUPPORTED

Page line 456. Classes: Lab container and context identity.

> docker CLI docs confirm contexts select the daemon socket and docker system info shows distinct daemon IDs, but no external candidate for KB14-077 establishes that a lab/kind node is a container whose container ID changes upon node replacement (docker/inspect treats node as a separate object type and does not document container ID changes).

### KB14-077.P3, UNSUPPORTED

Page line 456. Classes: Setup and cleanup control flow.

> The reviewed lesson (git-object://293a9c6f0304779e3e03414eb01d12515734d156) cannot support factual guidance premises, and no external candidate describes dlab_cleanup or its daemon/node mismatch checks (rmdir(1) covers only non-empty directory removal failure).

### KB14-078, UNSUPPORTED

Page line 465. Classes: Application log evidence.

> Line 465 carries the explicit '**Lesson advice.**' label. Premises P1, P2, and P4 are supported, but necessary premise P3 ('Pod logs can add application evidence.') is unsupported by the three captured candidates.

### KB14-078.P3, UNSUPPORTED

Page line 465. Classes: Application log evidence.

> None of KB14-078's three candidates documents inspecting Pod logs (e.g. kubectl logs) for application debugging evidence: Debug Pods defers running-Pod debugging to the uncaptured Debug Running Pods page, Deployments does not mention logs, and Probes mentions application logs only regarding >10KiB httpGet probe connection resets.

## Editorial, lab, and deployment evidence

Gemini 4 Neon High scored the lesson 34/40 and the lab 21/25 on editorial head `841efe5b0b382390a7987e50ed5a5a3277f5f732`. The editorial reply SHA-256 is `4ad48d3ede1d75983e69819d41894be9edaaba11d576ecea2506af5de4143684`. A comparison of the page, proof, and all 24 guidance claims bound the same approval to the final preparation head. The runner supplied the guidance record, SHA-256 `7f3e601d05dc21314a182a1029fd5ba2bc936d8e8111301911386f0ee19829e2`, to the receipt builder. [Final editorial summary](2026-12-07-kubernetes-basics-module-1.4-source-repair.md#formal-review-repair)

The main-push lab at `a4de65239f6580975a3370909437e285a8d321da` passed seven blocks. The runner verified all 71 observation records, including 47 exercise statements. The manifest binds the exact page and proof SHA-256 `ad8e00dd23544b9cbc00598f6077a53dfff412237db0892283107ef4aff5cf32`. [Main workflow and job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47808278636/job/146591759273)

The active Pages deployment had the frozen page bytes at `b7c12d1acbf18d498c7ebb18dd740314599c74f0`. The smoke returned HTTP 200 and passed all five HTML checks at `2026-12-07T11:41:19.171963+00:00`. The smoke record SHA-256 is `7e1ab254ddba3bea72a9d0be3fd497e811892328bb6928e16a82ae1746a961ea`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47809064026) · [Smoke record](2026-12-07-kubernetes-basics-module-1.4-round1-deployed-smoke.json)

## Excluded attempts

The first provider run for batch 4 exited without a usable reply. The first reply for batch 5 failed the literal quote check for `KB14-050`. The quotation crossed a redaction marker in the cited snapshot. Valid replacements supplied both batches on the same packet pin and verifier identity. The archive retains both excluded attempts.
