# Kubernetes Basics 1.5 Services source verification, fix round 1

Gemini 4 Neon High supported all 26 reopened claims. With 79 carried judgments, the round supports all 105 claims. It found zero unsupported, contradicted or unreadable claims, zero unsupported guidance premises, zero material omissions and zero verdict flips. The receipt passed the builder's in-memory candidate-row check. The lead owns adoption in the live ledger. [Combined verdicts](2026-12-07-kubernetes-basics-module-1.5-fix-round-1-source-verdicts.json) · [Source receipt](2026-12-07-kubernetes-basics-module-1.5-fix-round-1-source-acceptance.json)

## Bound inputs

- Repair [#4377](https://github.com/kube-dojo/kube-dojo.github.io/pull/4377) merged at `0c1c18ee1180ed76119a75de27852863c77502ee` from approved head `782db8b0838133c3ce08df8fa47d177c185b6a77`. The English lesson blob is `f2e9d0222848385a4d796750e3626773212e19ad` and its SHA-256 is `475040cdb55adb69810ef19a93255ec742eb475f504b45f29fb1717597b997f1`. The lab proof SHA-256 is `28178d3d60a4ea2d460f42e155fe0c1f5127540f89df6cc3a19273b8700b8892`. [Repair record](2026-12-07-kubernetes-basics-module-1.5-fix1-repair.md)
- The seed SHA-256 is `657190135cdec3506efc0f4a973229fcc708cf2d16c00f6720a47fd63041f9bd`. Its parent seed SHA-256 is `ea53f2fd544f8f604203a60f8284af2cbaf251c33d6305cb6211ed7d198cb384`. The prior verdicts SHA-256 is `7bbacde1712d6f317e93cccfc908e215256cb9d16f3c36b9e3f43e3de4bfafaa`. [Seed](../../citation-seeds/prerequisites-kubernetes-basics-module-1.5-services.json) · [Prior verdicts](2026-12-07-kubernetes-basics-module-1.5-round1-source-verdicts.json)
- Main's builder reproduced packet SHA-256 `be14f597333bdaf3ecbd78e4caae74d531d5fcb573d73825b027302449988c6e` byte for byte from the repair merge. Changed contexts are lines 59–112, 228–288 and 445–460. Batch 1 checked the whole page because the prior round reported an omission. The packet had zero literal or unwaived link gaps and retained the optional browser-scenario link waiver. The receipt replayed 96 upstream captures and nine Git snapshots, including three upstream redactions re-derived with TruffleHog 3.99.0.
- The Docker CLI capture uses the identifier `dockerCli`. In tag `v28.0.4`, the zero-argument assignment is `opts.refs = []string{dockerCli.CurrentContext()}`. [Pinned Docker CLI source](https://raw.githubusercontent.com/docker/cli/v28.0.4/cli/command/context/inspect.go)

## Independent source verification

The three batches ran sequentially at unpublished pin `d5f8fc6c1b247aeff429a11e72962d33b804c64e`. AGY attested `gemini-4-neon-high`, high effort, read-only, on each reply. Each reply passed the packet binding, claim coverage, snapshot digest and literal quote checks.

| Batch | Task | Nonce | Supported | Sealed reply SHA-256 |
| --- | --- | --- | ---: | --- |
| 1 | `turn-kd-34-kb15fix1-f1b1` | `44f34e11aa094365b5cd5697cd401ba4` | 12 | `79de2a81f392995fab3986453e7a6e03fb9068dcef373ebd4ff705518afb508c` |
| 2 | `turn-kd-34-kb15fix1-f1b2` | `0b7405eab1ce4f8497e0e749ad36bf4a` | 12 | `caea83f9c15f2dc9fc09034d4b64d589e5a4d3a198545ffe539bba48435a0430` |
| 3 | `turn-kd-34-kb15fix1-f1b3` | `8218c87927eb4d4fa197ed03a670b47c` | 2 | `644107467df06b8e8eb29a4cae05e2af9db7772b9118a62401eab7d9a9290517` |

## Receipt and ledger check

The combined verdicts SHA-256 is `8ee18f5dc74512f0c01e2be4ea9fef9e8aa22bdd95c5f19e89d44f3338651447`. The source receipt SHA-256 is `524374f77fe8b968c039302bf8e7c1ea7c302fb3c28960d75688c492decab809`. The receipt binds `turn-kd-34-kb15fix1-ed1`, the independent editorial approval on the same English page bytes. The lesson scored 35/40, the practice 22/25 and every dimension met its floor. All 15 guidance entries were approved. The editorial reply SHA-256 is `e9c40fd221170c6a917af3c4bad848264ca0c2592dd3a1c941aa6dbe997ca71a` and the guidance record SHA-256 is `e7393fa2e3dc762a40d6e53d32f90309be442ec8f727b016ede03fde17461f61`.

The direct CLI `check` returned `refused: live ledger needs exactly one page row`. The ledger at main `fbe70bdb4ff354f3706b2c6d0b0aa43f85032391` has SHA-256 `6a6229d35b77f6dcd552f01cbb73ff28f9249b964f45744661ec8053d9979e2f` and zero active rows for Services. The unchanged `check()` function returned `accepted: true` and `reasons: []` with one in-memory path row and the retained captures. The overlay digest is `sha256:2cdefba50df061a5fccf51d7253369e3d4c6f8d1cd5de14213ddaed6f5cf05cd`. The same check refused a scratch receipt with `KB15-001` set to `CONTRADICTED`. The real ledger row and direct check belong to lead adoption. [Deployments check precedent](2026-12-07-kubernetes-basics-module-1.4-fix1-round-record.md#receipt-and-ledger-check)

## Lab and deployed smoke

The main-push kind lab passed all eight blocks, 42 exercise statements and 18 verification statements on the repair merge. Artifact `16084648525` binds the page and proof digests to that run. The seed contains zero `lab_run` claims. [Main lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47873486738/job/146823741799)

Pages deployed the repair merge. The live route returned HTTP 200 and passed all eight exact-string checks, including all three repaired passages. HTML SHA-256 is `a6cd1316b69aa8da0b7104077c2e16b1c9b4f581ec8dc4e9f41e3ca417db8e51`. Smoke record SHA-256 is `113f144d3ca9bf6d2529290221e6674d5f80daf6a48f7a40a589571c27c9130c`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47873486901) · [Deployed smoke record](2026-12-07-kubernetes-basics-module-1.5-fix-round-1-deployed-smoke.json)
