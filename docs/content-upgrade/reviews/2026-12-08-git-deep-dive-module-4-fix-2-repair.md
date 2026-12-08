# Git Deep Dive 4 fix-2 repair

This repair resolves both negatives of the Git Deep Dive 4 source fix round 1 for the English lesson [The Safety Net — Undo and Recovery](../../../src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md). Fix round 1 refused the receipt with `claim_verdict`: GDD4-050 contradicted and GDD4-085 unsupported, in 2 classes, with no omission. [Fix round 1 record](2026-12-08-git-deep-dive-module-4-fix-round-1-record.md) · [Fix round 1 verdicts](2026-12-08-git-deep-dive-module-4-fix-round-1-source-verdicts.json)

## Author

Claude Opus 5.5 (`claude-opus-5-5`, Anthropic) authored this repair in dispatch task `turn-kd-36-gdd4fix2` under issue #2278; its commits carry `X-Agent: claude/turn-kd-36-gdd4fix2`. The same model and family prepared the page and authored the parent seed, so the seed's author family stays Anthropic. The fix-round verifier (GPT-6.2 Sol, OpenAI) and the editorial reviewer (Gemini 4 Neon High, Google) are both outside that family.

## Inputs

| Input | Value |
| --- | --- |
| Parent page | blob `ad290c4d84c2e8567b0a21f36c1344ad1d768874`, SHA-256 `bb4f1896257715261c2d331afe429796c5bb1f917fbbf4ca178f20f549ee3cd6`, 579 lines |
| Parent seed | SHA-256 `faa9200b3d42f72192c8104345d3cb7788976039b361bfdf1b52129a3afbe0d2`, 112 claims, 20 guidance |
| Prior verdict set | SHA-256 `b1b51d0f9ee4062ba21a62c27a44b07f94c9a510f0e78e28ce3d9095d3a7de56` |
| Parent lab proof | SHA-256 `a22ea8d0b28a754791174e24ddc66cad7a14ef4f3a2f3070690e7d7e359e45a5` |

## Method

The repair fixed each finding class across the whole page and seed. It preferred a seed-only fix (a captured upstream source that states the fact) and otherwise a narrower sentence that states the exact condition. Only two page lines changed; the first page block is byte-identical to the parent. No claim cites `lab_run` evidence, because no main-push lab run binds the repaired page bytes yet. No advice premise cites the lesson. Before reseeding, every sentence of every claim the repair reopens was checked against its own candidates, not only the sentence the verifier named.

The new empty-pick condition was tested in scratch repositories with Git 2.53.0, in six cases. Picking a commit again after it was picked and then reverted on the target completed as a normal non-empty pick, which is the verifier's counterexample to the old sentence. Picking a commit whose change the target branch already had from another commit stopped, left `CHERRY_PICK_HEAD` in place and printed `The previous cherry-pick is now empty`. The same pick after the target had also edited the neighbouring line stopped with `CONFLICT (content)` instead, so both lines state that the commit applies cleanly; the review of record on the pull request found this case. Picking an initially empty commit also stopped; the new sentence names only commits that change files, as the manual's `--empty` note does. `--empty=drop` dropped the redundant commit. A further check showed that a commit with the subject `Set HPA CPU threshold` and a body writes the reflog message `commit: Set HPA CPU threshold`, the first line only.

## Finding classes and dispositions

| Class (fix round 1) | Members | Disposition |
| --- | --- | --- |
| Overgeneralized Git rule | GDD4-050 (line 230), GDD4-064 (line 291, supported in fix round 1 but stating the same rule) | Page. The old wording, "already in the current history", is the `--empty` option's summary, but the stop applies only when the pick becomes empty. Line 230 now reads "If a commit that changes files applies cleanly but leaves the current branch's files unchanged, the pick stops by default so you can examine it." The Common Mistakes row now reads "Cherry-picking a change the target already made in another commit" and "If the commit applies cleanly and leaves the files unchanged, the pick stops by default." Its premise P1 is narrowed to a commit that was not initially empty, applies without conflict and leaves the current files unchanged, and GDD4-064 adds the sequencer source: `do_pick_commit` reports a failed pick before it calls `allow_empty`, which halts on a commit that becomes empty when neither keep nor drop is set. GDD4-050 already cited that source. Class census: no other sentence on the page states when a cherry-pick stops as empty; the advice at line 238 (GDD4-052) states only what `--cherry-mark` marks. |
| Missing evidence for a stated step or output | GDD4-085 (line 439); GDD4-023 and GDD4-024 (lines 97 to 104) | Seed only. GDD4-085 adds the Git 2.56.1 sequencer source, whose `update_head_with_reflog` writes the caller's action, then `: `, then the first line of the commit message. GDD4-023's illustrative `commit: <subject>` reflog rows and GDD4-024's "starts a commit entry with `commit`" were supported in round 1 on the commit source alone; their judgments rest on the same formatter, which the commit source only calls. Both now cite the sequencer source too, which reopens them for re-verification with stronger evidence. Class census: no other page line states a commit reflog message. |

