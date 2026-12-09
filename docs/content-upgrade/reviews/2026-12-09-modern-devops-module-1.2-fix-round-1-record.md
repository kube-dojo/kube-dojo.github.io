# Modern DevOps 1.2 GitOps source fix round 1

The source receipt refused with `claim_verdict`. The first unsupported claim was `MD12-C046`, on recovering from a Docker environment override. Of 83 claims, 77 were supported, six unsupported and zero contradicted. Of 47 guidance premises, 46 were supported and one unsupported. The verifier found zero material omissions and zero verdict flips. [Combined verdicts](2026-12-09-modern-devops-module-1.2-fix-round-1-source-verdicts.json)

## Frozen inputs

The GitOps repair landed as `fe71556ae17764df992242436bcfac9a38c50eac`. The repaired lesson has 654 lines, Git blob `c42d0207888ecd169044d6a2e673687ff1df80fa` and SHA-256 `3918bc54b187a0d7e5135e4910b31939d84063e75fb55dbcb4d7f4721f6b8897`. The canonical seed has 83 claims and 68 sources, with SHA-256 `4d628b5407d4f73cd6b5e85156b465ee558a07bc5edc4fda1a51ffb4479c0a5c`. Grok 4.7 (xAI) authored the lesson, seed and repair. [Repair PR #4571](https://github.com/kube-dojo/kube-dojo.github.io/pull/4571) · [Lesson](../../../src/content/docs/prerequisites/modern-devops/module-1.2-gitops.md) · [Canonical seed](../../citation-seeds/prerequisites-modern-devops-module-1.2-gitops.json)

The parent seed has SHA-256 `b9b9e3f9430f31887b330aad3f92ee4b8077d3dba637fb4c86e0b611dc6c208c`. The round 1 verdicts have SHA-256 `ab336c1f34997eb448590599d7f0f8ff0b34913a33b55da63ad219e5df806203`. The associated round 1 record has SHA-256 `2a9752d10ccdde9d50748035828df0349a1a41a837e0257857cbfbfbfa58fd92`. [Round 1 verdicts](2026-12-09-modern-devops-module-1.2-round1-source-verdicts.json) · [Round 1 record](2026-12-09-modern-devops-module-1.2-round1-round-record.md) · [Record PR #4564](https://github.com/kube-dojo/kube-dojo.github.io/pull/4564)

Main's builder rebuilt the packet byte for byte with SHA-256 `9cd25594c33b50c6922d10465e1c744419ec1ff56f4f8765ffb6c43b2dfa7aa0`. It carried 20 judgments and reopened 63: 44 for changed sources, 18 because surrounding text changed, and MD12-C017 because its own text changed. No claim was removed. The six batches matched the repair plan and used one unpublished pin, `b420903464ca826c262ff36f3a0f082303b46072`. Batch 1 checked the changed-context ranges at lines 23–30, 75–90, 129–215 and 254–651 for omitted claims and premises. The capture replay covered all 60 retained upstream sources and re-derived both redacted source records with TruffleHog 3.99.0. [Source receipt procedure](../source-receipt-procedure.md)

## Editorial and deployment

Gemini 4 Neon High approved the repaired page at 35/40 for the lesson and 22/25 for the lab. Its guidance record binds the page SHA-256 above and names all 18 advice claims. The guidance record has SHA-256 `0f5ada49a615838a5847823591df934cba2f93984a30df2f0512c1cbcf394a50`. [Repair record](2026-12-09-modern-devops-module-1.2-fix-1-repair.md) · [Guidance editorial](2026-12-09-modern-devops-module-1.2-fix-1-guidance-editorial.json)

The deployed lesson returned HTTP 200 on the Pages deployment at `419977198c6b3d87a9819770863db40178007f35`. All five checks passed, including the updated changelog link, the Docker setup refusal and the next-module link. The HTML SHA-256 is `823240ada2ff8746b8ae7ea27cd078a18bb7993caa7b7875ea11b1a7de5ada93`. [Pages run 48230840621](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48230840621) · [Deployed smoke](2026-12-09-modern-devops-module-1.2-fix-round-1-deployed-smoke.json)

## Hosted lab

The main-push kind job `148051591864` passed on repair merge `fe71556ae17764df992242436bcfac9a38c50eac`. Artifact `16250088361` has ZIP SHA-256 `7f88fb8946c3b20cc947c6a8d67921e1cb6421ad05f770763e765bfbc1446cec`. Its sealed manifest and lesson index bind all six passed blocks and all 78 statement digests to the repaired page and to `scripts/labs/proofs/md-1.2-gitops.json`, SHA-256 `d4f086f83745efc4894ae8d48312266a73e801b966d074ab1a20a40d86b156f5`. The current seed assigns zero `lab_run` candidates. The hosted job establishes practice execution independently of the source judgments. [Main-push lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48230128597/job/148051591864)

## Validated source batches

Every accepted batch used attested Claude Opus 5.5 (Anthropic), read-only in Claude Code at high effort. The runner verified the task ID, nonce, pin, reply digest, packet binding, coverage and every supplied citation, including negative citations and premise citations. The citation check requires an exact candidate digest and a literal quote within one unredacted source line. At most two batches ran at once.

| Batch | Task | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-38-md12f1round-b01a` | `c99d1dd4d6e240bea69952e0c736824b` | 12 | 0 | 0 | 0 |
| 2 | `turn-kd-38-md12f1round-b02a` | `f1e6fcb58a264a608334171c008ccef1` | 12 | 0 | 0 | 0 |
| 3 | `turn-kd-38-md12f1round-b03a` | `322a8742501947dca1641b504f468206` | 12 | 0 | 0 | 0 |
| 4 | `turn-kd-38-md12f1round-b04a` | `bf900ccde88f4aa181ec2a7b5a1e0c5c` | 10 | 2 | 0 | 0 |
| 5 | `turn-kd-38-md12f1round-b05a` | `dc7fbaf216874bbca9f6f5cd0a18774e` | 8 | 4 | 0 | 0 |
| 6 | `turn-kd-38-md12f1round-b06a` | `cef6c3e668594dc8b44bc165d03c30fd` | 3 | 0 | 0 | 0 |

Every launched attempt passed validation on its first reply.

## Verifier findings

The blockquotes retain the verifier's rationales verbatim.

### MD12-C046, UNSUPPORTED

Page lines 264–276.

> Setup facts are supported. Gap: lines 266/276 say to unset DOCKER_HOST, then rerun setup in a fresh terminal. A new shell builds its parameters from the environment it receives, so an unset in this shell does not carry over. No candidate shows that it does.

### MD12-G015, UNSUPPORTED

Page line 266.

> P1-P3 are supported. Implied premise I1 (an unset done here persists into the fresh terminal where setup reruns) is unresolved, so the advice is not established as written.

### MD12-G015.I1, UNSUPPORTED

Page line 266.

> A fresh terminal gets its environment from its launcher or profile, not from this shell; no candidate shows the unset carries over. DOCKER_CONTEXT can also override context use.

### MD12-C052, UNSUPPORTED

Page lines 420–435.

> Scale, get jsonpath, diff exit 1, empty-override fallback, apply, rollout status, UID (ObjectMeta) and Bash $?/if/prefix assignment are documented. The block's file check `grep -Fx '  replicas: 2'` depends on grep -F/-x semantics; no candidate for this claim documents grep (the grep manual is seeded only for other claims).

### MD12-C055, UNSUPPORTED

Page lines 459–481.

> sed s///, mv, git add/commit, revert --no-edit, diff exit 1, apply, rollout status, replica/UID reads and Bash $? are documented. The block's file checks (`grep -Fx '  replicas: 1'`, `'  replicas: 2'`) rely on grep -F/-x; no candidate for this claim documents grep.

### MD12-C056, UNSUPPORTED

Page line 483.

> Counts match the Task 3 checks (lines 472-480) and the section cross-reference matches line 123. But 'the UID stays the same because this task does not delete the Deployment' and revert restoring the file are external Kubernetes/Git behavior; the only candidate is the lesson itself (circular). ObjectMeta UID text is not bound here.

### MD12-C057, UNSUPPORTED

Page lines 530–586.

> docker info/inspect --type --format {{.Id}}, kind get/delete cluster --kubeconfig, KIND_EXPERIMENTAL_PROVIDER, kubectl delete --ignore-not-found, rm -r, rmdir and Bash constructs are documented. The guards use `grep -Fx`/`grep -Fxq` and `tr '[:upper:]' '[:lower:]'`; no candidate documents grep or tr.

## Finding classes

| Class | Members | Page and seed census | Smallest fix |
| --- | --- | --- | --- |
| Docker environment across new terminal sessions | `MD12-C046`, `MD12-G015`, `MD12-G015.I1` | Lines 264, 266, 276 and 287 cover setup and both recovery instructions. The seed also mentions the guard in `MD12-C047` and the references in `MD12-C060`. | Start the fresh Bash session first, unset `DOCKER_HOST` in that session, and run setup there. For context recovery, account for a `DOCKER_CONTEXT` override and confirm the effective Unix-socket context before starting setup. Apply the same sequence in both recovery passages. This keeps the local Docker guard and the recovery exercise. |
| Shell utility flags and character classes | `MD12-C052`, `MD12-C055`, `MD12-C057` | Exact-line checks occur at lines 423, 464, 475, 538, 555 and 564. Cleanup lowercases the kernel name at line 544. The setup section has separate grep checks. | Bind the GNU grep reference for `-F`, `-x` and `-q` to the affected rows. Bind the coreutils `tr` reference for the upper/lower character classes to cleanup. Keep the existing safety and state checks. |
| Task 3 UID and rollback explanation lacks external candidates | `MD12-C056` | The explanation is at line 483. Related UID reads and checks occur at lines 389, 432 and 478. The command block and the later stretch explanation already use explicit Git and Kubernetes sources. | Bind the API's object identity and update semantics and the Git revert documentation to the Task 3 explanation. State the observed UID check separately from the API guarantee, and bind a matching main-push lab state observation if the text claims an observed result. Keep the lesson's distinction between restoring a tracked file and applying it. |

## Receipt replay and disposition

`merge-batches` combined the 20 carried judgments and the 63 reopened judgments. The combined verdicts have SHA-256 `d9be272aeedcba5e51a6b3f5116243c16ead5576e734ea5e6f90f6ad0e0cfec7`. The unchanged builder exited 1 when asked for a receipt using those attempts, the prior seed and verdicts, the retained captures and the current guidance editorial. Its first refusal was `claim MD12-C046 is not SUPPORTED (UNSUPPORTED)`. The error occurred at the claim gate. The ledger check and its negative control apply only to a successful receipt.

All six Opus replies passed validation on their first attempt. Two client wait windows expired while batches 4 and 5 were running. Both waits resumed on the same task and nonce. The verifier cited ObjectMeta for the UID reads in Tasks 1 and 2. The separate Task 3 explanation lacks the external candidates the verifier needed.

The Prerequisites lead owns the three remaining repair classes. The next repair can keep both the lab's safeguards and the learner's file, preview and live Deployment checks. The archived replay inputs preserve the unsupported judgments and their citations.
