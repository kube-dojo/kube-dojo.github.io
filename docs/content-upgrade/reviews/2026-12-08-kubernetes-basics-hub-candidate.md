# Kubernetes Basics hub candidate

The candidate syncs the Kubernetes Basics hub with its eight accepted modules under [#2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278). It is held: the hub on `main` is accepted, so the candidate lands only through a reviewed pending rebind record ([#4099](https://github.com/kube-dojo/kube-dojo.github.io/issues/4099)), after the Kubernetes Basics 1.5 pending window closes.

## What changes

| Line | Before | Candidate | Ground |
| --- | --- | --- | --- |
| 6 | "Before starting, have Docker installed and complete Cloud Native 101." | Links Cloud Native 101 for learners who need the container foundation, names the shared tools (Bash, a local Docker engine, kind, kubectl), says several exercises need Bash 4 or later and some need curl, and links Module 1.1's tool setup | Module 1.1 recommends reviewing Cloud Native 101 as needed; module prerequisites and setups (editorial rounds 1 to 3) |
| 8 | "setting up your first local cluster" | "creating and inspecting a local practice cluster" | Cloud Native 101 Module 1.3 already creates a kind cluster (editorial round 1) |
| 17 | 100–140 min | 75–105 min | Module 1.2 header |
| 18 | 80–110 min | 65–90 min | Module 1.3 header |
| 19 | 90–130 min | 75–105 min | Module 1.4 header |
| 20 | 80–110 min, "dynamic pods" | 70–100 min, "dynamic Pods" | Module 1.5 header; the hub capitalizes Pods elsewhere |
| 22 | 50–80 min | 65–95 min | Module 1.7 header |
| 25 | 600–860 minutes (about 10 hours–14 hours 20 minutes) | 550–785 minutes (about 9 hours 10 minutes–13 hours 5 minutes) | 80+75+65+75+70+60+65+60 = 550; 110+105+90+105+100+90+95+90 = 785 |

Title, sidebar order, link text, link targets, the other descriptions and paragraph 3 are unchanged. Every hub statement was checked against the accepted module pages on `main` (census in [#4414](https://github.com/kube-dojo/kube-dojo.github.io/pull/4414)).

## Source rounds

The author is `claude-opus-5-5` (Anthropic). Every verifier batch ran `gpt-6.2-sol` (OpenAI) on Codex, read-only and pinned to the PR head. No parent seed was used for round 1: the accepted seed's verifier family is Anthropic, the same as this author's, so no prior verdict could carry.

| Round | Seed parent | Claims | Result | Head pinned |
| --- | --- | --- | --- | --- |
| 1 | none | 39 | 39/39 SUPPORTED, zero omissions | `9d8cad7ea382` |
| 2 | round 1 | 40 | 40/40 SUPPORTED, zero omissions; every claim re-verified (introduction edit) | `e95c96c833e6` |
| 3 | round 2 | 42 | 42/42 SUPPORTED, zero omissions; every claim re-verified, page-wide census | `c1a6af7757ab` |

Zero verdict flips. Two batch replies (round 1 batch 3, round 2 batch 2) cited the Deployment capture with a mistyped snapshot digest; the receipt builder refused the first with `invalid_claim_evidence`, and both batches were rerun as new tasks and replaced in the merge, as the procedure allows for reply evidence errors. The failed attempts are kept in the evidence archive. A seed for an intermediate page revision (commit `b9fbf26bed28`) was never verified: editorial round 3 rejected those bytes first, so it was replaced.

The Secret concept page could not be captured into the seed: the pinned TruffleHog Docker detector reports its registry-credential example and value redaction cannot clear it. The Secrets claims cite the [Secrets good practices](https://kubernetes.io/docs/concepts/security/secrets-good-practices/) page instead, which states the same storage and access facts. The upstream-accuracy claims for the row descriptions (KB033 to KB039) are `mixed`: their table lines also carry the module link, so each also cites its module page. The packet passed the coverage check with no waivers in every round.

## Editorial

Four whole-page calls by `gpt-6.2-sol` (OpenAI, Codex), rubric `docs/quality-rubric.md` D1 to D8. The hub has no exercise, so D3, D4, D5 and D8 were rated proportionately for a navigation hub as `docs/review-contract.md` allows, and L1 to L5 do not apply; this matches the Cloud Native 101 hub precedent.

| Round | Page SHA-256 | Verdict | Total | Mandatory fix |
| --- | --- | --- | --- | --- |
| [1](2026-12-08-kubernetes-basics-hub-editorial-round-1.json) | `b2ec2318…` | NEEDS_CHANGES | 32 (D2 3) | Entry route stated as a requirement; "first local cluster" |
| [2](2026-12-08-kubernetes-basics-hub-editorial-round-2.json) | `fcfe45b5…` | NEEDS_CHANGES | 32 (D2 3) | Bash 4 and curl requirements missing |
| [3](2026-12-08-kubernetes-basics-hub-editorial-round-3.json) | `6ad26a2e…` | NEEDS_CHANGES | 32 (D2 3) | Module 1.5 setup also uses Bash 4 syntax |
| [4](2026-12-08-kubernetes-basics-hub-editorial-round-4.json) | `cfeb48c6…` | APPROVE_WITH_NITS | 33, each D at least 4 | none |

Round 4 is at the final page bytes. Its two optional notes (a more direct opening on line 6, plainer wording on line 25) were not applied, so the reviewed bytes stand.

## Final bytes

| Input | SHA-256 |
| --- | --- |
| Hub page | `cfeb48c68ad089f7981cb30e796bc212d9b8460918aa4df60ca7e730ab36a0ff` |
| Seed | `dda3f5e68cf9bb31dedc3893ebd0651dfec3cda020b1b8cfff8050ddff1793c7` |
| Packet (not committed) | `5b0e8fab34df6b500f3a8d7582f99ab661269a953ce5d6daeb40bb1ef6099e13` |
| Parent seed (round 2) | `5bbe84c7372645b53782800c728f641d2bbf6ef85a8f77064e4b312df917531e` |
| Parent verdicts (round 2) | `37dba0e809dc70bce8dac1812f106aa1ec3c65f800e57603f00d1e95e9f75ac2` |
| [Round-3 verdicts](2026-12-08-kubernetes-basics-hub-round-3-source-verdicts.json) | `14f7ba537818984478b260b6295eb3edeb39b5762007735840ca8a64aa0d4b4b` |
| [Source receipt](2026-12-08-kubernetes-basics-hub-round-3-source-acceptance.json) | `f37bef99393874071d0f8a33766bfcfce79214c954d7596ab6ccd53a7d895b53` |
| [Editorial round 4](2026-12-08-kubernetes-basics-hub-editorial-round-4.json) | `d60add24b33439d5a04cf51665b2d05d0b5e5b8c20c788e2f95ed114f29c5069` |

`build_source_receipt check` with the retained captures returned `accepted: true` with no reasons, raw bytes and redactions re-derived. A copy of the receipt with KB042 set to UNSUPPORTED was refused with `claim_verdict`.

## Residuals

- Landing needs a reviewed pending rebind record for the hub on `main`, then the landing PR and deployed smoke. Owner: the stream lead for `epic:13636`, after the Kubernetes Basics 1.5 window closes.
- The seed binds the Module 1.5 blob at `main` 40b52993f. If the Module 1.5 candidate in #4391 lands first, the hub claims citing Module 1.5 bind a superseded blob and need a fix round against the new blob before the hub rebind. Owner: the hub rebind child.
- Module 1.5 uses Bash 4 syntax in its setup without stating Bash 4 in its prerequisites. The hub now covers it section-wide; the module line itself is outside this candidate. Owner: the stream lead for `epic:13636`.
