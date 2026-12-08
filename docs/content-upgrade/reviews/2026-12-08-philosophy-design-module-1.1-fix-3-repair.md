# Philosophy & Design 1.1 source scope repair

The lesson now describes Marathon's application API and scopes the retirement statement to Apache Mesos. The comparison table includes the API request in the Marathon row. The exercise asks learners to identify each platform's input and still trace the declared target and controller action for Kubernetes.

## Class census

The census covered the page and seed, including the architecture comparison, milestones, worked example, quiz, exercise and Sources list.

| Scope | Claims and disposition |
| --- | --- |
| Marathon and Chronos workload descriptions | PD11-017, line 64. Marathon's README says “starting, stopping, and scaling applications.” Chronos's README says “jobs triggered by the completion of other jobs” and “runs on top of [Apache Mesos][mesos].” The paragraph now describes those functions. The ASF board and Attic references date Mesos's retirement. |
| Marathon input and the comparison frame | PD11-023, lines 72 and 75. The row now names a request to the Marathon API. The common header says what teams submit. The Mesos architecture describes the framework scheduler and its resource offers. PD11-014 uses “submit work” in the introduction. PD11-080 follows the same wording in the exercise and keeps the declared-target question for Kubernetes. |
| Other Mesos or historical-tool descriptions | PD11-020, PD11-043, PD11-052, PD11-054 and PD11-075 describe Mesos's historical design, release, retirement and support implications. PD11-015, PD11-016, PD11-022, PD11-026, PD11-048 and PD11-069 cover Swarm. PD11-018, PD11-024, PD11-046, PD11-062 and PD11-078 cover Nomad. PD11-032, PD11-033, PD11-037, PD11-063 and PD11-073 cover Borg, Omega and Helios. Their scopes match the captured architecture, project history, documentation, release records or case study. The Sources entries identify the retained documents. |

## Frozen evidence

| Input | SHA-256 |
| --- | --- |
| Previous page | `e7d37807a92508951e37e87a64698744439c274a15aaf12e8028703478695009` |
| Repaired page | `4b0216fc94690e8901f092e17d2799411c7058f3b76f03ab5c576916d0065c06` |
| Parent seed | `b19dbba760bbbf307c6c8b8800aa692b25596fff5ef7fa6f26f9962c95fc9868` |
| Reseed | `4545d6d263ca2bb041e6b13bcf1893411350e11b20935d7e820c369a3cf4afe7` |
| Prior verdicts | `3d2b6db9a4f07766cdc64beb722e78224bfd3ee1e31779aa1a8ec94e50397eb3` |
| Scratch packet | `fb2f7a23b7e829d623e87ce423c95e37110da99eb525ca256658f53dff84d1d6` |

The main builder's packet exited 0 with zero literal gaps, link gaps or waivers. It carries 106 judgments and reopens 35 of 141, split into batches of 12, 12 and 11. Batch 1 contains all four edited claim entries and owns the changed-context census on lines 35–80 and 260–308. The 51 external capture digests and all 26 advice texts and premise declarations match the parent seed. [Fix-round-2 record](2026-12-08-philosophy-design-module-1.1-fix-round-2-record.md)

## Editorial and lab applicability

Gemini 4 Neon High through AGY approved the page and seed pinned at `a3f79a5cb61811808698d6298155764bdcb61bf2`. The run nonce is `3a3e14a6dc1c440a962422bbd652d3d6` and the sealed reply SHA-256 is `9797ff38dbcd436af6baf62364e28c055fd1cbfd319db22c56d6958c23edc3c7`. Teaching scored 35/40, written practice scored 22/25, and all 26 advice claims passed. Every dimension scored at least four. The guidance record SHA-256 is `e17d9d7add1d007a796aab2910c0b5da72e94ac1a9d900f9188f7db9ff1e0f98`. [Guidance record](2026-12-08-philosophy-design-module-1.1-fix-3-guidance-editorial.json)

| Dimension | Score |
| --- | ---: |
| D1 | 5 |
| D2 | 4 |
| D3 | 5 |
| D4 | 4 |
| D5 | 5 |
| D6 | 4 |
| D7 | 4 |
| D8 | 4 |
| L1 | 4 |
| L2 | 5 |
| L3 | 5 |
| L4 | 4 |
| L5 | 4 |

The `scripts.labs.lab_proof inventory` check found zero executable blocks for page blob `1bd0cf33bfcfd1c1e07c21da5f085d53ff1e468d`. The inventory SHA-256 is `fc6336e6d728c6647afa77d657667aa0f17929843a1340a97eb9675126a56d88`. The written exercise and the `text` illustration support `lab_execution: not_applicable` for these page bytes.
