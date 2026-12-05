# Fix-round source verification 4: prerequisites/zero-to-terminal/module-0.6-git-basics.md (landed bytes, not accepted)

This is the fourth section-3 fix round of the [source receipt procedure](../source-receipt-procedure.md) for Zero to Terminal 0.6 "Git Basics" (#2278). It ran at the seed #4228 landed. The page bytes have not changed since #4220. The round is complete, and no verdict flip was possible. Two claims are UNSUPPORTED, so the receipt builder refuses and the page is **not** source-accepted. The combined verdicts are committed next to this record as [`2026-12-05-zero-to-terminal-module-0.6-fix4-round-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.6-fix4-round-source-verdicts.json). They are the complete prior set for the page's next fix round.

## Binding

- Page blob `d9d7b88b1bc2222c38358ce0ae58681a503da363`, SHA-256 `acbc83f0edf03385600a020a46e7713c51b42db0e927eb0205edfd3a2091da33`, unchanged on main since `c2e1568bd978061a9c4884d1ee3d0a05bde74a2d`.
- Seed `docs/citation-seeds/prerequisites-zero-to-terminal-module-0.6-git-basics.json`, SHA-256 `edebb826064c8d7384c2239e4d28a4f207a8750a78303a553388e054e6512080`, at main `cd61097da`. It has 139 claims and 82 sources, with no new capture.
  - Its parent is seed `76265949…`. The parent's complete set is [`2026-12-05-zero-to-terminal-module-0.6-fix3-round-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.6-fix3-round-source-verdicts.json) (SHA-256 `c7726d2c…`).
- Packet SHA-256 `378288169de5267d23da94335cf4c1ef0a1ff62dec0bb221583cea41cb9ce96a`. Main's builder, with the literal check of #4177 and the link check of #4205, rebuilt it byte-identically and exited 0. It equals the repair's packet.
  - The round re-verified 5 claims, all `source_changed`: G06-042, G06-063, G06-073, G06-085 and G06-118. It carried 134 and removed none.
  - G06-118 re-verified because the builder rebinds its sibling 0.7 page at HEAD, and #4222 changed that page.
  - The census scope is `changed`, with no ranges.
- Combined verdict SHA-256 `ed2c017bbffe271d380410d4381d172ad801f37763ea032a7198c01e94e9dff7`.
- Seat: `grok-4.7-high` (xai), native Cursor, read-only. This is the seat of fix round 3 under the CTO's ruling of 17:11 UTC. The dispatcher attested the runtime model as "Grok 4.7 256K High" (`cursor-stream-json`). The Cursor meter (`weekly_remaining_pct` in the dispatch record) read 10.69 at the start and 10.49 at the finish.
- Run identity: parent task `turn-kd-27-rounds`.
  - The batch was pinned to `ee9e5f7aa483fb97d14f64db69706d2a6e9c333d`, a local, unpushed commit. Its tree is the tree of the pushed commit `edfdc7c4b299bd18a770e82e87162821f1a9be59` (equal to main `cd61097da`) plus `verifier-inputs/`.
  - That directory holds this round's batch packet at `verifier-inputs/ztt06-fix4/b01.json` and the 0.8 round's batch packets.
  - `build_source_receipt batch --packet <packet> --parent-task turn-kd-27-rounds --batch 1 --output <new file>` reproduces the batch packet, SHA-256 `6ec5a459e6c08ea589a6829338a8904033a51161d6972e74fe13775ee2cee623` (374,196 bytes).
  - The worktree HEAD stayed on the pinned commit until the reply was collected.

## Batch

| Batch | Task | Run nonce | Seconds | Result |
|---|---|---|---:|---|
| 1 | `turn-kd-27-rounds-r5-b01` | `7cc9f4991d8b4d96ad82b9af53f45afb` | 530.8 | 3 S, 2 U, 0 omissions |

The batch settled `done` on its first launch. The reply's SHA-256 equals the dispatcher's `result_sha256`. Every re-verified claim has a new claim digest, so no flip is possible.

## Result

139 claims: 137 SUPPORTED (3 new, 134 carried), 2 UNSUPPORTED and 0 CONTRADICTED. There are no omissions.

- Fix round 3's negative is resolved: G06-042 (line 295) is SUPPORTED, quoting Pro Git "Recording Changes to the Repository".
- G06-085 and G06-118 stayed SUPPORTED.
- `coverage_gaps` returns 0 rows.

The repair added the retained Pro Git capture to G06-063 and G06-073. Both had been carried SUPPORTED from earlier Gemini 4 Neon High judgments. Adding a candidate made them `source_changed`, so they were judged again, and both are now UNSUPPORTED.

Run with the 78 retained captures, `receipt` refused: `{"status": "claim_verdict", "retryable": false, "detail": "claim G06-063 is not SUPPORTED (UNSUPPORTED)"}`. A no-write probe with the builder's own functions passed every other check:
- The packet rebuilds equal.
- The digests match.
- `check_lineage` passes, with no open flip.
- `validate_judgments` accepts the 137 SUPPORTED rows.
- `verify_retained` passes.

The only blockers are G06-063 and G06-073.

| Item | Line | Gap | Class |
|---|---:|---|---|
| G06-063 | 402 | "Untracking a file with `git rm --cached` and committing the removal leaves earlier commits intact." The verifier quoted `git-commit.adoc` ("The new commit is a direct child of HEAD, usually the tip of the current branch, and the branch is updated to point to it") and `git-rm.adoc` `--cached`. It judged: "They do not say the earlier commits stay unchanged or still contain the file. The sensitive-data guide describes purging history as a rewrite, and it never describes this untrack-and-commit procedure." | B. A consequence (earlier commits keep the file) the verifier found unstated in the candidates |
| G06-073 | 456 | Decision-table row: "You already staged changes but want to inspect staged content", "What is in the next snapshot?", `git diff --staged`, "Commit if it is correct, or unstage and revise." The verifier quoted Pro Git ("If you want to see what you’ve staged that will go into your next commit, you can use git diff --staged.") and judged: "It does not say to commit if that content is correct, or otherwise to unstage and revise." | D. Row advice (commit if correct, or unstage and revise) the verifier found unstated in the candidates |

## Disposition

This task does no repair. The negatives go to the lane driver, turn-kd-28. The leads below name only text that the seed's retained captures contain, with line breaks shown as spaces. Whether that text supports a repaired claim is the next round's verifier's call.

- G06-063. GitHub's "Removing sensitive data from a repository" (a candidate) opens with: "Sensitive data can be removed from the history of a repository if you can carefully coordinate with everyone who has cloned it and you are willing to manage the side effects." Its later sections describe rewriting history with git-filter-repo.
  - The verifier judged that the candidates "do not say the earlier commits stay unchanged or still contain the file". This record makes no claim about other captures. Whether a retained or new capture states that consequence is the repair's question; narrowing the sentence to what the candidates state is the alternative.
- G06-073. `git-restore.adoc` (a candidate) says "The command can also be used to restore the content in the index with `--staged`". Pro Git says `git diff --staged` shows "what you’ve staged that will go into your next commit".
  - Under "Committing Your Changes" the same Pro Git capture says: "Now that your staging area is set up the way you want it, you can commit your changes." The #4228 repair record already quotes that passage. The verifier still judged the full row UNSUPPORTED: "It does not say to commit if that content is correct, or otherwise to unstage and revise."
  - Taking the advice out of the claim changes the claim text. Changing the page instead re-opens the decision block and every claim that cites the page or the lab proof.

Reseed with this set's seed as parent. No LEAD ACCEPT request and no Daily Dojo pack follow from this round.

**Corrections to the fix-round-3 record (#4226 review findings, carried):**
- F1. The full batch reproduction command is `build_source_receipt batch --packet <packet> --parent-task turn-kd-27-rounds --batch 1 --output <new file>`. The builder requires `--output`.
- F2. The `gitignore.adoc` lead should have said: "The passage gives no instruction to commit the staged removal." The passage does mention "later commits".

Residual: none from link coverage (0 rows).

Page evidence at these bytes is unchanged; every item binds page SHA-256 `acbc83f0…`:
- Editorial: [`2026-12-05-zero-to-terminal-module-0.6-editorial-call4.md`](2026-12-05-zero-to-terminal-module-0.6-editorial-call4.md), `APPROVE`, 33/40 and 21/25.
- Lab: **Lab proofs on kind** run 47536927814, PASS, 82 of 82 statements.
- Deployed smoke: [`2026-12-05-zero-to-terminal-module-0.6-fix2-deployed-smoke.json`](2026-12-05-zero-to-terminal-module-0.6-fix2-deployed-smoke.json), 7 of 7 checks. A re-check at main `cd61097da` (Pages run 47554192093, 18:53 UTC) again returned HTTP 200, 7 of 7 checks and the same HTML SHA-256 (`a7422e3f…`). It is kept in the task archive.
