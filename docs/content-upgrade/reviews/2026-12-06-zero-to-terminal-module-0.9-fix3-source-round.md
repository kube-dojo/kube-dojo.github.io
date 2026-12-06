# Zero to Terminal Module 0.9 fix 3 source round

The builder refused a source acceptance receipt with `verdict_flip`. The verifier judged all 192 seeded claims. The set contains 186 supported, 6 unsupported, 0 contradicted, and 0 unreadable. The whole-page census found 0 material omissions. [Combined verdicts](2026-12-06-zero-to-terminal-module-0.9-fix3-source-verdicts.json)

## Frozen page and evidence

- Repair PR #4287 merged at `fb6eaa72ad3b88be27bd71a07a088d71f36d4842` and supersedes the capped #4282. The lesson has blob `c3d5d0daa53c6b4e520d370a8afeafa676df7741` and SHA-256 `3e2e79877941dafc58d0999f20ea302984e072b3cf32bcf462da1f4f26992810`. The lab proof has blob `22f2e8cfddfc23a3090875eba62beff610deedbf` and SHA-256 `1dc8ee3588521a90d42f6a826ae1c0b7850558a9e596ba6e12cb7b9ebb8ee1f5`. [Repair record](2026-12-06-zero-to-terminal-module-0.9-fix3-source-repair.md) · [Repair PR #4287](https://github.com/kube-dojo/kube-dojo.github.io/pull/4287) · [Lesson](../../../src/content/docs/prerequisites/zero-to-terminal/module-0.9-software-and-packages.md)
- The seed has SHA-256 `44f7fd15d73f2819e5992cdc728e304befc13bd83a8f782146d3dfc4ab6445a9`. Its parent seed SHA-256 is `13bba8eb9bc77e7941d19912a79015cade2690890ad49a90de9ebe86ad44f761`. The previous combined verdicts have SHA-256 `71e2cef784403373b58e0f10ffa27667a43d2a8c67c968088d73e39d90d74492`. [Seed](../../citation-seeds/prerequisites-zero-to-terminal-module-0.9-software-and-packages.json) · [Prior verdicts](2026-12-06-zero-to-terminal-module-0.9-full-source-verdicts.json)
- Main's builder rebuilt the packet with SHA-256 `4afd6edf7366047d46be26d89953cdf8246c406993ef83a466cc2460ab872e23`, the value in the repair record. It carries 131 judgments and re-verifies 61 claims: 34 `source_changed`, 17 `affected`, 4 `touched` and 6 `added`. The census scope is the whole lesson. All 64 raw external snapshots from the repair captures reproduced, including the one recorded redaction, with the pinned TruffleHog 3.99.0.
- The editorial review of the repaired lesson is posted on [#4287](https://github.com/kube-dojo/kube-dojo.github.io/pull/4287) (33/40 for the lesson, 21/25 for the lab).
- The live lesson returned HTTP 200 and matched all five expected strings. The recorder matched the deployment's lesson bytes to the round input. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47690702288)
- [Deployed smoke](2026-12-06-zero-to-terminal-module-0.9-fix3-source-deployed-smoke.json)

## Independent source verification

All 6 new batches used attested Gemini 4 Neon High through AGY on local packet commit `c82b67b2a42cfbe38420794e62a5a690913432b3`, the same verifier identity as the earlier rounds of this lesson. At most two batches ran at a time. The 131 carried judgments all remain supported. The 61 fresh judgments contain 55 supported and 6 unsupported. Four of the unsupported judgments are verdict flips at unchanged claim digests; none was adjudicated.

| Batch | Route | Run nonce | Supported | Unsupported | Contradicted | Unreadable | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | AGY | `681af3fa41cd406f80289bace64b6ebb` | 12 | 0 | 0 | 0 | 0 |
| 2 | AGY | `fa4f6d66841740d5a344be7ecb396c61` | 12 | 0 | 0 | 0 | 0 |
| 3 | AGY | `f546e2f25ef14467bf5f3ca7ee5b36bc` | 6 | 6 | 0 | 0 | 0 |
| 4 | AGY | `16f1a3e7124145b38bf8a34c3b6a699f` | 12 | 0 | 0 | 0 | 0 |
| 5 | AGY | `0594d383adb04f80895ac1cf4b1fa11e` | 12 | 0 | 0 | 0 | 0 |
| 6 | AGY | `590144c34504436a87a80f01e50e0618` | 1 | 0 | 0 | 0 | 0 |

The combined verdict SHA-256 is `81ded2265975c9703e4611c63bdd45fe6334f53c77f1347c12f5a53f38fd7cf5`.

## Findings for repair

### S09-144 · T1, Patterns table guidance without a source that gives it

Lesson line 385. Verdict `UNSUPPORTED`.

> The sole candidate, apt(8), describes apt as a high-level CLI for the package management system and lists its subcommands, but never recommends preferring the platform package manager when a distribution packages a tool or compares it against alternative installation methods.

### S09-084 · T1, Patterns table consequence beyond the dpkg record

Lesson line 385. Verdict `UNSUPPORTED`.

> dpkg(1) and dpkg-query(1) document that dpkg records package status and installed-file metadata in its database (/var/lib/dpkg/status) and supports installing and removing Debian packages, but neither covers other platform package managers nor establishes the causal/evaluative claim that this record makes upgrades and removals stay manageable.

### S09-085 · T1, Patterns table metadata qualifiers (verdict flip, not adjudicated)

Lesson line 386. Verdict `UNSUPPORTED`.

> The sole candidate, apt(8), documents under show that it displays dependencies, installation and download size, sources the package is available from, description, and 'much more', and mentions looking at this while searching for new packages to install; it does not attest that metadata shows a package's version or explicitly state that show leaves the machine unchanged.

### S09-146 · T1, Patterns table update-first rule (verdict flip, not adjudicated)

Lesson line 387. Verdict `UNSUPPORTED`.

> The sole candidate, apt(8), states that update downloads package information from all configured sources and that other commands operate on this data (e.g., upgrades or searching/displaying available packages), but it does not state a prescriptive rule to update metadata before install or upgrade, nor does it mention install under update.

### S09-148 · T1, Anti-pattern advice on one install method (verdict flip, not adjudicated)

Lesson line 392. Verdict `UNSUPPORTED`.

> bash(1) documents that command -v displays a single word indicating the command or filename used to invoke a command, but neither bash(1) nor POSIX.1-2024 Chapter 8 discusses software installation methods or advises picking one installation method per tool.

### S09-149 · T1, Anti-pattern advice to read and verify (verdict flip, not adjudicated)

Lesson line 393. Verdict `UNSUPPORTED`.

> apt-private/private-install.cc only implements displaying planned package actions and conditionally prompting to continue (it does not state operational guidance to read planned changes before confirming), and the NIST SP 800-40 Rev. 4 landing-page abstract mentions verifying the installation of patches, updates, and upgrades rather than specifically verifying versions afterward.

## Verdict flips, counted and not adjudicated

The receipt builder refused the page with `verdict_flip`: "claims ['S09-085', 'S09-146', 'S09-148', 'S09-149'] changed verdict at an unchanged claim digest; record a second-family adjudication". The stream driver decided not to adjudicate them in this round. An adjudicator must come from outside the author (OpenAI), repairer (Anthropic) and verifier (Google) families, and no eligible seat is available. All four claims sit in the rows the next repair must edit anyway.

| Claim | Line | Reverify reason | Prior verdict and judge | New verdict and judge |
| --- | ---: | --- | --- | --- |
| S09-085 | 386 | `affected` | SUPPORTED, Gemini 4 Neon High, `turn-kd-29-rounds2-ztt09-b09`, nonce `b5278a0c7351445984f06d31a16e0f69` | UNSUPPORTED, Gemini 4 Neon High, batch 3 |
| S09-146 | 387 | `affected` | SUPPORTED, Gemini 4 Neon High, `turn-kd-29-rounds2-ztt09-b09`, nonce `b5278a0c7351445984f06d31a16e0f69` | UNSUPPORTED, Gemini 4 Neon High, batch 3 |
| S09-148 | 392 | `affected` | SUPPORTED, Gemini 4 Neon High, `turn-kd-29-rounds2-ztt09-b10`, nonce `0b4283aeda1a45e7bb935157edd47b7c` | UNSUPPORTED, Gemini 4 Neon High, batch 3 |
| S09-149 | 393 | `affected` | SUPPORTED, Gemini 4 Neon High, `turn-kd-29-rounds2-ztt09-b10`, nonce `0b4283aeda1a45e7bb935157edd47b7c` | UNSUPPORTED, Gemini 4 Neon High, batch 3 |

The other two negatives are not flips. S09-084 was `touched` by the repair, so its claim digest changed. S09-144 was `source_changed`, and its prior verdict was also UNSUPPORTED.

## Class T1: Patterns & Anti-Patterns table cells

All six negatives are cells of the Patterns & Anti-Patterns tables, lesson lines 385 to 393. Each states guidance, a consequence or a qualifier, and its only candidates are reference manuals or code that describe what a command does but do not give that advice or qualifier. The class members are every claim on those lines:

| Line | Negative | Supported in the same row |
| ---: | --- | --- |
| 385 | S09-144, S09-084 | none |
| 386 | S09-085 | S09-145 |
| 387 | S09-146 | S09-086 |
| 391 | none | S09-087, S09-147 |
| 392 | S09-148 | S09-088 |
| 393 | S09-149 | S09-089 |

## Next step

The six T1 negatives need a separate repair under #2278. This verdict set holds unadjudicated flips, so the builder refuses it as a parent. The next source round must reseed without a parent and verify the whole page as in section 2 of the procedure, unless claude-cto grants an adjudication exception. This record changes no ledger entry.
