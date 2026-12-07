# Cloud Native 101 Module 1.4 second source repair

The [first fix-round record](2026-12-06-cloud-native-101-module-1.4-fix1-source-round.md) found one unsupported claim and one material omission. This repair changes two English lines under [#2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278) and its [single-page diff exception](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627). GPT-6.2 Sol (OpenAI, Codex) prepared the candidate for independent source verification.

## Census

| Class | Whole-page and seed checks | Finding and repair |
|---|---|---|
| A. Self-cited date for an external check | Searched all 247 lesson lines for calendar dates and check-date wording and all 62 claims for date text and lesson-blob candidates. CN14-001 also binds the site configuration. Lines 145 and 180 ask for a learner's check date. | CN14-013 was the only dated external label with the lesson as its only candidate. Line 44 now gives the capture date and the claim binds all five retained CNCF project pages. |
| B. Unclaimed operational rule in a table | Mapped all 20 data rows to claim spans. The two rows outside those spans were lines 97 and 111. Line 97 presents the worked example's database choice and recovery questions. | Line 111 now asks “If the backup job reports success, what would you check before signing off?” The next cell asks whether the expected record is readable after a test restore. |

| CNCF project | UTC retrieval timestamp | Status in the retained capture |
|---|---|---|
| [Cilium](https://www.cncf.io/projects/cilium/) | `2026-12-06T15:44:35.205819+00:00` | “moved to the Graduated maturity level on October 11, 2023” |
| [Prometheus](https://www.cncf.io/projects/prometheus/) | `2026-12-06T15:44:35.453521+00:00` | “moved to the Graduated maturity level on August 9, 2018” |
| [Argo](https://www.cncf.io/projects/argo/) | `2026-12-06T15:44:34.976758+00:00` | “moved to the Graduated maturity level on December 6, 2022” |
| [Falco](https://www.cncf.io/projects/falco/) | `2026-12-06T15:44:35.682543+00:00` | “moved to the Graduated maturity level on February 29, 2024” |
| [Longhorn](https://www.cncf.io/projects/longhorn/) | `2026-12-06T15:44:35.914075+00:00` | “moved to the Incubating maturity level on November 4, 2021” |

The capture metadata dates the check. The quoted text supplies the status listed at that check.

## Packet

| Input or output | SHA-256 |
|---|---|
| Lesson | `fd9b81934f93849d40f5d9ed86ef87a1e1e6d9c9f95180efc2dcf0cf25b2a6a0` |
| Parent seed | `45e7a95b8e8430a0790c38123687b9270fb01437972417de9d79d7d3b5a20518` |
| Parent verdicts | `d3ad430cd88216328e8153398c086d9132c79f18af81638e836e1928f30d9fa1` |
| New seed | `5e9bd5ad722149420d9f077dc5f506e073af062706742bc4d29d8e47e5eb280a` |
| Scratch packet | `303ba04c3d6be0d4bbff8f829ab8f995c9e4af21f6377a8f5a9b9b46f3f49fdd` |

Main's builder ran `seed --parent-seed` and `packet --full-census` with exit 0. The packet has zero literal gaps, zero link gaps, and zero waivers. All 57 external snapshots reproduce from their retained captures. The seed contains 62 claims and 63 sources. The lab proof is excluded from all candidates. Its page digest changed, and `lab_proof check` bound the same Bash block at line 191.

The packet carries 51 supported judgments and reopens 11 claims in one batch. CN14-001 reopens for the new lesson blob, CN14-013 for the CNCF captures, and CN14-061 for the sibling lesson blob updated by #4304. CN14-014–019 and CN14-035–036 reopen because they share the changed sections. Batch 1 requires a whole-page census because the parent verdicts report an omission. This packet leaves the independent source judgment to the next round.

The Ukrainian lane should reconcile English lines 44 and 111.
