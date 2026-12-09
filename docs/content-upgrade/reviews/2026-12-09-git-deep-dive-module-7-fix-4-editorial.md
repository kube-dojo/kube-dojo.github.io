# Git Deep Dive 7 fix-4 editorial (#2278)

Independent whole-page editorial on the fix-4 repair, with the guidance editorial record. Not a review of record and not a source verdict. The second call judged the final lesson bytes (SHA-256 `ef39403cc3546210d69fce9c75bdb16a99d4bd149bef6b6c98f321826ff2d909`), seed (SHA-256 `b7ea870d6e41e7d4248acad9deb13924c72833d8b8cb5a4f0cdddd2288b5f096`) and lab proof (SHA-256 `97c096cb1bdd197e51f691e95dcad87dc7987ce2f93032b0fa557ba71cbc4857`), the same bytes as the pull request head. Both calls were pinned to unpublished side branches and did not spend the pull request's review-head budget. Neither reply raised a finding.

The first call passed the page before review round 1 with the same scores and all 16 guidance claims approved. Review round 1 then changed the decision diagram (both paths that replace the saved tip now pass "Agree with collaborators before replacing the saved tip"), so the second call judged the final bytes.

| Call | Task and run nonce | Pinned head | Page SHA-256 | Sealed reply SHA-256 | Outcome |
| --- | --- | --- | --- | --- | --- |
| 1 | `turn-kd-38-gdd7fix4-ed1`, `9f20cb9bcda5423c88c4190bd3aeac37` | `000d773220e4fee43e25b63fe4fe48f921e82fef` | `e055b3947ce23494b273f55d96abdce40aae2c0193558dea0d0394010b885577` | `c486b4f1ce393f5bf0670d3ccd5abd7bfef9695cdb8c77c0d90911df1ed63585` | `PASS` |
| 2 | `turn-kd-38-gdd7fix4-ed2`, `25df47ffca25407abb9776d964f57e55` | `ccf3c8bac2a45a3c66fb87dba5fb6d7e381a34de` | `ef39403cc3546210d69fce9c75bdb16a99d4bd149bef6b6c98f321826ff2d909` | `2e7eb5b18be46e6fdf6ab512f8075facc0b7412a7646ac2051a18c20ea168f8c` | `PASS` |

The prompts also asked for contingent decisions on the four factual claims that share a line with a `**Lesson advice.**` label (GDD7-050, GDD7-060, GDD7-094 and GDD7-099), in case the verifier classifies one of them as advice. Both replies approve all four contingently. The guidance record lists only the 16 guidance claims, which is the advice set the fix-round-3 verifier recorded.

[Guidance record](2026-12-09-git-deep-dive-module-7-fix-4-guidance-editorial.json) · [Repair record](2026-12-09-git-deep-dive-module-7-fix-4-repair.md)

## Editorial

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google family, native AGY, high effort, read-only) |
| Task | `turn-kd-38-gdd7fix4-ed2`, run nonce `25df47ffca25407abb9776d964f57e55` |
| Pinned head | `ccf3c8bac2a45a3c66fb87dba5fb6d7e381a34de` on `turn-kd-38-gdd7fix4-ed2` |
| Lesson SHA-256 | `ef39403cc3546210d69fce9c75bdb16a99d4bd149bef6b6c98f321826ff2d909` |
| Finished | 2026-12-09T06:33Z |
| Sealed reply SHA-256 | `2e7eb5b18be46e6fdf6ab512f8075facc0b7412a7646ac2051a18c20ea168f8c` |
| Outcome | `PASS`; D1-D8 5, 4, 5, 4, 5, 5, 4, 4 (36/40); L1-L5 4, 4, 5, 4, 5 (22/25); all 16 guidance claims approved; four labelled-line factual claims approved contingently; no finding |

The reply is verbatim. It names `agents_extensions/claude/rules/module-quality.md` because the pinned checkout has no deployed `.claude/rules/` copy.

<details>
<summary>Verbatim reply of turn-kd-38-gdd7fix4-ed2</summary>

VERDICT: PASS

