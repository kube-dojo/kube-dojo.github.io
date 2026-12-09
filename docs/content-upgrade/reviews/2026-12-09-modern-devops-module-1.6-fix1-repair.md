# Modern DevOps 1.6 fix-1 source repair (#2278)

This record repairs every negative of the Modern DevOps 1.6 round-1 source verification ([round record](2026-12-09-modern-devops-module-1.6-round1-round-record.md), [PR #4607](https://github.com/kube-dojo/kube-dojo.github.io/pull/4607)): 32 claims and 12 premises in thirteen classes. It also checks every other page statement of each class. Fix round 1 then re-verifies the repaired page and seed against the round-1 verdicts as the prior set.

## Author

Claude Opus 5.5 (`claude-opus-5-5`, Anthropic) wrote this repair in dispatch task `turn-kd-40-md16fix1`. Every commit of the repair carries the trailer `X-Agent: claude/turn-kd-40-md16fix1`. The same model and family wrote the lesson and the seed this repair starts from ([source repair record](2026-12-09-modern-devops-module-1.6-source-repair.md)). The round-1 verifier was GPT-6.2 Sol (OpenAI), outside this family.

## Inputs

- Parent seed: `docs/citation-seeds/prerequisites-modern-devops-module-1.6-devsecops.json` at `e2823447d`, SHA-256 `eb1375d37c4e520db56861f171e5d362dea61d18b1dff2265258ff7fc4684a1c`, 166 claims and 61 sources.
- Parent page: SHA-256 `2c4090baf36d1b07a95ef41d1c943122d64dae8b68d2b6b2b8c2ef44d9da6dbf`, 887 lines.
- Prior verdicts: [round-1 verdicts](2026-12-09-modern-devops-module-1.6-round1-source-verdicts.json), SHA-256 `c9d1e6c85811814f3091031ab756fd34f3cd42f82205a41c64135df1cbf191d5`.
- Rebuild proof: the preparation's claim proposals, with each capture path remapped to the retained capture of the same URI and snapshot digest, rebuild the parent seed exactly on the parent page, except two sibling pages that changed on `main` since (Modern DevOps 1.2 and 1.5). Those two `git-object` candidates now bind to today's blobs, so `MD16-C001` and `MD16-C004` return as `source_changed`.

## Classes and dispositions

Each member is disposed of in the table below. "Census" lists the other page statements of the same class and what happened to each.

| Class | Members | Disposition | Census |
| --- | --- | --- | --- |
| 1 Pod Security level rule outside the admission candidate | `MD16-C040`, `MD16-C041`, `MD16-G001` (+I1), `MD16-G018` (+I1) | The Pod Security Standards capture is now a candidate of all four. `MD16-G001` names the level (`baseline`) and adds premise P5, "Privileged Pods disable most security mechanisms and must be disallowed". `MD16-G018` names `baseline` or `restricted` and adds premises P7 and P8 (restricted includes baseline). | The other privileged or Pod Security level statements (lines 18, 21, 64, 117, 120, 176, 355, 508, 512, 557, 880 and 882) already cite the Standards, state only what the admission page states, or are task instructions. |
| 2 Image pull rule stated without its condition | `MD16-C021`, `MD16-G004` (+P2, +I1) | `MD16-C021` gives the digest default (`IfNotPresent`), the `Always` cases, and the credential-verification exception with its kubelet setting. `MD16-G004` drops the restart sentence and premise P2; it keeps the pin advice and its tag-moves premise. | `MD16-C023` (line 78) dropped its unconditional "pulled only if not already present" clause. The Q1 answer ties every-launch pulls to `Always`; the mistakes row and `MD16-C020` state no pull rule. |
| 3 RBAC reach beyond the Role | `MD16-G009` (+I2, +I4) | The advice drops "can do only those things". It now says the Role limits what this binding grants; that the account still has API discovery permissions; that permissions are additive across other bindings and authorizers; and that the Role should leave out the `escalate` and `bind` verbs. Premises P5–P8 cite the RBAC page's ServiceAccount permissions, parallel authorizers and privilege-escalation sections. | The other `cluster-admin` statements (lines 226, 359, 373, 402–406 and 800) describe what a binding grants, not everything an identity can do. The Task 4 prediction is unchanged. |
| 4 NetworkPolicy isolation stated too absolutely | `MD16-C051`, `MD16-C053`, `MD16-C105` | The egress sentence and the diagram's egress branch add the node exception ("traffic to and from the node where a Pod is running is always allowed"). The Task 4 hint says a listed value isolates only its direction, and that the default applies only when no `policyTypes` are specified. | The ingress branch already names the node. The default-deny text, Q5, the Task 4 answer (`MD16-C109`) and the map's NetworkPolicy node state no exhaustive egress rule. |
| 5 Risk tied to a control or phase the source places elsewhere | `MD16-C010`, `MD16-C018`, `MD16-G011` (+I4) | The scenario's third risk is now list access, which the question's third check stops. Unencrypted storage is a separate risk with its own control, encryption at rest. The lifecycle diagram's Runtime node drops NetworkPolicy, and a separate unlinked node names the page's own "Networking and security" heading. The risk map covers each risk named in the Evaluate outcome and the opening scenario. It adds rows for a base64 manifest, Secret data in etcd (encryption at rest), list access and a `cluster-admin` binding, with premises P9–P13. | The table's Runtime row (`MD16-C017`) also dropped NetworkPolicy; the new sentence `MD16-C142` places it under its heading. The NetworkPolicy section heading is now "Networking and security: NetworkPolicy". `MD16-G003`, the outcomes and the tool-routing advice assign no other risk to another phase. |
| 6 Runtime and late-phase detection without a stating source | `MD16-G002` (+I1), `MD16-G011.I3`, `MD16-G012`, `MD16-G018.I3` | `MD16-G002` drops "for what the earlier ones cannot see" and rests on the Shift Left entry's "throughout the development lifecycle". The map's runtime row is now "What a running process does" mapped to Falco's syscall events. The tool diagram's before-deploy group drops Trivy's Kubernetes target; a separate node names Kubernetes as a scan target with the README's `trivy k8s` cluster example. `MD16-G018` keeps the late scan on the glossary's "throughout" and on what the Trivy README lists (Kubernetes target, known vulnerabilities); premises P9 and P10 cite the Trivy README, now a candidate. | `MD16-G001`'s runtime clause and the admission diagram's syscall node cite Falco's "observes events, such as syscalls". The transfer answer (`MD16-G023`) no longer lists Trivy's Kubernetes target under admission. |
| 7 Gatekeeper admission timing not in the pinned README | `MD16-C111`, `MD16-G023` (+I3) | New capture: the Gatekeeper v3.23.1 introduction (`website/docs/intro.md`), which says "Gatekeeper is a validating and mutating webhook" and that admission controller webhooks "are executed whenever a resource is created, updated or deleted". It is a candidate of `MD16-C111`, `MD16-G023`, `MD16-G012`, `MD16-C061` and the new Sources line `MD16-C143`. The Gatekeeper row quotes it with a link, and `MD16-G023`'s premise P6 (constraints) becomes P8 (webhook). | Line 113's "can enforce policy" cites the Standards page; the tool diagram's admission node now names the webhook. |
| 8 Exercise checks continue after a failed check | `MD16-C092`, `MD16-C093`, `MD16-C097`, `MD16-C098`, `MD16-C102`, `MD16-C107` | Tasks 1–4 each run in one function (`dso_task1` … `dso_task4`) that returns at the first failed command, so the success line prints only after every check passed. Each lookup's exit status is checked apart from its output, and Task 2 selects the Deployment's own ReplicaSet by its documented `[DEPLOYMENT-NAME]-[HASH]` name. The wait loop does not sleep after its twelfth try, and the events and ReplicaSet reads run inside the function. The prose (`MD16-C093`, `MD16-C098`, `MD16-C103`, the Task 4 answer `MD16-C108`) describes that behaviour. | Setup's namespace creations now return on failure (class 10). Cleanup already returned on every failure. The success criteria (`MD16-C113`) name the Deployment's own ReplicaSet. |
| 9 Exercise prose that the commands or shell contradict | `MD16-C087`, `MD16-C096`, `MD16-G019` (+I2) | `MD16-C087`: commands take their namespace from the manifest, from `-n`, or from the namespace name. `MD16-C096` states the real order: a Pod check before each ReplicaSet look, then the events and ReplicaSet reads. `MD16-G019` drops the fresh terminal. It tells the learner to unset `DOCKER_HOST` and `DOCKER_CONTEXT`, which override the active context (premise P4), and to select a local context with `docker context use`. | The other hints and answers (`MD16-C091`, `MD16-C106`, `MD16-C108`) match their commands. |
| 10 Tool output or image content with no captured source | `MD16-C088`, `MD16-C101`, `MD16-C112` | New captures: kind v0.33.0 `pkg/cmd/kind/version/version.go`, which prints `kind v` + version or the bare version, so the guard accepts both forms; kind v0.33.0 `pkg/cmd/kind/delete/cluster/deletecluster.go`, which defines `--kubeconfig` beside `--name`; and the Docker `docker container ls` reference (`--no-trunc`, `--filter name=`, `.ID`, `.Names`). A new `dso_node_id` reads the node ID with `docker ps -a --no-trunc` and accepts exactly one row whose name matches exactly. It replaces the unsourced `docker inspect` `.Id` guard at setup and cleanup, so the guard is kept, not dropped. Setup returns when either namespace creation fails. `MD16-C101` states only the command override, not the image's contents. | `MD16-G024` names the container ID in place of `docker inspect`, with premise P6 from the `docker container ls` reference; it is re-verified as requested. The docker info `.ID` guard cites the `docker system info` reference's JSON example. |
| 11 Version claim without release evidence | `MD16-C007` | The outcome drops "v1.37". | The Pod Security Admission version sentences (`MD16-C037`) cite a page that names v1.37; the lab snapshot pins its own releases. |
| 12 Unlabelled instruction | `MD16-C059` | The table introduction states that each row describes the README at the tag shown. The release check is a labelled advice paragraph, the new guidance claim `MD16-G026`, whose premises cite the source repair record (the READMEs were captured at their pinned tags, on the heading date). | No other unlabelled imperative in teaching prose; exercise steps are task instructions. |
| 13 Sealed Secrets decryption exception omitted | `MD16-C066` | The row now says nobody can obtain the original Secret without the controller's sealing private key. It adds that the README documents offline decryption with a backed-up key. | The Secrets section, diagram and Common Mistakes row say only that a SealedSecret is safe to store, which the README states. |

## New captures

| URI | Snapshot digest |
| --- | --- |
| `https://raw.githubusercontent.com/open-policy-agent/gatekeeper/v3.23.1/website/docs/intro.md` | `sha256:06cfba81704a94a7d436acbe8e96c673baa0124fe9c2552aa06543a55c1d1756` |
| `https://raw.githubusercontent.com/kubernetes-sigs/kind/v0.33.0/pkg/cmd/kind/version/version.go` | `sha256:dd2eb739e55934b783f071f7c0f52274696eba12c45274f3d98ea264b545864d` |
| `https://raw.githubusercontent.com/kubernetes-sigs/kind/v0.33.0/pkg/cmd/kind/delete/cluster/deletecluster.go` | `sha256:f4fc4a61f80cda72eecde7afca32ebc30fd50fa9788788fd74734b9c894e91d2` |
| `https://docs.docker.com/reference/cli/docker/container/ls/` | `sha256:cc93c854623be19108d9691477fb7300792d5b70527b9acfda5ae40814752255` |

Every other source is the retained preparation capture with an unchanged snapshot digest, including the one redacted source.

## Seed and packet

The page has 919 lines, SHA-256 `a4ddacb319f4b2c60b051235335926bc72f2f4321d9f7265e557940b340dab27`. `seed --parent-seed` produced 169 claims (three added: `MD16-C142`, `MD16-G026`, `MD16-C143`; none removed) and 65 sources. Every claim is a whole-line quote; outside the table header rows, no page line is left without a claim. Main's `packet` builder, run on the scratch packet with `--prior-verdicts` set to the round-1 verdicts and `--reverify MD16-G024`, exited 0. It reported no literal gap and no link gap, so the seed has no waiver.

| Lineage | Count |
| --- | ---: |
| Carried (prior SUPPORTED judgment, unchanged claim and context) | 24 |
| `touched` | 31 |
| `affected` | 81 |
| `source_changed` | 17 |
| `guidance_label_changed` | 13 |
| `added` | 3 |
| Re-verified in total | 145 |

The census scope is `changed`, over lines 15–83, 199–363 and 376–916. The builder's batch plan has 13 batches of at most 12 claims, in seed order. Batch 1 holds `MD16-C001` through `MD16-C013` and the census of the changed ranges. The record PR of the fix round lists the batches as run.

## Exercise and lab proof

The proof `scripts/labs/proofs/md-1.6-devsecops.json` binds the new page digest. Its blocks now split into 5, 3, 3, 3, 6 and 2 statements. It adds the success lines of Tasks 1–3 as `expect_output`, and adds a Task 2 `verify` that the Deployment's own ReplicaSet exists. The hosted "Lab proofs on kind" run on the final head is recorded in the PR.

Each fail-closed block was also run in a fresh non-interactive Bash, in page order. Stub `kubectl`, `docker`, `kind` and `sleep` executables on `PATH` broke one response per run. Every negative stopped the block with a non-zero status and without its success line:

| Block | Broken input | Result on this page | Same input on the round-1 page |
| --- | --- | --- | --- |
| Setup | kind prints another version | status 1 | not run |
| Setup | first namespace creation fails | status 1 | not run |
| Setup | no node row, two node rows, or a row whose name only starts with the node name | status 1 each | not run |
| Task 1 | the Pod lookup fails with empty output | status 1, no success line | printed `no privileged pod stored`, status 0 |
| Task 2 | the Pod lookup fails | status 1 | not comparable (the stub matched the new commands) |
| Task 2 | only a foreign ReplicaSet exists | status 1 after 12 tries and 11 sleeps | not comparable |
| Task 2 | the events read fails | status 1, no success line | not comparable |
| Task 3 | `rollout status` times out | status 1, no success line | printed `stored pod/...`, status 0 |
| Task 4 | the Role reads back `get list watch/pods` | status 1, no summary | printed the summary, status 0 |
| Cleanup | the node ID differs from setup | status 1, `Lab node changed.` | not run |

The stubs also accept kind's bare-version output, which the guard admits. A positive stub run prints every success line and removes the workspace.

## English lines changed

By `git diff -U0` against the parent page, these lines of the new page are added or changed: 19, 25, 29, 46–48, 54–55, 58, 72, 78, 80, 256, 258, 262, 270, 304–306, 311, 316, 321, 325, 331, 341, 348–351, 353, 356–359, 432, 446, 465–472, 478, 494–496, 504, 539–554, 557, 575, 605–609, 611, 616–620, 623–625, 630, 633, 651, 688–701, 704, 716, 772–795, 798, 812, 818, 846, 881 and 907. The Ukrainian translation of this module, if any, needs the same changes.
