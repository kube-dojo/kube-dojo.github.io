# Kubernetes Basics 1.8 source preparation (#2278)

## Baseline and scope

The 854-line English lesson on main at `277cf169185d30c7e0d7d285234cc501b72cd596` had SHA-256 `af0d30ebfcf48d22355c96f4a0594e8676491e95a1815c1fa7d4750f285f7b68`. Diagnostic checkpoint `41a2b668f1aa7ae514802101ade9b729e2d15fcb` added only the lab proof. GPT-6.2 Sol (OpenAI, Codex) prepared the repair. [Shared prerequisites card](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278) · [Standing scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

The title is “Module 1.8: YAML for Kubernetes,” the route is `prerequisites/kubernetes-basics/module-1.8-yaml-kubernetes`, the sidebar order is 9 and `revision_pending` is false. Learners have completed Modules 1.1–1.7 and can read basic Kubernetes resources and use kubectl. This medium-depth lesson retains the 60–90 minute planning estimate, allowing 20–30 minutes for reading and quiz and 40–60 minutes for tool preparation, practice and cleanup. The accepted hub has the same time range. The English lesson continues to Why Kubernetes Won.

| Outcome | Teaching, practice and assessment |
| --- | --- |
| Construct YAML manifests | Worked examples introduce scalar, mapping, sequence and block-scalar shapes. The practice builds a multi-document file with a literal two-line ConfigMap value. |
| Deconstruct object fields | The anatomy table and Deployment fragment lead into the wrong-version task and the custom-resource quiz. |
| Diagnose YAML syntax, schema and type failures | The lab separates discovery, string and list-shape failures and an unclosed sequence. It asks for targeted schema lookups and verifies the repaired Deployment. |
| Design multi-resource manifests | The lab connects a ConfigMap as an environment input and a volume. It compares mismatched and matched Service selectors. The transfer check applies the reasoning to endpoint readiness. |
| Compare client dry run, server dry run and diff | Learners use both previews on the same mapping error and run all three checks on the full bundle. The quiz distinguishes a local preview from admission. |

Practice uses a private kind cluster, Bash, Docker and kubectl. The exercise creates the lab namespace and previews the application resources. Full deployment, application startup and networking are outside the executable exercise. The learner interprets those limits and considers what to check after a real apply.

## Independent baseline diagnosis

Gemini 4 Neon High (Google, native AGY, high effort) returned `NEEDS_CHANGES` in read-only task `turn-kd-33-kb18prep-ed1`, nonce `1a8d3d86f5b341daae1e44099b42a239`, at 15:16:03 UTC on 2026-12-07. It reviewed the unchanged page on checkpoint `41a2b668f1aa7ae514802101ade9b729e2d15fcb`. D1–D8 were 3, 3, 3, 3, 2, 2, 3, 3 (22/40). L1–L5 were 3, 3, 3, 2, 2 (13/25). The sealed result SHA-256 is `a943a0b9f919dfbd6a03f9690f61361eae030493b5267f1c97102d325c9696dc`. The handoff export redacts local paths.

The baseline inventory had two required shell blocks and six statements. The hosted run completed five statements in the first block. Setup printed a failure and returned zero. The first verification exited 1 because `YAML_READY` was not `yes`. The final preview did not run. The seven other fences contained YAML, data fragments or example output. The diagnostic proof SHA-256 was `c0489b73d78f9cbc50d52714f3094dd674e9193bcf79d9fde9cd155038151ebd`. [Hosted baseline job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47850078020/job/146736123916)

## Findings and cuts

| Finding and baseline members | Disposition and learning impact |
| --- | --- |
| MF-1. External context, precreated namespace, state locked by `readonly`, failure masked by `echo`, and missing executable manifest and cleanup at 572–763. | Use the private kind setup pattern, verify Docker and node identity, create the namespace and run every required manifest, preview and cleanup step. Remove the external-context setup and manually assembled, unproved execution path. The file-editing and cleanup outcomes gain a reproducible path. |
| MF-2. Unpracticed multiline strings, syntax failure, schema queries, mounts and comparison at outcomes 1, 3, 4 and 5 and Tasks 1–6. | Add a two-line literal ConfigMap value, an unclosed sequence, both schema queries, a named ConfigMap mount, client and server previews of the same defective manifest, and diff on the repaired bundle. The five outcomes stay intact. |
| MF-3. Conflicting dry-run guidance and failure paths at 390–412 and 468–513. | Replace the flowchart, duplicate prose and table with a single comparison. Include API access, admission, non-persistence, diff's dry-run comparison and exit statuses. The check-selection outcome becomes explicit. |
| MF-4. Earlier version at 38, 122, 194, 426, 444, 517, 574 and 824–849, with legacy or illustrative diagnostics at 230–248 and 414–444. | Align to the 1.37 exam pin and exact kind node image. Keep tool versions in the dated Setup snapshot. The versioned docs hostname failed certificate verification. Use the live 1.37 docs and tagged implementation. Remove legacy output blocks and assert expected diagnostics from runnable examples. |
| MF-5. Post-reveal instructions at 83, 118, 163, 205 and 386, self-answering prompts at 262 and 341, and duplicate cards A–E at 765–808. | Remove those instructions and cards. Keep closed predictions for YAML shape, text and scope. Retain the distinct readiness question under Transfer. Repeated assessment is removed and reasoning remains in the quiz and tasks. |
| MF-6. Missing progressive hints and transfer feedback at 594–808. | Give each task a concept hint and a field or stage hint before its solution. Explain the replica type and container shape errors. Transfer asks for probe schema, selector matching and endpoint readiness. |
| MF-7. Imprecise failure mechanism, undefined discovery, missing early Deployment YAML, unsupported version threshold, unexplained chart values and endpoint inspection at 30, 188, 194, 412, 446, 564 and 122. | Show the precise sequence-to-mapping edit and an annotated Deployment path. Define discovery and explain how to inspect EndpointSlices. Replace the chart anecdote with the runnable side-by-side previews. Remove the old version threshold, deprecation aside and Go dependency versions. The debugging outcomes retain the relevant mechanisms. |
| MF-8. Repeated materials at 28–38, 120–163, 448–533, 535–571, 765–808 and 820–849. | Keep one operational opening and move the PEM application to the scalar prediction. Remove anchor, alias and merge-key teaching, ConfigMap size and JSON compatibility trivia. These topics were outside the five stated outcomes. Fold error patterns into the diagnosis and consolidate repeated checks and sources. Remove duplicate quiz cases when the same reasoning is exercised in the lab or predictions. |

The preview workload uses an illustrative nginx image reference. The lab never starts it. The private kubeconfig and cluster replace the previous context-name restriction. CLI filenames match the assembled `dojo-app.yaml`. The time estimate now includes practice. The next route and the hub time agree with the baseline.

## Omission census

| Surface | Author coverage |
| --- | --- |
| Frontmatter, planning metadata and outcomes | KB18-001 through KB18-009 bind the declared metadata, prerequisites and scope to the committed lesson, hub and repair record. |
| Teaching, worked examples and tables | KB18-010 through KB18-054 bind YAML rules to the specification and Kubernetes fields and CLI behavior to v1.37 docs or pinned upstream code. Stipulated example inputs use the exact lesson. |
| Quiz, practice and transfer | KB18-055 through KB18-114 cover the factual premises, solution actions, diagnostics, output and cleanup. The seed includes 15 labelled advice claims with source candidates for their factual premises. |
| Sources and navigation | KB18-115 through KB18-127 bind each external destination to a capture and the internal route to its committed lesson. |

The author accounted for all 664 lines. Claims cover 397 lines. The other 267 are blank lines, markup, headings, questions or disclosure labels. The author census lists zero uncovered material statements. The 127 proposals bind 59 captured upstream sources and six Git candidates. The packet builder found no literal or link gaps and used zero waivers. The independent source verifier will repeat the whole-page omission check in batch 1.

The first hosted repair reached 22 of 32 shell statements. It ran the expected discovery, type, shape and parse failures. The verification after Task 3 rejected kubectl's JSON output because the proof assumed a stream of objects. The pinned kubectl apply implementation emits one `List` with `items` for previews with multiple objects. Both affected checks now inspect `items`. The local control accepted the intended lists and rejected a wrong Service selector in both cases. [First repaired hosted job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47853259225/job/146747265707)

The final candidate proof binds eight required shell blocks, 32 statements and four expected failures. The page SHA-256 is `6e6d698cbb81470473f56fa705757bd271686652ceb2164584684220626a73b6`. The proof SHA-256 is `e166833581e57dac8bb73fee506d341dc4b86955ecb7666ec2cca05226f54e19`. The first repair used a positive daemon identity comparison with an error return. The site checker requires the established explicit mismatch branch before deletion. Cleanup now uses that branch, and the checker reports zero errors. The PR and handoff evidence carry the hosted result and final editorial verdict.
