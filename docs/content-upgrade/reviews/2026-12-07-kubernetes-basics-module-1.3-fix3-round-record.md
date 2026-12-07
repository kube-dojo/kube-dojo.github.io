# Kubernetes Basics 1.3 Pods source fix round 3

The source receipt covers all 162 claims in the English Pods lesson. All are supported, with zero omissions or verdict flips. The receipt SHA-256 is `176902b0fa25d9143dbd1488de259063311467a8ea1a4f36f3fc4e9f212e590c`. The combined verdicts SHA-256 is `1d52c52392404934e8f6c86e4d14544ad704d89ecb0f37f34208d19519859c17`. [Source receipt](2026-12-07-kubernetes-basics-module-1.3-fix3-source-receipt.json) · [Combined verdicts](2026-12-07-kubernetes-basics-module-1.3-fix3-source-verdicts.json)

## Frozen inputs and judgments

Repair PR #4401 merged as `2951fa41856a4d4560a166e7c1ad3e2f4209c1eb`. The lesson blob is `2d9d11ff0c89c8500aa0c1134f9fa1a8958f9146` and its SHA-256 is `e6c1feaca063ae9f950df468851c33347461007680810c9d084dc54e8116f460` before and after the repair. The seed SHA-256 changed from `23f6b1278fbc84917a1471efc630b1053c1d8d6e3b426ae791fc948f0cb462a2` to `109189d534df4a533859275d27c11a52049a4d97f8c87ee8cdc70624e78925ec`. The former is the parent seed. The round-2 verdicts at SHA-256 `0998dd9f3f7d25cb478f98abeba490005a7271db3c61f7456e34eb4454c358f0` are the prior set. [Repair PR](https://github.com/kube-dojo/kube-dojo.github.io/pull/4401) · [Round 2 record](2026-12-07-kubernetes-basics-module-1.3-fix2-round-record.md)

Main's builder reproduced packet SHA-256 `2e250891feb577ff6b098ce1779ef513d9fb4d7fd92c38c1cd8db6048818b9cb`. It carried 160 supported judgments and reopened two claims because their candidate sources changed. The single reduced batch has an empty changed-range census. [Source receipt procedure](../source-receipt-procedure.md#3-fix-round-re-verify-only-what-changed)

| Claim | Round 3 judgment |
| --- | --- |
| `KB13-004` | Supported. Bash 4.0 NEWS documents the lowercase expansion among the new features. The linked lesson and the tool references support the other prerequisites. |
| `KB13-140` and `KB13-140.P2` | Supported. BusyBox 1.37.0 reports the failing pathname. The Kubernetes log reference establishes how the lesson retrieves the earlier container's output. The verifier also supported the termination-state and memory-failure premises. |

Gemini 4 Neon High verified the reduced batch through native AGY. The task was `turn-kd-34-kb13fix3-b1a1`, nonce `184ef53f53244e2fad78e4445d3976b8`, at unpublished pin `3981095a716742b0f42996fffa2afd304dd54c24`. The validated reply SHA-256 is `dd2fbfc1fbaff46207d01da5204acdaba4c3ef7f3a1dae7c52f972cda2654b9e`. Both reopened claims have new claim digests.

## Receipt and ledger check

`verify_retained` replayed 120 external captures and re-derived five redaction spans in three sources using TruffleHog 3.99.0. The direct `check` exited 1 with `refused: live ledger needs exactly one page row`. Main at `7046c18e1ebe4706f80f23c9704a3bffd9842c77` had zero active rows for this lesson and ledger SHA-256 `cc341788c8d7affd3aad02d07add2546bcd046989c85ba8406b730b9628f6240`.

The same `check()` function received those ledger bytes with one in-memory row containing the lesson path. It returned `accepted: true`, `reasons: []`, and overlay digest `sha256:fed576ab5e5de69e8744f2856777e399b322b158f57b394b553dc4d81497e8e1`. The checker refused a receipt copy with `KB13-004` set to `CONTRADICTED`. The lead owns the live adoption row. [Prior overlay check](2026-12-07-kubernetes-basics-module-1.2-fix3-round-record.md#verifier-and-replay)

## Editorial, lab, and publication

The lesson digest matches the fix-2 editorial. All 37 guidance entries retain their wording, spans, classes, and premises. Only the candidate references for `KB13-140` changed among guidance entries. Teaching scored 37/40, practice 23/25, and every dimension scored at least four. The editorial reply SHA-256 is `5d5a72b4ba846cce7faff3219fe0c36a0d3ea44ad6182073072da095669570f1`. The guidance approval for all 37 IDs has SHA-256 `7bbfeed51688c692290d91d6a5b8727cabfd2036fa8f638facdb9be9ce930b97`. [Editorial review](https://github.com/kube-dojo/kube-dojo.github.io/pull/4383)

The main-push kind job passed eight blocks and sealed 35 statements at `acb61fe384a9d06b18c0082ebcc4ca10eb756a32`. The retained index binds the same lesson and lab proof SHA-256 `a382b64884076bf1aa17a907cbff72c88b0dec3513d218b00bf92056eb8f251a`. [Lab run and job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47887357887/job/146867942592)

The live lesson returned HTTP 200 after Pages deployed the repair merge. The smoke recorder passed nine exact HTML checks at `2026-12-07T21:37:22Z`. The HTML SHA-256 is `efed0f9c9448c61d8fb5d45de9da0993e526518dd97654ee6e07bedff7146a45`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47923414104) · [Deployed smoke](2026-12-07-kubernetes-basics-module-1.3-fix3-deployed-smoke.json)
