# Modern DevOps 1.6 source repair (#2278)

| Field | Value |
| --- | --- |
| Baseline editorial | `docs/content-upgrade/reviews/2026-12-09-modern-devops-module-1.6-baseline-editorial.md` |
| Baseline page SHA-256 | `3927a1a9346cf9b599f02ca81c48de6f94711f417951af196cb12008489095c1` (882 lines) |
| Repaired page SHA-256 | `6f5feea7e43be7090146d779db88cc7a77b8351d3340b3e89cc8b2fca93b5d4d` (591 lines) |
| Proof | `scripts/labs/proofs/md-1.6-devsecops.json` |
| Proof SHA-256 | `8a028d8bf097d7af82cfdd072d24d4f3da1ef980a04ba3a3fd9b53f8175380cd` |
| Bind check | `scripts.labs.lab_proof check` exited 0 at `2026-12-09T05:28:26Z` |
| Lab decision | Applicable. The baseline inventory had two required bash blocks. The repaired exercise has six required bash blocks. The hosted "Lab proofs on kind" run is the passing record; this file does not claim that run yet. |

The repair keeps the five outcomes and shortens the page from 882 lines to 591. That is not a halving. Each material cut below says what the learner can still do.

## Lab decision

The exercise asks the learner to run Bash. `lab_execution` is applicable. The proof binds the repaired page bytes. Local `bash -n` on all six fences exited 0. No local kind cluster was started in this step.

The repaired exercise uses a private kind cluster, a private kubeconfig, and the namespaces `dso-baseline` (`enforce=baseline`) and `dso-restricted` (`enforce=restricted`). It does not use the caller's current context. Cleanup checks the Docker daemon id and the node container id before it deletes the cluster.

## Baseline editorial dispositions

| Finding | Disposition |
| --- | --- |
| M1 version claims | Removed every `Kubernetes 1.35+` claim. Pod Security Admission is described as stable since v1.25, and the cited page is the v1.37 documentation. The PodSecurityPolicy removal version is not stated. The page only keeps the admission guide's pointer for readers upgrading from a version that included PodSecurityPolicies. |
| M2 broken image and cosign examples | Removed the Dockerfile pair, the `cosign` commands, and the floating `image: myapp` example. Image tags and digests are taught from the images page. The exercise pins a digest and sets `command` to `sleep`, which the command-and-arguments page says overrides the image command. Image-signature verification remains only as a sentence in the Kyverno README row. |
| M3 NetworkPolicy DNS and missing default-deny | The exercise applies the documentation's default-deny ingress example and reads it back. That example lists Ingress only, and the page says it does not affect egress isolation, so this lesson does not add a DNS rule. The lesson states that creating a policy without an implementing controller has no effect, and that an existing connection's fate is implementation defined. |
| M4 dry-run and Deployment versus Pod | The exercise does not use server-side dry-run. Task 1 expects the privileged Pod apply to fail and leave no Pod object. Task 2 expects the Deployment object to be stored while no Pod for it is stored. The prose quotes the admission page: enforce is not applied to workload resources, only to the resulting Pod objects. |
| M5 invented scanner output | Removed invented counts, sample CLI output, and the "most popular" label. The snapshot quotes pinned READMEs. No Trivy, KubeLinter, Kubescape, or kubeseal command is taught. |
| M6 citation gaps | Removed the Codecov narrative, the NIST SP 800-218 claim, the Sigstore 2021 claim, SOPS, and NSA-CISA. KubeLinter and Kubescape are cited from their release READMEs. Sources are specific URLs, not homepages. |
| M7 cards and transitions | Retired Cards A–D. Removed the five "next section" sentences. Three in-body questions have closed details. One transfer prompt sits under `### Transfer`, after the tasks and before the success criteria. It asks which snapshot row observes runtime events, which the three in-body prompts do not ask. |
| M8 lab and outcomes 3 and 5 | The exercise is staged and proof-bound. It implements an enforce label, a NetworkPolicy object, and a Role plus RoleBinding. It does not call `kubectl auth can-i` and does not send traffic. The can-i reference says `--quiet` returns an exit code, and it does not state which code means allowed, so the lesson does not claim that mapping. |
| M9 overlap and bloat | Prerequisites and the next module are title-and-route links. The Secret-versus-ConfigMap example is gone. The prose-only worked example and the repeated summary tables are replaced by the snapshot and the common-mistakes table. The exposed-dashboard outcome is removed because the old page only linked another lesson. |
| Nit: complexity period | Removed. |
| Nits: Mermaid spelling, dollar signs, alias tip, resource requests, git-secrets, Falco rule name | Removed with the diagrams and the unsourced command notes. `readOnlyRootFilesystem` is defined from the security context page and is not listed as a restricted requirement. |

