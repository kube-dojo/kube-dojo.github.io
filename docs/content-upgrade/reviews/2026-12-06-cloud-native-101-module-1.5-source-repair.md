# Cloud Native 101 Module 1.5 source preparation (#2278)

## Baseline

The English page on main at `9618169774aecb957aaa3046858a5d50408a5288` was 573 lines and 8,007 words. Its Git blob was `04ed3a63c1bf7c630135bf15698760c14d607a9b` and its SHA-256 was `2b30041aa5564a8aded090655c6dfd495e4ab2d490a985c64bf705256023d95b`. The current main probe at `8e3243be009c1a3563836a18b88e6a352375a857` had the same page. The repair author is GPT-6.2 Sol, OpenAI family, on Codex. [Standing scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

Claude Opus 5.5 ran read-only at high effort in native Claude Code, Anthropic family. The baseline editorial call reviewed `cf918af88a10fdfd9cc845d64cae050b9fb85e8d`, a branch checkpoint with the same tree as the baseline main. It finished at 15:50:28 UTC on 2026-12-06 and returned `NEEDS_CHANGES`. D1–D8 were 4, 3, 4, 4, 3, 3, 4, 5 (30/40). L1–L5 were 4, 4, 4, 3, 4 (19/25). The verbatim reply SHA-256 is `bdc9a69232be850b264ad67026f3ec0bdcb464426d1ad7b777da83a3d66f35ab`. The handoff archive retains the reply and attestation. The November review supplies diagnostic history. Its dimensions differ from the current rubric.

## Finding dispositions and outcome coverage

The repair keeps one beginner page and its design exercise. The learner needs the Kubernetes concepts from Module 1.3. The worked image-preview extraction carries the lesson from a single application release to an independent workload. The support-portal exercise asks the learner to make and defend the same kinds of decisions in a new setting.

| Baseline findings and removed material | Outcome retained and where it is assessed |
| --- | --- |
| ED15-01, ED15-02, ED15-11, ED15-15. Remove the conflicting flowchart, scattered payment migration passages, repeated quizzes, and prompts that expose their answers. | The worked preview extraction starts at observed load and specifies data ownership, an interface, pilot measurements and when to return traffic. The decision framework treats release and resource pressure as separate inputs. Exercise Tasks 2 and 5 ask for an extraction and a stop condition on a different application. |
| ED15-03, ED15-10, ED15-14. Cut the repeated mesh diagrams, rollout advice, named products and unintroduced distributed-system terms. | Compare the gateway, sidecar and mesh by where each acts. The gateway and mesh quiz asks learners to identify two distinct traffic paths. A separate sidecar prompt asks where log collection runs and why its cost scales with the workload. Communication teaching retains timeouts, duplicates, idempotency and queue delay. Task 3 and the appointment transfer check how those choices change the user's result. |
| ED15-04, ED15-05, ED15-08, ED15-09, ED15-19. Cut the version claim, the duplicate Kubernetes tail and the names of objects the exercise never teaches. | Keep six mappings for this workload: Deployment, Service, readiness, liveness, ConfigMap and Secret. The worked mapping gives an observation for each. The new image and configuration scenario tests Deployment, ConfigMap and readiness. Task 4 and its sample review cover all six. Detailed autoscaling, Ingress, NetworkPolicy and controller behavior are outside this beginner design. |
| ED15-06, ED15-20. Remove the optional cluster listing. Replace unnumbered tasks and the mismatched success criterion. | Number the design tasks, state what each submission must show and include a starter hint, a more specific hint and a sample review. Classification and comparison explicitly address release boundaries, scaling, data ownership and debugging. |
| ED15-07, ED15-12, ED15-13, ED15-16, ED15-17, ED15-18. Cut repeated patterns and misconception tables, vendor histories, adoption claims, head counts, unsourced timings and term origins. | The first comparison and the independent-release quiz retain the deployability and shared-data argument. The database contention prompt distinguishes a shared resource from a direct application call. The same-server example distinguishes data ownership from hardware placement. The four-row mistakes table refers learners to checks they can apply. |

This removes the baseline diagram-label and hedge nits along with the affected passages. The time estimate moves from 90–120 to 45–60 minutes for the shorter reading and written exercise. The Cloud Native 101 hub's Module 1.5 time row and aggregate sentence, claims CN018 and CN026, need the coordinating update. The stream lead owns that update. The Ukrainian mirror needs the new English wording and tasks. The Ukrainian lane owns that work.

## Exercise disposition

Static `lab_proof.py inventory` on both revisions reported zero fenced blocks in the exercise. The baseline's inline `kubectl get pods -A` had no required observation or task that used its output. It could also use whatever Kubernetes context the learner had selected. The repaired exercise asks for a written design, with no cluster, commands, account or cleanup. Its five observable checks cover the release boundary, extraction argument, user-facing status, Kubernetes mapping and rollback. This is the evidence for the lead's later lab execution disposition. It needs no proof JSON or harness README entry.

## Repaired bindings

The repaired page has 239 lines and 3,057 words. Its Git blob is `6ddc55c2b562e6836252e7e4195cb6653ed318be` and its SHA-256 is `11cdfc97161a60ad9a80fb1dec6348ce39dd07c3672184d19403a2d5ad0eeb1d`. The seed matches the page commit `056ad3be0bd91d871cb3d47d90cdd9c320330cfc`.

The canonical seed SHA-256 is `317f716f7e77a92ad1792c7686a1053758a34e32699c6425c97f8f843604a629`. The source builder matches the main blob `3fe45b1ff8c2e156003c27f5cef0b8050e742184`. Its `seed` and `packet` commands both exited 0 with 84 claim proposals and 24 source snapshots, including 21 HTTPS captures and three Git objects. The scratch packet SHA-256 is `20e0fca825f0ed7beb04a72f865a612501e2ce2d8d413d3107003e99776a94ee`. The fresh source round is planned as seven batches of 12 claims. The round runner owns the independent judgments and the Batch 1 omission census.

### Candidate literals

| Class | Occurrences | Gaps |
| --- | ---: | ---: |
| Command names, flags, field paths and JSON keys recognized by the builder | 0 | 0 |

### Candidate links

| Page lines | Links | Captured or committed candidates |
| --- | ---: | --- |
| 12 | 1 | Module 1.3's title and route in its current main Git object |
| 217–224 | 8 | Microsoft, AWS and Istio's architecture material |
| 225–231, 235 | 8 | Upstream Kubernetes documentation |
| 232–234 | 3 | Microsoft queue guidance, Amazon retry guidance and Istio security documentation |
| 239 | 1 | Your First Cluster's title and route in its current main Git object |

The packet has zero literal gaps, zero link gaps and zero waivers. The original Kubernetes Secrets capture had a Docker credential detector finding in example text. The seed uses Kubernetes' Secrets good-practices page, which supports the same narrow mechanism and passed the pinned scanner.

### Omission census

The author census marks each exact claim substring and retains the remaining characters from every page line. It covers the whole page, including table cells, question premises, reveals, hints and sample feedback. Zero material statements remain uncovered in that census.

| Remaining text | Disposition |
| --- | --- |
| Heading, table and disclosure labels, delimiters and whitespace | Structure. Page metadata and route references have their own Git candidates. |
| Retailer, portal and appointment premises | Hypothetical inputs. The general behaviors illustrated by the cases have external candidates. |
| Outcome, prediction, exercise, decision and self-check instructions | Learner actions or questions. The technical explanations in feedback have separate claim rows. |

The archive retains the portable claim proposal, raw captures, packet, per-line omission and link records, and inventories. Independent source verification, deployed smoke and lead acceptance remain separate follow-up work.
