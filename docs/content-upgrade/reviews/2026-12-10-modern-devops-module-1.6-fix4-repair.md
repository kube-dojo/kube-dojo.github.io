# Modern DevOps 1.6 fix-4 source repair (#2278)

This record repairs every negative of the Modern DevOps 1.6 full source round after fix 3 ([round record](2026-12-10-modern-devops-module-1.6-fix3-round-record.md), [PR #4641](https://github.com/kube-dojo/kube-dojo.github.io/pull/4641)): 5 claims and 1 premise in five classes. It also checks every other page statement and seed entry of each class. That round's verdict set is complete and holds no verdict flip, so it parents fix round 4: the new seed declares the round's seed as its parent, unchanged claims carry their verdicts, and only touched, affected and source-changed claims go back to the verifier.

## Author

Claude Opus 5.5 (`claude-opus-5-5`, Anthropic) wrote this repair in dispatch task `turn-kd-42-md16fix4`. Every commit of the repair carries the trailer `X-Agent: claude/turn-kd-42-md16fix4`. The same model and family wrote the lesson, the seed and the earlier repairs ([fix-3 repair record](2026-12-10-modern-devops-module-1.6-fix3-repair.md)). The verifier of every earlier round was GPT-6.2 Sol (OpenAI), outside this family.

## Inputs

- Parent seed: `docs/citation-seeds/prerequisites-modern-devops-module-1.6-devsecops.json` at `5ab245e0`, SHA-256 `4082e82036c9969c7fa0ea560ee6a52f13b4a6d98f4a599553ff5f28b50dd5e6`, 170 claims and 79 sources. It equals the `seed_digest` of the parent verdict set, [the fix-3 round verdicts](2026-12-10-modern-devops-module-1.6-fix3-round-source-verdicts.json).
- Previous page: Git blob `b3f17e4b91380eb68b1ceb2f87cc439fde6ae242`, SHA-256 `9632df817f72ae27dc7b89475a0f4101c8f62d7e924011c2eab3eab038ab2842`, 935 lines.
- Claim proposals: the fix-3 repair's final claim proposals. Each capture path was remapped to the retained capture with the same URI and snapshot digest, so every existing upstream source keeps its digest. No existing source was recaptured. A field-by-field comparison of the new seed with the parent shows changes only in the claims named below.
- New seed: `parent` is the seed above, 170 claims and 81 sources. Main's builder built the scratch packet from it, with the parent verdict set as its prior set, with exit 0 and no coverage gap. It carries 139 claims and re-verifies 31: 17 touched, 12 affected, 1 source changed (`MD16-C107`) and 1 prior disputed (`MD16-C102`). The census scope is the changed ranges, lines 103–161, 341–365 and 577–658. The 31 claims fill 3 batches (12, 12 and 7), and batch 1 holds the census of those ranges.

## Classes and dispositions

Line numbers are those of the final page. "Census" lists the other page statements or seed entries of the same class and what happened to each.

| Class | Members | Disposition | Census |
| --- | --- | --- | --- |
| 1 Premise quoted without its qualifier | `MD16-G005` (line 86), `MD16-G005.P3` | Seed only. P3 now reads "At Build L1, provenance is trivial to bypass or forge." Because the advice says the levels say how hard provenance is to forge, two premises are added with their levels: P4 (Build L2, an explicit "attack", though this may be easy to perform) and P5 (Build L3, beyond the capabilities of most adversaries). All three restate the Build L1, L2 and L3 summaries of the captured SLSA v1.1 levels page. | Every one of the parent seed's 116 declared premises was located in its claim's candidates and compared with its source line and heading. A premise is a member when the source scopes the quoted words to a level, mode, default, phase or other condition that the premise drops. Members, restated with that qualifier: `MD16-G006.P1` (Build L3); "Policy violations will cause the pod to be rejected." in `G001.P2`, `G008.P2`, `G011.P4`, `G018.P5` and `G020.P1` (enforce mode); "Privileged Pods disable most security mechanisms and must be disallowed." in `G001.P5`, `G008.P6`, `G011.P2` and `G018.P7`, and "HostPath volumes must be forbidden." in `G011.P3` (Baseline controls); "Insufficient quota" in `G008.P5` and `G021.P2` (a factor that can make a Deployment get stuck); the NetworkPolicy existing-connection premise in `G010.P2`, `G016.P2` and `G025.P1` (when the set of policies that applies to an existing connection changes); `G010.P4` and `G025.P3` (the namespaced `GET` path); `G010.P5` and `G025.P4` (when you use kubectl); `G002.P2` and `G018.P6` (by adopting a Shift Left mindset for software development); `G014.P1` and `G018.P2` (a Secret manifest with base64 data); `G019.P5` (narrowed to the manual's rule for a removal that happens: "When unset removes a variable, the variable is also removed from the environment passed to subsequent commands."); `G022.P1` (by default), `G022.P3` (the Pending phase) and `G022.P4` (an image name with tag and digest). Not members: premises that drop only a subject the advice names (Falco, Trivy, Gatekeeper, Kubescape, Kyverno, SealedSecret, `cluster-admin`, the DevSecOps goal), whose source lines carry no level, version or condition, and every premise already stated whole. |
| 2 Level stated broader than the standard | `MD16-C031` (lines 115–118) | Page: line 117 now ends "Baseline disallows a `true` value in that field." The sentence before it already says the field must be undefined or false. | Every Pod Security level statement on the page was compared with the Pod Security Standards rows. Member: the decision-map node at line 357 said "Baseline forbids privileged and HostPath. Enforce rejects a non-exempt Pod."; it now says "Baseline forbids privileged containers and HostPath volumes. A namespace that enforces baseline rejects such a Pod unless it is exempt." (inside `MD16-G011`, which class 1 already reopens; the diagram is corrected, not removed). Checked and accurate: lines 29, 109–111, 120–127, 154–158, 373, 392, 571 and 725. |
| 3 Timing broader than the code | `MD16-C098` (line 653) | Page: the sentence now says the function makes up to twelve tries, and that after a try with no match, except the twelfth, it runs `sleep 5` before the next try, and a failed `sleep` returns 1. "Five seconds apart" is gone. | Every timing, retry and interval statement in Setup, the tasks and Cleanup was compared with the code. The only other timing prose is line 725 ("fails when the 180-second timeout ends the watch first"), which matches `--timeout=180s`. Setup's `--wait 180s` and the advice at lines 727 and 839 state no interval. |
| 4 Runtime capability of the pinned image assumed without evidence | `MD16-C102` (lines 678–722) | Proof now, seed after the merge. No captured source ties the pinned digest to its contents. The only evidence at that digest is execution, so the lab proof's Task 3 block gains two verifications that read PID 1 of the running `dso-secure` container: its `/proc/1/cmdline` must be `sleep 3600`, and its `/proc/1/status` must show `Name: sleep` and `Uid: 1000`. A `lab_run` claim needs the main-push run of the merged bytes, and an external claim cannot carry a `lab_run` candidate. So after this repair merges, the fix-round seed splits `MD16-C102` into the external code before and after line 704 and a `lab_run` state claim on line 704 (`command: ["sleep", "3600"]`) bound to those two verifications. Until then this seed keeps `MD16-C102` unchanged. | Every claim that relies on a binary, shell or user inside a pinned image: the worked manifest `MD16-C034` (lines 131–151), the Task 1 Pod `MD16-C092` and the Task 2 Deployment `MD16-C097` set the same command but the page never runs them (Task 1's Pod is rejected after a server-side dry run, which starts no container; Task 2 stores no Pod), so none claims the command runs. The success criterion `MD16-C113` asks the learner to confirm the rollout finishes. Setup's node image (`MD16-C088`) cites the captured kind v0.33.0 release page. |
| 5 Manifest field with no captured reference | `MD16-C107` (lines 750–816) | Seed only. Two new captures, added as candidates: the [ServiceAccount API reference](https://kubernetes.io/docs/reference/kubernetes-api/authentication-resources/service-account-v1/), which gives `apiVersion: v1` for `ServiceAccount`, and [Configure Service Accounts for Pods](https://kubernetes.io/docs/tasks/configure-pod-container/configure-service-account/), which shows a standalone `apiVersion: v1`, `kind: ServiceAccount` manifest. | Every `apiVersion` and `kind` pair in the page's manifests was matched against its claim's candidates (a capture showing both within six lines). Pod `v1` (`MD16-C034`, `MD16-C092`), Role and RoleBinding `rbac.authorization.k8s.io/v1` (`MD16-C049`, `MD16-C107`), NetworkPolicy `networking.k8s.io/v1` (`MD16-C054`, `MD16-C107`) and Deployment `apps/v1` (`MD16-C097`, `MD16-C102`) each have one. The ServiceAccount pair in `MD16-C107` was the only gap. |

The repair writes no new advice and no new exercise step. The #4621 editorial nits stay deferred, because they would reopen claims.

## New sources

| Source | Final URL | Snapshot digest | Claim |
| --- | --- | --- | --- |
| [ServiceAccount API reference](https://kubernetes.io/docs/reference/kubernetes-api/authentication-resources/service-account-v1/) | `https://kubernetes.io/docs/reference/kubernetes-api/core/service-account-v1/` | `sha256:7d87a3e177e2940356525e4fdb1a02e8425b76ecc440f76b5fe690fdf17f3476` | `MD16-C107` |
| [Configure Service Accounts for Pods](https://kubernetes.io/docs/tasks/configure-pod-container/configure-service-account/) | same as requested | `sha256:3d29e6ae72bbaf9e78245f8a743736bd8b8915a72d8f9a66583e0dfe2e32fcd0` | `MD16-C107` |

Both were captured with main's builder (HTTP 200, not truncated). The seed scan with the pinned scanner found nothing to redact in either.

## Lab proof

The proof `scripts/labs/proofs/md-1.6-devsecops.json` binds the new page digest. Block 4 (Task 3) keeps its two verifications and gains two more:

```bash
set -o pipefail && lp_cmd=$(dso_kubectl exec deployment/dso-secure -n dso-restricted -- cat /proc/1/cmdline | tr '\0' ' ') && test "$lp_cmd" = 'sleep 3600 '
lp_status=$(dso_kubectl exec deployment/dso-secure -n dso-restricted -- cat /proc/1/status) && grep -Eq '^Name:[[:space:]]+sleep$' <<<"$lp_status" && grep -Eq '^Uid:[[:space:]]+1000[[:space:]]+1000[[:space:]]' <<<"$lp_status"
```

Each verification runs in its own subshell of the lab shell, so `set -o pipefail` there reaches only that check. Setup's server-version verification, the proof's only other check that pipes `kubectl` into another command, now sets it as well: `set -o pipefail && dso_kubectl version | grep -Fx "Server Version: v1.37.0"`.

Before the hosted run, the three commands were executed with a stubbed `dso_kubectl`. All exit 0 when the stub prints the expected output. The PID 1 checks exit 1 when the command line differs, when the UID is 0, and when `kubectl` fails. All three exit 1 when `kubectl` prints the expected output and then exits 1. `lab_proof.py check` binds the proof to the page, and `scripts/check_site_health.py` reports 0 errors on these bytes.

The hosted "Lab proofs on kind" run on the repair's first head (`2d556c5f`, [run 48463723075](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48463723075)) ran this page's proof with result PASS: 6 of 6 blocks, 15 of 15 statements, and block 4 verifications 3 and 4 (the PID 1 checks, before `pipefail` was added) exited 0 on a real kind cluster at the pinned image digest. That job failed on another page's proof (CKA 1.1, block 12), which this PR does not touch. That run is evidence for the first head's proof only; the final head's proof has its own "Lab proofs on kind" check on the PR, and this record states no result for it.

## Editorial

GPT-6.2 Sol (OpenAI), the seat the brief sets, outside the seed author's family (Anthropic) and also the source verifier's family. [Editorial 1](2026-12-10-modern-devops-module-1.6-fix4-editorial-1.md) (task `turn-kd-42-md16fix4-ed1`, first head `2d556c5f`) passed: module 33/40, lab 21/25, 17 APPROVE, 7 NIT, 0 MATERIAL. Review round 1 then changed line 357, a material finding, so the brief's second and last editorial ran on the final page bytes: [editorial 2](2026-12-10-modern-devops-module-1.6-fix4-editorial-2.md) (task `turn-kd-42-md16fix4-ed2`, head `52a9bc77`, page SHA-256 `7e0a77498e1aea00ea9e0534500c9e2e1e65288c055c384a6c3a5dd8acd623ee`) passed with the same scores, every dimension at least 4, and no material finding. The [guidance editorial record](2026-12-10-modern-devops-module-1.6-fix4-guidance-editorial.json) binds that page digest and lists all 24 advice claims (NIT rows count as approved under the lead's ruling); `source_acceptance._editorial_approvals` accepts it for the seed's 24 advice IDs. The non-material nits were not applied, because any page edit would reopen claims.

## Review round 1

GPT-6.2 Sol (OpenAI), task `turn-kd-42-md16fix4-rv1`, at `2d556c5f`: CHANGES_REQUESTED with three P2 findings, all accepted.

| Finding | Disposition | Census |
| --- | --- | --- |
| The PID 1 command-line check piped `kubectl` into `tr` without `pipefail`, so an exec that printed the bytes and then failed passed. | `set -o pipefail` added; a stub case for print-then-fail now exits 1. | Every proof verification was checked for a pipeline: Setup's `kubectl version \| grep` was the only other one and gets the same fix. The status check assigns `kubectl`'s own output, with no pipeline. |
| The decision-map node said enforce rejects a non-exempt Pod without the violation condition; a namespace enforcing `privileged` admits that Pod. | Line 357 now says a namespace that enforces baseline rejects such a Pod unless it is exempt. | Every rejection statement on the page was read in context: lines 29 and 434 state the enforced level and the violation; lines 182 and 392 answer questions that set the enforced level and the violating field; lines 170, 448, 571 and 579 describe the mode or the lab's own check. |
| `MD16-G019.P5` still said each optionless `unset` name refers to a variable; the manual says a function of that name is removed when no variable has it. | Restated with the existing, not read-only variable condition; round 2 found that wording still too broad (below). | The other 30 restated premises were reread against their source lines for a condition the restatement drops; none was found. |

## English lines changed

Lines 117, 357 and 653. The Ukrainian lane owns any mirror.

## Review round 2

GPT-6.2 Sol (OpenAI), task `turn-kd-42-md16fix4-rv2`, at `8fcfbdf7`: CHANGES_REQUESTED with one P2 finding. It confirmed F1 and F2 of round 1 fixed (13 stub cases of its own) and contested F3: an optionless `unset` of a variable with the nameref attribute removes the referenced variable, so "unset removes that variable" was still broader than the manual.

| Finding | Disposition | Census |
| --- | --- | --- |
| `MD16-G019.P5` dropped the nameref qualifier. | The premise no longer states when `unset` removes a variable. It now states only the manual's rule for a removal that happens: "When unset removes a variable, the variable is also removed from the environment passed to subsequent commands." (the Bash manual: "When variables or functions are removed, they are also removed from the environment passed to subsequent commands."). That is the fact the advice at line 511 relies on: unsetting `DOCKER_HOST` and `DOCKER_CONTEXT` keeps them from the Docker commands that follow. | `MD16-G019.P5` was the only premise about `unset`; no other premise restates the Bash manual's option rules. The other restated premises were reread for a rule whose exceptions the source lists in the same entry; none states such a rule. |

## Review round 3

GPT-6.2 Sol (OpenAI), task `turn-kd-42-md16fix4-rv3`, at `33052653`: CHANGES_REQUESTED with one P2 finding. It confirmed round 2's F3 resolved, both editorial records reproducing their sealed hashes, and the guidance record covering all 24 advice IDs.

| Finding | Disposition | Census |
| --- | --- | --- |
| The lab-proof section said the proof at the final head "is proven by that head's own run", while that run was still pending. | The sentence now says the first head's run is evidence for the first head's proof only, and that the record states no result for the final head's own check. | Every statement in this record about a run, a check or an editorial was compared with its artifact: the first head's lab result, the stub cases, `lab_proof.py check`, the site-health result on the final page bytes, the scratch packet counts and the two editorial results. No other statement reports a result its artifact does not show. |

