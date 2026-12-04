---
name: module-quality-reviewer
description: Evaluate KubeDojo curriculum modules against the eight-dimension pedagogical rubric and return evidence-backed scores and required fixes. Use for module quality reviews, not general code review.
---

# Module Quality Reviewer Skill

Review KubeDojo modules against `docs/review-contract.md` and `docs/quality-rubric.md`. The accountable lead owns reviewer routing and publication under current repository policy.

## How to Review

1. **Read the module fully** — line-by-line, not skim.
2. **Run the verifier first**: `.venv/bin/python scripts/quality/verify_module.py <path>`. Report its actual results. Since #3744, word, density and template counts are diagnostics only: they flag unusually short or choppy AND unusually long or walled pages for your attention and never reject or reward, so judge coverage against the page's outcomes. Treat BLOAT (padding, repetition, duplication, off-topic background) and UNDER-EXPLANATION (a term used before it is explained, a skipped reasoning step, a list where the why is needed, a missing worked example for a key skill, an abrupt transition) as equal blocking classes, and for any cut you recommend say what the learner keeps.
3. **Score against ALL 8 rubric dimensions** (1-5 each).
4. **Be STRICT** — a 4 means genuinely good, a 5 is exceptional.
5. **Flag specific issues with line numbers**.
6. **Verify material external facts** against appropriate sources. Unsupported claims need correction or removal; a fetch failure or ambiguous source is unknown and blocks the affected verification, not proof that the claim is false.
7. **Test runnability** — actually run `bash`/`kubectl`/`yaml` snippets in a sandbox. A verifier pass does not establish runnability.

Before reporting a finding, verify the path and quote the actual reviewed file
at the cited line. Check the full file before claiming content is missing from
a diff. Verify schema, rule identifiers, version semantics, and shell behavior
against the relevant official documentation or executable check. State when an
example could not be run; never report an inferred result as observed. Apply
these checks to every reviewer regardless of model family, and challenge both
unsupported praise and unsupported criticism.

## Rubric Dimensions (1-5 each)

| Dimension | What to Check |
|-----------|--------------|
| **Learning Outcomes** | Are they stated? Measurable? Bloom's L3+? |
| **Scaffolding** | Does content build simple→complex? Narrative bridges between sections? |
| **Active Learning** | Are there inline prompts? Or is all practice back-loaded to the end? |
| **Real-World Connection** | Concrete, evidence-backed context, consequences, tradeoffs, or diagnosis? Or generic "in production" handwaving? |
| **Assessment Alignment** | Do quiz questions test understanding (scenarios) or recall (what is X?)? |
| **Cognitive Load** | Well-chunked? Diagrams integrated? Or information dump? |
| **Engagement** | Memorable tone? Would you recommend this to a colleague? Or dry/robotic? |
| **Practitioner Depth** (complexity-scaled) | Apply D8 in `docs/quality-rubric.md` for the module's complexity marker: purpose and honest tradeoffs for `[QUICK]`, patterns and decision guidance for `[MEDIUM]`, deeper failure analysis and architectural reasoning for advanced tiers. |

## Evidence and scope checklist

- [ ] Audience, prerequisites, intended scope, essential topics, source basis and deliberate exclusions are recorded. Independently compare the topic inventory with relevant sources and audience needs, not just the author's chosen outcomes.
- [ ] Every outcome maps to exact candidate-text evidence for teaching and suitable practice and assessment. Activities may serve multiple outcomes; check meaning, not just a matching quote.
- [ ] Explanation, examples, mechanisms, tradeoffs, misconceptions and recovery match the topic and learner; assessment feedback explains the answer.
- [ ] Real incidents have verified support; hypothetical scenarios and simulations are explicitly labeled. Hands-on work has success criteria and applicable verification and cleanup.
- [ ] Navigation and links suit the page. Review justified omissions and page kind independently; labs use L1–L5 (each ≥4, total ≥21/25), hubs and references follow their scoped contract, and books retain their separate workflow.

Do not penalize a module solely for omitting a story or analogy. When used, verify the incident's source, the hypothetical scenario's explicit label, and the analogy's mapping and limits. A labeled simulation illustrates a concept; it is not evidence that an incident occurred or a learner improved. Engagement scores are editorial judgments, not measured learner outcomes.

Concise supported material can pass; long, padded or unsupported material cannot satisfy the evidence requirement by its length. Do not require numerical trivia or template counts.

