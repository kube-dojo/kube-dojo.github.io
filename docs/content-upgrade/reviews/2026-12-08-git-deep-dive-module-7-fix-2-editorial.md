# Git Deep Dive 7 fix-2 editorial (#2278)

Independent whole-page editorial on the fix-2 repair, with the guidance editorial record. Not a review of record and not a source verdict. It judged the final lesson bytes (SHA-256 `97d4a9e535c9e79dff69cf482199e340268abc7c94599447e5351a2ea3b6c308`). The pinned head sits on a local side branch with the same page and seed (SHA-256 `44e6f077acc704606edb21a3c2e79ba3561892956e83746d46f7660c79b1dcc2`) and lab proof (SHA-256 `a80093d80bd1db394bcce48cb19403ab524efd5a4be4322e2c8f871867459b1f`) bytes as the pull request head. The calls did not spend the pull request's review-head budget. The reply raised no finding.

This is the second editorial call of this repair. The first passed the page before review round 1 with the same scores, all 16 guidance claims approved and no lesson finding; its one seed-only NIT (GDD7-079 bound to the Section 1 diagram) was fixed in the seed alone (commit `7b2e1c57bc4846c73875e2b0d81d12829c031054`). Review round 1's three fixes then changed the page (line 214, the decision diagram and the `ls-remote` row), so this second call judged the final bytes.

| Call | Task and run nonce | Pinned head | Page SHA-256 | Sealed reply SHA-256 | Outcome |
| --- | --- | --- | --- | --- | --- |
| 1 | `turn-kd-38-gdd7fix2-ed1`, `d98064e33502427fbbfd0d7c631b27b9` | `b9235dccac3fb47a18565a63db17bbc74314af44` | `45a3a70fa74b2a3b3919f50cb514d2ed7633ab40fee5eb50190af710725ed233` | `0d10bfe404e2025a23dd6931c7d06740130012c27f43e3f0b876863be324093d` | `PASS` (seed-only NIT, fixed) |
| 2 | `turn-kd-38-gdd7fix2-ed2`, `7260fc5558d841dea69e2bc6576dad9c` | `77348f2b1bca85f5f4849262e4e1a5753d24ab60` | `97d4a9e535c9e79dff69cf482199e340268abc7c94599447e5351a2ea3b6c308` | `c7e22ea278234ead60f4a9d0a4ef43ea9653a32c0d94157471404c414505ceb3` | `PASS` |

The prompt also asked for contingent decisions on the four factual claims that share a line with a `**Lesson advice.**` label (GDD7-050, GDD7-060, GDD7-094 and GDD7-099), in case the verifier classifies one of them as advice. The reply approves all four contingently. The guidance record lists only the 16 guidance claims, which is the advice set the fix-round-1 verifier recorded.

[Guidance record](2026-12-08-git-deep-dive-module-7-fix-2-guidance-editorial.json) · [Repair record](2026-12-08-git-deep-dive-module-7-fix-2-repair.md)

## Editorial

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google family, native AGY, high effort, read-only) |
| Task | `turn-kd-38-gdd7fix2-ed2`, run nonce `7260fc5558d841dea69e2bc6576dad9c` |
| Pinned head | `77348f2b1bca85f5f4849262e4e1a5753d24ab60` on `turn-kd-38-gdd7fix2-ed2` |
| Lesson SHA-256 | `97d4a9e535c9e79dff69cf482199e340268abc7c94599447e5351a2ea3b6c308` |
| Finished | 2026-12-08T23:59Z |
| Sealed reply SHA-256 | `c7e22ea278234ead60f4a9d0a4ef43ea9653a32c0d94157471404c414505ceb3` |
| Outcome | `PASS`; D1-D8 5, 4, 5, 4, 5, 5, 4, 4 (36/40); L1-L5 4, 4, 5, 4, 5 (22/25); all 16 guidance claims approved; four labelled-line factual claims approved contingently; no finding |

The reply is verbatim. It names `agents_extensions/claude/rules/module-quality.md` because the pinned checkout has no deployed `.claude/rules/` copy.

<details>
<summary>Verbatim reply of turn-kd-38-gdd7fix2-ed2</summary>

VERDICT: PASS

