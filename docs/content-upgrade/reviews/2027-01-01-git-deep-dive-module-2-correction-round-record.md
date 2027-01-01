# Advanced Merging correction: source check

All 259 claims of the corrected lesson are supported, and the last check of the changed sections named no statement without a claim. `build_source_receipt check` returned `accepted: true` against the accepted lesson on `main`, with all 84 external sources that were read again rebuilt from their stored copies. The live page is not checked yet.

| Item | SHA-256 |
| --- | --- |
| Lesson | `f05af9fe14fcb8a35cfadb2a555c208af93ecefcc16d792f464c42991639bb9e` |
| Citation seed | `032ec9977feb1ba5bfce6d0d196748213b3230203969231dd9705202a03b46a5` |
| Packet of round 13 | `9669a74d0e9c992bc179f12aea799ab91a37cf355d1e1cb2a7f160b4df790461` |
| Lab proof | `a92c86a14ae22a0a1c15bdbcd633d2e6da9b7096a3bd89f9af0c8641fb4d7e26` |
| [Line decisions](2027-01-01-git-deep-dive-module-2-correction-line-dispositions.json) | `154386d914ea27b034030801742d377d8fc2cc5d4aaad71b09d5660deb6048c6` |
| [Verdicts](2027-01-01-git-deep-dive-module-2-correction-round13-source-verdicts.json) | `2a064a65e6aa77431f82747cff729ed116dc55726e321f26be1c2580a813664d` |
| [Source receipt](2027-01-01-git-deep-dive-module-2-correction-source-receipt.json) | `01e5633ee7888cde3bb2c67047030a8e6e6d73596341ab4d5d4c575d25788292` |
| [Editorial reading](2027-01-01-git-deep-dive-module-2-correction-editorial.md) | `e2137cf1e201184b0179767ce6be8c1297188b295c52ae13f9b764f91191cc48` |
| [Advice approval](2027-01-01-git-deep-dive-module-2-correction-guidance-editorial.json) | `25b9728ef89f83e457b975d566fa5cbb98a2c2412ae8049a49990178df02e214` |

The author family is `anthropic`. Every source reader was `gpt-6.2-sol` (family `openai`), each in its own task. The first ten editorial readings were by the same model, the last three by `gemini-4-neon-high` (family `google`). In rounds 6 to 13 a source reader's checkout held its own portion and none of this lesson's review records. No prompt named an earlier verdict. The [hosted lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/53198803609/job/164741281898) passed on these lesson and proof bytes.

## What was read

152 claims keep their accepted verdict. 107 were open. 61 of them were open in every round, because the small-correction rule compares each version with the accepted lesson. 33 more stand in the section "Conflict Resolution in Infrastructure-as-Code", whose example commands changed after round 6. Eleven are new: they cover sentences of that section that had no claim, or that this change added. Two more cover prompts to the learner, lines 754 and 960.

- Pages whose bytes changed since December were replaced for the open claims by a dated edition, a file at a fixed commit, or a new capture of the same page. The carried claims keep the accepted text.
- 68 coverage waivers cover sources that share only common example lines with a claim, such as `apiVersion: v1`, or that are an older copy of a page already cited.

