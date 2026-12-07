# Cloud Native 101 Module 1.5 fix round 1

The source receipt builder and retained-capture check accepted this round. The combined set covers all 94 seeded claims. It contains 94 supported, 0 unsupported, 0 contradicted and 0 unreadable. The whole-page census found zero material omissions. [Source receipt](2026-12-07-cloud-native-101-module-1.5-fix1-source-acceptance.json) · [Combined verdicts](2026-12-07-cloud-native-101-module-1.5-fix1-source-verdicts.json)

## Bound evidence

- The repair merged at `7a1a8dc07cd0fa17e8770915a0a4d25a880ae3a0` from approved head `8e3b064ad7c3598adbfc796557ea70b456d1c636`. The lesson blob is `51c8433fbd0dc9f73824e9e558959bc21071f592` and its SHA-256 is `3915f50644d267e49368c1c742eb46a7675645659605257f5b130a94d31a3673`. [Repair PR #4304](https://github.com/kube-dojo/kube-dojo.github.io/pull/4304) · [Repair record](2026-12-06-cloud-native-101-module-1.5-fix-round1-repair.md)
- The seed SHA-256 is `6f06cfbf1b0a738bbcb34b3b7b5f9106e092743e202113bdcbf87e8afb65e79a`. Its parent seed SHA-256 is `1b12f63e66cd7ed4f66d2b94fb2da2495e39986fde786ec4407e82db4bbfa9ee`. The prior verdicts SHA-256 is `fc6dae32d10c78451d624c229618309596aa3ffa2ea2f1517d7209dc2bc31be3`. [Seed](../../citation-seeds/prerequisites-cloud-native-101-module-1.5-monolith-to-microservices.json) · [Prior verdicts](2026-12-06-cloud-native-101-module-1.5-round1-source-verdicts.json)
- Main's builder reproduced the packet byte for byte with SHA-256 `d70d63eb123849f4a619bd3115cbde55caa457fe2b455b66523b02ee08fea5af`. It carried 6 supported judgments, re-opened 79 claims, added 9 claims and retired CN15-045. The prior round reported material omissions, so batch 1 censused the whole lesson.
- The independent editorial call at `8e3b064ad7c3598adbfc796557ea70b456d1c636` judged these lesson bytes `PASS`, scoring 33/40. Its nonce is `81fd2446b512497db9d7c4d28fc46fcd` and sealed reply SHA-256 is `a903b1e5b5667b8c30715f6454604295436852a67bb8473f8321a1215b8e5368`. The exercise is a written design review and transfer task. [Repair PR #4304](https://github.com/kube-dojo/kube-dojo.github.io/pull/4304)
- The live lesson returned HTTP 200 and matched all five expected strings. The recorder matched the lesson bytes at the deployed head to the reviewed page. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47721383897) · [Deployed smoke](2026-12-07-cloud-native-101-module-1.5-fix1-source-deployed-smoke.json)

## Independent source verification

All eight batches used the same attested Gemini 4 Neon High model on AGY at high effort, outside the OpenAI family that authored the page and seed. The batches read the mounted inputs at the local pin `6ed4566e1fc7f4bb3db41d360840d60babf2f5f7`. The first two overlapped. The runner used one slot after admission deferred batch 3. Every reply passed the packet binding, claim coverage and literal source quote checks.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Unreadable | Omissions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `2a01808c31d746c896562457f117267e` | 12 | 0 | 0 | 0 | 0 |
| 2 | `f16ac9bac0374c0289c4ac4dd1e02d64` | 12 | 0 | 0 | 0 | 0 |
| 3 | `60c652391e0141448695d0165297f697` | 12 | 0 | 0 | 0 | 0 |
| 4 | `8911e9f0d2604d41bd7e4566d88129cc` | 12 | 0 | 0 | 0 | 0 |
| 5 | `27bf76d56f9a40819abc0c33a3335b1b` | 12 | 0 | 0 | 0 | 0 |
| 6 | `35c280c12d19432d87433d8be793eed9` | 12 | 0 | 0 | 0 | 0 |
| 7 | `fde6b80bdeb9424f8bb263550af02494` | 12 | 0 | 0 | 0 | 0 |
| 8 | `4acfee21a80b48058633bb479b031f20` | 4 | 0 | 0 | 0 | 0 |

C-9869x forced admission applied to batch 3 under the temporary read-only verifier exception. The other seven batches used ordinary admission. The carried judgment checks found zero verdict flips. Both the Git and capture evidence matched the packet, with 3 committed Git snapshots and 29 retained external snapshots.

The combined verdicts SHA-256 is `a2d91643761eec80b68f3314c2c4bdea06f908d560dac01edd24827f19bd53c0`. The source receipt SHA-256 is `ac0384f3a5a75671d30cfb618061579b050fd9141f772e2304faebc57029ed1c`. `check` against the retained captures returned `accepted: true` with no reasons. The page awaits the lead's acceptance decision.
