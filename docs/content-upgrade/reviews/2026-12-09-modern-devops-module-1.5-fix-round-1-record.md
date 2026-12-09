# Modern DevOps 1.5 Platform Engineering Concepts source verification fix round 1

The source receipt refused with `claim_verdict`. First refusal: claim MD15-G024 is not SUPPORTED (UNSUPPORTED). Of 140 claims, 139 were supported, 1 unsupported and 0 contradicted. Of 144 judged guidance premises, 143 were supported, 1 unsupported and 0 contradicted. The changed-range census found 0 material omissions. One verdict flip, MD15-G011, was adjudicated SUPPORTED. [Combined verdicts](2026-12-09-modern-devops-module-1.5-fix-round-1-source-verdicts.json)

## Frozen inputs

The repair landed in [PR #4599](https://github.com/kube-dojo/kube-dojo.github.io/pull/4599) at `a9431ca487deb7dafec0ff232dec7b4856a7f266`. Claude Opus 5.5 (Anthropic) wrote the lesson, the repair and the seed. The 584-line lesson has Git blob `0795bd859d95b1bb02dc521eef6275904bec4592` and SHA-256 `00e85a667b000b7ff7708d77f356443e510a1f602e00dff971a6d5ad25a91f6c`. The canonical seed SHA-256 is `b90cb45451aa7b602b3ce353a8ffcfa91671a11a15cfeb845391bac579f4bd39`: 140 claims, 42 of them advice, and 14 sources, 6 of them upstream captures; its `parent` is the round-1 seed (`560d4ad3fb6d0b251cec231902c517b98fe22bf28af85056bb03ea41d793ad66`) and page (`72432d3a9e09e47542be86bf9e69d0965147cb0ef86ff834de9302c9686f79e9`). The prior set is the [round-1 combined verdicts](2026-12-09-modern-devops-module-1.5-round1-source-verdicts.json), SHA-256 `62fb0775d76506a5499dde349c191ba2264573ad06f24223c103b2e720200608`. [Lesson](../../../src/content/docs/prerequisites/modern-devops/module-1.5-platform-engineering.md) · [Canonical seed](../../citation-seeds/prerequisites-modern-devops-module-1.5-platform-engineering.json) · [Repair record](2026-12-09-modern-devops-module-1.5-fix1-repair.md)

Main's `build_source_receipt packet` with `--prior-seed` and `--prior-verdicts`, run at `a9431ca4`, produced packet SHA-256 `68a633e1ed2eab7b5bbb2b642fab4d130f30c9b6604665c4c696c3f50f85b3e4`, the same bytes the repair PR's reviewers reproduced. It carried 18 verdicts and sent 122 claims to verification (51 `affected`, 40 `source_changed`, 19 `touched`, 11 `guidance_label_changed`, 1 `prior_disputed`), with census scope `changed` over lines 33–75, 90–138, 151–188, 211–284, 291–360 and 372–572. The builder's eleven reduced packets (ten of 12 claims and one of 2) cover all 122; batch 1 carried the changed-range census of the other 128. All batches used one unpublished pin, `3ae2a7805520dbf849158c9d5975227e4def2d76`, which adds only the batch packets to `a9431ca4`. The builder's `verify_retained` rebuilt all 6 external sources from the retained raw captures with their original metadata and matched the seed; no source carries a redaction.

## Editorial, lab and deployment

Gemini 4 Neon High's editorial 2 (task `turn-kd-40-md15fix1-ed2`) approved these page bytes with 35/40 for the lesson, 23/25 for the exercise and 42 of 42 advice claims, with no material finding. The [fix-1 guidance editorial](2026-12-09-modern-devops-module-1.5-fix-1-guidance-editorial.json) binds those 42 approvals to the page digest and was passed to `receipt` as `--editorial`. [Editorial 2](2026-12-09-modern-devops-module-1.5-fix-1-editorial-2.md)

The lesson has no hosted lab proof; the lead decides `lab_execution: not_applicable` at acceptance. Main's `lab_proof.py inventory` on blob `0795bd85` finds one block in `## Hands-On Exercise`: the YAML catalog entry under Task 4 at line 457, `run: skip`, block SHA-256 `497ada250d4d9f00fd699d7c7d8e2befdae440d116c9b33885caf4ef20211387`. The page has four fences, two `mermaid` (lines 45 and 268) and two `yaml` (lines 217 and 456), and no shell or console fence. No claim uses `lab_run` evidence.

The live lesson returned HTTP 200 at `2026-12-09T11:45:23.888808+00:00` from the active successful Pages deployment at head `f3ebdb281c1b71ed84949004bac847a384b5817e`, which serves the same lesson bytes (blob `0795bd85`). All 4 checks passed: the title, the repaired G005 advice ("label the button as a request form that a person fulfills"), the Task 4 heading and the next-module link. The HTML SHA-256 is `c7d1568d9914ddbd3de02c1daa55d5631a5037dd861719965127d56d3fc8bce0`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48292252008) · [Deployed smoke](2026-12-09-modern-devops-module-1.5-fix-round-1-deployed-smoke.json)

