# Philosophy & Design 1.3 source verification, fix round 1

The source receipt builder refused issuance with `claim_verdict`. The round supported 49 of 51 claims and found one unsupported and one contradicted. There were zero omissions, unreadable judgments or unsupported guidance premises. The four claims found unsupported in round 1 are now supported. The single verdict flip was adjudicated. [Combined verdicts](2026-12-08-philosophy-design-module-1.3-fix-round-1-source-verdicts.json)

## Inputs and proof lineage

The page repair merged as `05fad8a63f7bb97ee344ecfcf9a5a0bdcea1b46f`. The English page changed from SHA-256 `0305ff741cfdd26ee2a0b6dc3b9226d1996595e0ff5b499e181a94bfa24fb0af` to `f3161c54439b112fed51dcaada8bb764408f2e83173f35abad29ad681e22e172`, Git blob `19173f20d82001b257497ad414d97f554d3ea09f`. Its seed went from `eb2c08704e287fed9779c4f7ba9fc27185d1caeec114161d3bb21251f5517c29` to `c56afbfd3f81f0565f91d9a395c655cb38573d043b51d6fc86f9ff312730bb4d`. The original seed remains the parent and the round-one verdicts at SHA-256 `20d90a681dc941816af8f98fed3b32a4a80c4614e924f256f395bff81cc64fe7` are the prior set. [Page repair #4433](https://github.com/kube-dojo/kube-dojo.github.io/pull/4433) · [Repair record](2026-12-08-philosophy-design-module-1.3-fix-1-repair.md)

A literal replay of all guidance premises found that only `PD13-G01.P1` used the reviewed page as its sole candidate. The builder rejected it with `guidance premises require evidence outside the reviewed page`. The seed-only correction merged as `955c595e6dbda4c8e98b5dc522e7113fea94768e` and removed that one explicit premise. All 19 remaining declared premises passed the evidence-binding replay. The corrected seed SHA-256 is `05cb13854b21b366c8b02eeca9b9b6468beae5a33932defa54e713eef97bf089`. The full guidance diff is the removal of `PD13-G01.P1`. Page SHA-256 before and after the seed-only correction is `f3161c54439b112fed51dcaada8bb764408f2e83173f35abad29ad681e22e172`. [Seed correction #4435](https://github.com/kube-dojo/kube-dojo.github.io/pull/4435)

Main's builder reproduced packet SHA-256 `b53d7f24a97ef6e57b8b18c48b619755c51e347055f89d569530f02ac0777dce` with zero literal gaps, link gaps or waivers. Zero judgments carried and all 51 claims reopened. The five reduced batches contained 12, 12, 12, 12 and 3 claims. Batch 1 checked the whole page. All five packets used unpublished Git pin `a392de424b137aac5693bffb82df74f5e1567541`.

## Editorial, lab, and deployment

Gemini 4 Neon High (Google, native AGY) approved the exact page with 35/40 for teaching, 23/25 for practice and 22/22 guidance claim approvals. The sealed editorial reply SHA-256 is `23cd073d7c7cd584ccc83ab4eed05b6f96e3aa9972777060da91151d0a307afd`. The guidance approval JSON is `08130acd34810c21db1d7a324c656c39ce60fbec881538abfcb334dfdbe00cac`. [Editorial in the repair record](2026-12-08-philosophy-design-module-1.3-fix-1-repair.md#independent-editorial-review)

Lab inventory found zero executable blocks on blob `19173f20d82001b257497ad414d97f554d3ea09f`. The only fence is a Mermaid diagram, and the exercise asks for a written study plan. Proposed `lab_execution: not_applicable` binds those bytes. [Lab applicability check](2026-12-08-philosophy-design-module-1.3-fix-1-repair.md#lab-applicability-and-local-checks)

The deployed lesson returned HTTP 200 on `2026-12-08T02:39:45Z` and passed all five HTML checks. Pages run `47971399246` served deployment head `05fad8a63f7bb97ee344ecfcf9a5a0bdcea1b46f`, which contains the same English page bytes. The smoke record SHA-256 is `c3b3fbf605dd8f174cf5026df5ecc0b3e5cfc01ad754222fbe872d725890bfb8`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47971399246) · [Deployed smoke](2026-12-08-philosophy-design-module-1.3-fix-round-1-deployed-smoke.json)

## Validated batches

The native Claude Code stream attested Claude Opus 5.5 (Anthropic), the same verifier identity as round 1. Each counted reply passed the exact packet and claim-coverage check and the literal quote and digest checks. Batch 1's first reply used the reviewed page as positive evidence for an implied guidance premise. The builder rejected that evidence, and a new attempt on the same packet furnished the counted judgment. The table shows the five accepted batches before adjudication.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | ---: | ---: | ---: | ---: |
| 1 | `82ce85411c1240468b7d81b07c81e92c` | 11 | 0 | 1 | 0 |
| 2 | `0c64dc409d854b2b9f0e36f6eab4ff70` | 11 | 1 | 0 | 0 |
| 3 | `121acdb26214471fb7d1a962c9f8208d` | 12 | 0 | 0 | 0 |
| 4 | `34777ccea7e747b28c35f9aec9ed90cb` | 12 | 0 | 0 | 0 |
| 5 | `d891e9f6d7e7419ea660622fc9479e9a` | 3 | 0 | 0 | 0 |

## Adjudication and receipt disposition

The first receipt attempt returned `verdict_flip` for `PD13-004`. The prior and new claim digest is `sha256:587f8fb1f601aa86cfdfe4a98944f194533c16250174973c76072e9e69d13ba7`. Gemini 4 Neon High (Google, native AGY) judged one blind packet and returned `UNSUPPORTED`. Its run nonce is `79e3f9059310474cbeb7eebddebe1daa` and the reply SHA-256 is `522beba4e9abafa8f1df32133a719d4f98891b4e67b2e6188ea96627b1de4911`. The independent reply passed the packet checks and replaced the batch verdict. `PD13-003` has a changed candidate snapshot and did not qualify as a flip.

The final builder run exited 1 with `retryable: false` and `claim PD13-003 is not SUPPORTED (CONTRADICTED)`. It issued no receipt. The receipt check and LEAD ACCEPT request require an issued receipt. The 21 external captures replayed against the corrected seed. The combined verdicts SHA-256 is `ba6575e81abc693347929ab8ff1a2a9c680a9c622f74c56897428f7c4fe85d8d`.

## Remaining finding classes

| Class | Claim | Evidence gap and next repair |
| --- | --- | --- |
| Prerequisite display title | `PD13-003` | Module 1.1 uses its old title in the lesson header. Use the title in the linked module's frontmatter. |
| Curriculum provenance and advice | `PD13-004` | The pinned CNCF tree provides file names. The example objectives need retained evidence from those curricula or wording scoped to the captured Linux Foundation outlines. Label the recheck recommendation as study advice. |

The stream lead owns the next repair and ledger disposition. The Philosophy & Design hub's time estimate is a separate item.

## Verbatim negative rationales

### PD13-003, CONTRADICTED

> Both links resolve to existing modules, and the Module 1.2 title matches its source exactly ('Module 1.2: Declarative vs Imperative - The Philosophy'). The Module 1.1 label does not. The candidate blob 15a1c466 at slug module-1.1-why-kubernetes-won has the title 'Module 1.1: Kubernetes Origins and Orchestration Tradeoffs', and Module 1.2's own prerequisite line links the same path under that current title. So the page names its prerequisite with a title the module no longer has ('Why Kubernetes Won'). Learners following the sidebar would not see that name. The prerequisite relationship and paths are fine. Only the displayed title is contradicted.

### PD13-004, UNSUPPORTED in batch 2

> Some parts are supported. The FAQ capture (retrieved 2026-12-07T23:49Z) lists v1.37 for each of the CKA, CKAD and CKS exam environments, and the curriculum README says it is "the latest version of the curriculum" for those exams. The last sentence also says the examples below use the pinned CNCF curricula. The captured pinned tree (f5ab45e) only lists file names such as CKA_Curriculum_v1.37.pdf and contains no objective text. No captured source shows that the example objectives on lines 65-67 appear in those pinned curriculum documents. Only the Linux Foundation outline pages, which are a different source, contain that wording. A file name match cannot establish this conjunctive provenance claim.

### PD13-004, UNSUPPORTED after adjudication

> Classified as factual because line 61 appears under '## Exam snapshot' with the label '**Checked 2026-12-07.**' rather than an explicit lesson-advice label. Supported portions: (1) The 2026-12-07 check date and Kubernetes 1.37 listing for CKA, CKAD, and CKS are supported by the captured Linux Foundation FAQ snapshot (retrieved 2026-12-07T23:49:40.213450+00:00, sha256:cb34d98f43ac721d3942dc7ae196ab08bb2b5e5d08de300e94b4a404ade9b90f), which states that the CKA, CKAD, and CKS exam environments are currently running Kubernetes v1.37 and align with the most recent K8s minor version within 4 to 8 weeks of release, corroborated by the three Linux Foundation certification pages. (2) The characterization of https://github.com/cncf/curriculum as the CNCF curriculum repository holding the latest curricula for CKA, CKAD, and CKS is supported by its captured README and root file list (sha256:cba163eed9e59bad77a1d26a89a22838c51d2f2591eb66ed207098cf7313e50c). (3) The Linux Foundation exam outlines half of Sentence 3 is supported by the three captured Linux Foundation certification pages (CKA, CKAD, CKS), each listing Kubernetes v1.37 and the exact domains and example objectives summarized in the table below (Cluster Architecture, Installation & Configuration with highly-available control plane, Helm and Kustomize, and extension interfaces including CNI; Application Deployment with Helm for existing packages and Services and Networking with basic understanding of NetworkPolicies; Minimize Microservice Vulnerabilities with Cilium and Istio Pod-to-Pod encryption). Missing evidence: (1) Sentence 3 asserts that 'The examples below use the pinned CNCF curricula (https://github.com/cncf/curriculum/tree/f5ab45e0ed85cb38a23252a71eb05891e513da66) and the corresponding Linux Foundation exam outlines,' but the captured snapshot for tree/f5ab45e0ed85cb38a23252a71eb05891e513da66 (sha256:6dbea3157ebc18d6787ea9d05b8b0922cc0af8e8515d8405b269e8ac74ba31d9) contains only the GitHub root directory listing (commit ref f5ab45e, directories cka/ckad/cks, and filenames CKA_Curriculum_v1.37.pdf, CKAD_Curriculum_v1.37.pdf, CKS_Curriculum v1.37.pdf) and the repository README. None of the actual pinned CNCF curriculum document contents or exam objectives are captured in the packet, so the candidates cannot verify that the example objectives in the table below come from or appear in those pinned CNCF curricula, nor that those pinned PDFs match the captured Linux Foundation exam outlines. (2) Additionally, Sentence 2 ('Recheck the FAQ for the environment and the CNCF curriculum repository for the current outline before choosing practice.') embeds an unlabelled prescriptive recommendation inside a factual paragraph; while its underlying facts about where current versions and curricula are published are supported, the directive itself is neither stated in the captured sources nor explicitly labelled as lesson advice under author-guidance-v1. No captured source conflicts with the claim and all six snapshots are readable.