## Material cuts and outcome effect

| Cut | Effect on the stated outcomes |
| --- | --- |
| Codecov April 2021 story and the two incident cross-links | The design outcome remains a sequence of sourced checks. A labelled hypothetical replaces the opener. No specific incident is taught. |
| Exposed dashboards in outcome 2 | Evaluate now names privileged containers, hostPath, unencrypted Secrets, cluster-admin, and default non-isolation. Those are the risks the cited pages describe. |
| "Audit evidence" as an API audit-log product | Debug now means read back which objects were stored. The lesson still defines the audit admission mode. It does not collect audit-log events. |
| Scanner, signer, and kubeseal command blocks | Compare remains the snapshot. The exercise does not run those tools. |
| Dockerfile examples | Debug is practiced on Pod and Deployment security fields, not on an image build. |
| Mermaid diagrams, including the cost chart | The same relationships are in tables. No diagram claim remains. |
| Week-by-week rollout | Replaced by labelled lesson advice. The design outcome remains. |
| "Pods restart" and "existing traffic fails" | Replaced by the implementation-defined existing-connection rule. |
| "The API server refuses to persist a Deployment" | Replaced by the enforce-versus-workload rule, which Task 2 checks. |
| Grype, Syft, Cosign flags, Vault, External Secrets, and SOPS | Not cited. The Secrets page's unnamed "external secret store providers" step remains. Sealed Secrets remains as one README row. |
| Kubewarden release facts | Named only as the Pod Security Standards list names it. No release is cited, because this lesson's outcomes do not include it. |
| Resource limits as a restricted requirement | Not taught. The restricted controls in the lesson are the ones quoted from the standards page. |
| Invented admission and image-pull message meanings | The rollout advice no longer says what an admission message or an image-pull message means. It tells the learner to read the Pod, and it repeats two sourced rules: enforce rejects a Pod that violates the level, and an image reference that includes a digest is pulled by that digest. Debug still means read back the stored objects. |

## Page metadata

The page frontmatter is `revision_pending: false`, title `Module 1.6: Security Practices (DevSecOps)`, slug `prerequisites/modern-devops/module-1.6-devsecops`, and sidebar `order: 7`. The hub row names Security Practices (DevSecOps) at 80–110 min. The banner complexity marker is `[MEDIUM]`, one of the five tiers in the quality rubric. The time line is a planning estimate for reading, setup, practice and cleanup, not a measured duration. Tool README tags in the snapshot were read on 2026-12-09. The exercise manifests are lesson adaptations, except the NetworkPolicy file, which copies the documentation's default-deny ingress example.

## What the repaired page still teaches

- Design: image identity, admission, secret handling, and runtime detection, each tied to a cited source.
- Evaluate: the five risk classes in the outcome list.
- Implement: enforce labels, the default-deny ingress example, and a namespace Role with a RoleBinding.
- Compare: the seven named tools, from READMEs read on 2026-12-09.
- Debug: privileged Pod rejection, privileged Deployment storage, and a restricted Deployment that the exercise waits on with `rollout status`.
