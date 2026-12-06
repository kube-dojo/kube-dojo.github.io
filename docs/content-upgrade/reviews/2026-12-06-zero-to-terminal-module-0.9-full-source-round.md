# ZTT 0.9 full source round after the package lesson repair

The builder refused a source acceptance receipt with `material_omissions`. Gemini 4 Neon High judged all 186 seeded claims. The combined set records 184 supported, 2 unsupported, 0 contradicted, and 0 unreadable. The whole-page census recorded 2 omissions. [Combined verdicts](2026-12-06-zero-to-terminal-module-0.9-full-source-verdicts.json)

## Frozen inputs and checks

- [Repair PR #4268](https://github.com/kube-dojo/kube-dojo.github.io/pull/4268) merged at `4355366fd57a7eff733a330588275bce4a2fe6a5`. The [lesson](../../../src/content/docs/prerequisites/zero-to-terminal/module-0.9-software-and-packages.md) has blob `9d3e0e3c7e74646937c4a75aa156a53f55e83c03` and SHA-256 `1977386b238ab4225174a4f134c91ead065581a432d195d0a811d1bf617fb4f2`.
- The [seed](../../citation-seeds/prerequisites-zero-to-terminal-module-0.9-software-and-packages.json) has SHA-256 `13bba8eb9bc77e7941d19912a79015cade2690890ad49a90de9ebe86ad44f761`. Under the CTO's option A, the seed has no parent and this is a full section 2 round. The builder carried zero judgments. [Repair record](2026-12-06-zero-to-terminal-module-0.9-fix2-source-repair.md)
- The rebuilt packet matched the repair packet, SHA-256 `97338cb4f22bf65d0d12268e96a7f774adc5ef7f965f4b9b87a47a9a60fcc129`. It binds 186 claims and 75 sources. All 64 external snapshots and the single recorded redaction re-derived from the staged raw captures with the pinned TruffleHog 3.99.0 release.
- The module verifier passed its command-output arithmetic check. It reported T1 for the missing “Did You Know” marker under `structure_order_correct`. The final editorial call approved the same page bytes at 33/40 for the lesson and 21/25 for the lab. [Final editorial disposition](https://github.com/kube-dojo/kube-dojo.github.io/pull/4268#issuecomment-7456274964)
- The hosted lab finished 19 of 19 required statements. The proof SHA-256 is `5d41b1b774f828c66675feaa15032136ef87807c75a609b4017d6c9fec61f9f1`. [Hosted lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47639885335)
- The [active Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47650039509) succeeded. Deployed smoke matched the page digest, returned HTTP 200, and found five of five exact strings. [Deployed smoke](2026-12-06-zero-to-terminal-module-0.9-full-source-deployed-smoke.json)
- The first ten batches ran with the driver's two-batch limit. The source runner switched to one batch at a time after the driver's load rule triggered during the fifth wave.
- The first batch 13 reply cited a source outside S09-172's candidate list and failed with `invalid_claim_evidence`. The same-packet retry passed source binding and literal quote checks. Only the valid retry contributes judgments. The archive retains both replies.

## Independent source verification

All 16 batches used the same attested Gemini 4 Neon High identity on AGY. At most 2 validated batches were in flight at once. Each batch was pinned to the unpushed packet commit `d66979e9be3b45ae0f44d631192f28298d450684` and read its matching mounted packet. Batch 1 also checked the complete lesson for omissions.

| Batch | Run nonce | Dispatch seconds | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `564abe8fb34d457f9cda73409d78d941` | 489.701 | 12 | 0 | 0 | 2 |
| 2 | `5ba309fcfe9d4bc69fdd83ed86b85fff` | 459.869 | 12 | 0 | 0 | 0 |
| 3 | `2e09d23c12114bbda4494d0428bf64e8` | 289.144 | 12 | 0 | 0 | 0 |
| 4 | `41b55b410b08453aaa211ab071bf0f4e` | 588.618 | 12 | 0 | 0 | 0 |
| 5 | `1bc2027c24ba41768c60f4c3e5110bde` | 375.904 | 12 | 0 | 0 | 0 |
| 6 | `0ef300e2849c42168361f0655bdd5881` | 354.495 | 11 | 1 | 0 | 0 |
| 7 | `92efe465c3584e139e629ba4d58a512a` | 316.272 | 12 | 0 | 0 | 0 |
| 8 | `6bffa62b7b5d4cc19ea138dc9df4f05a` | 360.347 | 12 | 0 | 0 | 0 |
| 9 | `b5278a0c7351445984f06d31a16e0f69` | 343.944 | 11 | 1 | 0 | 0 |
| 10 | `0b4283aeda1a45e7bb935157edd47b7c` | 544.298 | 12 | 0 | 0 | 0 |
| 11 | `5753af8f30674ba8865673d1d6e373ca` | 503.501 | 12 | 0 | 0 | 0 |
| 12 | `bd598ec2ce754dc0a7a0b7c353c908a2` | 508.227 | 12 | 0 | 0 | 0 |
| 13 | `ab2d7985c40d48dab7a906d2ce75ce5e` | 444.724 | 12 | 0 | 0 | 0 |
| 14 | `cfb03d4933934f03bdf485dea0777e9b` | 484.308 | 12 | 0 | 0 | 0 |
| 15 | `972a5ed1d02b4211b6c521eeff63d39f` | 389.966 | 12 | 0 | 0 | 0 |
| 16 | `bef8d87164094f72afb43377e5661168` | 180.802 | 6 | 0 | 0 | 0 |

The combined verdict SHA-256 is `71e2cef784403373b58e0f10ffa27667a43d2a8c67c968088d73e39d90d74492`.

## Findings for repair

### S09-049 · APT transcript evidence

Lesson lines 182. Verdict `UNSUPPORTED`.

> private-install.cc and private-output.cc confirm apt prints install plans (including the extra-packages header for Output-Version < 30) before installing, and Task 2 references reading it, but no retained external source attests 'Reading package lists... Done' in the synthetic example.

### S09-144 · Ubuntu package availability evidence

Lesson lines 386. Verdict `UNSUPPORTED`.

> Only the lesson page itself and the lab proof spec (ztt-0.9-software-and-packages.json) are attached; neither is an Ubuntu archive source or observed execution record proving Ubuntu packages htop and tree.

### Omission 1 · Cross-platform package metadata evidence

> line 636 (### Task 5: Inspect Dependencies, Solution notes for Task 5): 'On macOS, look for the same kinds of detail in the `brew info` summary;' asserts that `brew info` displays the same metadata categories (version, dependencies, source, description, installed/available version details) just described for `apt show`, `apt-cache depends`, and `apt-cache policy`, which is not covered by S09-077, S09-114, or S09-125.

### Omission 2 · Dependency-diagnosis command coverage

> line 705 (### Success Criteria): 'Diagnose dependency requirements for an installed package using `apt show`, `apt-cache depends`, `apt-cache policy`, or `brew info`.' asserts that `apt-cache policy` and `brew info` diagnose dependency requirements for an installed package; no claim in the inventory covers that technical claim for either command.

The next repair owner under #2278 owns the findings above.
