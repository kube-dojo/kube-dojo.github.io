# Git Deep Dive 10 source fix round 1

GPT-6.2 Sol (OpenAI, Codex) re-verified the 123 claims the fix-1 repair changed or reopened and supported 122 of them; the census of the changed lines found zero material omissions. One unchanged claim, `GDD10-078`, flipped from SUPPORTED to UNSUPPORTED; Gemini 4 Neon High (Google) adjudicated it blind and supported it. With the 89 carried round-1 judgments, all 212 claims and all 100 premise judgments on the 29 guidance claims are SUPPORTED. The receipt builder exited 0 and the unchanged `check()` accepted the receipt on an in-memory ledger row. [Combined verdicts](2026-12-09-git-deep-dive-module-10-fix-round-1-source-verdicts.json) · [Receipt](2026-12-09-git-deep-dive-module-10-fix-round-1-source-acceptance.json)

## Frozen inputs

Repair PR #4553 landed the English lesson at `1595f8e24a0ab87fe0a7236bf940159d351eb3c6`. The page Git blob is `62049b236a399fcb2dc3cb196685531c61220043` and its SHA-256 is `a7132f6e7d493710249082c55931196e92f46ba6924f115f9cb6cb7c69aee929` (721 lines). Claude Opus 5.5 (Anthropic) wrote the page and the seed; the [repair record](2026-12-09-git-deep-dive-module-10-fix1-repair.md) lists every member's disposition. [Repair PR](https://github.com/kube-dojo/kube-dojo.github.io/pull/4553)

This round's seed is a seed-only reseed of the landed seed: it binds the main-push lab run of the landed bytes to the exercise-output claims, as the repair record planned. Its SHA-256 is `aa2df9cabf533bba543448ab7592874dfb5b4f6d0b8544c3b3d8cd96a9ad6609`; it holds 212 claims, 29 of them guidance with 68 author premises, 90 sources and 5 `lab_run` claims. Its parent is the round-1 seed (SHA-256 `203b2316f618700cc47e926602a24bdac551076fc10ffb4c9464d9a412bdabf5`), and the prior set is the [round-1 verdicts](2026-12-09-git-deep-dive-module-10-round1-source-verdicts.json) (SHA-256 `36c569e5e8893100543d8cddb9f91021bf86a62b85d5f160cd8af2ce478d89e7`). [Canonical seed](../../citation-seeds/prerequisites-git-deep-dive-module-10-gitops-bridge.json)

The builder on main produced packet SHA-256 `76d83cd3334f7715a5343fafd9f1a80739099bccebfa3765bbe03a6851fc84a8` with `--reverify GDD10-094 --reverify GDD10-099 --reverify GDD10-G17`, the three claims the rejected round-1 attempt `b10a` had judged differently. Lineage: census scope `changed` (lines 24 to 276, 294 to 303, 321 to 378 and 672 to 675); removed claims `GDD10-059` and `GDD10-079`, both cut from the page by the repair; 123 re-verified (47 affected, 36 touched, 20 source_changed, 12 guidance_label_changed, 6 added, 2 requested) and 89 carried. `GDD10-G17` is counted under `guidance_label_changed`, since its advice-label line moved. The 11 reduced packets were built at unpublished commit `a185a370dfc64593d71aff090642fc548015b399`, and every batch was pinned to it.

## Lab and editorial evidence

The main-push **Lab proofs on kind** run `48212079480` (job `147997892838`, attempt 1) concluded `success` at `1595f8e24a0ab87fe0a7236bf940159d351eb3c6`. Its artifact `16243926489` (`sha256:701ac9190e6ec250b62f0975319addea25ed0593fded75477c6215c97c3d4706`) records the proof `scripts/labs/proofs/gdd-10-gitops-bridge.json` bound to the page SHA-256 above. The seed binds five claims to its statements. `GDD10-132` cites the Task 4 `diff` stdout (block 5, statement 6). `GDD10-138` ("`git tag -v` prints the tag") cites block 6 statement 10 stdout, and the new `GDD10-185` (its "reports a good `git` signature" part) cites the same statement's stderr. The new `GDD10-186` (the last sentence of the Task 5 goal) cites block 6 verifications 5, 6, 7 and 10 (`state`). `GDD10-146` (the Task 5 success criterion) cites verifications 3, 5, 6, 7 and 10 (`state`). Verification 10 checks that `v1.0.1` names `HEAD`, that the tree is clean, and that the production render shows image `1.4.0` and `memory: 512Mi`. `receipt` and `check` verified the run, attempt, job and artifact against GitHub. [Lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48212079480/job/147997892838)

