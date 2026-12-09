# Modern DevOps 1.6 fix-1 source repair (#2278)

This record repairs every negative of the Modern DevOps 1.6 round-1 source verification ([round record](2026-12-09-modern-devops-module-1.6-round1-round-record.md), [PR #4607](https://github.com/kube-dojo/kube-dojo.github.io/pull/4607)): 32 claims and 12 premises in thirteen classes. It also checks every other page statement of each class. It then answers review round 1 and editorial 1 of the repair PR. Fix round 1 re-verifies the repaired page and seed against the round-1 verdicts as the prior set.

## Author

Claude Opus 5.5 (`claude-opus-5-5`, Anthropic) wrote this repair in dispatch task `turn-kd-40-md16fix1`. Every commit of the repair carries the trailer `X-Agent: claude/turn-kd-40-md16fix1`. The same model and family wrote the lesson and the seed this repair starts from ([source repair record](2026-12-09-modern-devops-module-1.6-source-repair.md)). The round-1 verifier was GPT-6.2 Sol (OpenAI), outside this family.

## Inputs

- Parent seed: `docs/citation-seeds/prerequisites-modern-devops-module-1.6-devsecops.json` at `e2823447d`, SHA-256 `eb1375d37c4e520db56861f171e5d362dea61d18b1dff2265258ff7fc4684a1c`, 166 claims and 61 sources.
- Parent page: SHA-256 `2c4090baf36d1b07a95ef41d1c943122d64dae8b68d2b6b2b8c2ef44d9da6dbf`, 887 lines.
- Prior verdicts: [round-1 verdicts](2026-12-09-modern-devops-module-1.6-round1-source-verdicts.json), SHA-256 `c9d1e6c85811814f3091031ab756fd34f3cd42f82205a41c64135df1cbf191d5`.
- Rebuild proof: the preparation's claim proposals rebuild the parent seed exactly on the parent page once each capture path is remapped to the retained capture with the same URI and snapshot digest. The one exception is two sibling pages that changed on `main` since (Modern DevOps 1.2 and 1.5). Their `git-object` candidates now bind to today's blobs, so `MD16-C001` and `MD16-C004` return as `source_changed`.

## Classes and dispositions

Each member is disposed of in the table below. "Census" lists the other page statements of the same class and what happened to each. Line numbers are those of the final page.

| Class | Members | Disposition | Census |
| --- | --- | --- | --- |
| 1 Pod Security level rule outside the admission candidate | `MD16-C040`, `MD16-C041`, `MD16-G001` (+I1), `MD16-G018` (+I1) | The Pod Security Standards capture is now a candidate of all four. `MD16-G001` names the level (`baseline`) and adds premise P5, "Privileged Pods disable most security mechanisms and must be disallowed". `MD16-G018` names `baseline` or `restricted` and adds premises P7 and P8 (restricted includes baseline). The exemption condition the I1 premises name is taught in a new paragraph (`MD16-C144`, line 176). The rejection statements say "non-exempt" or "unless an exemption applies", with exemption premises `MD16-G001.P6`, `MD16-G018.P11` and `MD16-G011.P14`. | The other privileged or Pod Security level statements (lines 18, 21, 64, 117, 120, 178, 357, 511, 515, 560, 883 and 885) cite the Standards, state only what the admission page states, or are task instructions. The Q2 answer (`MD16-C073`) and the tool diagram's enforce node also carry the exemption condition. |
| 2 Image pull rule stated without its condition | `MD16-C021`, `MD16-G004` (+P2, +I1) | `MD16-C021` states the defaults: `IfNotPresent` for a reference with a digest and no tag; `Always` for `:latest`, or for no tag and no digest; the credential-verification exception with its kubelet setting. `MD16-G004` drops the restart sentence and premise P2; it keeps the pin advice and its tag-moves premise. | `MD16-C023` (line 78) dropped its unconditional "pulled only if not already present" clause. The Q1 answer ties every-launch pulls to `Always`. After review round 2, `MD16-C020` (line 70) and the mistakes row `MD16-C069` (line 376) say Kubernetes assumes `latest` only when a reference has neither a tag nor a digest. The other tag, digest and `latest` statements (lines 72, 78, 380 and 384, the risk map's tag node and every manifest's digest-pinned image) state the case they name. |
| 3 RBAC reach beyond the Role | `MD16-G009` (+I2, +I4) | The advice drops "can do only those things". It now says the Role limits what this binding grants, and that the account still has API discovery permissions. RBAC permissions are additive across other bindings, and a cluster that runs another authorizer beside RBAC, such as ABAC, can allow other requests. The Role leaves out `escalate` and `bind`, which, with permission to create or update roles or bindings, let a subject grant permissions it does not hold. Premises P5–P8 cite the RBAC page's ServiceAccount permissions, parallel authorizers and privilege-escalation sections. | The other `cluster-admin` statements (lines 228, 361, 375, 404–408 and 803) describe what a binding grants, not everything an identity can do. |
| 4 NetworkPolicy isolation stated too absolutely | `MD16-C051`, `MD16-C053`, `MD16-C105` | The egress sentence and the diagram's egress branch add the node exception ("traffic to and from the node where a Pod is running is always allowed") and reply traffic for allowed connections. The Task 4 hint says a listed value isolates only its direction, and that the default applies only when no `policyTypes` are specified. | The default-deny ingress text (`MD16-C054`) keeps connections from each pod's node. The Task 4 answer (`MD16-C109`) keeps traffic to the pod's own node and replies on allowed connections. Q5 and the risk map's NetworkPolicy node state no exhaustive rule. |
| 5 Risk tied to a control or phase the source places elsewhere | `MD16-C010`, `MD16-C018`, `MD16-G011` (+I4) | The scenario's third risk is now list access, which the question's third check stops. Unencrypted storage is a separate risk with its own control, encryption at rest. The lifecycle diagram's Runtime node names the three runtime areas, and a dashed branch from Runtime names the runtime phase's Networking and security section (NetworkPolicy or a service mesh). The risk map covers each risk named in the Evaluate outcome and the opening scenario. It adds rows for a base64 manifest, Secret data in etcd (encryption at rest), list access and a `cluster-admin` binding, with premises P9–P13, and now lays out left to right. | The table's Runtime row (`MD16-C017`) names the three areas, and the new sentence `MD16-C142` places networking within the runtime phase after them. The NetworkPolicy section heading is now "Networking and security: NetworkPolicy". `MD16-G003`, the outcomes and the tool-routing advice assign no other risk to another phase. |
| 6 Runtime and late-phase detection without a stating source | `MD16-G002` (+I1), `MD16-G011.I3`, `MD16-G012`, `MD16-G018.I3` | `MD16-G002` drops "for what the earlier ones cannot see" and rests on the Shift Left entry's "throughout the development lifecycle". The map's runtime row is now "What a running process does" mapped to Falco's syscall events. The tool diagram's before-deploy group drops Trivy's Kubernetes target; a node outside the groups says Trivy also lists Kubernetes as a scan target. `MD16-G012` is reclassified as a factual claim, as the round-1 verifier judged it (the diagram carries no advice label). `MD16-G018` keeps the late scan on the glossary's "throughout" and on what the Trivy README lists (Kubernetes target, known vulnerabilities); premises P9 and P10 cite the Trivy README, now a candidate. | `MD16-G001`'s runtime clause and the admission diagram's syscall node cite Falco's "observes events, such as syscalls". The transfer answer (`MD16-G023`) no longer lists Trivy's Kubernetes target under admission. |
| 7 Gatekeeper admission timing not in the pinned README | `MD16-C111`, `MD16-G023` (+I3) | New capture: the Gatekeeper v3.23.1 introduction (`website/docs/intro.md`), which says "Gatekeeper is a validating and mutating webhook" and that admission controller webhooks "are executed whenever a resource is created, updated or deleted". It is a candidate of `MD16-C111`, `MD16-G023`, `MD16-G012`, `MD16-C061` and the new Sources line `MD16-C143`. The Gatekeeper row quotes it with a link. `MD16-G023`'s premise P6 (constraints) becomes P8 (webhook), and P9 adds Kubescape's lifecycle span. | Line 113's "can enforce policy" cites the Standards page. The tool diagram's admission node now names the webhook. The snapshot introduction and the transfer card speak of each row's pinned documentation, not only its README. |
| 8 Exercise checks continue after a failed check | `MD16-C092`, `MD16-C093`, `MD16-C097`, `MD16-C098`, `MD16-C102`, `MD16-C107` | Tasks 1–4 each run in one function (`dso_task1` … `dso_task4`). The function writes its manifests and then runs its checks, returning at the first failed command, so the success line prints only after every step passed. Each lookup's exit status is checked apart from its output. Task 2 accepts a ReplicaSet in the documented `[DEPLOYMENT-NAME]-[HASH]` name format whose `pod-template-hash` label equals that HASH, so a retried template's earlier ReplicaSet also matches. The wait loop stops on a failed `sleep` and does not sleep after its twelfth try. The prose (`MD16-C087`, `MD16-C093`, `MD16-C098`, `MD16-C103`, `MD16-C108`) describes that behaviour, including the 180-second `rollout status` timeout. | Setup returns when a namespace creation fails and prints `Setup complete` last. Cleanup already returned on every failure. The success criteria (`MD16-C113`) name a ReplicaSet the Deployment created. |
| 9 Exercise prose that the commands or shell contradict | `MD16-C087`, `MD16-C096`, `MD16-G019` (+I2) | `MD16-C087`: commands take their namespace from the manifest, from `-n`, or from the namespace name. `MD16-C096` states the real order: a Pod check before each ReplicaSet look, then the events and ReplicaSet reads. `MD16-G019` drops the fresh terminal. It tells the learner to unset `DOCKER_HOST` and `DOCKER_CONTEXT`, which override the active context (premise P4), and to select a local context with `docker context use`. | The other hints and answers (`MD16-C091`, `MD16-C106`, `MD16-C108`) match their commands. |
| 10 Tool output or image content with no captured source | `MD16-C088`, `MD16-C101`, `MD16-C112` | New captures: kind v0.33.0 `pkg/cmd/kind/version/version.go`, which prints `kind v` + version or the bare version, so the guard accepts both forms; kind v0.33.0 `pkg/cmd/kind/delete/cluster/deletecluster.go`, which defines `--kubeconfig` beside `--name`; and the Docker `docker container ls` reference (`--no-trunc`, `--filter name=`, `.ID`, `.Names`). A new `dso_node_id` reads the node ID with `docker ps -a --no-trunc` and accepts exactly one row whose name matches exactly. It replaces the unsourced `docker inspect` `.Id` guard at setup and cleanup, so the guard is kept, not dropped. Setup returns when either namespace creation fails. `MD16-C101` states only the command override, not the image's contents. | `MD16-G024` names the container ID in place of `docker inspect`, with premise P6 from the `docker container ls` reference; it is re-verified as requested. The docker info `.ID` guard cites the `docker system info` reference's JSON example. The pinned nginx image's `sleep` executable has no captured documentation; see review finding `md16-nginx-sleep-evidence` below. |
| 11 Version claim without release evidence | `MD16-C007` | The outcome drops "v1.37". | The Pod Security Admission version sentences (`MD16-C037`) cite a page that names v1.37; the lab snapshot pins its own releases. |
| 12 Unlabelled instruction | `MD16-C059` | The table introduction states that each row describes the project's documentation at the tag shown. The release check is a labelled advice paragraph, the new guidance claim `MD16-G026`, whose premises cite the source repair record (the READMEs were captured at their pinned tags, on the heading date). | No other unlabelled imperative in teaching prose; exercise steps are task instructions. |
| 13 Sealed Secrets decryption exception omitted | `MD16-C066` | The row now says nobody can obtain the original Secret from the SealedSecret without the controller's sealing private key. It adds that the README documents offline decryption with a backed-up key. | The Secrets section, diagram and Common Mistakes row say only that a SealedSecret is safe to store, which the README states. |

## Review round 1 and editorial 1

GPT-6.2 Sol (OpenAI) reviewed head `b7a5d17d0` as the review of record (task `turn-kd-40-md16fix1-rv1`, CHANGES_REQUESTED, 10 P2 and 3 P3 findings). Gemini 4 Neon High (Google) scored the same bytes (task `turn-kd-40-md16fix1-ed1`, NEEDS_CHANGES): module 34/40, lab 22/25, one material finding and six nits. Each finding's disposition:

| Finding | Disposition |
| --- | --- |
| `md16-fail-closed-blocks` (P2) | Fixed: manifest writes moved inside each task function with `|| return 1`; Task 2 stops on a failed `sleep`. |
| `md16-replicaset-identity` (P2) | Fixed: Task 2 matches name and `pod-template-hash` (any number of matching ReplicaSets passes); the hint, the success criterion and the proof `verify` follow. |
| `md16-image-pull-defaults` (P2) | Fixed for line 72 (a digest and no tag) in round 1; round 2 kept it open for lines 70 and 376, now fixed ("neither a tag nor a digest"). |
| `md16-networkpolicy-exceptions` (P2) | Fixed: node and reply exceptions in the diagram, the default-deny ingress text and the Task 4 answer. |
| `md16-rbac-authorizer-order` (P2) | Fixed: additivity limited to RBAC grants; another authorizer "can also allow requests"; `escalate` and `bind` tied to role and binding create or update permission. |
| `md16-pod-security-exemption` (P2) | Fixed: exemption paragraph `MD16-C144` and "non-exempt" on every rejection statement. |
| `md16-networking-heading` (P2) | Fixed: networking is placed within the runtime phase, after its three areas, in the sentence and as a dashed branch from the Runtime node. |
| `md16-sealed-secrets-scope` (P2) | Fixed: "from the SealedSecret". |
| `md16-nginx-sleep-evidence` (P2; round 2 holds it as a non-blocking documentation gap) | Open evidence gap, stated here: no captured document states that the pinned `nginx:1.30.8-alpine` digest contains `sleep`. The image's documentation chain (the nginx alpine variant is based on Alpine Linux, which is built around BusyBox) names no executable. The hosted "Lab proofs on kind" runs of this proof are the evidence that the container runs `sleep 3600`: Task 3's `rollout status` finishes only when the container starts. No page sentence asserts the image's contents. |
| `md16-setup-success-marker` (P2) | Fixed: Setup prints `Setup complete` after its last check; the proof expects it. |
| `md16-snapshot-readme-scope` (P3) | Fixed: lines 306, 308 and 809 speak of each row's pinned documentation. |
| `md16-rollout-watch-limit` (P3) | Fixed: `MD16-C103` names the 180-second timeout. |
| `md16-repair-record-inventory` (P3) | Fixed in this record (sources, coverage and batch plan below). |
| Editorial M1 (`MD16-G012`) | Fixed: the floating node drops the untaught `trivy k8s` syntax, the claim is factual, and the Gatekeeper introduction is a candidate. |
| Editorial N1 | Fixed: the risk map lays out left to right. |
| Editorial N2 | Fixed: the RBAC advice is split into shorter sentences and ties `escalate` and `bind` to their preconditions. |
| Editorial N3 | Fixed: the node is a dashed Runtime branch, "Runtime, networking and security". |
| Editorial N4 | Fixed: line 306 says "documentation"; line 308 says a row describes only the tag it names. |
| Editorial N5 | Kept: the per-task fail-closed sentences are the class 8 repair the round-1 verifier asked for (`MD16-C093`, `MD16-C098`). |
| Editorial N6 | Fixed: `MD16-G023` premise P9 cites Kubescape's lifecycle span. |
| Round 2 `md16-record-hosted-proof-status` (P3) | Fixed: the section "Exercise and lab proof" names the hosted run of each head. |

Review round 2 (task `turn-kd-40-md16fix1-rv2`, head `2eb25ccf9`) confirmed the other round-1 findings and editorial M1 resolved. Editorial 2 (task `turn-kd-40-md16fix1-ed2`) passed head `2eb25ccf9`: module 34/40, lab 22/25, 25 of 25 guidance claims approved. The round-2 fix changed two page lines. Under the lead's decision, one confirmation editorial (editorial 3) then scores the final bytes, and its guidance record binds them.

The same delta also carries one lead-granted OPSEC edit outside this page's files. Line 21 of the [round-1 record](2026-12-09-modern-devops-module-1.6-round1-round-record.md) dropped its numeric host load threshold; it now says launches went out under the host load limit. No record of this PR states a host load number.

## New captures

| URI | Snapshot digest |
| --- | --- |
| `https://raw.githubusercontent.com/open-policy-agent/gatekeeper/v3.23.1/website/docs/intro.md` | `sha256:06cfba81704a94a7d436acbe8e96c673baa0124fe9c2552aa06543a55c1d1756` |
| `https://raw.githubusercontent.com/kubernetes-sigs/kind/v0.33.0/pkg/cmd/kind/version/version.go` | `sha256:dd2eb739e55934b783f071f7c0f52274696eba12c45274f3d98ea264b545864d` |
| `https://raw.githubusercontent.com/kubernetes-sigs/kind/v0.33.0/pkg/cmd/kind/delete/cluster/deletecluster.go` | `sha256:f4fc4a61f80cda72eecde7afca32ebc30fd50fa9788788fd74734b9c894e91d2` |
| `https://docs.docker.com/reference/cli/docker/container/ls/` | `sha256:cc93c854623be19108d9691477fb7300792d5b70527b9acfda5ae40814752255` |

Every other upstream source is the retained preparation capture with an unchanged snapshot digest, including the one redacted source. The 65 sources are the parent's 61 plus these four captures. Two of the 61, the `git-object` blobs of Modern DevOps 1.2 and 1.5, are replaced by today's blobs of the same paths.

## Seed and packet

The page has 922 lines, SHA-256 `d6380ff689d221eef38fbed5a9c2aa633e5996d38cf1aea20c2c23a38f52e876`. `seed --parent-seed` produced 170 claims and 65 sources. Four claims were added (`MD16-C142`, `MD16-C144`, `MD16-G026`, `MD16-C143`) and none removed; `MD16-G012` changed class from guidance to factual. Every claim is a whole-line quote. Outside headings, fences, blank lines, `<details>` markers and table header rows, no page line is left without a claim. Main's `packet` builder ran with `--prior-verdicts` set to the round-1 verdicts and `--reverify MD16-G024`, on a scratch packet. It exited 0 with no literal gap and no link gap, so the seed has no waiver.

| Lineage | Count |
| --- | ---: |
| Carried (prior SUPPORTED judgment, unchanged claim and context) | 16 |
| `touched` | 36 |
| `affected` | 84 |
| `source_changed` | 16 |
| `guidance_label_changed` | 13 |
| `added` | 4 |
| `claim_class_changed` | 1 |
| Re-verified in total | 154 |

The census scope is `changed`, over lines 15–83 and 162–919. The builder's batch plan has 13 batches of at most 12 claims, in seed order. Batch 1 holds `MD16-C001`, `MD16-C004`–`MD16-C010`, `MD16-G001` and `MD16-C011`–`MD16-C013` (carried claims are skipped), and the census of the changed ranges. The record PR of the fix round lists the batches as run.

## Exercise and lab proof

The proof `scripts/labs/proofs/md-1.6-devsecops.json` binds the new page digest. Its blocks now split into 5, 2, 2, 2, 2 and 2 statements. It adds `Setup complete:` and the Task 1–3 success lines as `expect_output`, and a Task 2 `verify` that a ReplicaSet with matching name and `pod-template-hash` exists. Hosted "Lab proofs on kind" runs: on head `b7a5d17d0` (the first repair bytes, before the review fixes), [run 48309871821](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48309871821) passed. The run on the final head is pending when this record is written; the PR body links it with its conclusion.

Each fail-closed block was also run in a fresh non-interactive Bash, in page order. Stub `kubectl`, `docker`, `kind` and `sleep` executables on `PATH` broke one response per run. Every negative stopped the block with a non-zero status and without its success line:

| Block | Broken input | Result on this page | Same input on the round-1 page |
| --- | --- | --- | --- |
| Setup | kind prints another version | status 1 | not run |
| Setup | first namespace creation fails | status 1, no `Setup complete` | not run |
| Setup | no node row, two node rows, or a row whose name only starts with the node name | status 1 each | not run |
| Task 1 | the lab workspace is read-only, so the manifest write fails | status 1, no success line | printed `no privileged pod stored`, status 0 |
| Task 1 | the Pod lookup fails with empty output | status 1, no success line | printed `no privileged pod stored`, status 0 |
| Task 2 | the Pod lookup fails | status 1 | not comparable (the stub matched the new commands) |
| Task 2 | only ReplicaSets whose name or hash does not match | status 1 after 12 tries and 11 sleeps | not comparable |
| Task 2 | `sleep` fails | status 1 after one sleep | not comparable |
| Task 2 | the events read fails | status 1, no success line | not comparable |
| Task 3 | `rollout status` times out | status 1, no success line | printed `stored pod/...`, status 0 |
| Task 4 | the lab workspace is read-only, so the first manifest write fails | status 1, no summary | not run |
| Task 4 | the Role reads back `get list watch/pods` | status 1, no summary | printed the summary, status 0 |
| Cleanup | the node ID differs from setup | status 1, `Lab node changed.` | not run |

Two inputs must pass, and both did: kind's bare-version output, which the guard admits, and two ReplicaSets with matching names and hashes, as a retried template leaves. A positive stub run prints every success line, including `Setup complete`, and removes the workspace.

## English lines changed

By `git diff -U0` against the parent page, these lines of the new page are added or changed: 19, 25, 29, 46–48, 54–55, 58, 70, 72, 78, 80, 176–177, 182, 258, 260, 264, 271–272, 279, 306–308, 313, 318, 323, 327–328, 333, 343, 346, 350–353, 355, 357–361, 376, 392, 434, 448, 467–474, 480, 496–499, 507, 528–530, 544–557, 560, 578, 585–587, 610–612, 614, 619–623, 626–628, 633, 636, 654, 661–663, 693–704, 707, 719, 732–734, 744, 751, 762, 777–798, 801, 803, 809, 815, 821, 849, 884 and 910.
