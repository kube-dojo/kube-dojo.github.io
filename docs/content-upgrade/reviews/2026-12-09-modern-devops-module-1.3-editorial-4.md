# Modern DevOps 1.3 fourth editorial (#2278)

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google, native AGY, high effort, read-only) |
| Task and run nonce | `turn-kd-38-md13prep-ed4`, `ecd658239ee5472f84f51b25be8b20d4` |
| Pinned head | `bfcfcc940518425ccd5b22cfdc5f50707390553d` |
| Page | 582 lines, SHA-256 `15221a8b2df3f9297fc86970f426b70fffffc77575fda512e6ac62e4ef89623e` |
| Started UTC | `2026-12-09T04:54:54.567584+00:00` |
| Finished UTC | `2026-12-09T05:00:35.550345+00:00` |
| Duration | 331.23 seconds |
| Prompt SHA-256 | `63bce204c553346100a77adb4deead37052788f4b12ecf4970716776b462bbc0` |
| Dispatch result SHA-256 | `2308c6962ed54370c23ca3d348d9e67c696e1857ee1b0d794bfb17ef17a0281b` |
| Return code | 0 |
| Recorded UTC | `2026-12-09T05:03:26Z` |
| Verdict | NEEDS_CHANGES. Module 30/40 (D1 4, D2 4, D3 4, D4 4, D5 4, D6 4, D7 3, D8 3). Lab 19/25 (L1 4, L2 4, L3 4, L4 3, L5 4). Citation Gate passed. Prediction clauses 1 through 5 passed. Guidance G002, G003, G006, G007 and G008 sound. G001 unsound. |

The reply below is the dispatch result, verbatim. Filesystem locations in the reply are already `[redacted]`. This is the one further editorial granted after the third editorial, scored on the 582-line page at the pinned head above. It is not the review of record. The floors failed. The stop condition forbids another repair and forbids review of record until the driver decides. The page bytes were not changed after this call. `date -u` at record time printed `Wed Dec  9 05:03:26 AM UTC 2026`.

---

### 1. Verdict

**NEEDS_CHANGES**

- **Module**: `30/40` — **FAIL** (threshold: every dimension >= 4 and sum >= 33/40).
  - `D1 4`, `D2 4`, `D3 4`, `D4 4`, `D5 4`, `D6 4`, `D7 3`, `D8 3`
- **Lab**: `19/25` — **FAIL** (threshold: every dimension >= 4 and sum >= 21/25).
  - `L1 4`, `L2 4`, `L3 4`, `L4 3`, `L5 4`

*(Read-only editorial on the repaired 582-line page; not a review of record and not a source verdict.)*

---

### 2. Provenance

- **HEAD**: `bfcfcc940518425ccd5b22cfdc5f50707390553d`
- **Branch**: `agy/turn-kd-38-md13prep-ed4`
- **Working directory**: `[redacted]`
- **Page path**: `src/content/docs/prerequisites/modern-devops/module-1.3-cicd-pipelines.md`
- **Line count**: `582` (`wc -l`)
- **Page SHA-256**: `15221a8b2df3f9297fc86970f426b70fffffc77575fda512e6ac62e4ef89623e` (`sha256sum`)
- **Timestamp (`date -u`)**: `Wed Dec  9 04:55:16 AM UTC 2026`
- **Governing files opened**:
  - `src/content/docs/prerequisites/modern-devops/module-1.3-cicd-pipelines.md`
  - `docs/quality-rubric.md`
  - `docs/review-contract.md`
  - `docs/labs/README.md`
  - `agents_extensions/claude/rules/durable-vendor-content.md`
  - `agents_extensions/claude/rules/module-quality.md`
  - `docs/pins/kubernetes.yaml`
  - `docs/content-upgrade/page-completion-plan.md`
  - `docs/content-upgrade/reviews/2026-12-09-modern-devops-module-1.3-source-repair.md` (section `Ed3 repair`, lines 1–436; read to line 460 to confirm section boundary)
  - Sibling frontmatter slug check (`head -n 10`): `src/content/docs/prerequisites/modern-devops/module-1.1-infrastructure-as-code.md`, `module-1.2-gitops.md`, `module-1.4-observability.md`

