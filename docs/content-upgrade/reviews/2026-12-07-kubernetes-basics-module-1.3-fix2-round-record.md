# Kubernetes Basics 1.3 Pods source fix round 2

The source receipt builder refused acceptance with `claim_verdict`. The final set has 160 supported claims, two unsupported claims, one unsupported guidance premise, zero contradictions, zero unreadable judgments and zero material omissions. One change in verdict at an unchanged claim digest was adjudicated. [Combined verdicts](2026-12-07-kubernetes-basics-module-1.3-fix2-source-verdicts.json)

## Frozen inputs and checks

The English Pods lesson has Git blob `2d9d11ff0c89c8500aa0c1134f9fa1a8958f9146` and SHA-256 `e6c1feaca063ae9f950df468851c33347461007680810c9d084dc54e8116f460`. The seed SHA-256 is `23f6b1278fbc84917a1471efc630b1053c1d8d6e3b426ae791fc948f0cb462a2`. Main retained these bytes and the lab proof from repair merge `acb61fe384a9d06b18c0082ebcc4ca10eb756a32`. [Repair PR #4383](https://github.com/kube-dojo/kube-dojo.github.io/pull/4383) · [Repair record](2026-12-07-kubernetes-basics-module-1.3-fix2-repair.md)

The parent seed SHA-256 is `db3b1e4e0f0be02da7dc238e683cfe76310c99eae14741bf53604782e6547817`. The fix-round-1 verdicts SHA-256 is `e22b0e7a7378b240a6ca99bd8acbdde38e1141f14f283b21120a8a2386306023`. Main's source receipt builder reproduced packet SHA-256 `81d249e29ce622b0a99e8769fc760929b163d5000400300f741be8e4d55eba6d` with 162 claims and 128 sources. It carried 82 judgments and reopened 80 claims in seven batches. It added `KB13-163` and retired `KB13-149`. Batch 1 checked the two changed-context ranges, lines 250–314 and 319–682. The optional browser scenario link waiver carried forward. The capture replay checked 119 raw snapshots and re-derived five redaction spans. The local module verifier returned T0 with no diagnostics. [Prior verdicts](2026-12-07-kubernetes-basics-module-1.3-fix1-source-verdicts.json) · [Source receipt procedure](../source-receipt-procedure.md)

Gemini 4 Neon High independently approved the final page bytes before merge. Teaching scored 37/40, practice 23/25 and every dimension scored at least four. The approval covered all 37 guidance claim IDs. The editorial reply SHA-256 is `5d5a72b4ba846cce7faff3219fe0c36a0d3ea44ad6182073072da095669570f1`. The guidance approval SHA-256 is `7bbfeed51688c692290d91d6a5b8727cabfd2036fa8f638facdb9be9ce930b97`. [Editorial summary on #4383](https://github.com/kube-dojo/kube-dojo.github.io/pull/4383)

The main-push kind lab succeeded at the repair merge. Its artifact binds the lesson and proof SHA-256 `a382b64884076bf1aa17a907cbff72c88b0dec3513d218b00bf92056eb8f251a`. All eight blocks passed and the manifest sealed 35 statement records. The seed contains no hosted-observation claims. Pages served the bound lesson over HTTP 200 and passed nine exact content checks, including two newly repaired sentences. [Main lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47887357887/job/146867942592) · [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47897147972) · [Deployed smoke](2026-12-07-kubernetes-basics-module-1.3-fix2-deployed-smoke.json)

## Source batches and adjudication

Seven sequential batches ran through native AGY with attested `gemini-4-neon-high`. Their reduced packets shared unpublished Git pin `8ceaae213bd4197b3472097344cb9dcf9f9be4e3`. Each counted reply passed the packet binding, coverage and literal quote checks.

| Batch | Run nonce | Supported | Unsupported | Omissions |
| --- | --- | ---: | ---: | ---: |
| 1 | `02ab974bf61c442d890adacd5a0438f4` | 11 | 1 | 0 |
| 2 | `f76d589f4d3746ab91e374c722c77abc` | 12 | 0 | 0 |
| 3 | `56a8008bafd74562b13791643bd9e0fd` | 12 | 0 | 0 |
| 4 | `bbff29897b154da9967cc66fc8cad7b9` | 12 | 0 | 0 |
| 5 | `f1582d8c15bf406ea205796f17657a66` | 12 | 0 | 0 |
| 6 | `eb222a3d515c44a8bda87bc562760b56` | 11 | 1 | 0 |
| 7 | `04eec66c4ca340f296e96cdf7cc248dd` | 8 | 0 | 0 |

`KB13-140` changed from `SUPPORTED` to `UNSUPPORTED` at the same claim digest. Claude Opus 5.5 independently judged the blind one-claim packet on unpublished pin `4b6344c01393fd2d4ca91753df25cca6232eb798`. The adjudication run nonce is `5cae87574ed349b89e9c053e5ef3a4ac` and its reply SHA-256 is `1445a3c75b77827c42c57519c57de2752bf63b5ec8a65341e302ea5e9da47972`. Opus returned `UNSUPPORTED`. The builder accepted the adjudication and found zero open flips.

The combined verdicts have SHA-256 `0998dd9f3f7d25cb478f98abeba490005a7271db3c61f7456e34eb4454c358f0`. The builder exited 1 on `KB13-004` and left no receipt to pass to `check`. The class census accounts for both negative claims and the unsupported premise.

## Finding classes

| Class | Meaning | Claims and census |
| --- | --- | --- |
| Shell minimum-version evidence | The retained Bash manual establishes the expansion syntax used at line 343. It gives no introduction version for it. | `KB13-004`, prerequisite at line 18. The class search found that prerequisite and the expansion that needs version evidence. |
| Worker error-output evidence | Retrieving a previous container log gives access to what the process emitted. The worker advice needs a candidate showing that this fixture's process reports the path. | `KB13-140`, `KB13-140.P2`, line 610. The census also found the illustrative worked trace at line 226, quiz advice at line 304, lab comparison at line 593, worker command at line 600, and follow-through at lines 622 and 688. `KB13-142` had an explicit BusyBox `cat` candidate for its related path premise and passed. |

## Verifier findings

### KB13-004, UNSUPPORTED

> Module 1.2 link/scope and kind, local Docker engine, kubectl, and curl are supported. However, no retained candidate establishes the 'Bash 4 or later' minimum-version floor: bash.1.html (GNU Bash 5.3) documents ${parameter,,pattern} (used at page line 343) without stating which Bash version introduced it, mentioning Bash-4.0 only under SHELL COMPATIBILITY MODE for shopt compatNN, and module-1.2-kubectl-basics.md states 'Bash 4 or later' only as Module 1.2's own prerequisite rather than upstream Bash version evidence.

### KB13-140, UNSUPPORTED after adjudication

Neon gave this judgment in batch 6.

> Labelled advice at L610; P1 and implied memory-failure premise I1 are supported, but P2 is unsupported because KB13-140 omits the BusyBox cat error-logging candidates.

Opus gave this judgment in the adjudication.

> Line 610 is labelled as lesson advice, so it is author guidance. The types.go source supports P1: lastState keeps the container's last termination state. The memory task page supports the added premise P3: an OOM-killed container shows reason OOMKilled under lastState. P2 is not supported. The kubectl logs page says only that --previous prints logs for the previous instance. No captured source says what a log contains, or that a previous log can show which resource a process tried to access. That depends on what the program writes. An unsupported premise blocks acceptance.

### KB13-140.P2, UNSUPPORTED after adjudication

Neon gave this judgment in batch 6.

> Retained candidates establish prior-log retrieval, not that the previous log identifies what the prior process tried to access.

Opus gave this judgment in the adjudication.

> The kubectl logs reference says only that -p/--previous prints the logs of the previous container instance if one exists. It says nothing about what the logs contain. No captured source says a prior process's output names the file or resource it tried to access. That depends on the program's own error output, which no candidate source documents.
