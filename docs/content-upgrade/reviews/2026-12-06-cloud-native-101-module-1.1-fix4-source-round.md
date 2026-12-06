# Cloud Native 101 Module 1.1 fix 4 source round

The receipt builder and retained-capture check accepted the [source receipt](2026-12-06-cloud-native-101-module-1.1-fix4-source-acceptance.json). The combined set covers all 53 seeded claims: 52 carried and 1 judged again in this round. It contains 53 supported, 0 unsupported, 0 contradicted, and 0 unreadable. The page text is unchanged, so the census had no changed lines and found 0 material omissions. [Combined verdicts](2026-12-06-cloud-native-101-module-1.1-fix4-source-verdicts.json)

## Frozen page and evidence

- Repair PR #4296 merged at `5fe7868f4e72e7fc24e5b6f4b10985b87fc3c277` and changed only the seed. The lesson keeps blob `d9df52c4f016a266f86e9a64ef1cfab7d978f3f6` and SHA-256 `2a8e43dfc8e684ba1cba3482923473ccb0c59715787d46312b8b6cdb982dd07a`. [Repair PR #4296](https://github.com/kube-dojo/kube-dojo.github.io/pull/4296) · [Repair record](2026-12-06-cloud-native-101-module-1.1-fix4-source-repair.md) · [Lesson](../../../src/content/docs/prerequisites/cloud-native-101/module-1.1-what-are-containers.md)
- The seed has SHA-256 `4810bcb2d9df1fac773c1e15d410ff5ffc9dfb9a0436b97baf6839fd64969abd`, with author Claude Opus 5.5 (Anthropic family). Its parent seed, read from the seed file at the parent of `5fe7868f`, has SHA-256 `c10e3b34ed8982d06e9e28984bdbb9bff1bb00e4db36f1093bcebb1dcb743ab5`. The previous combined verdicts have SHA-256 `8e30b233f90ae3dfd66077094c4a62df2c62fa53e63c798b089badc2377f562c`. [Seed](../../citation-seeds/prerequisites-cloud-native-101-module-1.1-what-are-containers.json) · [Prior verdicts](2026-12-06-cloud-native-101-module-1.1-fix3-source-verdicts.json)
- Main's builder rebuilt the packet with SHA-256 `7bc1e344c7836131c1587418a62b07c2d3736560c75734932774bedd56892568`, the value in the repair handoff. It carries 52 judgments and re-verifies 1 claim, CN11-022 (`source_changed`), the only negative of the previous round. The census scope is `changed` with no changed ranges.
- The receipt and `check` rebuilt all 38 external snapshots from the retained captures with the pinned TruffleHog 3.99.0, including re-deriving the redactions on two snapshots.
- The final independent editorial review approved the same lesson bytes at 34/40 for the lesson and 22/25 for the lab. Its reply SHA-256 is `14ca7c76a21e685e6ce001f4d2a7949e2a9674d8c2e553227a895c0fe8431302`. [Editorial record](https://github.com/kube-dojo/kube-dojo.github.io/pull/4284)
- The hosted "Lab proofs on kind" run passed at `9cbee07d27a1a0b5ef4dbe91c4e03117518a1ccf`, the approved head of PR #4284, whose lesson bytes have the SHA-256 above. The proof `scripts/labs/proofs/cn101-1.1-what-are-containers.json` has SHA-256 `77badcf070d1921b9a2ff4ba7f96fbcac718df5ea807bd45910bc4280c28f3ca` and binds that lesson SHA-256. [Hosted lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47681697218/job/146183994332)
- The live lesson returned HTTP 200 and matched all five expected strings. The recorder matched the deployment's lesson bytes to the round input. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47698223921) · [Deployed smoke](2026-12-06-cloud-native-101-module-1.1-fix4-source-deployed-smoke.json)
- [Source acceptance receipt](2026-12-06-cloud-native-101-module-1.1-fix4-source-acceptance.json), SHA-256 `7bf30f8fedc78eb81a69cb450ebe6621a83c6a2a220f576913b7368079af181d`. `check` with the retained captures returned `accepted: true` with no reasons.

## Repository bindings

The seed cites three committed Git objects: the lesson itself, the lab proof `scripts/labs/proofs/cn101-1.1-what-are-containers.json` and Module 1.2. All three seeded blobs equal the blobs on main `f1144fa29e6f4abcae72900f008325f4bc7ba152`.

## Independent source verification

The one batch used attested Gemini 4 Neon High (Google family) on AGY at high effort, pinned to the unpushed packet commit `167cb08c81de171c6d5c57d1fc96b5de6d74a9bb`. The dispatcher resolved the model from the AGY stream. That is the same verifier identity as the immediately preceding source round (fix 3), which judged all 52 carried claims. The two rounds before it (round 1 and fix 2) used Claude Opus 5.5. The reply was checked for packet binding, claim coverage, candidate sources, snapshot digests and literal quotes before merging. The 52 carried judgments, all by the earlier Google verifier, remain supported. CN11-022 changed its candidate sources, so its claim digest changed: the new `SUPPORTED` judgment is not a verdict flip. The round needed no adjudication.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Unreadable | Omissions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `7fdd5c6fc6304dc89c7a1a435116a946` | 1 | 0 | 0 | 0 | 0 |

The combined verdict SHA-256 is `a793e292c3296456cbab2b29d55e06507780161f1ea053679d6c2c4386f317bc`.

The lesson awaits the lead's acceptance decision. This record changes no ledger entry.
