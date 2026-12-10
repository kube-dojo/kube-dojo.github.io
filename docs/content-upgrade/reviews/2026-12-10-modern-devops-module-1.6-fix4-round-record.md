# Modern DevOps 1.6 Security Practices (DevSecOps) source verification, fix round 4

The source receipt builder wrote the receipt. Fix round 4 re-verified 50 of 172 claims and carried 122 from the full round after fix 3. All 172 claims are supported. All 109 premise judgments of the re-verified advice claims are supported, batch 1 found 0 omissions in the changed ranges, and no flip is open. The unchanged `check()` accepted the receipt on a ledger overlay, and a negative control was refused. Every negative of the full round after fix 3 (`MD16-G005` with premise P3, `MD16-C031`, `MD16-C098`, `MD16-C102`, `MD16-C107`) is now supported. [Receipt](2026-12-10-modern-devops-module-1.6-fix4-round-source-receipt.json) · [Combined verdicts](2026-12-10-modern-devops-module-1.6-fix4-round-source-verdicts.json)

## Frozen inputs

The repair landed in [PR #4644](https://github.com/kube-dojo/kube-dojo.github.io/pull/4644) at `d2bd365d35a64957449f104b7583609210338919` ([repair record](2026-12-10-modern-devops-module-1.6-fix4-repair.md)). Claude Opus 5.5 (Anthropic) wrote the lesson, the repair and the seed. The 935-line lesson has Git blob `925a29c18dc6228fee236db1bedd975dde0fc4b2` and SHA-256 `7e0a77498e1aea00ea9e0534500c9e2e1e65288c055c384a6c3a5dd8acd623ee`.

The lineage parent is the full round after fix 3: seed SHA-256 `4082e82036c9969c7fa0ea560ee6a52f13b4a6d98f4a599553ff5f28b50dd5e6` and the committed [fix-3 verdicts](2026-12-10-modern-devops-module-1.6-fix3-round-source-verdicts.json), a complete set with no flip ([round record](2026-12-10-modern-devops-module-1.6-fix3-round-record.md)).

This PR commits the round's seed, SHA-256 `cc40cdfb44d83b54605bdbea3a43d44d2daae845b1b97174f4f5b631c95bfe93`, with 172 claims and 83 sources. It is the seed merged in #4644 (SHA-256 `6113ba0a21ea931f03914235ee6e5e2a3ff97c62218414db4796a88df2c7fdeb`) plus the `MD16-C102` split that the stream lead granted for this PR (section "Seed change in this PR"). [Lesson](../../../src/content/docs/prerequisites/modern-devops/module-1.6-devsecops.md) · [Canonical seed](../../citation-seeds/prerequisites-modern-devops-module-1.6-devsecops.json)

Main's `build_source_receipt packet` built the packet at `d2bd365d` with the parent seed and the fix-3 verdicts as its prior set. Its SHA-256 is `05ee2c71f5843721d7d6993017b3754becaa086c42129d120e670bd4e6e0a422`. It carries 122 claims and re-verifies 50:

| Reason | Count | Claims |
| --- | ---: | --- |
| touched | 18 | `MD16-G001`, `G002`, `G005`, `G006`, `C031`, `G008`, `G010`, `G011`, `G014`, `G016`, `G025`, `G018`, `G019`, `G020`, `C098`, `G021`, `C102`, `G022` |
| affected | 12 | `MD16-C028`–`C030`, `C032`–`C036`, `C094`–`C097` |
| added | 2 | `MD16-C145`, `MD16-C146` |
| source_changed | 1 | `MD16-C107` |
| requested | 17 | `MD16-C037`, `C038`, `C039`, `C144`, `C040`, `C041`, `C141`, `C049`, `C054`, `C067`, `C068`, `C072`, `C073`, `C078`, `C079`, `C080`, `C081` |

The census scope is `changed`, with ranges 103–161, 341–365 and 577–658, owned by batch 1. The 17 requested claims are census siblings of the repaired classes outside the changed ranges. They cover Pod Security levels and modes (`C037`, `C038`, `C039`, `C144`, `C040`, `C041`, `C141`, `C068`, `C072`, `C073`), manifest API versions (`C049`, `C054`), base64 Secrets (`C067`), NetworkPolicy and existing connections (`C078`, `C079`) and the SLSA build levels (`C080`, `C081`). They were requested for a second reason too. Without them, the builder's fixed 12-claim batches put nine reopened advice claims with 53 declared premises into one batch. The builder refuses a batch reply above 24 KiB, and the smallest reply for that batch was estimated at about 30 KB. With them, the 50 claims fill five batches (12, 12, 12, 12 and 2).

All batches used one unpublished pin, `53ae2cdd2291652b9b8d4584c7a03f1d4a6e278c`, which adds only the five batch packets to `d2bd365d`.

## Seed change in this PR

The stream lead granted one post-merge, seed-only reseed in this record PR, with precedents #4567 and #4574. The grant covers the `MD16-C102` split, a `lab_run` state claim on the command line bound to the two PID 1 verifications of the repair merge's main-push run, and the fields a reseed must move. The parsed claim-by-claim diff against the #4644 seed:

| Field | Change |
| --- | --- |
| claims removed | none |
| claims added | `MD16-C145` (kind `lab_run`, `lab_observation` `state`, line 704, text `command: ["sleep", "3600"]`, candidates `lab-run://16367327436/scripts/labs/proofs/md-1.6-devsecops.json/b4v3/state` and `.../b4v4/state`); `MD16-C146` (kind `external`, lines 705–722, the 14 candidates of `MD16-C102`) |
| `MD16-C102` | `claim_text` and `line_end` only: lines 678–703 (the function through the `image:` line); kind, candidates and everything else unchanged |
| every other claim | unchanged |
| sources | two added (the two `lab-run://` records above); none removed or changed |
| top level | `lab_runs` added; `page_commit` moved to `d2bd365d` (the lab run's checkout, which `seed` requires) |

The grant message gave the line numbers as 678–702, 703 and 704–722, because the request it answered had miscounted them. The command line `command: ["sleep", "3600"]` is page line 704, so the split is 678–703, 704 and 705–722. That is the same split, of the same lines, that the grant describes.

## Editorial, lab and deployment

The [guidance editorial record](2026-12-10-modern-devops-module-1.6-fix4-guidance-editorial.json), committed in #4644, binds these page bytes (`sha256:7e0a7749…`). It rests on GPT-6.2 Sol (OpenAI), task `turn-kd-42-md16fix4-ed2`, which approved all 24 advice claims (17 APPROVE, 7 NIT) and scored the lesson 33/40 and the exercise 21/25, every dimension at least 4 ([editorial 2](2026-12-10-modern-devops-module-1.6-fix4-editorial-2.md)). Its family differs from the seed author's (Anthropic), and it is also this round's verifier family. `receipt` took it with `--editorial`.

The lab proof `scripts/labs/proofs/md-1.6-devsecops.json` (SHA-256 `43750afe7fa896eae5450fc2013daa93f3cf583915e550972b5c36bdc6a08281`) binds the page digest. The main-push run on the repair merge passed: [run 48472813415](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48472813415), job `148900989608` (Lab proofs on kind), head `d2bd365d35a64957449f104b7583609210338919`, event `push`, conclusion `success`. Its artifact `lab-run-v1-1-148900989608-bee1d47c8958efb6c9a46872b9444e9d575ce5cdf783466b7200f186fdf96ac0` (ID `16367327436`, digest `sha256:e2fa0ef75907411603c18926122625e6e813a19f6369a91b374aaba86630d2a3`) names that checkout and the page and proof digests above. `MD16-C145` cites its block 4 verification 3, the PID 1 command-line check. The receipt's `lab_run` layer binds that run, attempt, job and observation.

The live lesson returned HTTP 200 at `2026-12-10T05:09:18.253176+00:00` from the active successful Pages deployment at head `d2bd365d35a64957449f104b7583609210338919` ([run 48472813649](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48472813649)); the page at that head has the SHA-256 above. All 5 checks passed: the title, the two repaired Task 2 sentences, the corrected decision-map node and the next-module link. The HTML SHA-256 is `82cd42c9c882800bcf41cfec10ed9da8ae7977868123216271582e31aa0358cd`. [Deployed smoke](2026-12-10-modern-devops-module-1.6-fix4-round-deployed-smoke.json)

## Validated batches

All accepted replies came from GPT-6.2 Sol (OpenAI) on Codex, the one verifier identity of the round, as each dispatch record attests. OpenAI is outside the author's family and is the verifier identity of every earlier round of this page. Every prompt said to read each snapshot digest from the packet field (copy it with jq) and never compose one, and to quote within one source line. Rationales were capped at 80 words, the reply had to be the JSON object only, and the verifier had to copy declared premise IDs and text exactly and give each guidance label as the required object. The prompt of batch 4, which holds the `lab_run` claim, also said to include the `lab_observation`, copy each candidate's locator and quote a state verification whole. The runner checked every reply with the builder's own reply checks: task ID, nonce, attested model, packet binding and claim coverage. It also checked every supplied citation, including those on premises. Each had to be a candidate URI of that claim, carry its exact snapshot digest, and quote literally within one source line and one unredacted stretch. For the `lab_run` claim, the runner also checked the scope, the copied locator and the whole-command quote. Each of the 5 attempt records names `53ae2cdd2291652b9b8d4584c7a03f1d4a6e278c` as its head.

| Batch | Task | Run nonce | Seconds | Supported | Unsupported | Contradicted | Premises supported | Premises negative | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-42-md16fix4-r4b01a` | `5ca65e3566984130b87d3f61b675771e` | 364.945 | 12 | 0 | 0 | 23 | 0 | 0 |
| 2 | `turn-kd-42-md16fix4-r4b02a` | `4488388f80354085b3e9e76ce6545650` | 299.562 | 12 | 0 | 0 | 19 | 0 | 0 |
| 3 | `turn-kd-42-md16fix4-r4b03a` | `9a14143a14724cf5baa6bb40bb27bbd8` | 365.635 | 12 | 0 | 0 | 31 | 0 | 0 |
| 4 | `turn-kd-42-md16fix4-r4b04a` | `ef85a223b77b403080c2f49f9f8cfdb7` | 456.204 | 12 | 0 | 0 | 27 | 0 | 0 |
| 5 | `turn-kd-42-md16fix4-r4b05a` | `c2d7a3fa284d418fb614d748e2c3bad7` | 198.037 | 2 | 0 | 0 | 9 | 0 | 0 |

One attempt per batch entered the merge; each is attempt `a` of its batch, and no batch was rerun. The committed verdicts are the `merge-batches` output unchanged (SHA-256 `4698b71fa1446c535955c18a3d7755c4c73dc72ae13ba8813c001f8d3bbe301a`). `merge-batches` accepted the OpenAI verifier as independent of the Anthropic author. The verifier judged all 15 re-verified advice claims as advice.

## Receipt and check

`receipt` was given the seed, the packet, the retained captures, the pinned scanner, the parent seed and verdicts, the guidance editorial record and the 5 accepted attempts. It exited 0 and wrote the receipt (SHA-256 `47f16af0d8823fc552337f0e59c4b45a8bbc1e05ac615af2c1ba326e3343875a`). Its lineage records 122 carried and 50 re-verified claims, and 0 adjudications. No claim was re-verified with an unchanged digest and a changed verdict, so no flip is open. Every prior negative was touched or source-changed, and every re-verified claim is supported.

The direct `check` with the retained captures exited 1 with `refused: live ledger needs exactly one page row`. The ledger at `d2bd365d` has no row for this lesson; its SHA-256 is `2453cad9ec5fb610b97176450c7b20699ba1404d4bc0e76394b42a224445d2a0`. The unchanged `check()` function was then given those ledger bytes with one in-memory row for the lesson path: the Modern DevOps 1.5 row's shape, with the path and page digest replaced (overlay SHA-256 `9eba3a4e72ac3c3f51d33e52a433341528c7a4b529623affb201eb6464b2167f`). It returned `accepted: true` and `reasons: []`. The raw-byte verification ran against the retained captures, including redaction re-derivation, and the lab-run verification ran against the GitHub workflow run, attempt, job and retained observation. In a negative control, the same receipt with `MD16-C031` set to CONTRADICTED was refused: `claim MD16-C031 is not SUPPORTED (CONTRADICTED)`. No ledger row was committed. The builder's `verify_retained`, run on its own, passed on all 71 upstream sources; the one redacted source, the Docker `system info` reference, was re-derived with the pinned scanner.

## Finding classes

| Class | Members | Result in this round |
| --- | --- | --- |
| Premise quoted without its qualifier | `MD16-G005`, `MD16-G005.P3` | Supported. P3 now carries Build L1, and P4 and P5 state the Build L2 and L3 summaries. The 28 premises of other advice claims restated in the repair are supported in their claims. |
| Rule stated broader than the standard | `MD16-C031` | Supported: "Baseline disallows a `true` value in that field." The census member at line 357 (`MD16-G011`) is supported. |
| Exercise prose broader than the code | `MD16-C098` | Supported: the sentence states the `sleep 5` after each unmatched try except the twelfth and the failed-`sleep` return. |
| Runtime behaviour of the pinned image without a source | `MD16-C102` | Supported as split. `MD16-C102` (lines 678–703) and `MD16-C146` (705–722) no longer contain the command, and `MD16-C145` (line 704) is supported by the hosted record: block 4 verification 3 exited 0 on the main-push run. |
| Manifest field without a source | `MD16-C107` | Supported with the ServiceAccount API reference and the Configure Service Accounts for Pods page as candidates. |

## Verifier findings

No claim, premise or omission was judged negative, so there is no rationale to retain. The `lab_run` judgment reads, verbatim:

> Exit 0 confirms the selected container's PID 1 command line normalized to exactly sleep 3600 and a trailing space.

## Disposition

The receipt and `check` evidence are ready for the KubeDojo stream lead's acceptance decision. Writing the page's ledger row and accepting the page belong to the lead.