Editorial call ed4 is the fourth Gemini 4 Neon High call on this repair. The lead approved it and sequenced it after review round 3 of #4553; it ran pinned to the approved head `c9ce6543b96258400c8cb33c234471a0c8798cab`, whose page bytes landed. It returned `APPROVE`: D 37/40 (every D at least 4), L 21/25 (every L at least 4), 29 of 29 guidance claims approved and no MATERIAL finding (sealed reply SHA-256 `4c1d24944431b45323c705f36beb352e46cd09a4380a8c6c74118506c9b7d6b7`). This PR appends ed4 to the [fix-1 editorial](2026-12-09-git-deep-dive-module-10-fix1-final-editorial.md) and points the [guidance record](2026-12-09-git-deep-dive-module-10-fix1-guidance-editorial.json) at it. The guidance record binds the landed page digest and approves the 29 IDs the seed classes as advice, the same set as the verifier's advice classes. The same PR corrects the two P3 notes of #4553's review round 3: F12 (the editorial record's intro now says that ed3 bound the round-1-repaired bytes) and F13 (the repair record now says four external sources were captured).

## Validated batches

All accepted replies came from GPT-6.2 Sol (OpenAI) on Codex at high effort, read-only, pinned to the unpublished packet commit, the verifier identity of round 1. At most two batches ran at once, every launch went out below a 1-minute load of 16, and the inbox was checked before each launch. Every prompt said to read each snapshot digest from the packet field, to quote within one source line, to keep rationales to at most 80 words and to reply with the JSON object only. The batch holding lab claims also said to include `lab_observation`. Two attempts were refused and rerun as new attempts, never repaired. Attempt `b05a` (nonce `82fd56a6a47b49988d427023524d82d2`) exceeded the 24 KiB reply limit at 28,132 bytes (`reply_too_long`); its rerun `b05b` carried a stricter length budget. Attempt `b11a` (nonce `3daf0e68748449d79b1a1a358b3cb275`) split one recorded verification command into two quotes (`lab_run_quote_mismatch`); its rerun `b11b` was told to quote each verification command whole. Both rejected replies parse as JSON and judged every claim and premise SUPPORTED, the same verdicts as their accepted reruns; they are not counted.

