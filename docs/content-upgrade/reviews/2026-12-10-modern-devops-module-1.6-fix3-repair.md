# Modern DevOps 1.6 fix-3 source repair (#2278)

This record repairs every negative of the Modern DevOps 1.6 source fix round 2 ([round record](2026-12-09-modern-devops-module-1.6-fix2-round-record.md), [PR #4630](https://github.com/kube-dojo/kube-dojo.github.io/pull/4630)): 5 claims and 2 premises in four classes. It also checks every other page statement of each class. Fix round 2 refused with an unadjudicated verdict flip on `MD16-G010`, so its verdicts cannot parent a fix round. The next round is a full round: the seed has no parent, nothing carries, every claim is verified, and batch 1 owns the whole-page omission census.

## Author

Claude Opus 5.5 (`claude-opus-5-5`, Anthropic) wrote this repair in dispatch task `turn-kd-41-md16fix3b`. Every commit of the repair carries the trailer `X-Agent: claude/turn-kd-41-md16fix3b`. The same model and family wrote the lesson, the seed and the earlier repairs ([fix-2 repair record](2026-12-09-modern-devops-module-1.6-fix2-repair.md)). The fix-round-2 verifier was GPT-6.2 Sol (OpenAI), outside this family.

## Inputs

- Previous seed: `docs/citation-seeds/prerequisites-modern-devops-module-1.6-devsecops.json` at `5315fc25`, SHA-256 `5609aea2985dc90fbcdeba17c6d0aca23d838428551825ea88ee2a60bd7ea86d`, 170 claims and 66 sources.
- Previous page: Git blob `ef673bdaa5281c7d2152bdb3256da0880ea7637d`, SHA-256 `c2e0cc5ded06de6a2d51f2e948d3a6518944eaa3ccbec396064928d8dbfd9287`, 935 lines.
- Claim proposals: the fix-2 repair's final claim proposals. Each capture path was remapped to the retained capture of fix round 2, so every existing upstream source keeps its snapshot digest. No existing source was recaptured. A field-by-field comparison of the new seed with the previous seed shows changes only in the claims named below, plus `MD16-C004`, whose internal candidates (the sibling Modern DevOps pages) now resolve to the blobs on `main` after the Modern DevOps 1.3 and 1.4 repairs landed.
- New seed: no `parent`, page commit `de68325d66c002a49a807aa1548e658cd2a9f16f`, SHA-256 `4082e82036c9969c7fa0ea560ee6a52f13b4a6d98f4a599553ff5f28b50dd5e6`, 170 claims and 79 sources. Main's builder built the scratch packet from it with exit 0 and no coverage gap: 170 claims in 15 batches (fourteen of 12 claims and one of 2).

## Classes and dispositions

Line numbers are those of the final page. "Census" lists the other page statements of the same class and what happened to each.

| Class | Members | Disposition | Census |
| --- | --- | --- | --- |
| 1 Advice premise with no stating candidate (the verdict flip) | `MD16-G010`, `MD16-G010.I1` | Seed only. `MD16-G010` (line 302) adds three candidates: the `kubectl get` reference (already captured), [API concepts](https://kubernetes.io/docs/reference/using-api/api-concepts/) and [Objects in Kubernetes](https://kubernetes.io/docs/concepts/overview/working-with-objects/). New author premises: P3 "Kubernetes objects are persistent entities in the Kubernetes system."; P4 "return the instance of the resource type with NAME in NAMESPACE" (the namespaced `GET .../NAME` path); P5 "the CLI makes the necessary Kubernetes API calls for you"; P6 "Display one or many resources." (`kubectl get`). | `MD16-G025` (line 418, "read the object back instead") rests on the same read-back premise and had only the network policies candidate: it gains the same three candidates and premises (P2–P5). The factual read-back claims `MD16-C093` (line 571), `MD16-C103` (line 725) and `MD16-C108` (line 819) already had the `kubectl get` reference; `MD16-C113` (lines 896–901) did not, and gains it (review round 1, F2). Each of the four also gains API concepts. No other advice claim says what a read shows. Every other advice claim's implied premises were listed against its candidates; none lacked a stating candidate. |
| 2 Pod Security rule or default outside the candidates | `MD16-G008`, `MD16-G008.I1`, `MD16-C113` | Seed only. `MD16-G008` (line 188) adds the Pod Security Standards page and premise P6 "Privileged Pods disable most security mechanisms and must be disallowed." (the Baseline "Privileged Containers" control). `MD16-C113` (the dry run before the label succeeds) adds the documented default and its source at the lab's node image, Kubernetes v1.37.0: the [admission controller configuration task](https://kubernetes.io/docs/tasks/configure-pod-container/enforce-standards-admission-controller/) ("Defaults applied when a mode label is not set", `"privileged" (default)`); the PodSecurity [plugin](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0/plugin/pkg/admission/security/podsecurity/admission.go), [loader](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0/staging/src/k8s.io/pod-security-admission/admission/api/load/load.go) ("no config provided, return default") and [defaults](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0/staging/src/k8s.io/pod-security-admission/admission/api/v1/defaults.go) (`obj.Enforce = string(api.LevelPrivileged)`); and the kind v0.33.0 [kubeadm template](https://raw.githubusercontent.com/kubernetes-sigs/kind/v0.33.0/pkg/cluster/internal/kubeadm/config.go), whose API server arguments for this version are `runtime-config` and, with feature gates, `feature-gates`. `MD16-C113` already had the Pod Security Standards page. | Every claim that names a level, mode, label or exemption was listed with its candidates. Each that states a Pod Security rule has the Pod Security Standards page, and each that states admission behaviour has the Pod Security Admission page, except: `MD16-C037` (lines 164–166) names the three levels only as label values, which the Pod Security Admission page lists; `MD16-C011`, `MD16-C016`, `MD16-C027`, `MD16-C030` and `MD16-C061` use "enforce" for policy engines or the deploy phase, not Pod Security admission; `MD16-C088`, `MD16-C091`, `MD16-C104`, `MD16-C107`, `MD16-C110` and `MD16-C111` only name the `dso-baseline` or `dso-restricted` namespace or the restricted Deployment. The no-exemption condition of the lab's rejections rests on the Pod Security Admission page ("Exemptions must be explicitly enumerated") plus the default configuration above, both candidates of `MD16-C113`. |
| 3 Fail-closed prose broader than the commands | `MD16-C087` | Page, one sentence (line 448). It now reads: "If `kind get clusters` fails, Setup returns 1 and keeps its new workspace directory and `DSO_DIR`, `DSO_CLUSTER` and `DSO_CONFIG`. If that list succeeds but the name is in use or `grep` cannot search it, Setup removes its new, empty workspace directory and, once that succeeds, clears `DSO_DIR`, `DSO_CLUSTER` and `DSO_CONFIG`, so Setup can run again." The next sentence is unchanged: when a new Setup run reports `Use Cleanup before repeating Setup.`, run Cleanup first. `MD16-C087` also gains the grep manual (already captured), which states the exit statuses the sentence's `grep` paths rely on (review round 1, F1). | Every sentence that says what Setup, a task or Cleanup does on failure was checked against the code: line 448 (the other sentences), the Task 1 instruction (line 515) and explanation (line 571), the Task 2 explanation (line 653), the Task 3 explanation (line 725, class 4 below), the Task 4 explanation (line 819), the Setup advice (line 511) and the Cleanup advice (line 839). Each states what the code does; none changed. The restart paths of line 448 were proved by execution (below). |
| 4 Exit status claimed without a source | `MD16-C103` | Seed only. Line 725 says `rollout status` fails when the 180-second timeout ends the watch first. `MD16-C103` adds the kubectl v1.37.3 sources, the client version Setup checks: [rollout_status.go](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.3/staging/src/k8s.io/kubectl/pkg/cmd/rollout/rollout_status.go) (the watch runs under `ContextWithOptionalTimeout(..., o.Timeout)`, returns its error, and the command calls `cmdutil.CheckErr(o.Run())`); [until.go](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.3/staging/src/k8s.io/client-go/tools/watch/until.go) (`case <-ctx.Done():` returns `wait.ErrorInterrupted(nil)`); [error.go](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.3/staging/src/k8s.io/apimachinery/pkg/util/wait/error.go) (`ErrorInterrupted` returns an error value); and [helpers.go](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.3/staging/src/k8s.io/kubectl/pkg/cmd/util/helpers.go) ("CheckErr prints a user friendly error to STDERR and exits with a non-zero exit code."). | Every sentence that states a tool's exit status was listed. The KubeLinter line (316) quotes its README. The `grep` statuses (lines 448, 571, 653) rest on the grep manual. "The apply must fail" (line 571, `MD16-C093`) and "the apply after the label fails" (line 896, `MD16-C113`) rest on the admission rejection; each adds `helpers.go` for kubectl's non-zero exit on an error. |

`MD16-G007`, the admission diagram (lines 191–198), is now a factual claim with its five candidates, as fix round 2's verifier judged it. Its premises were dropped with the class.

## New sources

Thirteen sources were captured with main's builder; each is a candidate of the claims named above or in the review sections below.

| Source | Snapshot digest |
| --- | --- |
| [API concepts](https://kubernetes.io/docs/reference/using-api/api-concepts/) | `sha256:9b1ffa408daa1a7fc269a8c1725b0e12a31a941b4306f2daa130f3b6484e4ba2` |
| [Objects in Kubernetes](https://kubernetes.io/docs/concepts/overview/working-with-objects/) | `sha256:133fb9006565cb2b608bbca1f42c759a8ceb35989ef8d44cc416e9a14271ec13` |
| [Enforce Pod Security Standards by configuring the built-in admission controller](https://kubernetes.io/docs/tasks/configure-pod-container/enforce-standards-admission-controller/) | `sha256:98a16f34814e67f5d0eafba0c5959e5507ffabcf47be51d66a398f016e9ae439` |
| [PodSecurity plugin, v1.37.0](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0/plugin/pkg/admission/security/podsecurity/admission.go) | `sha256:a1a783366edefdc811ce2b1dc60374c939db919c40dc68bdfafd90acd4477957` |
| [Pod Security configuration loader, v1.37.0](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0/staging/src/k8s.io/pod-security-admission/admission/api/load/load.go) | `sha256:a6c954477441523c4117a0ed51a82a9eeda5887dd6fe07f155dd1578d31bdbd9` |
| [Pod Security configuration defaults, v1.37.0](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0/staging/src/k8s.io/pod-security-admission/admission/api/v1/defaults.go) | `sha256:adf9bb7b45475c09b4346222b68d3a4796c530c1a38f685057235370742087d2` |
| [kind v0.33.0 kubeadm configuration template](https://raw.githubusercontent.com/kubernetes-sigs/kind/v0.33.0/pkg/cluster/internal/kubeadm/config.go) | `sha256:9668a9d32730aad44c2d433afff3992917c2bd9765588f4b6c68adeeeea7bacf` |
| [kubectl rollout status, v1.37.3](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.3/staging/src/k8s.io/kubectl/pkg/cmd/rollout/rollout_status.go) | `sha256:a9de1a6af02d01081dd264a6ce7a477d233990ed7ae3fa587a25fb5d9d7704d9` |
| [client-go watch until, v1.37.3](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.3/staging/src/k8s.io/client-go/tools/watch/until.go) | `sha256:d333a359d361b03864cd36476e3d291d887346b906085ec133176ea0bd3e9ef1` |
| [apimachinery wait errors, v1.37.3](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.3/staging/src/k8s.io/apimachinery/pkg/util/wait/error.go) | `sha256:c6b5000d2ec74c5b3b8f519bb20065c1f9e5b46826d00407271642f201707c9a` |
| [kubectl command helpers, v1.37.3](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.3/staging/src/k8s.io/kubectl/pkg/cmd/util/helpers.go) | `sha256:db1c65a6b68c5d01b8274cf64b14389a5e745aaa87d875952d7b37fef974c935` |
| [sleep(1) manual](https://man7.org/linux/man-pages/man1/sleep.1.html) (review round 4) | `sha256:a60601eb80ec224f50435393e6d7dfb2414c2365ef2684d14d44bf5636e158b3` |
| [cat(1) manual](https://man7.org/linux/man-pages/man1/cat.1.html) (review round 4) | `sha256:0c39536ae26301ca148e735cdde371c8933348cfa1923cc75e2dfbf4d31a8d27` |

The seed's one redacted source, the Docker `system info` reference, was re-derived with the pinned TruffleHog 3.99.0, checked against the Fleet workflow's archive digest.

## Restart proof by execution

The repaired sentence was proved by running the page's six exercise blocks in a fresh non-interactive Bash with stateful stub `docker`, `kind` and `kubectl` commands. State lives in files, so command substitutions keep it. Each case fails one step once and then follows the page's documented recovery to the end: Setup, Tasks 1–4 and Cleanup. All 37 cases ended with every block at status 0, the cluster gone and no lab workspace left. The two cases the sentence describes:

| Failing step | State after the failed Setup | Documented recovery | Result |
| --- | --- | --- | --- |
| `kind get clusters` exits 1 | workspace kept, variables set | Setup refuses (`Use Cleanup before repeating Setup.`), Cleanup, Setup | pass |
| `kind get clusters` lists the new cluster name | workspace removed, variables cleared | Setup | pass |

The other 35 cases are the fix-2 restart matrix ([fix-2 repair record](2026-12-09-modern-devops-module-1.6-fix2-repair.md#restart-matrix)), rerun on these bytes. `scripts/check_site_health.py` reported 0 errors on the final page.

## Editorial

GPT-6.2 Sol (OpenAI) scored the final page bytes at head `55b3cb2f` ([editorial 1](2026-12-10-modern-devops-module-1.6-fix3-editorial-1.md), task `turn-kd-41-md16fix3b-ed1`). The verdict was PASS: module 33/40 and lab 21/25, every dimension at least 4, with 17 advice claims approved, 7 NIT and 0 MATERIAL, and no material finding. It checked the line-448 sentence against Setup and Cleanup and found the two paths match the code. Its family differs from the seed author's (Anthropic); it is also the source verifier's family. The [guidance editorial record](2026-12-10-modern-devops-module-1.6-fix3-guidance-editorial.json) binds page digest `sha256:9632df81…` and lists all 24 advice claims (NIT rows count as approved under the lead's ruling). The three other non-material nits were not applied, so the page stays at the reviewed bytes.

## Review round 1

GPT-6.2 Sol (OpenAI), the resolver's pick, reviewed head `0d4389bc` (task `turn-kd-41-md16fix3b-rv1`): CHANGES_REQUESTED with two P2 findings, `SECURITY_VERDICT: PASS`.

| Finding | Disposition |
| --- | --- |
| F1 `MD16-C087` lacks the grep manual as a candidate, so its `grep` exit statuses cannot be cited | Fixed: the already captured grep manual is a candidate of `MD16-C087`. |
| F2 The record said `MD16-C113` already had the `kubectl get` reference and gained the Pod Security Standards page; the reverse is true | Fixed: `MD16-C113` gains the `kubectl get` reference, and the class 1 and class 2 rows now say which candidates it had and which it gained. |

Both findings are one class: a claim names a command or tool whose reference is not among its own candidates. A census matched each claim's text against the references of the commands it names (`grep`, `kind`, `rmdir`, `mktemp`, `rm`, Bash, `kubectl get`, `apply`, `label` and `rollout status`, `docker info`, `ps` and `context`, `tr`, JSONPath). Besides F1 and F2 it found `MD16-C093` (line 571) and `MD16-C103` (line 725), which describe the label command without the `kubectl label` reference; each gains that capture. The other hits only use the word "unset" for a field or name Bash as a lab tool (`MD16-C032`, `MD16-C072`, `MD16-C073`, `MD16-C086`). The rebuilt seed differs from the seed reviewed in round 1 only in these four claims' candidates and its page commit, and main's builder built its packet with exit 0 and no gap.

## Review round 2

GPT-6.2 Sol reviewed head `46ea20f8` (task `turn-kd-41-md16fix3b-rv2`): F1 and F2 resolved, CHANGES_REQUESTED with one P2 finding, `SECURITY_VERDICT: PASS`.

| Finding | Disposition |
| --- | --- |
| F3 `MD16-C098` (line 653), `MD16-C103` (line 725) and `MD16-C108` (line 819) describe the apply step without the `kubectl apply` reference | Fixed: each gains the already captured `kubectl apply` reference. |

F3 is a member of round 1's class. The round-1 census matched literal command names (`kubectl apply`), but the explanations name steps in prose ("the apply", "the namespace read", "the Pod lookup", "the label command", "the rollout watch"). The census was rerun over every external claim with those step words as well: apply, dry run, read, lookup, stored, events, label, rollout, delete, `grep`, the cluster list, workspace removal, `mktemp`, namespace creation, JSONPath, the Docker daemon and the node identity. In the exercise (lines 438–902) it found, besides F3:

| Claim | Step it describes | Added candidate |
| --- | --- | --- |
| `MD16-C085` (444) | the NetworkPolicy manifest "is applied in the lab namespace" | `kubectl apply` |
| `MD16-C089` (515), `MD16-C099` (661) | the Task 1 and Task 3 instructions set the enforce label, apply, and ask whether a Pod is stored | `kubectl label`, `kubectl get` |
| `MD16-C094` (579), `MD16-C106` (743) | the Task 2 instruction and Task 4 hint name the object to read and the stored values read | `kubectl get` |
| `MD16-G020` (573), `MD16-G021` (655), `MD16-G022` (727) | advice to read, or not read, a Pod, the events and the ReplicaSet | `kubectl get`, API concepts |
| `MD16-C113` (901) | the private workspace has been removed | the `rm` manual |

Outside the exercise, the hits use the words for concepts, not commands: admission "applies" to Pods, Secrets are "stored" in etcd, a manifest is "read" by people. Two advice claims there tell the learner to read objects after an apply, `MD16-G008` (188) and `MD16-G015` (372); each gains `kubectl get` and API concepts, as `MD16-G010` and `MD16-G025` did. The remaining hits are not command steps: `MD16-C083` (the scenario asks which objects will be stored), `MD16-C095` and `MD16-C105` (hints about what enforce or a default applies to), `MD16-C111` (events such as syscalls) and `MD16-C112` (Cleanup's error text "could not be read"). Every added candidate was already captured; no claim text, premise or class changed. The rebuilt seed differs from the seed reviewed in round 2 only in these fourteen claims' candidates and its page commit, and main's builder built its packet with exit 0 and no gap.

## Review round 3

GPT-6.2 Sol reviewed head `02c602c0` (task `turn-kd-41-md16fix3b-rv3`): F1, F2 and the three original F3 claims resolved; CHANGES_REQUESTED with F3 reopened as a class, `SECURITY_VERDICT: PASS`. The round-2 census still missed steps: its word match was case-sensitive ("Apply a Deployment"), it had no word for "store" as an instruction, and it set aside the apply and read steps of the admission flowchart and advice as concept words.

The census was rerun case-insensitively over every external claim (apply, applied, submit, dry run, store; read, lookup, stored, events, exists, check whether; the label and enforce-label phrases; rollout; `grep`; workspace removal; namespace creation). For every hit in the admission section (lines 162–200), the exercise (438–902), the quiz and any advice claim, the reference of each step it describes was added unless the word names a concept, not a step:

| Claim | Step it describes | Added candidate |
| --- | --- | --- |
| `MD16-C040` (178) | set the enforce label, apply a Deployment, which object is stored | `kubectl apply`, `kubectl get`, `kubectl label` |
| `MD16-C041` (182), `MD16-C141` (186) | the Deployment apply and what is stored | `kubectl apply`, `kubectl get` |
| `MD16-G007` (191–198) | the flowchart's "Apply a manifest", "Was the Pod stored?", "Read the ReplicaSet and the namespace events" | `kubectl apply`, `kubectl get` |
| `MD16-G008` (188), `MD16-G015` (372) | after a Deployment apply | `kubectl apply` |
| `MD16-C072` (388) | Q2: a namespace with the enforce label; someone applies a Deployment, which is stored | `kubectl apply`, `kubectl get`, `kubectl label` |
| `MD16-C078` (412) | Q5: you apply the default-deny ingress policy | `kubectl apply` |
| `MD16-C083` (440) | predict which API objects will be stored | `kubectl get` |
| `MD16-C094` (579), `MD16-C099` (661) | apply the Task 2 and Task 3 Deployments | `kubectl apply` |
| `MD16-C104` (733) | store the Task 4 NetworkPolicy, ServiceAccount, Role and RoleBinding | `kubectl apply` |
| `MD16-C113` (896) | the apply before and after the label is set | `kubectl label` |
| `MD16-G001` (29), `MD16-G018` (434) | set the namespace's enforce label | `kubectl label` |

The remaining hits name concepts: admission scope ("applied at the namespace level", "applied to workload resources", "apply to requests", "Enforce does not apply to the Deployment object", "which objects enforce applies to": `MD16-C037`, `MD16-C039`, `MD16-C144`, `MD16-C073`, `MD16-C095`); Secret data at rest or a Secrets store ("stored unencrypted", "external store", "safe to store", "Secrets Store CSI Driver": `MD16-C006`, `MD16-C010`, `MD16-C042`, `MD16-C044`, `MD16-C045`, `MD16-C066`, `MD16-C075`, `MD16-C084`, `MD16-G011`, `MD16-G014`); what a reference or manifest holds ("A Deployment stores `nginx:1.30.8-alpine`", "the reference also stores a digest", "A Secret manifest stores a long base64 string": `MD16-C022`, `MD16-C023`, `MD16-C070`, `MD16-C071`, `MD16-C074`); reading a manifest, README or the lesson (`MD16-C026`, `MD16-C030`, `MD16-C046`, `MD16-C047`, `MD16-C060`–`MD16-C065`, `MD16-C090`, `MD16-C129`–`MD16-C136`, `MD16-G013`, `MD16-G018`'s "readable"); names that contain the letters (`readOnlyRootFilesystem` in `MD16-C033`, the `pod-reader` Role in `MD16-C049`, the `dso-reader` ServiceAccount in `MD16-C104`); runtime events such as syscalls (`MD16-G001`, `MD16-G023`, `MD16-C111`); the "Enforce label" policy node of the tool diagram (`MD16-G012`); and Cleanup's own error text (`MD16-C112`). The Setup and Cleanup claims already list their kind, Docker and coreutils references. Every added candidate was already captured; no claim text, premise or class changed. The rebuilt seed differs from the seed reviewed in round 3 only in these fifteen claims' candidates and its page commit, and main's builder built its packet with exit 0 and no gap.

## Review round 4

GPT-6.2 Sol reviewed head `29d44b59` (task `turn-kd-41-md16fix3b-rv4`): the fifteen additions matched the round-3 table; CHANGES_REQUESTED with F3 contested again, `SECURITY_VERDICT: PASS`. Task 2's `sleep 5` had no captured reference (`MD16-C097`, `MD16-C098`), and its `grep -E` match was described without the grep manual in `MD16-C096` and `MD16-C113`.

The step-word census was replaced by a program census: every fenced code line and inline code span of every external claim was split into commands (the shell lexer, the separators `;`, `&`, `|`, `(`, `)` and `$(`, here-document bodies skipped, assignments and shell keywords skipped, the `dso_kubectl` wrapper read as `kubectl`), and each program was mapped to its reference: Bash builtins to the Bash manual; `grep`, `tr`, `mktemp`, `rm`, `rmdir`, `sleep` and `cat` to their manuals; each `docker`, `kind` and `kubectl` subcommand to its reference. The prose step words of round 3 were matched as well, plus "sleep", "seconds apart", "match" and "manifest write". Two programs had no capture, so two manuals were captured: `sleep` and `cat` (the tasks write each manifest with `cat > file <<'EOF'`). Every claim now lists the reference of each program it runs or names:

| Claim | Program | Added candidate |
| --- | --- | --- |
| `MD16-C097` (596–650), `MD16-C098` (653) | Task 2's `sleep 5` between tries, and its `cat` manifest write | `sleep`, `cat` manuals |
| `MD16-C092` (532–568), `MD16-C102` (678–722) | the Task 1 and Task 3 code: `cat` manifest write, and the container command `sleep 3600` | `sleep`, `cat` manuals |
| `MD16-C034` (131–151), `MD16-C083` (440), `MD16-C089` (515), `MD16-C099` (661), `MD16-C101` (671) | the container command `sleep` with `3600` | `sleep` manual |
| `MD16-C087` (448), `MD16-C103` (725), `MD16-C107` (750–816), `MD16-C108` (819) | "writes its manifests", "the manifest write", Task 4's `cat` writes | `cat` manual |
| `MD16-C096` (589), `MD16-C113` (897) | the ReplicaSet name-and-hash match | grep manual |
| `MD16-G019` (511) | Setup's refusal comes from `docker context inspect` | the `docker context inspect` reference |

The other hits are not programs: field and object names in inline code (`allowPrivilegeEscalation`, `policyTypes`, `cluster-admin`, `dso-baseline`), the word "unset" for a field, "a shell" the running process starts, Bash `[[ ]]` comparisons described as "matched" (`MD16-C108`) or "matches" (`MD16-G024`), the concept words listed under round 3, and `kubectl auth can-i`, which `MD16-C104` names and already cites. A separate pass found no claim that states shell behaviour (`return 1`, functions, variables, `echo`, `printf`) without the Bash manual. No claim text, premise or class changed. The rebuilt seed differs from the seed reviewed in round 4 only in these sixteen claims' candidates, the two new sources and its page commit, and main's builder built its packet with exit 0 and no gap.

## Review round 5

GPT-6.2 Sol reviewed head `de68325d` (task `turn-kd-41-md16fix3b-rv5`, the last funded round): the four round-4 gaps fixed; CHANGES_REQUESTED with F3 contested once more, `SECURITY_VERDICT: PASS`. `MD16-C093` (571) says "the manifest must be written", but only the Task 1 code claim had the `cat` manual; the round-4 prose pattern matched "manifest write" and "writes its manifests", not "must be written".

A sweep of every external claim for "write", "written", "wrote" and "file" found one more write step without the `cat` manual: the Task 1 instruction `MD16-C089` (515, "Write a Pod named `dso-insecure`"), whose solution writes the manifest with `cat`. Both gain the already captured `cat` manual. The other hits are not write steps: `MD16-G009` ("Write a Role", authoring advice) and `MD16-C109` ("the file would have the same pod selector"). The rebuilt seed differs from the seed reviewed in round 5 only in these two claims' candidates and its page commit, and main's builder built its packet with exit 0 and no gap.

## Lab proof

`scripts/labs/proofs/md-1.6-devsecops.json` now binds page SHA-256 `9632df817f72ae27dc7b89475a0f4101c8f62d7e924011c2eab3eab038ab2842`. The six exercise blocks are byte-identical to the previous page (same lines, block digests and statements), so only `page_sha256` changed. `lab_proof.py check` binds it.

## English lines changed

By `git diff -U0` against the previous page, line 448 changed. No other page line changed.
