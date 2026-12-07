# Kubernetes Basics 1.3 Pods source repair, fix 3

The seed adds the Bash 4.0 release notes and cites the BusyBox 1.37.0 file-open diagnostic for the worker hint. Round 2 left both claims unsupported. [Prior findings](2026-12-07-kubernetes-basics-module-1.3-fix2-round-record.md)

## Finding classes

| Class | Page and seed census | Disposition |
| --- | --- | --- |
| Shell minimum-version evidence | The prerequisite at line 18 is `KB13-004`. The lowercase expansion at line 343 is part of `KB13-101`. | GNU's release announcement includes the Bash 4.0 NEWS entry, which calls these “new case-modifying word expansions” and lists “lowercase (,[,])”. This establishes the version cited by `KB13-004`. The existing Bash manual covers the expansion syntax in `KB13-101`. [Bash 4.0 release and NEWS](https://lists.gnu.org/archive/html/bug-bash/2009-02/msg00164.html) |
| Worker error-output evidence | The worked example and quiz are at lines 211–226 and 304. Task 4 has the comparison at line 593, the worker command at 599–600, the hint at 610, retrieval at 619, and the follow-through at 622 and 688. The corresponding seed entries are `KB13-067`–`069`, `KB13-094`, `KB13-137`, `KB13-138`, `KB13-140`–`142`, and `KB13-153`. | `KB13-140.P2` now has the same four BusyBox candidates as `KB13-142`. The worker runs `cat /config/worker-queue`. BusyBox passes that path to the failing open and reports it via `bb_perror_msg("can't open '%s'", pathname);`. The kubectl reference covers previous-instance retrieval. The hosted lab retrieved `cat: can't open '/config/worker-queue': No such file or directory` in block 7, statement 2. The prior review supported the other entries in this class. [BusyBox diagnostic](https://raw.githubusercontent.com/vda-linux/busybox_mirror/1_37_0/libbb/xfuncs_printf.c) · [Kubectl logs](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/) · [Hosted lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47887357887/job/146867942592) |

## Packet and editorial

The parent seed SHA-256 is `23f6b1278fbc84917a1471efc630b1053c1d8d6e3b426ae791fc948f0cb462a2`. The prior verdicts SHA-256 is `0998dd9f3f7d25cb478f98abeba490005a7271db3c61f7456e34eb4454c358f0`. The regenerated seed SHA-256 is `109189d534df4a533859275d27c11a52049a4d97f8c87ee8cdc70624e78925ec`. [Canonical seed](../../citation-seeds/prerequisites-kubernetes-basics-module-1.3-pods.json) · [Prior verdicts](2026-12-07-kubernetes-basics-module-1.3-fix2-source-verdicts.json)

Main's builder exited 0 with zero literal gaps and zero unwaived link gaps. The existing browser scenario waiver carries. The packet SHA-256 is `2e250891feb577ff6b098ce1779ef513d9fb4d7fd92c38c1cd8db6048818b9cb`. It carries 160 supported judgments and reopens `KB13-004` and `KB13-140` in one batch. The changed-range census is empty. [Fix-round procedure](../source-receipt-procedure.md#3-fix-round-re-verify-only-what-changed)

The lesson blob `2d9d11ff0c89c8500aa0c1134f9fa1a8958f9146` and SHA-256 `e6c1feaca063ae9f950df468851c33347461007680810c9d084dc54e8116f460` match the fix-2 editorial. The advice wording, spans, classes, and premises have an empty diff across all 37 `author_guidance` entries. The four added candidate references for `KB13-140` are a source-evidence change. The fix-2 editorial scores of 37/40 for teaching and 23/25 for practice carry, with all dimensions at least four. The approval for all 37 guidance IDs has SHA-256 `7bbfeed51688c692290d91d6a5b8727cabfd2036fa8f638facdb9be9ce930b97`. [Editorial review](https://github.com/kube-dojo/kube-dojo.github.io/pull/4383)

The lab proof SHA-256 `a382b64884076bf1aa17a907cbff72c88b0dec3513d218b00bf92056eb8f251a` matches the successful main push at `acb61fe384a9d06b18c0082ebcc4ca10eb756a32`. The run binds the same lesson digest and sealed 35 statements across eight passing blocks. [Lab run and job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47887357887/job/146867942592)