## Prediction and transfer checklist

Use the numbered clauses in the Prediction and transfer cards section of `docs/quality-rubric.md`. Apply them to new pages and whole-page renewals. For scoped fixes, check the cards and prompts the fix adds or changes. Carry any other findings to the page's next renewal. Accepted pages retain their bytes until the acceptance guard supports the change.

1. **Heading and outcome.** Record the dedicated heading and its opening sentence naming the stated outcome or exercise task. Record any instruction shared by the cases.
2. **Distinct reasoning.** Compare relevant conditions and reasoning with the body, other cards, in-body prompts, and quiz. Check that the learner has enough information and must make a distinct inference, diagnosis, or decision. For a retired duplicate, record where any distinct content was preserved.
3. **Prompt and feedback.** Record prompt and reveal lines. Inspect the rendered card for its own closed-by-default disclosure and its descriptive, answer-free summary. Check that the prompt comes first and the feedback explains the reasoning. Check in-body predictions throughout the page for a genuine chance to answer before any reveal.
4. **Count and placement.** Record zero to four cards and check that any section follows the exercise tasks and precedes the first success criteria or solution guide. On a page without an exercise, check where the prediction or assessment fits. If cases exceed the cap, check where any distinct assessed outcome is retained.
5. **Scope and transitions.** Flag copy that only disclaims what the next section covers. Keep scope copy that informs a decision or defines a meaningful task or safety boundary.

Use the rubric's prediction and transfer report fields for the reviewed revision, per-card evidence and five clause results. Record zero cards explicitly and still check in-body prompts. Cite the applicable clause and exact page lines for each finding. Use the existing editorial disposition for material violations.

## Passing Criteria

Per the repository-root `docs/quality-rubric.md` (D1-D8), a module passes only when **both** hold:

- **Sum >= 33 out of 40** (8 dimensions, 1-5 each)
- **Every dimension >= 4** — a 3 anywhere is an automatic fail, regardless of sum

## Output Format

```markdown
## Module Review: [Name]
**File**: [path]
**Lines**: [count]

### Scores

| Dimension | Score | Notes |
|-----------|-------|-------|
| Learning Outcomes | /5 | |
| Scaffolding | /5 | |
| Active Learning | /5 | |
| Real-World Connection | /5 | |
| Assessment Alignment | /5 | |
| Cognitive Load | /5 | |
| Engagement | /5 | |
| Practitioner Depth | /5 | (complexity-scaled) |
| **Sum** | **/40** | pass: sum >= 33 AND every dimension >= 4 |

### Evidence and scope
- Map outcomes to exact teaching, practice and assessment evidence; record source basis, scope and any material omissions.

### Prediction and transfer review
- Use the rubric's report fields for the reviewed revision, each card and all five clauses.

### Key Strengths
1. ...

### Must Fix
1. ...

### Verdict: APPROVE / APPROVE_WITH_NITS / NEEDS_CHANGES / BLOCKED
```

## Reference Modules (Gold Standard)

> The listed five-point scores do not establish acceptance under the current eight-dimension contract. Verify current evidence before treating these modules as passing references.

- **Platform: What is Systems Thinking?** (4.6/5) — narrative voice, inline exercises, scenario-based assessment
- **On-Prem: The Case for On-Prem** (4.4/5) — balanced perspective, deliberate quiz traps, TCO exercise
- **Cloud: AWS Secrets Management** (4.0/5) — envelope encryption diagram, debugging quiz scenarios

## Anti-Patterns to Flag

- "List of facts" style (bullet points without connecting narrative)
- Quiz questions that test recall ("What is the command for X?")
- All active learning back-loaded to the end
- Diagrams with separate legends instead of inline labels
- "Refer to official documentation for details"
- Sections that could be rearranged in any order without losing coherence
- Unverified external citations (a hard-flag, not a soft-flag )
- Unsourced incidents presented as facts or anonymous “authentic” details treated as evidence
- Interview, job, or personal-role narratives unrelated to the module's learning task
- Listicle dumps without teaching arc

## References

- [curriculum-writer](../curriculum-writer/SKILL.md) — the author's content contract.
- Read `docs/quality-rubric.md` from the repository root for scoring definitions.
- Read `docs/pedagogical-framework.md` from the repository root for research backing the rubric.
- Read `docs/review-protocol.md` from the repository root for the review contract, subject to current repository policy.
