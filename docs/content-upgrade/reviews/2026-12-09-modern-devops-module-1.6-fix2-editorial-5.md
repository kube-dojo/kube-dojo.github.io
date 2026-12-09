# Modern DevOps 1.6 fix-2 editorial 5 (#2278)

- Reviewer: gpt-6.2-sol (OpenAI), agent codex, effort high, mode read-only
- Task: `turn-kd-41-md16fix2-ed5`, parent `turn-kd-41-md16fix2`
- Pinned head: `a0a23409c92f95a59755a9338b55e4f158434fa9` on branch `claude/turn-kd-41-md16fix2` (PR #4621)
- Started 2026-12-09T20:06:18Z, finished 2026-12-09T20:09:12Z
- Run nonce: `779670492fb0401d9ebafa7856e9ec21`
- Prompt SHA-256: `6f01648c330f7a67cb80c64645e461469238d88396adef97c67c4b2f96092bd4`
- Raw result SHA-256: `8aab0b4ef3f5523655a002330a45a17d872da0a5c8815fe0f9c8a02b9c0a9383` (the bytes below the next heading, unchanged)
- Page at that head: 948 lines, SHA-256 `f56dc26de9d1a9107601408c481015967f036b4b4b235c045cdd707f1d265b55`
- Purpose: the fifth and last confirmation call, granted by the lead after the required site-health check refused Setup's rollback deletes and the page changed again. Seat as for editorials 1–4 (lead ruling: GPT-6.2 Sol while Gemini Neon is unavailable; OpenAI is also the source verifier's family).
- Verdict: PASS. Module 33/40 (D1 5, D2–D8 4), lab 21/25 (L2 5, others 4). Editorial 4's material item resolved, no material finding. Guidance 18 APPROVE, 7 NIT, 0 MATERIAL.
- NIT rows (non-blocking notes on approved advice claims; under the lead's ruling they go in `approved_claim_ids`): `MD16-G004` (rationale repeats line 78), `MD16-G011` (repeats line 339's advice), `MD16-G020` (repeats line 571), `MD16-G021` (repeats line 653), `MD16-G023` ("the first two rows" could point at the snapshot table), `MD16-G024` (restoring the Docker context cannot restore a replaced node), `MD16-G026` (repeats line 306). Their full text is in the reply below. None was applied: the page is frozen at these bytes.

## Verbatim reply

## `PASS`

`git rev-parse HEAD` returned `a0a23409c92f95a59755a9338b55e4f158434fa9` in the dispatch checkout. The local `claude/turn-kd-41-md16fix2` ref for PR #4621 points to the same commit. The page read at `2026-12-09 20:06:57 UTC` (`date -u`) had 948 lines, the `[MEDIUM]` marker at L9, and the expected SHA-256 `f56dc26de9d1a9107601408c481015967f036b4b4b235c045cdd707f1d265b55`.

Both floors are met, with every dimension at least 4. I carried forward Editorial 4’s evidence for unchanged passages, verified the current line numbers, and reassessed the changed Setup instructions and lab feedback.

### Module · 33/40

| Dimension | Score | Page evidence |
|---|---:|---|
| D1 Learning outcomes | 5 | L15–21 state five measurable outcomes that the teaching, quiz, lab, and transfer exercise put into practice at L33–434 and L438–833. |
| D2 Scaffolding and structure | 4 | L33–101 establish the lifecycle and image identity before L103–198 explain admission and L513–571 put it into practice. |
| D3 Active learning | 4 | L25–31, L60–82, L178–184, and L294–300 let learners predict the outcome before opening the explanation. |
| D4 Real-world connection | 4 | L174–188, L228–258, and L262–302 connect object storage, authorization scope, and packet enforcement to concrete diagnostic decisions. |
| D5 Assessment alignment | 4 | L380–434 test release decisions, and L548–571 and L909 require learners to distinguish a Pod Security rejection from another apply failure. |
| D6 Cognitive load | 4 | The worked manifests at L131–152 and L230–256 prepare learners for the lab, though L448 packs setup, recovery, and task-check details into one paragraph. |
| D7 Engagement and motivation | 4 | L25–29 and L430–434 make control selection a release decision with concrete consequences. |
| D8 Practitioner depth | 4 | L84–101 and L304–376 give a `[MEDIUM]` learner provenance tradeoffs, a tool-selection guide, and remedies for common configuration mistakes. |

### Lab · 21/25

| Dimension | Score | Page evidence |
|---|---:|---|
| L1 Scenario-based design | 4 | L438–444 and L513–529 give learners a deployment problem to reason through before opening the commands. |
| L2 Progressive difficulty | 5 | L513–833 progress from bare-Pod admission through controller reconciliation and a restricted rollout to policy, RBAC, and runtime diagnosis. |
| L3 Understanding over memorization | 4 | L515–571 tie a prediction to an observed admission rejection, and L733–821 ask learners to reason through a policy change. |
| L4 Hint and feedback quality | 4 | L517–571 and L581–589 move from policy concepts to observable checks, and L448 gives learners a way to recover after incomplete Setup. |
| L5 Transfer potential | 4 | L821–833 ask learners to apply the policy reasoning to another direction and choose tools for behavior observed after admission. |

### Editorial 4’s material item · `RESOLVED`

Setup now returns 1 on a failed create or node lookup (L497–500), and L448 tells the learner how to record a surviving control-plane node in the original shell before retrying Cleanup, whose workspace-derived name, Docker-daemon, and node-ID guards still precede deletion (L846–883).

