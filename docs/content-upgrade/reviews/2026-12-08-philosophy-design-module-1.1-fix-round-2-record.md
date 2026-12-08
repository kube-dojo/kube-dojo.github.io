# Philosophy & Design 1.1 source verification, fix round 2

The verifier supported `PD11-124`, the corrected Mesos release-announcement label. The combined round supports 139 of 141 claims. It records 2 unsupported, 0 contradicted and 0 unreadable claims, 0 omissions and 0 negative guidance premises out of 56 checked. [Combined verdicts](2026-12-08-philosophy-design-module-1.1-fix-round-2-source-verdicts.json)

## Inputs and lineage

The page and seed landed through repair PR #4448 at `5538183ce9034ed32c94e2a44c70bba76415aac2`. The page blob is `5be356fd782e13c8cfc6dbcbda51847d6dfa4e78`.

| Input | SHA-256 |
| --- | --- |
| Page | `e7d37807a92508951e37e87a64698744439c274a15aaf12e8028703478695009` |
| Seed | `b19dbba760bbbf307c6c8b8800aa692b25596fff5ef7fa6f26f9962c95fc9868` |
| Parent seed | `8c935968ffa8e7b8401ffbac92ecb28be2a96e89977b5493a3e0219446c118a8` |
| Prior verdicts | `5e4ca562d6eb54c3fa2dcc0b0175bab4234de3d2e908eed4c3d3337efafebe46` |
| Main builder packet | `4a57269ac119248e9af653e98eb221ce93c8a7d4c1ba4156441b21f00854222c` |
| Final combined verdicts | `3d2b6db9a4f07766cdc64beb722e78224bfd3ee1e31779aa1a8ec94e50397eb3` |

The main builder carried 61 judgments and reopened 80 in seven batches. Batch 1 checked the changed context on lines 58–80, 109–124 and 309–364. The exact packet reproduced the pre-merge run with zero literal gaps, link gaps or waivers. [Repair PR](https://github.com/kube-dojo/kube-dojo.github.io/pull/4448) · [Prior round](2026-12-08-philosophy-design-module-1.1-fix-round-1-record.md)

## Verifier and retained sources

Claude Code attested Claude Opus 5.5 for all seven batches at the unpushed pin `eaa928abba22ba61a334d6c586bc575bf1667429`. All replies passed the packet-binding, claim-coverage, candidate-digest and literal-quotation checks. The retained-source replay validated 51 external captures and 0 redaction spans.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Unreadable |
| ---: | --- | ---: | ---: | ---: | ---: |
| 1 | `c7b70ec411f74ae3a6b3fb1b6341156f` | 10 | 2 | 0 | 0 |
| 2 | `a8e576c7a4e54ce88d20fb88e7a94bca` | 12 | 0 | 0 | 0 |
| 3 | `da4e61093fba462a8d139f1146faccfc` | 12 | 0 | 0 | 0 |
| 4 | `a55c30aa59a942d986e0b0eca2857708` | 12 | 0 | 0 | 0 |
| 5 | `955e9cd24b2b41428120479041f172b8` | 12 | 0 | 0 | 0 |
| 6 | `7c8c2e864a3f4c73ba376ee8520fb333` | 12 | 0 | 0 | 0 |
| 7 | `81f7825ecc8e4ed99bea3cce75c84256` | 8 | 0 | 0 | 0 |

The Mesos release capture says “The latest Mesos release, 0.20.0, is now available for download.” The supported claim names it as the release announcement.

## Verdict changes

The initial merge had two verdict changes at unchanged claim digests. Both moved from SUPPORTED to UNSUPPORTED during the new batch. Each blind packet contained one claim.

- `PD11-017` (sha256:5c43889216673d13eccecd53e2d8d0f253e6abcbf4f10904bd6b62a7cc838d7b) was adjudicated UNSUPPORTED by Gemini 4 Neon High through AGY. Nonce `75eaa509de9341d8805937ad43cdc62e`. Sealed reply SHA-256 `cecd15535151fbfec1a48753a65f8efd92383d32d06dae80b3f8b8f122e0a48b`.
- `PD11-023` (sha256:d4f4cad880fe8349bc5c077fc8e6d932e68f5d46a391ab39a592f18f0e529cb4) was adjudicated UNSUPPORTED by Gemini 4 Neon High through AGY. Nonce `71b326007371416f90e8faf1d095e28d`. Sealed reply SHA-256 `4fe3ff11a461f15d1a91bda59c6afaddd5e5b7e11f4f30bb8fd43aee0f1bb215`.

## Editorial, lab, and deployment

Gemini 4 Neon High approved the repaired page and seed bytes. Teaching scored 35/40, written practice 22/25, and all 26 advice claims passed. The guidance record SHA-256 is `c2b60c182ecbcda6a354df025836e3d1fe5c8c0f14b412a54d3289992e3f419e`. The lab inventory found zero executable blocks for this page blob, with SHA-256 `1c1f82b9b3ca810b2ada1e63bedddb28e631bb5c7f43d7ebdd7fc3cc7d58f8bc`. [Repair evidence](2026-12-08-philosophy-design-module-1.1-fix-2-repair.md) · [Guidance record](2026-12-08-philosophy-design-module-1.1-fix-2-guidance-editorial.json)

The actual Pages deployment served HTTP 200 at `2026-12-08T04:17:23.896730+00:00` and passed all 7 exact HTML checks. It deployed `0aefc4b86906684f94e8e69ab6996c8f5e1b1692` with the same repaired page bytes. The smoke record SHA-256 is `dfecf9884f178dd2d3b90631b6fe1e00ac54700361f3e44ff154c62425628e0a`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47984178942) · [Deployed smoke](2026-12-08-philosophy-design-module-1.1-fix-round-2-deployed-smoke.json)