Verified at pinned head `77348f2b1bca85f5f4849262e4e1a5753d24ab60` (`2026-12-08T23:57:38Z`, clean branch `agy/turn-kd-38-gdd7fix2-ed2`): `src/content/docs/prerequisites/git-deep-dive/module-7-remotes-prs.md` (700 lines, computed SHA-256 `97d4a9e535c9e79dff69cf482199e340268abc7c94599447e5351a2ea3b6c308`), `docs/citation-seeds/prerequisites-git-deep-dive-module-7-remotes-prs.json` (SHA-256 `44e6f077acc704606edb21a3c2e79ba3561892956e83746d46f7660c79b1dcc2`, matching `page_sha256`, 159 claims including 16 `author_guidance` claims `GDD7-G01`–`GDD7-G16`, 68 captured sources, 0 substring mismatches, 0 missing source refs, and `GDD7-079` now bound to lines 289–307), `scripts/labs/proofs/gdd-7-remotes-prs.json` (SHA-256 `a80093d80bd1db394bcce48cb19403ab524efd5a4be4322e2c8f871867459b1f`, bound via `.venv/bin/python scripts/labs/lab_proof.py check` to the lesson SHA-256 and all 10 required Bash blocks), `docs/quality-rubric.md`, `docs/review-contract.md`, `agents_extensions/claude/rules/module-quality.md`, `docs/content-upgrade/reviews/2026-12-08-git-deep-dive-module-7-fix-2-editorial.md`, `docs/content-upgrade/reviews/2026-12-08-git-deep-dive-module-7-fix-round-1-record.md`, and both `git diff 2e4bb7ebda8808101849d7c5f1cede05998bebaf..HEAD` and `git diff b9235dccac3fb47a18565a63db17bbc74314af44..HEAD` on the lesson. Every changed line—including review round 1's three fixes at line 214 (F1: `git fetch --prune origin` + stop-on-failure `git rev-parse --verify`), lines 289–307 (F2: `D --> J` in the Decision Framework diagram), and line 311 (F3: `with their IDs` in the `git ls-remote origin` row)—aligns accurately with the captured Git 2.56.1 manuals/source and GitHub Docs without contradiction or overstatement, and no cut removed teaching needed by the five learning outcomes, the six-question Quiz, or Tasks 1–5. Executing `.venv/bin/python scripts/labs/lab_proof.py run scripts/labs/proofs/gdd-7-remotes-prs.json` in a fresh temporary directory passed 10/10 required blocks and 88/88 statements (exit 0, 1s, clean teardown) in one runnable Bash session.

## Score Tables

### Module Scores (D1–D8)

Floors: every D >= 4 and sum >= 33/40. Citation Gate: PASS.

| Dimension | Score | Reason |
| --- | --- | --- |
| D1 Learning Outcomes | 5/5 | Five measurable Bloom's L3–L5 outcomes are taught across Sections 1–6, practised in Tasks 1–5, and assessed in the Quiz, Success Criteria, and Transfer Challenge with no coverage lost to the repair cuts. |
| D2 Scaffolding & Structure | 4/5 | Sections build smoothly from remote-tracking refs through fetch/pull integration, fork sync, explicit lease replacement and pruned-fetch recovery, atomic/squash commits, and Conventional/SSH signing, and the Decision Framework now always fetches an existing remote branch and connects `--ff-only` cleanly to `Open or update the pull request` (`D --> J`). |
| D3 Active Learning | 5/5 | Four in-body `Pause and predict` prompts, in-lab prediction checks (Tasks 1, 3, and 5), five goal-first lab tasks with collapsed hints/solutions/checks, six reasoning-focused Quiz questions, and an open-ended Transfer Challenge sustain active reasoning throughout. |
| D4 Real-World Connection | 4/5 | Concrete collaboration failure modes (stale tracking refs, diverged vs. ahead-only fork `main`, moved or deleted remote refs behind `stale info`, background-fetch lease races, unsigned cherry-picks, and squash-merge history loss) are accurately bounded to Git 2.56.1 and GitHub Docs. |
| D5 Assessment Alignment | 5/5 | Every outcome maps directly to non-overlapping Quiz questions, a verified runnable lab (10/10 blocks, 88/88 statements), and explanatory answers; Question 1 remains unambiguous after dropping the unsourced clause. |
| D6 Cognitive Load Management | 5/5 | Well-chunked 700-line layout with four integrated-label Mermaid diagrams, crisp comparison/decision/mistakes tables (including accurate `git ls-remote` ID wording and explicit `git range-diff <base> <old-tip> <new-tip>` operands), and concise prose with no bloat or abrupt transitions. |
| D7 Engagement & Motivation | 4/5 | Direct, authoritative prose anchored by a labelled forced-push scenario keeps engagement grounded in technical precision and practical utility without filler or gimmicks. |
| D8 Practitioner Depth (`[MEDIUM]`) | 4/5 | Explains mechanisms and tradeoffs before commands across fully qualified push refspecs, pull integration modes, explicit `<expect>` leases vs. `--force-if-includes`, `git fetch --prune origin` + `git rev-parse --verify` stop-on-delete recovery, `git reset -N`, `git range-diff`, `git merge --squash` ancestry, and SSH `allowedSignersFile` verification. |
| **Sum** | **36/40** | **PASS** (every D >= 4; sum >= 33/40). |

