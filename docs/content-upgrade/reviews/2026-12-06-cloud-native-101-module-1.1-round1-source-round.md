# Cloud Native 101 Module 1.1 source round

The builder refused a source acceptance receipt with `claim_verdict`. The verifier judged all 53 seeded claims. The set contains 48 supported, 5 unsupported, 0 contradicted, and 0 unreadable. The whole-page census found 0 material omissions. [Combined verdicts](2026-12-06-cloud-native-101-module-1.1-round1-source-verdicts.json)

## Frozen page and evidence

- Repair PR #4269 merged at `25b9a2324c2e2c9f33555b9929d5134138c8c589`. The lesson has blob `bd098168b51178467476e407ccf6c569334d4c27` and SHA-256 `c242852d3a7ab2eec2fa27ba085021568cb9e9680f428fd3578e737635ea6aa4`. [Repair PR #4269](https://github.com/kube-dojo/kube-dojo.github.io/pull/4269) · [Lesson](../../../src/content/docs/prerequisites/cloud-native-101/module-1.1-what-are-containers.md)
- The seed has SHA-256 `43741c9a3d34272b2a39bc9e28488eba9fe02ab8fdcbf49c5900b5e419053097` and no parent verdict set. The packet rebuilt byte for byte from main, with SHA-256 `fc048b61dc8f1c33bfbd856542535008d293db53cc9dddd8439101969df64655`. It binds 53 claims, three Git snapshots and 33 external snapshots. All 33 external snapshots reproduced from the retained raw captures, including the redactions on one snapshot. The module verifier passed its command-output arithmetic check. [Seed](../../citation-seeds/prerequisites-cloud-native-101-module-1.1-what-are-containers.json) · [Repair record](2026-12-06-cloud-native-101-module-1.1-source-repair.md)
- The final independent editorial review approved the same page bytes at 34/40 for the lesson and 21/25 for the lab. Its reply SHA-256 is `9e564e1fcfba082e194318ec959b8bd1688a16e2e877c664598e146639441497`. [Final editorial record](https://github.com/kube-dojo/kube-dojo.github.io/pull/4269#issuecomment-7456858336)
- The hosted Linux Docker exercise passed all nine blocks and 22 statements. The proof SHA-256 is `6a884bcf44acadc541b904c3b97d399f1a652d5efdaba3434a808b8b39afa25a`. [Hosted lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47644575444/job/146066438128)
- The live lesson returned HTTP 200 and matched all five expected strings. The recorder matched the deployment's lesson bytes to the round input. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47654932606)
- [Deployed smoke](2026-12-06-cloud-native-101-module-1.1-round1-source-deployed-smoke.json)

## Independent source verification

All five batches used attested Claude Opus 5.5 through native Claude Code on the same packet commit, `84bac3645af348706e18aa3d8f83db69b0df5e77`. Batch 1 checked the full lesson for omitted claims. The stream driver authorized the account change at 13:48:06 UTC on December 6, 2026. Batches 1–3 used account a and batches 4–5 used account b. The builder validated one model and family across all five replies. The round reached two concurrent batches before an admission delay, then ran one at a time.

| Batch | Account | Run nonce | Supported | Unsupported | Contradicted | Unreadable | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | a | `f9936748727f4f208b35f9e08ed823f3` | 10 | 2 | 0 | 0 | 0 |
| 2 | a | `30cbb932fe55482f987bc8eef8b510cd` | 12 | 0 | 0 | 0 | 0 |
| 3 | a | `7ad8c66f5f694774906f1abbe31faf20` | 11 | 1 | 0 | 0 | 0 |
| 4 | b | `5fe2740798bc4954ae8f4726b0608795` | 10 | 2 | 0 | 0 | 0 |
| 5 | b | `9e24838d235c4b0eb21ee88360a4874e` | 5 | 0 | 0 | 0 | 0 |

The combined verdict SHA-256 is `43b41137fa552d168dfccc6569287248092dbe768e98fcae0047dfa3c1177462`.

## Findings for repair

### CN11-005 · Kernel definition source coverage

Lesson line 49. Verdict `UNSUPPORTED`.

> Container-shares-host-kernel and VM-boots-own-OS-with-own-kernel are supported, and 'pretending to be a whole computer' covers virtual hardware. But the bolded kernel definition says it 'manages processes and hardware'; the retained Docker source only calls the kernel 'the core of the operating system that talks to the hardware', and multi-platform does not define the kernel. Nothing retained supports kernel process management.

### CN11-010 · Docker host-port binding evidence

Lesson line 64. Verdict `UNSUPPORTED`.

> Network namespaces isolate network devices and port numbers, and Docker -p maps a host port to a container port, supporting the first three sentences. The final assertion, that two containers published on one host address must use different host ports, is not stated in either retained source; neither port-publishing nor network_namespaces(7) mentions host-port conflicts or uniqueness per host address.

### CN11-035 · Lab image command behavior and timing evidence

Lesson lines 196–201. Verdict `UNSUPPORTED`.

> Create and start are supported: create makes a container without starting it and prints its ID, and start starts it. The 'sleep 3600 ... for up to an hour' qualifier is missing. The only sleep source is Debian bookworm's BusyBox man page, which lists optional s/m/h/d suffixes but does not say a bare number means seconds. No retained source shows that Alpine 3.23's sleep is BusyBox. The proof script is expected output, not observation.

### CN11-037 · Lab PID namespace and observed output evidence

Lesson line 216. Verdict `UNSUPPORTED`.

> pid_namespaces(7) supports the generic mechanism (first process in a new PID namespace is PID 1; a process has one PID per namespace layer), and top_unix.go shows docker top runs host ps over the task's PIDs. No candidate establishes that Docker gives this container its own PID namespace with `sleep` as its first process, or that the engine-side PID differs; exec docs are not a candidate. The proof JSON only states expected checks, not observed output.

### CN11-040 · Docker exec exit status and confirmation evidence

Lesson lines 236–242. Verdict `UNSUPPORTED`.

> create (prints ID, not started), start, test ! -e semantics with STDOUT unused, and && gating on zero exit status are supported. But the && runs in the host shell after `docker container exec`; no candidate states that docker exec returns the inner command's exit status, so 'prints the confirmation only after that check succeeds' lacks support. The proof's expected output is not observed output.

The five findings require a separate repair under #2278 before the lesson can receive source acceptance.
