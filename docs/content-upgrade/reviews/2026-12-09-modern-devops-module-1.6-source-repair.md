# Modern DevOps 1.6 source repair (#2278)

| Field | Value |
| --- | --- |
| Baseline editorial | `docs/content-upgrade/reviews/2026-12-09-modern-devops-module-1.6-baseline-editorial.md` |
| Baseline page SHA-256 | `3927a1a9346cf9b599f02ca81c48de6f94711f417951af196cb12008489095c1` (882 lines) |
| Repaired page SHA-256 | `8a385b8e6df5809e8027f74f177475a8013ed320cf07637e49bce7471e913b18` (791 lines) |
| Proof | `scripts/labs/proofs/md-1.6-devsecops.json` |
| Proof SHA-256 | `6b7dcff11caa1053cbbdcecca0042dc9578242de400183a72aa0d4012ba61c36` |
| Bind check | `scripts.labs.lab_proof check` exited 0 at `2026-12-09T06:18:50Z` |
| Lab decision | Applicable. The baseline inventory had two required bash blocks. The repaired exercise has six required bash blocks. The hosted "Lab proofs on kind" run is the passing record; this file does not claim that run yet. |

The repair keeps the five outcomes. The first repair was 591 lines. The class-fix page is 791 lines. That is not a halving of the 882-line baseline. Each material cut below says what the learner can still do.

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
| Cost chart, breach outcome, and unsourced tool nodes inside the six baseline diagrams | The six diagrams stay, corrected. See the class-fix section. No stated outcome is removed. |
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

## Omission census for the 591-line seed

Superseded by the class-fix census. This section records the 591-line seed. 161 claims covered every material statement on that page. 144 are factual and 17 are `author_guidance`. The scratch packet from this seed exited 0 with no coverage waiver. No lab-proof file is a candidate. Lines outside the claims are frontmatter delimiters, blank lines, the blank blockquote markers between banner fields, headings, disclosure wrappers, table separator rows, and the header rows of the four tables. The dated snapshot heading is a claim. The census lists zero uncovered statements.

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

## Class-fix facts the page cites from this record

Security-tool release tags used as examples are in the snapshot table, as of 2026-12-09. The rows are peers. The exercise later pins its own kind and kubectl releases.

The NetworkPolicy manifest copies the default-deny ingress example and is applied in the lab namespace. The Pod, Deployment, Role, and RoleBinding manifests are the exercise files.

Task 2 tries twelve times, five seconds apart, while it waits for a ReplicaSet and confirms that no Pod with the insecure label is stored.

Task 4 reads stored objects back. It does not send traffic and it does not call `kubectl auth can-i`.

The success criteria restate the exercise checks: the privileged Pod is absent, the insecure Deployment and a ReplicaSet are stored with no insecure Pod, both enforce labels are set, rollout status for the restricted Deployment finishes and a web Pod has a name, the NetworkPolicy and RoleBinding are read back without treating that read as evidence that packets changed, and cleanup removes the lab cluster and the private workspace.

## Class-fix after editorial 2

Editorial 2, `gemini-4-neon-high`, finished `2026-12-09T05:54:02.137845+00:00` on head `ef6810eb23498746dcf42c5affc7dbbfd432d2ff`. Verdict `NEEDS_CHANGES`. Module sum 22/40 (D1 3, D2 2, D3 3, D4 3, D5 3, D6 3, D7 2, D8 3). Lab sum 14/25 (L1 3, L2 3, L3 3, L4 2, L5 3). The reply is `docs/content-upgrade/reviews/2026-12-09-modern-devops-module-1.6-editorial-2.md`. That call does not approve the class-fix bytes.

