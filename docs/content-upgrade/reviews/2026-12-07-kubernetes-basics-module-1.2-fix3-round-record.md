# Kubernetes Basics 1.2 source verification, fix round 3

All 112 claims in the English **kubectl Basics** lesson are supported. The source receipt builder accepted the judgments with zero omissions and zero verdict flips. The receipt has SHA-256 `c2e8ab0c7840128705986bfdd08ce7f688c86dd464fb4dad15566b2144f4b242`. The combined verdicts have SHA-256 `f7a9978b368e0a0cef7564de3d3ec96e72e5698cadaf1cea355004de1be10f84`. [Source receipt](2026-12-07-kubernetes-basics-module-1.2-fix3-source-receipt.json) · [Combined verdicts](2026-12-07-kubernetes-basics-module-1.2-fix3-source-verdicts.json)

## Frozen inputs

Repair PR #4376 merged as `0e03366654b09a1fa1f96694a587200ae44ed878`. The lesson has Git blob `f92d346eb888514684828752a99f8586e95ef5ab` and SHA-256 `59fce8867389eba84c4736487c2b4196ffe9715fd98e29bc91949bdb1e5daa51` both before and after the repair. The canonical seed changed from SHA-256 `5cd0d86b85658e3ea3d1dabe8982267ac54d41e13f89ac746c2ee98ddc04c27f` to `03c1a48986435705b36a5f17873439c845d36e741985dccdfcbf49f2a46c83f6`. Round 3 used the former seed as its parent and the round-2 verdicts at SHA-256 `06e5c426d9c5a12fd0933aee16cddf6a5a1327807d729bcd5f0f6da48dcc7aee` as its prior set. [Repair PR](https://github.com/kube-dojo/kube-dojo.github.io/pull/4376) · [Round 2 record](2026-12-07-kubernetes-basics-module-1.2-fix2-round-record.md)

The main builder reproduced packet SHA-256 `e75d572e78daefc535867318430ed70910fa78b906609ec93567335fde85aae7`. The packet carries 109 supported judgments. The one reduced batch covers three claims and has an empty changed-range census because the lesson bytes match round 2. [Source receipt procedure](../source-receipt-procedure.md#3-fix-round-re-verify-only-what-changed)

| Reopened claim | Reason | Round-3 judgment |
| --- | --- | --- |
| `KB12-012` | Prior adjudication | Supported. The cited authentication and authorization material covers the premises for the lesson advice. |
| `KB12-060` | New candidate evidence | Supported. The pinned kind namer and Docker provider establish the control-plane name. The container inspect evidence establishes the `Id` the lab saves for cleanup. |
| `KB12-108` | The linked lesson's Git snapshot changed | Supported. The link still resolves to Module 1.3, Pods. |

## Verifier and replay

Gemini 4 Neon High through AGY verified the whole reduced batch at unpublished pin `82efe4a02bf375b1e2ce2ed4bd0e32b4fa5c23bd`. The validated task was `turn-kd-34-kb12fix3-b1a2`, nonce `e0916101aecb45a3886838f088acbd26`, with reply SHA-256 `8667a282cb3d99e3f4c1d4460b0d805cfefa8a8bb7e2df092cb432a023ff4be8`. The first attempt failed evidence validation because a quote crossed a redaction and inserted an ellipsis. The retry used the identical packet, pin, and verifier identity. Only its validated reply enters the verdict set.

`verify_retained` replayed all 116 upstream captures and re-derived one redaction with TruffleHog 3.99.0. The direct `check` exited 1 with `refused: live ledger needs exactly one page row`. Main at `0c1c18ee1180ed76119a75de27852863c77502ee` has zero active rows for this lesson and ledger SHA-256 `6a6229d35b77f6dcd552f01cbb73ff28f9249b964f45744661ec8053d9979e2f`. The unchanged `check()` function received those ledger bytes with one in-memory row containing the lesson path. It returned `accepted: true`, `reasons: []`, and overlay digest `sha256:c7face41aacec000fb826f73e473a2c7efc02b80572528f4d95eeeb24d684e0a`. A receipt copy with `KB12-001` set to `CONTRADICTED` was refused. The lead owns the live ledger row. [Prior example of the overlay check](2026-12-07-kubernetes-basics-module-1.4-fix1-round-record.md#receipt-and-ledger-check)

## Editorial, lab, and deployment

The lesson digest matches the fix-2 editorial and the diff across all 31 `author_guidance` entries is empty. The module score of 36/40 and lab score of 21/25 carry at this digest. The same guidance record approves all 31 guidance IDs and has SHA-256 `76b4b1782da2b6ffefe04e805e5960c8e850294650947e1b1830943319a449c9`. The editorial reply has SHA-256 `df52e61c4d60c6707da45a3c0e37161763eb2d0f6700c7ba88d6a6b0ebb98bf9`. [Editorial review](https://github.com/kube-dojo/kube-dojo.github.io/pull/4359)

The main-push lab succeeded at lesson merge commit `277cf169185d30c7e0d7d285234cc501b72cd596`. Its index binds the same lesson digest and proof SHA-256 `efc7fdab757e51f5dfdaa86e7871dbe5b5457badcb78e14bf92456296b858335`. The retained artifact contains 49 statement observations across 10 passing blocks. [Lab run and job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47848144393/job/146729357863)

The live lesson returned HTTP 200 and passed six exact HTML checks at `2026-12-07T17:00:13Z` after Pages deployed the repair merge. The HTML has SHA-256 `8248973d238f924c59d01fc6db694f0557c1f0238a07d479a2a3a41a48d64ddc`. The smoke record has SHA-256 `7370caeb9fdedc4e383029ad953e844afe77c1c10c8fac8ca19fb48afdf8d2bd`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47870878253) · [Deployed smoke](2026-12-07-kubernetes-basics-module-1.2-fix3-deployed-smoke.json)
