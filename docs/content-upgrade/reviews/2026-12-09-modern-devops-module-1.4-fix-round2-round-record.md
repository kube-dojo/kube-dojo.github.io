# Modern DevOps 1.4 Observability source fix round 2

The source receipt refused with `claim_verdict`. The full verdict set records 71 supported, 2 unsupported, and 0 contradicted claims out of 73. All 83 guidance premises are supported. The verifier reported zero material omissions, and the builder found zero verdict flips at an unchanged claim digest.

## Frozen inputs and verification

Repair PR [4625](https://github.com/kube-dojo/kube-dojo.github.io/pull/4625) merged as `22b62aaf30b78675776ddddf23ce1ed66071ab57`. The lesson blob is `45c7771d6f6f72874706c2e27bda435b8e1aece9` and the page SHA-256 is `35c20371f2ae7cd1033f7bb85a9aed444eeffbee471a39658b92dca3782bb10e`. The seed SHA-256 is `b2eae6341200fa77135759bf23ba9204003ee7eb0ccfeb4500c5d586affd6038` and the proof SHA-256 is `302bc6fb175ad4ddfff38ac3ae0b126c33ba367739554c6fa95af8dbbc33c37a`.

The builder carried 62 claims and reopened 11. One batch reviewed the 11 reopened claims and censused the whole page. The verifier was Claude Opus 5.5 (Anthropic, native Claude Code) at high effort in read-only mode. GPT-6.2 Sol (OpenAI, Codex) authored the repair and seed. The prior Anthropic editorial remains bound to the page digest and 31 advice IDs. It scored 34/40 for teaching and 21/25 for practice. [Editorial](2026-12-09-modern-devops-module-1.4-fix1-editorial.md) · [Guidance approval](2026-12-09-modern-devops-module-1.4-fix1-guidance.json)

Batch 1 used pin `fcacfa8839b9eda669799ae6f130fcba6438bb06`, task `turn-kd-41-md14fix2-f2-b01a`, and nonce `d3fab654676a473b99cd27260a6370d6`. The validator checked the sealed reply and all 49 supplied citations against the packet. It accepted 9 supported and 2 unsupported claims and 21 supported premises in the batch. No source verifier attempt was rejected. The packet SHA-256 is `21d1be680634df55fef22f1bc6acb805a74ef38ca4e52ac9bc4f656280aecae4`. The combined verdicts SHA-256 is `c9099ed299c0ad88b4b197784b3e60c8dbe2c411d8564dae746dff7f476f8228`. [Combined verdicts](2026-12-09-modern-devops-module-1.4-fix-round2-source-verdicts.json)

## Repair classes

| Class | Claims and lineage | Disposition |
| --- | --- | --- |
| A. Pod eviction and Events | `MD14-G029` and `MD14-C026` (`source_changed`, supported). `MD14-G001` and `MD14-C017` carried. | The kubelet eviction manager supports the Warning Event premise `MD14-G029.P3` and the diagram's eviction branch. Former premise `MD14-G029.I1` and omission 2 have supporting evidence. |
| B. Exercise output and Event advice | `MD14-G012` (`touched`, supported). `MD14-G009`, `MD14-C043`, and `MD14-G031` (`source_changed`, supported). `MD14-C044` and `MD14-C045` (`source_changed`, unsupported). `MD14-C037` carried. | The amended candidates support the expected 404, the kubelet's `Unhealthy` reason, and all advice premises. The remaining gaps concern JSONPath filtering, the reason column in the Event listing, and ConfigMap data in the recap. |
| C. PromQL types | `MD14-C015` and `MD14-C028` (`source_changed`, supported). `MD14-G014` and `MD14-G019` carried. | The PromQL parser supports the type error in both the worked contrast and the quiz. The retained functions documentation backs the reset-order advice. |
| D. Collector signal handling | `MD14-G004` (`source_changed`, supported). `MD14-C013` and `MD14-C019` carried. | The pinned Collector architecture supports receipt, processing, and export of logs. It resolves former premise `MD14-G004.I1` through `MD14-G004.P2`. |

## Remaining source findings

### MD14-C044, unsupported

Class B, readiness loop and Event output.

> Ready is read with the JSONPath filter [?(@.type=="Ready")]. kubectl get only links an uncaptured JSONPath page, so no candidate documents filters. No candidate shows the default events table printing the Unhealthy reason the loop greps for.

### MD14-C045, unsupported

Class B, exercise success criteria.

> The success criteria expect an Unhealthy event in kubectl get events and matching ConfigMap checks. events.go shows that the reason is recorded. No candidate shows it printed by kubectl get or documents ConfigMap data. No lab observation is supplied.

## Hosted lab and publication

The successful main-push kind run `48383832874`, job `148588766789`, used checkout `a32acc966ccb249e8f3d30d9857560b058dade66`. Artifact `16325404599` binds the page and proof digests. All 33 observations replayed against the index. Observation `b4s4` recorded HTTP 404, an `Unhealthy` Event, and `Ready=False`. Its SHA-256 is `e6106a3f36d394fa712c437c57962e35cd6b7a7593d1b1306afc3570cd85de75`. [Hosted lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48383832874/job/148588766789)

The active Pages deployment of the repair merge returned HTTP 200 and passed all five smoke assertions. Its HTML SHA-256 is `1ee0c98f6d871c99dc01d9456849d403b76e015304fa8038aa116d229f42bfbb`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48398594211) · [Smoke record](2026-12-09-modern-devops-module-1.4-fix-round2-deployed-smoke.json)

## Receipt and disposition

The unchanged receipt builder exited 1 with non-retryable `claim_verdict` and detail “claim MD14-C044 is not SUPPORTED (UNSUPPORTED)”. The receipt check, one-row overlay, and contradicted control require an issued receipt. The author independently replayed all 73 retained external snapshots and rederived the one recorded redaction. Source acceptance remains pending.

The Prerequisites lead owns the two Class B findings under #2278. The seed already retains the Kubernetes JSONPath and ConfigMap API references used by `MD14-C036`. The kubelet reason constant needs evidence for the next step in the chain, the Kubernetes Event table printer that places the reason in `kubectl get` output. [Kubernetes v1.37.0 printer](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/printers/internalversion/printers.go)
