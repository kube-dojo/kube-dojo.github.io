# Git Deep Dive 7 fix-2 editorial (#2278)

Independent whole-page editorial on the fix-2 repair, with the guidance editorial record. Not a review of record and not a source verdict. It judged the final lesson bytes (SHA-256 `45a3a70fa74b2a3b3919f50cb514d2ed7633ab40fee5eb50190af710725ed233`). The pinned head sits on a local side branch with the same page and lab proof (SHA-256 `1d5ae01c15170334f11f28d967ef86c4f10e4152b6f0793367f1cb8a75d250ca`) bytes as the pull request head. The call did not spend the pull request's review-head budget.

The reply raised no finding on the lesson bytes. It raised one seed-only NIT: the reseed at the pinned head bound GDD7-079 to the Section 1 diagram (lines 36-59) instead of the edited Decision Framework diagram (lines 289-306). The pull request head fixes that in the seed alone (commit `7b2e1c57bc4846c73875e2b0d81d12829c031054`), so the page bytes the editorial judged are unchanged and the editorial still binds them.

The prompt also asked for contingent decisions on the four factual claims that share a line with a `**Lesson advice.**` label (GDD7-050, GDD7-060, GDD7-094 and GDD7-099), in case the verifier classifies one of them as advice. The reply approves all four contingently. The guidance record lists only the 16 guidance claims, which is the advice set the fix-round-1 verifier recorded.

[Guidance record](2026-12-08-git-deep-dive-module-7-fix-2-guidance-editorial.json) · [Repair record](2026-12-08-git-deep-dive-module-7-fix-2-repair.md)

## Editorial

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google family, native AGY, high effort, read-only) |
| Task | `turn-kd-38-gdd7fix2-ed1`, run nonce `d98064e33502427fbbfd0d7c631b27b9` |
| Pinned head | `b9235dccac3fb47a18565a63db17bbc74314af44` on `turn-kd-38-gdd7fix2-ed1` |
| Lesson SHA-256 | `45a3a70fa74b2a3b3919f50cb514d2ed7633ab40fee5eb50190af710725ed233` |
| Finished | 2026-12-08T23:40Z |
| Sealed reply SHA-256 | `0d10bfe404e2025a23dd6931c7d06740130012c27f43e3f0b876863be324093d` |
| Outcome | `PASS`; D1-D8 5, 4, 5, 4, 5, 5, 4, 4 (36/40); L1-L5 4, 4, 5, 4, 5 (22/25); all 16 guidance claims approved; four labelled-line factual claims approved contingently; no lesson finding; one seed-only NIT, fixed |

The reply is verbatim. It names `agents_extensions/claude/rules/module-quality.md` because the pinned checkout has no deployed `.claude/rules/` copy.

<details>
<summary>Verbatim reply of turn-kd-38-gdd7fix2-ed1</summary>

VERDICT: PASS

