# Modern DevOps 1.2 GitOps source fix round 5

The source receipt passed. The combined verdicts support 127 of 127 claims and 50 of 50 guidance premises. There were zero unsupported, contradicted or unreadable judgments, zero omissions and zero verdict flips. [Combined verdicts](2026-12-09-modern-devops-module-1.2-fix-round-5-source-verdicts.json) · [Source receipt](2026-12-09-modern-devops-module-1.2-fix-round-5-source-acceptance.json)

## Frozen inputs and verification

The seed-only repair landed in [PR #4610](https://github.com/kube-dojo/kube-dojo.github.io/pull/4610) at `0e3994e9339898bbfc32b21d1ae2ca76c529373b`. GPT-6.2 Sol (OpenAI, Codex) authored it. Lesson blob `3191179d8fdf4892f7901f1f324a4b63e101cc31` has SHA-256 `d214b63aabfd77b324e17b4f2130d815e4dd6f090344c1705c8215a62587169b`. The repaired seed has SHA-256 `b93db28a3bc973e5e6eee02cf102a994751d25f5986da08e59586b8354644e15` and names the exact lab commit `fad76954eae6d3dac18828cd23015e660df519cd`.

The parent seed SHA-256 is `424dc5808d2443925d80b8b91950507354299e4ae30e6ec4c02f66914d7e36a1`. The [round-4 verdict set](2026-12-09-modern-devops-module-1.2-fix-round-4-source-verdicts.json) has SHA-256 `eb7bbbc6b7c39f97bfdaa4240e0e78de245d09e8549928dd47334c01be774ba7`. The `packet` command with `--full-census` returned a whole-page census, 115 carried judgments, 12 assigned claims and no candidate coverage gaps. The full packet SHA-256 is `dc9c6137563ffd67df487d19f03dae9233d9a74c5d7ef726ae0967fa5f12ea57`.

Claude Opus 5.5 (Anthropic, native Claude Code) supplied the read-only batch. The validator checked the run identity, model attestation, pinned head `38b63e731a8d7c8cd71b8460278c289b0c33788e`, sealed reply SHA-256 `28088b2328c489f886f613f440e088a8db7911e1ed58088890b241a892b78151`, candidate membership, per-source digests and one-line quotes. The single accepted attempt supported all 12 assigned claims. Its first wait window expired while the verifier was running, and the same task and nonce returned the validated result. There were no rejected provider attempts.

## Editorial, lab and deployment

Gemini 4 Neon High (Google, native AGY) scored the unchanged lesson 35/40 and lab 22/25. All dimensions met their floors, and 18 of 18 guidance IDs were approved. The source verifier classified the narrowed C046 as factual. [Editorial record](2026-12-09-modern-devops-module-1.2-fix-4-editorial.md) · [Guidance editorial](2026-12-09-modern-devops-module-1.2-fix-4-guidance-editorial.json)

The main-push kind job tested `fad76954eae6d3dac18828cd23015e660df519cd`. Artifact `16279416671` has ZIP SHA-256 `9919d662bf6396e763644ffacb2b86dd8a3dcdb84e693583300c13f2c6c4c448`. The checked proof SHA-256 is `5f0b3ad89a8e6b5e2b87359d576198d7b6cf6ebed8e290d6d2a68d2b4127af2e`. All six blocks passed, and the statement bound to L001 verified two ready replicas. Both the page and proof bytes match the tested commit. [Lab run and job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48288785062/job/148250430008)

The deployed lesson returned HTTP 200 after the Pages run for `0e3994e9339898bbfc32b21d1ae2ca76c529373b`. All five HTML checks passed. HTML SHA-256 is `5bb9a03260dac920aea1081056353d7d5e8817fe13722703f6d21e3e57cdb111`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48304859394) · [Deployed smoke](2026-12-09-modern-devops-module-1.2-fix-round-5-deployed-smoke.json)

## Receipt replay and control