---

### 3. Citation Gate

**PASS**

- **Failing lines**: None.
- **Check summary**: No unsourced war story (line 27 is explicitly labeled `**Hypothetical scenario:**`). Concrete factual claims about CNCF glossary boundaries (lines 35–39), Kubernetes images and OCI descriptors (lines 67–69), pinned vendor tools (lines 85–98), Kubernetes Deployments (lines 110–129), OpenGitOps v1.0.0 principle 3 (line 131), and Bash/GNU coreutils behavior (lines 75, 160, 230–236) trace to inline links and the 21-entry `## Sources` section (lines 556–578). Canonical complexity banner (`> **Complexity**: \`[MEDIUM]\``, line 9), required section order, zero emojis, and dated volatile snapshot (lines 79–81) are present.

---

### 4. Module Score Table

| Dimension | Score | Line evidence | Rationale |
| --- | --- | --- | --- |
| D1 Learning Outcomes | 4/5 | Lines 17–23 | Five measurable action-verb outcomes (`Apply`, `Explain`, `Distinguish`, `Compare`/`contrast`, `Decide`/`show`), including Bloom's 4–5 targets (Outcomes 4–5), all delivered by the page. Held at 4 because Outcome 3 (line 21) frames tool differentiation around source-artifact trivia ("by how each pinned page arranges a run, and distinguish Jenkins by the uses its pinned README lists"). |
| D2 Scaffolding & Structure | 4/5 | Lines 13, 29, 31–156, 75, 220 | Clear logical arc from CI/CD stopping points to byte identity, worked file walkthrough (`One file, in words`, line 75) before the Bash lab, two-axis dated tool snapshot, Deployment replacement vs GitOps pull, Patterns, Decision guide, Mistakes, Quiz, and Exercise. Integrates Modules 1.1 and 1.2 without re-teaching them. Held at 4 by a minor bridge mismatch (line 77 previews scanner/signer, then lines 85–93 open with Jenkins/CI products) and no expertise-reversal differentiation. |
| D3 Active Learning | 4/5 | Lines 54–61, 118–125, 176–218, 285–292, 328–335, 379–386, 481–490, 534–545 | Strong active touchpoints throughout: two in-body `Pause and predict` prompts, three in-exercise `Predict` prompts, hidden `Command hint` blocks, `Stretch`, `Transfer`, and five scenario-based quiz items (1, 2, 3, 5, 6). Held at 4 because Quiz 4 (lines 200–202) is pure table-recall matching and there is no open-ended design challenge. |
| D4 Real-World Connection | 4/5 | Lines 27, 67–71, 112–133, 137–156, 162–174 | Grounded operational consequences and failure modes: reused filenames, movable tags vs fixed digests, `:latest` rollback hazards, Recreate upgrade gap vs manual-delete ReplicaSet immediate replacement (and StatefulSet for at-most-one), RollingUpdate `maxUnavailable`/`maxSurge` rounding and both-0 refusal, `revisionHistoryLimit: 0` losing rollback, outside API apply vs GitOps pull, and scan/signature/checksum separation. All six Common Mistakes tie to realistic operational choices. Held at 4 because MD13-G001's Jenkins selection rule (line 100) and the `Blue-green` placeholder (lines 127, 152) break real-world decision utility. |
| D5 Assessment Alignment | 4/5 | Lines 19–23, 54–61, 118–125, 176–218, 220–554 | Every stated outcome maps to teaching, practice, assessment, and `- [ ]` success criteria (lines 549–554). Quizzes 1, 2, 3, 5, and 6, both Pauses, all three Predicts, Stretch, and Transfer test Bloom's 4–5 analysis/evaluation with causal feedback. Held at 4 because Quiz 4 (lines 200–202) is Bloom's Level 1 recall matching of verbatim table phrases with a bare label answer and relies on process of elimination for Jenkins. |
| D6 Cognitive Load Management | 4/5 | Lines 41–52, 75, 83, 87–98, 112–129 | Good chunking, clear section boundaries, acronyms (`CRD`, `IaC`, `SBOM`, `CVE`) defined before first table use (line 83), clean inline-labeled ASCII diagram integrated with text (lines 41–52), two orthogonal snapshot tables, and worked verbal example before hands-on Bash. Held at 4 by three dense 8–11 sentence Deployment paragraphs (lines 112, 114, 129) and only one small diagram across the whole page. |
| D7 Engagement & Motivation | 3/5 | Lines 21, 37, 85, 100, 106, 127, 151–152, 202, 549 | Respectful and readable, but fails D7=4 ("Conversational, authoritative, well-paced explanation") because prose repeatedly breaks out of curriculum voice into defensive meta-commentary about what captured pages or sentences say or omit ("pinned page", "that sentence", "on the pages quoted here", `## What the Deployment page says about replacement`, "point to the glossary sentence"). |
| D8 Practitioner Depth (`[MEDIUM]`) | 3/5 | Lines 85, 100, 127, 135–156, 162–174 | Structural elements for `[MEDIUM]` exist (`Patterns`, `Decision guide`, `Common Mistakes`, why-before-how on Deployments and digests), but practitioner decision guidance fails in two places: (1) `MD13-G001` (line 100) gives a non-discriminating Jenkins selection rule ("Use Jenkins when the work is that README's list: building, tests, static analysis, or deployment", which overlaps GitHub Actions and GitLab CI), and (2) `## Decision guide` line 152 puts `Blue-green` in a `Decision / What you accept` table only to remark that a glossary sentence omits a traffic rule. |
| **Sum** | **30/40** | | Fails per-dimension floor on D7 (3) and D8 (3) and total floor (< 33/40). |