## Receipt and ledger check

The source receipt builder exited 1 with this result.

```json
{"status": "claim_verdict", "retryable": false, "detail": "claim PD11-017 is not SUPPORTED (UNSUPPORTED)"}
```

The existing ledger check requires an issued source receipt. The Prerequisites lead owns the remaining source evidence and adoption.

| Class | Claim | Remaining correction |
| --- | --- | --- |
| Historical workload duration and scope | `PD11-017`, line 64, UNSUPPORTED | Ground or narrow the historical description of what Marathon managed and what users declared. Verify the basis for the Chronos historical framing raised in adjudication. |
| Historical workload duration and scope | `PD11-023`, line 75, UNSUPPORTED | Ground or narrow the historical description of what Marathon managed and what users declared. Verify the table header’s implied declarative scope for Marathon. |

### PD11-017

Batch verifier rationale

> Most of the claim is supported. Mesos architecture: 'When a framework accepts offered resources, it passes to Mesos a description of the tasks it wants to run on them.' Marathon README: 'REST API ... for starting, stopping, and scaling applications.' Chronos README: 'jobs triggered by the completion of other jobs.' The Attic page and the 2025-08-20 board minutes ('Terminate the Apache Mesos Project') support retirement in August 2025 and Attic completion in October 2025. Precise gap: the claim says Marathon 'managed long-running applications', but the captured Marathon README never says long-running. It calls Marathon 'framework for container orchestration' and describes starting, stopping and scaling applications. The long-running/batch distinction, which this lesson's contrast with Chronos relies on, is inferred, not sourced. Fix: cite a captured Marathon source that says long-running, or reword to the README's terms.

Blind adjudicator rationale

