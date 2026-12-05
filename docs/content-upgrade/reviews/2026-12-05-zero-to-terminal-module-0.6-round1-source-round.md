# Source round 1: prerequisites/zero-to-terminal/module-0.6-git-basics.md (landed bytes, not accepted)

This is the first full source round for Zero to Terminal 0.6 "Git Basics", following section 2 of the [source receipt procedure](../source-receipt-procedure.md). It ran at the bytes #4195 landed (#2278). The round is complete. Its verdict set refuses a receipt, so the page is **not** source-accepted. The combined verdicts, [`2026-12-05-zero-to-terminal-module-0.6-round1-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.6-round1-source-verdicts.json), are the prior set for the next fix round.

## Binding

- Page blob `5d982343401343e1131d11ff1def64502feaa19e`, SHA-256 `0a4a814a194b52de1f40126dabfce0fa8cb133193aad846126cb5745d250f1d3`, on main since `c76bccb4b`.
- Seed `docs/citation-seeds/prerequisites-zero-to-terminal-module-0.6-git-basics.json`, SHA-256 `b2d9c1bfad3957af3868dd214a1539e57106529ce65be3679afbbba92378485a`: 119 claims and 50 sources (46 external, none redacted), no parent. Author `gpt-6.2-sol` (openai).
- Packet SHA-256 `c4940a2f6c50907d6d6e1a73dd682553bb761109a71f2291b4383a19e2e511dd`, built on main. The candidate code-literal check of #4177 passed (exit 0, no waivers). Batch 1 carried the whole-page omission census.
- Combined verdict SHA-256 `fe68cefa80d85ee98a5b3f3f34730004ded3019ec4bbfec71b80439595bc83ea`.
- Run identity: parent task `turn-kd-26-cka22round`. Every batch used the verifier AGY `gemini-4-neon-high` (family google), read-only. Every batch was pinned to `16bf1cb8ec547ee9cae87e9207619d9093ddee22` on the task's own branch, whose tree equals main `e0f59a1da`. At most three batches were in flight.

## Batches

| Batch | Task | Run nonce | Seconds | Window (UTC) | Result |
|---:|---|---|---:|---|---|
| 1 | `turn-kd-26-cka22round-z06-b01` | `c14284a9ebdc4b17bc24df8681b5b2d6` | 452.0 | 10:02:50-10:10:31 | 9 S, 3 U, 3 omissions |
| 2 | `turn-kd-26-cka22round-z06-b02` | `821701c4037a47acbd770323dfe18922` | 435.4 | 10:03:27-10:10:49 | 11 S, 1 U |
| 3 | `turn-kd-26-cka22round-z06-b03` | `3270ad2ea9c24018a1fcb608acf5609e` | 363.2 | 10:04:02-10:10:13 | 9 S, 3 U |
| 4 | `turn-kd-26-cka22round-z06-b04` | `bceedd73a2b54e7c99c0d8239d1d3307` | 319.9 | 10:13:58-10:21:43 | 10 S, 2 U |
| 5 | `turn-kd-26-cka22round-z06-b05` | `bdd144761f2b401e889d0daa575a1209` | 391.6 | 10:14:33-10:22:56 | 11 S, 1 U |
| 6 | `turn-kd-26-cka22round-z06-b06` | `d97a21b817a24f7482c6ea236382ab29` | 355.4 | 10:15:08-10:22:22 | 12 S |
| 7 | `turn-kd-26-cka22round-z06-b07` | `9ebb4ae148ce4637b6f4a03f5d992c2a` | 373.4 | 10:23:37-10:31:56 | 11 S, 1 U |
| 8 | `turn-kd-26-cka22round-z06-b08` | `393a5f87632242a1b795c4b8b1c194a4` | 494.1 | 10:24:12-10:35:15 | 10 S, 2 U |
| 9 | `turn-kd-26-cka22round-z06-b09` | `448c363ead444608a8d697f192865724` | 448.0 | 10:24:46-10:34:30 | 11 S, 1 U |
| 10 | `turn-kd-26-cka22round-z06-b10` | `461363eafb7d4d0cac207f2c3c9ca8da` | 374.3 | 10:33:56-10:42:34 | 11 S |

Every batch settled `done` on its first launch. The local pre-check of every reply passed: binding, claim coverage, candidate and digest match, and literal quotes. `merge-batches` accepted all ten.

## Result

119 claims: 105 SUPPORTED, 14 UNSUPPORTED, 0 CONTRADICTED, 0 UNREADABLE. Batch 1's whole-page census reported 3 omissions. The receipt builder refused:

```text
{"status": "material_omissions", "retryable": false, "detail": "verifier found omitted or unreviewed material claims"}
```

