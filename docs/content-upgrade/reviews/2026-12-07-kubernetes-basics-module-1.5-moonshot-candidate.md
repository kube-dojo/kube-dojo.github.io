# Kubernetes Basics 1.5 Services moonshot candidate

This branch holds a candidate rewrite slice of the accepted Services lesson for a blind comparison. It is not landed and not accepted. The accepted page, its ledger row, receipt and seed on `main` stay as they are until the coordinator approves landing.

## Frozen terms

- Brief: dispatch task `turn-kd-34-moon1w-opus`, prompt SHA-256 `4bd0a9d48bd68d860c06fbb3af51e266c44399f71d649e279c114bea01556970`, card kube-dojo #2278, coordinator `claude-cto` (order C-9926).
- Resolved needs list SHA-256 `2e5b8d673cf040f142555b7d298c049083371a084fd6ae0f050df594b85c82ab`. Judging rubric SHA-256 `ed3064ae8b181622a70c3023d22066fa92bceacfa8ac00b32192b0b903b5a49b`. First-launch needs list SHA-256 `ca91cd6069633ef45456b4dbdc8388b76c566dce54458a8a8ffa207b914a6a89`.
- Goal: a blind cross-family judge prefers the candidate as better teaching a beginner to choose a Service type and to diagnose an unfamiliar Service failure (selector mismatch, wrong `targetPort`, empty EndpointSlice, DNS name or namespace mistake) from first principles. No claim of learner speed or error reduction.
- Success number: at least 4 wins in 5 held-out pairs. A pair wins only when both presentation orders prefer the candidate overall. Ties, split orders and missing or failed calls count in the denominator without a win. The author never sees the prompts.
- Gates on the final candidate bytes: `docs/quality-rubric.md` floors, a source round with an independent verifier outside the author family, the hosted "Lab proofs on kind" workflow, the acceptance guard and the Astro build. The four outcome bullets and the prerequisites line stay verbatim.
- Non-goals: no new outcomes, no Ingress or Gateway scope, no lab redesign beyond diagnosis practice, no Ukrainian edits, no Daily pack work.
- Roles: author `claude-opus-5-5` (anthropic). Prompt writer and judge `gemini-4-neon-high` (google), dispatched by the coordinator.

## Baseline

At `main` `7858433c9ee22f6daa972d66093b53c433ccacb3`, `src/content/docs/prerequisites/kubernetes-basics/module-1.5-services.md` has 587 lines and SHA-256 `475040cdb55adb69810ef19a93255ec742eb475f504b45f29fb1717597b997f1`. The seed has SHA-256 `657190135cdec3506efc0f4a973229fcc708cf2d16c00f6720a47fd63041f9bd` and the lab proof `28178d3d60a4ea2d460f42e155fe0c1f5127540f89df6cc3a19273b8700b8892`. The ledger row records retain with all six layers passing. [Baseline source round](2026-12-07-kubernetes-basics-module-1.5-fix-round-1-record.md)

The baseline teaches the healthy request path and one hands-on failure, a selector typo. Its Common Mistakes section is one advice paragraph. Wrong `targetPort` appears only as a rollout transfer case, and unready endpoints and namespace mistakes have no worked diagnosis.

## Ideas ranked

| Rank | Idea | Hypothesis | First test that could disprove it | Undo |
| --- | --- | --- | --- | --- |
| 1 (chosen, simplest) | Add a link-by-link diagnosis path (flowchart and check table), one worked trace of a wrong `targetPort`, a Common Mistakes evidence table and two transfer cases (unready endpoints, namespace). No lab code changes. | A page that maps each failure class to the evidence that isolates it teaches unfamiliar diagnosis better, with the other criteria unchanged. | The independent editorial review on these bytes, then the blind pairs. | Drop the branch; `main` never changes. |
| 2 | Idea 1 plus a hands-on lab task that breaks `targetPort` and a cross-namespace lookup. | Practising two more failure classes adds preference on the Implement and Diagnose outcomes. | A hosted lab run that shows each failure signature reproducibly. | Revert the task and its proof blocks. |
| 3 | Rewrite the whole page around the request-path model. | A single model through every section reads as more coherent. | Whole-page source re-verification and the editorial floors. | Revert the page. |

Idea 1 is the simplest credible option and nothing yet shows it fails, so it is the candidate. Idea 2 adds lab statements, proof blocks and a protected lab contract change for gains the transfer cases may already supply. Idea 3 reopens every claim and the protected structure.

## Candidate

The final page has SHA-256 `ffb4181f501368e69f996069b090adbb6d9e059da681eb20d9a132de4333bc50` (661 lines), first committed at `639af21bc` and judged at PR #4391 head `ee5fa9cf060e0a35a27dc82789c2cd2e3e53a849`. Only the lesson body changed. The lab proof's eight block digests and statement counts are unchanged; only `page_sha256` and block line numbers moved.

## Gates on the final page bytes

| Gate | Result | Evidence |
| --- | --- | --- |
| Quality floors | Pass | Editorial round 2 (`gemini-4-neon-high`, google): APPROVE, 37/40 and 23/25, every dimension at least 4, 35 of 35 guidance spans approved. Round 1 asked for changes to two spans at 36/40 and 23/25. [Editorial record](2026-12-07-kubernetes-basics-module-1.5-moonshot-editorial-round-2.md) |
| Source round | Pass | Fix round 1 supported 49 of 52 reopened claims (KB15-107, KB15-108 and KB15-124 failed). Fix round 2 supported all 17 reopened claims with zero omissions. The receipt supports 129 of 129 claims. [Round 1](2026-12-07-kubernetes-basics-module-1.5-moonshot-round-1-source-verdicts.json) · [Round 2](2026-12-07-kubernetes-basics-module-1.5-moonshot-round-2-source-verdicts.json) · [Receipt](2026-12-07-kubernetes-basics-module-1.5-moonshot-round-2-source-acceptance.json) |
| Lab proofs on kind | Pass | Run 47904352588 on `639af21bc`: 8 of 8 blocks, 42 of 42 statements. |
| Astro build | Pass | Run 47908036676 on `ee5fa9cf0`. |
| Acceptance guard | Fails by construction | The ledger row on `main` binds the accepted page. The landing route resolves it. |

## Blind comparison

The coordinator ran 10 fresh `gemini-4-neon-high` sessions on 5 held-out tasks in both orders, with neutral labels and identical frontmatter stripped. The candidate won 4 of 5 pairs. In the fifth pair one order preferred the candidate and the other was a tie, so it is not a win. The frozen threshold is met as a judge-preference result. It makes no claim about learner speed or error rate. The author never received the held-out tasks.

## Landing and residuals

The coordinator approved landing in principle through the landing route only: a reviewed rebind record first, then the page, seed, ledger row and the KB 1.5 Daily pack re-ground in one change, with the review of record on that PR, when the program-wide rebind slot is free. The KubeDojo lead stages it. The Ukrainian mirror of this lesson will drift from the English page at landing; claude-cto owns that residual on #2291.