### Lab Scores (L1–L5)

Floors: every L >= 4 and sum >= 21/25.

| Dimension | Score | Reason |
| --- | --- | --- |
| L1 Scenario-Based Design | 4/5 | Realistic five-repository local fork-and-pull workflow with goal-first tasks in an isolated `mktemp -d` session that clears inherited repo-local Git variables and requires no network access. |
| L2 Progressive Difficulty | 4/5 | Smooth ramp from stale-ref diagnosis and fast-forward fork sync to SSH-signed atomic commits, refused-lease recovery, maintainer squash-merge, whole-tree cleanup verification, and an open-ended Transfer Challenge. |
| L3 Understanding Over Memorization | 5/5 | Learners predict stale-ref divergence, `stale info` refusal, and `git branch -d` refusal, verify tree equivalence (`git diff --quiet`) and signature trust (`G` vs. `N`), and explain each mechanism. |
| L4 Hint & Feedback Quality | 4/5 | Each task cleanly separates goal, self-contained hint (explicit Git commands and config keys at lines 446, 485, 550, and 619 instead of section pointers), collapsed solution, and explanatory check. |
| L5 Transfer Potential | 5/5 | The Transfer Challenge synthesizes background-fetch lease hazards, pre-rebase `HEAD.."$expected"` inspection, teammate-commit integration, explicit `<refname>:<expect>` lease syntax, and GitHub branch protection defaults. |
| **Sum** | **22/25** | **PASS** (every L >= 4; sum >= 21/25). |

## New Findings

none

All changed lines in `src/content/docs/prerequisites/git-deep-dive/module-7-remotes-prs.md` (lines 214, 229, 289–307, 311, 313, 316, 339, 446, 485, 550, and 619) match their captured Git 2.56.1 manuals/source and GitHub Docs (`fetch-options.adoc`, `git-rev-parse.adoc`, `git-push.adoc`, `git-fetch.adoc`, `revisions.adoc`, `git-add.adoc`, `git-ls-remote.adoc`, `merge-options.adoc`, `git-merge.adoc`, `builtin/merge.c`, `git-range-diff.adoc`, `git-status.adoc`, `remote.c`, `git-log.adoc`, `config/gpg.adoc`, `config/user.adoc`, `git-commit.adoc`, `pretty-formats.adoc`, `git-config.adoc`, `git-diff.adoc`, `diff-options.adoc`, `syncing-a-fork`, `about-pull-requests`, and `Git-Branching-Remote-Branches`) without contradiction or overstatement. The prior editorial's seed-only NIT on `GDD7-079` is also resolved in `docs/citation-seeds/prerequisites-git-deep-dive-module-7-remotes-prs.json`.

## Guidance Editorial Record

All 16 `author_guidance` claims (`GDD7-G01` through `GDD7-G16`) are sound, safe, and properly scoped for a `[MEDIUM]` Git lesson—including the F1-updated `GDD7-G04` (line 214), which safely prunes deleted remote-tracking refs with `git fetch --prune origin` and stops if `git rev-parse --verify` fails rather than retrying against a stale tip, and the narrowed `GDD7-G05` (line 229). All four factual claims sharing a line with a `**Lesson advice.**` label (`GDD7-050` at line 180, `GDD7-060` at line 214, `GDD7-094` at line 355, and `GDD7-099` at line 376) are accurate, safe, and well-scoped if classified as advice.

```json
{
  "approved_claim_ids": [
    "GDD7-G01",
    "GDD7-G02",
    "GDD7-G03",
    "GDD7-G04",
    "GDD7-G05",
    "GDD7-G06",
    "GDD7-G07",
    "GDD7-G08",
    "GDD7-G09",
    "GDD7-G10",
    "GDD7-G11",
    "GDD7-G12",
    "GDD7-G13",
    "GDD7-G14",
    "GDD7-G15",
    "GDD7-G16"
  ],
  "rejected": {},
  "contingent_approved": [
    "GDD7-050",
    "GDD7-060",
    "GDD7-094",
    "GDD7-099"
  ]
}
```

</details>
