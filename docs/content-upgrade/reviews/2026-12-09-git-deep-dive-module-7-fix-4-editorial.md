# Git Deep Dive 7 fix-4 editorial (#2278)

Independent whole-page editorial on the fix-4 repair, with the guidance editorial record. Not a review of record and not a source verdict. It judged the final lesson bytes (SHA-256 `e055b3947ce23494b273f55d96abdce40aae2c0193558dea0d0394010b885577`) and the final lab proof (SHA-256 `206c4613174c39ad7d1e23b1ae6b8768c3f9d2e9ab00b2841db793a5ed91d6c2`). The pinned head sits on an unpublished side branch with the same page, seed (SHA-256 `ba53ca29f7970adde09dadec65741b8d75084589b132caf62a89ff8aaac5c0de`) and proof bytes as the pull request head. The call did not spend the pull request's review-head budget. The reply raised no finding.

The prompt also asked for contingent decisions on the four factual claims that share a line with a `**Lesson advice.**` label (GDD7-050, GDD7-060, GDD7-094 and GDD7-099), in case the verifier classifies one of them as advice. The reply approves all four contingently. The guidance record lists only the 16 guidance claims, which is the advice set the fix-round-3 verifier recorded.

[Guidance record](2026-12-09-git-deep-dive-module-7-fix-4-guidance-editorial.json) · [Repair record](2026-12-09-git-deep-dive-module-7-fix-4-repair.md)

## Editorial

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google family, native AGY, high effort, read-only) |
| Task | `turn-kd-38-gdd7fix4-ed1`, run nonce `9f20cb9bcda5423c88c4190bd3aeac37` |
| Pinned head | `000d773220e4fee43e25b63fe4fe48f921e82fef` on `turn-kd-38-gdd7fix4-ed1` |
| Lesson SHA-256 | `e055b3947ce23494b273f55d96abdce40aae2c0193558dea0d0394010b885577` |
| Finished | 2026-12-09T06:16Z |
| Sealed reply SHA-256 | `c486b4f1ce393f5bf0670d3ccd5abd7bfef9695cdb8c77c0d90911df1ed63585` |
| Outcome | `PASS`; D1-D8 5, 4, 5, 4, 5, 5, 4, 4 (36/40); L1-L5 4, 4, 5, 4, 5 (22/25); all 16 guidance claims approved; four labelled-line factual claims approved contingently; no finding |

The reply is verbatim. It names `agents_extensions/claude/rules/module-quality.md` because the pinned checkout has no deployed `.claude/rules/` copy.

<details>
<summary>Verbatim reply of turn-kd-38-gdd7fix4-ed1</summary>

VERDICT: PASS

Verified at pinned head `000d773220e4fee43e25b63fe4fe48f921e82fef` (`2026-12-09T06:14:03Z`, clean branch `agy/turn-kd-38-gdd7fix4-ed1`): `src/content/docs/prerequisites/git-deep-dive/module-7-remotes-prs.md` (698 lines, computed SHA-256 `e055b3947ce23494b273f55d96abdce40aae2c0193558dea0d0394010b885577`), `docs/citation-seeds/prerequisites-git-deep-dive-module-7-remotes-prs.json` (SHA-256 `ba53ca29f7970adde09dadec65741b8d75084589b132caf62a89ff8aaac5c0de`, `page_sha256` matches the lesson, 159 claims including 16 `author_guidance` claims `GDD7-G01`–`GDD7-G16`, 70 captured sources, 0 span mismatches, 0 missing source refs), `scripts/labs/proofs/gdd-7-remotes-prs.json` (SHA-256 `206c4613174c39ad7d1e23b1ae6b8768c3f9d2e9ab00b2841db793a5ed91d6c2`, bound to the lesson SHA-256 and all 10 Bash blocks via `.venv/bin/python scripts/labs/lab_proof.py check scripts/labs/proofs/gdd-7-remotes-prs.json`), `docs/quality-rubric.md`, `docs/review-contract.md`, `agents_extensions/claude/rules/module-quality.md`, `docs/content-upgrade/reviews/2026-12-09-git-deep-dive-module-7-fix-3-editorial.md`, `docs/content-upgrade/reviews/2026-12-09-git-deep-dive-module-7-fix-round-3-record.md`, and `git diff f1ec349d481adff4cab66354c6a80e6390546e57..HEAD -- src/content/docs/prerequisites/git-deep-dive/module-7-remotes-prs.md scripts/labs/proofs/gdd-7-remotes-prs.json`. Running `.venv/bin/python scripts/labs/lab_proof.py run scripts/labs/proofs/gdd-7-remotes-prs.json` in a fresh temporary directory passed 10/10 required blocks and 86/86 statements (exit 0, 1s, clean teardown), including the new Block 7 verify 10 check (`git ls-tree --name-only 'HEAD~1' -- NOTES.md` empty) alongside verify 9 (`%(upstream)` empty on `refs/heads/feat/web-tier`).

## Score Tables

### Module Scores (D1–D8)

Floors: every D >= 4 and sum >= 33/40. Citation Gate: PASS.