The receipt SHA-256 is `f0122c03553d2cc8c95a4e2534a1a9d6fa20bc4185f7bd95bdf4d79986803dfd`. The builder replayed 84 retained upstream captures, re-derived the redactions on three of them and verified the hosted observation. The direct `check --captures-dir` exited 1 with `refused: live ledger needs exactly one page row`. Replaying the same `check()` against an in-memory copy with one row accepted the receipt with an empty reason list. Changing C046 to CONTRADICTED in the control produced `claim_verdict` and `claim MD12-C046 is not SUPPORTED (CONTRADICTED)`. The live ledger SHA-256 remained `af5af32bb54a2595e9103763543351968c4e04ac4a5810499bac2e3f3585267b`. The overlay and control evidence has SHA-256 `322883d131955887566764847444075b5b6c7bdbab816b07593a1f6e6e1e0fe5`.

## Claim families

| Class and members | Disposition |
| --- | --- |
| A. Git repository discovery and output, C046 (prior I1), C047-04 | Git v2.56.1's command table registers `rev-parse` without repository setup. Its implementation handles `--local-env-vars` before repository setup and prints each name with a newline. Both claims bind the two sources. |
| A. Docker context endpoint, C047 and C057-03. G015.P1/P4/P5/P6/P7 already had evidence. | Setup and Cleanup now both bind the daemon reference for the `unix://` scheme. The same candidate sets already cover reading the active context. G015's existing Docker CLI reference identifies the scheme and its versioned CLI implementation covers the selected context. |
| A. Generated kind context, C046, C046-H1 and C047-02 | These claims bind kind v0.33.0's kubeconfig export and conversion, which set the context from the `kind-` cluster key, and kubectl's context and namespace selection flags. |
| A. Docker container ID, C046 (prior I7), C047-11, C057-04. G017.P2 already had field evidence. | The pinned API type uses JSON `Id` for `ID`. The daemon maps it to the inspected container's ID and Docker's formatter falls back to the raw JSON map. The setup guard additionally binds container creation, name reservation and the generator's hex encoding of 32 bytes. Cleanup binds the same inspection semantics. |
| A. kind node naming and cluster listing, C047-10, C047-11, C057-04, C057-06 | The Docker provider names nodes from the cluster and role, while the first control-plane name has an empty numeric suffix. Setup and Cleanup bind the pinned CLI's line-per-name output and the Docker provider's cluster-label query where they consume that list. |
| A. Remaining setup controls, C045, C047-03, C047-05 through C047-09, C047-12, C048 | Kept each claim's established evidence. The kind and kubectl pins come from release, CLI implementation and install references. The individual claims cover `git -C`, Docker info templating and daemon ID, kind and kubectl version output, temporary directory/name construction, Git init/config, setup's Bash `printf`, and the Deployment fields and UID read. |
| A. Remaining cleanup and stretch, G017, C057, C057-02, C057-05, C057-07 through C057-09, C059, C064 through C064-05, C065 | Kept each claim's existing Bash and command references, including kubectl delete, kind delete, Git loose object modes and the filesystem guards. Stretch's Git operations, dry-run diff exit status and JSONPath image reads have scoped candidates. The checklist describes learner observations from the lesson, with the separate hosted run recording the actual execution. |
| B. Classification, C046, C046-H1 and C046-H2 | All shared seed IDs kept their declared kind and class from fix 3 to fix 4. C046 alone changed verifier class. It now quotes the factual setup description on line 264. H1 covers the factual setup hints on lines 272–274. H2 covers the cleanup assertion on line 276. G015 retains the labelled recovery advice on line 266 and its existing approval. The troubleshooting hint repeats that advice and the collision guard in C047-10. |
| Hosted observation, L001 | The success criterion on line 602 says the Deployment became ready at two replicas. The main-push run's block 2, verification 2, directly checks that the live Deployment reported two ready replicas. |

The earlier repair's reference-list F1 remains with the next page-changing visual-aid pass. That pass owns adding the inline `kubectl wait` reference to the lesson's Sources list.
