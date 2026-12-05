# Networking repairs for fix round 1

This repair uses the eight unsupported judgments and five omissions in the [round 1 verdict set](2026-12-05-zero-to-terminal-module-0.7-round1-source-verdicts.json). Line numbers in the census refer to the round 1 page. The repair preserves the four learning outcomes, the seven quiz questions, the incident cases and the Kubernetes transfer task. The [standing diff exception](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627) covers the regenerated seed and proof.

## Class census

| Class | Round 1 claim IDs and page statements | Disposition |
| --- | --- | --- |
| Source scope for comparing paths, endpoints and resolvers | N07-017, 018, 021, 023, 029, 030, 062, 063, 064, 065, 068, 069, 085, 086, 087, 088, 095–097, 102, 107–109, 119, 128, 131, 134, 149, 152, 154–156. Lines 29, 61, 321, 323, 366, 372 and 575–586 also frame path-specific inputs or exercises. | Change N07-023 to a recording instruction and remove the VPN/proxy cross-environment generalization in N07-086. Keep the specific supported or hypothetical path comparisons and scope the named-host error to curl. |
| Attribution, prevalence and history, including claims embedded in analogies or advice | N07-025–026, 043, 049, 060, 061, 068, 074, 084, 086, 096, 099, 103, 120 and 133. Lines 196–197 frame the unsupported comparison. Line 354 attributes a motive to people changing several layers. | Keep an explicitly framed analogy and replace the table with the HOSTS.TXT history supported by RFC 1034 §2.1. Remove the unsupported frequency opener at 220 and the causal/motive framing at 304 and 354. Keep the versioned common port, documented default flag/scheme behavior, technical illustrations and qualified private range example. |
| Required ordering or preconditions between protocol steps and command steps | N07-014, 025, 051, 053, 057, 059, 062–064, 067, 071, 080, 104, 110, 115, 119, 131, 134, 139–145, 149, 152, 155–156. Lines 230, 304, 321, 352, 418, 514, 575, 648 and 654 give ordering, conditions or ask learners to reason about them. | Use curl’s documented lookup error at old line 218 and the resolver answer at 352. Remove the universal order in the omitted advice at 304. Keep the qualified DNS and HTTPS walkthroughs, observed or hypothetical sequences, and command order established by the shell specification and proof. |
| Probe limitations, especially assertions about echo filtering and HTTP | N07-022, 050, 051, 054, 072, 073, 084, 086, 090, 093, 097, 100, 115–119, 150–152. Lines 434, 597–607 and 615–626 model or ask about absent replies. | N07-072, 084, 086 and 100 use the received-reply and response distinction without inferring filtering. Keep documented firewall/transport behavior and synthetic or conditional cases. N07-152 suggests investigating filtering only after comparing both tests. |
| Tool output, including purported live output and proof-backed expectations | N07-031–037, 071, 073–074, 077–085, 106, 113–114, 116–119, 121–124, 126–138, 139–146 and 147–156. Literal outputs also appear at 80, 105–106, 112–113, 127–128, 191, 208–209, 234–237, 245–250, 258, 264–268, 274–277, 283–289 and 563–645 in the incident transcripts. Lines 434, 490 and 514 ask learners to inspect or predict output. | Identify the HTML and HEAD transcripts as illustrations. In N07-133, direct learners to compare the body with the HTML example and inspect the status if it differs. The proof still checks for the sample title. Mark the Linux address output illustrative and retain the other synthetic or conditional labels. |
| Multiple operands and command output semantics | N07-031–034, 074, 078, 080–083, 099, 103, 113–114, 116–118, 121–124, 127, 130–145. The other multi-argument commands combine documented options, values and positional operands or shell expressions. | Use Bash’s documented multi-name `type` at 412–415. Narrow N07-139 to directory creation and the name printed by `mktemp`. Keep the separate one-name checks in the proof. Other listed examples retain the command-interface candidates, formatters or proof assertions that describe them. |
| Page metadata and lesson scope | N07-001–010, 039 and 184. Lines 4, 6, 18, 230, 300, 408, 558 and 682–693 describe structure or what the lesson or exercise covers. | Bind line 6 to the page and the frontmatter schema. Narrow line 300 to the topics the page teaches and its stated boundary, using the page as internal evidence. Keep the other metadata, scope statements and learner directions. |
| Diagnostic interpretation and advice, including material statements outside claim spans | N07-007, 018, 021–023, 040, 051, 055–057, 064–069, 084–098, 100–112, 115, 117, 119–121, 123, 125–126, 128–129, 131, 133–134, 136, 138–139, 143–144, 146, 149, 152, 154 and 156. Unseeded lines include 29, 61, 230, 304, 311, 321, 323, 354, 408, 418, 434, 490, 514, 558, 575–586, 615–626 and 648–659. | Cut 304, 311 and 354. The lesson retains the decision table, the request to record output before changes, and the worked handoff. Make the opening scenario a learner question and narrow 323 to a direction for using the table. The other unseeded lines are learner directions or hypothetical questions with evidence in their answers. |

## Findings and literal evidence

