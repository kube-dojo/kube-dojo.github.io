# Cloud Native 101 Module 1.4 source preparation

## Scope

GPT-6.2 Sol (OpenAI, Codex) repaired [The Cloud Native Ecosystem](../../../src/content/docs/prerequisites/cloud-native-101/module-1.4-cloud-native-ecosystem.md) under [#2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278) and its [reviewed single-page diff exception](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627). The reader has completed Module 1.3 and can recognize Pods, Deployments and Services. This repair interprets the CNCF catalogue, connects capabilities to operational problems and prepares a small design review. The later independent source round, deployment smoke and acceptance record are separate work.

The baseline was `9618169774aecb957aaa3046858a5d50408a5288` on main. Its page has 536 lines, blob `d55dfee27c3c78e1a8815243201874e20075be56` and SHA-256 `30b1de3259883fc72090735aa32be4020cb9bebb5e8460b535337b1567a0940e`. Main advanced to `8e3243be009c1a3563836a18b88e6a352375a857` with the page, both sibling link targets, the lab list and the pin file unchanged. The earlier review ledger records editorial and design evidence on the baseline. Technical source, lab execution and deployed smoke were unknown there.

## Baseline editorial call

Claude Opus 5.5 (Anthropic, native Claude Code, high effort) reviewed the baseline tree at `a38473089cf77b46f3145849683c3799f45f2be8` and returned `NEEDS_CHANGES` in `kd30-cn14-editorial-base` (`0096ee83cb3b43da91feb1ce6778f6f2`). D1–D8 were `4, 3, 4, 4, 4, 3, 4, 4` (30/40). L1–L5 were `4, 3, 4, 3, 3` (17/25). The archive contains the verbatim reply with SHA-256 `01a1e7ae7764a6d701811276e0cebe1477881d3ed0349281cd7bd560fe11e077`. The reviewer used the prior content and current rubric for editorial diagnosis. Its uncaptured maturity and status questions served as leads for current source checks.

| Baseline finding and material cut | Outcome and where it is taught now |
|---|---|
| ED-01 and ED-02. Replace the undated project diagrams, roster and graduation history. | O1 and O3. Find a capability in the Landscape, confirm hosted-project status separately, and test the approach with two project lookups. The dated snapshot includes evidence checked on all five project pages. |
| ED-03 and ED-04. Remove ordinal layers, conflicting diagrams and repeated tool, skills, options and adoption surveys. | O2 and O3. Short sections connect packaging, delivery, networking, signals, security and recovery to the checkout example. The example keeps ownership, upgrade, portability and revert decisions. |
| ED-05. Cut decision-critical jargon that requires advanced security, network or telemetry lessons. | O2, O3 and O4. Define CRI, CNI, NetworkPolicy and service mesh at the decision they explain. Keep the provider compatibility check and include an allowed and denied connection in practice. |
| ED-06. Move the Argo CD fact out of the tools survey. | O3 and O4. Define sync and drift, then use a quiz case about two possible writers to check how to attribute a change. |
| ED-07. Replace embedded answers and repeated quiz variants. | O1–O4. Use a hidden prediction reveal, separate signal, security and delivery questions, and a ticketing plan with a provider-transfer prompt. |
| ED-08 and ED-09. Replace the broad tool shopping list and the circular snapshot-driver troubleshooting. | O2–O4. The design tasks and criteria cover ownership, candidate evidence, networking, deferral, revert and a failed restore. Feedback checks which backup could contain the missing test booking and requires a read after the repeat drill. |
| ED-10. Remove authoring commentary and clarify where the optional inspection begins. | O2 and O4. Keep the design exercise as the primary task and move the optional cluster inspection into its own runnable block. |

The lesson estimates 45–60 minutes after the cuts, down from 100–130. The estimate covers reading and design practice and has no learner timing measurement. The hub table and aggregate duration claims CN017 and CN026 belong to the Cloud Native 101 hub owner. The Ukrainian mirror needs reconciliation against the changed English lines.

## Pre-review editorial findings

In `kd30-cn14-editorial-final` (`aa0d2bd8c9a3486f87ae9ea964d321bb`), the branch advanced before reply retrieval. The dispatcher returned `head_moved`. The archived attempt receipt documents this process miss.

Claude Opus 5.5 (Anthropic, native Claude Code, high effort) returned `NEEDS_CHANGES` on `ecb284c1811836acb1109c36b9e3da5d9bafecfe` in `kd30-cn14-editorial-confirm` (`e1b8a76f148f488d87eaadb1c88b89c3`). D1–D8 were `5, 4, 4, 5, 4, 4, 4, 5` (35/40). L1–L5 were `5, 5, 4, 4, 4` (22/25). The archive retains the exact reply with SHA-256 `c60c28ae3a709fb411d22cb54cdba0d6287317eb8776a5185b4ae6a8a8c04f28`.

| Finding | Disposition before review of record |
|---|---|
| F1. The delivery section and quiz use automatic sync before it is explained. | Define what changes in Git can trigger when automatic sync is enabled, then state the default treatment of live-only edits and the role of self-healing. The quiz restates the default. |
| F2. The transfer prompt gives away its method and has no feedback. | Put the provider move under its own heading before the model answer. It asks for evidence and leaves the plugin support and connection tests in a closed reveal. |
| F3. The exercise answer assumes a managed cluster and misses security verification and storage deferral. | Make the managed cluster a scenario condition and give all five capabilities their own answer. Add the scan check and explicit database/storage choice. Describe a Git revert and observed sync as the delivery check. |

The optional wording and ordering nits are in the archived reply. The Git revert note was addressed in the delivery model answer. For the optional inspection, the API server is a stable visible component on the pinned fresh cluster. Identifying that role supports the distinction between Kubernetes components and other Pods without asking a beginner to infer an add-on from a name alone.

The coordinator granted one additional exact-head editorial check of F1–F3 and rubric regressions. The final confirmation and hosted lab run evidence belong to [PR #4279](https://github.com/kube-dojo/kube-dojo.github.io/pull/4279).

## Inspection proof

The baseline inventory used a scratch HOME. It found zero fenced lab blocks and zero statements. The only learner command was the inline optional `kubectl get pods -A`, which assumed an available cluster and offered no stable observation to check. The repair keeps the design exercise free of provisioning and moves the optional command into one executable block. It uses the project-pinned kind v0.33.0 node image for Kubernetes 1.37.0, creates a fresh named cluster with a private kubeconfig, observes the API server Pod in `kube-system`, and deletes the cluster and temporary directory. The proof checks both starting and final absence.

Site health caught the initial draft's missing Docker-daemon comparison. The patch checks the daemon before cleanup and refuses when it differs from setup. A synthetic success run finished 1/1 required statements. A separate fake-daemon switch returned exit 1 and preserved the cluster and kubeconfig. Those local runs exercise the control flow with stubs. The PR's hosted Lab proofs on kind check supplies real execution evidence.

## Packet and census

The repaired page has 247 lines, blob `192a1ad8127f7eea6425be312051d1bfb655dce0` and SHA-256 `8dcc51a0c2c599e74b05aea16db59bef6e8107f7c9f60803a810e55bfb366b40`. The proof SHA-256 is `65ae29db9157b690806d11dbe0d4e693f5ca0f613a1c412f6a2201936dd575fe`. The shell block digest is unchanged from the prior hosted proof. The prose repair updates the proof's page digest and line number.

Main's builder prepared 66 claims with 54 snapshots, 49 HTTPS and five Git. The canonical seed SHA-256 is `af94f9125b8953b3c7e4df38c391b1d99faa04ff856a11c6e3b7425aeb2dfe12`. The scratch packet SHA-256 is `3a162eff62935e65d1ea1d3b2a1827589ed518bb08cfbe2b37d3d147f74499fe`. The procedure plans five batches of 12 claims and a sixth of six. The capture directory, proposal, complete packet, lab inventories and per-claim census stay with the round handoff.

| Literal group | Claims | Coverage |
|---|---|---|
| Docker options and kind cleanup, list and create commands | CN14-045–047 | Ten claim-literal matches, including `--format`, `--name`, `--kubeconfig`, `--wait` and `--image`. |
| kubectl inspection flags | CN14-048 | Two matches for `--kubeconfig` and `--all-namespaces`. |

| Link group | Claims | Count |
|---|---|---|
| Previous and next module | CN14-003, CN14-061 | Two matching sibling routes. The Git evidence covers their titles and routes. |
| Landscape directory, project listings and snapshot | CN14-007, CN14-012, CN14-014–018 | Nine matching captured destinations. |
| Runtime release and references | CN14-043, CN14-050–060 | Twenty matching captured destinations. |

The packet builder exited 0 with zero uncaptured links, zero literal gaps and zero waivers. The author read every learner-visible span, including all table cells and every sentence in reveals, model answers and lab instructions. The census has zero uncovered material statements. The remaining lines contain markup, headings, questions, declared hypothetical conditions, instructions and assessment criteria. A separate verifier still performs the whole-page omission census and judges the claim support.

## Local checks

The affected source-receipt, lab-proof and site-health suites passed 129 tests, and the eight pipeline structural tests passed. The lab binding check passed. The module verifier's structural and alignment checks passed. Its live reachability mode depends on `requests`, which the project interpreter did not have. The source builder fetched the URLs and checked the capture and link bindings. Site health checked 8,239 links with zero errors and four warnings on unrelated pages. Hosted CI is the rendering and kind execution gate.
