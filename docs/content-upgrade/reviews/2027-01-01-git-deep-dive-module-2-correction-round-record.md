# Advanced Merging correction: source check

All 246 claims of the corrected lesson are supported, and the last check of the changed sections named no statement without a claim. `build_source_receipt check` returned `accepted: true` against the accepted lesson on `main`, with all 63 external sources that were read again rebuilt from their stored copies. The live page is not checked yet.

| Item | SHA-256 |
| --- | --- |
| Lesson | `b1895e3904acbe4ec1d253279b4c63be95e0fe2d411a6bcc5720da9c614ddb4a` |
| Citation seed | `d76c5f05108d5ef719bf11037710f595b90116420193c9fd4ea79a10ecd443ae` |
| Packet of round 5 | `e2a9b92c82a3c6cf31056eaef9b70d85510ac3c0933d3a837afb8596b39a2a84` |
| Lab proof | `11ae8af6ecb2bc05488d2dd31bc401b1e6132efaa23a1dd2e8f8dc16cc55ae9b` |
| [Line decisions](2027-01-01-git-deep-dive-module-2-correction-line-dispositions.json) | `549b2824f35bb9dfe81f65746dc018ba0cda423d92537d5e6e5da62ebf6a2207` |
| [Verdicts](2027-01-01-git-deep-dive-module-2-correction-round5-source-verdicts.json) | `6bc1a9ad2f7618a8ca8df9d250b90f4b9aa4b7b5eb30d487c1980e27e7826b55` |
| [Source receipt](2027-01-01-git-deep-dive-module-2-correction-source-receipt.json) | `cd8fa7e52831b9dd09158c1cef9da9adada0e24fa475cd3da335d2cb9de9e2d0` |
| [Editorial reading](2027-01-01-git-deep-dive-module-2-correction-editorial.md) | `9b711f32ecc5d4a2f68bf46201dc700f9638941697f6d530fe9756761f3cd73a` |
| [Advice approval](2027-01-01-git-deep-dive-module-2-correction-guidance-editorial.json) | `2017639a1d1e2daa6b8f177ee4a51348b190575000fde5deb5a3f51cefdd4af4` |

The author family is `anthropic`. Every reader and the editor was `gpt-6.2-sol` (family `openai`), each in its own task. A source reader had only its own portion in its checkout, and no prompt named an earlier verdict. The [hosted lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/53176554719/job/164671047907) passed on these lesson and proof bytes.

## What was read

185 claims keep their accepted verdict. 61 were open: 17 new ones, and 44 that stand in a changed section or cite a changed source. No raw copy of the December captures was found, so every open claim needed a readable source:

- Nine pages still return the accepted bytes. Their new captures have the accepted digest.
- Pages whose bytes changed were replaced for the open claims by a dated edition or a file at a fixed commit, for example `git-merge/2.54.0`. The carried claims keep the accepted text.
- Manual pages that only open claims cite were captured again.

62 coverage waivers cover sources that share only common example lines with a claim, such as `apiVersion: v1`.

## Rounds

The small-correction rule compares each version with the accepted lesson, so each page change opened all of these claims again.

| Round | Portion | Task | Run nonce | Claims | Supported | Seconds |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | `kd-l49-5207-read-a1` | `10f0cf06321645118483c92a9502eb9c` | 12 | 12 | 347 |
| 1 | 2 | `kd-l49-5207-read-a2` | `a1f02bd1ccca438a9f3d276fddf05070` | 12 | 12 | 227 |
| 1 | 3 | `kd-l49-5207-read-a3` | `32abb8d4cb854592b29beba0a5f71df6` | 12 | 12 | 226 |
| 1 | 4 | `kd-l49-5207-read-a4` | `e0fdf509e4784e0d8a5ba9e81df48490` | 12 | 11 | 218 |
| 1 | 5 | `kd-l49-5207-read-a5` | `cd614dd68f71496db54e76d1db961fe4` | 11 | 11 | 170 |
| 2 | 4 | `kd-l49-5207-read-b4` | `90537314ca0543ea91c9a71c869eaaf2` | 12 | 12 | 228 |
| 2 | 5 | `kd-l49-5207-read-b5` | `40d3ef04f59447f7b342e96f4cc9e0bb` | 11 | 10 | 187 |
| 3 | 1 | `kd-l49-5207-read-c1` | `53b10d8f3afb464db17860a21dc912b2` | 12 | 12 | 460 |
| 3 | 2 | `kd-l49-5207-read-c2` | `0feb59f185a54dc092a45bb105dec102` | 12 | 12 | 348 |
| 3 | 3 | `kd-l49-5207-read-c3` | `5597af48da54463f8f28a3d625e7726d` | 12 | 12 | 281 |
| 3 | 4 | `kd-l49-5207-read-c4` | `8248d403c98b443eae047693db06b2cb` | 12 | 12 | 339 |
| 3 | 5 | `kd-l49-5207-read-c5` | `54e304afcf174187b3f7fb5e2ae748b8` | 11 | 10 | 159 |
| 5 | 1 | `kd-l49-5207-read-e1` | `7fed44c0cd2443eab80bf78e4e602f25` | 12 | 12 | 299 |
| 5 | 2 | `kd-l49-5207-read-e2` | `437a8f8e03024540ac42dc11012893ce` | 12 | 12 | 239 |
| 5 | 3 | `kd-l49-5207-read-e3` | `bfed22e519cb4c64a31780c09016ec1d` | 12 | 12 | 187 |
| 5 | 4 | `kd-l49-5207-read-e4` | `4f874c527e484e1c8df4e8b5be062a49` | 12 | 12 | 226 |
| 5 | 5 | `kd-l49-5207-read-e5` | `28d6a357778345b185428bb6deb855e3` | 12 | 12 | 229 |
| 5 | 6 | `kd-l49-5207-read-e6` | `67f9d518bac84a3494dd529f0c49015f` | 1 | 1 | 49 |

