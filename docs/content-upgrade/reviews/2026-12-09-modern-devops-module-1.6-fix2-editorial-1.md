# Modern DevOps 1.6 fix-2 editorial 1 (#2278)

- Reviewer: gpt-6.2-sol (OpenAI), agent codex, effort high, mode read-only
- Task: `turn-kd-41-md16fix2-ed1`, parent `turn-kd-41-md16fix2`
- Pinned head: `c94070d6f92a3a738a80e4bd00e5967c27d384b4` on branch `claude/turn-kd-41-md16fix2` (PR #4621)
- Started 2026-12-09T18:51:38Z, finished 2026-12-09T18:57:42Z
- Run nonce: `aba813d928f34a12acf149f50b926469`
- Prompt SHA-256: `7d5ef8151d7cc7ef1787318b15ba97214396934dafd4afd7c31daa5cddf93d26`
- Raw result SHA-256: `6457e4f406ae09b2dbc164bc1b12ef049cb61ac7f07c349bb50ee254f5ba4ea5` (the bytes below the next heading, unchanged)
- Page at that head: 931 lines, SHA-256 `b06ef46af3464df484dab69b1d7880edb4acf0fa0b9c72095d6e32772dd9dc66`
- Seat: Gemini Neon was unavailable, so the lead ruled this editorial onto GPT-6.2 Sol. The editorial family (OpenAI) differs from the seed author's (Anthropic), and it is also the source verifier's family.
- Verdict: NEEDS_CHANGES. Module 33/40 (D1 5, D2–D8 4), lab 21/25 (L1 4, L2 5, L3 4, L4 4, L5 4), guidance 17 APPROVE, 6 NIT, 2 MATERIAL (`MD16-G008`, `MD16-G023`), five material findings E01–E05. The repair record lists each disposition; editorial 2 scores the fixed bytes.

## Verbatim reply

## `NEEDS_CHANGES`

The lesson meets both scoring floors at **33/40 for the module** and **21/25 for the lab**. Five material findings remain in the NetworkPolicy explanation, ReplicaSet attribution, admission exercise, tool comparison, and cleanup.

`git rev-parse HEAD` returned `c94070d6f92a3a738a80e4bd00e5967c27d384b4` on the clean checkout branch `codex/turn-kd-41-md16fix2-ed1`. The 931-line page has the expected SHA-256 `b06ef46af3464df484dab69b1d7880edb4acf0fa0b9c72095d6e32772dd9dc66`. The page read ended at **2026-12-09 18:52:11 UTC** (`date -u`). I used the previous editorial’s teaching and practice evidence where the diff left it intact and scored all dimensions on this revision.

### Module scores

| Dimension | Score | Evidence |
|---|---:|---|
| D1 Learning outcomes | 5 | L15–21 set five measurable outcomes, with instruction and corresponding design, evaluation, implementation, comparison, and debugging activities across L33–363 and L378–824. |
| D2 Scaffolding and structure | 4 | L33–88 place controls in the delivery lifecycle before L103–182 teach admission and L438–724 ask learners to apply it. |
| D3 Active learning | 4 | L25–31, L60–82, L154–184, L220–226, and L294–300 give learners prediction opportunities before the quiz and lab. |
| D4 Real-world connection | 4 | L174–188, L228–258, and L292–302 connect object storage, authorization scope, and packet enforcement to concrete debugging decisions. |
| D5 Assessment alignment | 4 | L380–434 and L510–824 require explanation and prediction, with gaps in Task 1’s evidence for the rejection cause and the tool comparison’s feedback. |
| D6 Cognitive load | 4 | The worked manifests at L131–152 and L230–256 prepare learners for the lab, while L264–279 and L644 pack several rules or checks into single passages. |
| D7 Engagement and motivation | 4 | The hypothetical failure at L25–29 and the release review at L430–434 give learners concrete decisions with consequences. |
| D8 Practitioner depth | 4 | L84–101 and L304–376 give a `[MEDIUM]` learner provenance tradeoffs, a tool-selection guide, and common mistakes with corrective actions. |
| **Total** | **33/40** | **Meets the total and per-dimension floors.** |

### Lab scores

| Dimension | Score | Evidence |
|---|---:|---|
| L1 Scenario-based design | 4 | L438–444 and L510–574 give the learner a concrete reason to predict what happens to a privileged Pod and the equivalent Deployment. |
| L2 Progressive difficulty | 5 | L510–824 progress from a bare Pod through controller reconciliation and a restricted rollout to policy, RBAC, and runtime transfer. |
| L3 Understanding over memorization | 4 | L570–580 and L722–734 require reasoning about stored objects and policy changes, while L548–557 leave Task 1’s rejection cause unchecked. |
| L4 Hint and feedback quality | 4 | L514–524, L572–582, L654–664, and L718–734 connect concepts to concrete checks and recovery steps, although some feedback repeats the code. |
| L5 Transfer potential | 4 | L812–824 ask learners to predict a policy change and choose tools for behavior observed after admission, with the overlap in Kubescape’s capabilities underexplained. |
| **Total** | **21/25** | **Meets the total and per-dimension floors.** |

`lab_proof.py check` bound all six Bash blocks to the expected digest, and `bash -n` accepted all six. In isolated Bash probes with command stubs and manifest writes redirected, Tasks 1 and 3 stopped when the namespace read returned an error despite printing a matching label. Task 2 passed on a match, returned 1 after twelve misses with eleven waits, and returned 1 immediately on grep status 2. Live cluster execution and rendered layout remain unverified. The static verifier returned `T3`, flagging `outcomes_aligned` and `structure_order_correct`. Its assessment matcher missed the transfer case at L816–824, and its structure report counted zero “Did You Know?” entries. `git diff --check` was clean.

### Guidance claims

All 25 seed excerpts match their page spans. I checked the 113 listed premises against their candidate captures, including contextual checks for paraphrased premises. The editorial dispositions are **17 APPROVE, 6 NIT, and 2 MATERIAL**.

| Claim | Verdict | Reason |
|---|---|---|
| MD16-G001 | `APPROVE` | The captures support digest pinning, baseline rejection for non-exempt Pods, the effect of Secret `list` access, and runtime syscall observation. |
| MD16-G002 | `APPROVE` | The CNCF captures support early and continuing checks with feedback developers can act on. |
| MD16-G003 | `APPROVE` | The lifecycle capture supports the three phase assignments, and the admission capture places enforcement at Pod creation. |
| MD16-G004 | `NIT` | The image capture supports the digest advice, which repeats the reason given in the immediately preceding answer. |
| MD16-G005 | `APPROVE` | The image and SLSA captures support distinguishing content identity from who built an artifact and how. |
| MD16-G006 | `APPROVE` | The SLSA capture expressly limits its L3 statement to most adversaries. |
| MD16-G007 | `APPROVE` | The admission, workload, lifecycle, and Falco captures support the diagram’s path from apply through Pod creation to runtime. |
| MD16-G008 | `MATERIAL` | The Deployment capture allows adoption as well as creation, so “the ReplicaSet its controller created” is too definite as general post-apply advice. |
| MD16-G009 | `APPROVE` | RBAC capture P5 covers ServiceAccounts outside `kube-system`, and P9 supplies the default discovery-binding context that now scopes L258. |
| MD16-G010 | `APPROVE` | The NetworkPolicy capture supports distinguishing object storage from enforcement and leaves existing-connection behavior to the implementation. |
| MD16-G011 | `NIT` | The captures support the risk map, while its opening instruction repeats the tool-selection advice at L339. |
| MD16-G013 | `APPROVE` | The pinned tool captures and RBAC reference support choosing tools by check and retaining Kubernetes authorization. |
| MD16-G014 | `APPROVE` | The Secret and Sealed Secrets captures support external storage or a SealedSecret for values that would otherwise be exposed in a manifest. |
| MD16-G015 | `APPROVE` | The admission and ReplicaSet captures support checking Pod existence and reading the ReplicaSet after applying a Deployment. |
| MD16-G016 | `APPROVE` | Both cautions are explicit in the NetworkPolicy capture. |
| MD16-G017 | `APPROVE` | The RBAC capture supports replacing a super-user grant with rules scoped to the needed verbs and resources. |
| MD16-G018 | `APPROVE` | The captures support the phased controls and retaining a late cluster scan as a separate check. |
| MD16-G019 | `APPROVE` | Docker documents the context overrides and Bash explains why the lab state remains in the setup terminal. |
| MD16-G020 | `NIT` | The admission capture supports the advice, but L562 already establishes that there is no stored object to inspect. |
| MD16-G021 | `NIT` | The captures support withholding a diagnosis, while the instruction to read events and ReplicaSets repeats the end of L644. |
| MD16-G022 | `APPROVE` | The rollout, workload, image, and Pod lifecycle captures support checking Pod state and events before changing the digest. |
| MD16-G023 | `MATERIAL` | The transfer answer omits Kubescape from its admission list even though the pinned capture explicitly documents admission control. |
| MD16-G024 | `NIT` | The captures support preserving the setup shell and checking identities, but restoring a Docker context only addresses a context mismatch and cannot restore a replaced node. |
| MD16-G025 | `APPROVE` | The implementation-defined handling of open connections supports verifying the policy object directly. |
| MD16-G026 | `NIT` | The cited seed record establishes the tags and retrieval date, while L306 already explains that each row describes its pinned tag. |

### Material findings

1. **E01 — NetworkPolicy isolation and the policy swap, L264–279 and L724–812.** The self-access exception is present at all requested spots. The surrounding text still says “the only allowed connections” and then calls the rule union “the connections allowed,” which obscures the exceptions and the need for both endpoints to permit a Pod-to-Pod connection. The protected diagram also has no explicit path for `Ingress` and `Egress` together. In Task 4, “would not change the ingress isolation behavior” describes an egress-only policy in isolation, but the question asks what happens when it **replaces** the ingress-only policy. Qualify the union as the union of **rule** allowances, put self-access, node traffic, and replies in one shared note, and show both directions in the diagram. State that the swap removes this policy’s ingress isolation and that other policies can still supply it. At L279, say “all pods in the namespace.” The NetworkPolicy capture supports these distinctions at capture L14–55, L104–113, and L190–249.

2. **E02 — ReplicaSet and Pod attribution, L188, L618, and L638.** “Its controller created,” “a pod for the insecure deployment,” and “no ReplicaSet appeared for the insecure deployment” imply a relationship the check never reads. A matching label on a Pod or matching name and hash on a ReplicaSet establishes only the observed fields. Say “inspect any ReplicaSet controlled by the Deployment” in the general advice, and report “a Pod with `app=dso-insecure` exists” or “no matching ReplicaSet row found” in the diagnostics. L580, L631, L644, and L893 already describe the match without asserting creation or ownership. The Deployment capture describes creation and adoption at capture L7–13 and L112–133.

3. **E03 — Task 1 can pass for the wrong reason, L548–564 and L892.** “Only then does it print `no privileged pod stored`” accurately describes the checks, but a learner can reach that success line after an unrelated apply failure. The stubbed non-policy error produced status 0 and that exact line, and the proof accepts the line plus an empty lookup. Require the expected Pod Security rejection as well as absence of the Pod, and include both observations in L892.

4. **E04 — The tool comparison misses an overlapping capability, L820–824.** “Before or at admission” lists Trivy, KubeLinter, Gatekeeper, and Kyverno. A learner could conclude Kubescape belongs only on the runtime side of this comparison. Add Kubescape to the admission side as well. Its pinned capture lists Validating Admission Policies and eBPF-based runtime monitoring together at capture L59–60.

5. **E05 — Cleanup can report removal while the cluster remains, L856–881 and L897.** The cluster-name checks use `if grep -Fxq`, so a grep error takes the same branch as a clean miss. With the cluster still listed and grep returning 2, the isolated probe printed “Lab cluster and workspace removed,” returned 0, and never attempted the cluster delete. Treat status 1 as the only clean miss and stop on other nonzero statuses before removing files or reporting success. Apply the same distinction to the Setup collision check at L489–493. The grep capture documents match, miss, and error statuses, including how `-q` can return 0 after a selected line even when an error occurred.

### Non-material nits

- **L258 and L448, L562, L644, L716.** The RBAC sentence is correctly scoped to defaults. The task prose now distinguishes the namespace command’s own status from the subsequent grep check, and Task 2 correctly runs its search without `-q`. For precision, say `grep -F` looks for the literal label text within a line, and say Task 2 **waits five seconds between attempts**. Its code stops on any status greater than 1, with 2 being GNU grep’s documented error status.
- **L74–86, L304–308, L339–343, L442, and L644–646.** Trim the immediate digest recap, repeated snapshot date and tag disclaimer, second “start from the risk” instruction, CSI-installation aside, and second instruction to read events and ReplicaSets. Keep the provenance distinction, release-check advice, decision map, and caution about diagnosing a missing Pod.
- **L448, L562, L644, L716, and L810.** The exercise is readable at `[MEDIUM]`, but the repeated return-status inventories make the learner hunt for the meaningful differences. Keep the shared Bash rule in the introduction and foreground the expected failure, bounded retry, rollout result, or stored fields in each solution.
- **L830 and L857–859.** The original Docker context can resolve a daemon mismatch. A missing or changed node ID on that daemon needs its own recovery wording, especially when Setup stopped before recording the ID.
- **L816–824.** The single transfer card follows Task 4 and places its feedback immediately in a closed disclosure in the Markdown. It compares scan, admission, and runtime tools, but leaves Sealed Secrets, the seventh tool in L20, outside the assessment. A short repository-handling contrast would cover that part of the outcome.
