# Cloud Native 101 Module 1.1 fix source round

The builder refused a source acceptance receipt with `claim_verdict`. The verifier judged all 53 seeded claims. The set contains 52 supported, 1 unsupported, 0 contradicted, and 0 unreadable. The whole-page census found 0 material omissions. [Combined verdicts](2026-12-06-cloud-native-101-module-1.1-fix2-source-verdicts.json)

## Frozen page and evidence

- Repair PR #4275 merged at `9618169774aecb957aaa3046858a5d50408a5288`. The lesson has blob `6eae5bfe193203af8df78a1a78573675e1db97e6` and SHA-256 `90f97ebc94f6d4aa17cd9d137dafa6b4287f0f3de487c41ec4603c55bc94b2de`. [Repair PR #4275](https://github.com/kube-dojo/kube-dojo.github.io/pull/4275) · [Lesson](../../../src/content/docs/prerequisites/cloud-native-101/module-1.1-what-are-containers.md)
- The seed has SHA-256 `41b9934c4ca5aaf9c72d1f0f0d3e5e1697a72157c62910059d8233f8c9d3f3e8`. Its parent seed SHA-256 is `43741c9a3d34272b2a39bc9e28488eba9fe02ab8fdcbf49c5900b5e419053097`. The prior verdicts have SHA-256 `43b41137fa552d168dfccc6569287248092dbe768e98fcae0047dfa3c1177462`. [Seed](../../citation-seeds/prerequisites-cloud-native-101-module-1.1-what-are-containers.json) · [Prior verdicts](2026-12-06-cloud-native-101-module-1.1-round1-source-verdicts.json)
- The rebuilt packet matched the repair packet, SHA-256 `718ef1247dcd18254f180515dc0269c3fa7be04ebc369f14c45ffc2e31da5085`. It carries 38 judgments and reopens 15, including all five unsupported claims from the first round. Batch 1 checked the changed context for omissions. All 34 raw external snapshots reproduced, including the redactions on two snapshots. The module verifier passed its command-output arithmetic check.
- The final independent editorial review approved the same page bytes at 34/40 for the lesson and 22/25 for the lab. Its reply SHA-256 is `7527cf12fb61af7c1a4422c1346abc2447480125527c67b6049a21bcae92f2aa`. [Editorial record](https://github.com/kube-dojo/kube-dojo.github.io/pull/4275)
- The hosted Linux Docker exercise passed all nine blocks. The proof SHA-256 is `e7f42cb4ff67f30d932860d8ec4638731a007bfc56edcc1899fdedb52a4e6486`. [Hosted lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47662994459/job/146124541108)
- The live lesson returned HTTP 200 and matched all five expected strings. The recorder matched the deployment's lesson bytes to the round input. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47673708264)
- [Deployed smoke](2026-12-06-cloud-native-101-module-1.1-fix2-source-deployed-smoke.json)

## Independent source verification

Both new batches used attested Claude Opus 5.5 through native Claude Code on account b at packet commit `8d425206b043c9b3d13d9ad090ee1e179a468a43`. The two batches overlapped. All 38 carried judgments remained supported. The verifier supported 14 of the 15 reopened claims. Four of the prior round's five unsupported claims are now supported. The round has zero verdict flips at unchanged claim digests.

| Batch | Route | Run nonce | Supported | Unsupported | Contradicted | Unreadable | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | Claude Code, account b | `c2ef8e8bfa4d46b19b8145dc9bd59896` | 12 | 0 | 0 | 0 | 0 |
| 2 | Claude Code, account b | `20e7bdf11d054913a5071383ea54de94` | 2 | 1 | 0 | 0 | 0 |

The combined verdict SHA-256 is `08eb6e2e73b959317ef1050b6fe023d1da0d013d50b8b974a03b631d60d2a64d`.

## Findings for repair

### CN11-040 · Docker exec exit status and confirmation evidence

Lesson lines 236–242. Verdict `UNSUPPORTED`.

> Most parts are supported. The create reference says the container ID is printed to STDOUT and that start can start the container later. Exec runs a command in a running container. POSIX test says '! expression' is true when the expression is false, '-e' is false when the pathname cannot be resolved, exit status 0 means true, and STDOUT is 'Not used'. That makes 'test ! -e' succeed silently when the note is absent. POSIX AND lists run command2 only when command1 exits with status zero. However, the step tells the learner to rely on the printed confirmation. That requires `docker container exec` to return the in-container command's exit status to the host shell. No retained exec page or Docker CLI page says so; neither mentions exit status or exit codes. So the sources do not establish that the confirmation appears exactly when the note is absent.

CN11-040 still needs independent evidence for Docker's exit-status propagation before the lesson can receive source acceptance under #2278.
