# Fix-round source verification: prerequisites/zero-to-terminal/module-0.6-git-basics.md (landed bytes, not accepted)

This is the section-3 fix round of the [source receipt procedure](../source-receipt-procedure.md) for Zero to Terminal 0.6 "Git Basics", run at the bytes #4208 landed (#2278). The round is complete, including one second-family adjudication. Its verdict set refuses a receipt, so the page is **not** source-accepted. The combined verdicts are committed next to this record as [`2026-12-05-zero-to-terminal-module-0.6-fix-round-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.6-fix-round-source-verdicts.json). They carry the lineage and the adjudication, and they are the complete prior set for the page's next fix round.

## Binding

- Page blob `be28311245a0d0ca5c705a06bf4907de5cf02758`, SHA-256 `a049d7d31163579bf1902e212f9bd61372fd6ac87cd7d35e4825c57df91b1c68`, on main since `19caf5820f2ca1b74a0125e0a98bb4fb9250b0e7`.
- Seed `docs/citation-seeds/prerequisites-zero-to-terminal-module-0.6-git-basics.json`, SHA-256 `20153a209c86359d5337c59c2556e6fc8934ccf5ed9ae9e625a65f101619556a`, 134 claims, 73 sources. Its parent is seed `b2d9c1bf…` (the seed at `334c99bdb`), whose complete set is [`2026-12-05-zero-to-terminal-module-0.6-round1-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.6-round1-source-verdicts.json) (SHA-256 `fe68cefa…`).
- Packet SHA-256 `5206c97727051b1a0416587d05c44f04db700ecc07e94b913d80328e5d91040f`. It equals the repair's packet. Main's builder, with the literal check of #4177 and the link check of #4205, rebuilt it byte-identically and exited 0. The round re-verified 74 claims (50 `source_changed`, 15 `added`, 9 `affected`) and carried 60. No claim was removed. The census scope is `page`, because round 1 reported omissions; the changed ranges are lines 340-393 and 471-482.
- Combined verdict SHA-256 `283ab9b5d8b1de1bef39e22df0f85eab75ee5cffdce13138e2d20d00ed120efc`.
- Run identity: parent task `turn-kd-26-zttround2`. Every batch used the verifier AGY `gemini-4-neon-high` (family google), read-only, with one prompt (SHA-256 `75bbd4e3…`). Google is outside the seed author's family (anthropic) and the page authors' family (openai). At most three of this round's tasks were in flight at once. Every batch and the adjudication were pinned to `1b5aad201181b10b8c942341b025e5f66ca75654` on this task's branch, whose tree equals main `a5f196c68`; it holds page blob `be283112` and seed blob `27b4291c`.

## Batches and adjudication

| Step | Task | Run nonce | Seconds | Result |
|---|---|---|---:|---|
| Batch 1 | `turn-kd-26-zttround2-r06-b01` | `23956af3a2a14e698b7a96e86d9259a5` | 531.5 | 11 S, 1 U, 3 omissions (whole-page census) |
| Batch 2 | `turn-kd-26-zttround2-r06-b02` | `57a8a27c2aab4a0db586cbb81642cd78` | 294.3 | 11 S, 1 U |
| Batch 3 | `turn-kd-26-zttround2-r06-b03` | `f7f01b8adc3742deb5f860c3628ade24` | 369.2 | 11 S, 1 U |
| Batch 4 | `turn-kd-26-zttround2-r06-b04` | `16199567731f4b03bf9854d24a1abac3` | 500.4 | 12 S |
| Batch 5 | `turn-kd-26-zttround2-r06-b05` | `2b3124efd868405d88132d68422c63f3` | 490.1 | 12 S |
| Batch 6 | `turn-kd-26-zttround2-r06-b06` | `0cd0a1d0ba9c4348b7265bd227dcc87f` | 260.8 | 12 S |
| Batch 7 | `turn-kd-26-zttround2-r06-b07` | `c5c4b81fdaf148dfab41383963d86de7` | 105.5 | 2 S |
| Adjudication of G06-084 | `turn-kd-26-zttround2-r06-adj084` | `63a8860552db430e971e7b8d277b0039` | 167.5 | UNSUPPORTED |

Every step settled `done` on its first launch, and each reply's SHA-256 equals the dispatcher's `result_sha256`.

**The verdict flip.** G06-084 (line 479) was `affected`, so its claim digest was unchanged. Round 1 judged it SUPPORTED; this round's batch 3 judged it UNSUPPORTED. Without an adjudication, `check_lineage` refuses the set with `verdict_flip`, and a set with an open flip cannot serve as the next round's parent. (For this round, `receipt` reports `material_omissions` first, because it checks omissions before lineage.) Section 3 requires an adjudicator from a family other than the seed author (anthropic) and the flipping verifier (google); the page authors' family (openai) was excluded as well. The installed resolver (`resolve-reviewer --author-model claude-opus-5-5 --subject-family google --subject-family openai`) returned `grok-4.7-high` (family xai) on Cursor, read-only. It received the builder's single-claim adjudication packet (SHA-256 `6c7808f1…`) inline in its prompt and was told nothing of either earlier verdict. Its decision was UNSUPPORTED, and it replaces the batch verdict. The other eight `affected` claims (G06-048 to G06-052, G06-059, G06-083, G06-085) stayed SUPPORTED.

## Result

134 claims: 131 SUPPORTED (71 new, 60 carried) and 3 UNSUPPORTED, with 0 CONTRADICTED. The whole-page census reported 3 omissions; none of round 1's three omissions recurred. The receipt builder refused: `{"status": "material_omissions", "retryable": false, "detail": "verifier found omitted or unreviewed material claims"}`.

The builder stops at its first refusal, so a no-write probe with the builder's own functions ran the remaining checks. The packet rebuilds equal to the recorded one; the page, seed and packet digests match; `check_lineage` accepts every carry proof and the adjudication, with no open flip; `validate_judgments` accepts all 131 SUPPORTED rows (candidate, digest, literal quote, locator); and `verify_retained` rebuilt every external source from the 71 retained raw captures. The only blockers are the 3 omissions and the 3 UNSUPPORTED claims.

| Item | Line | Gap (summary) | Class |
|---|---:|---|---|
| G06-022 | 111 | Says `git status` in a new repository reports branch `main` and "No commits yet". `git-status.adoc` says the long format's "contents and format are subject to change", `git-init.adoc` does not describe `git status`, and the lab proof checks only "No commits yet". Round 1 passed it; its sources changed, so this is a new negative, not a flip. | A. Tool output wording without an external source |
| Omission | 111 | The rest of the same sentence: `git status` reports "nothing to commit (create/copy files and use \"git add\" to track)". No claim covers it. | A, and C (uninventoried) |
| G06-055 | 384 | "Ahead and behind counts use your local record of the remote, so fetch before relying on them." `git-status.adoc` relates the counts to the upstream branch, and the raw `git-fetch.adoc` leaves `include::urls-remotes.adoc[]` unexpanded. No candidate says the counts come from the local record, or advises fetching first. Round 1 passed it; its sources changed. | B. Mechanism and advice the candidates do not state |
| G06-084 | 479 | Common Mistakes cause "the staging area is empty when `git commit` runs", with the fix "inspect again, and retry". The adjudicator found that `git-add.adoc` says a plain `git commit` records only staged changes and `git-status.adoc` separates staged from unstaged changes, but neither says the staging area is empty, and neither requires inspecting again before retrying. Adjudicated UNSUPPORTED. | D. Cause and advice the candidates do not state |
| Omission | 469 | "Object identifiers are part of Git's integrity model." No claim covers it. | C. Uninventoried statement |
| Omission | 724 | "an exception permits staging that file but does not add or commit it automatically." No claim covers it. | C. Uninventoried statement |

## Disposition

This task does no repair. The negatives go to the lane driver, turn-kd-26. The leads below name only text that the seed's existing captures contain; whether that text supports a repaired claim is the next round's verifier's call. Where no capture states a statement, narrowing the page is the safer repair.

- A: `wt-status.c` (already captured, cited by G06-094) contains the strings `"On branch "`, `"No commits yet"` and the message `"nothing to commit (create/"` `"copy files and use \"git "`…, which is split across C string literals, so a quote has to stay within one literal. It is a candidate for G06-022 and for a new claim covering the rest of line 111. Alternatively, narrow line 111 to the states the learner checks without quoting Git's wording.
- B: `git-status.adoc` says the ahead/behind counts are "relative to its upstream branch", and the rendered `git-scm.com/docs/git-fetch` page (already captured) says "Remote-tracking branches are updated". Neither says the counts come from a local record or that one should fetch first. A claim limited to those two statements could use both as candidates; "so fetch before relying on them" would then be plain advice outside the claim.
- C, line 469: the rendered `github.com/.../object-format-disclaimer.adoc` capture covers the line's link, but it is about SHA-1 and SHA-256 compatibility, not integrity. `odb/source-loose.c` (already captured, cited by G06-119) holds the "hash-path mismatch" check, a candidate for "object identifiers are part of Git's integrity model". Otherwise narrow the sentence.
- C, line 724: `gitignore.adoc` says a `!` pattern makes a matching file "included again", and `git-add.adoc` says `git add` "will not add ignored files by default". Neither says a re-included file is not added or committed automatically, so that half needs another source or narrowing.
- D: reword line 479's cause to "no changes are staged for the commit", which also holds for a first commit, and keep "inspect again" out of the claim as plain advice unless a source states it.

Reseed with this set's seed as parent. No LEAD ACCEPT request and no Daily Dojo pack follow from this round.

Residual named by turn-kd-26: 11 carried claims have link gaps under #4205's check (G06-010, G06-011, G06-025, G06-041, G06-042, G06-066, G06-070, G06-078, G06-079, G06-080, G06-081). They are carried, so this round does not refuse them; a page edit that re-opens them will.

The editorial call at the repaired bytes ([record](2026-12-05-zero-to-terminal-module-0.6-editorial-call3.md)) and the deployed smoke of `19caf582` ([record](2026-12-05-zero-to-terminal-module-0.6-deployed-smoke.json)) are committed with this record. Both bind page blob `be283112`; a page repair needs new ones.