L448’s “except Task 1’s apply, which must fail” matches the non-dry-run apply at L552–560. The dry run must succeed, and the subsequent apply must fail with `violates PodSecurity` (L548–571). Removing “instead” leaves the workspace-removal instruction clear. The variables are cleared only after `rmdir` succeeds (L489–495).

### Guidance · 18 `APPROVE`, 7 `NIT`, 0 `MATERIAL`

All 25 seed excerpts match their cited lines on this digest. I re-judged the bindings against the 114 listed premises and 28 candidate captures. The guidance text, premises, and capture text are unchanged from Editorial 4.

| Claim | Verdict | Binding |
|---|---|---|
| MD16-G001 | `APPROVE` | L29’s image, Pod Security, Secrets, and Falco captures support the four controls and when each acts. |
| MD16-G002 | `APPROVE` | L58 follows the CNCF captures on early checks, continued lifecycle coverage, and feedback developers can act on. |
| MD16-G003 | `APPROVE` | L64 follows the Kubernetes lifecycle guidance and correctly places the lab’s enforcement check at Pod creation. |
| MD16-G004 | `NIT` | The image capture supports L80’s digest advice, whose rationale repeats L78. |
| MD16-G005 | `APPROVE` | The image and SLSA captures support L86’s distinction between content identity and evidence about the builder, process, and inputs. |
| MD16-G006 | `APPROVE` | The SLSA capture supports L101’s qualification that the L3 statement concerns most adversaries. |
| MD16-G007 | `APPROVE` | The admission, workload, lifecycle, and Falco captures support the branches from apply to runtime observation at L191–198. |
| MD16-G008 | `APPROVE` | The admission and workload captures support L188’s advice to inspect ReplicaSets and events before attributing a missing Pod to enforcement. |
| MD16-G009 | `APPROVE` | The Kubernetes captures support L258’s scoped grants and its caveats about API discovery, additive grants, `bind`, `escalate`, and parallel authorization. |
| MD16-G010 | `APPROVE` | The NetworkPolicy capture supports L302’s distinction between reading back the stored object and observing its effect on an existing connection. |
| MD16-G011 | `NIT` | The captures support the risk-to-control mapping at L343–363, and the opening advice repeats L339. |
| MD16-G013 | `APPROVE` | The pinned tool captures support L339’s advice to choose by the check needed and retain RBAC. |
| MD16-G014 | `APPROVE` | The Secrets and Sealed Secrets captures support L371’s alternatives to committing a readable base64 manifest. |
| MD16-G015 | `APPROVE` | The admission and ReplicaSet captures support L372’s advice to look for Pods and inspect the ReplicaSet after applying a Deployment. |
| MD16-G016 | `APPROVE` | The NetworkPolicy capture supports L374’s plugin requirement and its caveat about existing connections. |
| MD16-G017 | `APPROVE` | The RBAC capture supports L375’s advice to scope the grant to the required verbs and resources. |
| MD16-G018 | `APPROVE` | The lifecycle, Secrets, image, admission, and Trivy captures support L434’s proposed earlier checks and retaining the late scan. |
| MD16-G019 | `APPROVE` | The Docker and Bash captures support L511’s endpoint recovery steps and keeping the Setup shell for Cleanup. |
| MD16-G020 | `NIT` | The admission capture and empty Pod lookup support L573’s advice, which repeats the outcome explained at L571. |
| MD16-G021 | `NIT` | The workload and admission captures support L655’s diagnostic caution, and the instruction to read events and ReplicaSets repeats L653. |
| MD16-G022 | `APPROVE` | The rollout, workload, image, and lifecycle captures support L727’s advice to inspect Pod or controller evidence before changing the digest. |
| MD16-G023 | `NIT` | The pinned captures support L833’s tool choices, including Kubescape at admission, while “the first two rows” could send learners to Trivy and Gatekeeper in the snapshot table. |
| MD16-G024 | `NIT` | The Docker and Bash captures support L839’s identity checks and keeping the Setup shell, while restoring the original context can resolve a context mismatch only. |
| MD16-G025 | `APPROVE` | The NetworkPolicy capture’s treatment of existing connections supports L418’s advice to verify the stored object directly. |
| MD16-G026 | `NIT` | The recorded pinned captures support L308’s scope, which L306 already states. |

### Material findings

None. The lab proof checker bound all six blocks to the expected digest, all six passed `bash -n`, and `git diff --check` was clean. Three stubbed cases passed: failed create with a surviving cluster, failed node lookup, and failed create with no cluster left. The surviving-cluster cases exercised the recovery command and confirmed that Cleanup stopped on an empty node ID, a different daemon, a mismatched name, or a mismatched node ID before allowing the guarded delete. Live kind execution and rendered output were outside this confirmation.

### Non-material nits

- **L448, L489–495 — “the cluster list cannot be searched.”** Name `grep` as the search that triggers workspace removal. A failed `kind get clusters` returns earlier and leaves the workspace in place.
- **L448, L467–472 — “Then run `DSO_NODE=$(dso_node_id)`.”** Make the retry conditional on that lookup succeeding so learners know what to check if Docker is still unavailable.
- The seven guidance nits are marked in the table.

No files changed. Final `git status --short --branch` showed a clean `codex/turn-kd-41-md16fix2-ed5` dispatch checkout. The primary checkout remained on `main...origin/main` with 274 existing changed entries.
