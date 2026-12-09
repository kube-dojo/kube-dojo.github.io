# Modern DevOps 1.3 source-round preparation (#2278)

Recorded 2026-12-09T03:35:53Z. Grok 4.7 (xAI, native Grok CLI, high effort) prepared this repair as dispatch task `turn-kd-38-md13prep`. Commits carry `X-Agent: grok/turn-kd-38-md13prep`. The round verifier will sit outside xAI. The baseline editorial reviewer is Gemini 4 Neon High (Google). [Standing scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

## Baseline

The English page on the pinned main bytes has 717 lines and SHA-256 `189518539c532b8202b35f7a0684def42edf447f34860e1fbfea1b0be0ca26ce`. No canonical seed existed. The empty branch pin is `edc2b6d8f2d6f3ae53efc911d0510f9dbe6670e3`, and that commit still carries those page bytes. The preparation does not rewrite for a word quota. It keeps the CI/CD spine and replaces unsourced, volatile, or unsafe material. The repaired page is 311 lines, SHA-256 `d55df0219ed9f0582d98c0be4eb77827276c1f512684932bb5b7bc54c4b5bae3`.

## Baseline editorial

Gemini 4 Neon High returned `NEEDS_CHANGES` on that pin. Module 25/40 (D1 4, D2 through D8 are 3). Lab 11/25 (L1 3, L2 through L5 are 2). Citation Gate failed. Prediction clauses 1, 2, 3, and 5 failed. Clause 4 failed on sectioning: the count was 4 and the raw position passed, but the cards sat inside Task 7. The [baseline reply](2026-12-09-modern-devops-module-1.3-baseline-editorial.md) is the verbatim result with filesystem locations redacted. Dispatch result SHA-256 `c7fe93f92ed4dc72f6e421368d27d6f232f96baabaecb640d92f7912fe28569e`. Finished `2026-12-09T02:59:08.051033+00:00`. Task `turn-kd-38-md13prep-ed1`, run nonce `ff277307cbd34bdd9e36cebd8216ec9e`.

Legacy `check_citations.py` returned PASS with 17 sources, and `verify_module.py` reported `anti_fabrication_no_unsourced_anecdote: true` and `outcomes_aligned: true`. `passed: false` only because `sources_all_reachable: false` with 17 offline `fetch_failed`. That reachability result is unknown. It is not proof that the URLs were broken, and it did not see the unsourced story.

| Baseline finding | Disposition |
| --- | --- |
| M1. Unsourced canary war story, uncited timing claims, and a fabricated Trivy CVE table including `Total: 0`. | Cut. No incident story, no timing number, and no invented scanner output remain. |
| M2. Response instruction after the reveal, disclaimer transitions, and Cards A through D inside Task 7. | Cut. Prompt before reveal. Five scenario quizzes. Zero cards. One transfer after the tasks and before the success criteria. The rubric allows zero cards. |
| M3. Diagram and prose signed an image before it was stored. | Cut the diagram. The advice now says to give the bytes an identity and store that identity before describing a signature. The exercise does not run Cosign. |
| M4. `Kubernetes 1.35+`, undated tool claims, and leadership language such as gold standard. | Cut. One peer snapshot dated 2026-12-09. No ranking and no market-share sentence. |
| M5. Hosted GitHub Actions exercise with floating tags, an npm cache, and `--vuln-type`. | Not carried forward. The exercise is local Bash. It does not use a hosted account, Docker, Trivy, Cosign, or a cluster. |
| M6. Outcomes 2, 3, and 5 were not delivered by the exercise. | Outcome 2 is the checksum, the refusing gate, the store, and the promotion of the same bytes. Scan and sign are read from pinned sentences and are not run. Outcome 3 is matching a quoted sentence, including GitLab CI and Jenkins, not a ranking. Outcome 5 keeps the digest and the earlier gate. Caching and vendor timeouts are cut. |
| M7. Worked example and unexplained names (SAST, OIDC, expand-and-contract). | The worked example is one labelled hypothetical. Those unexplained names are removed rather than defined. |
| M8. The exercise was not a runnable local proof. | Six Bash fences, command-page links, cleanup, three-tier hints, and a proof bound to the repaired page. |
| M9. Orphaned kubectl sentence, re-teaching of Modules 1.1 and 1.2, and duplicated pattern and mistake sections. | The kubectl sentence is gone. One bridge sentence names the two lessons and does not re-teach them. Pattern and mistake sections are removed. The Deployment exceptions and the gate carry the mistakes that still have a source. |
| N1. Banner colons inside bold, and `## Learning Outcomes`. | `**Complexity**:` and `## What You'll Be Able to Do`. |
| N2. Kitchen analogy. | Cut. |
| N3. CruiseControl and Flickr history lines. | Cut. |
| N4. Truncated workflow YAML. | Cut. Illustrative CI YAML is not in the repaired page. |
| N5. Repeated summary labels. | The two pause answers use `Answer`. The five quizzes use numbered questions. No code span inside a summary. |

## Section map

The repaired page is shorter because unsourced and volatile sections were removed. Every stated outcome remains, narrowed where a source was missing. The narrowing is in the outcome table below.

| Baseline section | Lines | Change | Effect on the stated outcomes |
| --- | --- | --- | --- |
| Learning Outcomes | 17–25 | Five outcomes rewritten to the sentences that have sources. | No outcome removed. Outcomes 2, 3, and 5 are narrower. |
| Why This Module Matters | 27–36 | War story and timings replaced by one hypothetical and a bridge to Modules 1.1 and 1.2. | No outcome removed. |
| Core Concepts | 37–61 | Replaced by glossary quotations and one pause. | Outcome 1 stays, and it now includes where each glossary description stops. |
| Anatomy of a Pipeline | 62–131 | Unsourced stage tour, mermaid, and the worked commit story cut. | Outcome 2 no longer promises a live multi-stage vendor pipeline. The identity, store, and promote sequence remains and is practised. |
| Infrastructure as Code in the Pipeline | 132–143 | Re-teaching cut. One bridge sentence remains. | No outcome removed. |
| Container-Native CI/CD | 144–177 | Trivy, Cosign, SLSA, and the images page quoted. Signing-before-store diagram cut. | Outcome 2 reads scan and sign sentences and does not run those programs. |
| Tool Comparison | 178–204 | Rankings cut. One dated peer table. Argo Workflows added because its README was captured. | Outcome 3 is matching a quoted sentence, not a trade-off ranking. |
| Deployment Strategies | 205–236 | Unsourced risk, cost, and rollback-speed table cut. Recreate, RollingUpdate, the canary sentence, and the rollback limits are quoted from the Deployment page. | Outcome 4 stays. Blue-green is named from the glossary and its traffic rules are not defined. |
| Patterns and Anti-Patterns | 237–261 | Cut. | No outcome removed. The sourced exceptions moved to the Deployment section and the gate. |
| Decision Framework | 262–277 | Cut. It ranked tools. | Outcome 3 no longer promises a ranking. |
| Did You Know | 278–284 | CruiseControl, Flickr, and DORA lines cut. | No outcome removed. No adoption number remains. |
| Common Mistakes | 285–295 | Cut as a section. | Caching and vendor timeouts leave outcome 5. The digest and the earlier gate stay. |
| Quiz | 296–339 | Replaced by five scenarios. | Assessment remains. |
| Hands-On, Tasks 1–7 | 340–684 | Hosted GitHub Actions, npm, Docker, and Trivy exercise not carried forward. | Outcome 2 is practised as checksum, refuse, store, and promote. The exercise does not create a Deployment. |
| Success criteria and sources | 685–712 | Rebuilt against the repaired page and the captured URLs. | No outcome removed. |
| Next Module | 713–717 | Title and route only. | No outcome removed. Module 1.4 is not paraphrased. |
| Cards A–D | inside Task 7 | Retired. | Assessment remains the quizzes, the pauses, and the transfer. |

## Repaired outcomes

| Outcome | Where it is taught and checked |
| --- | --- |
| Differentiate continuous integration, continuous delivery, and continuous deployment by the CNCF glossary, including where each description stops. | The three glossary paragraphs, the first pause, quiz 1, and the first success criterion. |
| Rehearse one artifact: checksum, refuse a changed copy, store the original bytes, and promote those same bytes. Read Trivy and Cosign. Do not run them. Do not start a cluster. | The images page, the OCI descriptor, the Trivy and Cosign sentences, Tasks 1 through 3, and quizzes 2 and 5. |
| Match GitHub Actions, GitLab CI, Jenkins, Tekton, and Argo Workflows to one pinned sentence each. Do not rank them. | The dated snapshot, the second pause, and quiz 4. |
| Compare Recreate, RollingUpdate, and the Deployment canary sentence, and contrast that shape with the OpenGitOps pull principle. Do not define blue-green traffic rules. | The Deployment paragraphs, principle 3, and quiz 3. |
| Explain a moved tag versus a digest, and show a gate that refuses promotion when the checksum changes. | The images paragraph, Task 2, and quiz 5. |

Effects recorded here: outcome 2 no longer promises a live scan, a live signature, or a cluster deploy. Outcome 3 no longer promises a ranking. Outcome 5 no longer promises caching or a vendor timeout. The exercise does not create a Deployment.

## Page metadata

| Field | Value |
| --- | --- |
| title | Module 1.3: CI/CD Pipelines |
| slug | prerequisites/modern-devops/module-1.3-cicd-pipelines |
| revision_pending | false |
| sidebar order | 4 |
| Complexity | `[MEDIUM]` |
| Time | 100–130 minutes (planning estimate for reading, setup, practice and cleanup) |
| Prerequisites | Module 1.1: Infrastructure as Code, and Module 1.2: GitOps |

The English hub row still reads CI/CD Pipelines, 100–130 min, "Compare integration, delivery, and deployment workflows." This repair does not edit the hub. The banner labels that same range as a planning estimate. The banner line is `> **Time to Complete**: 100–130 minutes (planning estimate for reading, setup, practice and cleanup).` The complexity line is `> **Complexity**: `[MEDIUM]``.

Frontmatter on the repaired page:

```
title: "Module 1.3: CI/CD Pipelines"
slug: prerequisites/modern-devops/module-1.3-cicd-pipelines
revision_pending: false
sidebar:
  order: 4
```

## Lab decision

The exercise asks the learner to run commands. A lab proof applies. `scripts/labs/proofs/md-1.3-cicd-pipelines.json` binds the repaired page.

| Field | Value |
| --- | --- |
| Page SHA-256 | `d55df0219ed9f0582d98c0be4eb77827276c1f512684932bb5b7bc54c4b5bae3` |
| Proof SHA-256 | `43158be990b6583d5f2e98422524a38c933687452f8d4548a2d20f2cbb7efe84` |
| Schema | `kubedojo-lab-proof/1` |
| Timeout | 180 seconds |
| Blocks | 6 required, 29 statements |
| Local `lab_proof.py check` | exit 0 at 2026-12-09T03:33:58Z |
| Local `lab_proof.py run` | PASS at 2026-12-09T03:34:16Z, 29 of 29 statements, lab shell exit 0, bash GNU bash 5.3.9(1)-release |
| Hosted "Lab proofs on kind" | Not run yet. The PR run is the hosted evidence. |

The exercise does not invoke Git, so it does not clear `GIT_DIR`. It does not start kind, Docker, or a registry. The checksum is a SHA256 checksum of a text file, labelled as a stand-in, not an OCI digest and not a Cosign signature. The gate prints `promotion refused` inside an `if` and does not copy the changed file. Cleanup removes the workspace only when the path matches `/tmp/`.

## Guidance claims

Eight sentences are labelled `**Lesson advice.**` Each is an `author_guidance` claim. Premises cite upstream pages, not this lesson. No lab-proof file is a candidate.

| ID | Line | Advice | Premises |
| --- | --- | --- | --- |
| MD13-G001 | 31 | **Lesson advice.** Product sentences that can go stale live only in the dated snapshot. | P1: The pinned GitHub Actions introduction describes workflows that build and test pull requests.; P2: The GitLab CI/CD page, the Jenkins README, the Tekton pipelines document, and the Argo Workflows README each describe that project's own model. |
| MD13-G002 | 56 | **Lesson advice.** When a manifest names an image, follow the images page: do not rely on a tag that can move, and do not leave the tag off. Name a digest, or a tag you mean, and treat the digest as the identity you can verify. | P1: The Kubernetes images page says tags can be moved to point to different images, but digests are fixed.; P2: The same page says that if you do not specify a tag, Kubernetes assumes you mean the tag latest, and that you should avoid using the latest tag when deploying containers in production. |
| MD13-G003 | 62 | **Lesson advice.** Give the bytes an identity and store that identity before you describe a signature on them. Read the Cosign sentence as signing, verification, and storage in a registry. Do not read it as a test that the application logic is correct. | P1: The OCI image descriptor says the digest property is required and that retrieved content should be verified against this digest when consumed via untrusted sources.; P2: The Cosign v3.1.6 README describes signing OCI containers and other artifacts using Sigstore, including container signing, verification, and storage in an OCI registry. |
| MD13-G004 | 66 | **Lesson advice.** Stop at those sentences. Do not add a SLSA level number this page does not quote. | P1: The SLSA v1.2 index says SLSA is a specification for describing and incrementally improving supply chain security, organized into a series of levels that describe increasing security guarantees.; P2: The same index says version 1.2 defines several SLSA levels and tracks, as well as recommended attestation formats, including provenance. |
| MD13-G005 | 80 | **Lesson advice.** Match a platform to a sentence you can quote from its own page. Do not add a strength, a weakness, or a market position this table does not contain. | P1: The GitHub Actions introduction describes workflows, jobs, and runners for that product.; P2: The GitLab CI page, the Jenkins README, the Tekton pipelines document, and the Argo Workflows README each describe that project's own model. |
| MD13-G006 | 105 | **Lesson advice.** A job that applies a change by calling the cluster API from outside the cluster is not principle 3. Principle 3 names agents that pull. The principles document does not define the word push. The Deployment strategies above are about how a Deployment replaces Pods. They are not a definition of principle 3. | P1: OpenGitOps principle 3 says software agents automatically pull the desired state declarations from the source.; P2: The v1.0.0 principles document does not define the word push.; P3: The Kubernetes Deployment page describes how a Deployment replaces Pods. It does not define OpenGitOps principle 3. |
| MD13-G007 | 148 | **Lesson advice.** Use the rehearsal to see identity, a refusing gate, a store, and a promotion of the same bytes. Do not call the file an image, and do not call the checksum a Cosign signature. | P1: The Debian bookworm sha256sum page describes printing a SHA256 checksum of a file.; P2: The Cosign v3.1.6 README describes container signing, verification, and storage in an OCI registry. It does not describe this lesson's checksum file as a signature. |
| MD13-G008 | 273 | **Lesson advice.** Copy from `store` under the original checksum. The check is the promoted file's checksum against that stored checksum. Leaving the changed `artifact.txt` in place is not a promotion. | P1: sha256sum prints a checksum of the file it reads.; P2: A changed file does not have the same checksum as the file that was stored, so the stored checksum identifies the original bytes. |

## Omission census

Sixty factual claims and eight guidance claims cover every material statement. Lines outside those claims are frontmatter delimiters, blank lines, the blank blockquote markers between banner fields, headings, disclosure wrappers (`<details>` and `</details>`), the table separator, and the Bash fence markers. The census lists zero uncovered statements. No lab-proof file is a candidate.

| Claim | Lines | Kind | Opening |
| --- | --- | --- | --- |
| MD13-C001 | 2-6 | internal | title: "Module 1.3: CI/CD Pipelines" slug: prerequisites/modern-devops/module-1.3-cicd-pip |
| MD13-C002 | 9-9 | internal | > **Complexity**: `[MEDIUM]` |
| MD13-C003 | 11-11 | internal | > **Time to Complete**: 100–130 minutes (planning estimate for reading, setup, practice an |
| MD13-C004 | 13-13 | internal | > **Prerequisites**: [Module 1.1: Infrastructure as Code](/prerequisites/modern-devops/mod |
| MD13-C005 | 17-17 | external | - Differentiate continuous integration, continuous delivery, and continuous deployment by  |
| MD13-C006 | 18-18 | mixed | - Rehearse one artifact: checksum it, refuse a changed copy, store the original bytes unde |
| MD13-C007 | 19-19 | mixed | - Match GitHub Actions, GitLab CI, Jenkins, Tekton, and Argo Workflows to the operating se |
| MD13-C008 | 20-20 | mixed | - Compare Recreate, RollingUpdate, and the Deployment page's canary sentence, and contrast |
| MD13-C009 | 21-21 | mixed | - Explain a moved tag versus a digest from the Kubernetes images page, and show a gate tha |
| MD13-C010 | 25-25 | internal | **Hypothetical scenario:** A pipeline checks one file. A later job runs a file that was re |
| MD13-C011 | 27-27 | mixed | [Module 1.1: Infrastructure as Code](/prerequisites/modern-devops/module-1.1-infrastructur |
| MD13-C012 | 29-29 | internal | The exercise below is a local Bash rehearsal. It does not install a CI product, push to a  |
| MD13-G001 | 31-31 | author_guidance | **Lesson advice.** Product sentences that can go stale live only in the dated snapshot. |
| MD13-C013 | 35-35 | external | The [continuous integration](https://glossary.cncf.io/continuous-integration/index.md) glo |
| MD13-C014 | 37-37 | external | The [continuous delivery](https://glossary.cncf.io/continuous-delivery/index.md) glossary  |
| MD13-C015 | 39-39 | external | The [continuous deployment](https://glossary.cncf.io/continuous-deployment/index.md) gloss |
| MD13-C016 | 41-41 | internal | **Pause and predict**: A merge produces a tested artifact. A person later copies a file on |
| MD13-C017 | 44-46 | external | <summary>Answer</summary> The continuous-integration page says the CI process ends with a  |
| MD13-C018 | 52-52 | external | The [Kubernetes images page](https://kubernetes.io/docs/concepts/containers/images/) says  |
| MD13-C019 | 54-54 | external | The [OCI image descriptor](https://raw.githubusercontent.com/opencontainers/image-spec/v1. |
| MD13-G002 | 56-56 | author_guidance | **Lesson advice.** When a manifest names an image, follow the images page: do not rely on  |
| MD13-C020 | 58-58 | external | The [Trivy v0.77.0 README](https://raw.githubusercontent.com/aquasecurity/trivy/v0.77.0/RE |
| MD13-C021 | 60-60 | external | The [Cosign v3.1.6 README](https://raw.githubusercontent.com/sigstore/cosign/v3.1.6/README |
| MD13-G003 | 62-62 | author_guidance | **Lesson advice.** Give the bytes an identity and store that identity before you describe  |
| MD13-C022 | 64-64 | external | The [SLSA v1.2 index](https://raw.githubusercontent.com/slsa-framework/slsa/v1.2/docs/spec |
| MD13-G004 | 66-66 | author_guidance | **Lesson advice.** Stop at those sentences. Do not add a SLSA level number this page does  |
| MD13-C023 | 70-70 | internal | Each cell is a sentence from that project's own page, captured for this lesson. The pages  |
| MD13-C024 | 72-72 | internal | / Project / Pinned page / What that page says / |
| MD13-C025 | 74-74 | external | / GitHub Actions / [understand-github-actions.md](https://raw.githubusercontent.com/github |
| MD13-C026 | 75-75 | external | / GitLab CI / [Get started with GitLab CI/CD](https://docs.gitlab.com/ci/), captured 2026- |
| MD13-C027 | 76-76 | external | / Jenkins / [README](https://raw.githubusercontent.com/jenkinsci/jenkins/jenkins-2.594/REA |
| MD13-C028 | 77-77 | external | / Tekton Pipelines / [pipelines.md](https://raw.githubusercontent.com/tektoncd/pipeline/v1 |
| MD13-C029 | 78-78 | external | / Argo Workflows / [README](https://raw.githubusercontent.com/argoproj/argo-workflows/v4.1 |
| MD13-G005 | 80-80 | author_guidance | **Lesson advice.** Match a platform to a sentence you can quote from its own page. Do not  |
| MD13-C030 | 82-82 | internal | **Pause and predict**: A platform team wants each CI task to run as a Pod on the cluster.  |
| MD13-C031 | 85-87 | external | <summary>Answer</summary> The Tekton v1.19.0 row. That page says each Task in a Pipeline e |
| MD13-C032 | 93-93 | external | The [Deployment page](https://kubernetes.io/docs/concepts/workloads/controllers/deployment |
| MD13-C033 | 95-95 | external | For Recreate, that page says all existing Pods are killed before new ones are created when |
| MD13-C034 | 97-97 | external | For RollingUpdate, that page says the Deployment updates Pods in a rolling update fashion, |
| MD13-C035 | 99-99 | external | On canary, that page says that if you want to roll out releases to a subset of users or se |
| MD13-C036 | 101-101 | external | On rollback, that page says that by default all of the Deployment's rollout history is kep |
| MD13-C037 | 103-103 | mixed | The [OpenGitOps principles v1.0.0](https://raw.githubusercontent.com/open-gitops/documents |
| MD13-G006 | 105-105 | author_guidance | **Lesson advice.** A job that applies a change by calling the cluster API from outside the |
| MD13-C038 | 110-112 | external | <summary>1. A tested artifact exists. In this scenario, production changes when someone co |
| MD13-C039 | 117-119 | internal | <summary>2. The file you are about to promote has a different checksum from the file you s |
| MD13-C040 | 124-126 | external | <summary>3. Someone deletes one Pod by hand during a Recreate upgrade and expects the Depl |
| MD13-C041 | 131-133 | external | <summary>4. A workflow must run each task as a Pod, and a second system must orchestrate p |
| MD13-C042 | 138-140 | external | <summary>5. A manifest omits the image tag. A second manifest uses a tag that a later push |
| MD13-C043 | 146-146 | mixed | This exercise uses Bash, `mktemp`, `mkdir`, `sha256sum`, `cut`, `cp`, and `rm` on your mac |
| MD13-G007 | 148-148 | author_guidance | **Lesson advice.** Use the rehearsal to see identity, a refusing gate, a store, and a prom |
| MD13-C044 | 150-158 | external | Command pages for every block below: - [Bash man page](https://man7.org/linux/man-pages/ma |
| MD13-C045 | 162-166 | external | **If you see** an error from `mktemp`, the shell could not create a directory under `/tmp` |
| MD13-C046 | 178-182 | external | **If you see** an empty checksum, `sha256sum` did not write `checksum.txt` or `cut` did no |
| MD13-C047 | 196-200 | external | **If you see** the word `promoted` instead of `promotion refused`, the checksum did not ch |
| MD13-C048 | 217-221 | external | **If you see** `test` fail, the promoted copy's checksum is not the stored checksum. **Bef |
| MD13-C049 | 234-238 | external | **If you see** `test` fail, `promoted/current` does not contain the stored checksum. **Bef |
| MD13-C050 | 250-254 | external | **If you see** `refusing cleanup`, the workspace path did not start with `/tmp/`. The bloc |
| MD13-C051 | 169-173 | external | LAB_DIR=$(mktemp --directory --tmpdir=/tmp) cd "$LAB_DIR" mkdir --parents store promoted p |
| MD13-C052 | 185-191 | external | sha256sum artifact.txt > checksum.txt digest=$(cut --delimiter=' ' --fields=1 checksum.txt |
| MD13-C053 | 203-212 | external | printf 'login-service v2\n' > artifact.txt sha256sum artifact.txt > changed.txt changed=$( |
| MD13-C054 | 224-229 | external | cp "store/$digest/artifact.txt" promoted/artifact.txt sha256sum promoted/artifact.txt > pr |
| MD13-C055 | 241-245 | external | printf '%s\n' other > promoted/current printf '%s\n' "$digest" > promoted/current restored |
| MD13-C056 | 257-266 | external | cd / case "$LAB_DIR" in /tmp/*) rm --recursive --force "$LAB_DIR" printf '%s\n' "workspace |
| MD13-C057 | 271-271 | internal | A second environment should keep the bytes it already runs. Production should receive the  |
| MD13-G008 | 273-273 | author_guidance | **Lesson advice.** Copy from `store` under the original checksum. The check is the promote |
| MD13-C058 | 277-282 | external | - You can point to the glossary sentence that ends CI at a tested artifact, the sentence t |
| MD13-C059 | 286-307 | external | - [CNCF glossary: continuous integration](https://glossary.cncf.io/continuous-integration/ |
| MD13-C060 | 311-311 | internal | Next: [Module 1.4: Observability Fundamentals](/prerequisites/modern-devops/module-1.4-obs |

## Class census

| Class | Members on the baseline page | Disposition |
| --- | --- | --- |
| Unsourced narrative and fabricated command output | Canary story, timings, DORA, CruiseControl, Flickr, Trivy `Total: 0` | Cut |
| Advice without a Lesson advice label | Product-scope sentences and practice warnings | Eight labelled advice sentences |
| Tool facts outside one dated snapshot | GitHub Actions, GitLab CI, Jenkins, Tekton, plus later Argo | One table dated 2026-12-09. Cells quote each project's own page |
| Universal only, always, never, or all where the manual names an exception | Recreate "all Pods" | The page quotes the Deployment page and then quotes the upgrade-only guarantee, the manual-delete exception, and the StatefulSet sentence |
| Hosted CI and floating image tags | Tasks 1–7 | Replaced by the local Bash rehearsal |
| Next-module paraphrase | Final section | Title and route only |
| Signing before the bytes are stored | Mermaid and the stage list | Cut. Advice states identity, then store, then a signature description |
| Command output whose format no source states | Promised Trivy tables and imagined digests | The exercise prints stable markers. The checksum line format is the sha256sum manual |
| Exercise setup that could follow an inherited Git directory | Not applicable | This exercise never runs Git |

## Round batches

Six batches, at most twelve claims. Batch 1 also carries this whole-page census.

| Batch | Claims | Note |
| --- | --- | --- |
| 1 | MD13-C001, MD13-C002, MD13-C003, MD13-C004, MD13-C005, MD13-C006, MD13-C007, MD13-C008, MD13-C009, MD13-C010, MD13-C011, MD13-C012 | Whole-page omission census.
| 2 | MD13-G001, MD13-C013, MD13-C014, MD13-C015, MD13-C016, MD13-C017, MD13-C018, MD13-C019, MD13-G002, MD13-C020, MD13-C021, MD13-G003 |
| 3 | MD13-C022, MD13-G004, MD13-C023, MD13-C024, MD13-C025, MD13-C026, MD13-C027, MD13-C028, MD13-C029, MD13-G005, MD13-C030, MD13-C031 |
| 4 | MD13-C032, MD13-C033, MD13-C034, MD13-C035, MD13-C036, MD13-C037, MD13-G006, MD13-C038, MD13-C039, MD13-C040, MD13-C041, MD13-C042 |
| 5 | MD13-C043, MD13-G007, MD13-C044, MD13-C045, MD13-C046, MD13-C047, MD13-C048, MD13-C049, MD13-C050, MD13-C051, MD13-C052, MD13-C053 |
| 6 | MD13-C054, MD13-C055, MD13-C056, MD13-C057, MD13-G008, MD13-C058, MD13-C059, MD13-C060 |

## What this preparation does not do

This record does not open a source round and does not record verifier verdicts. A runner does the round after the repair lands. The hosted lab run ID is filled from the PR's "Lab proofs on kind" job.
