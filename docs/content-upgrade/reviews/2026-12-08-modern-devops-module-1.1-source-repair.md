# Modern DevOps 1.1 source-round preparation (#2278)

## Baseline and scope

The English page has 751 lines, Git blob `6c201627cf73724a8d6645b0a50b7c9c62b9663b` and SHA-256 `86a43811b7bb6c80fd1d2e15f9016e38446e7b7bbdc66259fe5142816f92888c` at main `ad55b21072c153020444cfc7be3bac52e3d6e35c`. The branch base `994addafe136e6b24cd95b746affbac8fc87a82b` carries the same page and source-receipt tooling. The canonical seed is absent. GPT-6.2 Sol (OpenAI, Codex) prepared the repair. [Standing scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

The learner can use a shell, read YAML and follow Git history. The lesson keeps the five outcomes: compare declarative and imperative work, design an environment-separated repository with reusable modules, apply and verify a Kubernetes declaration, investigate drift, and evaluate tools against a resource lifecycle. The preparation covers the English module only. The first independent source round is a subsequent task.

## Baseline lab decision

The shared lab inventory lists six required Bash blocks and 23 statements. The baseline uses the default namespace of the active context, relies on a directory that may already exist, and recursively deletes that directory. Its second apply relies on human interpretation of output to check for duplicates. The exercise requires lab proof. The repair uses a private kind cluster and verifies identity, replica changes and drift explicitly.

## Independent baseline editorial

Gemini 4 Neon High (Google, native AGY, high effort) returned `NEEDS_CHANGES` on checkpoint `36a1690a08bb0b19a6851908d4aaee2c86d908f4`. Its page blob is identical to the main baseline. Teaching scored 24/40 (D1–D8 each 3). The lab scored 11/25 (L1–L5: 2, 2, 2, 2, 3). The [baseline reply](2026-12-08-modern-devops-module-1.1-baseline-editorial.md) preserves the findings and provenance.

| Baseline finding | Disposition |
| --- | --- |
| M1. API object idempotency conflated with controller reconciliation. Selector changes described as orphaning Pods. | Clarify what client-side apply compares, what the controller reconciles and why ready replicas require a separate check. Teach the `apps/v1` selector's immutability. |
| M2. Active-context writes, unscoped cleanup, stale versions, and missing readiness checks. | Use a disposable kind cluster, kubeconfig and namespace. Check the reviewed binary pins and digest-pinned images. Check Docker daemon and node identity before deleting the cluster. Apply and verify the Deployment twice, then preview and verify scaling. Delete only the lab's own resources and named files. |
| M3. Source homepage links, unsupported historical claims, procurement numbers and taxonomy. | Replace the historical preamble and case with a hypothetical. Source dated licensing and all six tools from the tools' projects, the Linux Foundation and AWS. Capture the precise references for concepts, flags and output fields. |
| M4. Pseudocommands, fabricated Git output, external cloud fixtures and incomplete Ansible files. | Convert the retry comparison to a stipulated scenario. Remove unreachable and pseudo-runnable material. Put all required commands in the proof-bound exercise with explicit state checks. |
| M5. Duplicate cards and delayed feedback. | Retire Cards A–E. Keep distinct in-body predictions with immediate collapsed feedback and a new transfer on modelling an approved environment-specific override. |
| M6. Repository design and drift diagnosis lacked practice. | Map both environment roots to one shared module input. Add a repository-design transfer requiring two live checks. In the lab, compare the live field, manifest diff and stipulated incident record before restoring it. Each task has a prediction, two hints and a collapsed command solution and check. |
| M7. Vendor facts in several sections, licence claims without dates, and a market hierarchy. | Place the six peer tool rows in one dated snapshot. Keep the exercise's environment pins in Setup. Choose candidates by lifecycle, state and review behavior in the surrounding teaching. |
| M8. Repeated state and workflow sections plus a broken decision diagram. | Give state and plan one explanation, retain one mistakes table and replace the tree with a three-lifecycle decision and a worked choice. |

Baseline nits on the old shell examples, Ansible syntax and risk callout are resolved by the corresponding cuts. The complexity still uses the canonical `[MEDIUM]` marker. The voluntary style convention for the full kubectl name moved from the outcome to the exercise's setup explanation.

## Cuts and outcome effect

| Baseline lines | Material change | Effect on outcomes |
| --- | --- | --- |
| 1–25 | Preserve title, slug, order and time range. Add direct prerequisites and call the time a planning estimate. Keep five observable outcomes and remove the CLI style instruction from the outcomes. | All five retained. |
| 27–59 | Replace the grounded SEC incident, the physical-server lead times and the OpenSSL hypothetical with an environment override scenario. The precise deployment history of Knight Capital and historical procurement are no longer taught. | No stated outcome is removed. Drift gains a scenario used again in the lab. |
| 61–127 | Replace the diagrams, shell pseudocode and mock Git log with a retry case and direct comparison of declaration, deployment record and live state. Git blame and release tagging are no longer taught here. | Keeps the imperative/declarative comparison and evidence for diagnosing drift. |
| 128–135 and 192–196 | Consolidate resource identity, locking, access and sensitive values. Keep import as an identifying operation. Remove illustrative media and state-backend product names. | Keeps state and drift reasoning. |
| 136–191 and 197–274 | Remove the market hierarchy, tool catalogue diagram, AWS VM and Ansible implementations, and claims about adoption and tool market fit. Keep six peer tools and dated licences. Azure templates, Helm, Kustomize, Chef, Puppet and Salt specifics are no longer taught here. | Tool choice remains explicit, with comparable roles, a scenario and a quiz. |
| 275–321 | Remove the active-context Deployment demo, duplicate kubectl guidance and broad node-failure and network-policy detours. Keep the Deployment selector, controller and status mechanism and distinguish it from client-side apply. | Keeps Kubernetes implementation and idempotent reconciliation outcomes. |
| 323–390 | Replace three trees, vendor HCL module syntax and generic layout/naming rules with a shared module, two environment callers and one named input. Retain the drift recovery and import questions. | Keeps the repository design and drift outcomes, with a design transfer. |
| 391–495 | Merge review, patterns, anti-patterns and decision sections. Keep plan, policy, approvals, verification, least privilege and recovery. Remove broad cost, maturity and ranking assertions and duplicated decision prompts. | Keeps tool comparison, design and drift decisions. |
| 496–513 | Replace repeated and unsupported trivia with facts about UID reuse and sensitive saved plans. Keep four distinct mistakes with advice labels. | No stated outcome changes. |
| 515–557 | Five distinct quiz situations replace seven, merging repeated emergency/drift and workflow questions. | Each stated outcome remains assessed. |
| 559–679 | Rehouse the Deployment and ConfigMap tasks in private kind. Change scale from 2→4 to 1→2. Move first apply, unchanged apply, scale preview, patch and restore into three progressive tasks. Add executable assertions and controlled cleanup. | Keeps repeat application, configuration change and drift repair. |
| 681–732 | Retire duplicate Cards A–E. Add a transfer requiring environment-specific design and verification, and make the success criteria match the shape of the lab. | Keeps comparison and drift decisions while adding assessment for design. |
| 734–751 | Replace generic homepages with precise references and use a title-and-route link to Module 1.2. | No stated outcome changes. |

## Page metadata and practice

The title is “Module 1.1: Infrastructure as Code,” the published slug is `prerequisites/modern-devops/module-1.1-infrastructure-as-code`, the sidebar order is 2 and `revision_pending` is false. The complexity is MEDIUM. The 100–130 minute planning range comes from the existing lesson and hub. It allows time for reading, tool setup, each practice task, transfer and cleanup. The entry prerequisites are basic command-line use, Git Basics, Kubernetes Basics and YAML for Kubernetes. The hub's title, time range and description of declarative and imperative workflows and drift still apply.

| Outcome | Teaching, practice and assessment |
| --- | --- |
| Compare declarative and imperative workflows | The worker retry case, its prediction, and quiz 1. |
| Design an environment-separated repository | Two environment roots pass different values to one module. Quiz 2 and the transfer ask learners to place and verify different environment inputs. |
| Apply and verify Kubernetes desired state | Deployment and ConfigMap teaching, quiz 3 and the first two tasks. Setup pins kind v0.33.0 with a Kubernetes v1.37.0 node image and kubectl v1.37.3. |
| Diagnose drift | The state and evidence tables, quiz 4, and Task 3's live/configuration/diff comparison with a stated incident disposition. |
| Evaluate IaC tools | The dated tool snapshot, a resource-ownership scenario and quiz 5. |

The lab's `iac-lab` namespace contains Deployment `iac-demo` and ConfigMap `app-settings`. The Deployment uses `app: iac-demo` for its selector and template label. The web server container does not consume the ConfigMap. It is a standalone drift fixture with `theme: "dark"`, temporarily patched to `light`. The exercise queries the example's `.data.theme` field. The proof checks the Deployment UID and each stage's replica counts, including the unchanged live count during the preview. It checks the ConfigMap at all three stages and verifies cleanup.

## Cleanup path correction

The review of record on `f85972f93aec08847e81516ec72982a19020a41f` approved the scoped repair and reproduced one cleanup defect, `MD11-CLEANUP-TMPDIR-SLASH`. When the temporary directory ends in a slash, a path-normalizing `mktemp` can return a workspace the old string comparison rejects. Setup and cleanup now resolve the temporary directory to its physical path before using it. Cleanup gives a diagnostic if the resolved directory differs. Scratch controls passed with a trailing slash, a symlink and a relative path with a conflicting `CDPATH` entry. Each control also verified refusal when cleanup resolved to a different directory.

## Author omission census

| Surface | Author coverage |
| --- | --- |
| Frontmatter, banner and outcomes | The page-specific record, the committed hub and the linked prerequisite pages cover the publication and planning metadata. |
| Constructive examples and workflow | Declared examples establish fixture values. Captured upstream documentation supports resource identity, repeat effects, previews, state, policy, environment inputs and controller behavior. |
| Vendor table and citations | Each tool row binds its upstream description and linked destinations. The date comes from this preparation. |
| Practice, quiz and transfer | Question setups and fixture values are stipulated on the page. Upstream command references and API definitions support the command behavior and output fields. The proof is execution evidence, with no lab-proof file in the candidate set. |
| Sources and next module | Each external destination has a capture. The internal route matches the committed GitOps module. |

The census covers all 461 lines. Claims cover 263 lines. The other 198 are blank lines, headings, table structure, fence delimiters and disclosure markup. The author census lists zero uncovered material statements. The 131 claim proposals include 24 labelled advice claims and 56 premises. The proposed first round has 11 batches of at most 12 claims. Batch 1 also repeats the whole-page omission census.
