# Modern DevOps 1.6 fix-2 source repair (#2278)

This record repairs every negative of the Modern DevOps 1.6 source fix round 1 ([round record](2026-12-09-modern-devops-module-1.6-fix1-round-record.md), [PR #4620](https://github.com/kube-dojo/kube-dojo.github.io/pull/4620)): 7 claims and 1 premise in four classes. It also checks every other page statement of each class. It then answers editorials 1 and 2 of the repair PR. Fix round 2 re-verifies the repaired page and seed against the fix-round-1 verdicts as the prior set.

## Author

Claude Opus 5.5 (`claude-opus-5-5`, Anthropic) wrote this repair in dispatch task `turn-kd-41-md16fix2`. Every commit of the repair carries the trailer `X-Agent: claude/turn-kd-41-md16fix2`. The same model and family wrote the lesson, the seed and the fix-1 repair this repair starts from ([fix-1 repair record](2026-12-09-modern-devops-module-1.6-fix1-repair.md)). The fix-round-1 verifier was GPT-6.2 Sol (OpenAI), outside this family.

## Inputs

- Parent seed: `docs/citation-seeds/prerequisites-modern-devops-module-1.6-devsecops.json` at `76afd2b27`, SHA-256 `236c4e1c90fa245958643d4e722a7dfdade89c67e2ea8d37a6b6f5faa5bbb077`, 170 claims and 65 sources.
- Parent page: Git blob `e1f38a65c9efab9c2e223ce534cc80f164e1677c`, SHA-256 `d6380ff689d221eef38fbed5a9c2aa633e5996d38cf1aea20c2c23a38f52e876`, 922 lines.
- Prior verdicts: [fix-round-1 verdicts](2026-12-09-modern-devops-module-1.6-fix1-round-source-verdicts.json), SHA-256 `00c03592129f1a6fcd571a07a1f781218ddef44067ec45ed04a7bbfa2f93bb9b`; their `seed_digest` equals the parent seed's SHA-256.
- Claim proposals: the fix-1 repair's final claim proposals match the parent seed claim for claim (text, span, class, premises and candidate count). Each capture path was remapped by retrieval URI to the retained capture of fix round 1, so every existing upstream source keeps its snapshot digest. No existing source was recaptured; one new source was captured (below).

## Classes and dispositions

Line numbers are those of the final page. "Census" lists the other page statements of the same class and what happened to each.

| Class | Members | Disposition | Census |
| --- | --- | --- | --- |
| 1 Default RBAC grant stated unconditionally | `MD16-G009`, `MD16-G009.I3` | Line 258 now reads "Under the default RBAC policies, the account also has the permissions given by API discovery roles." New premise P9 quotes the RBAC page: "Default cluster role bindings authorize unauthenticated and authenticated users to read API information that is deemed safe to be publicly accessible." Premise P5 (default policies grant service accounts outside `kube-system` nothing beyond the API discovery roles) stays. | No other sentence says what an account "still has", "keeps" or "retains" from defaults or other bindings. Q4's "either binding is still super-user access inside its scope" (line 408) describes one binding's grant, and the Task 4 answer (line 820) states what a `cluster-admin` RoleBinding would grant. Both are unchanged. |
| 2 NetworkPolicy isolation lists omit the self-access exception | `MD16-C051` | Line 264 adds "The guide also notes that a pod cannot block access to itself." The guide's identifier list says "exception: a pod cannot block access to itself". | Each list of the only allowed connections now carries the exception: the diagram's ingress and egress nodes (lines 271–272, `MD16-C053`), the default-deny ingress text (line 279, `MD16-C054`) and the Task 4 answer's egress list (line 820, `MD16-C109`). The Task 4 hint, Q5, the Common Mistakes row and the risk map's NetworkPolicy node state no list of allowed connections. Editorial 1's E01 changes to the same statements are listed below. |
| 3 Fail-closed prose broader than the commands | `MD16-C087`, `MD16-C098`, `MD16-C103` | Tasks 1 and 3 read the namespace into a variable, return 1 if that read fails, and only then `grep` the stored text for the enforce label (lines 549–550, 710–711). Setup reads `kind version` into a variable the same way (lines 480–481). Task 2 returns 1 if its first `echo` fails (line 622). It runs `grep` without `-q`, because the grep manual says `-q` exits 0 on a selected line even if an error occurred. It stores grep's status: 0 ends the loop, 1 starts the next try, and any higher status returns 1 (lines 630–636). Its success `echo` is checked too (line 639). Line 448 now says what a check is in a task function and that no task check depends on a pipeline's status. It adds that Task 1 requires its apply to fail with a Pod Security rejection and that Task 2 repeats its Pod and ReplicaSet lookups up to twelve times. The Task 2 explanation (line 652) names each check, the match, no-match and grep-error outcomes, and the twelve-try return. The Task 3 explanation (line 724) lists its checks in order. `MD16-C093` and `MD16-C098` add the grep manual as a candidate, and `MD16-C103` adds the Bash and grep manuals. | Task 1's explanation (line 570, `MD16-C093`) lists its checks in order, with the namespace read apart from the label match. Task 4 (line 818, `MD16-C108`) is unchanged and true: every Task 4 command is followed by `|| return 1` or an `if` that returns 1, and each value it compares comes from a variable. The `printf` and `tr` name substitutions in Setup and Cleanup (lines 486 and 854) build a name; no prose claims them as a check. Editorial 1's E05 made the Setup and Cleanup cluster-name checks stop on a grep error (below). |
| 4 ReplicaSet ownership asserted from name and label | `MD16-C096`, `MD16-C097` | The simplest fix: the hint (line 588) says only that the verification looks for a ReplicaSet whose name is the Deployment name, a dash and a hash, with that hash as its `pod-template-hash` label. The success line (line 639) prints "a ReplicaSet in the Deployment name-and-hash format exists". No `ownerReferences` check was added. The Task 2 explanation (line 652) says the check reads names and labels only, so it shows that such a ReplicaSet exists, not which object created it. | The success criterion (line 909, `MD16-C113`) says a ReplicaSet named in the `[DEPLOYMENT-NAME]-[HASH]` format with a matching `pod-template-hash` label appears. The proof's Task 2 `expect_output` follows the new success line. Editorial 1's E02 found three more statements of this class (line 188 and two Task 2 messages); they are fixed below. Lines 194 and 372 describe what enforce checks and what to read, and infer nothing from a name or a label. |
| 5 A step that requires a command to fail accepts any failure (editorial 2's E03; class set by the lead) | Task 1 apply (`MD16-C092`, `MD16-C093`, `MD16-C113`, `MD16-C087`) | Task 1 keeps the apply's combined output in a variable, requires the apply to fail, then requires `grep -F 'violates PodSecurity'` on that output (lines 551–559). `grep` prints the matching error line. Any other status, including grep status 2, prints the output and returns 1. A new capture, the Pod Security admission source at Kubernetes v1.37.0 (the lab's node image), formats an enforce rejection as `"violates PodSecurity %q: %s"`. The explanation (line 570) links it and says only what the check tests, and the success criterion (line 908) requires that error. The capture is a candidate of `MD16-C087`, `MD16-C092`, `MD16-C093` and `MD16-C113`; `MD16-C087` also adds the Pod Security Admission page. The proof's Task 1 `expect_output` adds `violates PodSecurity`. | The page has no other step that requires a command to fail. The Setup cluster-name check (lines 490–493) and Cleanup's final check (lines 885–888) require grep status 1 exactly, and status 2 fails both (E05). The proof's expected-empty verifies for Task 1 and Task 2 accepted a failed lookup as empty (`test -z "$(…)"`). They now store the lookup and require its status before `test -z`. The Task 2 ReplicaSet verify reads the list into a variable before `grep`, so it no longer depends on a pipeline's status. |

Every new or changed sentence was checked against the lesson's commands and the captures before review. One count-like phrase in an earlier draft ("one more exception") was cut, because the guide states other conditions too.

## Editorials 1 and 2

GPT-6.2 Sol (OpenAI) scored head `c94070d6` ([editorial 1](2026-12-09-modern-devops-module-1.6-fix2-editorial-1.md), task `turn-kd-41-md16fix2-ed1`). The verdict was NEEDS_CHANGES: module 33/40 and lab 21/25, both at the floors, with 17 guidance claims approved, 6 NIT, 2 MATERIAL and five material findings. Gemini Neon was unavailable, so the lead ruled the editorial onto Sol. Its family (OpenAI) differs from the seed author's (Anthropic); it is also the source verifier's family. [Editorial 2](2026-12-09-modern-devops-module-1.6-fix2-editorial-2.md) (task `turn-kd-41-md16fix2-ed2`, head `f1290689`) found E01, E02, E04 and E05 resolved and E03 open. It met the floors (33/40, 21/25) with 18 guidance claims approved, 7 NIT and 0 MATERIAL. The lead granted one third, confirmation editorial on the final bytes after the E03 fix.

| Finding | Disposition |
| --- | --- |
| E01 NetworkPolicy isolation and the policy swap | Line 264 says the connections the rules allow in a direction are the union of what the applicable policies allow. It adds the guide's two-ended rule: the egress policy on the source pod and the ingress policy on the destination pod both need to allow a connection. The diagram's edges say "Lists Ingress", "Lists Egress" and "Lists neither", so a policy that lists both follows both edges. Line 279 says the example selects all pods in its namespace. The Task 4 answer (line 820) now says the swap would also remove the ingress isolation this policy gave, unless another NetworkPolicy that selects those pods has `Ingress` in its `policyTypes`. Its long sentence is split. Editorial 2: resolved. |
| E02 ReplicaSet and Pod attribution (`MD16-G008` MATERIAL) | Line 188 now advises reading "the namespace's ReplicaSets and events". Task 2's messages say "a pod labelled app=dso-insecure" (line 626) and "no ReplicaSet row matched the Deployment name-and-hash format" (line 646). Editorial 2: resolved, `MD16-G008` approved. |
| E03 Task 1 can pass for the wrong reason | First fix: before setting the label, Task 1 submits the same Pod as a server-side dry run (line 547), which must succeed. The `kubectl apply` reference says a server dry run submits the request without persisting the resource. `MD16-C089` and `MD16-C113` add that reference as a candidate. Editorial 2 kept E03 open, because an unrelated apply error still passed. Second fix: class 5 above. |
| E04 Transfer answer omits Kubescape at admission (`MD16-G023` MATERIAL) | The answer (line 832) adds Kubescape to the admission side, because its README also lists admission control with Validating Admission Policies. New premise P10 quotes that README row. Editorial 2: resolved, `MD16-G023` a NIT. |
| E05 Cleanup can report removal while the cluster remains | Setup (lines 490–493) and both Cleanup cluster-name checks (lines 865–871 and 885–888) store grep's status. Setup continues only on status 1 (no such cluster). Cleanup deletes on 0, returns 1 on a status above 1, and reports removal only when the final check returns 1. Editorial 2: resolved. |

The nits were not changed, except the ones the fixes above cover.

[Editorial 3](2026-12-09-modern-devops-module-1.6-fix2-editorial-3.md) (task `turn-kd-41-md16fix2-ed3`, head `9ffbc592`, the confirmation call on the final bytes) returned PASS. It scored the module 33/40 (every D at least 4) and the lab 21/25 (every L at least 4), found E03 resolved and raised no material finding. Guidance was 18 APPROVE, 7 NIT and 0 MATERIAL. Under the lead's ruling a NIT is a non-blocking note on an approved advice claim. The [fix-2 guidance record](2026-12-09-modern-devops-module-1.6-fix2-guidance-editorial.json) binds page digest `sha256:3f60c110…` and all 25 guidance IDs, with editorial 3 as evidence. Its nits are listed in the editorial record and were not applied, so the approved bytes stay unchanged.

## New capture

| URI | Snapshot digest |
| --- | --- |
| `https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0/staging/src/k8s.io/pod-security-admission/admission/admission.go` | `sha256:7d706b04a889b1fef95cda5eb763a11792f87fe9328dfeaaf2510d8505a63294` |

The 66 sources are the parent's 65 retained captures and Git objects plus this capture.

## Seed and packet

The final page has 947 lines, Git blob `2121cea6c610e6cb0b26215add2af8bc2ddcd7c7` and SHA-256 `3f60c1106db6aae0ce2c4c0b9761d7f4f3ba39ce18518c1928af3618b8d1d400`. `seed --parent-seed` ran with the pinned Fleet scanner (the seed keeps one redacted source). It produced 170 claims and 66 sources, with no claim added or removed. The seed has SHA-256 `0cf1a798515e5a64cdafef80598c4468093e85266a18cf3ca3186a7432832c63`, and every claim is a whole-line quote. Main's `packet` builder ran with `--prior-verdicts` set to the fix-round-1 verdicts. It wrote a scratch packet, SHA-256 `53e9296ed32130745c1e2635e96ac71c4297fcf7f73dd4f4ea03b595c8bf112a`, and exited 0 with no literal gap and no link gap. The seed needs no waiver.

| Lineage | Count |
| --- | ---: |
| Carried (prior SUPPORTED judgment, unchanged claim and context) | 104 |
| `touched` | 12 |
| `source_changed` | 9 |
| `affected` | 40 |
| `guidance_label_changed` | 5 |
| Re-verified in total | 66 |

The `touched` claims are `MD16-G008`, `MD16-G009`, `MD16-C051`, `MD16-C053`, `MD16-C054`, `MD16-C088`, `MD16-C096`, `MD16-C097`, `MD16-C102`, `MD16-C109`, `MD16-G023` and `MD16-C112`. The `source_changed` claims are `MD16-C001` and `MD16-C004` (they cite the page itself), and `MD16-C087`, `MD16-C089`, `MD16-C092`, `MD16-C093`, `MD16-C098`, `MD16-C103` and `MD16-C113` (new candidates; their text also changed). The census scope is `changed`, over lines 162–303 and 438–914. The builder's batch plan has 6 batches of at most 12 claims, in seed order. Batch 1 holds `MD16-C001`, `MD16-C004`, `MD16-C037`–`MD16-C039`, `MD16-C144`, `MD16-C040`, `MD16-C041`, `MD16-C141`, `MD16-G008`, `MD16-G007` and `MD16-C042`, and the census of the changed ranges. The record PR of fix round 2 lists the batches as run.

## Exercise and lab proof

The proof `scripts/labs/proofs/md-1.6-devsecops.json` binds the new page digest under main's `lab_proof.py check`. Its six required blocks keep 5, 2, 2, 2, 2 and 2 statements. The Task 1 `expect_output` adds `violates PodSecurity`, and the Task 2 `expect_output` is the new success line. The Task 1 and Task 2 expected-empty verifies store the lookup and require its status; the Task 2 ReplicaSet verify reads the list into a variable before `grep`. The PR body links the hosted "Lab proofs on kind" run of the final head with its conclusion.

Each changed fail-closed block was also run in a fresh non-interactive Bash with stub `docker`, `kind`, `kubectl` and `sleep` commands. Each run broke one response. The same inputs were run on the fix-1 page's blocks:

| Block | Broken input | Result on this page | Same input on the fix-1 page |
| --- | --- | --- | --- |
| Setup | `kind version` prints `kind v0.33.0 …` and exits 1 | status 1 before the kubectl client check | grep matched; the client check ran |
| Setup | the cluster-name `grep` exits 2 | status 1 before `kind create cluster` | treated as a free name; created the cluster, status 0 |
| Task 1 | the server-side dry run fails | status 1 before the label is set | no dry run; printed `no privileged pod stored`, status 0 |
| Task 1 | the apply fails with an unrelated error (`error: unexpected EOF`) | status 1, output printed, `the apply failed without a Pod Security rejection` | printed `no privileged pod stored`, status 0 |
| Task 1 | the namespace read prints the enforce label line and exits 1 | status 1, no success line | printed `no privileged pod stored`, status 0 |
| Task 2 | `grep` exits 2 | status 1 after one lookup, `grep could not search the ReplicaSet list` | treated as no match; status 1 after 12 lookups |
| Task 2 | standard output is closed, so the first status `echo` fails | status 1, no lookup | status 0 after the lookups |
| Task 3 | the namespace read prints the enforce label line and exits 1 | status 1, no success line | printed `stored pod/...`, status 0 |
| Cleanup | the cluster is listed and its `grep` exits 2 | status 1, no delete, workspace kept | skipped the delete, removed the workspace, printed `Lab cluster and workspace removed`, status 0 |
| Proof verify (Tasks 1 and 2) | the expected-empty lookup fails | exit 1 | old `test -z "$(…)"` form exited 0 |

Positive controls passed on this page. A full stub Setup printed `Setup complete`. Task 1 printed the stub's `violates PodSecurity` error line and its success line, and Tasks 2 and 3 printed their success lines, each with status 0. Cleanup deleted the listed cluster and removed the workspace. A Task 2 run with no matching row returned 1 after 12 lookups.

## English lines changed

By `git diff -U0` against the parent page, these lines of the new page are added or changed: 188, 258, 264, 271–273, 279, 448, 476, 480–481, 490–493, 514, 532, 547, 549–551, 555–559, 570, 588, 596, 622, 626, 630–636, 639, 646, 652, 678, 710–711, 724, 820, 832, 844, 865–871, 885–888 and 908–909.
