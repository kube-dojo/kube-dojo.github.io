# Zero to Terminal Module 0.8 fix 6 source round

The receipt builder and retained-capture check accepted the [source receipt](2026-12-06-zero-to-terminal-module-0.8-fix6-source-acceptance.json). The verifier judged all 172 seeded claims. The set contains 172 supported, 0 unsupported, 0 contradicted, and 0 unreadable. The whole-page census found 0 material omissions. [Combined verdicts](2026-12-06-zero-to-terminal-module-0.8-fix6-source-verdicts.json)

## Frozen page and evidence

- Repair PR #4283 merged at `e6c3e65c1db044f1c73cd1a892e5e09ece757419` without a lesson edit. The lesson keeps blob `9e6617854efbd35b45afc8f6e502cbc08da563a7` and SHA-256 `7296f9d89bfc433e734747662441f63065663595b6ebd7a05c4ec83ce626de5f`. [Repair record](2026-12-06-zero-to-terminal-module-0.8-fix6-repair.md) · [Lesson](../../../src/content/docs/prerequisites/zero-to-terminal/module-0.8-servers-and-ssh.md)
- The seed has SHA-256 `cc602de796faab05ab43ed0f4b7a3750a310cf2121990e6dd0afc332c95cbcb5`. Its parent seed SHA-256 is `92d2fff6699d83d507e6e402a1e31daddb8528d58dc1aff7acbe1036e07e1efc`. The previous combined verdicts have SHA-256 `a57206d11df67c9e59a0ef460557910cd934623c5ba77847544e2661430bcdb8`. [Seed](../../citation-seeds/prerequisites-zero-to-terminal-module-0.8-servers-and-ssh.json) · [Prior verdicts](2026-12-06-zero-to-terminal-module-0.8-fix5-source-verdicts.json)
- Main's builder rebuilt the packet with SHA-256 `437f5be83fe38991f198a8a47cbb19048cf5cc25dd780fa76c739b050dafdfc4`, the value in the repair record. It carries 165 judgments and re-verifies 7 claims: 6 `source_changed` (S08-142, S08-104, S08-108, S08-109, S08-126, S08-131) and 1 `added` (S08-188). The census scope is the whole lesson. All 60 raw external snapshots from the fix-5 captures reproduced; the repair took no new capture.
- The lesson bytes are the ones the final independent editorial review approved at 34/40 for the lesson and 21/25 for the lab. Its reply SHA-256 is `a6d4874d8d4e7fa907eca94fc673814254a031c7c58abb35fb0aaec5e485a50d`. [Editorial record](https://github.com/kube-dojo/kube-dojo.github.io/pull/4272)
- The hosted proof passed all 12 required statements on the same lesson bytes. The proof file keeps SHA-256 `ec26d42ac6bcbf98aaf1e743b65af44898ae024c80e946364d188cec5cef9b81`. [Hosted lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47659503258/job/146113543355)
- The live lesson returned HTTP 200 and matched all five expected strings. The recorder matched the deployment's lesson bytes to the round input. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47684249255)
- [Source acceptance receipt](2026-12-06-zero-to-terminal-module-0.8-fix6-source-acceptance.json), SHA-256 `ddd28304d2294bd8423de0fd287887d030271314be477e327c9a926a333e0769`. `check` with the retained captures returned `accepted: true` with no reasons.
- [Deployed smoke](2026-12-06-zero-to-terminal-module-0.8-fix6-source-deployed-smoke.json)

## Independent source verification

The one new batch used attested Gemini 4 Neon High through AGY on local packet commit `127fb8c433ba645170f98d2f6bd4f9fe6173d4a8`, the same verifier identity as the earlier rounds of this lesson. The 165 carried judgments all remain supported. The 7 fresh judgments are all supported. The round has zero verdict flips and no adjudication.

| Batch | Route | Run nonce | Supported | Unsupported | Contradicted | Unreadable | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | AGY | `fb36852af2544d30b5684a1dfa8aaf46` | 7 | 0 | 0 | 0 | 0 |

The combined verdict SHA-256 is `3cd800c4af4f51999bfda7fc4c20ce0b3d34acae6cff76e1164e39a734b778f8`.

The lesson awaits the lead's acceptance decision. This record changes no ledger entry.