What the readers refused, and the repair:

| Round | Claim | Reader's reason | Repair |
| --- | --- | --- | --- |
| 1 | GDD2-237, CONTRADICTED | The cleanup block does not start with the exact form the page named. | The sentence now describes what every such line contains. |
| 2 | GDD2-247, UNSUPPORTED | The block compares only `configmap.yaml`, not both files. | The sentence now names the ConfigMap. |
| 3 | GDD2-244, CONTRADICTED | The message can also mean that only the repository folder is missing. | The row now says "the directory this block needs". |
| 3 | no claim, line 788 | The release owner's decision had no claim. | It is marked as part of the lab and has claim GDD2-249. |

[Round 1](2027-01-01-git-deep-dive-module-2-correction-round1-source-verdicts.json) keeps its combined verdicts. Rounds 2 and 4 stopped early because the page changed. Round 3 has no combined file, because its reader gave the omission in a form the tool refuses. In round 4, one source reader was started with an empty prompt by mistake. Its reply was not used.

GDD2-244 was supported in rounds 1 and 2, and GDD2-247 in round 1, before a later reader refused the same words. No deciding reader was asked: both objections were right, so the text was changed and read again in round 5. No claim that kept an accepted verdict was reversed.

## Editorial readings

| Task | Run nonce | Commit | Lesson SHA-256 | Verdict |
| --- | --- | --- | --- | --- |
| `kd-l49-5207-read-ed1` | `6c4f73dfa69949eaa6f991744e12fe59` | `2b0deef24` | `4375ab77de70` | NEEDS_CHANGES |
| `kd-l49-5207-read-ed2` | `dbb5f3cf2e7a41b9993a5cac7772a5b4` | `24373f563` | `286b4e548720` | APPROVE_WITH_NITS |
| `kd-l49-5207-read-ed3` | `5aa6fbcd6ab640c58e2909b9e2a6cdac` | `ce33c8f1c` | `b79d4a07e816` | APPROVE_WITH_NITS |
| `kd-l49-5207-read-ed4` | `8598fe3754154fec8fc6d84ea2ab91e6` | `76427a19f` | `351583dd3113` | APPROVE_WITH_NITS |
| `kd-l49-5207-read-ed5` | `c2e85070462643d4bc712239c580de33` | `918e1af4d` | `3f3d11ef6290` | APPROVE_WITH_NITS |
| `kd-l49-5207-read-ed6` | `aa72a93c61a84011adad3751ba9f1d4e` | `ede9c3706` | `09373992c8ad` | NEEDS_CHANGES |
| `kd-l49-5207-read-ed7` | `e4bbe37f6eda4dc4b08fc29a785831e4` | `01b2262c2` | `74185d6fcffe` | NEEDS_CHANGES |
| `kd-l49-5207-read-ed8` | `027121657d1247639b6742a1b0495d72` | `9913bbf44` | `b1895e3904ac` | APPROVE_WITH_NITS |

Readings 1, 6 and 7 asked for changes. These led to the chained setup, the commit that runs only after its checks, the minimum Git version, the separate variable names, the default fast-forward rule and the disabled hooks. Four readings withheld advice claims: GDD2-093, GDD2-102 and GDD2-115 in reading 1, GDD2-115 in readings 3 and 7, and GDD2-213 in reading 6. The texts of GDD2-093 and GDD2-115 were changed. GDD2-102 and GDD2-213 were not changed, and the other seven readings approved each of them. The last reading approved all 39.

Not applied from reading 6: a wrapper that refuses a second setup. It would make the setup harder to read, and a second setup leaves only an extra directory under `/tmp`.

Still open from the last reading:

- **P2:** if unpacking kubeconform fails halfway, running that block again stops at `mkdir`. Cleanup and a new setup work.
- **P3:** one sentence of advice calls the Git command "the last visible action".
- **P3:** the page could say that each setup makes a new directory.

## Rule for the last editorial reading

Written on 2027-01-01, before the reader of round 9 starts. This file otherwise still describes round 5; it is renewed with the results.

Two readings of the same words by `gpt-6.2-sol` differed on GDD2-066, GDD2-125 and GDD2-223: `kd-l49-5207-fix-r6ed` approved them, `kd-l49-5207-fix-r7ed` withheld them. So `gemini-4-neon-high` decides. The lead fixed this rule:

- It reads the whole final page once, with the same prompt as the last Sol editor.
- Its answer on the 39 advice passages counts, also if it is a no.
- Its wishes about lines that this pull request does not change go to the list for the next change, unless they name a wrong fact or damage to something the learner had.

Its first reading (`kd-l49-5207-fix-r8ed`) approved all 39 passages. It is repeated only because one phrase of line 291 had to be corrected, and an approval holds only for the exact page.

## Limits

- The lab ran on Linux with the `linux-amd64` archive. The other three archives and macOS were not run.
- A learner who sets `GIT_DIR` after setup, or deletes only the `.git` folder of the practice repository, is not covered.
- The live page is not checked yet.
