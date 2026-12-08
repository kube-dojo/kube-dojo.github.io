# Git Deep Dive 7 final editorial (#2278)

Independent whole-page editorial on the final lesson bytes, with the guidance editorial by claim ID. Not a review of record and not a source verdict.

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google family, native AGY, high effort, read-only) |
| Task | `turn-kd-36-gdd7prep-ed4`, run nonce `fde10cd5810c4c358ed5ff440c2b1ebe` |
| Pinned head | `da3831a4bef6e6300b5281aa09ddc7061e04159d` |
| Lesson | SHA-256 `7207508ef5132477d55def0e41c697f1956743d81ffe633359f1ac7e0ff51cfa`, 688 lines |
| Finished | 2026-12-08T12:50:23Z |
| Sealed reply SHA-256 | `98a64599a0b6e588e8fce9354481b0b23abfa5c243b4df0db3d68dcbdd8a29dd` |
| Verdict | `APPROVE`; D1-D8 5, 4, 5, 4, 5, 5, 4, 4 (36/40); L1-L5 4, 4, 5, 4, 5 (22/25); guidance 16 of 16 approved |

The reply below is verbatim except that 4 local checkout links were shortened to `[redacted]/`; the sealed reply's digest is above.

## Final editorial

VERDICT: APPROVE

**Verification summary (2026-12-08T12:49:39Z, read-only):**
- **Target:** [module-7-remotes-prs.md]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-7-remotes-prs.md) (688 lines) at HEAD `da3831a4bef6e6300b5281aa09ddc7061e04159d`, SHA-256 `7207508ef5132477d55def0e41c697f1956743d81ffe633359f1ac7e0ff51cfa` (confirmed via `git rev-parse HEAD` and `sha256sum`; worktree clean per `git status --short --branch` -> `## agy/turn-kd-36-gdd7prep-ed4`).
- **Changes since ed3 (`git diff c0d4adb..HEAD`):** Only four lines changed (L243, L329, L432, L636), resolving ED3-2 and ED3-3. L243, L329, and L636 accurately match `git-branch(1)` (`-d` requires the branch to be merged in its upstream, or in `HEAD` when no upstream is set; `-D` is `--delete --force`) and `git-push(1)` (`-u`/`--set-upstream` sets upstream; Task 2 L494 and Task 3 L556 push `feat/web-tier` without `-u`). Scratch verification on `git version 2.53.0` confirmed `git branch -d` exits 1 (`not fully merged`) without an upstream and deletes with a warning when an upstream points at the branch tip. `git grep` across the file confirms no other sentence states what `git branch -d` or `-D` checks without the no-upstream condition (L603 and L646 only prompt prediction/explanation for Task 5; L620–L626 execute the no-upstream lab case explained at L636). L432 fixes "the hints" to "the hint or solution".
- **Baseline findings and cuts:** All 15 findings in [2026-12-08-git-deep-dive-module-7-baseline-editorial.md]([redacted]/docs/content-upgrade/reviews/2026-12-08-git-deep-dive-module-7-baseline-editorial.md) are resolved as recorded in [2026-12-08-git-deep-dive-module-7-source-repair.md]([redacted]/docs/content-upgrade/reviews/2026-12-08-git-deep-dive-module-7-source-repair.md); none of the listed cuts remove any of LO1–LO5. Citation Gate passes (13 primary `## Sources` links, GitHub-scoped forge claims, labelled hypothetical scenarios and advice, no simulated CLI outputs). Prediction and transfer cards: 0 cards, 4 compliant in-body Pause-and-predict disclosures (L80–L87, L140–L147, L173–L180, L216–L223), zero post-reveal instructions or disclaiming transitions.
- **Hands-On Exercise execution:** Extracted all 10 Bash blocks under `## Hands-On Exercise` and ran them sequentially in one Bash shell inside a disposable scratch `TMPDIR` using `git version 2.53.0` and `OpenSSH_10.2p1 Ubuntu-2ubuntu3.8, OpenSSL 3.5.5 27 Jan 2026`. All 10 block line numbers, SHA-256 digests, `expect_output` checks, and `verify` assertions in [gdd-7-remotes-prs.json]([redacted]/scripts/labs/proofs/gdd-7-remotes-prs.json) passed (exit 0; Cleanup removed `$lab_root`), and every "Check your prediction" / "Check your result" statement matched observed stdout/stderr.

## Module Scores (D1–D8)

Pass floor: every D >= 4 and sum >= 33/40. Result: **36/40 (PASS)**.

| Dimension | Score | Reason |
| --- | --- | --- |
| D1 Learning Outcomes | 5/5 | Five measurable Bloom's L3–L6 outcomes use strong action verbs and are each taught, practiced in the lab, and assessed in the quiz. |
| D2 Scaffolding & Structure | 4/5 | Sections progress logically from remote-tracking refs through fetch/pull, forks, leases, atomic/squash commits, and signing with clear prerequisites and bridges. |
| D3 Active Learning | 5/5 | Four compliant in-body prediction prompts, six analytical quiz items, goal-first lab tasks with predictions, and a transfer challenge keep the learner actively constructing answers. |
| D4 Real-World Connection | 4/5 | Realistic collaboration failure modes, GitHub-scoped behavior, and labelled hypothetical scenarios ground every mechanic in practical tradeoffs. |
| D5 Assessment Alignment | 5/5 | Every stated outcome maps directly to non-overlapping quiz questions and hands-on checkpoints with explanatory feedback. |
| D6 Cognitive Load | 5/5 | Concise 688-line pacing introduces concepts incrementally with integrated-label Mermaid diagrams, comparison tables, and worked examples before practice. |
| D7 Engagement & Motivation | 4/5 | Clear, direct prose with restrained hypothetical framing and purposeful signposting maintains momentum without fluff. |
| D8 Practitioner Depth (`[MEDIUM]`) | 4/5 | Theory precedes mechanics throughout, backed by concrete failure modes, a decision framework, explicit-lease vs `--force-if-includes` nuance, and accurate `git branch -d` no-upstream semantics. |
| **Sum** | **36/40** | **Meets floor (all >= 4) and sum (>= 33/40).** |