| Batch | Task | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-38-gdd10fix1-b01a` | `69d80267c8ef4b4e881a7eb92676f2f8` | 12 | 0 | 0 | 0 |
| 2 | `turn-kd-38-gdd10fix1-b02a` | `3e86d6a714bf49e5a328c41595dcefa9` | 12 | 0 | 0 | 0 |
| 3 | `turn-kd-38-gdd10fix1-b03a` | `7b04854a73fd4784bb65f40b81e9b712` | 12 | 0 | 0 | 0 |
| 4 | `turn-kd-38-gdd10fix1-b04a` | `f8cbebd747344912b34ffb4530edabaa` | 12 | 0 | 0 | 0 |
| 5 | `turn-kd-38-gdd10fix1-b05b` | `45a24118829f460cbae3ae9a9000e09b` | 12 | 0 | 0 | 0 |
| 6 | `turn-kd-38-gdd10fix1-b06a` | `eb919984e1974c08b10e817c22c8393f` | 12 | 0 | 0 | 0 |
| 7 | `turn-kd-38-gdd10fix1-b07a` | `700138cf82e94e4eb58d1f9cf94310b3` | 11 | 1 | 0 | 0 |
| 8 | `turn-kd-38-gdd10fix1-b08a` | `ca9fc2563b2d4fb6a631d7dae46154f9` | 12 | 0 | 0 | 0 |
| 9 | `turn-kd-38-gdd10fix1-b09a` | `f0c3a537ffdd40bc817b0ee18b8b4930` | 12 | 0 | 0 | 0 |
| 10 | `turn-kd-38-gdd10fix1-b10a` | `b4cdf232cec14c73bbf0cef185995045` | 12 | 0 | 0 | 0 |
| 11 | `turn-kd-38-gdd10fix1-b11b` | `72c557bf3fed4a0e81907a21095af08c` | 3 | 0 | 0 | 0 |

Each accepted reply passed the packet binding, coverage, attested model and literal quotation checks, including the citations on the one negative judgment. Batch 1 checked its 12 claims and the changed-line census.

## Verdict flip and adjudication

`GDD10-078` (the comparison table's "Cluster credentials" row, page line 269) kept its round-1 claim digest because only its block changed. Round 1 (`turn-kd-38-gdd10r1-b08a`) had supported it; batch 7 of this round judged it UNSUPPORTED:

> The snapshots support CI writing to Git and the controller applying to Kubernetes, but do not establish that the applying controller itself needs repository read access. In Flux, the GitRepository source clones Git and the Kustomization watches its artifact.

The first receipt run refused with `verdict_flip` naming only `GDD10-078`. One adjudication packet (`batch --adjudicate GDD10-078`) went to Gemini 4 Neon High on AGY, read-only and pinned to the same commit, task `turn-kd-38-gdd10fix1-adj078a`, run nonce `a27b5944058e48d8a8ce9b25731e8783`, which saw neither earlier verdict. Google is outside the author's family (Anthropic) and the verifier's (OpenAI). The route attested `gemini-4-neon-high`, and the reply passed the packet binding, candidate, digest and literal quote checks. It judged the claim SUPPORTED:

> In page context, the push-pipeline cell restates the lesson's stipulated definition. For a pull-based controller, Argo CD's auto-sync doc confirms the CI pipeline commits and pushes manifest changes to Git, Argo CD's overview describes a Kubernetes controller reading desired state from Git, and Flux's Kustomization spec confirms the controller runs in a cluster, applies via the cluster admin account, in-cluster ServiceAccount, or KubeConfig Secret, and uses read-only Git access.

## Receipt and ledger check

`merge-batches` wrote the combined verdicts (SHA-256 `9a0f55a9a07b68cc2c9ff39f113353a4da79076a4a7ae747510d02abaf65e0f3`) from the 11 accepted batch attempts and the adjudication attempt. `receipt` exited 0 and wrote the receipt (SHA-256 `aee41d91d7d9e778c845cde80572e9055f4dc027a680376891b7621db9286648`). Its inputs were the seed, the packet, the retained captures, the guidance record, the prior seed and verdicts and those 12 attempts. The direct `check` with retained captures exited 1 with `refused: live ledger needs exactly one page row`: main at `dea877845750ef380bf5a72c33dda441b0fe9539` has no row for this lesson (ledger SHA-256 `1205c59c851728b7f38285c30c9393d9750006d4a59f397a903849f8ac346de6`). The unchanged `check()` function returned `accepted: true` and `reasons: []` when given those ledger bytes with one in-memory row for the lesson path (overlay SHA-256 `56d7f50e94e7ecb75122e6a4ac65e3d6452e254ee2268a2b09a3487837cfddb0`). It reported raw-byte verification against the retained captures, including redaction re-derivation, and lab-run verification against the GitHub workflow run, attempt, job and retained observation. A negative control, the same receipt with `GDD10-001` set to CONTRADICTED, was refused: `claim GDD10-001 is not SUPPORTED (CONTRADICTED)`. No ledger row was committed; the ledger writer records the row later.

## Deployed smoke

The active Pages deployment, run `48215280277` at `96651ee58cfb41c53f050ade47749584a381ca5e`, served the landed lesson with HTTP 200 at 2026-12-09T02:56:55Z. All 5 expected strings were present: the title, the scenario's new stipulation, the worked example's answer, the restored-state advice and the stale-approval sentence. The HTML SHA-256 is `92a3c830e6ccc4237f743219a42190424354d570382dde662a8762364dea43a7`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48215280277) · [Deployed smoke](2026-12-09-git-deep-dive-module-10-fix-round-1-deployed-smoke.json)

The Prerequisites lead owns acceptance and the later ledger adoption.
