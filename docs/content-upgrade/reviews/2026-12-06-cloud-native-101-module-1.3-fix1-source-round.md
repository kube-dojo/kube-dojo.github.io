# Cloud Native 101 Module 1.3 fix 1 source round

The receipt builder and retained-capture check accepted the [source receipt](2026-12-06-cloud-native-101-module-1.3-fix1-source-acceptance.json). The combined set covers all 80 seeded claims: 45 carried and 35 judged again in this round. It contains 80 supported, 0 unsupported, 0 contradicted, and 0 unreadable. The census of the changed lines found 0 material omissions. [Combined verdicts](2026-12-06-cloud-native-101-module-1.3-fix1-source-verdicts.json)

## Frozen page and evidence

- Repair PR #4291 merged at `46bfa1a4c91c7628655754c9bfd7a673f0f9ea21` from the approved head `4f7af0cfb4ff4ca684bde722f0ad7cd6d3bc769f`. The lesson has blob `f0987e51d0d80cc8fc1dc04883e67c2460be67b6` and SHA-256 `ec2b27759e5ceb42f9a62e400fee5e4bcb689876f6239cefac3b8f49c031fa19`. [Repair PR #4291](https://github.com/kube-dojo/kube-dojo.github.io/pull/4291) · [Repair record](2026-12-06-cloud-native-101-module-1.3-fix1-repair.md) · [Lesson](../../../src/content/docs/prerequisites/cloud-native-101/module-1.3-what-is-kubernetes.md)
- The seed has SHA-256 `8fb9512321ffe1384b119aed4a2a291d6453937795d3c420cee7973c44313a0c`, with author Claude Opus 5.5 (Anthropic family). Its parent seed, read from the seed file at the parent of `46bfa1a4`, has SHA-256 `f1f7ff62f9a326cd6d7cfd9bd1b672f3bec8e4443dc4a38819a09f16e01a6fa9`. The previous combined verdicts have SHA-256 `3133dbde39b97033a0945fcdfde71c7750489cb36031f8e94706857aab8c5078`. [Seed](../../citation-seeds/prerequisites-cloud-native-101-module-1.3-what-is-kubernetes.json) · [Prior verdicts](2026-12-06-cloud-native-101-module-1.3-round1-source-verdicts.json)
- Main's builder rebuilt the packet with SHA-256 `d2c05308a9408814fa6b928a6d03e241fb24794607bf23184f8983a770ed4a30`, the value in the repair record. It carries 45 judgments and re-verifies 35 claims: 1 `touched`, 14 `source_changed` and 20 `affected`. The census scope is `changed`, over lines 21–96 and 290–296. All 11 round 1 negatives were re-verified, 1 as `touched` and 10 as `source_changed`.
- The receipt and `check` rebuilt all 62 external snapshots from the retained captures with the pinned TruffleHog 3.99.0. That includes re-deriving the redaction on one snapshot, the Docker `system info` reference.
- The final independent editorial call (Gemini 4 Neon High, Google family, read-only at high effort) reviewed `4f7af0cfb4ff4ca684bde722f0ad7cd6d3bc769f`, whose lesson bytes have the SHA-256 above. It returned `APPROVE`, 33/40 for the lesson and 21/25 for practice, with every dimension at 4 or above. Its run nonce is `0f524c760bb347bb9e19842c88ff0829` and its reply SHA-256 is `24dd97b4f00691e7f21519100b8ca833437a58039526c916db29bf5e499e4cbb`. [Final editorial record](https://github.com/kube-dojo/kube-dojo.github.io/pull/4291#issuecomment-7464058572)
- The hosted "Lab proofs on kind" run at the same head passed all 8 required blocks and 28 statements. The proof `scripts/labs/proofs/cn101-1.3-what-is-kubernetes.json` has SHA-256 `989df760292feb07d90332afe0921a1abf1d70119a8857cda5e57b44ca5ecc9b` and binds the lesson SHA-256 above. [Hosted lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47694715428/job/146224981752)
- The live lesson returned HTTP 200 and matched all five expected strings. The recorder matched the deployment's lesson bytes to the round input. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47698223921) · [Deployed smoke](2026-12-06-cloud-native-101-module-1.3-fix1-source-deployed-smoke.json)
- [Source acceptance receipt](2026-12-06-cloud-native-101-module-1.3-fix1-source-acceptance.json), SHA-256 `ebd02246f89f79207d5f4afde505dadc9e342e4ccdb3fa7622d26886d38454ea`. `check` with the retained captures returned `accepted: true` with no reasons.

## Sibling page bindings

Seven claims cite committed Git objects. CN13-001 and CN13-002 cite the lesson's own blob. CN13-003 cites Modules 1.1 and 1.2, CN13-030 cites `docs/pins/kubernetes.yaml` and `.github/workflows/lab-pilot.yml`, CN13-037 cites Kubernetes Basics Module 1.1, and CN13-080 cites Module 1.4. All seven seeded blobs equal the blobs on main `c4eca0a46b9c178aff30403d7cbcef3ec745d84d`, so no seed refresh was needed before batching.

## Independent source verification

All three batches used the same attested Gemini 4 Neon High identity (Google family) on AGY at high effort. The dispatcher resolved the model from the AGY stream. That is the same verifier identity as round 1. The seed author is Anthropic and the page's earlier author is OpenAI. Each batch was pinned to the unpushed packet commit `b72b6c5f93e3bd63381c6ba6fbb8930293421f32` and read its matching mounted packet. At most two batches were in flight, between 20:26 and 20:43 UTC. Every reply was checked for packet binding, claim coverage, candidate sources, snapshot digests and literal quotes before merging. The 45 carried judgments, all by the round 1 Google verifier, remain supported. The round has zero verdict flips and no adjudication.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Unreadable | Omissions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `33491582ddab4f1f9e873555c7023825` | 12 | 0 | 0 | 0 | 0 |
| 2 | `43b9d9c9b5994b098c98b2ccca0a6e70` | 12 | 0 | 0 | 0 | 0 |
| 3 | `39fb14eabac5454f959961da2ae8ca1d` | 11 | 0 | 0 | 0 | 0 |

The combined verdict SHA-256 is `732ab389bdfcf298fea99563212ae08d4d0ba5dd7e4d703cb55134cbd0547bab`.

The first batch 1 run (nonce `486f7344a40d488284e23ae8b8dd53e2`) judged the same 12 claims supported with literal quotes. Ten of its source citations, across CN13-007 to CN13-012, carried six distinct snapshot digests that occur nowhere in the packet, the seed or the retained captures. The receipt builder refused that attempt with `invalid_claim_evidence`, which is retryable. Batch 1 was rerun once, and its prompt then named the packet field to copy the digest from. Batch 3 received the same added sentence; batch 2 had already started. Only the rerun entered the combined verdicts. The refused attempt is kept with the round's archived evidence.

The lesson awaits the lead's acceptance decision. This record changes no ledger entry.
