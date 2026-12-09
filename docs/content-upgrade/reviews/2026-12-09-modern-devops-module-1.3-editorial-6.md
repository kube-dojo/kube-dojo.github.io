### 1. Verdict

**APPROVE** (confirmation editorial under ruling MD13P-ED6; not a review of record and not a source verdict).

- **Module sum:** **35/40** (pass threshold: >= 33/40 and every dimension >= 4)
  - D1 Learning Outcomes: **5/5**
  - D2 Scaffolding & Structure: **4/5**
  - D3 Active Learning: **5/5**
  - D4 Real-World Connection: **4/5**
  - D5 Assessment Alignment: **5/5**
  - D6 Cognitive Load Management: **4/5**
  - D7 Engagement & Motivation: **4/5**
  - D8 Practitioner Depth (`[MEDIUM]`): **4/5**
- **Lab sum:** **22/25** (pass threshold: >= 21/25 and every dimension >= 4)
  - L1 Scenario-Based Design: **4/5**
  - L2 Progressive Difficulty: **5/5**
  - L3 Understanding Over Memorization: **4/5**
  - L4 Hint & Feedback Quality: **5/5**
  - L5 Transfer Potential: **4/5**

---

### 2. Provenance

- **HEAD:** `231a5135205108f0b5df3df462cc4d16ca485978` (via `git rev-parse HEAD`, cwd `[redacted]`)
- **Branch:** `agy/turn-kd-38-md13prep-ed6` (via `git rev-parse --abbrev-ref HEAD`, cwd `[redacted]`)
- **Page path:** `src/content/docs/prerequisites/modern-devops/module-1.3-cicd-pipelines.md`
- **Line count:** `616` (via `wc -l src/content/docs/prerequisites/modern-devops/module-1.3-cicd-pipelines.md`, cwd `[redacted]`)
- **Page SHA-256:** `5b02366b4800979b5771899fdc2dd946b55480b40a4f900397f1b8aa1b17afd7` (via `sha256sum src/content/docs/prerequisites/modern-devops/module-1.3-cicd-pipelines.md`, cwd `[redacted]`)
- **Timestamp:** `Wed Dec  9 06:20:34 AM UTC 2026` (via `date -u`, cwd `[redacted]`)
- **Deterministic checks run (read-only, cwd `[redacted]`):**
  - `.venv/bin/python scripts/check_citations.py src/content/docs/prerequisites/modern-devops/module-1.3-cicd-pipelines.md` -> `PASS` (`sources: 21`)
  - `.venv/bin/python scripts/labs/lab_proof.py check scripts/labs/proofs/md-1.3-cicd-pipelines.json` -> bound to `src/content/docs/prerequisites/modern-devops/module-1.3-cicd-pipelines.md` (`5b02366b4800979b5771899fdc2dd946b55480b40a4f900397f1b8aa1b17afd7`), 6 required bash blocks, 30 statements (used for binding check only, not as a factual source)
  - Read-only structure check (inline Python): 0 emojis (only en-dash on line 11 and em-dash on line 89), 9 fenced blocks all tagged and closed, 31 `<details>` / 31 `</details>` balanced.
- **Governing files opened:**
  - `docs/quality-rubric.md`
  - `docs/review-contract.md`
  - `docs/labs/README.md`
  - `agents_extensions/claude/rules/durable-vendor-content.md`
  - `agents_extensions/claude/rules/module-quality.md`
  - `docs/pins/kubernetes.yaml`
  - `docs/content-upgrade/page-completion-plan.md`
  - `docs/content-upgrade/reviews/2026-12-09-modern-devops-module-1.3-source-repair.md` (lines 1–400; scored against section `Ed4 repair`, including `Diagrams`)

---

### 3. Citation Gate

**PASS** — Failing lines: **none**.