| Class | What changed |
| --- | --- |
| Audit voice | Learner prose states the engineering fact. Scope boundaries that remain are the exercise not installing the Secrets Store CSI Driver, and the task reads that do not send traffic. |
| Repetition | Worked manifests show where restricted fields and a RoleBinding sit. Predict answers state the consequence, not only the definition. |
| Outcomes before the quiz | Image pull policy is taught before Q1. Q2 asks which object is rejected. Q5 asks what is defined for an existing connection. |
| A failure to diagnose | Task 2 reads namespace events and the ReplicaSet after a stored Deployment leaves no Pod. The NetworkPolicy section says what omitting Ingress changes, and what a cluster-admin RoleBinding would grant. |
| Silent checks | Learner fences echo the failing case and the success case. They do not use a bare `test` or `exit`. |
| Snapshot tables | One job column. The snapshot does not invent expansions for SBOM, CVE, IaC, CRD, or CNCF. Those README strings stay as the READMEs write them. |
| Cuts | The class-fix adds the worked manifests, the pull-policy teaching, and the corrected diagrams. It does not remove an outcome. The 882-line baseline is 791 lines here. |
| Diagrams | The baseline blob had six Mermaid fences. This page has six corrected fences. Removed nodes: dollar amounts and a breach outcome; Semgrep, SonarQube, Snyk, Grype, and OWASP ZAP; Vault, AWS, Azure, Google, SOPS, and External Secrets; Falco example rules that the Falco README does not state. Each remaining node follows a captured sentence. |

`docker inspect` is cited for low-level information, `--type`, and a Go template. The lesson does not say that command prints a container ID. The exercise still passes `--format` a template the reference describes as a Go template.

The pinned READMEs name SBOM, CVE, IaC, CRD, and CNCF without defining those abbreviations. The lesson does not invent the expansions.

## Editorial 3 facts the page cites from this record

Each row is one peer example, not a ranking.

The design outcome names supply-chain build levels beside image identity, admission policy, secret handling, and runtime detection. That adds the levels the page already taught. It does not remove an outcome.

The PodSecurityPolicy migration sentence was removed. It named a guide and did not teach one of the five outcomes.

A missing Pod is not, by itself, proof that enforce was the only check. The page says that as lesson advice. The captured admission page says policy violations cause the pod to be rejected, and that enforce is not applied to workload resources. It does not say every absent Pod has that one cause.

This exercise does not install the Secrets Store CSI Driver.

Twelve tries, five seconds apart, give the controller time to create the ReplicaSet.

Setup records the Docker daemon and node identities. Cleanup checks those identities.

Main has six Mermaid diagrams. The branch head reviewed by editorial 3 has six. This page has six. The fences were moved next to the mechanism they teach. No diagram was removed.

## Class-fix census

Local coverage on the 791-line page exited 0 at `2026-12-09T06:17:55Z`: 129 claims, 109 factual, 20 `author_guidance`, zero uncovered statements, zero literal gaps, and zero link gaps. No lab-proof file is a candidate. The scratch packet for this census is recorded after the seed. Header rows immediately above a separator, headings, blank lines, disclosure wrappers, and fence delimiters are not statements.

