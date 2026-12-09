# Modern DevOps 1.2 fix-2 editorial (#2278)

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google, native AGY, high effort, read-only) |
| Task and run nonce | `turn-kd-39-md12fix2-ed1`, `64fb8a55980a4d8088e2322d8f771cf4` |
| Pinned head | `435373d7c2f897c34eaabfcb7e6f8d545de1b1b9` |
| Page scored | 654 lines, SHA-256 `8b2932433fdcdfb6e652435a8ebf13750eff91d1294918a25723c147cdba9d27` |
| Started UTC | `2026-12-09T06:24:26Z` |
| Finished UTC | `2026-12-09T06:28:59Z` |
| Duration | 262.889 seconds |
| Prompt SHA-256 | `396dbca73f22e62226e622e437057bd96035e267b919b8413a97c0ca0afcbfe3` |
| Sealed reply SHA-256 | `4bc7c41bba7ef5082739de33b37a83a6632e89ff5617776815aa0a27eaf72bd1` |
| Verdict | PASS. Module 34/40. Lab 22/25. Citation gate passed. Material findings: none. |
| Recorded | `2026-12-09T06:32:03Z` |

This is the one editorial call of this repair. It scored the page at the pinned head above. The commit that adds this record does not change the page bytes. It is not the review of record. The reply below is the dispatch result.

Scores: D1 4, D2 4, D3 5, D4 4, D5 5, D6 4, D7 4, D8 4, sum 34/40. L1 4, L2 5, L3 4, L4 5, L5 4, sum 22/25. Every floor holds. All 18 guidance claims are approved.

Three nits are not taken. Adding the ObjectMeta link to the Sources list, shortening the repeated Bash sentence, or renaming Transfer would change the page and void this pass. None of them is material. A later bibliography pass stays with the content owner.

---

## 1. Provenance

- **UTC time (`date -u`)**: `Wed Dec  9 06:24:48 AM UTC 2026`
- **Commit (`git rev-parse HEAD`)**: `435373d7c2f897c34eaabfcb7e6f8d545de1b1b9`
- **Page**: `src/content/docs/prerequisites/modern-devops/module-1.2-gitops.md`
- **Page line count**: `654`
- **Page SHA-256**: `8b2932433fdcdfb6e652435a8ebf13750eff91d1294918a25723c147cdba9d27` (matches the pinned 654-line, expected-digest target)

## 2. Citation gate

**PASS.** The page contains no war stories (all operational examples are explicitly labelled as hypothetical scenarios), traces concrete factual claims—including OpenGitOps principles and glossary terms, Argo CD and Flux behavior and maturity dates, Kubernetes Deployment/Secret/image/admission semantics, Git revert behavior, Docker and Bash recovery rules, and the `ObjectMeta` UID comment on line 483—to cited pinned or official upstream sources, and includes a `## Sources` section (lines 606–650) with 43 entries. One minor bibliographic omission (the inline `ObjectMeta` link at line 483 is not repeated in `## Sources`) is recorded as a NIT below and does not break traceability.

## 3. Scores

### Module Dimensions

- **D1 Learning Outcomes**: 4 — Five measurable outcomes (lines 17–21) use explicit Level 3–6 action verbs and map to teaching and assessment, with only Outcome 1's "Design" verb being slightly broader than the two-file promotion transfer check.
- **D2 Scaffolding and Structure**: 4 — The page links explicit prerequisites (line 13) and builds smoothly from OpenGitOps principles through pull/push delivery, drift and field ownership, repository separation, secrets, rollback, a dated tool snapshot, common mistakes, and quiz to the lab, using explicit cross-section bridges throughout.
- **D3 Active Learning**: 5 — Active learning is woven across the entire page through two in-body `Pause and predict` prompts (lines 56–62, 81–89), five analysis-focused quiz scenarios (lines 218–252), pre-run prediction prompts on every lab step, and a closing transfer scenario (lines 588–596).
- **D4 Real-World Connection**: 4 — Practical failure modes and decisions—incident scaling drift, autoscaler field-ownership conflicts, CI build loops, production commit boundaries, base64 Secret exposure, and mutable refs—are concretely grounded in upstream tool behavior, though the repository-separation comparison transparently notes that its cited source states only the separate-repository side.
- **D5 Assessment Alignment**: 5 — Every stated learning outcome is directly assessed across the scenario-based quiz, progressive lab checks, and transfer prompt, and every solution explains why the observed state occurs, including the accurately bounded rollback and `ObjectMeta` PUT versus `kubectl apply` explanation on line 483.
- **D6 Cognitive Load Management**: 4 — Clear section boundaries, a Mermaid principles diagram (lines 44–52), a text layout for two-file promotion (lines 105–109), and explicit scope notes separating non-executed vendor illustrations from the local exercise manage load well, held back from 5 mainly by the dense single-paragraph recovery block on line 266.
- **D7 Engagement and Motivation**: 4 — The module opens with a crisp incident-scaling dilemma (line 25) and maintains a direct, authoritative, fluff-free tone, with only occasional legalistic phrasing in strictly source-bound passages such as lines 266 and 483.
- **D8 Practitioner Depth**: 4 — Appropriate for `[MEDIUM]`, the module presents theory before mechanics, dedicated patterns with rationale, a six-row Common Mistakes anti-patterns table (lines 207–214), peer comparison tables for pull/push delivery, repository separation, and Argo CD/Flux, and actionable decision advice throughout.

