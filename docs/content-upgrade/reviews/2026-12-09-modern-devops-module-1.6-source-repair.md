# Modern DevOps 1.6 source repair (#2278)

| Field | Value |
| --- | --- |
| Baseline editorial | `docs/content-upgrade/reviews/2026-12-09-modern-devops-module-1.6-baseline-editorial.md` |
| Baseline page SHA-256 | `3927a1a9346cf9b599f02ca81c48de6f94711f417951af196cb12008489095c1` (882 lines) |
| Repaired page SHA-256 | `e66d5daecd9c6cd540ef26b2f21e7bf40c8f07a922b4194427d7b99b045d3735` (591 lines) |
| Proof | `scripts/labs/proofs/md-1.6-devsecops.json` |
| Proof SHA-256 | `f8f3c3c4032925bffe1d27bb2830e119140b4b1cc2d197bf464e0a3c4e137e0d` |
| Bind check | `scripts.labs.lab_proof check` exited 0 at `2026-12-09T05:42:18Z` |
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
| Grype, Syft, Cosign flags, Vault, External Secrets, and SOPS | Not cited. Sealed Secrets remains as one README row. External stores are the good-practices page's third-party sentence, which names the Secrets Store CSI Driver. This lesson does not configure that driver. |
| Secrets concept page: API-or-etcd retrieval, Pod-create access to any Secret in the namespace, and the TLS example's confidentiality wording | The pinned seed scanner refuses that snapshot after redaction, so it cannot be stored. The lesson now quotes Good practices for Kubernetes Secrets: base64 strings, unencrypted by default, encryption at rest, list access fetches Secret contents, a Pod that uses a Secret reveals that Secret, restrict containers, and third-party stores. Outcome 2 still evaluates Secrets stored unencrypted. Outcome 1 still places secret handling where that page says the checks act. |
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

## Omission census

161 claims cover every material statement on the 591-line page. 144 are factual and 17 are `author_guidance`. The scratch packet from this seed exited 0 with no coverage waiver. No lab-proof file is a candidate. Lines outside the claims are frontmatter delimiters, blank lines, the blank blockquote markers between banner fields, headings, disclosure wrappers, table separator rows, and the header rows of the four tables. The dated snapshot heading is a claim. The census lists zero uncovered statements.

| Lines | Claim |
| --- | --- |
| 2-6 | MD16-C001 |
| 9 | MD16-C002 |
| 11 | MD16-C003 |
| 13 | MD16-C004 |
| 17 | MD16-C005 |
| 18 | MD16-C006 |
| 19 | MD16-C007 |
| 20 | MD16-C008 |
| 21 | MD16-C009 |
| 25 | MD16-C010 |
| 27 | MD16-G001 |
| 29 | MD16-C011 |
| 33 | MD16-C012 |
| 35 | MD16-C013 |
| 39 | MD16-C014 |
| 45 | MD16-C015 |
| 49 | MD16-C016 |
| 50 | MD16-C017 |
| 51 | MD16-C018 |
| 53 | MD16-C019 |
| 55-56 | MD16-C020 |
| 58 | MD16-C021 |
| 60-65 | MD16-C022 |
| 67 | MD16-C023 |
| 71 | MD16-C024 |
| 73 | MD16-C025 |
| 77-79 | MD16-C026 |
| 81 | MD16-C027 |
| 83 | MD16-C028 |
| 85 | MD16-C029 |
| 89 | MD16-C030 |
| 93 | MD16-G002 |
| 97 | MD16-C031 |
| 99 | MD16-C032 |
| 101 | MD16-C033 |
| 103 | MD16-G003 |
| 107 | MD16-C034 |
| 109 | MD16-C035 |
| 111 | MD16-C036 |
| 113 | MD16-C037 |
| 115 | MD16-C038 |
| 119 | MD16-C039 |
| 123 | MD16-G004 |
| 127 | MD16-C040 |
| 131-134 | MD16-C041 |
| 136 | MD16-C042 |
| 138 | MD16-G005 |
| 140 | MD16-C043 |
| 142 | MD16-C044 |
| 146 | MD16-C045 |
| 147 | MD16-C046 |
| 148 | MD16-C047 |
| 149 | MD16-C048 |
| 150 | MD16-C049 |
| 151 | MD16-C050 |
| 152 | MD16-C051 |
| 154 | MD16-G006 |
| 160 | MD16-G007 |
| 161 | MD16-G008 |
| 162 | MD16-G009 |
| 163 | MD16-G010 |
| 164 | MD16-G011 |
| 168 | MD16-C052 |
| 172 | MD16-C053 |
| 174 | MD16-G012 |
| 178 | MD16-C054 |
| 182 | MD16-C055 |
| 186 | MD16-C056 |
| 190 | MD16-C057 |
| 194 | MD16-C058 |
| 198 | MD16-C059 |
| 200 | MD16-G013 |
| 204 | MD16-C060 |
| 208 | MD16-C061 |
| 214 | MD16-C062 |
| 216 | MD16-C063 |
| 218 | MD16-C064 |
| 220 | MD16-C065 |
| 227-232 | MD16-C066 |
| 234-237 | MD16-C067 |
| 239-243 | MD16-C068 |
| 244 | MD16-C069 |
| 245-246 | MD16-C070 |
| 247-251 | MD16-C071 |
| 252-256 | MD16-C072 |
| 257-259 | MD16-C073 |
| 260-261 | MD16-C074 |
| 262-265 | MD16-C075 |
| 266 | MD16-C076 |
| 268 | MD16-C077 |
| 273 | MD16-G014 |
| 277 | MD16-C078 |
| 279 | MD16-C079 |
| 281 | MD16-C080 |
| 286-299 | MD16-C081 |
| 300 | MD16-C082 |
| 301-304 | MD16-C083 |
| 305 | MD16-C084 |
| 308 | MD16-C085 |
| 314 | MD16-C086 |
| 316 | MD16-C087 |
| 318 | MD16-C088 |
| 323-345 | MD16-C089 |
| 346 | MD16-C090 |
| 347 | MD16-C091 |
| 348-364 | MD16-C092 |
| 367 | MD16-C093 |
| 373 | MD16-C094 |
| 375 | MD16-C095 |
| 377 | MD16-C096 |
| 382-411 | MD16-C097 |
| 412 | MD16-C098 |
| 413 | MD16-C099 |
| 414 | MD16-C100 |
| 417 | MD16-C101 |
| 419 | MD16-G015 |
| 425 | MD16-C102 |
| 427 | MD16-C103 |
| 429 | MD16-C104 |
| 434-443 | MD16-C105 |
| 444-450 | MD16-C106 |
| 451-461 | MD16-C107 |
| 462-476 | MD16-C108 |
| 477-480 | MD16-C109 |
| 481-483 | MD16-C110 |
| 486 | MD16-C111 |
| 492 | MD16-G016 |
| 495-515 | MD16-C112 |
| 516-526 | MD16-C113 |
| 527-540 | MD16-C114 |
| 542 | MD16-C115 |
| 547 | MD16-C116 |
| 549 | MD16-C117 |
| 553 | MD16-G017 |
| 559 | MD16-C118 |
| 560 | MD16-C119 |
| 561 | MD16-C120 |
| 562 | MD16-C121 |
| 563 | MD16-C122 |
| 567 | MD16-C123 |
| 568 | MD16-C124 |
| 569 | MD16-C125 |
| 570 | MD16-C126 |
| 571 | MD16-C127 |
| 572 | MD16-C128 |
| 573 | MD16-C129 |
| 574 | MD16-C130 |
| 575 | MD16-C131 |
| 576 | MD16-C132 |
| 577 | MD16-C133 |
| 578 | MD16-C134 |
| 579 | MD16-C135 |
| 580 | MD16-C136 |
| 581 | MD16-C137 |
| 582 | MD16-C138 |
| 583 | MD16-C139 |
| 584 | MD16-C140 |
| 585 | MD16-C141 |
| 586 | MD16-C142 |
| 587 | MD16-C143 |
| 591 | MD16-C144 |

