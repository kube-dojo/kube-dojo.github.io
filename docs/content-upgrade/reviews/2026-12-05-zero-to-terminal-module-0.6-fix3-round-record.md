# Fix-round source verification 3: prerequisites/zero-to-terminal/module-0.6-git-basics.md (landed bytes, not accepted)

This is the third section-3 fix round of the [source receipt procedure](../source-receipt-procedure.md) for Zero to Terminal 0.6 "Git Basics" (#2278). It ran at the seed that #4223 landed; the page bytes are unchanged since #4220. The round is complete and has no possible verdict flip. One claim is UNSUPPORTED, so the receipt builder refuses and the page is **not** source-accepted. The combined verdicts are committed next to this record as [`2026-12-05-zero-to-terminal-module-0.6-fix3-round-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.6-fix3-round-source-verdicts.json). They are the complete prior set for the page's next fix round.

## Binding

- Page blob `d9d7b88b1bc2222c38358ce0ae58681a503da363`, SHA-256 `acbc83f0edf03385600a020a46e7713c51b42db0e927eb0205edfd3a2091da33`, unchanged on main since `c2e1568bd978061a9c4884d1ee3d0a05bde74a2d`.
- Seed `docs/citation-seeds/prerequisites-zero-to-terminal-module-0.6-git-basics.json`, SHA-256 `762659499130398a9e7d0b81676e54f62cb2fc40b2c985559ba21ec17268c9cd`, 139 claims and 82 sources (78 external), at main `b31f0226f`. Its parent is seed `3e314258…`, whose complete set is [`2026-12-05-zero-to-terminal-module-0.6-fix2-round-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.6-fix2-round-source-verdicts.json) (SHA-256 `5ef0c749…`).
- Packet SHA-256 `4fd158db1eb5e5210e86d201b401fd031d625fc5614f5706241f4e3bfe0c8301`, rebuilt byte-identically by main's builder (literal check of #4177, link check of #4205, exit 0), equal to the repair's packet.
  - 11 claims re-verified, all `source_changed`: G06-010, G06-011, G06-025, G06-041, G06-042, G06-066, G06-068, G06-078, G06-079, G06-080 and G06-081. 128 carried, none removed.
  - Census scope `changed` with no changed ranges, because the page bytes did not change and the parent set had no omission.
- Combined verdict SHA-256 `c7726d2cb4cc73e5f442da8f201b8913ebe0e9e4476e0362735d431efc8de51a`.
- Seat: `grok-4.7-high` (family xai) on native Cursor, read-only, per the CTO's seat ruling of 2026-12-05 17:11 UTC under owner routing order C-9695.
  - The ruling excludes the page author family (openai), the repairer family (anthropic) and Gemini 4 Neon High for this round.
  - The dispatcher attested the runtime model as "Grok 4.7 256K High" (source `cursor-stream-json`).
  - All 128 carried judgments in this set are Gemini 4 Neon High (google) judgments from earlier rounds; the round's only batch has one verifier identity.
- Run identity: parent task `turn-kd-27-rounds`. The verifier cannot take staged inputs, so its pinned commit carried the builder's batch packet:
  - `56ee6623896591cccc38bef6bb9e400f8972c381` is a local, unpushed commit on this task's branch. It adds only `verifier-inputs/ztt06-fix3/b01.json` on top of `0bdf28250787e4ffeb35cbedfb27f5c83e465dfa`, whose tree equals main `b31f0226f`.
  - That file is the builder's batch packet: `build_source_receipt batch --packet <packet> --parent-task turn-kd-27-rounds --batch 1` reproduces it, SHA-256 `600762ae4f464f1f815d4b510bf44b985103eb0265c844d559ad45b6420993e0` (977,226 bytes).
  - The worktree HEAD stayed on that commit until the reply was collected. The prompt (SHA-256 `d14536a0…`) names that path and keeps the judging rules of the earlier 0.6 rounds' batch prompt.

## Batch

| Batch | Task | Run nonce | Seconds | Result |
|---|---|---|---:|---|
| 1 | `turn-kd-27-rounds-r2-b01` | `393f59fd6c644e5296ba041efad81b84` | 680.9 | 10 S, 1 U, 0 omissions (changed-range census, no ranges) |

The batch settled `done` on its first launch. The reply's SHA-256 equals the dispatcher's `result_sha256`.

**No verdict flip is possible.** Every re-verified claim is `source_changed`, so each has a new claim digest. A negative on any of them is a new verdict, not a flip.

**Correction to the fix-round-2 record (#4221 review finding F1, carried).** The fix-round-2 record should have said: "Among fix round 2's 65 re-verified claims, only the 15 `affected` ones kept their claim digests, so only they could flip." The 74 carried claims kept theirs too. The no-flip conclusion stands.

## Result

139 claims: 138 SUPPORTED (10 new, 128 carried), 1 UNSUPPORTED and 0 CONTRADICTED, with no omissions.

Fix round 2's negative is resolved. G06-068 (line 443) is SUPPORTED. Its verdict quotes GitHub's `Terraform.gitignore` template (state files, crash log files, and `.tfvars` files "likely to contain sensitive data") together with `gitignore.adoc` ("files generated as part of the project build."). Of the 10 link-gap claims, all but G06-042 are SUPPORTED. A no-write run of the builder's `coverage_gaps` over this packet returns 0 rows.

`receipt`, run with the 78 retained captures of the repair's archive, refused: `{"status": "claim_verdict", "retryable": false, "detail": "claim G06-042 is not SUPPORTED (UNSUPPORTED)"}`.

The builder stops at its first refusal, so a no-write probe with the builder's own functions ran the remaining checks:
- The packet rebuilds equal to the recorded one.
- The page, seed and packet digests match.
- `check_lineage` accepts every carry proof, with no open flip.
- `validate_judgments` accepts all 138 SUPPORTED rows.
- `verify_retained` rebuilt every external source from the retained raw captures.

The only blocker is G06-042.

| Item | Line | Gap | Class |
|---|---:|---|---|
| G06-042 | 295 | "To stop tracking a file while keeping the local copy, name it in `git rm` with `--cached` and commit the removal." The repair added the rendered `git-scm.com/docs/git-restore` and `git-scm.com/docs/git-rm` pages for the line's links, which made the claim `source_changed`; until then it was carried SUPPORTED from source round 1's Gemini 4 Neon High judgment (task `turn-kd-26-cka22round-z06-b04`). Its candidates are `git-rm.adoc` and those two pages. The verifier quoted `git-rm.adoc` `--cached` ("Use this option to unstage and remove paths only from the index. Working tree files, whether modified or not, will be left alone.") and judged: "git rm --cached removes the path from the index and leaves the working-tree file, which keeps the local copy. The manual does not say that stopping tracking also requires committing that removal." | D. A step (commit the removal) the candidates do not state |

## Disposition

This task does no repair; the negative goes to the lane driver, turn-kd-28. The leads below name only text that the seed's retained captures contain (line breaks shown as spaces). Whether that text supports a repaired claim is the next round's verifier's call.

- Pro Git "Git Basics - Recording Changes to the Repository" (retained; a candidate of G06-028, G06-029, G06-065, G06-068, G06-138 and G06-139). Under "Removing Files" it says: "To remove a file from Git, you have to remove it from your tracked files (more accurately, remove it from your staging area) and then commit." A few lines later: "In other words, you may want to keep the file on your hard drive but not have Git track it anymore." and "To do this, use the --cached option:".
- `gitignore.adoc` (retained; a candidate of 16 claims, among them G06-060, G06-061 and G06-068) says: "To stop tracking a file that is currently tracked, use 'git rm --cached' to remove the file from the index." It does not mention a commit.
- G06-063 (line 402: "Untracking a file with `git rm --cached` and committing the removal leaves earlier commits intact.") is carried SUPPORTED and is not affected.
- A seed-only repair (add a candidate to G06-042) keeps the page bytes, so the editorial, lab and smoke below stay valid. A page edit in this block re-opens it and every claim that cites the page or the lab proof.

Reseed with this set's seed as parent. No LEAD ACCEPT request and no Daily Dojo pack follow from this round.

Residual: none from link coverage (0 rows). The repair record's review finding F2 (P3, #4223), carried to this PR by the CTO, is fixed here: [`2026-12-05-zero-to-terminal-module-0.6-fix4-repair.md`](2026-12-05-zero-to-terminal-module-0.6-fix4-repair.md) now says round 1 checked "the record's 24 source quotes (16 for G06-068 and 8 for the link-gap captures)" rather than every quote in the record, which matches the posted round-1 reply.

Page evidence at these bytes, unchanged (all three bind page SHA-256 `acbc83f0…`):
- Editorial: [`2026-12-05-zero-to-terminal-module-0.6-editorial-call4.md`](2026-12-05-zero-to-terminal-module-0.6-editorial-call4.md), `APPROVE`, 33/40 and 21/25.
- Lab: **Lab proofs on kind** run 47536927814, PASS, 82 of 82 statements, proof SHA-256 `f3f3b051…`.
- Deployed smoke: [`2026-12-05-zero-to-terminal-module-0.6-fix2-deployed-smoke.json`](2026-12-05-zero-to-terminal-module-0.6-fix2-deployed-smoke.json), from Pages run 47537756608 at `c2e1568bd`, HTTP 200 and 7 of 7 checks.