### Lab Dimensions (Hands-On Exercise through Success criteria, lines 254–604)

- **L1 Scenario-Based Design**: 4 — The exercise frames a realistic team workflow (commit baseline replicas, handle live scaling drift, apply and revert a commit, and revert an unapplied digest change) where each task states what to achieve and asks for predictions before revealing hidden solutions.
- **L2 Progressive Difficulty**: 5 — The lab follows a clean warm-up to core challenge to integration to extension arc across Setup, Task 1 (baseline commit/apply), Task 2 (drift, diff, reconcile, UID check), Task 3 (commit, apply, revert, re-apply), and the Stretch (unapplied image digest commit and revert).
- **L3 Understanding Over Memorization**: 4 — Every task asks learners to predict state changes before execution, distinguishes file content, diff exit status, `.spec.replicas`, `.status.readyReplicas`, `.metadata.uid`, and container image readings, and clearly explains on line 483 that restoring the tracked file and applying it are separate steps and that the UID check compares live `.metadata.uid` without calling `kubectl apply` a PUT.
- **L4 Hint and Feedback Quality**: 5 — Every step provides tiered `Concept`, `Mechanism`, and `If you see` recovery hints—including the repaired recovery hint on line 276 matching the exact order of line 266 and the verbatim inspect format string of the setup guard on line 288—paired with `What you should see and why` feedback that reinforces the body sections.
- **L5 Transfer Potential**: 4 — The closing `Transfer` subsection (lines 588–596) generalizes the lab's image-digest verification and the body's two-file promotion scenario to a multi-environment staging/production rollout and asks how to verify non-regression in staging.

### Sums and Floors

- **Module sum**: `34/40` — **Floor holds** (every dimension >= 4; sum >= 33/40).
- **Lab sum**: `22/25` — **Floor holds** (every dimension >= 4; sum >= 21/25).

## 4. Prediction clauses 1-5

- **Clause 1: PASS.** Prediction and transfer cards are optional under the rubric, and this page uses zero standalone prediction-and-transfer card blocks, relying instead on two in-body `Pause and predict` prompts (lines 56–62, 81–89), five exercise pre-run prompts (lines 268, 351, 406, 445, 491), and a single lab-end `### Transfer` reflection prompt inside `## Hands-On Exercise` (lines 588–596). (A NIT is noted below in case `### Transfer` is ever treated as a transfer-card section, where a more descriptive heading and an opening outcome/task sentence would make Clause 1 alignment explicit.)

