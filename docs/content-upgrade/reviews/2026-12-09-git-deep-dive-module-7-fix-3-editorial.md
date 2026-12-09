# Git Deep Dive 7 fix-3 editorial (#2278)

Independent whole-page editorial on the fix-3 repair, with the guidance editorial record. Not a review of record and not a source verdict. It judged the final lesson bytes (SHA-256 `fffdf43fb25c65959eb03993edd67312227ec4f3d0758fb6d6f3b1e324a31f36`) and the lab proof at its pinned head (SHA-256 `4a98f4938e56947004759fe977162f5922bccbac9ff3ac020896c9f0b4dc3150`). The pinned head sits on an unpublished side branch with the same page bytes as the pull request head. Review rounds 1 and 2 later changed only verification commands in the lab proof (SHA-256 `32dc71e16e38ded730283746d4d0954e12ffd8749d5ef88c3ba5bd8fb49e9828`); no Bash block changed ([repair record](2026-12-09-git-deep-dive-module-7-fix-3-repair.md#review-round-1-fix)). The call did not spend the pull request's review-head budget. The reply raised no finding.

The pinned head carries the first repair seed (SHA-256 `75c11c3f6df80baa05c7b087185715dba4ae9fc5ccac9798b4ba9327495c1a02`, 69 sources). The pull request's seed (SHA-256 `f76fabe5bebdfa10d39d4fe7cee2e14fb96b3158279d7ae9f6474d7e4e30bec7`, 70 sources) differs only by the class-3 census candidates: `git-merge.adoc` for GDD7-110 and GDD7-128, and `builtin/push.c` (a new capture) for GDD7-120. No claim text, page line or guidance claim changed, so the guidance decisions bind the same page digest.

The prompt also asked for contingent decisions on the four factual claims that share a line with a `**Lesson advice.**` label (GDD7-050, GDD7-060, GDD7-094 and GDD7-099), in case the verifier classifies one of them as advice. The reply approves all four contingently. The guidance record lists only the 16 guidance claims, which is the advice set the fix-round-2 verifier recorded.

[Guidance record](2026-12-09-git-deep-dive-module-7-fix-3-guidance-editorial.json) · [Repair record](2026-12-09-git-deep-dive-module-7-fix-3-repair.md)

## Editorial

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google family, native AGY, high effort, read-only) |
| Task | `turn-kd-38-gdd7fix3-ed1`, run nonce `f48ade9b9d3b480ea61b21b939d0166f` |
| Pinned head | `51a69e3b480af1cc63ef4d5680a8c8c29d92553c` on `turn-kd-38-gdd7fix3-ed1` |
| Lesson SHA-256 | `fffdf43fb25c65959eb03993edd67312227ec4f3d0758fb6d6f3b1e324a31f36` |
| Finished | 2026-12-09T03:49Z |
| Sealed reply SHA-256 | `ffb932b6741fe3c67130c8135aac218f854bad58b233c477d5142c69d525b472` |
| Outcome | `PASS`; D1-D8 5, 4, 5, 4, 5, 5, 4, 4 (36/40); L1-L5 4, 4, 5, 4, 5 (22/25); all 16 guidance claims approved; four labelled-line factual claims approved contingently; no finding |

The reply is verbatim. It names `agents_extensions/claude/rules/module-quality.md` because the pinned checkout has no deployed `.claude/rules/` copy.

<details>
<summary>Verbatim reply of turn-kd-38-gdd7fix3-ed1</summary>

VERDICT: PASS

Verified at pinned head `51a69e3b480af1cc63ef4d5680a8c8c29d92553c` (`2026-12-09T03:49:12Z`, clean branch `agy/turn-kd-38-gdd7fix3-ed1`): `src/content/docs/prerequisites/git-deep-dive/module-7-remotes-prs.md` (698 lines, computed SHA-256 `fffdf43fb25c65959eb03993edd67312227ec4f3d0758fb6d6f3b1e324a31f36`), `docs/citation-seeds/prerequisites-git-deep-dive-module-7-remotes-prs.json` (SHA-256 `75c11c3f6df80baa05c7b087185715dba4ae9fc5ccac9798b4ba9327495c1a02`, `page_sha256` matches lesson, 159 claims including 16 `author_guidance` claims `GDD7-G01`–`GDD7-G16`, 69 captured sources, 0 substring/span mismatches, 0 missing source refs), `scripts/labs/proofs/gdd-7-remotes-prs.json` (SHA-256 `4a98f4938e56947004759fe977162f5922bccbac9ff3ac020896c9f0b4dc3150`, bound to the lesson SHA-256 and all 10 Bash blocks via `.venv/bin/python scripts/labs/lab_proof.py check scripts/labs/proofs/gdd-7-remotes-prs.json`), `docs/quality-rubric.md`, `docs/review-contract.md`, `agents_extensions/claude/rules/module-quality.md`, `docs/content-upgrade/reviews/2026-12-08-git-deep-dive-module-7-fix-2-editorial.md`, `docs/content-upgrade/reviews/2026-12-09-git-deep-dive-module-7-fix-round-2-record.md`, and `git diff 72227a02f5451dd24db1c3b1ba0af5ed9e276516..HEAD -- src/content/docs/prerequisites/git-deep-dive/module-7-remotes-prs.md scripts/labs/proofs/gdd-7-remotes-prs.json`. Running `.venv/bin/python scripts/labs/lab_proof.py run scripts/labs/proofs/gdd-7-remotes-prs.json "$tmpd"` in a fresh temporary directory passed 10/10 required blocks and 86/86 statements (exit 0, 1s, clean teardown); Task 5 (`Block 9`, lines 624–639) printed `git branch -d refused, as predicted.`, `error: the branch 'feat/web-tier' is not fully merged`, `Deleted branch feat/web-tier`, and `- [deleted]         feat/web-tier`, and `git ls-remote --heads origin` left only `refs/heads/main`.

## Score Tables

### Module Scores (D1–D8)

Floors: every D >= 4 and sum >= 33/40. Citation Gate: PASS.

| Dimension | Score | Reason |
| --- | --- | --- |
| D1 Learning Outcomes | 5/5 | All five measurable Bloom's L3–L5 outcomes stay taught across Sections 1–6, practised in Tasks 1–5, and assessed in Quiz Q1–Q6, Success Criteria, and the Transfer Challenge. |
| D2 Scaffolding & Structure | 4/5 | Coherent progression from remote-tracking refs through integration, fork sync, explicit lease pushes, atomic/squash commits, and signing; removing the PR node from the Decision Framework leaves a clean, complete decision for synchronizing and publishing a branch on `origin`, while PR creation remains taught in Section 3 and Task 2. |
| D3 Active Learning | 5/5 | Four in-body `Pause and predict` prompts, in-lab prediction checks (Tasks 1, 3, and 5), five goal-first lab tasks with collapsed hints/solutions/checks, six reasoning Quiz questions, and an open-ended Transfer Challenge sustain active engagement. |
| D4 Real-World Connection | 4/5 | Concrete collaboration failure modes (stale tracking refs, diverged vs. ahead-only fork `main`, moved/deleted remote refs behind `stale info`, background-fetch lease races, unsigned cherry-picks, and squash-merge ancestry loss) are accurately bounded to Git 2.56.1 and GitHub Docs. |
| D5 Assessment Alignment | 5/5 | Every outcome maps to non-overlapping Quiz questions, a verified runnable lab (10/10 blocks, 86/86 statements), explanatory checks, and accurate Success Criteria (line 653 now aligns with the fork-vs-project state checks while Task 1's result still verifies local `main` fast-forward). |
| D6 Cognitive Load Management | 5/5 | Crisp 698-line layout with four integrated-label Mermaid diagrams, focused comparison/decision/mistakes tables, and concise prose free of bloat or unexplained jumps. |
| D7 Engagement & Motivation | 4/5 | Clear, direct, authoritative technical prose anchored by an explicitly labelled hypothetical scenario without filler or gimmicks. |
| D8 Practitioner Depth (`[MEDIUM]`) | 4/5 | Explains mechanisms and tradeoffs before commands across fully qualified refspecs, pull integration modes, explicit `<expect>` leases vs. `--force-if-includes`, `git fetch --prune origin` recovery, `git reset -N`, `git range-diff`, guarded `if git diff --quiet ...; then ... fi` post-squash cleanup, option-before-argument CLI form (`git push --delete origin <branch>`), and SSH signing verification. |
| **Sum** | **36/40** | **PASS** (every D >= 4; sum >= 33/40). |

### Lab Scores (L1–L5)

Floors: every L >= 4 and sum >= 21/25.

| Dimension | Score | Reason |
| --- | --- | --- |
| L1 Scenario-Based Design | 4/5 | Realistic multi-repository local fork-and-pull workflow with goal-first tasks in an isolated `mktemp -d` session that clears inherited repo-local Git env vars and needs no network access. |
| L2 Progressive Difficulty | 4/5 | Smooth ramp from stale-ref diagnosis and fast-forward fork sync to SSH-signed atomic commits, refused-lease recovery, maintainer squash-merge, guarded post-squash cleanup, and an open-ended Transfer Challenge. |
| L3 Understanding Over Memorization | 5/5 | Learners predict stale-ref divergence, `stale info` refusal, and `git branch -d` refusal, verify file equivalence via `if git diff --quiet main feat/web-tier; then ... fi` before deleting, and distinguish `G` vs. `N` signature trust. |
| L4 Hint & Feedback Quality | 4/5 | Each task cleanly separates goal, self-contained hint (now using canonical `git push --delete origin <branch>` at line 616), collapsed solution, and explanatory result check. |
| L5 Transfer Potential | 5/5 | Transfer Challenge synthesizes background-fetch lease hazards, pre-rebase `HEAD.."$expected"` inspection, teammate-commit integration, explicit `<refname>:<expect>` lease pushes, and GitHub branch protection defaults. |
| **Sum** | **22/25** | **PASS** (every L >= 4; sum >= 21/25). |

## New Findings

none

All changed lines in `src/content/docs/prerequisites/git-deep-dive/module-7-remotes-prs.md` align with the captured Git 2.56.1 manuals/source and GitHub Docs without contradiction or overstatement:
- **Lines 289–304 (`GDD7-079`, Decision Framework):** Removing the `Open or update the pull request` node and its three edges eliminates the unsupported transition from fast-forwarding a branch with no local commits to opening/updating a PR. Every remaining branch of the flowchart terminates accurately at the exact Git operation for synchronizing or publishing a checked-out branch (`D`: `git merge --ff-only origin/branch` when there are no local commits to publish; `H`: explicit lease push when rewritten; `I`: normal push on first push or non-rewritten update). Opening a pull request remains taught in Section 3 (lines 154, 180) and Task 2's result check (line 510), so no teaching needed by Outcomes 1–5, Quiz Q1–Q6, or Tasks 1–5 was lost.
- **Line 616 (`GDD7-131`, Task 5 Hint) and lines 634–637 (`GDD7-132`, Task 5 Solution):** `git push --delete origin <branch>` / `git push --delete origin feat/web-tier` matches `gitcli.adoc` ("Options come first and then args") and `git-push.adoc` (`SYNOPSIS` and `--delete`). Guarding `git branch -D` and `git push --delete` inside `if git diff --quiet main feat/web-tier; then ... fi` matches `diff-options.adoc` (`--quiet` implies `--exit-code`, exiting 0 on no differences and 1 on differences) and `bash.1.html` (`if list; then list; fi`), making the solution both better sourced and safer than an unchecked `git diff --quiet`.
- **Line 653 (`GDD7-135`, Success Criteria):** Changing "followed the project by fast-forward in Tasks 1 and 5" to "matched the project's `main` after Tasks 1 and 5" accurately matches the state checks added to `scripts/labs/proofs/gdd-7-remotes-prs.json` (Blocks 3 and 9 comparing `fork.git` `main` to `upstream.git` `main`), while local `main` fast-forwarding (`git merge --ff-only upstream/main`) remains taught in Section 3 (lines 168, 173), practised in Tasks 1 and 5, and confirmed in Task 1's result check (line 463).

## Guidance Editorial Record

All 16 `author_guidance` claims (`GDD7-G01` through `GDD7-G16`) are sound, safe, and appropriately scoped for a `[MEDIUM]` Git lesson. All four factual claims sharing a line with a `**Lesson advice.**` label (`GDD7-050` at line 180, `GDD7-060` at line 214, `GDD7-094` at line 352, and `GDD7-099` at line 373) are accurate, safe, and well-scoped if classified as advice.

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