Verified at pinned head `b9235dccac3fb47a18565a63db17bbc74314af44` (`2026-12-08T23:39:50Z`, clean branch `agy/turn-kd-38-gdd7fix2-ed1`): `src/content/docs/prerequisites/git-deep-dive/module-7-remotes-prs.md` (699 lines, computed SHA-256 `45a3a70fa74b2a3b3919f50cb514d2ed7633ab40fee5eb50190af710725ed233`), `docs/citation-seeds/prerequisites-git-deep-dive-module-7-remotes-prs.json` (SHA-256 `12ff5511a585c4f2f9f8174e46916c51e885f4634119dd20d68aea4dbfb6cd46`, matching `page_sha256`, 159 claims, 16 `author_guidance` claims `GDD7-G01`–`GDD7-G16`, 68 captured sources, 0 exact-substring mismatches, 0 missing source refs), `scripts/labs/proofs/gdd-7-remotes-prs.json` (SHA-256 `1d5ae01c15170334f11f28d967ef86c4f10e4152b6f0793367f1cb8a75d250ca`, bound to the lesson SHA-256 and all 10 Bash blocks via `.venv/bin/python scripts/labs/lab_proof.py check`), `docs/quality-rubric.md`, `docs/review-contract.md`, `agents_extensions/claude/rules/module-quality.md`, `docs/content-upgrade/reviews/2026-12-08-git-deep-dive-module-7-fix-1-final-editorial.md`, `docs/content-upgrade/reviews/2026-12-08-git-deep-dive-module-7-fix-round-1-record.md`, and `git diff origin/main..HEAD -- src/content/docs/prerequisites/git-deep-dive/module-7-remotes-prs.md`. Every changed line in the lesson (lines 214, 229, 289–306, 310, 312, 315, 338, 445, 484, 549, and 618) matches its captured Git 2.56.1 manuals/source and GitHub Docs without contradiction or overstatement, and no cut removed teaching needed by the five learning outcomes, the six-question Quiz, or Tasks 1–5. Executing `.venv/bin/python scripts/labs/lab_proof.py run scripts/labs/proofs/gdd-7-remotes-prs.json` in a fresh temporary directory passed 10/10 required blocks and 88/88 statements (exit 0, 1s, clean teardown) in one runnable Bash session. The lesson bytes have zero findings; one seed-only NIT is recorded below because `GDD7-079` in the reseeded JSON duplicates lines 36–59 instead of capturing the updated Decision Framework diagram at lines 289–306.

## Score Tables

### Module Scores (D1–D8)

Floors: every D >= 4 and sum >= 33/40. Citation Gate: PASS.

| Dimension | Score | Reason |
| --- | --- | --- |
| D1 Learning Outcomes | 5/5 | Five measurable Bloom's L3–L5 outcomes are taught in Sections 1–6, practised across Tasks 1–5, and assessed in the Quiz, Success Criteria, and Transfer Challenge; none of the fix-2 cuts removed outcome coverage. |
| D2 Scaffolding & Structure | 4/5 | Sections build smoothly from remote-tracking refs through fetch/pull integration, fork sync, explicit leases, atomic/squash commits, and Conventional/SSH signing, and the updated Decision Framework diagram always fetches an existing remote branch and ends cleanly at `--ff-only` when there are no local commits. |
| D3 Active Learning | 5/5 | Four in-body Pause-and-predict prompts, two in-lab prediction checks, five goal-first lab tasks with collapsed hints/solutions/checks, six analytical Quiz questions, and a Transfer Challenge keep learners actively reasoning throughout. |
| D4 Real-World Connection | 4/5 | Practical collaboration failure modes (stale tracking refs, diverged vs. ahead-only fork `main`, moved or deleted remote refs behind `stale info`, background-fetch lease races, unsigned cherry-picks, and squash-merge history loss) are accurately bounded to Git 2.56.1 and GitHub Docs. |
| D5 Assessment Alignment | 5/5 | Every stated outcome maps directly to non-overlapping Quiz questions, a verified runnable lab (10/10 blocks, 88/88 statements), and explanatory answers; Question 1 remains unambiguous after removing the unsourced clause. |
| D6 Cognitive Load Management | 5/5 | Clear chunking across 699 lines, four purposeful Mermaid diagrams with integrated labels, concise comparison/decision/mistakes tables (now showing explicit `git range-diff <base> <old-tip> <new-tip>` operands), and focused prose with no bloat or abrupt transitions. |
| D7 Engagement & Motivation | 4/5 | Concise, authoritative prose anchored by a labelled forced-push scenario sustains engagement through precision and practical relevance without filler or gimmicks. |
| D8 Practitioner Depth (`[MEDIUM]`) | 4/5 | Explains mechanisms and tradeoffs before commands across fully qualified push refspecs (`refs/heads/...`), pull integration options, explicit `<expect>` leases vs. `--force-if-includes`, `git reset -N`, `git range-diff`, `git merge --squash` ancestry, and SSH `allowedSignersFile` verification. |
| **Sum** | **36/40** | **PASS** (every D >= 4; sum >= 33/40). |

### Lab Scores (L1–L5)

Floors: every L >= 4 and sum >= 21/25.