| Lines | Claim |
| --- | --- |
| 2-6 | MD16-C001 |
| 9-9 | MD16-C002 |
| 11-11 | MD16-C003 |
| 13-13 | MD16-C004 |
| 17-17 | MD16-C005 |
| 18-18 | MD16-C006 |
| 19-19 | MD16-C007 |
| 20-20 | MD16-C008 |
| 21-21 | MD16-C009 |
| 25-25 | MD16-C010 |
| 29-29 | MD16-G001 |
| 33-33 | MD16-C011 |
| 36-66 | MD16-G002 |
| 71-73 | MD16-C012 |
| 75-75 | MD16-C013 |
| 79-79 | MD16-C014 |
| 81-81 | MD16-G003 |
| 87-87 | MD16-C015 |
| 91-93 | MD16-C016 |
| 95-98 | MD16-C017 |
| 100-107 | MD16-C018 |
| 109-109 | MD16-C019 |
| 111-131 | MD16-C020 |
| 134-134 | MD16-C021 |
| 138-138 | MD16-C022 |
| 144-146 | MD16-C023 |
| 150-152 | MD16-C024 |
| 154-156 | MD16-C025 |
| 158-158 | MD16-C026 |
| 162-162 | MD16-C027 |
| 166-166 | MD16-G004 |
| 170-172 | MD16-C028 |
| 175-182 | MD16-C029 |
| 185-212 | MD16-C030 |
| 215-215 | MD16-G005 |
| 219-225 | MD16-C031 |
| 227-227 | MD16-C032 |
| 231-231 | MD16-C033 |
| 235-235 | MD16-G006 |
| 239-239 | MD16-C034 |
| 243-246 | MD16-C035 |
| 248-248 | MD16-C036 |
| 250-250 | MD16-G007 |
| 254-254 | MD16-C037 |
| 256-277 | MD16-G008 |
| 282-282 | MD16-C038 |
| 283-283 | MD16-C039 |
| 284-284 | MD16-C040 |
| 285-285 | MD16-C041 |
| 286-286 | MD16-C042 |
| 287-287 | MD16-C043 |
| 288-288 | MD16-C044 |
| 290-290 | MD16-G009 |
| 296-296 | MD16-C045 |
| 297-297 | MD16-G010 |
| 298-298 | MD16-C046 |
| 299-299 | MD16-G011 |
| 300-300 | MD16-G012 |
| 301-301 | MD16-C047 |
| 305-305 | MD16-C048 |
| 309-309 | MD16-C049 |
| 311-311 | MD16-G013 |
| 315-315 | MD16-C050 |
| 319-319 | MD16-C051 |
| 323-323 | MD16-C052 |
| 327-327 | MD16-C053 |
| 331-331 | MD16-C054 |
| 335-335 | MD16-C055 |
| 337-337 | MD16-G014 |
| 341-341 | MD16-C056 |
| 345-345 | MD16-C057 |
| 347-347 | MD16-G015 |
| 353-353 | MD16-C058 |
| 355-355 | MD16-C059 |
| 357-357 | MD16-C060 |
| 359-359 | MD16-C061 |
| 366-405 | MD16-C062 |
| 410-410 | MD16-G016 |
| 414-414 | MD16-C063 |
| 418-418 | MD16-C064 |
| 424-424 | MD16-C065 |
| 431-456 | MD16-C066 |
| 459-459 | MD16-C067 |
| 465-465 | MD16-C068 |
| 469-469 | MD16-C069 |
| 475-475 | MD16-C070 |
| 482-529 | MD16-C071 |
| 532-532 | MD16-C072 |
| 534-534 | MD16-G017 |
| 540-540 | MD16-C073 |
| 544-544 | MD16-C074 |
| 550-550 | MD16-C075 |
| 557-596 | MD16-C076 |
| 599-599 | MD16-C077 |
| 601-601 | MD16-G018 |
| 607-607 | MD16-C078 |
| 611-611 | MD16-C079 |
| 617-617 | MD16-C080 |
| 624-673 | MD16-C081 |
| 676-676 | MD16-C082 |
| 678-678 | MD16-C083 |
| 684-684 | MD16-C084 |
| 686-686 | MD16-C085 |
| 690-690 | MD16-G019 |
| 696-696 | MD16-G020 |
| 701-751 | MD16-C086 |
| 758-763 | MD16-C087 |
| 767-767 | MD16-C088 |
| 768-768 | MD16-C089 |
| 769-769 | MD16-C090 |
| 770-770 | MD16-C091 |
| 771-771 | MD16-C092 |
| 772-772 | MD16-C093 |
| 773-773 | MD16-C094 |
| 774-774 | MD16-C095 |
| 775-775 | MD16-C096 |
| 776-776 | MD16-C097 |
| 777-777 | MD16-C098 |
| 778-778 | MD16-C099 |
| 779-779 | MD16-C100 |
| 780-780 | MD16-C101 |
| 781-781 | MD16-C102 |
| 782-782 | MD16-C103 |
| 783-783 | MD16-C104 |
| 784-784 | MD16-C105 |
| 785-785 | MD16-C106 |
| 786-786 | MD16-C107 |
| 787-787 | MD16-C108 |
| 791-791 | MD16-C109 |

Eleven round batches follow claim order, at most 12 claims each. Batch 1 also carries this whole-page omission census. 120 claims fill batches 1-10, and batch 11 holds the last 9.

