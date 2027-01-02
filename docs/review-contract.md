# Review and teaching coverage contract

Owner: accountable change lead. Delivery: #2274, #3741–#3746. This contract
defines review meaning; the live installed catalog defines executable routes.

## Review roles and reviewer pool

Grok (xAI), Gemini (Google) and Claude (Anthropic) are the primary independent
reviewer pool. Muse (Meta) and DeepSeek are additional options. Resolve the
actual model family, harness, health and quota before dispatch; a product name
or API endpoint is not an independent family. Never silently substitute models.
Use one suitable independent reviewer per bounded change, not every provider.
Codex may independently review non-OpenAI authors; it is not independent of an
OpenAI author. The primary pool is a preference, not proof of review quality.

A fresh same-family red-team review is useful additional adversarial evidence.
Label it `same_family_red_team`; it cannot be reported as cross-family review.
The independent merge review remains outside the author's actual model family,
For low-risk scoped delivery only, explicit written user authorization may defer
that gate: record the exact scope/revision, authorization link and expiry at
delivery; keep final acceptance pending and never label it independent review.
This exception does not satisfy the gate for security, privacy, permission,
admission or destructive-operation changes. Optional nits do not justify another
round after valid approval.

**Lesson-page same-company rule (owner decision, 2 January 2027, relayed by
`claude-cto`):** on KubeDojo tracked regular lesson files (`module-*.md` or
`module-*.mdx`) below `src/content/docs/` only (never hubs `index.md`/`index.mdx`,
site utility pages, code, tools, workflows or lab programs), a fresh Gemini 4
Neon worker (`gemini-4-neon` in the model catalog) may verify sources, give
editorial approval, adjudicate a verdict flip, or review a rebind record for
another Gemini 4 Neon worker ("on KubeDojo lesson pages Neon may check and
red-team what another Neon wrote"); every other same-company pair is refused.
This applies only when the record openly sets
`"same_company_rule": "owner-2027-01-02"` and lists every writer/repair task in
`writer_tasks` (each with `task` and `run_nonce`), and the reviewer is a fresh
worker proven against the dispatcher record (different task ID and run nonce
from every writer task, and for an adjudication also from both disagreeing
verifiers bound to their claim batches). Every page-changing commit since the
last accepted version (or since 1 January 2027 for a page never accepted) must
either carry an `X-Agent` task present in `writer_tasks` or be openly declared
in `unattributed_writer_commits` (`{"commit", "family"}`), and predecessor
round writers must stay in `writer_tasks`. This Git-history check cannot see a
writer task whose edits were committed under another task's `X-Agent` trailer
or in an unattributed commit, nor can Git prove a writer's `run_nonce`. Without
that field, every legacy record behaves identically to cross-family review.

The lead may exclude a model from a review role after documented material
misses, unsupported findings or evidence-integrity failures. Record the model,
role/scope, evidence, reason and reassessment condition. Substantiate a critical
miss/integrity failure, or a repeated material error pattern, using reproducible
checks or independent adjudication. A negative review is not grounds to exclude
its reviewer. Exclusion is prospective; existing findings require separate
adjudication and remain unresolved meanwhile. A broken route, timeout,
quota or authentication failure establishes availability/completion limits,
not a model-quality verdict. No brand receives automatic approval or exclusion.

## Evidence and decisions

Freeze scope, author/reviewer identities and families, actual model/harness,
review kind, exact commit/page digest, prior findings and remaining invocation
budget. Preserve incomplete/negative runs; neither a new branch nor another
provider resets a stream's allowance. Separate supplied evidence from checks
the reviewer actually performed. A read count proves transport, not correctness.

Canonical verdicts are `APPROVE`, `APPROVE_WITH_NITS`, `NEEDS_CHANGES`, `BLOCKED`.
They mean requirements met, optional follow-up only, material changes required,
or required evidence missing/stale/inconclusive, respectively. Run failures,
unavailability and incomplete output are completion statuses, never approval.
Legacy `REJECT`/`FAIL` mean changes required or blocked with the reason recorded;
they are not canonical approval payloads. Narrative wording cannot override JSON.
Every material finding needs its location, actual quote, consequence, evidence
and proposed remedy. An uncertain finding is a question until substantiated.
Personal preferences and equally valid alternatives are not material blockers.

For tooling, the canonical finding envelope is:

```json
{"verdict":"APPROVE","head":"<full commit SHA>","findings":[]}
```

Nonempty findings use `id`, `severity`, `path`, `line`, `quote`, `why`, `fix`.
Independent approval also requires a companion record: author/reviewer identity
and actual family; provider/model/harness and effective-route evidence; review
kind/scope, commit/page digest, complete run identity, performed versus supplied
checks, limits and invocation budget. Missing provenance blocks the independent
gate. The finding envelope alone is not a merge approval or acceptance receipt.
An unrecognized payload is not an empty approval. Quote verification validates
the cited text, not the finding's semantic correctness or reviewer independence.

## Research basis and limits

- [CMU constructive alignment](https://www.cmu.edu/teaching/assessment/basics/alignment.html)
  connects outcomes, instruction and assessment; require an explicit mapping.
- [IES practice guide](https://ies.ed.gov/ncee/wwc/PracticeGuide/1) recommends
  worked examples with problem solving, integrated representations, retrieval
  and explanatory questions; require appropriate opportunities, not decoration.
- [Freeman et al. 2014](https://pmc.ncbi.nlm.nih.gov/articles/PMC4060654/)
  synthesizes undergraduate STEM active-learning studies. This informs activity
  design; it does not measure this curriculum's effect on its readers.

These sources do not establish a universal module length, trivia quota or
passing rubric number. Choosing evidence-backed coverage over a default word
floor is our design inference. Actual learner-effect claims need learner data.

## Teaching coverage and acceptance

Before authoring, state learner prerequisites, intended scope, essential topic
concepts, source basis and deliberate exclusions. Before approval, map every
outcome to teaching and suitable practice/assessment evidence; our project design
inference is to use worked explanations/examples where appropriate. Outcome
clusters may share examples and assessments; do not manufacture one per bullet.
The independent reviewer checks the topic inventory against relevant primary
references/blueprints and audience needs, not only the author's chosen outcomes.
Material omissions require justified scope limits or changes, despite high scores.
Review for mechanisms, decisions, misconceptions, failure recovery, transfer,
repetition, unsupported specificity and abrupt unexplained transitions.

Modules require taught outcomes and practice/assessment mapping; labs may link
prior theory but require executable verification/cleanup; navigation hubs may
omit theory/quizzes/labs but require audience/route/link checks; references and
release notes may omit exercises but require scoped source/version checks.
Book chapters follow their separate narrative/source/editor workflow. Record
omission grounds before authoring; the independent reviewer must accept them.
Unjustified/unaccepted omissions are `NEEDS_CHANGES`, not self-approved exemptions.

Use exact candidate-text evidence for coverage judgments. Counted headings,
keywords, links, words or generated output cannot establish adequate coverage.
Concise material passes when nothing the learner needs is missing; long material
with padding does not. Unsupported or untaught outcomes must not pass.
Length diagnostics flag pages unusually long or short for their outcomes for
reviewer attention; neither flag rejects a page. Density and template counts
are diagnostics, not a default quota.
Explicit per-page workload constraints need their rationale and scope recorded.
Do not pad, manufacture numbered facts or repeat prose to satisfy a metric.

An unsplit module passes the canonical rubric when each D1–D8 score is at
least 4 and its total is at least 33/40. For a split module, record a separate
lesson judgment with D1, D2, D3, D5, and D6 each at least 4 for every required
lesson. Score the assembled module across the overview, required lessons, and
any required reference and capstone. Judge D4, D7, and D8 on this rollup. The
rollup requires each D1–D8 score to be at least 4 and the total to be at least
33/40, along with a passing judgment for each required lesson. Apply the
navigation-hub and reference page-kind requirements to the overview and
reference respectively. Applicable lab review requires each L1–L5 score to be
at least 4 and the total to be at least 21/25. Existing applicable source,
execution, deployment, and lead acceptance gates still apply.
Module rubric findings treat **BLOAT** (padding, repetition, duplication across
pages and off-topic background) and **UNDER-EXPLANATION** (a term used before
explanation, a skipped reasoning step, a list missing the why, a missing worked
example for a key skill, or an abrupt unexplained transition) as equally blocking.
Either requires `NEEDS_CHANGES`. Support each finding with the exact passage and reason.
Scalar-only legacy review is insufficient for these judgments. Evidence-backed
editorial approval is provisional until required claim/source checks complete.
Real examples need verified versions, expected/observed labels and applicable
execution/cleanup evidence. A source-fetch failure is unknown, not proof false.

Scoped code/content delivery and whole-page acceptance are different decisions.
Keep source, editorial, practice, deployment and lead acceptance separate and
revision-bound. Record published corrections as work without restamping old
acceptance. Book-specific source/editor/cap rules retain their separate scope.

Before independent module review, an Opus 5.5 editor reads a module track together
and the [house style sheet](research/ai-history/TEAM_WORKFLOW.md#house-style-sheet).
It first marks cuts for padding, repetition, duplication across pages and off-topic
background. Each cut identifies the passage and explains why the learner loses
nothing a stated outcome needs; never cut the only explanation, example or step
for an outcome. Each requested addition identifies the outcome it serves. It
never rewrites: Claude-authored prose would make the material mixed-family and
ineligible for Opus review. Terra executes the
requests; scope and taste questions go to the human editor as short decisions with
options. Human spot-read agree/disagree notes inform the linked house style sheet.

For requested additions, Haiku 5.5 scouts candidate sources with quote, locator
and date. Sol confirms only the shortlist and records it in the contract or spine;
drop and record additions without a confirmed source. Haiku writes neither contract,
spine nor prose. Sol checks Terra's revision as author QA. Independent Opus source-fidelity and
prose-quality review remains required. The editor pass is not review of record and
does not consume the whole-page review counter because it requests changes rather
than judging the final revision; existing review budgets and gates still apply.

## Proportionate curriculum review inputs

Use the [page completion workflow](content-upgrade/page-completion-plan.md) to
combine source, rubric/desloping, practice and PR judgments in one call.
Correctness, interest, clear prose and D1–D8/L1–L5 floors remain required.

New content-upgrade page-audit and PR streams opened after this policy merges have
an explicit user-directed two-call automatic cap (initial plus one fix review),
overriding review-loop's five-call default. Earlier streams keep recorded ceilings
and spent counters; no reset. After two calls, reassess with the user-designated
workflow collaborator (currently Claude under #3762); reassessment grants no calls.
Exceeding a stream ceiling needs an explicit user grant. Failed/incomplete calls
count; material findings block acceptance. Stop on approval; defer optional nits.

Supply complete changed files/current page, the material-claim ledger, contextual
primary-source excerpts, execution receipts and unresolved prior findings. Retain
snapshots/digests/locators, identify excerpt scope and expand ambiguous context.
Do not automatically append whole manuals, unrelated history or duplicate bodies.
Source matching checks integrity only; the independent reviewer still judges full
semantic support and searches the whole page for omitted material claims.

For new pages and whole-page renewals, include the [prediction and transfer
checklist](quality-rubric.md#prediction-and-transfer-cards) in the editorial
packet. Include the exact page revision and any removed cases with the location
of preserved teaching or assessment content. Report the five clause results in
the existing scoring template, including in-body prompts on pages with zero cards.
A scoped fix applies the checklist to the cards and prompts it adds or changes.

Per-line nonmaterial accounting and per-input last-line quotation are not universal
acceptance requirements. Do not require model-generated bookkeeping for every
heading, instruction or line. Existing seed schemas and consumers still apply;
required claim IDs, actual source verdicts and provenance must remain complete.
Preserve invoked/frozen packets and their negative results. A replacement packet
records its new bindings, scope changes, all unresolved adverse findings and carried
counters; it never edits an old verdict or rebinds approval to different bytes.

Reviewers and leads must substantiate new blockers against applicable requirements.
A lead's disagreement cannot clear a negative verdict or finding. Disputes about
substantiation, materiality or applicability stay open for reviewer resolution or
independent adjudication before approval; label demands incorrect only after that
resolution or explicit user direction. Any changed revision needs exact-revision
review; reuse unchanged evidence explicitly. A tool restriction alone proves no defect.

Record packet bytes and review latency; no size target may omit required evidence
or force padding. Automation validates identities, quotes, schema and publication;
it cannot manufacture source judgments, rubric scores or acceptance.

Routine single-page post-publication adoption has a standing #3762 budget of at most
1,800 aggregate changed lines, limited to its citation-seed JSON, page-specific source
catalog JSON and its row in `docs/content-upgrade/page-reviews.json`; unchanged files
need no edit. Other pages and shared source entries must not change. No per-page
prospective budget endorsement is needed. Exact-data review, required checks, real
publication, bindings and genuine source/editorial/practice evidence still apply.
Larger/different changes need their own reviewed plan; schema/consumer checks hold.

### Split-module pilot review streams and budget

This section applies only to modules split under the designated three-module pilot approval (plan v3.1 §8, conditions R1–R8; #4103, parent #2274). Unsplit modules keep their existing workflow, two-call automatic content-upgrade cap, and counters unchanged.

- **One shared stream and packet per original module (R3):** each split original module uses one review stream, one carried call budget, and one shared digest-bound evidence packet. The shared verdict records separate required-lesson judgments (D1, D2, D3, D5, D6 each >= 4) and the full eight-dimension assembled-module rollup (D1–D8 each >= 4, total >= 33/40, plus applicable capstone/lab L1–L5 each >= 4 and total >= 21/25). Bind the original module's digest and every child page's exact revision digest to the shared run.
- **Scoped fix reviews and carried counters:** re-review a local fix in that same stream, scoping each fix review to the affected lesson and demonstrable dependencies (affected shared material or other children when dependencies change). Record every used call, including failed or incomplete calls and any calls already spent; neither a new branch nor another provider resets the stream counter. Existing applicable source, review, execution, deployed-smoke, and lead acceptance gates still apply.
- **Per-stream ceiling (owner grant, 2026-12-04):** at most **three review rounds** per pilot original module stream (one complete-candidate judgment and up to two fix reviews, including failed calls and any calls already spent). Record each round's new-finding count; a round with zero new material findings ends the review. A stream that does not converge by the third call stops and is reported with its evidence, unspent budget, and unmet conditions; the ceiling is never extended automatically.

| Pilot stream | Original module path | Granted ceiling | Consumed | Grant basis |
|---|---|---|---|---|
| CKA 3.1 (#4104) | `k8s/cka/part3-services-networking/module-3.1-services.md` | 3 | 0 | Owner turn-brief grant (2026-12-04; #4103) |
| Platform 2.4 (#4105) | `platform/toolkits/cicd-delivery/gitops-deployments/module-2.4-helm-kustomize.md` | 3 | 0 | Owner turn-brief grant (2026-12-04; #4103) |
| ZTT 0.4 (#4106) | `prerequisites/zero-to-terminal/module-0.4-files-and-directories.md` | 3 | 0 | Owner turn-brief grant (2026-12-04; #4103) |

## Prevention and measurement

Keep offline regression cases for incomplete rubric/coverage, padded but
unsupported material, concise supported material, malformed/stale reviews,
later delivery comments, substituted models and publication without acceptance.
Run them in normal CI without provider credentials or inference calls.
Assess reviewers on representative blinded defects and clean controls; record
material misses, false positives, completion, evidence quality and latency.
One small calibration or successful page review does not certify all task types.