Verified at pinned head `ccf3c8bac2a45a3c66fb87dba5fb6d7e381a34de` (`2026-12-09T06:31:17Z`, clean branch `agy/turn-kd-38-gdd7fix4-ed2`): `src/content/docs/prerequisites/git-deep-dive/module-7-remotes-prs.md` (698 lines; computed SHA-256 `ef39403cc3546210d69fce9c75bdb16a99d4bd149bef6b6c98f321826ff2d909`), `docs/citation-seeds/prerequisites-git-deep-dive-module-7-remotes-prs.json` (SHA-256 `b7ea870d6e41e7d4248acad9deb13924c72833d8b8cb5a4f0cdddd2288b5f096`, `page_sha256` matches lesson, 159 claims including 16 `author_guidance` claims `GDD7-G01`–`GDD7-G16`, 70 captured sources, 0 span mismatches, 0 missing source refs), `scripts/labs/proofs/gdd-7-remotes-prs.json` (SHA-256 `97c096cb1bdd197e51f691e95dcad87dc7987ce2f93032b0fa557ba71cbc4857`, bound to the lesson SHA-256 and all 10 Bash blocks via `.venv/bin/python scripts/labs/lab_proof.py check scripts/labs/proofs/gdd-7-remotes-prs.json`), `docs/quality-rubric.md`, `docs/review-contract.md`, `agents_extensions/claude/rules/module-quality.md`, `docs/content-upgrade/reviews/2026-12-09-git-deep-dive-module-7-fix-round-3-record.md`, `docs/content-upgrade/reviews/2026-12-09-git-deep-dive-module-7-fix-4-repair.md`, `docs/content-upgrade/reviews/2026-12-09-git-deep-dive-module-7-fix-4-editorial.md`, and the diffs `f1ec349d481adff4cab66354c6a80e6390546e57..HEAD` and `000d773220e4fee43e25b63fe4fe48f921e82fef..HEAD` on the lesson. Running `.venv/bin/python scripts/labs/lab_proof.py run scripts/labs/proofs/gdd-7-remotes-prs.json` in a clean temporary directory passed 10/10 required blocks and 86/86 statements (exit 0, 1s, clean teardown).

## Score Tables

### Module Scores (D1–D8)

Floors: every D >= 4 and sum >= 33/40. Citation Gate: PASS.

| Dimension | Score | Reason |
| --- | --- | --- |
| D1 Learning Outcomes | 5/5 | Five measurable Bloom's L3–L5 outcomes stay explicitly taught across Sections 1–6, practised in Tasks 1–5, and assessed in Quiz Q1–Q6, Success Criteria, and the Transfer Challenge. |
| D2 Scaffolding & Structure | 4/5 | Clear progression from remote-tracking refs through integration, fork sync, explicit lease pushes, atomic/squash commits, and signing, with the Decision Framework routing both tip-replacing paths through collaborator agreement before the lease push. |
| D3 Active Learning | 5/5 | Four in-body `Pause and predict` prompts, in-lab predictions in Tasks 1, 3, and 5, five goal-first exercise tasks with collapsed hints/solutions/checks, six reasoning Quiz questions, and a Transfer Challenge keep learners active throughout. |
| D4 Real-World Connection | 4/5 | Grounded in concrete collaboration failure modes (stale tracking refs, diverged vs. ahead-only fork `main`, background-fetch lease races, collaborator coordination before replacing a saved tip, unsigned cherry-picks, and post-squash `-d` refusal) bounded to Git 2.56.1 and GitHub Docs. |
| D5 Assessment Alignment | 5/5 | Every outcome maps to non-overlapping analytical/evaluative Quiz questions and a verified runnable lab (10/10 blocks, 86/86 statements), with explanatory `<details>` feedback and aligned Success Criteria. |
| D6 Cognitive Load Management | 5/5 | Concise 698-line structure with four integrated-label Mermaid diagrams (the updated Decision Framework preserves line count via `M --> N --> H`), focused comparison/decision/mistakes tables, and clear prose free of bloat or abrupt jumps. |
| D7 Engagement & Motivation | 4/5 | Direct, authoritative, well-paced explanation anchored by an explicitly labelled hypothetical scenario without filler or gimmicks. |
| D8 Practitioner Depth (`[MEDIUM]`) | 4/5 | Explains mechanisms and tradeoffs before commands across fully qualified refspecs, pull integration modes, explicit `<expect>` leases vs. implicit leases and `--force-if-includes`, `git fetch --prune origin` recovery, collaborator agreement before tip replacement, `git reset -N`, `git range-diff`, guarded `git diff --quiet` cleanup, and SSH signing verification. |
| **Sum** | **36/40** | **PASS** (every D >= 4; sum >= 33/40). |

