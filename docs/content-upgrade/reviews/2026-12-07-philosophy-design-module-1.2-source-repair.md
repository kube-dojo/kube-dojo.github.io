# Philosophy & Design 1.2 source preparation

The 750-line English lesson on main at `40b52993fb4451b91036c454f9f9cbf3bc4da08e` had blob `ff4ee5b52721921022bebe687ac0ce6a86702601` and SHA-256 `90448594fa4d4d32cbcca22bcff8616ddb1a469ea30382cf35f46d0595c9be7d`. GPT-6.2 Sol (OpenAI, Codex) prepared the repair under [#2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278) and the [single-page diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627).

Readers arrive after Kubernetes Origins and Orchestration Tradeoffs. This lesson teaches how to compare command sequences and declarations, predict workload reconciliation, design a reviewed delivery path and diagnose drift when multiple writers disagree. The exercise uses a disposable cluster. A production rollout, application-specific recovery test and GitOps-controller installation are outside its scope.

The baseline lab inventory found nine Bash blocks with 22 statements. The old setup expected an existing context and could print a setup failure while exiting successfully. The Pod watch depended on a keyboard interrupt, and the final replica-count edit was manual. The page itself is unchanged in the baseline editorial checkpoint.

## Independent baseline diagnosis

Gemini 4 Neon High (Google, native AGY, high effort) reviewed the baseline on checkpoint `312d0272613f0cbede654f885fc8c9230797a1fd`, with the same page blob as main. The read-only dispatch `turn-kd-35-pd12prep-ed1`, nonce `c2e5960f2e924a0981235568cda8a3c9`, settled at 23:57:51 UTC on 2026-12-07 with `NEEDS_CHANGES`. D1–D8 were 4, 3, 3, 3, 3, 2, 3, 3 (24/40). L1–L5 were 3, 3, 3, 3, 4 (16/25). The verbatim reply in the handoff archive has SHA-256 `3929d7dca6b425e18e3c631c607ca4d560a276bbe25b5043d46ebef01c364ce6`.

The repair addresses duplicate and broken command examples, the leaking prediction, delayed explanation of spec and status, conflation of object and field ownership, and incorrect attribution of the stale-manifest scale. The lab now traces a Pod through the ReplicaSet to the Deployment, compares desired and available replicas, checks Pod and Deployment UIDs, previews the stale replica value with diff and observes a two-manager field conflict. The transfer key gives the learner a concrete rollout, diagnosis and ownership decision. Tool-output prose is labelled as expected. Hosted execution supplies observed evidence for these page bytes.

The generator is illustrated in the workflow advice. Task 1 keeps the goal-first hand-written manifest so the learner reasons through the selector and template. Task 3 practices the review decision on that same manifest. A GitOps controller install and a live application recovery test are separate exercises. The lab's read-only clues and the deliberately rejected API write show the failure evidence without adding a second broken workload.

| Baseline finding | Disposition |
| --- | --- |
| M1, M2 and M7 | Removed duplicated shell examples, the broken Pod-then-Deployment command sequence and repeated decision sections. The comparison uses one Deployment throughout. |
| M3 and M4 | Distinguished the apply write from subsequent reconciliation. The lesson teaches client-side apply, server-side conflicts and owner references, then checks the two kinds of ownership in separate lab tasks. |
| M5 and M6 | Introduced spec and status beside the loop, distinguished replacement from restart, and connected the owner and readiness checks to an explicit diagnosis. |
| M8 and M9 | Upgraded the pin and sources, dropped the unused secret-tool and pruning-version claims and removed the broad apply example. The isolated runnable workload uses the digest-pinned image. The theory-only manifest isolates the resource shape with an explicitly illustrative image. |
| M10, M11 and M12 | Moved answers into closed reveals and removed redundant prompts and jargon. The versioned lab adds the missing setup, observations and cleanup checks. The term EndpointSlice is introduced where it explains a Service symptom. |

## Repair decisions and material cuts

| Baseline lines | Disposition and learning impact |
| --- | --- |
| 9–15, 530–552 and 714–742 | Align the lesson to the 1.37 exam pin. Keep the dated kind v0.33.0 and Kubernetes 1.37.0 node image in Setup. Replace the preselected context and manually confirmed namespace with a private kubeconfig and a new kind cluster. The accepted hub keeps its 80–110 minute entry and 320–440 minute total pending the prerequisites lead's reconciliation. The lesson now estimates 65–90 minutes for reading and practice. Its title and the core description still match. |
| 32–127 | Keep the checkout scenario and the comparison using a live scale and a matching manifest. Remove the SSH and Docker walkthrough, duplicate alias examples and second hypothetical incident. The comparison outcome now distinguishes how a Deployment is submitted from how its controller behaves. |
| 131–254 and 299–330 | Keep one controller diagram, the Pod replacement prediction and the thermostat mapping. Remove duplicate recovery diagrams, extended thermostat scripts and the mock Git transcript. Keep the distinction between API state and a configured GitOps controller and move the explicit revert mechanism into the reviewed-workflow guidance. |
| 257–297 and 362–459 | Remove duplicate shell examples, multiple decision trees and general infrastructure process advice. Keep the generation, validation, review and emergency-scale decisions in one worked path. Remove the peripheral secret-tool roster and Terraform comparison. The production-workflow outcome remains about reviewing and maintaining the Kubernetes declaration. |
| 333–359 and 461–481 | Keep the ownership chain, status diagnosis and configuration update behavior, with a specific clue and next check for each failure. Reduce the workload catalog and remove the alpha-pruning version aside. Keep the mistaken-name failure mode, as well as field ownership and its relationship to server-side apply. |
| 484–525 | Keep node failure, manual drift, repeat apply, owner diagnosis, misspelled identity and ownership conflict. Use a compare question to assess the imperative/declarative outcome. Move runtime-only edits and GitOps limits into the lesson so the quiz can focus on the four taught outcomes. |
| 538–709 | Preserve goal-first practice with layered hints before the solution. Replace the open-ended watch with Pod UID comparison and bounded readiness. Demonstrate unchanged apply, manual scale, diff, stale apply and a corrected manifest with the same Deployment UID. Verify desired and available counts independently. Add one bounded field conflict and verify the stored value. Replace manual file cleanup with isolated kind cleanup and state which application claims need a separate check. |
| 714–750 | Cut unused sources and cite current v1.37 Kubernetes documentation, exact upstream tags and the other retained projects' own documentation. The next-module link supplies the committed title and route. |

| Stated outcome | Teaching and assessment |
| --- | --- |
| Compare imperative and declarative approaches | The same Deployment count is expressed by a live scale and a manifest. The comparison quiz and Task 3 check what survives another apply. |
| Predict reconciliation after drift, deletion or failure | The controller diagram, case about the deleted Pod, node-loss quiz and Task 2 distinguish replacement identity from readiness. |
| Design a reviewed manifest workflow | The reviewed-manifest advice, repeatable scale case, Task 3 and the transfer prompt put the durable change and application check into a delivery path. |
| Diagnose outages and competing sources of truth | The checkout scenario, ownership and status clues, conflict quiz and transfer prompt test which declaration or writer needs investigation. |

## Author omission census

| Surface | Evidence to bind |
| --- | --- |
| Frontmatter, banner and outcomes | Check the title, slug, sidebar order, declared prerequisites and planning estimate. |
| Teaching prose, diagrams and advice | Record each factual premise with a Kubernetes 1.37 reference or pinned implementation. Identify synthetic inputs and label advice. |
| Predictions, quiz and transfer | Cover the answer's mechanisms and concrete evidence, including statements inside closed feedback. |
| Lab | Cover setup identity, pinned tools, command options, resource fields, expected observations and cleanup. |
| Sources and navigation | Bind each external destination to a captured source and each internal link to the committed target. |

Lab execution applies. The shared harness inventory binds every exercise fence, including the two expected nonzero commands. The teaching examples outside the lab are labelled illustrations. The proof file records practice assertions. Upstream documentation and tagged implementation provide source candidates for CLI behavior, resource fields and outputs. The later source round can use hosted observations from an eligible main run.

The line census in the handoff archive accounts for every line, including prompts, reveal headings, source entries and the navigation link. Git candidates bind project metadata, literal example inputs and the internal routes. Upstream candidates supply technical mechanisms and command behavior. The repair leaves the hub's descriptive label intact. Its time range, aggregate time estimate and versioned 1.35 references remain the prerequisites lead's follow-up.

## Review finding and retry proof

The first hosted run, [47951149347](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47951149347/job/147089271175), passed the nine blocks and 41 statements on the pre-fix page. The independent formal review found that Setup's retry instruction looped back to the same guard after successful Cleanup. Cleanup now clears the recorded cluster, workspace and task observations after guarded deletion. The proof checks that the shell variables, local lab workspace and the disposable cluster are all absent. The F2 hub estimate follow-up stays with the prerequisites lead.

The prerequisite link now uses the title introduced by [PR #4411](https://github.com/kube-dojo/kube-dojo.github.io/pull/4411) at the same route. A census found one instance of the old title in this lesson, in the prerequisites banner. The seed binds the updated prerequisite's Git blob and the link contains its title and route.
