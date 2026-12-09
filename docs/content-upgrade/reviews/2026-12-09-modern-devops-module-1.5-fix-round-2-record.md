# Modern DevOps 1.5 Platform Engineering Concepts source verification fix round 2

The source receipt refused with `claim_verdict`. First refusal: claim MD15-G024 is not SUPPORTED (UNSUPPORTED). Of 140 claims, 138 were supported, 2 unsupported (MD15-G024 and MD15-C093) and 0 contradicted. Of 145 judged guidance premises, 143 were supported, 2 unsupported (MD15-G024.P1 and MD15-G024.I5) and 0 contradicted. The changed-range census found 0 material omissions. One verdict flip, MD15-G022, was adjudicated SUPPORTED. [Combined verdicts](2026-12-09-modern-devops-module-1.5-fix-round-2-source-verdicts.json)

## Frozen inputs

The repair landed in [PR #4609](https://github.com/kube-dojo/kube-dojo.github.io/pull/4609) at `27340104f5904c036e019c8dd28e1e7f294d58e7`. Claude Opus 5.5 (Anthropic) wrote the lesson, both repairs and the seed. The 584-line lesson has Git blob `96019e756726ec87a69dcccf0d2aec139d0b8124` and SHA-256 `098293edfa61f509ead64ed761d3ae2e71fe492c1535fa5a4d781560cb7ec4d1`. The canonical seed SHA-256 is `4445f637ad4275c76af1f9db338ab688717b1ce48eb2164fd1b226e31852f44a`: 140 claims, 42 of them advice, and 14 sources, 6 of them upstream captures; its `parent` is the fix-1 seed (`b90cb45451aa7b602b3ce353a8ffcfa91671a11a15cfeb845391bac579f4bd39`) and page (`00e85a667b000b7ff7708d77f356443e510a1f602e00dff971a6d5ad25a91f6c`). The prior set is the [fix-round-1 combined verdicts](2026-12-09-modern-devops-module-1.5-fix-round-1-source-verdicts.json), SHA-256 `274d5ac4288c11ad37f798e1ef51c74138058496d5020ec59ddac7b21215c2fa`. [Lesson](../../../src/content/docs/prerequisites/modern-devops/module-1.5-platform-engineering.md) · [Canonical seed](../../citation-seeds/prerequisites-modern-devops-module-1.5-platform-engineering.json) · [Repair record](2026-12-09-modern-devops-module-1.5-fix2-repair.md)

Main's `build_source_receipt packet` with `--prior-seed` and `--prior-verdicts`, run at `27340104`, produced packet SHA-256 `46f487845bb37276b2e360631e829c5113d0d6dd3bd58a3274db5ded350ea8de`, the same bytes the repair PR's reviewer reproduced. It carried 94 verdicts and sent 46 claims to verification (31 `source_changed`, 13 `affected`, 1 `touched`, 1 `prior_disputed`), with census scope `changed` over lines 303–360. The builder's four reduced packets (three of 12 claims and one of 10) cover all 46; batch 1 carried the changed-range census and batch 2 held the changed line. All batches used one unpublished pin, `1e5c29483f6d59061540d909665e92ea12b3e247`, which adds only the batch packets to `27340104`. The builder's `verify_retained` rebuilt all 6 external sources from the retained raw captures with their original metadata and matched the seed; no source carries a redaction.

## Editorial, lab and deployment

Gemini 4 Neon High's fix-2 editorial (task `turn-kd-40-md15fix2-ed1`) approved these page bytes with 35/40 for the lesson, 23/25 for the exercise and 42 of 42 advice claims, with no material finding. The [fix-2 guidance editorial](2026-12-09-modern-devops-module-1.5-fix-2-guidance-editorial.json) binds those 42 approvals to the page digest and was passed to `receipt` as `--editorial`. [Editorial](2026-12-09-modern-devops-module-1.5-fix-2-editorial.md)

The lesson has no hosted lab proof; the lead decides `lab_execution: not_applicable` at acceptance. Main's `lab_proof.py inventory` on blob `96019e75` finds one block in `## Hands-On Exercise`: the YAML catalog entry under Task 4 at line 457, `run: skip`, block SHA-256 `497ada250d4d9f00fd699d7c7d8e2befdae440d116c9b33885caf4ef20211387`. The page has four fences, two `mermaid` (lines 45 and 268) and two `yaml` (lines 217 and 456), and no shell or console fence. No claim uses `lab_run` evidence.

The live lesson returned HTTP 200 at `2026-12-09T13:02:31.288699+00:00` from the active successful Pages deployment at head `0e3994e9339898bbfc32b21d1ae2ca76c529373b`, which serves the same lesson bytes (blob `96019e75`). All 4 checks passed: the title, the repaired G024 text ("which is a different question: a low score does not say what to fix"), the Task 4 heading and the next-module link. The HTML SHA-256 is `e2f9c5a487168fa54b8dac1a7bca7eadcc9f4c4d44ef9bc2a25acad622a5df8b`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48304859394) · [Deployed smoke](2026-12-09-modern-devops-module-1.5-fix-round-2-deployed-smoke.json)

