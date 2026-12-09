# Modern DevOps 1.6 fix-2 editorial 4 (#2278)

- Reviewer: gpt-6.2-sol (OpenAI), agent codex, effort high, mode read-only
- Task: `turn-kd-41-md16fix2-ed4`, parent `turn-kd-41-md16fix2`
- Pinned head: `3540480a24085ea700bfc2bcfa60f57d21bb8d12` on branch `claude/turn-kd-41-md16fix2` (PR #4621)
- Started 2026-12-09T19:46:50Z, finished 2026-12-09T19:50:59Z
- Run nonce: `a3083e68d98647b79cef89f680c702f3`
- Prompt SHA-256: `7a0eca105df83900e511608eace3d6ddc3db6643d588c5952fb2353c4705d64e`
- Raw result SHA-256: `21c7aa6199ff304d7f75e0119c2f7f722e66c9f35fcd23c7db33141c825fc6c2` (the bytes below the next heading, unchanged)
- Page at that head: 954 lines, SHA-256 `df24521450b3d48eb5915d254be3aeda1e72afd0bc70ba37a8ccc37e98e9bb9a`
- Purpose: the one fourth, confirmation call the lead granted on the final bytes after review round 1 changed lines 448, 490–506 and 521. Seat as for editorials 1–3 (lead ruling: GPT-6.2 Sol while Gemini Neon is unavailable; OpenAI is also the source verifier's family).
- Verdict: NEEDS_CHANGES on one material item (Setup recovery when the node lookup and the rollback `kind delete cluster` both fail). Module 33/40 (D1 5, D2–D8 4), lab 21/25 (L2 5, others 4), guidance 18 APPROVE, 7 NIT, 0 MATERIAL.
- NIT rows (non-blocking notes on approved advice claims; under the lead's ruling they go in `approved_claim_ids`): `MD16-G004`, `MD16-G011`, `MD16-G020`, `MD16-G021`, `MD16-G023`, `MD16-G024`, `MD16-G026`, with the reasons in the reply below.
- Disposition of the material item: the stream lead decided (turn-kd-41, 2026-12-09T19:54Z) to record it as a residual with no fifth editorial call, because it needs two consecutive failures, no factual sentence is wrong, the floors are met and all 25 guidance IDs are approved at this page digest. Residual: Setup double-failure recovery (node lookup then rollback delete both fail); owner: the KubeDojo stream lead; fixed in the next page-changing pass on MD 1.6.

## Verbatim reply

## `NEEDS_CHANGES`

The Task 1 reset instruction is correct. One material Setup recovery gap remains. If the node lookup fails and the immediate cluster deletion also fails, Cleanup can refuse to proceed even after Docker recovers, leaving Setup blocked.

`git rev-parse` returned `3540480a24085ea700bfc2bcfa60f57d21bb8d12` for the dispatch checkout and the local and remote-tracking `claude/turn-kd-41-md16fix2` refs for PR #4621. The 954-line page has the `[MEDIUM]` marker at L9 and matches SHA-256 `df24521450b3d48eb5915d254be3aeda1e72afd0bc70ba37a8ccc37e98e9bb9a`. The page read was recorded at **2026-12-09 19:47:31 UTC** (`date -u`).

### Module · 33/40

I carried forward Editorial 3’s evidence where the relevant passages were unchanged and reassessed the lab instructions and feedback on these bytes. Both rubric totals meet their floors, with every dimension at least 4.

| Dimension | Score | Page evidence |
|---|---:|---|
| D1 Learning outcomes | 5 | L15–21 state five measurable outcomes that the teaching, quiz, lab, and transfer case put into practice at L33–434 and L438–839. |
| D2 Scaffolding and structure | 4 | L33–101 establish the lifecycle and image identity before L103–198 teach admission and L519–577 put it into practice. |
| D3 Active learning | 4 | L25–31, L60–82, L154–184, L220–226, and L294–300 let learners make predictions before opening the answers. |
| D4 Real-world connection | 4 | L174–188, L228–258, and L262–302 connect object storage, authorization scope, and packet enforcement to concrete diagnostic decisions. |
| D5 Assessment alignment | 4 | L380–434 test release decisions, while L554–577 and L915 require the learner to observe the reason for the Task 1 rejection. |
| D6 Cognitive load | 4 | The worked manifests at L131–152 and L230–256 prepare learners for the lab, though L448 now packs setup, recovery, and task-check details into one paragraph. |
| D7 Engagement and motivation | 4 | L25–29 and L430–434 give learners release decisions with concrete operational consequences. |
| D8 Practitioner depth | 4 | L84–101 and L304–376 give a `[MEDIUM]` learner provenance tradeoffs, tool-selection guidance, and remedies for common configuration mistakes. |

### Lab · 21/25

| Dimension | Score | Page evidence |
|---|---:|---|
| L1 Scenario-based design | 4 | L438–444 and L519–531 give learners a concrete deployment problem and ask them to predict which objects the API will store. |
| L2 Progressive difficulty | 5 | L519–839 progress from a bare Pod through controller reconciliation and a restricted rollout to policy, RBAC, and runtime diagnosis. |
| L3 Understanding over memorization | 4 | L521–577 tie a prediction to an observed admission rejection, and L737–827 ask learners to reason through a policy change. |
| L4 Hint and feedback quality | 4 | L523–531, L558–577, and L587–595 move from the relevant policy concept to observable checks and distinguish an unrelated apply failure from the expected rejection. |
| L5 Transfer potential | 4 | L827–839 ask learners to reason through a policy swap and choose tools for behavior observed after admission. |

### Guidance · 18 `APPROVE`, 7 `NIT`, 0 `MATERIAL`

All 25 seed excerpts match their cited spans at this digest. I re-judged their bindings using the 114 premises and 28 distinct candidate captures. The guidance text, premises, and capture text match the Editorial 3 inputs.

| Claim | Verdict | Binding |
|---|---|---|
| MD16-G001 | `APPROVE` | L29’s image, admission, Secrets, and Falco captures support the four controls and where they act. |
| MD16-G002 | `APPROVE` | L58 follows the CNCF captures on early checks, continued lifecycle coverage, and feedback developers can act on. |
| MD16-G003 | `APPROVE` | L64 follows the lifecycle capture and correctly locates the lab’s enforcement check at Pod creation. |
| MD16-G004 | `NIT` | The image capture supports L80’s digest advice, whose rationale repeats L78. |
| MD16-G005 | `APPROVE` | The image and SLSA captures support L86’s distinction between content identity and evidence about the builder, process, and inputs. |
| MD16-G006 | `APPROVE` | The SLSA capture supports L101’s qualification that the L3 statement concerns most adversaries. |
| MD16-G007 | `APPROVE` | The admission, workload, lifecycle, and Falco captures support the branches from apply to runtime observation at L191–198. |
| MD16-G008 | `APPROVE` | The workload and admission captures support L188’s advice to inspect ReplicaSets and events before attributing a missing Pod to enforcement. |
| MD16-G009 | `APPROVE` | The RBAC and lifecycle captures support L258’s scoped grants and its caveats about discovery, additive permissions, `bind`, `escalate`, and parallel authorization. |
| MD16-G010 | `APPROVE` | The NetworkPolicy capture supports L302’s distinction between reading back the policy object and observing its effect on an existing connection. |
| MD16-G011 | `NIT` | The captures support the controls mapped at L343–363, and the opening advice repeats L339. |
| MD16-G013 | `APPROVE` | The pinned tool captures support L339’s advice to choose by the check needed and retain RBAC. |
| MD16-G014 | `APPROVE` | The Secrets and Sealed Secrets captures support L371’s alternatives to committing a readable base64 manifest. |
| MD16-G015 | `APPROVE` | The admission and ReplicaSet captures support L372’s advice to check for Pods and inspect the ReplicaSet after applying a Deployment. |
| MD16-G016 | `APPROVE` | The NetworkPolicy capture supports L374’s plugin requirement and its caveat about existing connections. |
| MD16-G017 | `APPROVE` | The RBAC capture supports L375’s advice to replace an unnecessary super-user grant with rules scoped to the verbs and resources needed. |
| MD16-G018 | `APPROVE` | The lifecycle, Secrets, image, admission, and Trivy captures support L434’s proposed earlier checks and retaining the late scan. |
| MD16-G019 | `APPROVE` | The Docker and Bash captures support L517’s endpoint recovery steps and keeping the setup shell available for Cleanup. |
| MD16-G020 | `NIT` | The admission capture and empty lookup support L579’s advice, which repeats the outcome explained at L577. |
| MD16-G021 | `NIT` | The workload and admission captures support L661’s diagnostic caution, and the instruction to read events and ReplicaSets repeats L659. |
| MD16-G022 | `APPROVE` | The rollout, workload, image, and lifecycle captures support L733’s advice to inspect Pod or controller evidence before changing the digest. |
| MD16-G023 | `NIT` | The pinned captures support L839’s comparison, including Kubescape at admission, while “the first two rows” could send learners to Trivy and Gatekeeper in the snapshot table. |
| MD16-G024 | `NIT` | The Docker and Bash captures support L845’s identity checks and keeping the setup shell, while restoring the original context can resolve a context mismatch only. |
| MD16-G025 | `APPROVE` | The NetworkPolicy capture’s treatment of existing connections supports L418’s advice to verify the policy object directly. |
| MD16-G026 | `NIT` | The seed record supports L308’s pinned-tag scope, which L306 already states. |

### Material finding

- **L448, L477, L497–506, L878–889 — “Use Cleanup before repeating Setup.”** The named `kind delete cluster` invocation is accurate, and the captured command can return an error when it cannot remove an existing cluster. If that happens after the node lookup fails, `DSO_DIR` remains set and `DSO_NODE` is empty. In the stubbed run, Docker recovered and returned the surviving node, but Cleanup printed `Lab node changed.` and Setup still required Cleanup. Handle the delete failure explicitly and give the learner a recovery step for the verified lab cluster on the original daemon before directing them back to Cleanup. Preserve the node identity guard. [Pinned kind delete-cluster capture](https://raw.githubusercontent.com/kubernetes-sigs/kind/v0.33.0/pkg/cmd/kind/delete/cluster/deletecluster.go)

### Non-material nits

- **L448, L489–495 — “the cluster list cannot be searched.”** A name match or a `grep` error reaches `rmdir`, which removes the empty workspace, and the three variables clear only if it succeeds. A failure to retrieve the list with `kind get clusters` exits earlier and keeps the workspace; name the search command in the sentence to make that distinction clear. [Captured `rmdir` manual](https://man7.org/linux/man-pages/man1/rmdir.1.html)
- **L448 — “must itself succeed.”** Put the expected Task 1 apply failure beside this general rule.
- The seven guidance nits are in the table above.

**Verification.** L521’s “Start from a namespace without the enforce label” matches L507–508 and L554–555. Stubbed Task 1 checks stopped at the dry run in a labelled namespace and reached `no privileged pod stored` in an unlabelled namespace. The lab proof checker bound all six blocks, all six passed `bash -n`, and `git diff --check` was clean. The local module verifier returned `T3` on both revisions with the same `structure_order_correct` and `outcomes_aligned` flags. Live kind execution, rendered disclosures, and live source reachability were outside this confirmation.

The dispatch worktree was clean on `codex/turn-kd-41-md16fix2-ed4`. The primary checkout remained on `main...origin/main` with pre-existing changes.