| Original finding | Repair and evidence |
| --- | --- |
| N07-023, 71 | Cut the comparative claim. The instruction remains: “Before you test, write down where the request starts and which endpoint you expect.” The diagnostic example at line 50 ties the result to the path from the machine that ran the test. |
| N07-060, 194 | Invite the learner to use the analogy without claiming anyone else uses it. RFC 1034 §2.2 says “We should be able to use names to retrieve host addresses”. |
| N07-061, 198–200 | Replace the comparison with the earlier host table. RFC 1034 §2.1 identifies “a single file (HOSTS.TXT)” maintained by the Network Information Center. |
| N07-067, 218 | State the documented lookup error. The curl error documentation says “Could not resolve host. The given remote host was not resolved.” RFC 9499 §7 says authoritative information is “organized into units called ZONEs”. Section 6 defines a server that can “answer queries about that zone without needing to query other servers.” The learner text explains the zone and what an authoritative server can answer from it. |
| N07-072, 240 | Explain that ping checks for an echo reply. Linux `ping(8)` explains that it uses ICMP to “elicit an ICMP ECHO_RESPONSE from a host or gateway.” The DNS and curl descriptions retain their manual candidates. |
| N07-079, 267 | The HTML is an illustrative excerpt. The lab proof expects `"<title>Example Domain</title>"`. N07-133 directs the learner to compare their own result to the example and retains IANA's best-effort qualifier. |
| N07-114, 415 | Use `type` for the availability check. The Bash manual states `type [-aftpP] name [name ...]` and “Indicate how each name would be interpreted”. |
| N07-139, 526 | Teach the creation and the printed name. The retained manual says “Create a temporary file or directory, safely, and print its name.” The proof checks that the current directory is the saved path and that the listing contains only the two directory entries. |
| Omission, 6 | Add an internal claim for `revision_pending: false`; the frontmatter schema declares `revision_pending: z.boolean().optional(),`. This field is distinct from page acceptance. |
| Omission, 300 | Add a claim for the shortened scope paragraph. The page’s outcomes include “separating DNS resolution, IP reachability, ports, and HTTP response status.” The course boundary still mentions the advanced topics. |
| Omission, 304 | Remove the uncovered causal claim and universal troubleshooting order. The decision table retains the symptom-based choice of probe. |
| Omission, 311 | Remove the duplicated broad-report row. The opening incident demonstrates the distinction between several kinds of evidence. |
| Omission, 354 | Remove the uncovered explanation and advice row. The guidance before the decision table still asks learners to record their probe output before changing configuration. |

## Fix-round packet

- The page moved from blob `216d50023bd4e6982a730dc19c7671248f2d9716`, SHA-256 `f92d586a5a4417018396cbb02b320984d67e6d17eefefcad6091d111f12e03e6`, to blob `6c5af883901f537358939f8c2c8e68fbe1ebd8c9`, SHA-256 `ee7d00c64859aa9d9ba61beaf5fb034699f9b6431908f026d7ee522e3e123ef0`.
- The [new seed](../../citation-seeds/prerequisites-zero-to-terminal-module-0.7-what-is-networking.json), SHA-256 `14fa7ad54b14d5152f4c352c897b75770a6bf30372114b105516a30828d95938`, records parent seed `124e9a15ca3b5bb4082bfececed0acaf2bb1f2b03ebdf4a22a0fd8ec7ac6e6b9`. The packet used committed prior verdicts `10edc5fc8c4825f38215aa4fcfa4e2add5b917f7bd233390baefdd8690992f7d`.
- The builder at main `9508b51eb88cb028f31e2b3bf1d140617688b38a` exited 0 with `--full-census --reverify N07-149`. The packet has 185 claims, 54 retained web captures and 8 Git sources. The packet SHA-256 is `842d3a69c7769061c2e1469231ff7b30450d46fa91e2315b735a4264995cb0ee` (4,225,098 bytes). The candidate-coverage check found zero literal gaps, zero link gaps and zero waivers. Zero prior negative judgments carry.
- The author census checked each character of 721 lines, including table cells, frontmatter, and disclosure and fenced text. It identified 209 lines with claim coverage and zero uncovered material statements. The next independent census covers the whole page.

The packet plans 11 batches for 123 claims. Sixty-two supported judgments carry. All shorthand IDs below use the `N07-` prefix.

| Reason | Count | Claims |
| --- | ---: | --- |
| Added | 2 | 185–186 |
| Changed candidate source or snapshot | 26 | 001–005, 007–010, 060–061, 068, 072, 079, 084, 086, 100, 104, 114, 133, 139–140, 142, 144–145, 184 |
| Changed wording | 5 | 033, 067, 078, 080, 113 |
| Affected by surrounding edits with unchanged claim digest | 89 | 011–022, 024–032, 034–040, 058–059, 062–066, 069–071, 073–077, 081–083, 085, 087–097, 099, 101–103, 105, 115–132, 134–138, 141, 143, 146 |
| Requested with unchanged claim digest | 1 | 149 |
| Removed | 1 | 023 |

N07-149 appears in Incident A's diagnosis. Its wording is unchanged, and the repair now explains the authoritative DNS records the diagnosis asks learners to check. Any polarity change among the 89 affected claims or N07-149 requires a blind adjudicator outside OpenAI and Anthropic if Claude Opus supplies the new judgment. The four learning outcomes re-verify because their page snapshot changed.

## Renewed evidence

The [lab proof](../../../scripts/labs/proofs/ztt-0.7-what-is-networking.json), SHA-256 `6b8bfc7e2ab2eb0a4603db6347a322d0bf8213bee17c86e4b61f10a0281d0b45`, binds the repaired page. The setup uses Bash's multi-name `type`. The other 15 block bodies are byte-identical. Local execution with a disposable home passed 12 of 12 required statements. The proof covers ten required blocks and records six skips. The structural module verifier returned T0 with live source fetches omitted because the packet uses retained captures. The hosted lab proof and the independent editorial verdict belong to the final PR head and are recorded on the PR once available. The next source round and deployed smoke remain page acceptance work.
