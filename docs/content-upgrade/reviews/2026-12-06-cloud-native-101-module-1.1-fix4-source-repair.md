# Cloud Native 101 Module 1.1 third fix-round repair (#2278)

The [second fix source round](2026-12-06-cloud-native-101-module-1.1-fix3-source-round.md) left one negative on **What Are Containers?**, and the builder refused the receipt with `claim_verdict`. This repair resolves it by adding retained candidates whose text states the sentence. The lesson bytes do not change. [Standing #2278 repair exception](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

## Frozen inputs and outputs

| Input or output | Value |
| --- | --- |
| Base | main `c025ad7428129de2510c1b70e3eb8f29571fed49` |
| Lesson before and after | blob `d9df52c4f016a266f86e9a64ef1cfab7d978f3f6`, SHA-256 `2a8e43dfc8e684ba1cba3482923473ccb0c59715787d46312b8b6cdb982dd07a` (unchanged) |
| Lab proof | blob `84bbcbcd8d3709d08e7969eac1ad24d742789084`, SHA-256 `77badcf070d1921b9a2ff4ba7f96fbcac718df5ea807bd45910bc4280c28f3ca` (unchanged) |
| Parent seed | SHA-256 `c10e3b34ed8982d06e9e28984bdbb9bff1bb00e4db36f1093bcebb1dcb743ab5`, the seed the second fix round verified |
| Prior verdicts | [second fix-round verdicts](2026-12-06-cloud-native-101-module-1.1-fix3-source-verdicts.json), SHA-256 `8e30b233f90ae3dfd66077094c4a62df2c62fa53e63c798b089badc2377f562c` |
| Seed after | SHA-256 `4810bcb2d9df1fac773c1e15d410ff5ffc9dfb9a0436b97baf6839fd64969abd`, 53 claims, 41 sources (38 HTTPS, 3 Git) |
| Scratch packet | SHA-256 `7bc1e344c7836131c1587418a62b07c2d3736560c75734932774bedd56892568` |

The seed and the packet come from main's builder, unchanged on this branch. `seed --parent-seed` and `packet --prior-seed --prior-verdicts` both exited 0. The packet has zero literal gaps and zero link gaps, and the seed has no coverage waivers.

## CN11-022 disposition

Lesson lines 114–116, verdict `UNSUPPORTED` in the second fix round:

> OCI Image Spec supports that OCI defines an image format specification, and config-linux.md references the Open Container Initiative Runtime Specification for Linux-specific isolation settings (namespaces, cgroups, devices, seccomp). However, no retained candidate source defines 'container runtime' as the software that sets up the container and starts its process, nor does the retained config-linux.md specify how a runtime starts a process (it only links to unretained config.md#process and runtime.md#start, and What is a container? only mentions language runtimes).

The claim text, span and kind are unchanged. Four pages of the OCI Runtime Specification at tag `v1.2.1`, the tag of the already-bound `config-linux.md`, are now captured and added as candidates. They are the pages the rationale names as missing, plus the specification's glossary. Each URL is the raw file at the tag on `raw.githubusercontent.com`, an allowlisted host, in the same form as the two OCI captures already bound.

| Capture | Retrieved (UTC) | Snapshot digest |
| --- | --- | --- |
| [`glossary.md`](https://raw.githubusercontent.com/opencontainers/runtime-spec/v1.2.1/glossary.md) | 2026-12-06 20:06:57 | `sha256:33428fda078ef264202515cecfd5f79e1516b878518489a7bc160fe2529e6caf` |
| [`spec.md`](https://raw.githubusercontent.com/opencontainers/runtime-spec/v1.2.1/spec.md) | 2026-12-06 20:06:58 | `sha256:d0c91a7d9ecb3a747c1eaa13a6fc1f5a21717c8bf7625883527783a14ba4b15b` |
| [`runtime.md`](https://raw.githubusercontent.com/opencontainers/runtime-spec/v1.2.1/runtime.md) | 2026-12-06 20:06:58 | `sha256:9976ff29ef0dd4a87972f7e5488c9c01ddf5ef8caf664155a14232d386a919b9` |
| [`config.md`](https://raw.githubusercontent.com/opencontainers/runtime-spec/v1.2.1/config.md) | 2026-12-06 20:06:58 | `sha256:85d4fd49e9d293324e593f29a139a0cef36376a0e33647a3532d3d7417e62ac3` |

Each quote below was checked by script against the retained text of a CN11-022 candidate in the new seed.

| Lesson statement | Quoted capture text |
| --- | --- |
| "OCI defines specifications for image format" | image-spec `spec.md`: “This specification defines an OCI Image”. runtime-spec `spec.md`: “The [Open Container Initiative][oci] develops specifications for standards on Operating System process and application containers.” |
| "and for configuring how a runtime starts an isolated process" | runtime-spec `spec.md`: “The Open Container Initiative Runtime Specification aims to specify the configuration, execution environment, and lifecycle of a container.” `glossary.md`, Configuration: “The \[\`config.json\`](config.md) file in a \[bundle](#bundle) which defines the intended \[container](#container) and container process.” `glossary.md`, Container: “An environment for executing processes with configurable isolation and resource limitations.” `config.md`: “This includes the process to run, environment variables to inject, sandboxing features to use, etc.” and “\*\*\`process\`\*\* (object, OPTIONAL) specifies the container process.” `runtime.md`, Start: “This operation MUST run the user-specified program as specified by \[\`process\`](config.md#process).” |
| "A **container runtime** is the software that sets up the container and starts its process." | `glossary.md`, Runtime: “An implementation of this specification. It reads the \[configuration files](#configuration) from a \[bundle](#bundle), uses that information to create a \[container](#container), launches a process inside the container, and performs other \[lifecycle actions](runtime.md).” `glossary.md`, Runtime caller: “An external program to execute a \[runtime](#runtime), directly or indirectly.” `runtime.md`, Create: “This operation MUST create a new container.” |

## Class census

Membership is computed by script from the parent seed and the verdict files of all three rounds.

### K1: the needed statement lives on a linked page that is not captured

Predicate: a claim's retained candidate links to another page of the same upstream document set, and the claim needs a statement that only that uncaptured page makes. A link scan of every retained Markdown capture found five claims whose candidates link to uncaptured pages. A rationale scan of every verdict in all three rounds found only CN11-022 judged negative for that reason now. The HTML captures keep no link targets in their extracted text, so the rationale scan is the check for them.

| Claim | Line | Second fix-round verdict | Disposition |
| --- | ---: | --- | --- |
| CN11-022 | 114–116 | UNSUPPORTED | Member. The four runtime-spec pages are added as candidates. |
| CN11-011 | 66 | SUPPORTED | Not a member. The quoted support is in retained text: mount(2), mount_namespaces(7) and `config-linux.md` (“the container will have an isolated mount table”). Unchanged. |
| CN11-016 | 88 | SUPPORTED | Not a member. The quoted support is in the retained image-spec `spec.md` (“a set of \[filesystem layers](layer.md)”), the Docker storage-driver page and the `docker image pull` reference. Unchanged. |
| CN11-020 | 103 | SUPPORTED | Not a member. The quoted support is in the retained `docker image pull` reference and the Docker Hub immutable-tags page. Unchanged. |
| CN11-049 | 310 | SUPPORTED | Not a member. The Sources bullet asserts only that its two links match their labels, which the retained captures show. Unchanged. |

Earlier members, already resolved: CN11-037 (first round, "exec docs are not a candidate") and CN11-040 (first fix round, "No retained exec page or Docker CLI page says so"). Both are SUPPORTED in the second fix round.

### K2: the lab proof as a candidate (6 members)

CN11-034, CN11-036, CN11-038, CN11-039, CN11-042 and CN11-043 list `scripts/labs/proofs/cn101-1.1-what-are-containers.json` as a candidate. All six were SUPPORTED in the second fix round. A lesson edit rebinds that file's `page_sha256` and reopens every claim that lists it. Removing the proof from their candidates would also reopen all six. This repair changes neither the lesson nor the proof, so all six are left untouched and carry.

## Seed, packet and batch plan

The new seed differs from its parent in these fields only:

- CN11-022's candidates, with the four new captures appended after its three existing ones.
- The four new sources.
- The `parent` record.
- `page_commit`, which the builder takes from `HEAD`: main `c025ad74…`.
- The author `evidence_ref`, which points to this record.

Every other claim keeps its text, span, kind, candidates and bindings.

| Reason | Count | Claims |
| --- | ---: | --- |
| `source_changed` | 1 | CN11-022 |
| carried | 52 | every other claim, each judged by Gemini 4 Neon High in the second fix round |

The packet has census scope `changed` and no changed ranges, because no lesson line changed and the prior set reported no omissions. The builder plans 1 batch of 1 claim (CN11-022) with 7 sources.

## Lab proof

The lesson and the proof are byte-identical to the ones that passed 22 of 22 hosted statements for #4284 ([hosted lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47681697218/job/146183994332)). `lab_proof.py check` exits 0 here and reports the proof bound to the lesson's SHA-256. This repair changes nothing under `scripts/labs/**`.

## Author and routing

Claude Opus 5.5 (Anthropic, native Claude Code) wrote this repair, the same identity and family as the seed's previous author. The commit that adds this record carries the `X-Agent: claude/turn-kd-31-cn11fix4` trailer. The 52 carried judgments come from Gemini 4 Neon High (Google), which is independent of the author family, so they carry without re-verification. The next round re-verifies CN11-022 with a verifier from outside the Anthropic family. CN11-022's claim digest changes with its candidates, so its new verdict is not a verdict flip.
