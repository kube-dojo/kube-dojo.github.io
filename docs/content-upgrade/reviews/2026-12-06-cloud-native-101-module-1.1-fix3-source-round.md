# Cloud Native 101 Module 1.1 second fix source round

The builder refused a source acceptance receipt with `claim_verdict`. The verifier judged all 53 seeded claims. The set contains 52 supported, 1 unsupported, 0 contradicted, and 0 unreadable. The changed-context census found 0 material omissions. [Combined verdicts](2026-12-06-cloud-native-101-module-1.1-fix3-source-verdicts.json)

## Frozen page and evidence

- Repair PR #4284 merged at `c5744261598b82334b6150a5b46cff92d6ef841a`. The lesson has blob `d9df52c4f016a266f86e9a64ef1cfab7d978f3f6` and SHA-256 `2a8e43dfc8e684ba1cba3482923473ccb0c59715787d46312b8b6cdb982dd07a`. [Repair PR #4284](https://github.com/kube-dojo/kube-dojo.github.io/pull/4284) · [Repair record](2026-12-06-cloud-native-101-module-1.1-fix3-source-repair.md) · [Lesson](../../../src/content/docs/prerequisites/cloud-native-101/module-1.1-what-are-containers.md)
- The seed has SHA-256 `c10e3b34ed8982d06e9e28984bdbb9bff1bb00e4db36f1093bcebb1dcb743ab5`. Its parent seed SHA-256 is `41b9934c4ca5aaf9c72d1f0f0d3e5e1697a72157c62910059d8233f8c9d3f3e8`. The prior verdicts have SHA-256 `08eb6e2e73b959317ef1050b6fe023d1da0d013d50b8b974a03b631d60d2a64d`. [Seed](../../citation-seeds/prerequisites-cloud-native-101-module-1.1-what-are-containers.json) · [Prior verdicts](2026-12-06-cloud-native-101-module-1.1-fix2-source-verdicts.json)
- Main's builder rebuilt the packet byte for byte as the repair packet, SHA-256 `2811e661d068eb160bfb5587274c8589fd6e490f74b584eb5be4e2c940ab2542`. It carries 0 judgments and re-verifies all 53 claims: 9 `source_changed` and 44 `prior_not_independent`, because the repair's author family equals the prior verifier's. Batch 1 checked the changed context, lines 220–253, for omissions. All 34 raw external snapshots re-derived from the retained captures, including the redactions on two snapshots.
- The final independent editorial review approved the same page bytes at 34/40 for the lesson and 22/25 for the lab. Its reply SHA-256 is `14ca7c76a21e685e6ce001f4d2a7949e2a9674d8c2e553227a895c0fe8431302`. [Editorial record](https://github.com/kube-dojo/kube-dojo.github.io/pull/4284)
- The hosted Linux Docker exercise passed all nine blocks and 22 of 22 statements on the same page SHA-256. The proof SHA-256 is `77badcf070d1921b9a2ff4ba7f96fbcac718df5ea807bd45910bc4280c28f3ca`. [Hosted lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47681697218/job/146183994332)
- The live lesson returned HTTP 200 and matched all five expected strings. The recorder matched the deployment's lesson bytes to the round input. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47688446504)
- [Deployed smoke](2026-12-06-cloud-native-101-module-1.1-fix3-source-deployed-smoke.json)

## Independent source verification

All five batches used attested Gemini 4 Neon High through AGY, read-only, at packet commit `253ab270d2b3f57b430951b0eb2a7ea705c255c4`. The verifier family is independent of the repair author. Two batches ran at a time. The verifier supported 52 of the 53 re-verified claims, including CN11-040, the prior round's only negative. CN11-022 changed from supported in the prior round to unsupported at an unchanged claim digest. The builder records no `verdict_flip` for it, because its prior judge shares the repair author's family. The round counts it as one flip for the driver to decide.

| Batch | Route | Run nonce | Supported | Unsupported | Contradicted | Unreadable | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | AGY | `3ac10a32344648729cc51b23c8a6249c` | 12 | 0 | 0 | 0 | 0 |
| 2 | AGY | `f97a1593b32d46fdaa436e6731506dcf` | 11 | 1 | 0 | 0 | 0 |
| 3 | AGY | `28bc5409ad374cdfb0c37c3e1fd95fe4` | 12 | 0 | 0 | 0 | 0 |
| 4 | AGY | `41ad0f52a0cb4657abb0fb46b635de65` | 12 | 0 | 0 | 0 | 0 |
| 5 | AGY | `883c3d478fcc463b816b60879a69d84a` | 5 | 0 | 0 | 0 | 0 |

The combined verdict SHA-256 is `8e30b233f90ae3dfd66077094c4a62df2c62fa53e63c798b089badc2377f562c`.

## Findings for repair

### CN11-022 · OCI runtime definition and process start (source coverage)

Lesson lines 114–116. Verdict `UNSUPPORTED`.

> OCI Image Spec supports that OCI defines an image format specification, and config-linux.md references the Open Container Initiative Runtime Specification for Linux-specific isolation settings (namespaces, cgroups, devices, seccomp). However, no retained candidate source defines 'container runtime' as the software that sets up the container and starts its process, nor does the retained config-linux.md specify how a runtime starts a process (it only links to unretained config.md#process and runtime.md#start, and What is a container? only mentions language runtimes).

CN11-022 still needs a retained source that defines a container runtime and its start of the container process before the lesson can receive source acceptance under #2278.
