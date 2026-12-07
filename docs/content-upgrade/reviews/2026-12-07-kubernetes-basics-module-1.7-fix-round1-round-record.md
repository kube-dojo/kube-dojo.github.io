# Kubernetes Basics 1.7 source verification, fix round 1

The source verifier supported 154 of 155 claims. One claim was unsupported. There were zero contradictions, unreadable claims, unsupported guidance premises, material omissions, and verdict flips. The builder refused the receipt with `claim_verdict` for `KB17-C036`. [Combined verdicts](2026-12-07-kubernetes-basics-module-1.7-fix-round1-source-verdicts.json)

## Frozen inputs

The English lesson **Namespaces and Labels** at repair merge `7858433c9ee22f6daa972d66093b53c433ccacb3` has blob `293a6992bda70b3a9e2140f224c3fcbcdf894f10` and SHA-256 `b5fa672197e6d92d21e77d995c5f4cd30c75911871a81b60cd4efd8d79374b96`. The repaired seed has SHA-256 `fb8a31c1e7cd27a6e5681cf4be4fe8b2315ee88a9b9748063a48ce9864a7de6f`. It includes 155 material claims and 129 candidates. [Repair PR #4385](https://github.com/kube-dojo/kube-dojo.github.io/pull/4385) · [Canonical seed](../../citation-seeds/prerequisites-kubernetes-basics-module-1.7-namespaces-labels.json)

The parent seed SHA-256 is `cf780738dc2a82300b01fe541e4c21b7c7cd146b0763cff0b654e39aa706bee2`. The previous verdict set has SHA-256 `0e8b0cac184015dc6bb119b5661c5439242df8bfbf5b94cd8dcb40649e731141`. Its receipt was refused because the inventory omitted the policy readout instruction. The repair added that instruction and addressed the negative findings from that round. [Round 1 record](2026-12-07-kubernetes-basics-module-1.7-round1-round-record.md) · [Prior verdicts](2026-12-07-kubernetes-basics-module-1.7-round1-source-verdicts.json)

Main's builder reproduced packet SHA-256 `57e74eb89515c245e43a4b12f361e9408a771e3ba36e54a9f2256bc689a94344` without a literal or link gap. It carried 58 judgments and reopened 97 claims. It identified changed-context ranges 86–157, 181–204, 257–318, and 428–631. Batch 1 repeated the full 667-line omission census because the prior round reported an omission. The nine reduced batches share unpublished commit `f60c1b81bf577004f0261667338ed3f4feabfc47`. The retained-source replay passed for 121 external captures and re-derived both redactions. [Source receipt procedure](../source-receipt-procedure.md)

## Verifier and replay

Gemini 4 Neon High through native AGY judged all nine batches in read-only mode. The verifier's Google model family is independent of the page and seed authors' OpenAI family. Each counted reply matched the pinned packet, and every supporting quotation and digest matched a candidate in its batch. The runs were sequential.

| Batch | Task | Run nonce | Supported | Unsupported | Contradicted | Unreadable | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-34-kb17fix1b-f1b01a1` | `f2b29625c3104920a064fdfd6a619f95` | 12 | 0 | 0 | 0 | 0 |
| 2 | `turn-kd-34-kb17fix1b-f1b02a1` | `f1b021ff34204241bfb97422b5833ac1` | 11 | 1 | 0 | 0 | 0 |
| 3 | `turn-kd-34-kb17fix1b-f1b03a1` | `fd85be51fc1b4feaa72465a6dc865f91` | 12 | 0 | 0 | 0 | 0 |
| 4 | `turn-kd-34-kb17fix1b-f1b04a1` | `9033d8bfa3b44d41a95b21c9e1d4edc1` | 12 | 0 | 0 | 0 | 0 |
| 5 | `turn-kd-34-kb17fix1b-f1b05a1` | `36affdbff5d04de19090c135be55b7b3` | 12 | 0 | 0 | 0 | 0 |
| 6 | `turn-kd-34-kb17fix1b-f1b06a1` | `ed4fc1a616984fe2b66bbc27a653683b` | 12 | 0 | 0 | 0 | 0 |
| 7 | `turn-kd-34-kb17fix1b-f1b07a1` | `2cb0b3e8d14c413fb3c121edc61d0d71` | 12 | 0 | 0 | 0 | 0 |
| 8 | `turn-kd-34-kb17fix1b-f1b08a1` | `48471e3a5e58490abe28ab708c9f40e1` | 12 | 0 | 0 | 0 | 0 |
| 9 | `turn-kd-34-kb17fix1b-f1b09a1` | `acfbeee9bd96409cae3af95a40df87b3` | 1 | 0 | 0 | 0 | 0 |

All 20 earlier negative claims are supported in the repaired inventory. Both previously unsupported guidance premises were addressed. The scheduling premise is supported. The cleanup guidance was narrowed and the remaining premises are supported. The policy readout instruction is now covered by supported claim `KB17-C142`.

The combined verdicts have SHA-256 `f0bd0350c0eee4c6afdfedbd5d69666f7ae687bf08d7f6ceef513746d23921ef`. The receipt command exited 1. It produced no receipt to pass to `check`.

## Remaining finding

| Class | Claim, line | Gap | Owner |
| --- | --- | --- | --- |
| Template and shell syntax | KB17-C036, 154 | The evidence omits the current lab template and the rules it uses to test readiness. | Prerequisites workstream (#2278) |

Batch 2 marked **KB17-C036 UNSUPPORTED**.

> Candidate sources support Module 1.5 using EndpointSlices (module-1.5-services.md), the kubernetes.io/service-name label (endpoint-slices and discovery/v1 types.go), and optional EndpointConditions.Ready with nil interpreted as true (discovery/v1 types.go). However, two links are missing from candidate_source_refs: (1) the committed Module 1.7 lesson is absent (only module-1.5-services.md is provided, and its slab_ready_addresses template uses {{if .conditions.ready}}{{index .addresses 0}} rather than requiring both an address and explicit ready=true), and (2) no external candidate documents kubectl -o go-template or Go text/template truthiness semantics establishing that the lab template requires an explicit ready=true and excludes nil/unspecified ready values.

The prior verdict supported this claim with a different Module 1.5 blob. The changed candidate digest makes this a fresh negative judgment outside the flip rule. The next repair can cite the exact Module 1.7 lab body for the exercise's own condition and the captured kubectl printer and Go template references for its semantics.

## Editorial, lab, and deployment

Gemini 4 Neon High through native AGY reviewed the exact lesson and proof at `c516005e138ef159d8aa3f89610a45a0847a1ccc` and issued `APPROVE_WITH_NITS`. It scored the lesson 35/40 and the lab 21/25, with every score at least 4. It approved all 13 labelled guidance claims by ID. The guidance record SHA-256 is `b62466db8531f2b17c64049509b553146f8227a49f26b28920ba4c7c2585dcc8`. The sealed editorial reply SHA-256 is `300279065380026fe8697c97414536cc798fb3fe41a36cc4c0015da7508dbd04`. The lesson and lab proof match the repair merge. The track hub's time estimate remains a track-level follow-up. [Exact-head repair review](https://github.com/kube-dojo/kube-dojo.github.io/pull/4385#issuecomment-7491735322)

The push to `main` on the repair merge passed all 11 lab blocks. The verifier checked 42 retained statement digests, the page and proof digests, and the archive and manifest seals. The artifact manifest SHA-256 is `e4d573ae2410b8ec3d4b35c29551e4026f056c8c7e9f55881d225a98fd832134`. The run observed ready endpoints for stable and canary Pods (blocks 5 and 6), the extra Pod's quota rejection and absence (blocks 7 and 8), the annotation and label checks (block 9), unchanged Service UID on selector restore (block 10), and the cleanup confirmation (block 11). These are observations of the landed exercise. General tool claims were judged from the frozen source candidates. [Main lab run and job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47891825079/job/146883824831)

The deployed lesson returned HTTP 200 and passed seven HTML checks, including the corrected Events flag and the stable endpoint comparison. The HTML SHA-256 is `891fb14164a58f6ec8467eab48aee5b83e708f4a3c2f90fa2ceefecbc2caf021`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47891825266) · [Deployed smoke](2026-12-07-kubernetes-basics-module-1.7-fix-round1-deployed-smoke.json)
