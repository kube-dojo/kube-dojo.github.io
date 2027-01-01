# Docker Fundamentals correction: source check

All 120 claims of the corrected lesson are supported, and the last whole-page check named no statement without a claim. `build_source_receipt check` returned `accepted: true` with every external source rebuilt from its stored copy. The lead of epic:13636 accepted the pending-deployment route for these bytes (`message_9c7148d73bff438985f2d61afb01ba24`, 2027-01-01T16:29:38Z). The published page is not accepted: `deployed_smoke` stays pending until a separate pull request adopts the live check.

| Item | SHA-256 |
| --- | --- |
| Lesson | `029c0e3b529c756c058b70d38b0150175677b243b07bba36f6690d01a7e3f8ac` |
| Citation seed | `631651a1fabf0e383671eb037afae6f7b54b87009c13054940f4a0e7eec098dd` |
| Lab proof | `154c0cad74393abaf3eaf43c2a0ad9ab7206982cc973d26aced73e77bf06533d` |
| [Line decisions](2027-01-01-cloud-native-101-module-1.2-correction-round3-line-dispositions.json) | `42e8311bbd460c2e92e151b7f881515cad728be96f7406110ae1b22429f7f35b` |
| [Verdicts](2027-01-01-cloud-native-101-module-1.2-correction-round4-source-verdicts.json) | `1874ab643cbfba54d161eeaed97a7e7e93da628f46f91fdbd9862eea2cabf3a1` |
| [Source receipt](2027-01-01-cloud-native-101-module-1.2-correction-source-receipt.json) | `ea8a97506e0186de5b1ad66dbb328aa5335d3cb85949afc5fc7ce35829d6bd00` |
| [Editorial reading](2027-01-01-cloud-native-101-module-1.2-correction-editorial-2.md) | `95ac196d00fc5c33fa2b870f3db1b91a7f26b4f948582fad174224a1a62868c5` |
| [Advice approval](2027-01-01-cloud-native-101-module-1.2-correction-guidance-editorial.json) | `3d1ea2c995e3054f119b77b163c9ac61544846889a685b44a1d6d15ef37a4543` |

The readers were `gpt-6.2-sol` (family `openai`), one separate task per portion. Each had only its own portion in its checkout, and its prompt named no earlier verdict. The author family is `anthropic`.

## Round 1

[Round 1](2027-01-01-cloud-native-101-module-1.2-correction-round1-source-round.md) judged 64 claims on the earlier page: 46 supported, 17 unsupported, 1 contradicted. Two of the refusals reversed an accepted verdict for the same words and sources. `gemini-4-neon-high` (family `google`) decided both without seeing either verdict. The result is in the [decided set](2027-01-01-cloud-native-101-module-1.2-correction-round1-adjudicated-source-verdicts.json).

| Claim | Accepted before | Round 1 | Decision | Task and nonce |
| --- | --- | --- | --- | --- |
| CN12-056 | SUPPORTED | UNSUPPORTED | SUPPORTED | `kd-l49-5206-read-adj-056`, `f3c7da0aeca249628a9e2f0d5265243c` |
| CN12-060 | SUPPORTED | UNSUPPORTED | UNSUPPORTED | `kd-l49-5206-read-adj-060`, `e05f78fb132143d9811f2297b09023a1` |

Four lines of the lesson then changed: 229, 232, 235 and 288. They no longer say that objects found later belong to the learner, and no longer ask for a pause that the pasted block does not give. No command changed. The [hosted lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/53159628628/job/164617098026) passed on the changed page before round 2 started.

## Round 2

46 claims were open: the 17 that were still refused, claims that cite the changed page or stand in its changed section, claims whose source had no stored copy and was captured again, and 2 new claims.

| Portion | Task | Run nonce | Claims | Seconds |
| --- | --- | --- | --- | --- |
| 1 | `kd-l49-5206-read-c1` | `abd6c4aa18014489a3a8ede9c39bdc15` | 12 | 249.998 |
| 2 | `kd-l49-5206-read-c2` | `11fecf392e184c6ab3f464e1d16d01e2` | 12 | 347.238 |
| 3 | `kd-l49-5206-read-c3` | `1b5bdd3c7ec24e73aff3648cedd53bed` | 12 | 342.095 |
| 4 | `kd-l49-5206-read-c4` | `cb2b3815a7ab4c1cb74b527a0d06e88f` | 10 | 247.722 |

41 were supported and 5 were not. Each of these lacked a source for one part:

| Claim | Reader's reason |
| --- | --- |
| CN12-022 | The candidates explain USER and parent-directory write checks. They do not identify the lab app’s greeting input, its listener or its actual USER setting. |
| CN12-054 | The endpoint, version, port conflict and credential risk are documented. The resource grouping part of P4 lacks direct support. |
| CN12-074 | The app raises SystemExit with the stated message and the replacement sets a greeting on the same image. The candidates explain exit code 1 and stderr logging, but do not document that .State.Status returns the literal exited. |
| CN12-076 | The lab sets the greeting, command, file and shared host port. The inspect reference documents templates but does not establish that .Config.Env contains the assignment or that this template prints the expected line. |
| CN12-083 | The candidates document service fields, port mapping, command lists and the HTTP calls. None explains the YAML literal block scalar \| that must preserve the indented Python program as one argument to -c. |

The whole-page check named 9 task lines without a claim. All eleven lines or sentences of that kind got one.

## Round 3

16 claims were open: the 5 refused ones with the missing source added, and 11 new ones. All were supported.

| Portion | Task | Run nonce | Claims | Seconds |
| --- | --- | --- | --- | --- |
| 1 | `kd-l49-5206-read-d1` | `bf94c2885b1e49109e33586c237d4879` | 12 | 243.286 |
| 2 | `kd-l49-5206-read-d2` | `ed73b3fe591c434caee37d81a1a398fe` | 4 | 195.737 |

## Round 4

One claim was open. In round 3, CN12-076 cited the complete API file of Docker 28.0.4 for the `NAME=value` form of an environment entry. GitHub's push protection refuses that file because it holds a sample swarm key. CN12-076 now cites three small files instead, and a new reader supported it. The other 119 verdicts carry over.

| Portion | Task | Run nonce | Claims | Seconds |
| --- | --- | --- | --- | --- |
| 1 | `kd-l49-5206-read-e1` | `19889a80812743c69cad08e5126ab69d` | 1 | 104.916 |

The round 3 seed (SHA-256 `7c9bfd7d2f6143c257f8fc1542e72d179c8d66b430d8c88cb6f52d1e85e2e574`) is therefore not in the repository. It differs from the final seed only in the sources of CN12-076 and its own build data. The editorial reading names a local commit that holds that seed; the lesson bytes are the same.

## Limits

- The lab ran on Linux with Docker 28.0.4. macOS and Docker Desktop were not tried.
- The editor's three P3 notes are optional and not applied.
- The live page is not checked yet. The pending-deployment route does that after landing.
