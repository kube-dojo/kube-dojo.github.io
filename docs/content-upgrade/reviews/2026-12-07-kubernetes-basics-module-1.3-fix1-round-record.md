# Kubernetes Basics 1.3 source verification, fix round 1

The source receipt builder returned `claim_verdict` for **Pods - The Atomic Unit**. Gemini 4 Neon High re-verified 78 claims across seven batches and carried 84 supported judgments. The combined verdicts contain 157 supported and five unsupported claims, with zero contradictions, unreadable claims or material omissions. Guidance has 113 supported and five unsupported premises, with zero contradictions or unreadable premises. [Combined verdicts](2026-12-07-kubernetes-basics-module-1.3-fix1-source-verdicts.json)

## Frozen inputs

The English lesson has Git blob `3fb6f79d3fe1c12d50563ef492fc511bc0771bf1` and SHA-256 `11d3dcae9ee9f7c1df1df2717963588dc1ea4b5042ee41fa27fbb6af77c71f3e` at repair merge `2fe8e107e90af1d25477ad04cfde55ee472decbf`. The canonical seed SHA-256 is `db3b1e4e0f0be02da7dc238e683cfe76310c99eae14741bf53604782e6547817`. The parent seed SHA-256 is `a0ef216631e70fe26ef07e9d1ab613aa8c33c54b655e435703c69f449b979a83` and the prior verdicts SHA-256 is `f1fd2225bdd98caf71a68c615067b575996491e4aee8dc53979a54876ebd3a93`. [Repair PR #4365](https://github.com/kube-dojo/kube-dojo.github.io/pull/4365) · [Round 1 record](https://github.com/kube-dojo/kube-dojo.github.io/pull/4361)

Main's builder at `cba91429acf6b7635fee5cd64802dce05d7fc940` reproduced packet SHA-256 `4b52224881c8d35de9c8fc3741661ee4a0aec98a9c0c335c203a470fac8864fe`. It reopened all 21 prior unsupported claims. Batch 1 checked changed-context lines 197–229, 250–314, 464–540, 591–671. The runner replayed 119 upstream captures against 128 frozen snapshots and re-derived three redactions. The retained Killercoda link waiver covers the optional scenario. [Fix-round procedure](../source-receipt-procedure.md#3-fix-round-re-verify-only-what-changed)

## Validated batches

AGY attested `gemini-4-neon-high` on all accepted batches. The unpublished packet commit is `15d8b32bbc37c086db40bb8d7b4c755ebcee9ee7`. Two batches ran concurrently until load crossed the task threshold. The runner then limited concurrency to one. Batches 1 and 4 needed replacement attempts after their initial deadlines expired. Batch 6 needed a replacement after a provider error.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Unreadable | Omissions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `022e4a5ee1804633952e32ffdee9b935` | 12 | 0 | 0 | 0 | 0 |
| 2 | `d4eac7823e1147cb901917846f68294c` | 12 | 0 | 0 | 0 | 0 |
| 3 | `3a717be051a64fae8769f3a0d409ef94` | 11 | 1 | 0 | 0 | 0 |
| 4 | `b90fc19248a544049c5f5ae60f44fd06` | 11 | 1 | 0 | 0 | 0 |
| 5 | `a44c0e32f78f42979363ec573e868a7b` | 11 | 1 | 0 | 0 | 0 |
| 6 | `c5209d30dacc4e1a91ea5dfbd3606856` | 11 | 1 | 0 | 0 | 0 |
| 7 | `7365ebee0ea74bfaa6a4fd01a34cb22f` | 5 | 1 | 0 | 0 | 0 |

The combined verdicts have SHA-256 `e22b0e7a7378b240a6ca99bd8acbdde38e1141f14f283b21120a8a2386306023`. The builder refused at `KB13-084`. The round found zero verdict flips. A receipt check requires a passing receipt.

## Finding classes

| Class | Meaning | Claims, premises, and omissions |
| --- | --- | --- |
| Memory diagnosis evidence | The candidate sources cover memory limits and leak diagnosis but omit the claimed use of usage trends to distinguish a stable baseline from growth. | KB13-084, KB13-084.P3 |
| Self-cited lab guidance | The only evidence for an exercise-specific setup, forwarding, or worker assertion is the reviewed lesson, which cannot substantiate a guidance premise. | KB13-108, KB13-108.P4, KB13-129, KB13-129.P3, KB13-129.P5, KB13-142, KB13-142.P2 |
| Cleanup observation evidence | The lesson asks for concrete cleanup output, but the frozen candidates lack an eligible hosted observation and omit relevant cleanup conditions or command behavior. | KB13-149 |

## Verifier findings

### KB13-084, UNSUPPORTED

Memory diagnosis evidence. Page line 273.

> Line 273 labels advice with '**Lesson advice.**'. P1, P2, and implied premise I1 are supported, but declared premise P3 is unsupported by the candidate sources.

### KB13-084.P3, UNSUPPORTED

Memory diagnosis evidence. Page line 273.

> None of the seven candidate sources states that memory usage trends distinguish a stable load from growth. manage-resources-containers ('My container is terminated', 'Resizing container resources', 'Monitoring compute & memory resource usage') suggests checking application code for a memory leak vs. raising the limit, adjusting resources from actual usage patterns, and reading usage from Metrics API/monitoring tools, without establishing trend-based separation of stable baseline load from growth.

### KB13-108, UNSUPPORTED

Self-cited lab guidance. Page line 379.

> Label confirmed at line 379. Premises P1-P3 are supported by external kind/Docker/Moby candidates. P4 is UNSUPPORTED because the only candidate stating what the lesson prints/records is the reviewed page itself (git-object://3fb6f79d3fe1c12d50563ef492fc511bc0771bf1, matching page_digest), which is inadmissible for a guidance premise under author-guidance-v1. Unresolved P4 blocks acceptance.

### KB13-108.P4, UNSUPPORTED

Self-cited lab guidance. Page line 379.

> No candidate outside the reviewed page states what the lesson prints or records. Only git-object://3fb6f79d3fe1c12d50563ef492fc511bc0771bf1 (lines 350, 356-359) shows this, and its snapshot_digest equals page_digest, which is inadmissible for a guidance premise.

### KB13-129, UNSUPPORTED

Self-cited lab guidance. Page line 537.

> Label '**Lesson advice.**' confirmed at line 537. P1, P2, P4, and I1 are externally supported, but P3 (second sentence) and P5 rely on the reviewed page itself (git-object://3fb6f79d3fe1c12d50563ef492fc511bc0771bf1), inadmissible for guidance premises under author-guidance-v1; unresolved premises block acceptance.

### KB13-129.P3, UNSUPPORTED

Self-cited lab guidance. Page line 537.

> client-go portforward.go supports listener/forwarding status and errors, but 'The lab writes the process output to forward.log.' exists only in git-object://3fb6f79d3fe1c12d50563ef492fc511bc0771bf1 (the reviewed page itself), inadmissible for guidance premises under author-guidance-v1.

### KB13-129.P5, UNSUPPORTED

Self-cited lab guidance. Page line 537.

> Describes the lesson's own forwarding block; external candidates cover general Bash/kubectl semantics only, and git-object://3fb6f79d3fe1c12d50563ef492fc511bc0771bf1 is the reviewed page itself, inadmissible for guidance premises.

### KB13-142, UNSUPPORTED

Self-cited lab guidance. Page line 622.

> Line 622 carries **Lesson advice.**; P1, P3, and implied premise I1 are supported, but P2 is UNSUPPORTED because its first sentence ('The lab's worker invokes cat on /config/worker-queue.') appears only in the reviewed page (git-object://3fb6f79d3fe1c12d50563ef492fc511bc0771bf1, equal to page_digest), whereas guidance premises require evidence outside the reviewed page.

### KB13-142.P2, UNSUPPORTED

Self-cited lab guidance. Page line 622.

> kubectl_logs supports only the second sentence; no captured candidate outside the reviewed page establishes that the lab's worker invokes cat on /config/worker-queue.

### KB13-149, UNSUPPORTED

Cleanup observation evidence. Page line 670.

> Factual claim (line 670, no advice label). Directing the learner to check for the three literal outputs `Practice namespace absent.`, `Lab cluster absent.` and `Private workspace removed.` before closing the dedicated terminal asserts concrete runtime outputs of `pods_cleanup`. No eligible `lab_run` evidence is retained; neither the lesson itself (`git-object://3fb6f79d...`, lines 631-670) nor the source-repair notes (`git-object://5427f9a6...`) establishes a concrete execution observation. Retained upstream candidates also leave the underlying cleanup incomplete: Namespaces (`Working with Namespaces`, offset 2192) defers deletion to the Admin Guide and `kubectl delete` is not a candidate; kind Quick Start (`Deleting a Cluster`, offset 10171) documents `kind delete cluster` without custom stdout; bash(1) and rmdir(1) omit `rm` and kind kubeconfig/lockfile behavior proving `$PODS_DIR` becomes empty. Also, `pods_cleanup` prints `Practice namespace absent.` only when `$PODS_CLUSTER` is present (lines 639-660), and no candidate supports the unlabelled terminal-closing instruction.

## Editorial, lab, and deployment evidence

The exact-page editorial recorded 37/40 for the lesson, 23/25 for practice and 37 approved guidance claims in `turn-kd-33-kb13fix1-ed1`. The guidance record SHA-256 is `786118bedbd10b8a1dc4b9860389e7b9a904fa2959a8ce1c1a69da019e74db06`. [Repair PR and editorial evidence](https://github.com/kube-dojo/kube-dojo.github.io/pull/4365)

Main push run [47853305369](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47853305369) and job [146747429204](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47853305369/job/146747429204) passed on `2fe8e107e90af1d25477ad04cfde55ee472decbf`. The proof SHA-256 is `fa624263fb4ca8a0ebe76c9cafde55fc0ab424377a446b1f6c6361de1b04ddfc`. Artifact 16077455013 binds eight passing blocks and 35 sealed observations, including 26 exercise statements and nine verification commands. The source seed contains zero `lab_run` claims.

The deployed lesson returned HTTP 200 and passed all 7 exact-string checks. Pages served `993b5384b2278172dfe587e62075109172e59725`. The smoke record SHA-256 is `f4096c7225e16d5cd7684d4fedd11be7db5a60e05dc247dcc370763a5cfa52bc`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47853404439) · [Deployed smoke record](2026-12-07-kubernetes-basics-module-1.3-fix1-deployed-smoke.json)

Page acceptance remains pending. The lead owns the next repair. The round has a carried Killercoda link waiver. Hosted interactive Killercoda execution remains unverified.