## Reseed

Main's builder rebuilt the seed from the parent seed with `--parent-seed`; the 112 claim IDs are unchanged and no claim is new. The census assigns 300 of the 579 lines to claims and the rest to blank lines (162), disclosure markup (47), blockquote separator lines (2), headings (23), fence delimiters (21), questions (11), exercise instructions (8), frontmatter and rule delimiters (3) and the advice-column header (2), with no uncovered author line. Premise replay with `source_acceptance.validate_positive_evidence` accepted one captured quote for each of the 64 premises of the 20 guidance claims. The new seed SHA-256 is `5b45608b31083a773c05d14059f449b6655ac326ec08cc69dbc6bd922fa3ec2c`.

A scratch `packet` against the prior verdict set with `--full-census` exited 0; the builder's coverage check found no literal or link gap and no waiver. It carries 83 judgments and re-verifies 29 claims: 16 `source_changed`, 12 `affected` and 1 `touched`. The `source_changed` claims are GDD4-023, 024, 064 and 085 (new candidate), GDD4-111 (the Module 5 page changed on main) and eleven claims that cite this page, whose blob changed (GDD4-005, 075, 078, 080, 082, 088, 090, 092, 094, 096, 098). The `affected` claims share a context block with a changed line (GDD4-047 to 049, 051 to 053, 061 to 063 and 065 to 067), and GDD4-050 is `touched`. Fix round 1 checked the whole page, so the census scope stays the whole page. The builder's fixed plan is three batches of 12, 12 and 5 claims in claim order; batch 1 holds GDD4-050 and carries the whole-page census, and batch 2 holds GDD4-064 and GDD4-085.

## Editorial

Gemini 4 Neon High reviewed the repaired page read-only on AGY at the final page, seed and lab proof bytes (task `turn-kd-36-gdd4fix2-ed2`, pinned head `39162ac468bc9fa7f14d2096294caad265ac24ad` on a local side branch). A first call (`turn-kd-36-gdd4fix2-ed1`) had passed an earlier draft with the same scores; the review of record's material finding on that draft changed lines 230 and 291, so this second call judged the final bytes. The floors are every D at least 4 with a sum of at least 33/40, and every L at least 4 with a sum of at least 21/25. It returned `PASS` with D 36/40 (5, 5, 4, 4, 5, 4, 4, 5) and L 21/25 (4, 4, 5, 4, 4), confirmed both changed lines against the Git 2.56.1 cherry-pick manual and sequencer source, raised no material finding and approved all 20 guidance claims. Its two optional nits are carried from the fix-1 editorial and not taken; the [final editorial](2026-12-08-git-deep-dive-module-4-fix-2-final-editorial.md) gives the reasons and the verbatim reply. The [guidance editorial record](2026-12-08-git-deep-dive-module-4-fix-2-guidance-editorial.json) lists the 20 approved guidance claim IDs for the final page digest `sha256:a81493848a3a2d62f7597f1ccf5be662f2f9bcfb2439b53537b853ebfeca5c81`.

## Lab

The lab proof binds the repaired page (SHA-256 `a81493848a3a2d62f7597f1ccf5be662f2f9bcfb2439b53537b853ebfeca5c81`). No exercise statement changed, so only `page_sha256` changed, and the proof SHA-256 is now `d6a6d3ee6260fa775169dc022bb4e72c9be7928b0b31fddf2d163129798b0300`. The shared harness ran it locally: 10 of 10 blocks and 72 of 72 statements passed. The hosted "Lab proofs on kind" run on the pull request head is recorded on the pull request; the fix round uses `lab_run` evidence only from a successful main-push run of the landed bytes.