## Validated batches

All batch replies came from GPT-6.2 Sol (OpenAI) on Codex at high effort, read-only, the verifier identity of round 1 and fix round 1, as each dispatch record attests. OpenAI is outside the author's family. At most two batches ran at once, and the inbox was drained before each launch. Every prompt said to check each clause and each premise against that claim's own candidates, to read each snapshot digest from the packet field and never compose one, to quote within one source line, to keep rationales to at most 80 words and to reply with the JSON object only; the prompts for batches 2 and 3, with five and three advice claims, also asked for replies under 16,000 bytes. That was a prompt target, not the limit: batch 2 replied with 22,494 bytes, which the builder accepted under its 24,576-byte reply limit, and batch 3 with 13,198 bytes. The runner checked the task ID, nonce, pin, attested model, sealed reply hash, packet binding and claim coverage, and every supplied citation, including those on negative judgments and premises: a candidate URI of that claim, its exact snapshot digest and a literal quote within one source line. Every first attempt passed; no attempt was rejected.

| Batch | Task | Run nonce | Seconds | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-40-md15fix2-b01a` | `93936d9bd81548c28afcf9e8c8eff4d8` | 266.601 | 12 | 0 | 0 | 0 |
| 2 | `turn-kd-40-md15fix2-b02a` | `96dc4583ef064b14b33ed03067845424` | 353.703 | 10 | 2 | 0 | 0 |
| 3 | `turn-kd-40-md15fix2-b03a` | `7101a85e67a54e14a40eb1a7f199649b` | 204.875 | 12 | 0 | 0 | 0 |
| 4 | `turn-kd-40-md15fix2-b04a` | `de921cd9603347918678cbb447a1b4cb` | 187.767 | 9 | 1 | 0 | 0 |

MD15-G011, re-verified as `prior_disputed` after its fix-round-1 adjudication, was supported in batch 1, so it did not flip.

## Adjudication

`receipt` first refused with `verdict_flip`: MD15-G022 (Quiz 4's answer, line 331) kept its claim digest (its text is unchanged; it was re-verified as `affected` because line 339 is in its block) and moved from SUPPORTED in fix round 1 to UNSUPPORTED in batch 2. Batch 2's rationale:

> Separate deployment work is the one signal present in quiz 4, and the sources support a shared workflow distinct from a portal interface, but the quiz never says anyone copied the scripts.

Its negative premise, MD15-G022.I3 ("The scripts in quiz 4 were copied."):

> The model describes separately maintained scripts, and quiz 4 gives no copying history.

Gemini 4 Neon High (Google), outside both the author's and the verifier's families, adjudicated it blind from the builder's one-claim packet (task `turn-kd-40-md15fix2-adjG022a`, nonce `d13493cd97f746409a55187ab53519f6`, 324.979 s, same pin). It decided SUPPORTED, with all three author premises and its two implied premises supported by literal quotes from the maturity model and the white paper; the runner checked the sealed hash, bindings and every citation. Its rationale:

> Line 331 is explicitly labeled "**Lesson advice.**" and answers Quiz 4's hypothetical funding choice. Matching the quiz setup to the earlier lesson-advice signals is internal to the page's hypothetical scenario. All three author premises (P1-P3) and both implied factual premises (I1-I2) are supported by the captured CNCF maturity model and white paper, with no contradictions.

`merge-batches` with the four attempts and the adjudication produced the combined verdicts, SHA-256 `63893b065eeffb2c2954c15b0c17724db78d3eb0a49d6290ec9b6ae4b0d0daee`; its lineage records the adjudication. It accepted the OpenAI verifier and the Google adjudicator as independent of the Anthropic author. No other flip was reported.

## Receipt

`receipt`, given the 4 attempts, the adjudication, the retained captures, the prior seed and verdicts and the guidance editorial, exited 1 with `{"status": "claim_verdict", "retryable": false, "detail": "claim MD15-G024 is not SUPPORTED (UNSUPPORTED)"}`. No receipt file was written, so there is no ledger `check` and no LEAD ACCEPT request in this round. Because `receipt` refuses on verdicts before it replays the captures, the runner called the builder's `verify_retained` directly on the seed's sources and the retained captures directory: it returned without error for all 6 external sources.

## Finding classes

| Class | Meaning | Members | Smallest fix |
| --- | --- | --- | --- |
| 1 Premise overstates its candidate | An author premise puts a measure in a group the white paper does not name for it: the paper lists active users and retention under "User satisfaction and productivity", and calls only the surveys satisfaction measures. | `MD15-G024.P1` | Seed only: reword G024 P1 to "The white paper's user satisfaction and productivity group lists active users and retention, and Net Promoter Score or other surveys that measure user satisfaction with a product." The page does not call retention a satisfaction measure. G014 P1 and G039 P6 already use the group's full name; G038 P1 names the measures without a group. |
| 2 Measure credited with a broader conclusion than its source states | The advice says one delivery metric shows whether delivery improved; the maturity model's example says build times and lead time alone do not give a complete picture of delivery, so lead time supports a conclusion about speed. | `MD15-G024`, `MD15-G024.I5` | Page: in line 339 say that lead time for changes "shows whether delivery got faster" instead of "whether delivery improved". Same clause, carried this round: G039 (line 521, "which shows whether delivery is improving"); narrow it the same way in the same repair. G014's row (line 256) credits the four DORA metrics together, and the white paper says measuring product and feature releases demonstrates that the platform's objectives are being met; check it in the census rather than change it. |
| 3 Attribution with no external candidate | The checklist attributes content to the maturity model (the cost of higher levels and the work after release) and the white paper (its three measurement groups), but its only candidates are the lesson and a repair record. This is repair 1's class 5. | `MD15-C093` | Seed only: change C093's kind from `internal` to `mixed`, keep its two Git candidates, and add the white paper and the maturity model, both already captured, as candidates. Adding external candidates while the kind stays `internal` makes `packet` refuse with a source kind mismatch. |
| 4 Scenario fact beyond the setup (resolved by adjudication) | The answer calls Quiz 4's scripts "copied"; the setup says only that three teams each keep their own deployment scripts. | `MD15-G022`, `MD15-G022.I3` | Adjudicated SUPPORTED; the receipt does not refuse on it. A repair that touches line 331 may still say "the teams' own scripts" to match the setup word for word. |

The table covers the two negative claims and the two negative premises, plus the adjudicated flip. The other ten premises of MD15-G024 are supported. In fix round 1 the verifier supported P1 and the earlier wording of the lead-time premise ("tracks delivery speed"); the re-verification of the touched claim judged them again.

## Verifier findings

The blockquotes retain the verifier's rationales verbatim.

### MD15-G024, UNSUPPORTED

Class 2 (its premise P1 is in class 1, below). Page line 339.

> Usage and satisfaction answer distinct questions, but P1 classifies both as satisfaction measures and lead time alone cannot establish overall delivery improvement, while the Goodhart warning applies if the visit count becomes a target.

### MD15-G024.P1, UNSUPPORTED

Class 1. Author premise: The white paper names active users and retention and Net Promoter Score or other satisfaction surveys as user satisfaction measures.

> The paper puts retention in a combined category and explicitly calls the surveys satisfaction measures.

### MD15-G024.I5, UNSUPPORTED

Class 2. Added premise: Lead time for changes by itself shows whether delivery improved overall.

> The model finds build times and lead time together incomplete, so lead time alone supports a conclusion about speed.

### MD15-C093, UNSUPPORTED

Class 3. Page lines 567–571 (the success criteria).

> The exercise and the repair crosswalk support the checklist’s alignment with the tasks. Its references to higher-level costs, work after release, and the white paper’s three groups also make external attributions. This claim’s candidates are the lesson and its editorial repair record, which do not independently establish those attributions.

## Disposition

The Prerequisites lead owns the next repair. Source acceptance stays withheld until a fix round 3 verifies the repaired claims; the combined verdicts above are its prior set. The ledger check and LEAD ACCEPT request apply to a passing receipt.