### Lab Scores (L1–L5)

Floors: every L >= 4 and sum >= 21/25.

| Dimension | Score | Reason |
| --- | --- | --- |
| L1 Scenario-Based Design | 4/5 | Realistic local multi-repository fork-and-pull workflow (`upstream.git`, `fork.git`, `maintainer`, `teammate`, `work`) with goal-first tasks in an isolated `mktemp -d` session requiring no network or hosting account. |
| L2 Progressive Difficulty | 4/5 | Smooth ramp from stale-ref diagnosis and fast-forward fork sync to SSH-signed atomic commits, refused-lease recovery, maintainer squash-merge, guarded post-squash cleanup, and an open-ended Transfer Challenge. |
| L3 Understanding Over Memorization | 5/5 | Learners predict stale-ref divergence, `stale info` refusal, and `git branch -d` refusal, verify file equivalence via `git diff --quiet main feat/web-tier` before `-D`, and interpret `G` vs. `N` signature status. |
| L4 Hint & Feedback Quality | 4/5 | Clean separation of goal, non-spoiler hint, collapsed solution, and explanatory result check; line 646 accurately states `feat/web-tier` has no upstream without overstating why. |
| L5 Transfer Potential | 5/5 | Transfer Challenge synthesizes background-fetch lease hazards, pre-rebase `HEAD.."$expected"` inspection, teammate-commit integration, explicit `<refname>:<expect>` lease pushes, and GitHub branch protection defaults. |
| **Sum** | **22/25** | **PASS** (every L >= 4; sum >= 21/25). |

## New Findings

none

Verification notes on the changed lines, diagram completeness, outcomes, and lab:
- **Decision Framework (lines 289–304; changed lines 298–303, `GDD7-079`):** Every changed line is accurate against the seed's captured Git 2.56.1 manuals. `git-push.adoc` documents that `--force-with-lease=<refname>:<expect>` protects `<refname>` by requiring its current value to match `<expect>`—described as a version "you've seen and are willing to overwrite"—while ordinary `git push` refuses non-fast-forward updates; `git-rebase.adoc` (`RECOVERING FROM UPSTREAM REBASE`) states that rebasing or otherwise rewriting a branch others have based work on forces downstream collaborators to manually fix their history. No captured source is contradicted or overstated.
- **Diagram completeness and tip-replacement paths:** The diagram still reads as a complete decision for synchronizing or publishing a branch, terminating every branch of every decision at a concrete action (`D` fast-forward sync when there are no local commits; `I` ordinary push on first push or non-rewritten update; `H` explicit lease push when replacing the saved tip). Every path that replaces the saved tip—both `L -->|Yes| M["Integrate their changes"] --> N` and `L -->|No| F --> G -->|Yes| N`—passes node `N` (`Agree with collaborators before replacing the saved tip`) before reaching `H` (`Push with an explicit lease for the saved tip`), which has no other incoming edge.
- **Task 5 result (line 646, `GDD7-133`):** Starting with `` `feat/web-tier` has no upstream, so `git branch -d` checks it against `HEAD`. `` matches `git-branch.adoc` (`-d` checks against the upstream branch, or `HEAD` if no upstream was set), `merge-options.adoc`, `diff-options.adoc`, and `git-ls-remote.adoc`, without overstating how the missing upstream arose.
- **Outcomes and lab continuity:** All five Learning Outcomes remain taught (Sections 1–6), practised (Tasks 1–5), and assessed (Quiz Q1–Q6, Success Criteria, Transfer Challenge). No Bash block changed, and all 10 lab blocks form one runnable session verified end to end (`lab_proof.py run`: 10/10 blocks, 86/86 statements, exit 0).

## Guidance Editorial Record

All 16 `author_guidance` claims (`GDD7-G01`–`GDD7-G16`) are sound, safe, and appropriately scoped for a `[MEDIUM]` Git lesson. The four factual claims sharing a line with a `**Lesson advice.**` label (`GDD7-050` line 180, `GDD7-060` line 214, `GDD7-094` line 352, and `GDD7-099` line 373) are accurate, safe, and well-scoped if classified as advice.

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
