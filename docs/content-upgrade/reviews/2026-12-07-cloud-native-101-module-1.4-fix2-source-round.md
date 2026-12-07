# Cloud Native 101 Module 1.4 fix round 2

The source receipt builder and retained-capture check accepted this round under #2278. The combined set covers all 62 seeded claims: 51 carried and 11 judged again. It contains 62 supported, zero unsupported, zero contradicted and zero unreadable judgments. The whole-lesson census found zero material omissions. [Source receipt](2026-12-07-cloud-native-101-module-1.4-fix2-source-acceptance.json) · [Combined verdicts](2026-12-07-cloud-native-101-module-1.4-fix2-source-verdicts.json)

## Bound evidence

- Repair PR #4307 merged at `1d0dac3a5ac417dd99a24fb675e5d6fe8d4db354` from approved head `9b0175e8475c507517cfb7c96274d00ecae16a11`. The lesson blob is `eeefb9bf9f649a8019f1d4e45834ee370d33b46b` and its SHA-256 is `37d31b098d03cf69dccc0b8a5f5e80d5029a1573ddff8690a3b6741627ab6a4a`. [Repair PR](https://github.com/kube-dojo/kube-dojo.github.io/pull/4307) · [Repair record](2026-12-07-cloud-native-101-module-1.4-fix-round2-repair.md)
- The seed SHA-256 is `7208dcf74b3882b92bb2c38aabdc261d4540dc0315d0e9621509884f5b2e5a44`. Its parent seed SHA-256 is `45e7a95b8e8430a0790c38123687b9270fb01437972417de9d79d7d3b5a20518`. The prior verdicts SHA-256 is `d3ad430cd88216328e8153398c086d9132c79f18af81638e836e1928f30d9fa1`. [Seed](../../citation-seeds/prerequisites-cloud-native-101-module-1.4-cloud-native-ecosystem.json) · [Prior verdicts](2026-12-06-cloud-native-101-module-1.4-fix1-source-verdicts.json)
- Main's builder reproduced the packet byte for byte with SHA-256 `ba01494ec790bbbbac8d999100dd3249f39704168fb7fbb1da8805187a26ecf9`. The prior omission required a census of the entire lesson. The retained evidence replay matched 57 external captures, including one redaction re-derived with TruffleHog 3.99.0. The packet also binds six Git snapshots.
- The independent editorial call at `9b0175e8475c507517cfb7c96274d00ecae16a11` passed these lesson bytes at 35/40 for the lesson and 22/25 for practice. Its run nonce is `258bab60dcd64575bceff5ec18dc3840` and its sealed reply SHA-256 is `8d92b7617821d6d90200860c53e1bc7edcbea46acf416b4f1f8bb8b45304bd33`. The review of record approved the repair head with zero findings. [Editorial record](https://github.com/kube-dojo/kube-dojo.github.io/pull/4307) · [Approval](https://github.com/kube-dojo/kube-dojo.github.io/pull/4307#issuecomment-7469387166)
- The hosted kind job passed the bound Bash block and statement on the same lesson bytes. The lab proof SHA-256 is `587bc7edc4436fb3e4c0a8e77d33562d28e46c09edeb2f1cdd25a05d83171a3b`. [Lab run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47731220347/job/146340797434)
- The live lesson returned HTTP 200 and matched all five expected strings, including the dated CNCF heading and recovery self-check. The recorder matched the deployed lesson bytes to the round input. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47732584874) · [Deployed smoke](2026-12-07-cloud-native-101-module-1.4-fix2-source-deployed-smoke.json)

## Independent source verification

Gemini 4 Neon High (Google, native AGY, high effort) ran one batch under ordinary admission, outside the page author and repairer families. The batch ran from 02:17 to 02:24 UTC on December 7 and read the mounted packet at local pin `63899270847d8fa4635c327edc4a97826a230fbf`. Its run nonce is `1325a66dd57b4a2f9b3177a732c148eb` and its sealed reply SHA-256 is `0b27582b2c2e022a356536aaf16b568c5e970ecfea8304080ca5a0ea2fab8dd0`. The reply passed checks for packet binding, model attestation, claim coverage, candidate digests and literal source quotes. The lineage check found zero verdict flips.

| Batch | Supported | Unsupported | Contradicted | Unreadable | Omissions |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 11 | 0 | 0 | 0 | 0 |

The prior unsupported date claim, CN14-013, is supported by its five CNCF snapshots and their retrieval timestamps. The prior recovery omission was recast as questions at line 112. The verifier checked the entire lesson and returned an empty omissions list.

The combined verdicts SHA-256 is `89e98275738364b59191813c7fff77b1d36ac1b6dd81ed30828437ec70a160ef`. The receipt SHA-256 is `e3da96943d2131b8cbc45b3aff01eada349a937142470cff4d7a92234b02927a`. `check` against the retained captures returned `accepted: true` and an empty reasons list. The lesson awaits the lead's page acceptance decision.
