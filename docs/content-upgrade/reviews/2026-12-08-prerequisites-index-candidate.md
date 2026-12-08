# Prerequisites index candidate

Seven topic labels now match their linked modules on main. The index keeps the exact topic phrases from longer titles where they are enough to identify the lesson. The census in [PR #4500](https://github.com/kube-dojo/kube-dojo.github.io/pull/4500) covers all 44 topic rows, six section counts and descriptions, the suggested routes, and 65 authored links. The Astro Markdown renderer verified the 61 distinct destinations or fragments, including four anchors. The index has no exercise of its own.

The candidate is held for the pending deployment rebind route. Its review of record runs at the landing head. The existing acceptance guard identifies one stale receipt on the held head until the reviewed rebind and pending ledger row are in place. [Prerequisites upgrade #2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278), [acceptance guard #4099](https://github.com/kube-dojo/kube-dojo.github.io/issues/4099).

## Accepted parent and candidate

Main was `b45316c9db13d202b97d1a967ed47334b967fffb` when the candidate's 61 internal source snapshots were selected. The accepted parent used `gpt-6.1-sol` as author and `claude-sonnet-5-5` on Claude Code as verifier. Its 81 verdicts predate the per-batch task and nonce provenance required by the current builder. The stream lead approved a fresh round with no carried judgments. The parent bindings below identify the accepted baseline.

| Input | SHA-256 |
| --- | --- |
| Accepted parent page | `95eb742e1f9a7eb98b88285cdc7d82cced129e5f1cf10c9eb30e445c0e15883a` |
| Accepted parent seed | `cda01d3adeb5e5a82dfa8b08f8b2fc8829a092da258d0fce9b935d6a7b07ad83` |
| [Accepted parent receipt](2026-11-03-prerequisites-index-source-acceptance.json) | `fb08b3c0d781a91173dee71cb68d8ed80610427d97168f3cadbaa57a6565529b` |
| [Accepted parent verdicts](2026-11-03-prerequisites-index-source-verdicts.json) | `bae574e6c1f901dee4b72c973b33fe79a6e633819a2dda0dafb7179bbc828514` |
| Candidate page | `4ebc984ad819ca8d0b904b3e5714b1aa8fdef5033b0510b8861d322f6c1a5946` |
| Candidate seed | `f054673a7ea07a8eb98525b9bbfb29e61b032d7273aa9db734b84e3f0c237dd0` |
| Candidate packet | `8068f78fe9b515272014267bc716c77d2a63c6c6425af5c42e7858ba9b778f74` |

## Editorial

`gemini-4-neon-high` (Google, AGY) reviewed the whole page read-only at `acf856b4ed53b18d3881518bea7563612aef32af`. The rubric applies D1 through D8 proportionately to the work of a navigation hub. D3, D4, D5 and D8 assess entry actions, practical context, readiness alignment and the route's prerequisites. L1 through L5 do not apply because the index has no exercise.

The [verbatim review](2026-12-08-prerequisites-index-editorial-round-1.json) returned APPROVE_WITH_NITS, with D1–D8 scores of 4, 4, 4, 4, 5, 5, 4 and 4 (34/40). It listed no required edits. The optional notes concern beginner entry cues, the visibility of the Kubernetes Basics prerequisite in the diagram, heading capitalization, the Cloud Native 101 blurb and the sidebar's Linux entry. The reviewed page remains the candidate.

## Source round

GPT-6.2 Sol (OpenAI, Codex) authored this candidate. Claude Opus 5.5 (Anthropic, Claude Code) independently verified all 81 claims in seven batches on the same read-only pinned head as the editorial review. The round carried zero judgments. All 81 claims are SUPPORTED, with zero omissions or verdict flips. The packet builder found zero literal or link gaps and used no waivers.

| Batch | Dispatch task | Run nonce | Supported |
| --- | --- | --- | --- |
| 1 | `turn-kd-36-prereqhub-src1` | `42f984d6fb8d4dce98784b85fbe51246` | 12 |
| 2 | `turn-kd-36-prereqhub-src2` | `98c0d1386f954e78bc6572889963a876` | 12 |
| 3 | `turn-kd-36-prereqhub-src3` | `e29f93d9ee0b45e0b45504fbc580041a` | 12 |
| 4 | `turn-kd-36-prereqhub-src4` | `35c2c13ab41345818897e92bd81f7378` | 12 |
| 5 | `turn-kd-36-prereqhub-src5-retry1` | `d29ff2c3dfd346138b8113f9e68b4ede` | 12 |
| 6 | `turn-kd-36-prereqhub-src6` | `30d4ffe0471b4215b3c7b05459bfc539` | 12 |
| 7 | `turn-kd-36-prereqhub-src7` | `62bcdea7e14f4d9890e994df0fe76174` | 9 |

The first reply for batch 5 began with prose. The builder refused it as `reply_unreadable`. A fresh reply from the same verifier model and harness passed on the same head. Only the valid retry is in the merged verdict set.

`build_source_receipt check` returned `accepted: true` with no reasons against the live ledger row. A copy with PI001 changed to CONTRADICTED was refused with `claim_verdict`. All 61 retained sources are Git objects. Their raw blob bytes match the packet snapshot digests.

| Record | SHA-256 |
| --- | --- |
| [Source verdicts](2026-12-08-prerequisites-index-round-1-source-verdicts.json) | `721c3a6944539865db0e3742a24070833bd14973153117d8e33fd282e805df37` |
| [Source receipt](2026-12-08-prerequisites-index-round-1-source-acceptance.json) | `cdd4e715237386d2db8f79da4bc9d1b2bf0e910613b0a0cda045a24f90f7fa34` |
| Canonical receipt | `18cae82db723db53edaa30884165c0e7eac3510b50e5a2c34c45fba54955e9a9` |
| [Editorial record](2026-12-08-prerequisites-index-editorial-round-1.json) | `256bb36676b5c485bfbd404571cfdb6c157e47ef305eed844667b0559ce4f169` |
