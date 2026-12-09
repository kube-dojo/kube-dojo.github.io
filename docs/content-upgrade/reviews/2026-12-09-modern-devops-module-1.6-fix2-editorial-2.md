# Modern DevOps 1.6 fix-2 editorial 2 (#2278)

- Reviewer: gpt-6.2-sol (OpenAI), agent codex, effort high, mode read-only
- Task: `turn-kd-41-md16fix2-ed2`, parent `turn-kd-41-md16fix2`
- Pinned head: `f12906899bc4b3b8724c22efbef234124be406ca` on branch `claude/turn-kd-41-md16fix2` (PR #4621)
- Started 2026-12-09T19:06:59Z, finished 2026-12-09T19:10:46Z
- Run nonce: `5aae331faccf4bce8b3e30afe9cce8a5`
- Prompt SHA-256: `1bf67f800c4c77bda99201aca208e55337949e250833f09022d75efc7bfc354b`
- Raw result SHA-256: `b88b09f161ab3f2d5c4921e5a8347918c5db4c9607ffbc220a9fa13068b9cd95` (the bytes below the next heading, unchanged)
- Page at that head: 942 lines, SHA-256 `d83e04751006f200f82dbdd3c202fa9326edae3185722ef49bfe97ccc9267230`
- Purpose: the second editorial call, for editorial 1's material findings. Seat as for editorial 1 (lead ruling: GPT-6.2 Sol while Gemini Neon is unavailable; OpenAI is also the source verifier's family).
- Verdict: NEEDS_CHANGES. Module 33/40 (D1 5, D2–D8 4), lab 21/25 (L2 5, others 4), guidance 18 APPROVE, 7 NIT, 0 MATERIAL. E01, E02, E04 and E05 resolved; E03 open.

## Verbatim reply

## `NEEDS_CHANGES`

Both score tables meet their floors. **E03 remains open.** Task 1 reports success after an unrelated apply failure, so it can credit a learner who has not verified a Pod Security rejection.