| Dimension | Score | Reason |
| --- | --- | --- |
| D1 Learning Outcomes | 5/5 | All five measurable Bloom's L3–L5 outcomes stay taught across Sections 1–6, practised in Tasks 1–5, and assessed in Quiz Q1–Q6, Success Criteria, and the Transfer Challenge. |
| D2 Scaffolding & Structure | 4/5 | Coherent progression from remote-tracking refs through integration, fork sync, explicit lease pushes, atomic/squash commits, and signing; routing node `M` directly to the explicit lease push (`H`) aligns the Decision Framework cleanly with Task 3. |
| D3 Active Learning | 5/5 | Four in-body `Pause and predict` prompts, in-lab prediction checks (Tasks 1, 3, and 5), five goal-first lab tasks with collapsed hints/solutions/checks, six reasoning Quiz questions, and an open-ended Transfer Challenge sustain active engagement. |
| D4 Real-World Connection | 4/5 | Concrete collaboration failure modes (stale tracking refs, diverged vs. ahead-only fork `main`, moved/deleted remote refs behind `stale info`, background-fetch lease races, unsigned cherry-picks, and squash-merge ancestry loss) remain bounded to Git 2.56.1 and GitHub Docs. |
| D5 Assessment Alignment | 5/5 | Every outcome maps to non-overlapping Quiz questions, a verified runnable lab (10/10 blocks, 86/86 statements, plus the new `HEAD~1` `NOTES.md` check in Block 7), explanatory checks, and aligned Success Criteria. |
| D6 Cognitive Load Management | 5/5 | Crisp 698-line layout with four integrated-label Mermaid diagrams, focused comparison/decision/mistakes tables, and concise prose free of bloat or unexplained jumps. |
| D7 Engagement & Motivation | 4/5 | Clear, direct, authoritative prose anchored by an explicitly labelled hypothetical scenario without filler or gimmicks. |
| D8 Practitioner Depth (`[MEDIUM]`) | 4/5 | Explains mechanisms and tradeoffs before commands across fully qualified refspecs, pull integration modes, explicit `<expect>` leases vs. `--force-if-includes`, `git fetch --prune origin` recovery, `git reset -N`, `git range-diff`, guarded `git diff --quiet` post-squash cleanup, and SSH signing verification. |
| **Sum** | **36/40** | **PASS** (every D >= 4; sum >= 33/40). |

### Lab Scores (L1–L5)

Floors: every L >= 4 and sum >= 21/25.

| Dimension | Score | Reason |
| --- | --- | --- |
| L1 Scenario-Based Design | 4/5 | Realistic multi-repository local fork-and-pull workflow with goal-first tasks in an isolated `mktemp -d` session that clears inherited repo-local Git env vars and needs no network access. |
| L2 Progressive Difficulty | 4/5 | Smooth progression from stale-ref diagnosis and fast-forward fork sync to SSH-signed atomic commits, refused-lease recovery, maintainer squash-merge, guarded post-squash cleanup, and an open-ended Transfer Challenge. |
| L3 Understanding Over Memorization | 5/5 | Learners predict stale-ref divergence, `stale info` refusal, and `git branch -d` refusal, verify file equivalence via `if git diff --quiet main feat/web-tier; then ... fi` before `-D`, and distinguish `G` vs. `N` signature trust. |
| L4 Hint & Feedback Quality | 4/5 | Each task separates goal, self-contained hint, collapsed solution, and explanatory result check; line 646 cleanly states `feat/web-tier` has no upstream without overstating why. |
| L5 Transfer Potential | 5/5 | Transfer Challenge synthesizes background-fetch lease hazards, pre-rebase `HEAD.."$expected"` inspection, teammate-commit integration, explicit `<refname>:<expect>` lease pushes, and GitHub branch protection defaults. |
| **Sum** | **22/25** | **PASS** (every L >= 4; sum >= 21/25). |

## New Findings

none

Verification of changed lines, coverage, and diagram completeness:
- **Lines 298–303 (`GDD7-079`, Decision Framework):** Changing node `M` to `Integrate their changes` and routing `M --> H` (`Push with an explicit lease for the saved tip`) aligns with `git-push.adoc` (`--force-with-lease=<refname>:<expect>` requires the remote ref to equal `<expect>` and succeeds whether the update is non-fast-forward after a cherry-pick/rewrite or fast-forward after a merge/rebase, while refusing if the remote moved again). This fixes both fix-round-3 defects without contradiction or overstatement. Every path in the diagram remains a complete decision for synchronizing or publishing a branch (`D` fast-forward sync when there are no local commits; `H` explicit lease push after integrating missing saved-tip changes or rewriting a pushed branch; `I` ordinary push on first push or non-rewritten update). No required teaching was lost: coordinating before replacing a pushed tip remains in Section 4 (line 208) and the Transfer Challenge (line 665), and Task 3 / Quiz Q3 practise `M --> H` directly.
- **Line 646 (`GDD7-133` in the current seed; `GDD7-160` in fix round 3, Task 5 result):** Changing the opening clause to `` `feat/web-tier` has no upstream, so `git branch -d` checks it against `HEAD`. `` matches `git-branch.adoc` (`-d` checks against the upstream branch, or `HEAD` if no upstream was set), `builtin/branch.c`, `merge-options.adoc`, `diff-options.adoc`, `git-ls-remote.adoc`, and Block 7 verify 9 (`%(upstream)` empty). Removing the `-u` causal clause drops no teaching required by Outcomes 1–5, Quiz Q1–Q6, or Tasks 1–5; Section 5 (line 245) and Common Mistakes (line 331) retain the full no-upstream `-d` explanation.
- **Outcomes & lab continuity:** All five outcomes remain taught (Sections 1–6), practised (Tasks 1–5), and assessed (Quiz Q1–Q6, Success Criteria, Transfer Challenge). No Bash block changed, and all 10 lab blocks run as one clean session (`lab_proof.py run` exit 0, 86/86 statements).

## Guidance Editorial Record

All 16 `author_guidance` claims (`GDD7-G01`–`GDD7-G16`) are sound, safe, and appropriately scoped for a `[MEDIUM]` Git lesson. All four factual claims sharing a line with a `**Lesson advice.**` label (`GDD7-050` line 180, `GDD7-060` line 214, `GDD7-094` line 352, and `GDD7-099` line 373) are accurate, safe, and well-scoped if classified as advice.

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
