# Kubernetes Basics hub: source fix round (round 4)

This round rebinds the held hub candidate in [#4414](https://github.com/kube-dojo/kube-dojo.github.io/pull/4414) to the module pages now on `main`, under [#2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278) and [#4099](https://github.com/kube-dojo/kube-dojo.github.io/issues/4099). It closes the second residual of the [candidate record](2026-12-08-kubernetes-basics-hub-candidate.md): the Kubernetes Basics 1.5 moonshot landed ([#4391](https://github.com/kube-dojo/kube-dojo.github.io/pull/4391)), so the hub claims citing Module 1.5 bound a superseded blob. The hub page did not change. For the seed and receipt, the Final bytes table below replaces the one in the candidate record.

## What changed

The branch was updated from `main` (head `14953949f071`). The update left the page bytes unchanged: SHA-256 `cfeb48c6…`, blob `1ccb86c6e4cd`. The seed was rebuilt with `main`'s builder, using the round-3 seed as parent and the same claim proposals. Only the capture file paths were remapped to the retained captures, matched by `retrieval_uri`, and their snapshot digests are unchanged.

The census covered every candidate that binds a repository page.

| Source | Blob in round 3 | Blob on `main` `bad6f043f007` | Claims citing it |
| --- | --- | --- | --- |
| `module-1.5-services.md` | `f2e9d0222848` | `d5951bdba996` (changed) | KB005, KB010, KB020, KB025, KB029, KB030, KB036, KB040, KB042 |
| Modules 1.1 to 1.4 and 1.6 to 1.8 | unchanged | unchanged | carried |
| `prerequisites/index.md` | `eb91d9e20a72` | unchanged | carried |
| `cloud-native-101/index.md` | `62fbec92ff8c` | unchanged | carried |

The ten external captures are the round-3 snapshots, byte for byte. Apart from `page_commit` and `parent`, the new seed differs from the round-3 seed only in the Module 1.5 source entry and the nine claims' `candidate_source_refs`.

The packet came from `main`'s builder and exited 0 with no coverage gap. It carried 33 claims and re-verified 9, all with reason `source_changed`. Census scope was `changed` with no changed ranges, and no claim was removed.

## Verification

One batch covered the nine reopened claims. The verifier was `gpt-6.2-sol` (OpenAI) on Codex at effort high, read-only and pinned to the unpushed seed commit `ccf73e7c7c58` on this branch. That is the same verifier identity that judged the 33 carried claims in round 3. Author: `claude-opus-5-5` (Anthropic).

| Batch | Task | Nonce | Started | Finished | Duration |
| --- | --- | --- | --- | --- | --- |
| 1 of 1 | `turn-kd-35-kbhubfix-r4b1` | `a6f7babca1554d7fb1e69b2eb9340da2` | 2026-12-08T03:11:16Z | 2026-12-08T03:16:16Z | 291.5 s |

Result: 9/9 SUPPORTED, zero omissions and zero verdict flips. All 42 claims in the receipt are SUPPORTED. Before the merge, I checked every cited source in the reply against the batch packet: each is one of the claim's candidates, each snapshot digest equals the packet field, and each quote is a literal substring of the source text. None failed.

`build_source_receipt check` used the retained captures and the live ledger row. It returned `accepted: true` with `reasons: []`, live ledger digest `sha256:aefd31907fb0d1dff7be833770bef51049a9fde4cf46eecc08f1dcfb4610209a`, and replayed the raw bytes, including redaction re-derivation. For the negative control, a copy of the receipt with KB001 set to CONTRADICTED was refused with `claim_verdict`: "claim KB001 is not SUPPORTED (CONTRADICTED)".

## Editorial

The page bytes are identical to those [editorial round 4](2026-12-08-kubernetes-basics-hub-editorial-round-4.json) reviewed: `hub_sha256` there equals the page SHA-256 below. Its verdict carries: `gpt-6.2-sol` (OpenAI), APPROVE_WITH_NITS, 33/40, every D at least 4, no mandatory fix. The round changed no page text, so no new editorial call was made.

## Final bytes

| Input | SHA-256 |
| --- | --- |
| Hub page (unchanged) | `cfeb48c68ad089f7981cb30e796bc212d9b8460918aa4df60ca7e730ab36a0ff` |
| Seed | `d6957d65ab3f747fd6464f6b89916cb85d14c94fba3a7726d58ada40b9124f29` |
| Packet (not committed) | `fda51f83eaa589b7b5ca8d2a1ffa4f2a4ff277358e0a0e0c56ef075931c1d641` |
| Parent seed (round 3) | `dda3f5e68cf9bb31dedc3893ebd0651dfec3cda020b1b8cfff8050ddff1793c7` |
| Parent verdicts ([round 3](2026-12-08-kubernetes-basics-hub-round-3-source-verdicts.json)) | `14f7ba537818984478b260b6295eb3edeb39b5762007735840ca8a64aa0d4b4b` |
| [Round-4 verdicts](2026-12-08-kubernetes-basics-hub-round-4-source-verdicts.json) | `1fae5511d3bde3d8130c7dbdcc593441dad99750f1133ce668af0022824151a1` |
| [Source receipt](2026-12-08-kubernetes-basics-hub-round-4-source-acceptance.json), file | `9a543f418616306eacd98866a44bd1eeb4ac90111fc84e92eb7bcaab4b47a888` |
| Source receipt, canonical (`source_acceptance.canonical_digest`) | `3407115460652ac076aa595697300da1999a54a370ff77ab0976571ef35dbbeb` |
| [Editorial round 4](2026-12-08-kubernetes-basics-hub-editorial-round-4.json) | `d60add24b33439d5a04cf51665b2d05d0b5e5b8c20c788e2f95ed114f29c5069` |

The round-3 receipt stays committed as the previous record. It binds the superseded seed and is no longer the candidate's receipt.

## Residuals

- Landing still needs a reviewed pending rebind record for the hub on `main`, then the landing PR and deployed smoke. Owner: the stream lead for `epic:13636`.
- Module 1.5 uses Bash 4 syntax in its setup without stating Bash 4 in its prerequisites. This carries over from the candidate record. Owner: the stream lead for `epic:13636`.