## Rounds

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
| 6 | 1 | `kd-l49-5207-fix-r6b1` | `2468f622804b4f3bbb0be0c2f0750ec5` | 12 | 10 | 401 |
| 6 | 2 | `kd-l49-5207-fix-r6b2` | `4636bafb0acc4c92999c31fae29c92fb` | 12 | 12 | 304 |
| 6 | 3 | `kd-l49-5207-fix-r6b3` | `061823f2247d4a939c0a2ac821557204` | 12 | 12 | 288 |
| 6 | 4 | `kd-l49-5207-fix-r6b4` | `59f28f4bf78449e991f693a74fc7d4ab` | 12 | 12 | 239 |
| 6 | 5 | `kd-l49-5207-fix-r6b5` | `0ab2bceadb9144c887f78330f9aff752` | 12 | 10 | 253 |
| 6 | 6 | `kd-l49-5207-fix-r6b6` | `cbb0b4e363424eb884db7475cd3ea0e7` | 1 | 1 | 50 |
| 7 | 1 | `kd-l49-5207-fix-r7b1` | `a3204d1497334b089ab9c8a507ba39bf` | 12 | 12 | 237 |
| 7 | 2 | `kd-l49-5207-fix-r7b2` | `a272ce561a374b46997e4f279bf43430` | 12 | 12 | 407 |
| 7 | 3 | `kd-l49-5207-fix-r7b3` | `a746f34f0d1f48dcaad8096f58169727` | 12 | 11 | 538 |
| 7 | 4 | `kd-l49-5207-fix-r7b4` | `ad6f2af696d542fdaa40715d770604fa` | 12 | 12 | 440 |
| 7 | 5 | `kd-l49-5207-fix-r7b5` | `ecb0e57a169e48388b2e2b282050ba24` | 12 | 12 | 339 |
| 7 | 6 | `kd-l49-5207-fix-r7b6` | `d43ccdbf88214c6682ec801aa35419a2` | 12 | 12 | 398 |
| 7 | 7 | `kd-l49-5207-fix-r7b7` | `22a5e2d5eed24b8e9995fed87f063148` | 12 | 11 | 382 |
| 7 | 8 | `kd-l49-5207-fix-r7b8` | `ece36c1bde0f4301b913f6a420e7c3cb` | 10 | 10 | 276 |
| 8 | 1 | `kd-l49-5207-fix-r8b1` | `3bfa72c867d146c6a7c555563666385b` | 12 | 12 | 228 |
| 8 | 2 | `kd-l49-5207-fix-r8b2` | `dee61d7bbfb948fe857fbb723af69aa5` | 12 | 12 | 373 |
| 8 | 3 | `kd-l49-5207-fix-r8b3` | `cf9f2f620a564ef9918d6b51ba25f5bb` | 12 | 12 | 474 |
| 8 | 4 | `kd-l49-5207-fix-r8b4` | `f5804165f8a64c58abd8aa4e2d26ce3a` | 12 | 12 | 349 |
| 8 | 5 | `kd-l49-5207-fix-r8b5` | `11431fa684f34f6596ef1b93cd77b75c` | 12 | 12 | 373 |
| 8 | 6 | `kd-l49-5207-fix-r8b6` | `feae45f7cd04437283f14541d5b26201` | 12 | 12 | 413 |
| 8 | 7 | `kd-l49-5207-fix-r8b7` | `64d17945c74b43f48022b0c3d42b33f9` | 12 | 12 | 384 |
| 8 | 8 | `kd-l49-5207-fix-r8b8` | `824fb61605ba4e4b80ffcdc33e170fd4` | 12 | 8 | 299 |
| 8 | 9 | `kd-l49-5207-fix-r8b9` | `7279f491eb0c45b28bf261af6b373dfe` | 1 | 0 | 78 |
| 9 | 1 | `kd-l49-5207-fix-r9b1` | `01135661aff4414aac3db1a623946fb4` | 12 | 12 | 203 |
| 9 | 2 | `kd-l49-5207-fix-r9b2` | `c1455511232642efbce64dbaa71a2056` | 12 | 12 | 402 |
| 9 | 3 | `kd-l49-5207-fix-r9b3` | `0c73ffa4674a4102a920c35ea44f2013` | 12 | 11 | 509 |
| 9 | 4 | `kd-l49-5207-fix-r9b4` | `874ff8f728a749d3b007c5818dcc512a` | 12 | 12 | 485 |
| 9 | 5 | `kd-l49-5207-fix-r9b5` | `5b45591f7bc541bbba0dbc76ca5b6ef5` | 12 | 12 | 342 |
| 9 | 6 | `kd-l49-5207-fix-r9b6` | `ae4350fe2fc840fba46ced7c0dfa8384` | 12 | 12 | 397 |
| 9 | 7 | `kd-l49-5207-fix-r9b7` | `d04672eab1ae49ecaf8118fbd8140e87` | 12 | 10 | 433 |
| 9 | 8 | `kd-l49-5207-fix-r9b8` | `d12de6fb4a25442cbc0d31a90ffb02e5` | 12 | 12 | 278 |
| 9 | 9 | `kd-l49-5207-fix-r9b9` | `e3bd72c06ea14404944d296dd8cf6581` | 8 | 8 | 142 |
| 10 | 1 | `kd-l49-5207-fix-r10b1` | `b5ba61e4ee4a412b932cb1fc87852e14` | 12 | 12 | 230 |
| 10 | 2 | `kd-l49-5207-fix-r10b2` | `8f73520d669e4bdbad925393d167d5a9` | 12 | 12 | 324 |
| 10 | 3 | `kd-l49-5207-fix-r10b3` | `feadbfb0871b4c2e8f119e88ace1af8f` | 12 | 12 | 613 |
| 10 | 4 | `kd-l49-5207-fix-r10b4` | `dc1aab994641436abc85ee9763716327` | 12 | 12 | 418 |
| 10 | 5 | `kd-l49-5207-fix-r10b5` | `77df561a44434c4f9915ba3f729870b8` | 12 | 12 | 359 |
| 10 | 6 | `kd-l49-5207-fix-r10b6` | `313f95a7d37541cc883ff9d7482b73d2` | 12 | 12 | 443 |
| 10 | 7 | `kd-l49-5207-fix-r10b7` | `a4dd195364e64911be2a09cea3760f0b` | 12 | 11 | 400 |
| 10 | 8 | `kd-l49-5207-fix-r10b8` | `197e192b3a6e40cb850099f959c703d8` | 12 | 12 | 260 |
| 10 | 9 | `kd-l49-5207-fix-r10b9` | `b68d4b36ccbd4ed4a61b1ddd759ec452` | 9 | 9 | 145 |
| 11 | 1 | `kd-l49-5207-fix-r11b1` | `8d46b24548ca4213ac7b54f5740d1608` | 12 | 12 | 211 |
| 11 | 2 | `kd-l49-5207-fix-r11b2` | `679e8b58447d478b812e222924547054` | 12 | 12 | 360 |
| 11 | 3 | `kd-l49-5207-fix-r11b3` | `5c69eb6cf5534dfaaea770d4deaa7f14` | 12 | 12 | 521 |
| 11 | 4 | `kd-l49-5207-fix-r11b4` | `2e3f9c3e088b4ef5af321b7f60a9f46a` | 12 | 12 | 429 |
| 11 | 5 | `kd-l49-5207-fix-r11b5` | `2cf7fec608cf424aac1b22433e240a37` | 12 | 12 | 347 |
| 11 | 6 | `kd-l49-5207-fix-r11b6` | `f54714f81a77480480103058feef7d0c` | 12 | 12 | 363 |
| 11 | 7 | `kd-l49-5207-fix-r11b7` | `dd045dfcd1c44e0294d6a334e4fa4636` | 12 | 12 | 346 |
| 11 | 8 | `kd-l49-5207-fix-r11b8` | `9567b3054d95498a93d44eb2d0937acc` | 12 | 11 | 263 |
| 11 | 9 | `kd-l49-5207-fix-r11b9` | `e6338357b4704c3f826d38e98adde50c` | 9 | 9 | 188 |
| 12 | 1 | `kd-l49-5207-fix-r12b1` | `d1b7a772b4f94ff39019017a5fac34bd` | 12 | 12 | 197 |
| 12 | 2 | `kd-l49-5207-fix-r12b2` | `b2e98e4691ca4d6c9c013cf0f7c3c481` | 12 | 12 | 379 |
| 12 | 3 | `kd-l49-5207-fix-r12b3` | `d481bf042cc345759740ca428fea0e52` | 12 | 12 | 656 |
| 12 | 4 | `kd-l49-5207-fix-r12b4` | `b1616dba39874599bdc2045d4cc95458` | 12 | 12 | 360 |
| 12 | 5 | `kd-l49-5207-fix-r12b5` | `970773ccf8b84f49b3e5fef08d723d02` | 12 | 12 | 383 |
| 12 | 6 | `kd-l49-5207-fix-r12b6` | `f6803994460d4626a9be35ff0e9db6ab` | 12 | 12 | 427 |
| 12 | 7 | `kd-l49-5207-fix-r12b7` | `db81a800b4144b8cb6a333777d086237` | 12 | 12 | 434 |
| 12 | 8 | `kd-l49-5207-fix-r12b8` | `0adcbe6a82cb46c2a3c090a0636b3f5c` | 12 | 12 | 310 |
| 12 | 9 | `kd-l49-5207-fix-r12b9` | `2acf416580df44469677618604b60cad` | 9 | 9 | 155 |
| 13 | 1 | `kd-l49-5207-fix-r13b1` | `939577e80a604e4f9a9998148a431ca2` | 12 | 12 | 206 |
| 13 | 2 | `kd-l49-5207-fix-r13b2b` | `fe0a6182c14445509f0bff21034de053` | 12 | 12 | 316 |
| 13 | 3 | `kd-l49-5207-fix-r13b3` | `1af5a5cf95a645baa0afcc263b4b283b` | 12 | 12 | 506 |
| 13 | 4 | `kd-l49-5207-fix-r13b4` | `96ffba96446640609ff2804bda90d7cf` | 12 | 12 | 370 |
| 13 | 5 | `kd-l49-5207-fix-r13b5` | `aaded3c90b554cf9aa73c0cffe360cfd` | 12 | 12 | 285 |
| 13 | 6 | `kd-l49-5207-fix-r13b6` | `eca2831e6b254f58b7e463a44e853c9a` | 12 | 12 | 375 |
| 13 | 7 | `kd-l49-5207-fix-r13b7` | `34f10add16c841afb06f6b8cab926719` | 12 | 12 | 358 |
| 13 | 8 | `kd-l49-5207-fix-r13b8` | `92d175ad44574d969061d973a918cd4e` | 12 | 12 | 326 |
| 13 | 9 | `kd-l49-5207-fix-r13b9` | `9cd43473046740a0b6b75392786b2ec3` | 11 | 11 | 213 |

