# Kubernetes Basics 1.4 source preparation (#2278)

## Baseline and scope

Main `b74ef295f9cb45c12cd3a834fe0b8d6fa84a4b8a` held the 756-line Deployments lesson, SHA-256 `16a41bb8a92840d4cfc30c8a26c24635a5ca5eacd63f1e42f33a5efbd486bf00`. The proof-only diagnostic head `dcd648dfffb75885f85b9e9709e047b986a4c9eb` kept the page bytes. GPT-6.2 Sol (OpenAI, Codex) prepared the repair. [Shared prerequisites card](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278) · [Standing scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

Gemini 4 Neon High (Google, native AGY, high effort) reviewed the baseline read-only as `turn-kd-33-kb14-ed1`, nonce `90ded11c7dd244cb81fd401e8c5a232f`. The call settled at 09:40:42 UTC on 2026-12-07 with `NEEDS_CHANGES`. D1–D8 were 4, 3, 3, 4, 3, 2, 3, 4 (26/40). L1–L5 were 2, 2, 3, 2, 2 (11/25). The verbatim reply in the handoff has SHA-256 `e80c08c99704198a3aa80211fbdcd7054e8d958f5cf6e9419792790778321e1e`.

The hosted baseline run bound 11 blocks and 26 statements. It ran one statement. Block 1, statement 1 at page line 511, `kubectl config current-context`, exited 1 with `error: current-context is not set`. Later blocks did not run. The proof SHA-256 was `8fc71a07d5419b4c51435c744a80e83059ac9746cf4f3150650c44faf18cc3bd`. [Baseline hosted job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47791169419/job/146533477153)

The learner has completed the Pods lesson. The estimate is 75–105 minutes, allowing 25–35 minutes for reading and quiz and 50–70 minutes for tool preparation, the local exercise and cleanup. The browser banner retains its own 30-minute estimate and four-step scenario, supported by the pinned scenario definition. The accepted Kubernetes Basics hub still shows 90–130 minutes for this page. The Prerequisites lead owns that drift and the Ukrainian lane owns alignment of the mirror.

## Findings, cuts and outcomes

| Finding | Disposition and learning outcome |
|---|---|
| KB14-ED-01. Controller mechanics and rollout arithmetic. | The 10-replica worked bound distinguishes the first three surge replicas from the later eight-old/five-new distribution. The table gives both rounding rules. Remove the misleading timing diagram. Teach ownership and cascading deletion in place of the second deletion card. Remove the contradictory node-loss passages and keep the requirement for schedulable capacity. Explain that child-template edits leave existing Pods and can trigger reconciliation toward the parent template. Undo restores a template with a new revision number and preserves the replica count. LO2, LO3 and LO4 retain the controller mechanisms and evidence. |
| KB14-ED-02 and ED-03. Conflicting guards and unrunnable commands. | Remove the separate pre-lab mutating examples, the shadowed kubectl function, untracked YAML, placeholder name and open-ended watches. Preserve their creation, apply, scale, delete and rollout teaching in one disposable kind lab. The named cluster has a private kubeconfig and its own namespace. Cleanup verifies Docker daemon and node identity before deleting the cluster, then removes known workspace files. It does not need to delete the namespace independently. LO1–LO4 retain their runnable path. |
| KB14-ED-04. Failure and recovery evidence. | Use the controller deadline, distinguish it from the CLI timeout and inspect only the Pod with the failed image. Capture its owner, compare old and new counts and inspect history before and after undo. Check that the restored workload has three available replicas and the failed ReplicaSet has zero desired replicas. The manifest includes requests and HTTP readiness. Task 3 and Task 4 assess LO3 and LO4. |
| KB14-ED-05 and NIT-02/NIT-03. Prerequisites, versions and links. | Keep 1.35 or newer as the concept-study baseline and link the Pods lesson. The practice path follows the pinned Kubernetes 1.37 minor, with the v1.37.0 kind image and a v1.37 client. The live Kubernetes documentation identifies itself as v1.37. Its versioned archive hostname did not present a valid certificate, so the sources use the live 1.37 docs and the controller tag. The lesson keeps the browser link with the standing waiver pattern. Remove the kubeadm, image and environment-variable directions from the browser paragraph. LO1–LO4 retain their prerequisites and reference route. |
| KB14-ED-06 and NIT-04. Repeated and unsupported explanation. | Shorten the fictional checkout incident, cut the restaurant analogy and repeated policy and runbook summaries, combine the decision and mistakes tables, and replace the unworked rollout discussion with a three-layer illustrative read. Cut optional workload-kind, client-go and release-annotation detail beyond the four outcomes. Preserve the rolling-updates anchor used by Module 1.6. |
| KB14-ED-07. Prediction and transfer. | Put both predictions before closed feedback. Retire the duplicate cards and unanswered prompts. The transfer case asks what evidence to collect when a rollout completes but application requests fail. It retains diagnosis across controller and application layers for LO3 and LO4. |
| KB14-ED-08. Practice and assessment gap. | The scenario asks for a prediction and a diagnostic choice before the command blocks. The reader runs an imperative trial and a declarative Deployment, observes a server dry run reject mismatched labels, verifies replica-count reconciliation after a direct child edit and diagnoses an actual image-pull failure. Capacity pressure uses a worked diagnostic distinction and a quiz case where a smaller surge may still stall. The lab avoids exhausting the runner to reproduce scheduler pressure. No learning outcome was removed. |
| KB14-ED-09 and NIT-01. Unneeded internals and diagnostic precision. | Explain current versus desired state and move the template hash into the ownership section. Remove change-cause annotation advice, event sorting and the unused imperative patch alternative. Teach API selector validation and read the event on the failing Pod. LO1, LO2 and LO4 keep the observable behaviors. |

## Whole-page omission census

| Surface | Author check |
|---|---|
| Frontmatter and banners | Check identity, ordering, route, prerequisites, complexity and planning estimate. Capture the browser scenario's definition and record its URL waiver. |
| Body, tables and illustrated outputs | Bind each controller, schema, rollout and Pod assertion to its technical authorities. Mark worked outputs as illustrative. Label lesson advice and bind its factual premises. |
| Assessment and practice | Check every question and answer, the command and YAML examples, the expected observations and the success criteria. Prompts can posit hypothetical inputs. Their technical answers and proposed interpretations need sources. |
| References and internal links | Capture the referenced upstream pages and bind sibling routes to Git. The proof specification supplies the exercise contract. Upstream documentation and tagged code supply the source candidates. |

The first repaired page had 476 lines, SHA-256 `7a5ef2b49fe346037cdfaf9856b6d466108296715031065aaf3d8c2f09474f49`. The lab proof bound six blocks and 47 statements, including two expected failures. Its SHA-256 was `f5f5d25fc850abd762ceb3189225bb20225c996ecf2389f95085658633c83e33`. The page commit was `0af6b5a73c416f4f6a2852edeb386a6080501cc3`.

Main's builder blob `12b396707ad4093f3030d8ea684670253619699c` generated the first repaired seed, SHA-256 `f85503c2fbec2b2e63fe1553b763986020ee9c9f1e753b6124b9e9d0ea590cce`, and scratch packet, SHA-256 `ff591c7ecf8241bf70d4796e9972a80f551652e3f1977366fa9295b931d9eadf`. Both commands exited 0 with 85 claims, 24 labelled advice claims and 71 source snapshots. The author census found zero uncovered material statements. The packet reported zero literal gaps and zero unwaived link gaps, with one approved browser-link waiver.

## Verify replacement ownership before scaling the ReplicaSet

Gemini 4 Neon High (Google, native AGY, high effort) reviewed the first repaired head `2ae2cb8534199d8b5f0233fb378e738a14b2ee8f` as `turn-kd-33-kb14-ed2r`, nonce `33455bb07ef94e5b9dffad82d500e41d`. It settled at 10:09:16 UTC on 2026-12-07 with `APPROVE_WITH_NITS`, 34/40 for the lesson, 21/25 for the lab and 24/24 advice claims approved. The sealed reply SHA-256 was `c12a27400d30ef67e5a0b9ded9c2bdd9910400f906cf85f0d2693da5cb3dba19`. The first launcher for this head stopped before a provider start or reply. The handoff retains the failure record and the completed editorial reply.

The hosted run finished 31 of 47 statements. It found and read the replacement Pod's owner, scaled the ReplicaSet to two, observed reconciliation to three, then failed when it tried to read the earlier replacement by name again. The scale-down had removed that Pod. The editor had judged the lab contract while hosted execution was pending. [First repaired hosted job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47795660727/job/146548663994)

Task 2 now has two blocks. The first proves the replacement and its owner before any further mutation. The second scales the child and independently checks the restored ReplicaSet count and ready replicas. This retains both LO2 and the direct-edit diagnosis in LO4. The revised 486-line page has SHA-256 `15ee5799f222ebf4d1a4ba3f65f82e4c1fc31177fcda6433f5f12e21004068d2`. The revised proof binds seven required blocks and all 47 statements. Its SHA-256 is `ad8e00dd23544b9cbc00598f6077a53dfff412237db0892283107ef4aff5cf32`.

## Formal review repair

The formal review on head `841efe5b0b382390a7987e50ed5a5a3277f5f732` found two seed defects. The page and proof had passed the hosted job on that head, including all 47 statements. Neon approved the lesson at 34/40 and the lab at 21/25 and approved all 24 advice claims by ID. [Hosted job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47798338574/job/146557658502)

| Finding | Disposition |
|---|---|
| F1. The seed cited a superseded repair-record blob. | Reproduce the missing object by building the packet in a fresh object store containing just the candidate tree inputs. Finalize this record before binding the seed. Keep the final seed and packet digests in the PR and handoff so the captured repair-record blob survives squash merge. |
| F2. The Task 2 claim crossed a fence boundary and omitted the rollout reference. | Give the replacement check, scale-down explanation and direct ReplicaSet edit their own spans. Bind the direct edit to the rollout-status reference and Deployment documentation. |
| F3. The setup grep flags lacked a command reference. | Add the already captured grep manual to the setup candidates. |

The repairs change the claim ledger and this record. The lesson, lab proof, and all 24 advice claims keep the same bytes. The current source plan has 87 claims in seven batches of 12 and a final batch of three. Batch 1 independently repeats the whole-page omission census.

The final Neon editorial carries to this seed-only revision. The page SHA-256 is still `15ee5799f222ebf4d1a4ba3f65f82e4c1fc31177fcda6433f5f12e21004068d2` and the proof SHA-256 is still `ad8e00dd23544b9cbc00598f6077a53dfff412237db0892283107ef4aff5cf32`. The guidance comparison includes each claim ID, quote, premises and all referenced snapshots. It exited 0 with an empty diff.

```bash
seed=docs/citation-seeds/prerequisites-kubernetes-basics-module-1.4-deployments.json
reviewed=841efe5b0b382390a7987e50ed5a5a3277f5f732
guidance='. as $seed | [.claims[] | select(.claim_class == "author_guidance")] as $claims | {claims: $claims, sources: ([$claims[].candidate_source_refs[]] | unique | map({key: ., value: $seed.sources[.]}) | from_entries)}'
diff -u <(git show "$reviewed:$seed" | jq -S "$guidance") <(jq -S "$guidance" "$seed")
```

The handoff carries the line-by-line census, proposal and retained snapshots. The PR records the final head, check results and editorial guidance judgment. The first independent source round and later page acceptance still require their own evidence.