## Validated batches

All accepted batch replies came from GPT-6.2 Sol (OpenAI) on Codex at high effort, read-only, the round-1 verifier identity, as each dispatch record attests. OpenAI is outside the author's family. At most two batches ran at once, every launch went out below a 1-minute load of 16, and the inbox was drained before each launch. Every prompt said to check each clause and each premise against that claim's own candidates, to read each snapshot digest from the packet field and never compose one, to quote within one source line, to keep rationales to at most 80 words and to reply with the JSON object only. The runner checked the task ID, nonce, pin, attested model, sealed reply hash, packet binding and claim coverage, and every supplied citation, including those on negative judgments and premises: a candidate URI of that claim, its exact snapshot digest and a literal quote within one source line.

| Batch | Task | Run nonce | Seconds | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-40-md15fix1-b01a` | `b19ba89c7c52412690443522ec140176` | 193.866 | 12 | 0 | 0 | 0 |
| 2 | `turn-kd-40-md15fix1-b02a` | `e5cc9b3e405e464a8a7a4c2fe770f46a` | 214.509 | 12 | 0 | 0 | 0 |
| 3 | `turn-kd-40-md15fix1-b03a` | `90734722b8e74d2e9f91790e2e718d9d` | 227.292 | 12 | 0 | 0 | 0 |
| 4 | `turn-kd-40-md15fix1-b04a` | `d841b4ffa04f49c19893a44650315084` | 249.589 | 12 | 0 | 0 | 0 |
| 5 | `turn-kd-40-md15fix1-b05a` | `34e62388865649edbf5072ab228edbfa` | 193.048 | 12 | 0 | 0 | 0 |
| 6 | `turn-kd-40-md15fix1-b06b` | `26674d6b8d654a1996b15e2659e628c1` | 441.374 | 12 | 0 | 0 | 0 |
| 7 | `turn-kd-40-md15fix1-b07a` | `510a958c4182426b882a36a6cc8fd8d3` | 306.415 | 11 | 1 | 0 | 0 |
| 8 | `turn-kd-40-md15fix1-b08a` | `5c0009b17bfa4e14815459fae98a5d00` | 278.569 | 12 | 0 | 0 | 0 |
| 9 | `turn-kd-40-md15fix1-b09a` | `a51a374910eb4e188af4aad4f9aab0c2` | 344.752 | 12 | 0 | 0 | 0 |
| 10 | `turn-kd-40-md15fix1-b10a` | `a7897d22a711402c962036fdcc9616d9` | 337.553 | 12 | 0 | 0 | 0 |
| 11 | `turn-kd-40-md15fix1-b11a` | `1dead27b524f461897d9b86a8e81e5cd` | 122.733 | 2 | 0 | 0 | 0 |

One attempt was rejected: batch 6 attempt a (`turn-kd-40-md15fix1-b06a`, nonce `db93f9ac8fc9427499f3a7b7e066b2a1`) replied with 24,594 bytes, over the builder's 24,576-byte limit (`reply_too_long`). It was rerun as attempt b with a stricter length budget in the prompt; attempt a would have supported all 12 claims too, so the rerun changed no verdict. Attempt b's reply is 24,517 bytes.

## Adjudication

`receipt` first refused with `verdict_flip`: MD15-G011 kept its claim digest (its advice text is unchanged; the repair changed the scenario setup it relies on, so it was re-verified as `prior_disputed`) and moved from UNSUPPORTED in round 1 to SUPPORTED in batch 5. Gemini 4 Neon High (Google), outside both the author's and the verifier's families, adjudicated it blind from the builder's one-claim packet (task `turn-kd-40-md15fix1-adjG011a`, nonce `73059c42103d4b4aa2b64bfb3f856b74`, 237.295 s, same pin). It decided SUPPORTED, with both author premises supported by literal quotes from the white paper and the maturity model; the runner checked the sealed hash, bindings and every citation. Its rationale:

> Line 187 is labelled **Lesson advice.** applying the lesson's signals to line 185's labelled hypothetical setup, which explicitly negates all three signals. Both external factual premises (P1, P2) are directly supported by the captured CNCF white paper and maturity model, and the closing recommendation adds no unsupported factual premise.

`merge-batches` with the eleven accepted attempts and the adjudication produced the combined verdicts, SHA-256 `274d5ac4288c11ad37f798e1ef51c74138058496d5020ec59ddac7b21215c2fa`; its lineage records the adjudication. It accepted the OpenAI verifier and the Google adjudicator as independent of the Anthropic author. No other flip was reported.

## Receipt

`receipt`, given the 11 attempts, the adjudication, the retained captures, the prior seed and verdicts and the guidance editorial, exited 1 with `{"status": "claim_verdict", "retryable": false, "detail": "claim MD15-G024 is not SUPPORTED (UNSUPPORTED)"}`. No receipt file was written, so there is no ledger `check` and no LEAD ACCEPT request in this round. Because `receipt` refuses on verdicts before it replays the captures, the runner called the builder's `verify_retained` directly on the seed's sources and the retained captures directory: it returned without error for all 6 external sources.

## Finding classes

| Class | Meaning | Members | Smallest fix |
| --- | --- | --- | --- |
| Advice outcome no source states | The advice states an outcome of a measure (a satisfaction score staying high while use falls) that no candidate states. This is round 1's class 1, reached by an implied premise the verifier added to a sentence the repair kept. | `MD15-G024`, `MD15-G024.I3` | Cut "a good score can sit beside falling use, and" from Quiz 5's answer (line 339) and keep "which is a different question" and "a low score does not say what to fix" (I2, supported). The same page states no other relation between satisfaction and use: the measurement table row (line 254), the survey advice (line 262) and Task 6's answer (line 521) say what a score can and cannot show without it. |

The class covers the one negative claim and the one negative premise. The other eleven premises of MD15-G024, including the visit-count and Goodhart's Law premises the repair rewrote, are supported.

## Verifier findings

The blockquotes retain the verifier's rationales verbatim.

### MD15-G024, UNSUPPORTED

Advice outcome no source states. Page line 339.

> The sources establish the named metrics and the Goodhart quotation. They do not substantiate the specific coexistence of high satisfaction and falling use.

### MD15-G024.I3, UNSUPPORTED

Advice outcome no source states. Added premise: A golden path can have a high satisfaction score while its usage is falling.

> The model distinguishes the measures but gives no evidence they diverge in this way.

## Disposition

The Prerequisites lead owns the next repair. Source acceptance stays withheld until a fix round 2 verifies the repaired claim; the combined verdicts above are its prior set. The ledger check and LEAD ACCEPT request apply to a passing receipt.
