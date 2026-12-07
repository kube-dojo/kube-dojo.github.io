# Philosophy & Design 1.2 source preparation

The 750-line English lesson on main at `40b52993fb4451b91036c454f9f9cbf3bc4da08e` had blob `ff4ee5b52721921022bebe687ac0ce6a86702601` and SHA-256 `90448594fa4d4d32cbcca22bcff8616ddb1a469ea30382cf35f46d0595c9be7d`. GPT-6.2 Sol (OpenAI, Codex) prepared the repair under [#2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278) and the [single-page diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627).

Readers arrive after Why Kubernetes Won. This lesson teaches how to compare command sequences and declarations, predict workload reconciliation, design a reviewed delivery path and diagnose drift when multiple writers disagree. The exercise uses a disposable cluster. A production rollout, application-specific recovery test and GitOps-controller installation are outside its scope.

The baseline lab inventory found nine Bash blocks with 22 statements. The old setup expected an existing context and could print a setup failure while exiting successfully. The Pod watch depended on a keyboard interrupt, and the final replica-count edit was manual. The page itself is unchanged in the baseline editorial checkpoint.

## Repair decisions and material cuts

| Baseline lines | Disposition and learning impact |
| --- | --- |
| 9–15, 530–552 and 714–742 | Align the lesson to the 1.37 exam pin. Keep the dated kind v0.33.0 and Kubernetes 1.37.0 node image in Setup. Replace the preselected context and manually confirmed namespace with a private kubeconfig and a new kind cluster. The accepted hub keeps its 80–110 minute entry and 320–440 minute total pending the prerequisites lead's reconciliation. The lesson now estimates 65–90 minutes for reading and practice. Its title and the core description still match. |
| 32–127 | Keep the checkout scenario and the comparison using a live scale and a matching manifest. Remove the SSH and Docker walkthrough, duplicate alias examples and second hypothetical incident. The comparison outcome now distinguishes how a Deployment is submitted from how its controller behaves. |
| 131–254 and 299–330 | Keep one controller diagram, the Pod replacement prediction and the thermostat mapping. Remove duplicate recovery diagrams, extended thermostat scripts and the mock Git transcript. Keep the distinction between API state and a configured GitOps controller and move the explicit revert mechanism into the reviewed-workflow guidance. |
| 257–297 and 362–459 | Remove duplicate shell examples, multiple decision trees and general infrastructure process advice. Keep the generation, validation, review and emergency-scale decisions in one worked path. Remove the peripheral secret-tool roster and Terraform comparison. The production-workflow outcome remains about reviewing and maintaining the Kubernetes declaration. |
| 333–359 and 461–481 | Keep the ownership chain, status diagnosis and configuration update behavior, with a specific clue and next check for each failure. Reduce the workload catalog and remove the alpha-pruning version aside. Keep the mistaken-name failure mode, as well as field ownership and its relationship to server-side apply. |
| 484–525 | Keep node failure, manual drift, repeat apply, owner diagnosis, misspelled identity and ownership conflict. Use a compare question to assess the imperative/declarative outcome. Move runtime-only edits and GitOps limits into the lesson so the quiz can focus on the four taught outcomes. |
| 538–709 | Preserve goal-first practice with two levels of hints before the solution. Replace the open-ended watch with Pod UID comparison and bounded readiness. Demonstrate unchanged apply, manual scale, stale apply and a corrected manifest with the same Deployment UID. Verify the desired and available counts independently. Replace manual file cleanup with the isolated kind cleanup and record which application claims need a separate check. |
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
