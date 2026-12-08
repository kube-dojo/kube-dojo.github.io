# Interactive Rebasing setup isolation review

The setup clears inherited Git repository-local environment variables before creating the exercise repository. The learner-facing change is four lines in the Setup block. The hosted lab proof checks the material behavior by replaying the setup with an exported `GIT_DIR`, confirming the new practice history and comparing the control repository before and after the replay.

The source and editorial reviews used head `44d42cfb969dede01a22cc07f2d48ba0b6363e93`. The held branch subsequently added the review evidence and strengthened the lab assertion. The page and seed match the reviewed bytes.

| Candidate evidence | SHA-256 |
| --- | --- |
| Page | `8a7b78f9c6e77cb68f3e91de25b953d914ef85a21491c0ed4fbdd768ae0ff8f6` |
| Seed | `aedff85af116a69dd70c9f2962cfb7ea20dfee4053c09d219c561e099489af92` |
| Packet | `02ddd061051bac38e4e23d6edcfaa83aadfa9a1232c1ac80ae7e9052b2977c88` |
| Source receipt | `509bcc9e87cd12e2f72a01504872b0ea9f02427654fe208db8bcf1946edff637` |
| Canonical source receipt | `3efef858d3088224b7b48250e2ce6f9bf3a1adaeaf8d7572956d9096f3ec4e5f` |
| Editorial reply | `2f23ce5f4c1431fb88722c9a3f9d73a1b257dff4040484d70dca546a959a1456` |

Claude Opus 5.5 (Anthropic, Claude Code) supported all eight reopened claims in `turn-kd-37-gdd3gitdir-src1r2`. The builder carried 113 judgments from the accepted parent. It reopened GDD3-063 through GDD3-069 for the setup and GDD3-101 for the shifted advice label. The source round found zero omissions and zero verdict flips. The receipt checker accepted the result against the live ledger row and the retained captures. It rejected a scratch copy marking GDD3-064 as `CONTRADICTED` with `claim_verdict`. [Source verdicts](2026-12-08-git-deep-dive-module-3-isolation-source-verdicts.json) · [Source receipt](2026-12-08-git-deep-dive-module-3-isolation-source-receipt.json)

Gemini 4 Neon High (Google, AGY) returned APPROVE_WITH_NITS in `turn-kd-37-gdd3gitdir-ed1`. The lesson scored 34/40 and the lab 21/25, with every dimension at least 4. The reviewer approved all 27 guidance entries and reported no material findings. [Editorial reply](2026-12-08-git-deep-dive-module-3-isolation-editorial.json)

The GitHub Docs merge-methods capture was reconstructed from `gdd2prep-evidence.tar.gz`, member `captures-raw/gh-merge-methods.json`. The donor was retrieved at 2026-12-08T01:03:57Z. The accepted seed records 2026-12-08T01:07:46Z. Both bind the identical raw SHA-256 `8e9686bba62491b58aa10e58e4ff250ecb86145bdc40245c89fe9c223d3c8e45`. The builder first rejected the donor record with `retained capture differs from seed`. The reconstruction keeps the original donor body and the retrieval timestamp verbatim from the accepted seed. The builder re-derived the exact accepted compact source. The evidence archive retains the donor record and body.

All 31 claims cited by the six units in the Daily Dojo pack carry the same claim digest and verdict. The pack still requires current lesson acceptance during deployment. Its Vitest invariant checks the deployed-smoke status separately. [Daily Dojo claim map](https://github.com/kube-dojo/kube-dojo.github.io/pull/4475)