## Lab Scores (L1–L5)

Pass floor: every L >= 4 and sum >= 21/25. Result: **22/25 (PASS)**.

| Dimension | Score | Reason |
| --- | --- | --- |
| L1 Scenario-Based Design | 4/5 | Isolated four-repository fork/maintainer/teammate scenario states clear task goals without copy-paste scripting and cleans up completely. |
| L2 Progressive Difficulty | 4/5 | Tasks progress smoothly from stale-ref sync and signed atomic commits to injected lease refusal/recovery, squash-merge, cleanup, and a transfer challenge. |
| L3 Understanding Over Memorization | 5/5 | Predictions, `HEAD.."$expected"` diagnosis, unsigned cherry-pick inspection (`N`), and post-squash `git branch -d` refusal test reasoning rather than command recall. |
| L4 Hint & Feedback Quality | 4/5 | Each task separates a directional hint, collapsed solution, and output-specific check, with Task 1's wording and Task 5's no-upstream `-d` explanation now accurate. |
| L5 Transfer Potential | 5/5 | The closing Transfer Challenge asks learners to synthesize background fetches, teammate pushes, explicit leases, and GitHub branch protection with a labelled self-check. |
| **Sum** | **22/25** | **Meets floor (all >= 4) and sum (>= 21/25).** |

## Guidance Editorial (`GDD7-G01`–`GDD7-G16`)

| Claim ID | Verdict | Reason |
| --- | --- | --- |
| `GDD7-G01` | APPROVE | Explicitly labelled `Lesson advice` at L138 with sound guidance grounded in true `git-fetch`, two-dot range, and `git-rebase` premises. |
| `GDD7-G02` | APPROVE | Explicitly labelled `Lesson advice` at L171 and accurately recommends `--ff-only` based on true fast-forward ancestry rules. |
| `GDD7-G03` | APPROVE | Explicitly labelled `Lesson advice` at L178 and soundly directs contributors without upstream write access to push to their fork and open a PR on GitHub. |
| `GDD7-G04` | APPROVE | Explicitly labelled `Lesson advice` at L212 and accurately advises fetching, inspecting `HEAD.."$expected"`, integrating, and retrying with a fresh explicit lease rather than `--force`. |
| `GDD7-G05` | APPROVE | Explicitly labelled `Lesson advice` at L227 with sound single-purpose commit and staging guidance backed by true `git-revert` and `git-add` premises. |
| `GDD7-G06` | APPROVE | Labelled under the `Lesson advice` column at L323 and accurately advises refreshing via `git fetch` or checking via `git ls-remote` because `origin/main` is a local record. |
| `GDD7-G07` | APPROVE | Labelled under `Lesson advice` at L324 and soundly directs readers to fetch/inspect or configure `pull.rebase`/`pull.ff` given the default fast-forward-only failure on divergence. |
| `GDD7-G08` | APPROVE | Labelled under `Lesson advice` at L325 and soundly prefers explicit `--force-with-lease=<ref>:<expect>` over `--force` based on true `git-push` lease semantics. |
| `GDD7-G09` | APPROVE | Labelled under `Lesson advice` at L326 and accurately advises fetching, inspecting, and integrating after a lease refusal rather than overriding with `--force`. |
| `GDD7-G10` | APPROVE | Labelled under `Lesson advice` at L327 and soundly advises keeping fork `main` clean for fast-forward syncs while working on feature branches. |
| `GDD7-G11` | APPROVE | Labelled under `Lesson advice` at L328 and accurately instructs configuring `gpg.ssh.allowedSignersFile` with principal and public key so `git verify-commit` can trust the key. |
| `GDD7-G12` | APPROVE | Labelled under `Lesson advice` at L329, accurately scoped to a squash-merged branch with no upstream, and soundly advises verifying content on `main` before using `git branch -D`. |
| `GDD7-G13` | APPROVE | Explicitly labelled `Lesson advice` at L350 and soundly advises integrating the teammate's commit (e.g., via `git cherry-pick`) before retrying with the newly saved lease tip. |
| `GDD7-G14` | APPROVE | Explicitly labelled `Lesson advice` at L357 and accurately explains splitting a mixed commit with `git reset HEAD~1`/`git add -p` while noting squash-merge's single-commit revert tradeoff. |
| `GDD7-G15` | APPROVE | Explicitly labelled `Lesson advice` at L371 and accurately explains adding an allowed signers file with principal and public key so SSH signature verification succeeds. |
| `GDD7-G16` | APPROVE | Explicitly labelled `Lesson advice` at L655 and soundly combines `git rev-parse --verify`, `HEAD.."$expected"`, explicit `--force-with-lease`, and GitHub's default branch protection rule. |

## Findings

1. **NIT — L670–L684 (`## Sources` omits `git-branch` reference):** Now that L243, L329, and L636 explicitly teach `git branch -d`'s upstream-vs-`HEAD` merge check, `## Sources` lists `git-fetch`, `git-pull`, `git-push`, and `git-merge` at `v2.56.1` but not `git-branch`. **Fix (optional):** Add `- [Git 2.56.1: branch](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-branch.adoc)` to `## Sources` if the page is reopened for another edit.