> Most of this factual claim is supported by the five captured candidate snapshots: the Mesos architecture page supports that the Mesos master made resource offers to framework schedulers and that frameworks chose which tasks to run on accepted resources; the Marathon README supports that Marathon managed applications and provided a REST API for "starting, stopping, and scaling applications"; the Chronos README supports that Chronos scheduled jobs and handled dependencies ("jobs triggered by the completion of other jobs", "Handles dependencies"); and the August 20, 2025 ASF board minutes (unanimous approval of Special Order 7C, "Terminate the Apache Mesos Project") together with the Apache Attic page support that Apache retired Mesos in August 2025 and completed the move to the Attic in October 2025. However, a material qualification in the claim is not supported by any captured candidate source: the claim asserts that Marathon "managed long-running applications" (contrasting Marathon's workload class with Chronos's scheduled jobs), whereas the captured Marathon README (d2iq-archive/marathon commit 90619da70d79a2ecf19368a21c6a695ea981bd74) never states that Marathon managed "long-running" applications—it describes Marathon only as an Apache Mesos "framework for container orchestration" that provides a REST API for "starting, stopping, and scaling applications", is "managing applications on more than 100,000 nodes world-wide", can start other Mesos frameworks like Chronos or Storm "to ensure they survive machine failures", and can "launch anything that can be launched in a standard shell". Features such as health checks and load balancing do not explicitly establish the "long-running applications" qualification without outside knowledge. In addition, while Mesos's retirement and Marathon's end-of-maintenance ("no longer be investing in new features or capabilities or maintaining the related repositories") are explicit in the captured sources, the captured Chronos README contains no retirement or end-of-maintenance statement of its own for "These are historical examples" beyond stating that Chronos "runs on top of [Apache Mesos][mesos]". Because the full claim includes an unsupported material qualification ("long-running applications"), the verdict is UNSUPPORTED.

### PD11-023

Batch verifier rationale

> The dependency column is supported. Mesos architecture: 'a scheduler that registers with the master to be offered resources'. Marathon README: Marathon is 'Apache Mesos ... framework'. Precise gap: the declaration column says 'A long-running app in Marathon', but neither captured candidate (Mesos architecture, Marathon README) describes Marathon apps as long-running. The README speaks only of 'starting, stopping, and scaling applications' and container orchestration. Same gap as PD11-017.

Blind adjudicator rationale

> The table row (line 75, under headings 'Project | What the team declares | Operating dependency to trace', qualified at line 70 as historical design) is a factual claim whose 'Operating dependency to trace' column is supported by the two captured sources, but whose 'What the team declares' column ('A long-running app in Marathon') is not supported by either captured snapshot. Specifically, the Mesos architecture snapshot (https://mesos.apache.org/documentation/architecture/) supports the Mesos resource-offer scheduler dependency ('A framework running on top of Mesos consists of two components: a scheduler that registers with the master to be offered resources' and 'When a framework accepts offered resources, it passes to Mesos a description of the tasks it wants to run on them'), and the Marathon README snapshot (https://raw.githubusercontent.com/d2iq-archive/marathon/90619da70d79a2ecf19368a21c6a695ea981bd74/README.md) identifies Marathon as an Apache Mesos framework with schedulers ('Marathon is a production-proven [Apache Mesos][Mesos] framework for container orchestration' and 'run any number of Marathon schedulers'). However, two material parts of 'What the team declares: A long-running app in Marathon' have no support in the captured sources: (1) Neither source characterizes Marathon workloads as 'long-running' applications; the Marathon README instead says Marathon provides a REST API 'for starting, stopping, and scaling applications', notes that 'It can launch anything that can be launched in a standard shell', and mentions surviving machine failures only in the specific meta-framework context ('you can start other Mesos frameworks such as Chronos or [Storm][Storm] with it to ensure they survive machine failures'). (2) Neither source establishes that teams 'declare' an app declaratively in Marathon; the Marathon README describes a REST API for 'starting, stopping, and scaling applications' and a third-party Ruby gem (marathon_deploy) as an 'alternative command line tool to deploy using json or yaml files with ENV macros', without describing declarative desired-state declarations in Marathon.
