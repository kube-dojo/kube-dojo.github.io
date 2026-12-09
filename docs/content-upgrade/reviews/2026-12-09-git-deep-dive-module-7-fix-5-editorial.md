# Git Deep Dive 7 fix-5 editorial (#2278)

Independent whole-page editorial on the fix-5 repair, with the guidance editorial record. Not a review of record and not a source verdict. One call judged the final lesson bytes (SHA-256 `a8688649b65ee993eef21f494c098fcf35bb3d9d61b8f64489ed159374b1b77b`), seed (SHA-256 `db77179c917af8931d8e62d4b808114637e05b5a48312f81eced3b4f3fecbfcf`) and lab proof (SHA-256 `8e3b6244ee9b0593fe4f6cb94180195dbe3dac0c9d55aab6553eeb7bf717ad56`) at the pull request's first pushed head. The commit that adds this record changes no page, seed or proof byte.

It passed with D 36/40 and L 22/25 (every score at least 4), approved all 16 guidance claims and raised no finding. It also approved contingently the four factual claims that share a line with a `**Lesson advice.**` label (GDD7-050, GDD7-060, GDD7-094 and GDD7-099), in case the verifier classifies one of them as advice. The guidance record lists only the 16 guidance claims, the advice set the fix-round-4 verifier recorded.

[Guidance record](2026-12-09-git-deep-dive-module-7-fix-5-guidance-editorial.json) · [Repair record](2026-12-09-git-deep-dive-module-7-fix-5-repair.md)

## Editorial

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google family, native AGY, high effort, read-only) |
| Task | `turn-kd-39-gdd7fix5-ed1`, run nonce `e5e5b894fa2f4892bc1800d501cdc3a0` |
| Pinned head | `900b7b332061118a6e570ccabe4b87ecc3633b76` on `claude/turn-kd-39-gdd7fix5` |
| Lesson SHA-256 | `a8688649b65ee993eef21f494c098fcf35bb3d9d61b8f64489ed159374b1b77b` |
| Finished | 2026-12-09T08:53Z |
| Sealed reply SHA-256 | `c75c7bcdd8cbff35a130b91054663e956e726b15b37382465082bfe849082b2e` |
| Outcome | `PASS`; D1-D8 5, 4, 5, 4, 5, 4, 4, 5 (36/40); L1-L5 4, 5, 5, 4, 4 (22/25); all 16 guidance claims approved; four labelled-line factual claims approved contingently; no finding |

The reply is verbatim.

<details>
<summary>Verbatim reply of turn-kd-39-gdd7fix5-ed1</summary>

VERDICT: PASS

Verified at pinned head `900b7b332061118a6e570ccabe4b87ecc3633b76` (clean working tree): `src/content/docs/prerequisites/git-deep-dive/module-7-remotes-prs.md` (698 lines; computed SHA-256 `a8688649b65ee993eef21f494c098fcf35bb3d9d61b8f64489ed159374b1b77b`), `docs/citation-seeds/prerequisites-git-deep-dive-module-7-remotes-prs.json` (SHA-256 `db77179c917af8931d8e62d4b808114637e05b5a48312f81eced3b4f3fecbfcf`; `page_sha256` matches; 159 claims including 16 `author_guidance`, 70 captured sources), `scripts/labs/proofs/gdd-7-remotes-prs.json` (SHA-256 `8e3b6244ee9b0593fe4f6cb94180195dbe3dac0c9d55aab6553eeb7bf717ad56`; `page_sha256` and all 10/10 exercise Bash block headings, starting lines, and SHA-256 digests match), `docs/quality-rubric.md`, `docs/review-contract.md`, `agents_extensions/claude/rules/module-quality.md`, `docs/content-upgrade/reviews/2026-12-09-git-deep-dive-module-7-fix-4-editorial.md`, `docs/content-upgrade/reviews/2026-12-09-git-deep-dive-module-7-fix-round-4-record.md`, and `docs/content-upgrade/reviews/2026-12-09-git-deep-dive-module-7-fix-5-repair.md`.