## Editorial 3 repair census

Local coverage on the 817-line page exited 0 at `2026-12-09T06:57:11Z`: 138 claims, 112 factual, 26 `author_guidance`, zero uncovered statements, zero literal gaps, zero link gaps, and zero premise misses against the captured sources. No lab-proof file is a candidate. The 791-line census above is the previous seed.

`scripts.labs.lab_proof check` exited 0 at `2026-12-09T06:58:06Z`. Page SHA-256 `34fa5dbdad4c90996f136d7da9c52a1abd15d02f950e274640c339725b531c58`. Proof timeout stays 540. Task 2 is 9 statements. The other five fences kept their byte hashes and moved with the page.

Main has six Mermaid diagrams. The editorial-3 head has six. This page has six. They sit beside the mechanism they teach.

Causal connectors that remained are the images-page sentence about `:latest`, the mistake name that quotes a bad reason, and the quiz stem that states a misconception for the learner to test. The other observation-to-decision connectors were split into the sourced sentences.

Task prompts name the objects. The Task 4 hint no longer states what omitting `Ingress` would change. The other hints name the row or the object to read.

Section bridges are title and route only: Module 1.3 beside the image name, and Module 1.2 beside the Pod Security levels.

Round batches, at most 12 claims, in page order: 12. Batch 1 carries the whole-page omission census, which lists zero uncovered statements.

- Batch 1: MD16-C001, MD16-C002, MD16-C003, MD16-C004, MD16-C005, MD16-C006, MD16-C007, MD16-C008, MD16-C009, MD16-C010, MD16-G001, MD16-G002
- Batch 2: MD16-G003, MD16-C011, MD16-C012, MD16-C013, MD16-G004, MD16-C014, MD16-C015, MD16-G005, MD16-C016, MD16-C017, MD16-C018, MD16-C019
- Batch 3: MD16-C020, MD16-C021, MD16-C022, MD16-C023, MD16-C024, MD16-C025, MD16-C026, MD16-C027, MD16-G006, MD16-G007, MD16-G008, MD16-C028
- Batch 4: MD16-C029, MD16-C030, MD16-G009, MD16-C031, MD16-C032, MD16-C033, MD16-G010, MD16-G011, MD16-G012, MD16-C034, MD16-C035, MD16-C036
- Batch 5: MD16-G013, MD16-C037, MD16-C038, MD16-C039, MD16-C040, MD16-C041, MD16-C042, MD16-C043, MD16-C044, MD16-G014, MD16-G015, MD16-C045
- Batch 6: MD16-G016, MD16-C046, MD16-G017, MD16-G018, MD16-C047, MD16-C048, MD16-C049, MD16-G019, MD16-C050, MD16-C051, MD16-C052, MD16-C053
- Batch 7: MD16-C054, MD16-C055, MD16-G020, MD16-C056, MD16-C057, MD16-G021, MD16-C058, MD16-C059, MD16-C060, MD16-C061, MD16-C062, MD16-C063
- Batch 8: MD16-C064, MD16-C065, MD16-G022, MD16-C066, MD16-C067, MD16-C068, MD16-C069, MD16-C070, MD16-C071, MD16-C072, MD16-C073, MD16-C074
- Batch 9: MD16-C075, MD16-G023, MD16-C076, MD16-C077, MD16-C078, MD16-C079, MD16-C080, MD16-G024, MD16-C081, MD16-C082, MD16-C083, MD16-C084
- Batch 10: MD16-C085, MD16-C086, MD16-C087, MD16-C088, MD16-G025, MD16-G026, MD16-C089, MD16-C090, MD16-C091, MD16-C092, MD16-C093, MD16-C094
- Batch 11: MD16-C095, MD16-C096, MD16-C097, MD16-C098, MD16-C099, MD16-C100, MD16-C101, MD16-C102, MD16-C103, MD16-C104, MD16-C105, MD16-C106
- Batch 12: MD16-C107, MD16-C108, MD16-C109, MD16-C110, MD16-C111, MD16-C112
