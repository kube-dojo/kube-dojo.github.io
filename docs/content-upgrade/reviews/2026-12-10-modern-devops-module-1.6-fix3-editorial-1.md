# Modern DevOps 1.6 fix-3 editorial 1 (#2278)

- Reviewer: gpt-6.2-sol (OpenAI), agent codex, effort high, mode read-only
- Task: `turn-kd-41-md16fix3b-ed1`, parent `turn-kd-41-md16fix3b`
- Pinned head: `55b3cb2ffcf54c2dbb69afeb78e11c32ddb7f20d` on branch `claude/turn-kd-41-md16fix3b`
- Started 2026-12-10T00:01:03Z, finished 2026-12-10T00:04:53Z
- Run nonce: `ee5efc16634845ab94309cc1b567ea18`
- Prompt SHA-256: `cdb47af2e53e20666f3383c962556473d32c5b364d4a1108fbf18d23195bc5b1`
- Raw result SHA-256: `0b05a549201376db6eb9877c42ecc5b2d13a03db6a5e156ede72032f5588eef8` (the bytes below the next heading, unchanged)
- Page at that head: 935 lines, SHA-256 `9632df817f72ae27dc7b89475a0f4101c8f62d7e924011c2eab3eab038ab2842`
- Purpose: the one editorial the fix-3 brief funds, on the final page bytes of the fix-3 repair. Seat as the brief sets it: GPT-6.2 Sol, outside the seed author's family (Anthropic); OpenAI is also the source verifier's family.
- Verdict: PASS. Module 33/40 (D1 5, D2–D8 4), lab 21/25 (L2 5, others 4), no material finding. Guidance 17 APPROVE, 7 NIT, 0 MATERIAL over 24 advice claims (MD16-G007 and MD16-G012 are factual).
- NIT rows (non-blocking notes on approved advice claims; under the lead's ruling they go in `approved_claim_ids`): `MD16-G004`, `MD16-G011`, `MD16-G020`, `MD16-G021`, `MD16-G023`, `MD16-G024`, `MD16-G026`, with the reasons in the reply below. The three other non-material nits were not applied either: the page is frozen at these bytes for the full round.

## Verbatim reply

**PASS** — Module **33/40**, lab **21/25**, and all 13 dimensions at least **4/5**. Guidance **17 APPROVE, 7 NIT, 0 MATERIAL** across 24 claims.

I read `src/content/docs/prerequisites/modern-devops/module-1.6-devsecops.md` at **2026-12-10 00:01:36 UTC** (`date -u`). The dispatch checkout and `claude/turn-kd-41-md16fix3b` both resolved to `55b3cb2ffcf54c2dbb69afeb78e11c32ddb7f20d`. The page has **935 lines**, `[MEDIUM]` at L9, and the expected SHA-256 `9632df817f72ae27dc7b89475a0f4101c8f62d7e924011c2eab3eab038ab2842`.

### Module · 33/40

| Dimension | Score | Evidence |
|---|---:|---|
| D1 Learning outcomes | 5 | L15–21 state five testable outcomes that the risk map, quiz, lab, and transfer exercise put into practice at L343–434 and L513–833. |
| D2 Scaffolding and structure | 4 | L33–101 establish the lifecycle and image identity before L103–198 introduce admission and L513–571 put it into practice. |
| D3 Active learning | 4 | L60–82, L178–184, and L294–300 let learners predict an outcome before opening the explanation. |
| D4 Real-world connection | 4 | L174–188, L228–258, and L262–302 connect object storage, authorization scope, and packet enforcement to concrete decisions. |
| D5 Assessment alignment | 4 | L380–434 test release decisions, L548–571 distinguish a policy rejection from another apply failure, and L825–833 test tool selection. |
| D6 Cognitive load | 4 | L131–152 and L230–256 provide worked examples before practice, and L448 now distinguishes the two recovery paths within a dense setup paragraph. |
| D7 Engagement and motivation | 4 | L25–29 and L430–434 ask learners to make decisions with concrete security consequences. |
| D8 Practitioner depth | 4 | L84–101 and L304–376 give a `[MEDIUM]` learner provenance tradeoffs, a tool-selection guide, and remedies for common mistakes. |

### Lab · 21/25

| Dimension | Score | Evidence |
|---|---:|---|
| L1 Scenario-based design | 4 | L438–444 and L513–529 give learners a deployment problem to reason through before opening the commands. |
| L2 Progressive difficulty | 5 | L513–833 progress from bare-Pod admission through controller reconciliation and a restricted rollout to policy, RBAC, and runtime diagnosis. |
| L3 Understanding over memorization | 4 | L515–571 tie a prediction to an observable admission rejection, and L733–821 ask learners to predict what a policy change would do. |
| L4 Hint and feedback quality | 4 | L517–571 give actionable admission feedback, and L448 and L844–887 explain when Setup leaves state available for Cleanup. |
| L5 Transfer potential | 4 | L821–833 ask learners to apply the policy reasoning to another traffic direction and select tools for behavior observed after admission. |

I carried forward editorial 7’s scoring evidence for unaffected passages and reassessed the repair at L448. “If `kind get clusters` fails, Setup returns 1” matches L489, where Setup returns before `grep` or directory removal. “Once that succeeds, clears” matches L490–495, where a name match or search error reaches `rmdir` and the variables are unset only if it succeeds. The next sentence’s “Use Cleanup before repeating Setup.” matches L477. Cleanup at L844–887 checks the saved paths and Docker identity and requires a successful listing before proceeding. The two paths are clear enough to tell a learner when to retry Setup and when to run Cleanup first.

### Guidance bindings · 24/24

All 24 seed excerpts match their cited page lines. I re-judged their bindings against 116 premises across 31 candidate captures.

| Claim | Verdict | Binding |
|---|---|---|
| MD16-G001 | `APPROVE` | L29’s image, Pod Security, Secrets, and Falco captures support the four controls and when they act. |
| MD16-G002 | `APPROVE` | L58 follows the CNCF captures on early checks, continued lifecycle coverage, and feedback developers can act on. |
| MD16-G003 | `APPROVE` | L64 follows the Kubernetes lifecycle guidance and correctly places the lab’s enforcement check at Pod creation. |
| MD16-G004 | `NIT` | The image capture supports L80’s digest advice, whose rationale repeats L78. |
| MD16-G005 | `APPROVE` | The image and SLSA captures support L86’s distinction between content identity and evidence about the builder, process, and inputs. |
| MD16-G006 | `APPROVE` | The SLSA capture supports L101’s qualification that Build L3 concerns “most adversaries.” |
| MD16-G008 | `APPROVE` | The new Pod Security Standards premise P6 supplies Baseline’s privileged-container rule for L178–188, and the admission and workload captures support inspecting ReplicaSets and events before assigning a cause. |
| MD16-G009 | `APPROVE` | The Kubernetes captures support L258’s scoped grants and its caveats about API discovery, additive grants, `bind`, `escalate`, and parallel authorization. |
| MD16-G010 | `APPROVE` | The new `kubectl get`, API concepts, and Kubernetes objects premises support L302’s read-back advice, and the NetworkPolicy capture supports both cautions about traffic and existing connections. |
| MD16-G011 | `NIT` | The captures support the risk-to-control map at L343–363, whose opening advice repeats L339. |
| MD16-G013 | `APPROVE` | The pinned tool and RBAC captures support L339’s advice to select tools by the check needed and retain access controls. |
| MD16-G014 | `APPROVE` | The Secrets and Sealed Secrets captures support L371’s alternatives to committing a readable base64 manifest. |
| MD16-G015 | `APPROVE` | The admission and ReplicaSet captures support L372’s advice to look for Pods and inspect the ReplicaSet after applying a Deployment. |
| MD16-G016 | `APPROVE` | The NetworkPolicy capture supports L374’s plugin requirement and its caveat about existing connections. |
| MD16-G017 | `APPROVE` | The RBAC capture supports L375’s advice to scope the grant to the required verbs and resources. |
| MD16-G018 | `APPROVE` | The lifecycle, Secrets, image, admission, and Trivy captures support L434’s proposed early checks and retaining the late scan. |
| MD16-G019 | `APPROVE` | The Docker and Bash captures support L511’s endpoint recovery steps and keeping the setup shell for Cleanup. |
| MD16-G020 | `NIT` | The admission capture and empty Pod lookup support L573’s advice, which repeats the outcome explained at L571. |
| MD16-G021 | `NIT` | The workload and admission captures support L655’s diagnostic caution, while the instruction to read events and ReplicaSets repeats L653. |
| MD16-G022 | `APPROVE` | The rollout, workload, image, and Pod lifecycle captures support L727’s advice to inspect Pod or controller evidence before changing the digest. |
| MD16-G023 | `NIT` | The pinned captures support L833’s tool choices, but “the first two rows” could send readers to Trivy and Gatekeeper in the snapshot table. |
| MD16-G024 | `NIT` | The Docker and Bash captures and L844–875 support L839’s identity checks and same-terminal advice, while restoring the context cannot resolve a genuinely replaced node’s ID mismatch. |
| MD16-G025 | `APPROVE` | The new read-back premises support L418’s instruction to retrieve the stored policy directly, and the NetworkPolicy capture explains why an open connection cannot settle whether it exists. |
| MD16-G026 | `NIT` | The capture record supports L308’s pinned-release scope, which L306 already states. |

### Material findings

None.

### Non-material nits

In addition to the seven guidance nits above:

- **L448, L467–472.** Make the Cleanup retry conditional on `dso_node_id` succeeding.
- **L448, L501–502.** Say that commands operating on Namespace objects name the object directly.
- **L839, L884.** Mention that Cleanup removes the entire private workspace, including leftover files.

### Verification

The lab proof checker bound **6/6** blocks to the page digest, `bash -n` passed **6/6**, and the corrected read-only Bash stub passed **4/4** Setup cases covering a failed listing, a name collision, a search error, and failed directory removal. `git diff --check` passed. Live kind execution, rendered output, and live source reachability were outside this confirmation.

`verify_module.py --skip-source-check` returned `T3` with `structure_order_correct` and `outcomes_aligned` false on the reviewed bytes. Both flags also reproduce on the previous bytes. The order check expects a “Did You Know” section, and the alignment check only looks at quiz items and lab checkboxes, omitting the Compare exercise at L825–833. The rubric scores above reflect the lesson and its assessment directly.

No repository files were edited. The dispatch worktree finished clean on `codex/turn-kd-41-md16fix3b-ed1`. The primary checkout remained on `main`, tracking `origin/main`, with 274 existing status entries.