- **Clause 2: PASS.** Every prompt supplies the conditions needed for a distinct inference, diagnosis, or action without duplicating another prompt or quiz item: line 56 classifies live scaling as drift versus a new declaration under the glossary (distinct from Quiz Q1's repair decision on line 218), line 81 diagnoses autoscaler field-ownership conflict, each exercise pre-run prompt predicts a distinct command effect, and `### Transfer` (line 590) combines two-file promotion with cross-environment live digest verification.

- **Clause 3: PASS.** Every in-body `Pause and predict` prompt places the complete scenario and response instruction ("Write your answer before you open the feedback.") before a closed-by-default `<details><summary>Check your reasoning</summary>` reveal whose feedback explains why the answer follows from the case, and every exercise pre-run prompt and `### Transfer` likewise keeps the answer out of the heading, prompt, and `<summary>` and places its explanation inside closed `<details>` blocks.

- **Clause 4: PASS.** With zero standalone card blocks (within the 0–4 bound), the page places its in-body prediction prompts at the teaching points they reinforce, its per-task prediction prompts before each task's hints and solution, and its `### Transfer` prompt after `### Cleanup` (line 526) and immediately before `### Success criteria` (line 598).

- **Clause 5: PASS.** The page contains no empty transition copy that merely disclaims what a subsequent section covers; scope notes—such as clarifying that the exercise uses local Git and `kubectl apply` rather than Argo CD or Flux (line 29), that vendor YAML samples are not part of the exercise (lines 152, 162, 175), that the lesson does not configure the Secrets Store CSI Driver or use `git reset` (lines 115, 213), and not to apply the unapplied stretch digest (line 489)—all set concrete applicability, task, or safety boundaries.

## 5. Guidance table

| Claim ID | Line | Page advice (summary) | Decision | Reason |
| --- | --- | --- | --- | --- |
| MD12-G001 | 87 | Omit `replicas` from Git when another controller should own the count; do not call that "Git always wins." | approve | Teaches a sound field-ownership practice to prevent autoscaler conflicts without citing this lesson as authority. |
| MD12-G002 | 111 | Put production manifests in a separate repository when production and application committers differ, and review production commits before apply. | approve | Teaches sound separation of commit access and pre-apply review without citing this lesson as authority. |
| MD12-G003 | 119 | Do not commit a Secret manifest carrying secret data; keep credentials out of Git in an access-controlled store. | approve | Teaches a sound security practice grounded in upstream Secret guidance without citing this lesson as authority. |
| MD12-G004 | 131 | Verify snapshot versions, fields, and maturity dates against upstream before relying on them; rows are peers. | approve | Directs learners to verify dated facts directly against upstream sources rather than treating this lesson as authority. |
| MD12-G005 | 144 | Read the Argo CD pipeline-access sentence as scoped to the Argo CD API server, not every controller credential, and separate API-calling from commit-only jobs. | approve | Accurately bounds an upstream security claim and gives sound guidance for separating pipeline credentials without citing this lesson as authority. |
| MD12-G006 | 209 | Compare the Git file, preview, and live spec; commit the live value when review confirms the live change is the new target. | approve | Establishes a sound three-input drift-resolution workflow without citing this lesson as authority. |
| MD12-G007 | 210 | Leave `replicas` out of the manifest when the autoscaler should manage it. | approve | Gives a concise, sound action to avoid fighting an autoscaler over replica count without citing this lesson as authority. |
| MD12-G008 | 211 | Check the Argo CD prune/allow-empty defaults and Flux prune behavior before removing a file. | approve | Directs learners to verify tool-specific deletion semantics from the cited snapshot rows before deleting manifests, without claiming this lesson as authority. |
| MD12-G009 | 212 | Base64 is not encryption; do not commit the manifest carrying secret data. | approve | Teaches sound secret-handling hygiene without citing this lesson as authority. |
| MD12-G010 | 213 | Revert requires a clean working tree and writes a new commit; the revert manual points to `git reset` for discarding uncommitted changes (unused in this lesson). | approve | Distinguishes `git revert` from `git reset` using the upstream manual while clearly stating the lab's scope boundary without citing this lesson as authority. |
| MD12-G011 | 214 | Pin a tag or commit because a remote base at a branch HEAD can change rendered manifests without a local commit. | approve | Teaches a sound supply-chain and reproducibility step grounded in the cited snapshot rationale without citing this lesson as authority. |
| MD12-G012 | 222 | If review confirms 5 was intentional, commit and apply 5; if 2 remains the target, apply the file and re-read the live value. | approve | Gives a sound two-branch operational decision and post-apply check for resolving replica drift without citing this lesson as authority. |
| MD12-G013 | 230 | Use a separate repository to address build-trigger and commit-access risks, recognizing it does not by itself review production commits. | approve | Matches the repository pattern to its actual risks and warns against equating separation with review, without citing this lesson as authority. |
| MD12-G014 | 250 | Do not commit the manifest that carries the secret data. | approve | Gives a clear, sound next step consistent with upstream Kubernetes Secret guidance without citing this lesson as authority. |
| MD12-G015 | 266 | Open a fresh Bash terminal, unset `DOCKER_HOST` and run setup there; unset `DOCKER_CONTEXT` before selecting a `unix://` context and inspecting its endpoint host; keep the terminal because lab identifiers are not exported. | approve | Preserves the exact, safe recovery sequence grounded in cited Docker CLI and Bash manuals without citing this lesson as authority. |
| MD12-G016 | 398 | If rollout times out, inspect the Pod before changing replicas; for an image pull error, check the image reference and registry access. | approve | Teaches a sound Kubernetes rollout-debugging sequence without citing this lesson as authority. |
| MD12-G017 | 528 | Run cleanup in the setup terminal because lab identifiers are unexported shell parameters; if daemon or node ID guards mismatch, stop and recover the original context. | approve | Teaches a safe cleanup procedure backed by the Bash manual and safety guards without citing this lesson as authority. |
| MD12-G018 | 594 | Edit the production file while leaving staging on its current digest, then read both live Deployments after apply to prove staging did not change. | approve | Teaches a sound environment-isolation promotion and verification check without citing this lesson as authority. |

## 6. Findings

- **NIT (line 483 / lines 606–650)**: The inline `ObjectMeta` source link on line 483 is the only cited upstream reference in the body that is not also mirrored in `## Sources` (lines 606–650); adding it to `## Sources` would keep the bibliography complete.
- **NIT (line 266, line 528)**: The Bash manual sentence ("on invocation the shell creates a parameter for each name in the environment it receives...") is repeated twice within the same paragraph on line 266 and again on line 528; tightening the duplicate clause on line 266 would reduce density without losing recovery clarity.
- **NIT (lines 588–590)**: `### Transfer` works well as a lab-end L5 reflection prompt on a zero-card page, but if treated as a transfer-card section under Prediction Clause 1, a more descriptive heading and an explicit opening sentence naming Outcome 1 and the Stretch task would remove ambiguity.

## 7. Verdict

**PASS** — Every module dimension is at least 4 (`34/40` >= `33/40`), every lab dimension is at least 4 (`22/25` >= `21/25`), the citation gate passes, prediction clauses 1–5 all pass, all 18 guidance claims (`MD12-G001`–`MD12-G018`) are approved, and the repaired sentences on lines 266, 276, and 483 preserve the required recovery order, exact inspect format string, and rollback/UID reasoning with zero MATERIAL findings.
