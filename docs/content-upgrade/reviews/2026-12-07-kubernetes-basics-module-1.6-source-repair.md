# Kubernetes Basics 1.6 source preparation (#2278)

The audience has completed the Pods and Deployments lessons. This medium-depth lesson has a 60–90 minute planning estimate, allowing 20–30 minutes for reading and assessment and 40–60 minutes for tool preparation, the local exercise and cleanup. The scope is application configuration and credential delivery on a disposable cluster. It leaves production KMS configuration, credential rotation infrastructure and multi-tenant cluster policy to the relevant administrator guides. [Standing scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

| Outcome | Teaching, practice and assessment |
|---|---|
| Design a workload that supplies environment-specific settings and credentials without rebuilding the image. | The staging and production example separates settings from the image. Task 1 combines two API objects in one Pod. The quiz asks learners to choose the image and namespace inputs. |
| Deliver values through environment variables, mounted files and projected volumes, and predict when Pods need replacing. | The delivery comparison and worked example lead into Task 1 and Tasks 3–5. The quiz compares a startup environment with a directory mount. The transfer check asks how to verify application adoption. |
| Diagnose bad Secret encoding, missing keys, namespace mismatches, static Pod restrictions and stale `subPath` mounts. | Object anatomy, the field example and the mount prediction explain the causes. Tasks 1 and 2 compare Secret bytes and repair a real required-key failure. The quiz covers encoding, optional inputs and the namespace/static Pod case. |
| Compare RBAC, encryption at rest, KMS v2 and workload exposure. | The security table distinguishes API access, stored objects and application visibility. Task 1 compares the API representation and the container's value. The quiz asks what protection applies to a manifest exposed in Git. |
| Decide when to use immutable objects and plan versioned replacement. | The rollout section explains watch load and retained references. The quiz asks learners to choose between immutability for a per-release input and a mutable volume for a live setting. |

## Baseline

The 1,127-line baseline at main `32c78600891f4e9f1f23f6d44cce83c65fbde26f` has SHA-256 `5fcd0f9adaa3cd7b835c62e6d0c8be95b10c144488580da80ce2324ecf13e2a0`. The branch's proof-only diagnostic commit `dfec7ba6b484e4ee516c46650396bd0c8da36628` keeps those exact lesson bytes. The repair author is GPT-6.2 Sol (OpenAI, Codex).

Gemini 4 Neon High (Google, native AGY, high effort) reviewed the baseline read-only as `turn-kd-33-kb16-ed1`, nonce `9bec3dda71bd4ee5b9be05f06d277f2e`. The dispatcher recorded the resolved model from the AGY stream. It settled at 12:54:58 UTC on 2026-12-07 with `NEEDS_CHANGES`. D1–D8 were 4, 3, 3, 4, 3, 3, 3, 4 (27/40). L1–L5 were 3, 4, 3, 4, 3 (17/25). The sealed response SHA-256 is `66049d0415b6fa424aebe474060f7f549f94822b8b65bfc2ddedb030ae36180a`. The handoff retains the reply with local file locators redacted.

The hosted baseline run bound nine blocks and 29 statements. Block 1 ran all four shell statements. Setup reported that a non-default lab context was required and that it had made no namespace creation attempt. The verification of `CFG_READY` and the namespace UID failed, so Tasks 1–5 and cleanup did not run. The diagnostic proof SHA-256 is `65f5649048fdc23a7f667a45ae8dac86ea83e5e02d6d4cf137642a1b7d148d19`. [Baseline hosted job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47823053744/job/146642219484)

## Findings and cuts

| Finding | Disposition and learning impact |
|---|---|
| F01 and F02. Hosted setup, incomplete observations and cleanup. | The lesson provisions a dedicated kind cluster with its own kubeconfig, records the Docker daemon and node IDs, and checks them before deletion. The proof checks setup, expected bytes, the missing-key Event, recovery with the original UID, the same running container, the volume path and refresh, the three projected files and cleanup. The lab logs only the ordinary log level. Binary-safe comparisons check the decoded and delivered placeholder bytes. |
| F03. Stale Kubernetes and image pins. | The practice section follows the repository's Kubernetes 1.37 pin and the exact kind image in the pin file. The dated snapshot names the tool versions, and the Setup checks them. The 1.37 archive hostname failed TLS verification, so links use the live Kubernetes docs that identify themselves as v1.37. Implementation evidence uses the v1.37.0 tag. The lab's BusyBox image is pinned by manifest digest. |
| F04 and F05. Duplicate predictions, unclear progression and missing practice. | Keep decisions before closed feedback. Move the startup-delay case to the quiz and certificate rotation to the transfer check. Cut the duplicate cards and separate Apply section. Task 5 now runs the projected volume. The immutable rollout quiz asks learners to choose between stable releases and live updates. |
| F06 and F08. Repetition and an incorrect decision diagram. | Consolidate the explanation of delivery in one comparison and the repeated deployment recommendations in one decisions table. Remove the diagram that routed environment values through a file-mount choice. Cut duplicate analogies, command recipes that assumed local files or a cluster, and repeated versions, protection notes and cleanup caveats. Retain the directory packaging rule and worked container fragment. The executable exercises now share one setup and address the same five outcomes. |
| F07. Technical mechanisms and security caveats. | Show an optional key and ask learners to distinguish a kubelet input from an application requirement. Explain the ordinary ConfigMap symlink and the `subPath` bind before reading the file target in Task 4. Distinguish workload creation and exec permissions from direct API reads. Cover the write boundary, local keys, AES-GCM rotation guidance and KMS v2 at conceptual depth. An immutable object's data requires replacement. |
| F09. Prescriptive text without an advice label. | Label the retained decision guidance. Seed its material factual premises individually for the next source round. Commands and expected practice outputs use upstream references. The lab proof is runtime evidence for the PR. |
| F10. Language, portability and metadata. | Remove fictitious runnable images and the loading instructions that assumed local files. Check the synthetic bytes with `printf` and `cmp`. Keep the incident cross-reference, title, position and planning time. The Next Module link describes its destination. Detailed Kustomize, token lifecycle and release history are outside the five outcomes. |

## Author omission census

| Surface | Author disposition |
|---|---|
| Frontmatter, planning metadata and prerequisites | Bind the declaring fields and sibling routes to Git. Record the estimate's allocation and the audience in this record. |
| Teaching, worked example and tables | Propose each material assertion. Bind Kubernetes fields and behavior to live v1.37 docs or tagged source. Label teaching advice and state its premises. |
| Assessment and practice | Inventory the technical answers, code, choices, expected output and cleanup. Prompts can posit synthetic inputs. The proof asserts the resulting state and outputs. |
| Sources and internal links | Capture every external destination and bind sibling routes to their Git blobs. Keep the existing source candidates separate from hosted execution. |

The first repaired candidate's census accounted for 621 lines, with 104 proposed claims and zero uncovered lines in the author's pass. The independent editorial found missed guidance classifications. The independent source verifier checks omissions again in batch 1. The source verdicts and acceptance remain with the subsequent source round.

The seed scanner refused the general Secrets overview because a detector still reported an upstream Docker example after redaction. The lesson links to the Secret API reference. The seed uses that reference, the credential task, Secret good practices and tagged code for the affected claims.

## Guidance repair

The first repaired head `e5e7f84a56cd93501470bdaf5f56edc6f0c058c1` passed all nine hosted blocks and 52 of 52 statements. It bound page SHA-256 `683c4876a9b6335b7a98c5078fd831f939c9d2272e71e3cc2f7c5c48f8a74103` and proof SHA-256 `b40ed281bad5681ea54dbd60021e553ca98046bf55cd98491e80c117fcb68c71`. [Hosted job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47827179371/job/146656408781)

Neon reviewed that head as `turn-kd-33-kb16-ed2`, nonce `f407e06d2a774a948db8a3fcef78f765`. It settled at 13:20:43 UTC on 2026-12-07 with `NEEDS_CHANGES`. D1–D8 were 5, 4, 4, 4, 4, 4, 4, 5 (34/40). L1–L5 were 4, 5, 4, 4, 4 (21/25). The editor approved 13 of 21 guidance claims. Its sealed reply SHA-256 is `e600fd3da77732c6b93b32f5631c5f73d1ac245562c39df34819f7ce04b3ed42`.

| Finding | Disposition |
|---|---|
| F09. Operational advice and mixed spans. | Separate the factual answers and version/namespace expectations from the labelled advice. Label checks for tool pins, synthetic input mismatches, propagation timeouts and cleanup. The guidance bindings now identify those four points separately. |
| F11. Missing premise sources or incomplete premises. | Bind applicable Secret environment, volume refresh, application reload and `subPath` sources to the individual guidance claims. Distinguish Kubernetes object replacement from issuer-managed validity, and a Deployment template rollback from recreation of a referenced ConfigMap. Separate the Docker setup guard from the successful namespace observation. The transfer case assumes a new file is present in a regular Secret mount. |

The guidance revisions preserve the five outcomes. Formal review found two practical problems with the exercise on the preceding head.

| Formal finding | Disposition |
|---|---|
| KB16-R1-F1. Interactive comparisons can look the same when they pass or fail. | Print an explicit success message after each learner-facing byte and identity comparison. The shell still returns a failure status when a comparison fails. The proof checks the messages and the underlying state. |
| KB16-R1-F2. A failed cluster creation can leave a workspace that Setup and Cleanup both refuse. | On the recorded Docker daemon, Cleanup can remove the workspace if the named cluster is absent. If the name is present without a verified node ID, Cleanup refuses deletion. The recovery probe exercises both states. |

The revised author census accounts for the complete 643-line lesson and 111 proposed claims, including 25 guidance claims.
