# Cloud Native 101 Module 1.4 fix round 1

The source receipt builder refused this round with `material_omissions`. The combined set covers all 62 seeded claims, with 61 supported, 1 unsupported, 0 contradicted and 0 unreadable. The changed-lines census found 1 material omission. [Combined verdicts](2026-12-06-cloud-native-101-module-1.4-fix1-source-verdicts.json)

## Bound evidence

- The repair merged at `b5f55d4bcb303722d31aed97c599d1c405a79117` from approved head `2d59df75f6158fe12a34a8c20649d9f16c242b27`. The lesson blob is `da22e23e6e21cda489df0766c1156479531e9c66` and its SHA-256 is `34066fb8d7cd194f3aa3a6822dd4be05b8c3818c2fa57490397d7d4496e021a3`. [Repair PR #4302](https://github.com/kube-dojo/kube-dojo.github.io/pull/4302) · [Repair record](2026-12-06-cloud-native-101-module-1.4-fix-round1-repair.md)
- The seed SHA-256 is `45e7a95b8e8430a0790c38123687b9270fb01437972417de9d79d7d3b5a20518`. Its parent seed SHA-256 is `af94f9125b8953b3c7e4df38c391b1d99faa04ff856a11c6e3b7425aeb2dfe12`. The prior verdicts SHA-256 is `cbe5d595d95005b914ef74c38630a8166b0f86dd5ebb90a96c7b9e261af01b1d`. [Seed](../../citation-seeds/prerequisites-cloud-native-101-module-1.4-cloud-native-ecosystem.json) · [Prior verdicts](2026-12-06-cloud-native-101-module-1.4-round1-source-verdicts.json)
- Main's builder reproduced the packet byte for byte with SHA-256 `9d57e9b7fb5727a4af32e6a30f4f9a331c1c7e35bff8dd3c169a1b3d324fe66e`. It carried 28 supported judgments, re-opened 34 claims and retired CN14-005, CN14-032, CN14-037 and CN14-064. The census covered lines 23–62, 87–100, 105–112, 142–148 and 155–176.
- The independent editorial call at `2d59df75f6158fe12a34a8c20649d9f16c242b27` judged these lesson bytes `APPROVE_WITH_NITS`, scoring 34/40 for the lesson and 21/25 for practice. The archived review has nonce `ef57a3eb08284433b1419165b174215d` and sealed reply SHA-256 `9d49a58a8a3555aeaec2258f218e2ed02a76e79057d6d07365b42a5b6c110398`. [Repair PR #4302](https://github.com/kube-dojo/kube-dojo.github.io/pull/4302)
- The hosted kind job passed the required block and statement on the same lesson bytes. The proof SHA-256 is `8081762f9c8f8449d79495ff56221c322aa4e7aef7b6884b297a38b1500bea31`. [Lab run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47709107658/job/146270378286)
- The live lesson returned HTTP 200 and matched all five expected strings. The recorder matched the lesson bytes at the deployed head to the reviewed page. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47714708583) · [Deployed smoke](2026-12-06-cloud-native-101-module-1.4-fix1-source-deployed-smoke.json)

## Independent source verification

All three batches used the same attested Gemini 4 Neon High model on AGY at high effort, outside the OpenAI family that authored and repaired the page. The batches read the mounted inputs at the local pin `6e6032e25f8087dcefad85e0155a25bee4918220`, with at most two batches in flight. Batch 1 checked the changed context for omissions. Each reply passed the packet binding, claim coverage and literal source quote checks.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Unreadable | Omissions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `b6e55310bfe947e5ae63edfb0a692442` | 11 | 1 | 0 | 0 | 1 |
| 2 | `7e1b4595aa83492dbf1a4789f1a9e021` | 12 | 0 | 0 | 0 | 0 |
| 3 | `1a4b25a806894eb380753e8212475899` | 10 | 0 | 0 | 0 | 0 |

The combined verdicts SHA-256 is `d3ad430cd88216328e8153398c086d9132c79f18af81638e836e1928f30d9fa1`. The carried judgment checks found zero verdict flips. A separate evidence check verified all six Git blobs and rebuilt all 57 external snapshots, including one redaction re-derived using TruffleHog 3.99.0.

## Findings for repair

| Class | Meaning | Findings |
| --- | --- | --- |
| A | Circular sourcing for a dated external assertion. The lesson's date label is its sole candidate for evidence about an external status check. | CN14-013 |
| B | Material operational assertion missing from the seed. The source census found a general recovery sign-off rule presented as a common mistake. | Line 111 |

### CN14-013 · Date of the CNCF project snapshot

Lesson line 44. Verdict `UNSUPPORTED`. Class A.

> Circular self-citation: the only supplied candidate source for CN14-013 is the lesson page itself, which merely repeats line 44. In context above the five-project CNCF maturity table (lines 46-52), "As of 2026-12." asserts a dated verification of external CNCF project statuses and advises rechecking because statuses can change; the page itself provides no independent evidence of when those external project pages were checked or of CNCF lifecycle transitions.

### Line 111 · Recovery sign-off

Material omission. Class B.

> Line 111 (left cell under ## Common mistakes, column Mistake): "Signing off recovery from a backup job result" (paired with the right cell "After a test restore, can you read the expected record?") asserts as a general operational rule outside any hypothetical scenario that relying on a backup job result alone to sign off recovery readiness is a mistake and that recovery requires a test restore verifying an expected record. Unlike sibling rows at lines 109 (CN14-035) and 110 (CN14-036), line 111 is absent from the census.

The two findings require a separate repair under #2278 before source acceptance. The omission requires a whole-page census in the next source round.