Rounds 1 to 5 belong to the earlier task `kd-l49-5207-evidence`, rounds 6 to 13 to `kd-l49-5207-fix`.

What the readers refused, and the repair:

| Round | Claim | Reader's reason | Repair |
| --- | --- | --- | --- |
| 1 | GDD2-237, CONTRADICTED | The cleanup block does not start with the exact form the page named. | The sentence now describes what every such line contains. |
| 2 | GDD2-247, UNSUPPORTED | The block compares only `configmap.yaml`, not both files. | The sentence now names the ConfigMap. |
| 3 | GDD2-244, CONTRADICTED | The message can also mean that only the repository folder is missing. | The row now says "the directory this block needs". |
| 3 | no claim, line 788 | The release owner's decision had no claim. | It is marked as part of the lab and has claim GDD2-249. |
| 6 | GDD2-244, UNSUPPORTED | If only the repository folder is gone, setup without cleanup loses the saved path, and the old practice directory stays behind. | The row sends the learner through cleanup first. The lab proof covers this case and the case that the whole directory is gone. |
| 6 | GDD2-115, UNSUPPORTED | No source showed that `git status` reports an unfinished merge. | Git's `wt-status.c` is cited. The table also says that a conflict at the last head can leave a merge in progress. |
| 6 | GDD2-137, UNSUPPORTED | No source stated the download address. | GitHub's release record with the exact addresses is cited. |
| 6 | GDD2-250, UNSUPPORTED | No source linked `-v` to the version output. | kubeconform's `config.go` is cited. |
| 7 | GDD2-069, UNREADABLE, and GDD2-214, UNSUPPORTED | The captured manual page was only a redirect. | The editions `git-mergetool/2.55.0` and `git-rerere/2.54.0`, which exist, are cited. |
| 7 | no claim, lines 184 and 291 | Two sentences of the newly opened section had no claim. | They have claims GDD2-251 and GDD2-253. Line 248 had the same gap and has GDD2-252. |
| 8 | GDD2-253, UNSUPPORTED | `git checkout --ours` loses the Secret generator only if `feature/cache-ha` is the current branch, and the page did not say so. | The sentence now names the branch. |
| 8 | GDD2-245, GDD2-246, GDD2-247 and GDD2-250, UNSUPPORTED | Manual pages for `grep`, `cat`, `shasum`, `awk` and `git log` were not among the sources. | They are cited. |
| 8 | no claim, lines 186, 198, 209 and 227 | Four introductions had no claim. | They have claims GDD2-254 to GDD2-257. Three more of this kind, lines 174, 250 and 268, have GDD2-258 to GDD2-260. |
| 9 | GDD2-113, CONTRADICTED | GitHub's rebase and merge drops commits that were empty to begin with. | The sentence says "the non-empty commits". |
| 9 | GDD2-221 and GDD2-233, UNSUPPORTED | A premise in the source list left out the setting `merge.renormalize`. | The premise names it. |
| 10 | GDD2-220, UNSUPPORTED | A premise in the source list said that fixes must be merged into other branches. Git's own workflow also uses cherry-pick in one direction. | The premise describes what each of the two workflows does. |
| 11 | GDD2-244, UNSUPPORTED | The sources did not show that setup can restart from a deleted working directory. | Git's own code for `rev-parse --local-env-vars` and `git init` is cited, with the manual pages of `mktemp` and `rm`. |
| 12 | no claim, line 754 | A prompt to the learner had no claim. | It has GDD2-262. The other prompt in the read sections, line 960, has GDD2-263. |