## Round batches

14 batches, at most twelve claims. Batch 1 also carries this whole-page census.

| Batch | Claims |
| --- | --- |
| 1 | MD16-C001, MD16-C002, MD16-C003, MD16-C004, MD16-C005, MD16-C006, MD16-C007, MD16-C008, MD16-C009, MD16-C010, MD16-G001, MD16-C011 |
| 2 | MD16-C012, MD16-C013, MD16-C014, MD16-C015, MD16-C016, MD16-C017, MD16-C018, MD16-C019, MD16-C020, MD16-C021, MD16-C022, MD16-C023 |
| 3 | MD16-C024, MD16-C025, MD16-C026, MD16-C027, MD16-C028, MD16-C029, MD16-C030, MD16-G002, MD16-C031, MD16-C032, MD16-C033, MD16-G003 |
| 4 | MD16-C034, MD16-C035, MD16-C036, MD16-C037, MD16-C038, MD16-C039, MD16-G004, MD16-C040, MD16-C041, MD16-C042, MD16-G005, MD16-C043 |
| 5 | MD16-C044, MD16-C045, MD16-C046, MD16-C047, MD16-C048, MD16-C049, MD16-C050, MD16-C051, MD16-G006, MD16-G007, MD16-G008, MD16-G009 |
| 6 | MD16-G010, MD16-G011, MD16-C052, MD16-C053, MD16-G012, MD16-C054, MD16-C055, MD16-C056, MD16-C057, MD16-C058, MD16-C059, MD16-G013 |
| 7 | MD16-C060, MD16-C061, MD16-C062, MD16-C063, MD16-C064, MD16-C065, MD16-C066, MD16-C067, MD16-C068, MD16-C069, MD16-C070, MD16-C071 |
| 8 | MD16-C072, MD16-C073, MD16-C074, MD16-C075, MD16-C076, MD16-C077, MD16-G014, MD16-C078, MD16-C079, MD16-C080, MD16-C081, MD16-C082 |
| 9 | MD16-C083, MD16-C084, MD16-C085, MD16-C086, MD16-C087, MD16-C088, MD16-C089, MD16-C090, MD16-C091, MD16-C092, MD16-C093, MD16-C094 |
| 10 | MD16-C095, MD16-C096, MD16-C097, MD16-C098, MD16-C099, MD16-C100, MD16-C101, MD16-G015, MD16-C102, MD16-C103, MD16-C104, MD16-C105 |
| 11 | MD16-C106, MD16-C107, MD16-C108, MD16-C109, MD16-C110, MD16-C111, MD16-G016, MD16-C112, MD16-C113, MD16-C114, MD16-C115, MD16-C116 |
| 12 | MD16-C117, MD16-G017, MD16-C118, MD16-C119, MD16-C120, MD16-C121, MD16-C122, MD16-C123, MD16-C124, MD16-C125, MD16-C126, MD16-C127 |
| 13 | MD16-C128, MD16-C129, MD16-C130, MD16-C131, MD16-C132, MD16-C133, MD16-C134, MD16-C135, MD16-C136, MD16-C137, MD16-C138, MD16-C139 |
| 14 | MD16-C140, MD16-C141, MD16-C142, MD16-C143, MD16-C144 |