`git rev-parse HEAD` returned `f12906899bc4b3b8724c22efbef234124be406ca` (PR #4621) on the clean dispatch branch `codex/turn-kd-41-md16fix2-ed2`. The 942-line `[MEDIUM]` page matched SHA-256 `d83e04751006f200f82dbdd3c202fa9326edae3185722ef49bfe97ccc9267230`. The page read ended at **2026-12-09 19:07:56 UTC** (`date -u`). I rescored this revision and carried forward Editorial 1’s evidence where the relevant passages were unchanged.

### Module score — 33/40

| Dimension | Score | Evidence |
|---|---:|---|
| D1 Learning outcomes | 5 | L15–21 state five measurable outcomes, each taught in L33–363 and practised through the quiz, lab, or transfer case in L378–827. |
| D2 Scaffolding and structure | 4 | L33–88 introduce the delivery phases and image identity before L103–182 explain admission and L438–727 put the controls to work. |
| D3 Active learning | 4 | L25–31, L60–82, L154–184, L220–226, and L294–300 give learners prediction opportunities before the answers. |
| D4 Real-world connection | 4 | L174–188, L228–258, and L262–302 connect object storage, authorization scope, and packet enforcement to concrete debugging decisions. |
| D5 Assessment alignment | 4 | L380–434 and L573–827 ask learners to analyze scenarios and explain decisions, while L903 still leaves the cause of Task 1’s rejection untested. |
| D6 Cognitive load | 4 | The worked manifests at L131–152 and L230–256 prepare learners for the lab, though L264 and L565 still pack several checks or rules into one paragraph. |
| D7 Engagement and motivation | 4 | The opening scenario at L25–29 and release review at L430–434 give learners concrete decisions with consequences. |
| D8 Practitioner depth | 4 | L84–101 and L304–376 give a `[MEDIUM]` learner provenance tradeoffs, tool-selection guidance, and remedies for common mistakes. |

### Lab score — 21/25

| Dimension | Score | Evidence |
|---|---:|---|
| L1 Scenario-based design | 4 | L438–444 and L514–573 give learners a concrete reason to predict which objects the API will store. |
| L2 Progressive difficulty | 5 | L514–827 progress from a bare Pod through controller reconciliation and a restricted rollout to policy, RBAC, and runtime diagnosis. |
| L3 Understanding over memorization | 4 | L573–583 and L725–737 require reasoning about stored objects and changed policy, while L551–560 still accept any failed apply. |
| L4 Hint and feedback quality | 4 | L516–524, L575–583, L657–665, and L729–737 move from concepts to observable checks, though Task 1’s feedback leaves the expected rejection implicit. |
| L5 Transfer potential | 4 | L815 and L819–829 ask learners to reason through a policy swap and choose tools for behavior observed after admission. |

### Editorial 1 findings

| Finding | Status | Reason |
|---|---|---|
| E01 NetworkPolicy isolation and policy swap | `RESOLVED` | L264 scopes the union to rule allowances and covers both endpoints, L271–279 account for both directions and namespace scope, and L815 explains when the swap lifts ingress isolation, consistent with the NetworkPolicy capture at lines 14–55, 104–113, and 190–249. |
| E02 ReplicaSet and Pod attribution | `RESOLVED` | L188 directs learners to namespace ReplicaSets and events, and L621 and L641 report observed labels and name patterns without inferring ownership, consistent with the Deployment capture’s creation and adoption cases at lines 9–13 and 130–133. |
| E03 Task 1 can pass for the wrong reason | `OPEN` | The `kubectl apply` capture at lines 43–45 supports the non-persisting dry run at L547, but L551–560 and L903 still allow an unrelated error to satisfy the exercise. |
| E04 Kubescape at admission | `RESOLVED` | L827 now places Kubescape in both admission and runtime, as supported by its pinned README capture at lines 59–60. |
| E05 Setup and Cleanup grep errors | `RESOLVED` | L489–495 and L859–884 distinguish a clean miss from a reported error, and stubbed status `2` blocked cluster creation or the cleanup success message at the appropriate check. |

### Guidance claims

All **25** seed excerpts matched their page spans. I checked **114 premises** against their candidate captures. The dispositions are **18 `APPROVE`, 7 `NIT`, and 0 `MATERIAL`**.

| Claim | Verdict | Reason |
|---|---|---|
| MD16-G001 | `APPROVE` | The image, admission, Secrets, and Falco captures support digest pinning, non-exempt Pod rejection, narrowing Secret `list` access, and observing syscalls at runtime. |
| MD16-G002 | `APPROVE` | The CNCF captures support early checks, continued checks across the lifecycle, and feedback developers can act on. |
| MD16-G003 | `APPROVE` | The Kubernetes lifecycle and admission captures support the three phase assignments and enforcement at Pod creation. |
| MD16-G004 | `NIT` | The image capture supports digest pinning, and L80 repeats the reason given at L78. |
| MD16-G005 | `APPROVE` | The image and SLSA captures support distinguishing content identity from the builder, process, and inputs. |
| MD16-G006 | `APPROVE` | The SLSA capture expressly limits its L3 statement to most adversaries. |
| MD16-G007 | `APPROVE` | The admission, workload, Pod lifecycle, and Falco captures support the diagram’s path from apply through Pod creation to runtime observation. |
| MD16-G008 | `APPROVE` | The workload and admission captures support inspecting namespace ReplicaSets and events and withholding a diagnosis based on an absent Pod alone. |
| MD16-G009 | `APPROVE` | The RBAC capture supports least-privilege rules, additive grants, default discovery access, and the stated caveats about `bind`, `escalate`, and parallel authorization. |
| MD16-G010 | `APPROVE` | The NetworkPolicy capture supports reading back the stored object and treating existing-connection behavior as implementation-dependent. |
| MD16-G011 | `NIT` | The captures support the risk map and its controls, while the opening advice at L343 repeats L339. |
| MD16-G013 | `APPROVE` | The pinned tool captures and RBAC reference support choosing tools by the check they perform and retaining authorization controls. |
| MD16-G014 | `APPROVE` | The Secrets and Sealed Secrets captures support external storage or a SealedSecret for values exposed by a base64 manifest. |
| MD16-G015 | `APPROVE` | The admission and ReplicaSet captures support checking for Pods and reading the ReplicaSet after a Deployment apply. |
| MD16-G016 | `APPROVE` | The NetworkPolicy capture explicitly supports both the plugin requirement and the caveat about existing connections. |
| MD16-G017 | `APPROVE` | The RBAC capture supports replacing a super-user grant with rules scoped to the needed verbs and resources. |
| MD16-G018 | `APPROVE` | The lifecycle, Secrets, image, admission, and Trivy captures support the proposed earlier checks and retaining a late cluster scan. |
| MD16-G019 | `APPROVE` | Docker documents the context overrides, and Bash explains why the lab state stays in the setup shell. |
| MD16-G020 | `NIT` | The admission capture supports the advice about an unstored Pod, which repeats the empty lookup explained at L565. |
| MD16-G021 | `NIT` | The captures support withholding a diagnosis, while the instruction to read events and ReplicaSets repeats L647. |
| MD16-G022 | `APPROVE` | The rollout, workload, image, and Pod lifecycle captures support inspecting the Pod or controller evidence before changing the digest. |
| MD16-G023 | `NIT` | The pinned captures support the tool comparison, including Kubescape admission control in P10, but “the first two rows” can be mistaken for the first two rows of the snapshot table. |
| MD16-G024 | `NIT` | The captures support checking identities, while recovering a Docker context only addresses a context mismatch and cannot restore a replaced node. |
| MD16-G025 | `APPROVE` | The implementation-dependent handling of open connections supports verifying the policy object directly. |
| MD16-G026 | `NIT` | The cited seed record establishes the tags and retrieval date, while L306 already says each row describes its pinned tag. |

### Material finding

**E03 — Task 1 accepts the wrong rejection (L547–565, L903).** The solution prints “`no privileged pod stored`” after any failed apply and an empty Pod lookup. With the dry run and label checks succeeding, an independently stubbed apply that failed with “unexpected EOF” still produced that success message and exited `0`. A learner can therefore credit baseline enforcement without observing it reject the Pod. Keep the dry run and empty lookup, and require the apply error to identify a baseline Pod Security rejection for `privileged: true`. Use the same condition in the success criterion and lab proof.

### Non-material nits

- **L264–273, L815.** Say explicitly that a non-isolated direction permits traffic by default and that a policy listing both types follows both diagram edges. In Task 4, distinguish removing this policy’s ingress contribution from lifting effective ingress isolation.
- **L317, L326–336, L819–827.** Name Falco and Kubescape directly in the transfer feedback. The snapshot can also mention Kubescape’s admission capability so the answer is visible in the material the prompt points to. Sealed Secrets remains taught at L207 and L318 but sits outside the transfer case.
- **L78–80, L304–308, L339–343, L565–567, L647–649.** Trim the repeated advice while keeping the digest explanation, tag scope, risk map, and caution against diagnosing a missing Pod from absence alone.
- **L833, L867–868.** Distinguish recovering the original Docker context from stopping because the node on that daemon has been replaced.

`lab_proof.py check` bound all six Bash blocks to the page digest, `bash -n` accepted all six, and `git diff --check` was clean. The module verifier returned `T3`, flagging structure order, outcome alignment, and 27 live URL fetch failures. The Markdown transfer case at L819–829 supplies comparison practice that the verifier’s alignment output did not credit. Live cluster behavior and rendered disclosures were unverified in this pass. No files were edited. The dispatch worktree was clean, and the primary checkout remained on `main` with its existing changes.