---

### 5. Lab Score Table

| Dimension | Score | Line evidence | Rationale |
| --- | --- | --- | --- |
| L1 Scenario-Based Design | 4/5 | Lines 222, 242, 279, 326, 377, 431 | Clear artifact-gate scenario (`artifact.txt` rebuilt under the same name), honestly bounded as a local Bash stand-in. Each task states WHAT to achieve while keeping exact commands inside the third collapsed `<details>` hint. Held at 4 because Setup starts clean rather than pre-broken and tasks follow a single linear path. |
| L2 Progressive Difficulty | 4/5 | Lines 240–532 | Smooth step-by-step curve: Setup -> store under checksum (Task 1) -> overwrite and refuse (Task 2) -> promote stored copy and write pointer on match (Task 3) -> corrupt both file and pointer, detect, and restore (Task 4) -> optional `Stretch` with a second file reusing the name (lines 481–490) -> guarded `Cleanup` (lines 492–532). |
| L3 Understanding Over Memorization | 4/5 | Lines 285–292, 328–335, 379–386, 479, 481–490, 534–545 | Three embedded `Predict` checkpoints (including Task 3's "what fails if you copy the working file"), causal `What you should see and why` blocks after every step, `Stretch`, and cluster-digest `Transfer`. |
| L4 Hint & Feedback Quality | 3/5 | Lines 226, 238, 388, 421, 433, 459–463, 473 | Three-tier hints (`Concept` -> `Approach` -> `Command`) and `If you see` blocks are well structured, but two execution/feedback defects break the error loop: (1) Task 4 line 461 prints `"checksum mismatch"` when `test "$broken" = "$digest"` is **true** (a match, not a mismatch), contradicting line 433's troubleshooting; (2) `exit 1` at lines 421, 462, and 473 terminates the learner's interactive shell (destroying `LAB_DIR` and `digest`) in direct conflict with line 226 ("Run every block in the same shell") and the in-shell recovery steps at lines 388 and 433. |
| L5 Transfer Potential | 4/5 | Lines 481–490, 534–545 | Explicitly generalizes the file-checksum gate to a second file (`checkout.txt` in `Stretch`) and transfers the principle to a cluster running an image from a moved tag (`login-service:1`) vs yesterday's promoted digest (`Transfer`), stating the exact boundary between a local checksum and an OCI digest/signature. |
| **Sum** | **19/25** | | Fails per-dimension floor on L4 (3) and total floor (< 21/25). Fixing M3 restores L4's feedback loop to 5/5 (bringing lab to 21/25). |

---

### 6. Prediction and Transfer Clause Table

| Field | Evidence |
| --- | --- |
| Reviewed page revision and digest | `bfcfcc940518425ccd5b22cfdc5f50707390553d`, SHA-256 `15221a8b2df3f9297fc86970f426b70fffffc77575fda512e6ac62e4ef89623e` |
| Card heading and opening outcome or task line | `### Transfer` (line 534); opening sentence (line 536): `This practises the outcome on a moved tag versus a digest.` |
| Card count and placement | 1 card (`lines 534–545`), placed after `### Cleanup` (lines 492–532) and before `### Success criteria` (lines 547–554). |

| Clause | Result | Page lines and evidence |
| --- | --- | --- |
| 1. Heading and outcome or task | **PASS** | Dedicated heading `### Transfer` (line 534); opening sentence (line 536) explicitly names the stated outcome ("a moved tag versus a digest", Outcome 5). |
| 2. Distinct reasoning and preserved content | **PASS** | Line 538 tests post-deployment cluster drift diagnosis (comparing the cluster's running image digest against yesterday's promoted digest after `login-service:1` is overwritten, and refusing to re-pull the tag). Distinct from Quiz 5 (line 207, manifest authoring / omitted tag vs pre-promotion pinning), Stretch (line 483, second local file), and Tasks 1–4. |
| 3. Card and in-body prompt order, feedback and rendered disclosure | **PASS** | Transfer prompt (line 538) precedes closed `<details>` (lines 540–545); non-leaking summary (`How you check the running image`, line 541); causal feedback (line 543). All in-body prompts — Pause 1 (54–61), Pause 2 (118–125), Predicts in Tasks 1–3 (285–292, 328–335, 379–386), and Stretch (483–490) — place the complete prompt before a closed `<details>` with non-leaking summaries and explanatory feedback. |
| 4. Count and placement | **PASS** | 1 card (within 0–4), placed after all exercise tasks and Cleanup (line 532) and immediately before `### Success criteria` (line 547). |
| 5. Transition and scope copy | **PASS** | Scope boundaries at lines 29 (local Bash/coreutils userland requirement and excluded cluster/CI setup), 77 (why volatile product facts live in the dated snapshot), and 536 (local directory vs second cluster environment) inform learner applicability and task limits rather than disclaiming the next section. |

---

### 7. Guidance Table

| Claim ID | Line | Premise verdicts | Does the advice follow? (Sound?) |
| --- | --- | --- | --- |
| MD13-G002 | 71 | **P1**: Sound (Kubernetes images docs distinguish mutable tags from fixed digests). **P2**: Sound (Kubernetes images docs state omitted tags default to `latest` and advise avoiding `:latest` in production). | **Yes — sound.** Avoiding movable/omitted tags and promoting a fixed digest when bytes must not change follows directly from P1 and P2. |
| MD13-G001 | 100 | **P1–P5**: Individually sound as descriptions of what each pinned intro/README states. | **No — unsound.** P3 ("building, tests, static analysis, or deployment") is a generic CI use list shared by GitHub Actions (line 89) and GitLab CI (line 90), not a discriminating selection criterion; advising *"Use Jenkins when the work is that README's list: building, tests, static analysis, or deployment"* does not follow from P1–P5. Framing tool selection as *"Pick the product whose page matches the shape of the work"* also conflates documentation wording with architectural choice. |
| MD13-G003 | 104 | **P1**: Sound (OCI descriptor v1.1.1 requires `digest` and says retrieved content should be verified against it). **P2**: Sound (Trivy v0.77.0 README lists targets and vulnerability/IaC misconfiguration scanners). **P3**: Sound (Cosign v3.1.6 README lists signing, verification, and OCI registry storage). | **Yes — sound.** Keeping digest verification, security/misconfiguration scanning, and registry signing/verification as separate jobs follows directly from P1–P3. |
| MD13-G006 | 133 | **P1**: Sound (OpenGitOps v1.0.0 principle 3 states agents automatically pull desired state). **P2**: Sound (OpenGitOps v1.0.0 does not define `push`). **P3**: Sound (Kubernetes Deployment docs describe Pod replacement, not OpenGitOps principle 3). | **Yes — sound.** Distinguishing external API apply and Deployment replacement strategies (`Recreate`/`RollingUpdate`) from OpenGitOps principle 3 follows directly from P1–P3. |
| MD13-G007 | 224 | **P1**: Sound (Debian `sha256sum(1)` prints or checks SHA256 checksums). **P2**: Sound (Cosign v3.1.6 README describes signing/verification/storage in an OCI registry, not a `sha256sum` checksum). | **Yes — sound.** Not calling a `sha256sum` checksum a Cosign signature follows directly from P1 and P2. |
| MD13-G008 | 392 | **P1**: Sound (`sha256sum(1)` checksums the files it reads). **P2**: Sound (`cp(1)` copies source files to a destination, creating a separate destination file). | **Yes — sound.** Copying the preserved stored file rather than an overwritten working file, then checksumming the copy to confirm the recorded identity, follows from P1 and P2. |

---

### 8. Material Findings

#### M1 — Unsound Jenkins selection rule (`MD13-G001`), recall-only Quiz 4, and non-decision `Blue-green` row (D8, D1/D5)
- **Lines**: `21`, `85`, `100`, `127`, `151–152`, `200–202`, `552`
- **What is wrong**:
  1. Line 100 (`MD13-G001`) advises: *"Use Jenkins when the work is that README's list: building, tests, static analysis, or deployment."* That advice does not follow from P1–P5 because GitHub Actions (line 89) and GitLab CI (line 90) also build, test, and deploy.
  2. Outcome 3 (line 21) and Quiz 4 (lines 200–202) reduce tool comparison to memorizing what each captured README mentions or omits ("Third, Jenkins, from the use list on its README, not from a run structure that README does not state"), making Quiz 4 a Bloom's Level 1 recall match with a bare label answer.
  3. `## Decision guide` line 152 puts `Blue-green` in a `Decision | What you accept` table only to state: *"The continuous-delivery glossary names blue-green releases. You do not get a traffic rule from that sentence."* No stated outcome requires blue-green, and the row gives zero practitioner tradeoff.
- **Learner-visible effect**: A learner cannot use the tool-selection advice to choose or defend Jenkins vs GitHub Actions / GitLab CI in a real design review, is tested on README trivia rather than architectural differences, and encounters a dead-end meta-commentary row in the Decision guide.
- **Smallest repair**:
  - Revise `MD13-G001` (line 100) and line 85 so they distinguish the four products whose docs specify execution models (hosted/container workflows, repo-root stage pipelines, Kubernetes Task-as-Pod pipelines, Kubernetes CRD container workflows) and honestly note that Jenkins is listed here for general build/test/static-analysis/deploy automation rather than pretending that generic use list is a reason to pick Jenkins over GitHub Actions or GitLab CI.
  - Update Outcome 3 (line 21), Quiz 4 (lines 200–202), and Success criterion 4 (line 552) to test distinguishing execution models (analysis with an explanatory answer, lifting D5 toward 5/5) rather than matching a pinned README's omissions.
  - Remove the `Blue-green` row from `## Decision guide` (line 152) and trim the "name without a traffic rule" meta-remarks at lines 37, 127, and 151 to a direct technical boundary (e.g., separate Deployments per release establish the canary split, while traffic-routing percentages are configured outside the Deployment object).

#### M2 — Pervasive source-audit meta-prose instead of authoritative teaching voice (D7)
- **Lines**: `21`, `37`, `85`, `100`, `106`, `127`, `151–152`, `202`, `549`
- **What is wrong**: Across the body, headings, decision table, quiz, and success criteria, the lesson repeatedly talks about its own cited documents and sentences instead of teaching the engineering concepts directly:
  - Line 21: *"by how each pinned page arranges a run, and distinguish Jenkins by the uses its pinned README lists"*
  - Line 37: *"That page names those strategies. It does not describe how traffic moves between them, so you cannot choose a percentage from that sentence."*
  - Line 100: *"Pick the product whose page matches the shape of the work... Do not describe one project with another project's page."*
  - Line 106: `## What the Deployment page says about replacement`
  - Line 127: *"The sentence does not state a traffic percentage, so the split size is not something you can read off it... Blue-green, on the pages quoted here, is a name without a traffic rule."*
  - Line 549: *"You can point to the glossary sentence that ends CI at a tested artifact, the sentence that deploys automatically into an acceptance environment, and the sentence that deploys finished software directly to production."*
- **Learner-visible effect**: The module reads like a defensive citation-audit memo rather than an authoritative `[MEDIUM]` DevOps lesson, distracting learners with document-scope disclaimers instead of clear mental models and pushing D7 below the 4/5 floor.
- **Smallest repair**: Rewrite those meta-document phrases into direct, authoritative technical statements while keeping every citation link and scope boundary intact (for example, rename line 106 to a concept heading such as `## Deployment replacement strategies`, state scope limits in engineering terms rather than "from that sentence", and frame line 549 around identifying which CI/CD stage has finished for a change rather than pointing to glossary sentences).

#### M3 — Task 4 inverted error message and `exit 1` killing the learner's interactive shell (L4)
- **Lines**: `226`, `388`, `421`, `433`, `459–463`, `473`
- **What is wrong**:
  1. In Task 4 (lines 459–463), `if test "$broken" = "$digest"` prints `"checksum mismatch"` when `$broken` **equals** `$digest` — i.e., when the checksums **matched** and the intentional overwrite failed to change the file. That contradicts both the condition and line 433's `**If you see** checksum mismatch` guidance (which blames the restore copy).
  2. Line 226 instructs learners to *"Run every block in the same shell. A new shell does not keep `LAB_DIR` or `digest`."* Yet Tasks 3 and 4 execute `exit 1` in their error branches (lines 421, 462, 473). If a learner follows the non-prescriptive prompt in Task 3 and makes the exact mistake anticipated at lines 379 and 388 (copying the modified working file instead of `store/$digest/artifact.txt`), running the check block in an interactive shell immediately **terminates their shell session**, destroying `$LAB_DIR` and `$digest` (and potentially closing the terminal before they can read `checksum mismatch`) and breaking the in-shell recovery instruction at line 388.
- **Learner-visible effect**: Hitting the expected failure path in Task 3 kills the learner's working shell and wipes lab state; hitting the first guard in Task 4 prints an inverted, misleading error message and kills the shell.
- **Smallest repair**:
  - In Task 4 (lines 459–474), print an accurate diagnostic in the `test "$broken" = "$digest"` branch (e.g., `"overwrite did not change checksum"`) and place the restore steps (lines 464–474) inside the `else` branch so the block does not rely on `exit 1` to halt execution. Update line 433's `**If you see**` to explain both messages.
  - Replace `exit 1` at lines 421, 462, and 473 with a non-zero command that does not terminate an interactive shell while still failing the `if` statement with exit status 1 for `lab_proof.py` (for example, `test 1 = 0`, using `test` already cited on line 230).

*(Note on passing totals: resolving M1 and M2 lifts D7 and D8 to at least 4/5; updating Quiz 4 under M1 also lifts D5 to 5/5 — or strengthening Decision guide/Patterns under M1 lifts D8 to 5/5 — clearing the >= 33/40 module threshold. Resolving M3 lifts L4 from 3/5 to 5/5 given the existing three-tier hints and adaptive `If you see` loop, clearing the >= 21/25 lab threshold.)*

---

### 9. Non-Material Nits

- **N1 (`## Did You Know?`, line 160)**: *"On a non-GNU userland the same flag can change the checksum, which is why the blocks stay on the default."* First, line 29 already notes that a non-GNU userland without GNU long options cannot run the blocks anyway. Second, GNU `sha256sum(1)` states there is no difference between binary and text mode on GNU systems; on non-GNU platforms where text mode translates CRLF line endings, it is default text mode (not `--binary`) that can alter bytes. Stating only what `sha256sum(1)` says without the inverted portability rationale is cleaner.
- **N2 (Section bridge, line 77 -> line 85)**: Line 77 transitions into `## Tool snapshot` by mentioning a scanner and a signer, but the snapshot starts with Jenkins and the CI/workflow table (lines 85–93) before the scanner/signer table (lines 95–98). Previewing both tables in line 77 smooths the bridge.
- **N3 (Setup precondition label, line 246)**: Setup's `**Before you run it.**` describes the target state after running the block rather than the precondition before running it (unlike Tasks 1–4).
- **N4 (Paragraph density, lines 112, 114, 129)**: The Recreate, RollingUpdate, and `revisionHistoryLimit` paragraphs pack 8–11 sentences each; splitting each into two shorter paragraphs (or adding a compact ASCII diagram of Recreate vs RollingUpdate) would improve readability.

---

### 10. Learning Outcome Coverage

Every stated learning outcome (lines 19–23) **is taught and practised/assessed**, with one quality caveat on Outcome 3:

1. **Outcome 1 (line 19 — CNCF glossary stopping points)**: Taught at lines 31–52; practised/assessed in Pause 1 (lines 54–61), Quiz 1 (lines 179–181), and Success criterion 1 (line 549).
2. **Outcome 2 (line 20 — checksum identity on one file + Trivy vs Cosign without running them)**: Taught at lines 75, 95–104, and 174; practised/assessed in Quiz 2 (lines 186–188), Hands-On Tasks 1–4 and Stretch (lines 220–490), and Success criteria 3 & 6 (lines 551, 554).
3. **Outcome 3 (line 21 — distinguish GitHub Actions, GitLab CI, Tekton, Argo Workflows, and Jenkins)**: Taught at lines 85–93 and 100; assessed in Quiz 4 (lines 200–202) and Success criterion 4 (line 552). **Caveat (see M1)**: Covered literally as stated, but the Jenkins selection rule (`MD13-G001`) is logically unsound and Quiz 4 is Bloom's Level 1 recall matching.
4. **Outcome 4 (line 22 — Recreate vs RollingUpdate, canary split, manual-delete exception, `revisionHistoryLimit: 0`, contrast with OpenGitOps principle 3)**: Taught at lines 106–133, 141, 145–154, and 168–172; practised/assessed in Pause 2 (lines 118–125), Quiz 3 (lines 193–195), Quiz 6 (lines 214–216), and Success criterion 5 (line 553).
5. **Outcome 5 (line 23 — tag vs digest decision + checksum-change refusal gate)**: Taught at lines 63–75, 139, 155–156, and 164–166; practised/assessed in Quiz 5 (lines 207–209), Hands-On Tasks 1–4 (lines 277–479), Transfer (lines 534–545), and Success criteria 2 & 6 (lines 550, 554).