**Changed-line accuracy, diagram, alignment, outcomes, and lab continuity:**
- **Changed lines (`97159df8..HEAD`, lines 208 and 303):** Both edits are accurate against the seed's captured `git-push.adoc` (lines 289–291 and 321–325: "versions of the upstream code that you've seen and are willing to overwrite, then rewrite history, and finally force push changes ... if the remote version is still at `base`") with no contradiction or overstatement.
- **Diagram completeness, `[MEDIUM]` clarity, and internal agreement:** The Mermaid diagram (lines 289–304) remains a complete branch-publishing decision covering first push (`S -> No -> I`), remote-only fast-forward (`C -> D`), local+remote integration (`L -> Yes -> M -> G`), local-only rewrite/merge (`L -> No -> F -> G`), and ancestry-gated push selection (`G -> Yes -> I`; `G -> No -> N -> H`). Node `N` ("Confirm you have seen the saved tip and are willing to overwrite it") is clear for a `[MEDIUM]` learner after node `K` ("Save and inspect the tip of origin/branch"), making explicit why `<expect>` must be an inspected tip rather than a blind hash. Line 208 ("Once you have seen this tip and are willing to overwrite it, rewrite your branch, then:") and node `N` now match each other and align with Section 4's prose ("saved and inspected", lines 199, 205, 223) and the decision table (line 312).
- **Outcomes and runnable lab session:** All five learning outcomes remain taught (Sections 1–6, Decision Framework, Common Mistakes), practised (Tasks 1–5), and assessed (four in-body Pause & Predict prompts, two in-lab predictions, Quiz Q1–Q6, five Success Criteria, and the Transfer Challenge). No Bash block changed; all 10 exercise blocks (Setup, Tasks 1–5, Cleanup) share `$lab_parent`, `$lab_root`, `$expected`, and isolated Git settings in one runnable, self-cleaning session verified against `scripts/labs/proofs/gdd-7-remotes-prs.json`.

## Score Tables

### Module Scores (D1–D8; floor: every D >= 4, sum >= 33/40)

| Dimension | Score | Reason |
| --- | ---: | --- |
| D1 Learning Outcomes | 5/5 | Five measurable Bloom's Level 3–5 outcomes with action verbs, each fully taught, practised, and assessed. |
| D2 Scaffolding & Structure | 4/5 | Clear progression from remote-tracking state through forks, leases, atomic/squash workflows, and signing to the Decision Framework and lab, linked from Module 6. |
| D3 Active Learning | 5/5 | Four in-body prediction prompts, two lab predictions, six scenario quiz questions, five goal-first lab tasks with hidden solutions, and a Transfer Challenge. |
| D4 Real-World Connection | 4/5 | Concrete collaboration failure modes (background editor fetch, concurrent teammate push, fork `main` drift, branch protection, squash `-d` refusal, unsigned cherry-pick) tied to realistic decisions. |
| D5 Assessment Alignment | 5/5 | Every outcome maps directly to quiz items, lab tasks, and Success Criteria, with answers and result checks explaining *why*. |
| D6 Cognitive Load Management | 4/5 | Well-chunked sections, integrated Mermaid diagrams with inline labels, worked examples before practice, and concise reference tables suited to `[MEDIUM]`. |
| D7 Engagement & Motivation | 4/5 | Clear, authoritative, bloat-free prose with purposeful signposting, concrete diagnostics, and restrained hypothetical framing. |
| D8 Practitioner Depth (`[MEDIUM]`) | 5/5 | Theory before commands, actionable ancestry-gated Decision Framework, concrete Common Mistakes table, and practical edge cases (`--force-if-includes`, `git reset -N`, `namespaces="git"`, OpenSSH 8.7 note). |
| **Sum** | **36/40** | Meets both floors (min 4/5, sum 36/40 >= 33/40). |

### Lab Scores (L1–L5; floor: every L >= 4, sum >= 21/25)

| Dimension | Score | Reason |
| --- | ---: | --- |
| L1 Scenario-Based Design | 4/5 | Cohesive offline bare-repository fork-and-pull workflow (`upstream.git`, `fork.git`, `maintainer`, `teammate`, `work`) stating task goals before hidden hints and solutions. |
| L2 Progressive Difficulty | 5/5 | Smooth ramp from stale-ref diagnosis and fork sync (Task 1) through signed atomic commits (Task 2), refused-lease recovery (Task 3), squash merge (Task 4), cleanup (Task 5), and Transfer Challenge. |
| L3 Understanding Over Memorization | 5/5 | Requires pre-run predictions, history/signature/tree-diff inspection, and explaining *why* `upstream/main`, `stale info`, and `git branch -d` behave as observed. |
| L4 Hint & Feedback Quality | 4/5 | Every task pairs a conceptual hint with a hidden solution and an explanatory "Check your result" block noting exact effects and edge cases (including unsigned `N` after cherry-pick). |
| L5 Transfer Potential | 4/5 | Dedicated Transfer Challenge generalizes explicit-lease recovery and GitHub branch protection to a background-fetching editor workflow. |
| **Sum** | **22/25** | Meets both floors (min 4/5, sum 22/25 >= 21/25). |

## New Findings

none

## Guidance Editorial Record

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