[Round 1](2027-01-01-git-deep-dive-module-2-correction-round1-source-verdicts.json) and [round 5](2027-01-01-git-deep-dive-module-2-correction-round5-source-verdicts.json) keep their combined verdicts. Rounds 2 and 4 stopped early because the page changed. Rounds 3, 6, 7, 11 and 12 have no combined file: in rounds 3 and 7 the reader gave an omission in a form the tool refuses, in round 6 four replies were longer than the tool accepts, and in rounds 11 and 12 one reply each (portion 7, 12 of 12 supported) had a digest copied wrongly. From round 13 on, each reader could test the mechanics of its reply (length, copied digests, literal quotes) with a small script, which looks at no verdict. In round 13 the first reply for portion 2 (`kd-l49-5207-fix-r13b2`, 12 of 12 supported) still had a digest copied wrongly, so that portion alone was asked once more on the same packet, as `claude-cto` had allowed. Every statement keeps the verdict it has in the last round. [Round 8](2027-01-01-git-deep-dive-module-2-correction-round8-source-verdicts.json) , [round 9](2027-01-01-git-deep-dive-module-2-correction-round9-source-verdicts.json) and [round 10](2027-01-01-git-deep-dive-module-2-correction-round10-source-verdicts.json) keep their combined verdicts with the refusals. Before round 10 the author read all open claims once more for missing conditions. That added "By default" to the sentence about the hash suffix of Kustomize and narrowed five more premises. Round 11 changed only the source list: GDD2-220 and two premises that were wider than their source (GDD2-066 and GDD2-210). Round 12 added only sources, for GDD2-240 to GDD2-244, and round 13 only the two claims for prompts. The page stayed the same in all three, so the lab run and the editorial reading of round 10 still hold.

