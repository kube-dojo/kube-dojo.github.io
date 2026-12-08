# YAML for Kubernetes next-lesson link candidate

## Candidate

Line 666 now uses the current title of Philosophy & Design 1.1 at its existing route. The diff removes the old description of the linked module. The other 665 lines are byte-identical to the accepted lesson. The proof updates its page digest. All eight exercise blocks match the accepted proof. [Held PR #4518](https://github.com/kube-dojo/kube-dojo.github.io/pull/4518) · [Prerequisites upgrade #2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278) · [Acceptance guard #4099](https://github.com/kube-dojo/kube-dojo.github.io/issues/4099)

The source and editorial reviewers used pinned head `6e7962b3101af1360a4ad9d1937caa04655c1921`. The PR records the hosted lab on the final head. The existing acceptance guard and Daily Dojo pack test fail on the held head until the pending landing handles the ledger and pack. The review of record runs at the landing head.

| Input | SHA-256 |
| --- | --- |
| Parent page | `9a3a79dda22a5a767a6b04c5fe23fd9575d20ea186d258bc5464dd7a60102089` |
| Parent seed | `e4ddcd10ba3a3d7502d7aef9b3dff73efd7b956b34cd5b1ba9951f8c795d723d` |
| Parent source receipt | `21cf1e251dff74f2acec9d4b6be899f9ed4bfafbf15ba3c27b40a0be0b3e7a9b` |
| Parent source verdicts | `c6ba702a32eb3e24e2f80bbcee4755da6a6999b8254ff6a90fab0ba7bc0dc68f` |
| Candidate page | `22bff2918931caccec29982c9fda5ba8bacf399c34fcf20f7e1faaf2155502c3` |
| Candidate seed | `1b38102d1ebd1aaa7c7b54f81c8b85afc21e1fdba41993afabf3b66d0c04ea7d` |
| Source packet | `b601f425469e003a04f72ca6ada15176b65f9e8e3647db42e03354fa2ae0a25c` |
| Lab proof | `4a67be7db3330bb0f76e0f33656c709b0c89a69f553eef8a2bb7ebe6a8846166` |

## Source review

GPT-6.2 Sol (OpenAI, Codex) authored the change. The main-branch builder reseeded KB18-127 with the accepted seed as its parent. The other 126 claim entries keep their exact candidate snapshots. The single reopened claim cites target blob `1bd0cf33bfcfd1c1e07c21da5f085d53ff1e468d` on main at `57deaa6df1b6e2f1399dd128fd00cf393603a196`. The packet has zero literal or link gaps and zero waivers.

Gemini 4 Neon High (Google, AGY) verified KB18-127 and censused lines 664–666 in one read-only batch. The builder carried 126 judgments from the accepted fix-round-2 verdicts and counted 127 SUPPORTED, zero omissions and zero flips. The task was `turn-kd-37-kb18link-src1`, nonce `8ad550d2d0a7412ea1594717fa2427f5`, reply SHA-256 `db36f1831c51553baf5cd7b5215e8f8ea6a4702d85bae592ecae5579f1704947`. The six-unit Daily Dojo map cites none of the changed claims. [Daily Dojo pack PR #4421](https://github.com/kube-dojo/kube-dojo.github.io/pull/4421)

The receipt builder verified 77 external raw captures and re-derived the redactions. Its direct `check` against the live ledger returned `accepted: true` and `reasons: []`. The same check with only KB18-127's verdict changed to `CONTRADICTED` exited 1 with `claim_verdict`.

## Editorial review

The accepted Google review scored 35/40 for teaching and 23/25 for practice. The stream lead granted a carry on the navigation-only diff, conditional on the builder accepting it. The builder requires guidance approval to bind the new page digest, so Claude Opus 5.5 (Anthropic, Claude Code) independently reviewed the candidate. It returned `APPROVE_WITH_NITS`, 34/40 for teaching, 22/25 for practice, and 15/15 guidance approvals. All dimensions were at least 4. The editorial record includes the ruling and the five optional notes. [Accepted parent editorial review](https://github.com/kube-dojo/kube-dojo.github.io/pull/4393)

| Record | SHA-256 |
| --- | --- |
| [Source verdicts](2026-12-08-kubernetes-basics-module-1.8-link-round-1-source-verdicts.json) | `76ba943e26fe998bb78855aa5306c3f6ed84f98465f26681667d1c47457e18ba` |
| [Source receipt](2026-12-08-kubernetes-basics-module-1.8-link-round-1-source-acceptance.json) | `2e2010c01623256958fe111c016b497bd2f73850b451002814c8d754822fa2c0` |
| Canonical source receipt | `cf4df4f0f1ffe27b9ce44492dadcbfa6e0dbddd713617b006c27749ad18f7678` |
| [Editorial record](2026-12-08-kubernetes-basics-module-1.8-link-editorial-round-1.json) | `e84582eb47f837579a95bcd69a69bd4d550d74a86588625a62b6e52263e67788` |