The builder checks coverage before it reaches the claims, so the 14 unsupported claims would refuse the receipt as well. A no-write diagnostic with the builder's own functions found nothing else that would refuse: `validate_judgments` passed on all 105 SUPPORTED judgments, and `verify_retained` rebuilt all 46 external sources from the retained captures. No receipt exists, so `check` has nothing to check.

### Unsupported claims by class

| Class | Claims (line) | Verifier's gap (summary) |
|---|---|---|
| A. The candidate is a raw AsciiDoc manual whose `include::` content was not captured | G06-007 (55), G06-012 (59), G06-016 (84), G06-043 (299), G06-044 (323), G06-100 (712) | `gitglossary.adoc` (384 characters) and `gitrevisions.adoc` (824) are only include stubs. `git-config.adoc` leaves out `config.adoc`, so `user.name` and `user.email` are missing. `git-log.adoc` leaves out `rev-list-description.adoc`, `rev-list-options.adoc` and `pretty-formats.adoc`: no newest-first order, default fields or `--oneline` format. `git-branch.adoc` alone does not say that `HEAD` usually points to the current branch. |
| B. Behavior or output that no candidate states | G06-006 (35), G06-028 (158), G06-029 (182), G06-035 (246), G06-082 (476), G06-092 (523), G06-094 (530) | Per claim, no candidate states: working offline; the long-format `git status` headings (`git-status.adoc` leaves that wording unspecified); first-commit output (`root-commit` label, change summary); the two-file `@@` hunk header and the removal-then-addition order (`diff-generate-patch.adoc` shows only combined-diff `@@@`); the init-plus-hosted-first-commit cause of unrelated histories; the "not a git repository" report; status instructions during a conflicted rebase. |
| C. Page wording beyond its source | G06-057 (388) | The page says "A plain pull's behavior depends on Git version and configuration." The pinned `git-pull.adoc` says that `git pull --ff-only` "is the default" and documents the `pull.rebase` and `pull.ff` settings. It does not mention version dependence. |

**Class A census.** 20 of the 46 external sources are raw `Documentation/*.adoc` files with unexpanded `include::` directives. The search used the regex `^include::` over each external source's retained text. These files fill 140 candidate slots across 85 claims: 71 SUPPORTED claims and all 14 negatives have at least one of them as a candidate. The recorded judgments actually cite one of these files for 63 SUPPORTED claims and 13 negatives. G06-035's judgment cites only `diff-generate-patch.adoc`, which has no `include::` directive. For the six class A claims the verifier named an uncaptured include as the gap. For classes B and C it named a statement that no candidate makes; whether an uncaptured include would supply it was not checked here.

### Omissions (batch 1 census)

| Line | Statement the verifier found unclaimed |
|---:|---|
| 72 | "The command manuals in Sources are pinned to Git 2.56." (repeated on lines 81, 182 and 469) |
| 100-102 | `git init --initial-branch=main` sets the initial branch name (also on lines 568 and 840) |
| 431 | The prediction reveal: of the three files, only `secret-keys.txt` shows as untracked, and an unstaged `.gitignore` may also appear |

## What the next fix round needs

- **Omissions.** Add the three statements to the claim inventory with candidates. The Git 2.56 statement needs a source that ties the pinned manual commit `a0189536` to Git 2.56. `--initial-branch` can cite `git-init.adoc`, already in the seed, once its includes are captured if needed. Line 431 can cite `gitignore.adoc`, also in the seed, with the lab proof. Reseed with this seed as parent and pass this verdict set as `--prior-verdicts`.
- **Class A.** Capture the included files at the same pinned commit and add them as candidates for the six claims. Examples: `glossary-content.adoc`, `revisions.adoc`, `config.adoc` (or its `user.*` section), `rev-list-description.adoc`, `rev-list-options.adoc` and `pretty-formats.adoc`. Rendered `git-scm.com/docs/<page>` captures would also work; two are already in the seed. Adding a candidate only to these claims keeps the other SUPPORTED claims carried.
- **Class B.** Per claim, add a candidate that states the behavior (for example a Pro Git chapter or a lab proof block that records the output), or reword the sentence to what the current candidates say.
- **Class C.** Reword G06-057 to what the pinned manual states (fast-forward only by default; `pull.rebase` and `pull.ff` change it), or add a source for the version dependence.
- A page edit makes every claim with the page's own blob among its candidates `source_changed`. Measure the footprint with `changed_context` before editing. Candidate-only repairs keep the page bytes, lab proof, editorial calls and smoke.

## Disposition

This round does no repair. Its negatives go to the lane driver (turn-kd-26). No LEAD ACCEPT request follows. No Daily Dojo pack follows either: ZTT 0.6 has none yet.