GDD2-115, GDD2-137, GDD2-244 and GDD2-250 were supported in round 5 and refused in round 6. GDD2-245, GDD2-246, GDD2-247 and GDD2-250 were supported in round 7 and refused in round 8. GDD2-113, GDD2-221 and GDD2-233 were supported in round 8 and refused in round 9, GDD2-220 was supported in round 9 and refused in round 10, and GDD2-244 was supported in round 10 and refused in round 11. No deciding reader was asked: the objections were right, so the text or the sources were changed and read again. No claim that kept an accepted verdict was reversed.

## Minimum Git version

The page now names Git 2.38 for the whole exercise. The lab proof ran in a locked container without network, with a stand-in for kubeconform, on Git built from the release sources. With 2.36.0 and 2.37.0 it fails in Task 6, because the second octopus merge leaves a conflict behind. With 2.38.0 all 15 blocks pass. The [2.38.0 release notes](https://raw.githubusercontent.com/git/git/v2.38.0/Documentation/RelNotes/2.38.0.txt) name the fix.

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
| `kd-l49-5207-fix-r6ed` | `36567fcdd5324f0cb7d16143dfdad774` | `d71db2339` | `5fd8987f8a36` | NEEDS_CHANGES |
| `kd-l49-5207-fix-r7ed` | `25009d39cebe4e3da5142c2b5a682904` | `73d61067a` | `7a6c76a5bb98` | NEEDS_CHANGES |
| `kd-l49-5207-fix-r8ed` | `e64b0488a07b4775983a8a5fa6ba08fd` | `59214a2a9` | `a6c90506f3e9` | NEEDS_CHANGES |
| `kd-l49-5207-fix-r9ed` | `cd072096b95348de9e280380d47e8d1f` | `90aa9475e` | `d37aea063d6a` | NEEDS_CHANGES |
| `kd-l49-5207-fix-r10ed` | `d2e237643b164a068851e85a41018624` | `bfa391bf9` | `f05af9fe14fc` | NEEDS_CHANGES |

Readings 1, 6, 7 and 9 to 13 asked for changes. The first eight are described in the history of this file.

- Reading 9 (`kd-l49-5207-fix-r6ed`) withheld GDD2-115 and GDD2-213. The lead compared both with the page and found the editor right. The decision table and the example commands were repaired.
- Reading 10 (`kd-l49-5207-fix-r7ed`) approved the repaired GDD2-115. It withheld GDD2-213 again, because the example left the rendered file, which holds a Secret, in `/tmp`. The example now writes no file.
- Reading 10 also withheld GDD2-066, GDD2-125 and GDD2-223. Reading 9 had approved these three with the same words. Two readings of the same text differed, so by the rule of this task one reader of a third company decided: `gemini-4-neon-high`, of the whole page, with the same prompt. Reading 11 (`kd-l49-5207-fix-r8ed`) approved all 39 advice claims.
- Readings 12 (`kd-l49-5207-fix-r9ed`) and 13 (`kd-l49-5207-fix-r10ed`) repeat it, because lines 291, 283 and 436 had to be corrected and an approval holds only for the exact page. The lead fixed the rule before reading 12 started, in commit 119ce7111: its answer on the 39 passages counts, also if it is a no, and its wishes about lines this pull request does not change go to the list for the next change, unless they name a wrong fact or damage to something the learner had. Both approved all 39 advice claims.

Readings 11, 12 and 13 approved all 39 passages and still gave the verdict NEEDS_CHANGES. By the rule above these points do not decide the 39 passages. The lead put them on the list for the next change (`message_ad644f3a7b0a42a1bad88fd5bc3fa0e4` and the answers before it). Reading 13 names five:

- **Cleanup stops at `cd` if the learner deleted the whole practice directory by hand, and leaves its two variables set.** Reading 11 and 12 rated this P2, reading 13 P1, because Git could fail when setup runs again from the deleted directory. The lab proof covers exactly this case: cleanup, then setup works, with Git 2.56.1 on the hosted machine and with 2.38.0 and 2.53.0 in the locked container.
- The installer needs `shasum`; some Linux systems have only `sha256sum` (P2).
- A failed `git checkout` does not stop its block in Tasks 2 and 6 (P2, already on the lead's list).
- Two wishes about the wording of lines 434 and 50, which this change does not touch (P3).

Reading 12 also missed an explanation of `pipefail`, which this change had brought in. One sentence on line 283 now gives it.

## Not repaired, by decision of the lead

- `tmpdir-noexec`: Setup keeps `/tmp` and does not read `TMPDIR`. Commit 24373f563 chose this because a relative `TMPDIR` breaks later blocks. On a computer whose `/tmp` forbids running programs, the installer stops with an error and nothing is damaged.
- Known, for the next change: inside the practice repository a failed `git checkout` does not stop the rest of its block (Tasks 2 and 6); the Git version is printed, not checked, before setup; Task 4 has no recovery text for a failed schema download; the branching question has no feedback; the installer does not test whether `curl` succeeded, although the digest check catches a wrong archive; after the terminal is closed, cleanup no longer knows the practice directory; if the learner deleted the whole practice directory by hand, cleanup stops at `cd` and leaves its two variables set; some Linux systems have `sha256sum` but no `shasum`; the example on line 286 does not explain `kubeconform`; line 434 jumps from fast-forward to stale branches; line 50 mentions a tag outside `refs/tags/` without an example.

## Limits

- The lab ran on Linux with the `linux-amd64` archive. The other three archives and macOS were not run.
- A learner who sets `GIT_DIR` after setup, or deletes only the `.git` folder of the practice repository, is not covered.
- The live page is not checked yet.
