# Cloud Native 101 Module 1.4 second source repair

The [first fix-round record](2026-12-06-cloud-native-101-module-1.4-fix1-source-round.md) found one unsupported claim and one material omission. This repair updates the snapshot date and recovery prompt under [#2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278) and its [single-page diff exception](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627). GPT-6.2 Sol (OpenAI, Codex) prepared the candidate for independent source verification.

## Census

| Class | Whole-page and seed checks | Finding and repair |
|---|---|---|
| A. Self-cited date for an external check | Searched all 247 lesson lines for calendar dates and check-date wording and all 62 claims for date text and lesson-blob candidates. CN14-001 also binds the site configuration. Lines 145 and 180 ask for a learner's check date. | CN14-013 was the only dated external label with the lesson as its only candidate. Line 44 now gives the capture date and the claim binds all five retained CNCF project pages. |
| B. Unclaimed operational rule in a table | Mapped the original 20 data rows to claim spans. The two rows outside those spans were lines 97 and 111. Line 97 presents the worked example's database choice and recovery questions. | The original line 111 is now a standalone recovery self-check at line 112. It asks what a learner would check after backup success and whether a test restore makes the expected record readable. |
| C. A question under a heading that calls for a mistake | Checked the five tables and 20 data rows on the editorial candidate. Its recovery row was the only question in a column labeled “Mistake.” The observability table labels its questions, and the worked example labels its recovery decision. | Editorial finding ED-001 identified the mismatch. The recovery prompt now sits below the table. The two rows under “Mistake” name mistakes and give a check for each. The final lesson has 248 lines and 19 table data rows. |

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
| Lesson | `37d31b098d03cf69dccc0b8a5f5e80d5029a1573ddff8690a3b6741627ab6a4a` |
| Parent seed | `45e7a95b8e8430a0790c38123687b9270fb01437972417de9d79d7d3b5a20518` |
| Parent verdicts | `d3ad430cd88216328e8153398c086d9132c79f18af81638e836e1928f30d9fa1` |
| New seed | `7208dcf74b3882b92bb2c38aabdc261d4540dc0315d0e9621509884f5b2e5a44` |
| Scratch packet | `ba01494ec790bbbbac8d999100dd3249f39704168fb7fbb1da8805187a26ecf9` |

Main's builder ran `seed --parent-seed` and `packet --full-census` with exit 0. The packet has zero literal gaps, link gaps, and waivers. All 57 external snapshots reproduce from their retained captures. The seed contains 62 claims and 63 sources. The lab proof is excluded from all candidates. Its page digest changed, and `lab_proof check` bound the same Bash block at line 192.

The packet carries 51 supported judgments and reopens 11 claims in one batch. CN14-001 reopens for the new lesson blob, CN14-013 for the CNCF captures, and CN14-061 for the sibling lesson blob updated by #4304. CN14-014–019 and CN14-035–036 reopen because they share the changed sections. Batch 1 requires a whole-page census because the parent verdicts report an omission. This packet leaves the independent source judgment to the next round.

The Ukrainian lane should reconcile English lines 44 and 112.