- No unsourced war story (line 27 is explicitly labeled `**Hypothetical scenario:**`).
- Concrete factual claims across CI/CD definitions (lines 35–39), Kubernetes image tags/digests and OCI descriptors (lines 67–69), the dated tool snapshot (lines 89–108), Deployment strategies and OpenGitOps principle 3 (lines 140–161), and GNU coreutils/Bash command behavior (lines 75, 189, 259–265) carry inline upstream citations.
- `## Sources` is present (lines 590–612) with 21 primary sources; `scripts/check_citations.py` returns `PASS`.

---

### 4. Module Score Table

| Dimension | Score | Line evidence | Rationale |
| --- | --- | --- | --- |
| D1 Learning Outcomes | 5/5 | Lines 17–23, 581–588 | Five measurable outcomes using action verbs (`Apply`, `Explain`, `Distinguish`, `State`, `Compare`, `contrast`, `Decide`, `show`) spanning Bloom's L3–L5, with explicit scope limits (line 20). Every outcome is taught, practised, and assessed. |
| D2 Scaffolding & Structure | 4/5 | Lines 13, 29, 31–185, 249–588 | Clean progression from prerequisites (Modules 1.1–1.2) through CI/CD stopping points, content identity, worked verbal walkthrough (`notes.txt`, line 75) before hands-on practice (`artifact.txt`), dated tool snapshot, Deployment strategies vs GitOps pull, Patterns, Decision guide, Quiz, and Exercise, with explicit narrative bridges (lines 29, 65, 87, 138, 251). Held at 4 because Table 2 (Trivy/Cosign, lines 105–108) briefly intervenes between Table 1 (CI products) and the CI stages/jobs diagram (lines 110–128). |
| D3 Active Learning | 5/5 | Lines 54–61, 148–155, 205–247, 314–321, 357–364, 408–415, 515–524, 568–579 | Active learning is woven throughout: two in-body `Pause and predict` prompts, three in-exercise `Predict` prompts, six reasoning-focused Quiz questions, a four-task fault-and-recovery exercise with tiered hints before command reveals, a Stretch extension, and a Transfer card. |
| D4 Real-World Connection | 4/5 | Lines 27, 67–69, 132–134, 142–163, 175–185, 189, 191–203 | Anchored in concrete production failure modes and tradeoffs: rebuilt artifacts reusing names, `:latest` tracking/rollback hazards, Recreate upgrade gaps vs manual-delete ReplicaSet behavior (and StatefulSet alternative), `maxUnavailable=0` + `maxSurge=0` refusal, `revisionHistoryLimit=0` erasing rollback history, external push vs OpenGitOps pull, and GNU vs non-GNU `sha256sum` portability. Held at 4 because the hands-on rehearsal uses a local file stand-in rather than a live cluster/registry (appropriate to stated scope). |
| D5 Assessment Alignment | 5/5 | Lines 19–23, 54–61, 148–155, 205–247, 269–588 | Complete constructive alignment: every one of the 5 stated outcomes maps to scenario/reasoning Quiz items (Quizzes 1–6), in-body/in-lab predictions, hands-on tasks, Transfer, and Success criteria. Every answer explains *why*, not just *what*. |
| D6 Cognitive Load Management | 4/5 | Lines 41–52, 75–85, 93, 97–128, 175–185 | Good chunking and dual coding: three integrated visual aids (ASCII CI/CD handoff at lines 41–50; Mermaid checksum gate at lines 77–83; Mermaid Build/Test/Deploy parallel jobs at lines 112–128) paired with adjacent prose; acronyms (`CRD`, `IaC`, `SBOM`, `CVE`) expanded on first use (line 93); worked verbal example (`notes.txt`) precedes the Bash lab. Held at 4 due to a few dense multi-concept paragraphs (lines 142, 144, 159). |
| D7 Engagement & Motivation | 4/5 | Lines 27–29, 31–185, 187–203 | Crisp, respectful, engineering-first voice with purposeful signposting, concrete numerical examples (30% `maxUnavailable`/`maxSurge` -> 70%/130%), and zero filler, emojis, or meta-audit phrasing. Held at 4 for occasional terse phrasing (e.g., `runs cp copy files` on line 85). |
| D8 Practitioner Depth (`[MEDIUM]`) | 4/5 | Lines 89–108, 142–163, 165–171, 173–185, 191–203 | Meets every `[MEDIUM]` level-4 criterion: dedicated `## Patterns` (lines 165–171), `## Common Mistakes` (lines 191–203), `## Decision guide` (lines 173–185), and durable-spine/dated-skin `## Tool snapshot` (lines 89–108). Explains *why* before *how* throughout (e.g., why both-zero RollingUpdate fields close both openings, why Recreate's gap does not hold on manual delete). |

---

### 5. Lab Score Table

| Dimension | Score | Line evidence | Rationale |
| --- | --- | --- | --- |
| L1 Scenario-Based Design | 4/5 | Lines 251, 271, 308, 355, 406, 460, 528 | Concrete gatekeeper scenario (`artifact.txt` rebuilt under the same name), with task stems stating *what* to achieve and hiding exact commands inside the third `<details>` tier; Task 4 deliberately introduces a corrupted state (overwritten file + wrong pointer) requiring verified restoration. Held at 4 because the local single-file rehearsal has one canonical Bash path. |
| L2 Progressive Difficulty | 5/5 | Lines 269–579 | Smooth progression from Setup -> Task 1 (hash and store) -> Task 2 (refuse changed file) -> Task 3 (promote stored bytes and write pointer after check) -> Task 4 (inject fault on file and pointer, verify drift, restore bytes, re-verify, restore pointer) -> Stretch (`checkout.txt` name reuse) -> Cleanup -> Transfer (cluster image digest drift). |
| L3 Understanding Over Memorization | 4/5 | Lines 314–321, 357–364, 408–415, 391–397, 444–451, 488–508, 515–524, 568–579 | Three embedded `Predict` prompts (including "what fails if you copy the working file instead of the stored file?" at line 408), behavioral checksum gates inside `if` branches rather than existence checks, `What you should see and why` explanations after every task, plus Stretch and Transfer reasoning checks. |
| L4 Hint & Feedback Quality | 5/5 | Lines 267, 273–304, 310–351, 366–402, 417–456, 462–513, 530–566 | Every operational step pairs `Before you run it` preconditions, symptom-to-cause `If you see` diagnostics (including empty `$digest` in a fresh shell at line 366, `overwrite did not change checksum` vs `checksum mismatch` at line 462, and `refusing cleanup` at line 530), three-tier Concept -> Approach -> Command hints, non-terminating `false` failure handling so the learner's shell stays open, and `What you should see and why` reinforcement. |
| L5 Transfer Potential | 4/5 | Lines 251, 351, 515–524, 568–579 | Explicitly separates the local `sha256sum` stand-in from OCI image digests and Cosign signatures, extends the gate to a second file (`checkout.txt`) in Stretch, and explicitly generalizes to checking a running Kubernetes container image digest after a tag (`login-service:1`) is moved in Transfer. |

---

### 6. Prediction and Transfer Clause Table

- **Reviewed revision and digest:** `231a5135205108f0b5df3df462cc4d16ca485978`, SHA-256 `5b02366b4800979b5771899fdc2dd946b55480b40a4f900397f1b8aa1b17afd7`
- **Card heading and opening outcome/task line:** `### Transfer` (line 568); line 570: `This practises the outcome on a moved tag versus a digest. The exercise stored bytes under a checksum. A second environment that verifies an image digest cannot see this directory.`
- **Card count and placement:** 1 card (lines 568–579), placed after `### Cleanup` (lines 526–566) and immediately before `### Success criteria` (line 581).

| Clause | Result | Page lines and evidence |
| --- | --- | --- |
| 1. Heading and outcome or task | PASS | Line 568 uses dedicated heading `### Transfer`; line 570 explicitly names the stated outcome ("a moved tag versus a digest", Outcome 5 on line 23) and connects it to the exercise's checksum store. |
| 2. Distinct reasoning and preserved content | PASS | Transfer (lines 572–579) tests detecting cluster runtime digest drift after `login-service:1` is rebuilt and refusing to re-pull the tag as promoted bytes — distinct from Pause 1 (lines 54–61, CI/CD stopping points), Pause 2 (lines 148–155, `maxSurge`/`maxUnavailable`/Recreate), Quiz 5 (lines 235–240, omitted tag and manifest identity choice), Task 1–3 Predict prompts (lines 314–321, 357–364, 408–415, local file checksum mechanics), and Stretch (lines 515–524, second local file `checkout.txt`). No duplicates; no lost content. |
| 3. Card and in-body prompt order, feedback and rendered disclosure | PASS | Complete prompt precedes closed `<details>` with a descriptive, non-leaking `<summary>` and explanatory *why* feedback on Transfer (lines 572–579), Pause 1 (lines 54–61), Pause 2 (lines 148–155), Task 1–3 Predict prompts (lines 314–321, 357–364, 408–415), and Stretch (lines 515–524). |
| 4. Count and placement | PASS | 1 card (within 0–4), placed after all exercise tasks and Cleanup (lines 526–566) and immediately before `### Success criteria` (line 581). |
| 5. Transition and scope copy | PASS | Scope statements (lines 29, 251, 570) and bridges (lines 65, 87, 138) inform applicability, environment requirements, or task boundaries rather than disclaiming what the next section covers. |

---

### 7. Guidance Table

| Claim ID | Line | Premise verdicts | Advice follows premises (sound?) |
| --- | --- | --- | --- |
| MD13-G002 | 71 | P1: Sound. P2: Sound. | **Sound.** From mutable tags vs fixed digests (P1) and omitted tags defaulting to `:latest` with production rollback/tracking warnings (P2), it follows directly not to rely on a movable tag, not to omit the tag, to specify a digest or intentional tag, and to promote the fixed digest when bytes must not change. |
| MD13-G001 | 130 | P1: Sound. P2: Sound. P3: Sound. P4: Sound. | **Sound.** Each of the four selection clauses maps directly to the corresponding product's run shape in P1–P4 (GitHub Actions workflow jobs on VM runner/container, GitLab CI stages/jobs in root `.gitlab-ci.yml`, Tekton `Task` executing as a `Pod`, Argo Workflows container step in a Kubernetes CRD), with Jenkins's generic use list cleanly excluded from run-shape selection. |
| MD13-G003 | 134 | P1: Sound. P2: Sound. P3: Sound. | **Sound.** P1 establishes digest verification of retrieved content; P2 establishes Trivy's vulnerability/misconfiguration scanning role; P3 establishes Cosign's signing, verification, and OCI registry storage role. Keeping scanning and signing separate from file checksum identity follows directly. |
| MD13-G006 | 163 | P1: Sound. P2: Sound. | **Sound.** P1 defines OpenGitOps principle 3 as software agents automatically pulling desired state declarations from the source, so an external API apply is not principle 3. P1 and P2 together separate Deployment Pod replacement (`Recreate`/`RollingUpdate`) from principle 3's pull mechanism. |
| MD13-G007 | 253 | P1: Sound. P2: Sound. | **Sound.** P1 defines `sha256sum` as printing/checking file SHA256 checksums and P2 defines Cosign as signing, verifying, and storing signatures in an OCI registry; therefore a `sha256sum` checksum is not a Cosign signature and should not be called one. |
| MD13-G008 | 421 | P1: Sound. P2: Sound. | **Sound.** Because `cp` copies source bytes to a separate destination unaffected by later overwrites of the working file (P2) and `sha256sum` checksums the file it reads (P1), copying the stored file and checksumming that copy verifies the promoted file matches the recorded checksum. |

---

### 8. Material Findings

None.

---

### 9. Non-Material Nits

1. **Lines 82, 85 (`cp copy files` wording):** `onward["cp copy files"]` in the Mermaid flowchart and `The Yes edge runs cp copy files.` read slightly abruptly (echoing the `cp(1)` synopsis). The gate logic is clear and accurate, so this is non-blocking; phrasing like `cp (copy file)` / `runs cp to copy the file` would read more smoothly on a future edit.
2. **Lines 105–128 (ordering between Snapshot tables and CI diagram):** Table 2 (Trivy/Cosign, lines 105–108) sits between Table 1 (CI/workflow products, lines 97–103) and the CI stages/jobs prose and Mermaid diagram (lines 110–128). Keeping the two tables consecutive satisfies line 93 ("Two tables follow") and pairs the diagram with line 130's CI advice, so this is only minor flow friction.
3. **Lines 488–508 (Task 4 `ok` shell variable on manual re-run):** `ok=1` is set in the `else` branch (line 493) without clearing `ok` first. The authored linear run and first-run failure path work cleanly (because `ok` starts unset), and `lab_proof` passes; resetting `ok=0` in the `then` branch would guard the edge case where a learner runs Task 4 once successfully and then manually edits line 484 to `v1` and re-runs Task 4 in the same shell.

---

### 10. Stated Learning Outcomes Coverage

**Yes — every stated learning outcome (lines 19–23) is taught and practised/assessed:**

1. **Outcome 1 (line 19 — CI / continuous delivery / continuous deployment stopping points):**
   - *Taught:* `## Three names` (lines 31–52, including ASCII handoff diagram), `## Patterns` (line 167).
   - *Practised/Assessed:* Pause and predict 1 (lines 54–61), Quiz 1 (lines 207–212), Success criterion 1 (line 583).
2. **Outcome 2 (line 20 — checksum identity on one file; Trivy vs Cosign differences without running them):**
   - *Taught:* `### One file, in words` + Mermaid gate diagram (lines 73–85), `## Tool snapshot` Table 2 and contrast (lines 105–108, 132–134), `## Common Mistakes` (lines 193, 203).
   - *Practised/Assessed:* Quiz 2 (lines 214–219), Hands-On Exercise Tasks 1–4 + Stretch (lines 249–524), Success criteria 3 and 6 (lines 585, 588).
3. **Outcome 3 (line 21 — GitHub Actions, GitLab CI, Tekton, Argo Workflows by run shape; Jenkins listed uses):**
   - *Taught:* `## Tool snapshot` prose (line 95), Table 1 (lines 97–103), stages/jobs Mermaid diagram (lines 110–128), `**Lesson advice.**` MD13-G001 (line 130).
   - *Practised/Assessed:* Quiz 4 (lines 228–233), Success criterion 4 (line 586).
4. **Outcome 4 (line 22 — Recreate vs RollingUpdate, canary across Deployments, Recreate manual-delete exception, `revisionHistoryLimit` 0, contrast with OpenGitOps principle 3):**
   - *Taught:* `## How a Deployment replaces Pods` (lines 136–163), `## Patterns` (line 171), `## Decision guide` (lines 177–183), `## Common Mistakes` (lines 197–201).
   - *Practised/Assessed:* Pause and predict 2 (lines 148–155), Quizzes 3 and 6 (lines 221–226, 242–247), Success criterion 5 (line 587).
5. **Outcome 5 (line 23 — tag vs digest promotion decision; gate refusing promotion on checksum change):**
   - *Taught:* `## Name the bytes before you promote them` (lines 63–85), `## Patterns` (line 169), `## Decision guide` (lines 184–185), `## Common Mistakes` (lines 193–195).
   - *Practised/Assessed:* Quiz 5 (lines 235–240), Hands-On Exercise Tasks 2–3 (lines 353–456), `### Transfer` (lines 568–579), Success criteria 2 and 6 (lines 584, 588).