| Dimension | Score | Reason |
| --- | --- | --- |
| L1 Scenario-Based Design | 4/5 | Realistic five-repository local fork-and-pull workflow with goal-first tasks in an isolated `mktemp -d` session that clears inherited repo-local Git variables and needs no network access. |
| L2 Progressive Difficulty | 4/5 | Smooth ramp from stale-ref diagnosis and fast-forward fork sync to SSH-signed atomic commits, refused-lease recovery, maintainer squash-merge, whole-tree cleanup verification, and an open-ended Transfer Challenge. |
| L3 Understanding Over Memorization | 5/5 | Learners predict stale-ref divergence, `stale info` lease refusal, and `git branch -d` refusal, verify tree equivalence (`git diff --quiet`) and signature trust (`G` vs. `N`), and explain each mechanism. |
| L4 Hint & Feedback Quality | 4/5 | Each task cleanly separates its goal, self-contained hint (improved by replacing section cross-references on lines 445, 484, 549, and 618 with concrete Git commands and config keys), collapsed solution, and explanatory check. |
| L5 Transfer Potential | 5/5 | The Transfer Challenge synthesizes background-fetch lease hazards, pre-rebase `HEAD.."$expected"` inspection, teammate-commit integration, explicit `<refname>:<expect>` lease syntax, and GitHub branch protection defaults. |
| **Sum** | **22/25** | **PASS** (every L >= 4; sum >= 21/25). |

## New Findings

- **Lesson bytes (`src/content/docs/prerequisites/git-deep-dive/module-7-remotes-prs.md`)**: none. All six repair areas (lines 214, 229, 289–306, 310, 312, 315, 338, 445, 484, 549, 618) align accurately with the captured Git 2.56.1 manuals/source and GitHub Docs (`git-push.adoc`, `git-fetch.adoc`, `revisions.adoc`, `git-add.adoc`, `git-ls-remote.adoc`, `merge-options.adoc`, `git-merge.adoc`, `git-range-diff.adoc`, `git-status.adoc`, `git-log.adoc`, `config/gpg.adoc`, `config/user.adoc`, `git-commit.adoc`, `pretty-formats.adoc`, `git-config.adoc`, `diff-options.adoc`, `syncing-a-fork`, `about-pull-requests`), and no cut removed teaching needed by the outcomes, quiz, or exercise.
- **NIT (seed-only; lesson bytes unaffected) — `docs/citation-seeds/prerequisites-git-deep-dive-module-7-remotes-prs.json`, `GDD7-079` (lines 36–59 vs. lesson lines 289–306)**: In commit `b9235dcca`, `GDD7-079`'s `claim_text`, `line_start` (36), and `line_end` (59) were overwritten with the Section 1 Mermaid diagram (an exact duplicate of `GDD7-020`) while retaining the Decision Framework's eight `candidate_source_refs`, leaving the updated Decision Framework diagram at lesson lines 289–306 absent from the seed. The diagram itself at lines 289–306 is technically sound and matches those eight captured sources, so this does not block editorial approval of the lesson bytes (`45a3a70fa74b2a3b3919f50cb514d2ed7633ab40fee5eb50190af710725ed233`), but `GDD7-079` should be re-bound to lines 289–306 in the seed before running fix-round-2 source verification so the changed-context census does not fail on an omission.

## Guidance Editorial Record

All 16 `author_guidance` claims (`GDD7-G01` through `GDD7-G16`) are sound, safe, and appropriately scoped for a `[MEDIUM]` Git lesson, including the narrowed `GDD7-G04` (line 214, cleanly recovering from a refused lease without the flawed `ls-remote` suffix pattern or an unconditional retry loop) and `GDD7-G05` (line 229, concise atomic-commit staging guidance). All four factual claims that share a line with a `**Lesson advice.**` label (`GDD7-050` at line 180, `GDD7-060` at line 214, `GDD7-094` at line 354, and `GDD7-099` at line 375) are also accurate, safe, and well-scoped if classified as advice.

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
