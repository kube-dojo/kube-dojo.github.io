# ZTT 0.7 source verification, fix round 1

The [source receipt procedure](../source-receipt-procedure.md#3-fix-round-re-verify-only-what-changed) recorded 184 supported claims, one unsupported claim, zero contradictions and zero omissions for “What is Networking?” The builder refused a receipt for N07-184. The [complete verdict set](2026-12-05-zero-to-terminal-module-0.7-fix1-round-source-verdicts.json) is the prior set for the next fix round under #2278.

## Frozen inputs

- [Repair PR #4232](https://github.com/kube-dojo/kube-dojo.github.io/pull/4232) landed at `b22e8d4023800b33b151149a369259ae03fa4be9`. The English page blob is `6c5af883901f537358939f8c2c8e68fbe1ebd8c9` and its SHA-256 is `ee7d00c64859aa9d9ba61beaf5fb034699f9b6431908f026d7ee522e3e123ef0`.
- The [seed](../../citation-seeds/prerequisites-zero-to-terminal-module-0.7-what-is-networking.json) SHA-256 is `14fa7ad54b14d5152f4c352c897b75770a6bf30372114b105516a30828d95938`. Its parent seed SHA-256 is `124e9a15ca3b5bb4082bfececed0acaf2bb1f2b03ebdf4a22a0fd8ec7ac6e6b9`. The [parent verdict set](2026-12-05-zero-to-terminal-module-0.7-round1-source-verdicts.json) SHA-256 is `10edc5fc8c4825f38215aa4fcfa4e2add5b917f7bd233390baefdd8690992f7d`.
- Main’s builder reproduced the repair packet byte for byte with `--full-census --reverify N07-149`. The packet SHA-256 is `842d3a69c7769061c2e1469231ff7b30450d46fa91e2315b735a4264995cb0ee`. The #4177 literal and #4205 link checks found zero gaps or waivers. The module verifier passed T0.
- The packet binds 185 claims, 54 retained web captures and eight Git snapshots. It carried 62 supported judgments and selected 123 claims for re-verification. Their reasons were 89 affected, 26 source changed, five touched, two added and one requested. N07-023 was removed.
- The tree at the pushed verifier pin `f71b2f68210a615ec46ac55696b83466e1bd8aa4` equals the repair merge tree. Both the page and seed author are from OpenAI. All 11 read-only batches ran under parent `turn-kd-28-rounds2` on native Claude Opus 5.5, Anthropic, account a.

## Batches

| Batch | Run nonce | Seconds | Supported | Unsupported | Omissions |
|---|---|---:|---:|---:|---:|
| 1 | `27de81f87a194727a94ff4a532b10140` | 217.358 | 12 | 0 | 0 |
| 2 | `5babe8bdf44f4385a5bfa73f4cceae60` | 188.993 | 12 | 0 | 0 |
| 3 | `e97c58dd854e4d4b916967bce047a63c` | 199.640 | 12 | 0 | 0 |
| 4 | `e16fdd5ee005478d86f2087d50292c9e` | 253.164 | 12 | 0 | 0 |
| 5 | `309ef25cda6243a7a4aaf11cbaa65f16` | 254.809 | 12 | 0 | 0 |
| 6 | `e92b73907a914401bc38fff8dddeeddc` | 229.771 | 12 | 0 | 0 |
| 7 | `a67d85a368b94139a55c3260932d01d5` | 204.161 | 12 | 0 | 0 |
| 8 | `23c1429db0a6411185a448bf0dc4b886` | 188.887 | 12 | 0 | 0 |
| 9 | `f539da2744824592aa44877a114a13c0` | 152.343 | 12 | 0 | 0 |
| 10 | `6d1c4772e25d47d085d44a5a733e452f` | 197.065 | 12 | 0 | 0 |
| 11 | `ae2a9acc0faa41cead9941a8334afba3` | 79.663 | 2 | 1 | 0 |

Batch 1 censused the whole lesson. Each recorded batch settled `done`, and the reply bytes matched the dispatcher’s SHA-256. The builder’s combined verdict SHA-256 is `81b5dc4c7af398c8dda2edbc007fd7d1ee593f5577e3274790527186c247eb2c`. The committed JSON places each source snapshot digest first and preserves every parsed value. Its SHA-256 is `a8dd2f3ba52370ab785a25fe7af9ba1e9f83824583021daba49bc14e5487377c`.

## Refusal and repair lead

`receipt` exited 1 with `claim_verdict` and `retryable: false`, naming N07-184 as `UNSUPPORTED`. A separate read-only check rebuilt all 54 retained web captures and accepted all 184 supported judgments and 62 carry proofs. The builder found zero open flips and required zero adjudications. N07-184 was supported in the parent set. The linked lesson snapshot changed, so the new negative is bound to a different claim digest.

| Claim | Page line | Finding | Class |
|---|---:|---|---|
| N07-184 | 721 | The closing link promises that Module 0.8 will teach what servers are, where they live and how to connect to them remotely. The linked snapshot supports the first and third promises. It covers lab access, localhost and an authorized cloud server as practice options. It omits a lesson on where servers live. | D. Partial support for a promise about the linked lesson. |

The captured Module 0.8 blob is `912bc5e2add6593ee73515ac0270bcc3fd0b9265`. Its server section says, “Any general-purpose computer connected to a network, including a laptop, can do that job.” Its local and remote section says, “Remote means it runs on another computer that you reach over a network connection.” The SSH section describes “an authenticated, encrypted terminal session on another.” These three excerpts were checked literally against the pinned source. A bounded repair can retain the server roles and remote access promises and remove the location promise before reseeding.

The repair belongs to the lane driver to route. This record supplies the full prior verdict set. A changed page or linked source needs a new packet. This round generated no acceptance receipt or LEAD ACCEPT request.

## Evidence at the page bytes

- The final Claude Opus 5.5 editorial `turn-kd-28-ztt07fix2-editorial-final` ran in native Claude Code on repair head `aa86ebb5a933c5df4d612ff8f873273af681dc2f`, which has the same page SHA-256 as the repair merge. It returned APPROVE_WITH_NITS, 34/40 and 21/25, with zero material findings. The archived reply SHA-256 is `919abe7a96162b12450710d08b55be1acee0f7ce20e6d686164455222901fe4f`.
- The lab passed 12 of 12 required statements. The proof SHA-256 is `6b8bfc7e2ab2eb0a4603db6347a322d0bf8213bee17c86e4b61f10a0281d0b45`. [Lab run 47562561827](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47562561827/job/145806963414)
- The public page returned HTTP 200 and all six expected strings at 20:25:59 UTC after the Pages run for the repair merge. [Pages run 47564213828](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47564213828) and [deployed smoke](2026-12-05-zero-to-terminal-module-0.7-fix1-deployed-smoke.json).
