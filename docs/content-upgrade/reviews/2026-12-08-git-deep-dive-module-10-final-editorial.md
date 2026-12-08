# Git Deep Dive 10 final editorial (#2278)

Independent whole-page editorials on the repaired bytes, with the guidance record by claim ID. Not a review of record and not a source verdict.

## Call ed2

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google family, native AGY, high effort, read-only) |
| Task | `turn-kd-38-gdd10prep-ed2`, run nonce `3b19f81e4b734ddeafd8c8e543783bbe` |
| Pinned head | `aca9dd1e20fb1024cfa87b58bda54f17fa27d1ef` |
| Lesson | SHA-256 `0782eda2cef379cf649ca1507e6f2767ac749e5634b5ed4ead39b2b99e0152a7`, 722 lines |
| Input | the 29 `author_guidance` claims of the seed at that head |
| Finished | 2026-12-08T21:45:12Z |
| Sealed reply SHA-256 | `efacb7279899df2a373a641e749b062ff2d30879910a62e6967929243f0d2a61` |
| Verdict | `NEEDS_CHANGES`; D1-D8 4, 5, 4, 4, 3, 5, 4, 4 (33/40); L1-L5 4, 5, 4, 4, 4 (21/25); guidance 28 APPROVE, 1 REJECT (`GDD10-G28`) |

The reply below is verbatim; it contains no local paths, so nothing was redacted.

---

VERDICT: NEEDS_CHANGES

Final whole-page editorial on `src/content/docs/prerequisites/git-deep-dive/module-10-gitops-bridge.md` (pinned head `aca9dd1e20fb1024cfa87b58bda54f17fa27d1ef`, SHA-256 `0782eda2cef379cf649ca1507e6f2767ac749e5634b5ed4ead39b2b99e0152a7`, 722 lines). Not a review of record and not a source verdict.

The preparation resolves 13 of 16 baseline findings cleanly and brings the Hands-On Exercise above all lab rubric floors (21/25), but three MATERIAL defects remain open (a duplicate Pause/Quiz hotfix scenario, a Flux change-detection conflation in the Landscape Snapshot, and an omitted GitHub administrator-bypass exception in branch protection and Quiz Q6).

---

## 1. Rubric Scores

### Module Rubric (D1–D8) — Floor: every D >= 4, Sum >= 33/40

| Dimension | Score | One-line reason |
| :--- | :--- | :--- |
| D1 Learning Outcomes | 4/5 | Four measurable Bloom's 3–6 outcomes using action verbs, all locally achievable and mapped to teaching, quiz, and practice. |
| D2 Scaffolding & Structure | 5/5 | Clear progression from push vs pull to Kustomize overlays, tag promotion, repository controls, drift diagnosis, decision guide, and dated snapshot, with worked examples before practice. |
| D3 Active Learning | 4/5 | Three well-formed Pause & Predict prompts with closed reveals, goal-first tasks with prediction prompts, and a transfer challenge; held back by Pause #3 and Quiz Q3 duplicating the same hotfix decision (Clause 2 fail). |
| D4 Real-World Connection | 4/5 | Grounded operational framing, labelled hypotheticals, dated Landscape Snapshot, and explicit `**Lesson advice.**` labelling; held back by the Flux polling conflation (L316) and omitted GitHub admin-bypass exception (L231, L378). |
| D5 Assessment Alignment | 3/5 | All four outcomes are assessed with scenario questions and an aligned local lab, but Quiz Q3 duplicates Pause #3 (leaving automated-sync rollback unquizzed) and Quiz Q6 omits disabling GitHub admin bypass while asking for "no one can change production alone". |
| D6 Cognitive Load | 5/5 | Well-chunked sections, integrated ASCII and Mermaid visuals, strategic merge keys explained before patches, and baseline repetition/BLOAT removed. |
| D7 Engagement & Motivation | 4/5 | Clear, direct, authoritative prose with precise examples, crisp tables, and zero hype or robotic disclaimers. |
| D8 Practitioner Depth (`[MEDIUM]`) | 4/5 | Strong practitioner mechanics (HPA `spec.replicas` + `RespectIgnoreDifferences`, app-of-apps admin boundary, SSH `allowedSignersFile`, `selfHeal` vs `prune`), marred only by the Flux polling cell (L316) and GitHub admin-bypass omission (L231, L378). |
| **Sum** | **33/40** | **FAIL** (meets 33/40 sum, but D5 = 3 violates the per-dimension >= 4 floor and 3 MATERIAL findings are open). |

### Lab Rubric (L1–L5) — Floor: every L >= 4, Sum >= 21/25

| Dimension | Score | One-line reason |
| :--- | :--- | :--- |
| L1 Scenario-Based Design | 4/5 | Coherent `catalog-api` release-and-hotfix scenario with goal-first tasks, full session/environment isolation, and clean cleanup. |
| L2 Progressive Difficulty | 5/5 | Smooth progression from base render to overlays, annotated tag release, detached worktree diff against `main`, SSH-signed hotfix from tag, and an open-ended transfer challenge. |
| L3 Understanding Over Memorization | 4/5 | Tasks prompt learners to plan or predict outputs before running and check semantic invariants (object type, ancestry exclusion, single diff line, SSH signature, rendered fields). |
| L4 Hint & Feedback Quality | 4/5 | Every task pairs a conceptual Hint, runnable Solution, and Check your result explaining expected outputs and exit-code semantics (`grep -c`, `diff`, `git tag -v`). |
| L5 Transfer Potential | 4/5 | Open-ended Transfer challenge translates local tag-based hotfix work into an Argo CD `Application` update and repository controls. |
| **Sum** | **21/25** | **PASS** (every L >= 4 and sum >= 21/25). |

### Prediction and Transfer Card Checklist

| Clause | Result | Page lines and evidence |
| :--- | :--- | :--- |
| 1. Heading and outcome or task | PASS | Zero standalone cards (retired cleanly); three in-body Pause & Predict prompts sit directly inside the sections they serve (L63–70, L155–162, L218–225). |
| 2. Distinct reasoning and preserved content | FAIL | Pause #3 (L218–225) and Quiz Q3 (L354–359) still pose the identical `v1.5.0` → `v1.5.1` hotfix around an unvalidated database change on `main` (New Finding 1). |
| 3. Order, feedback, disclosure, in-body prompts | PASS | All three Pause & Predict prompts place the prompt before a closed `<details><summary>Check your prediction</summary>` with clear rationale; no post-reveal instructions or inline self-answered questions remain. |
| 4. Count and placement | PASS | Zero cards (within 0–4); Transfer challenge placed cleanly at L674–676 before Success Criteria (L678–685). |
| 5. Transition and scope copy | PASS | All four robotic/inaccurate baseline transition disclaimers removed; remaining scope notes (L32, L51, L309, L384) accurately bound illustrations and snapshots. |

---

## 2. Disposition of the 16 Baseline Findings

| # | Baseline Finding | Status | One-line evidence |
| :--- | :--- | :--- | :--- |
| 1 | Authorization "relies entirely on Git"; "Cannot access" in diagram; unsourced "zero-trust" | **RESOLVED** | L274 adds the controller's own Kubernetes permissions, L254–267 removes the attacker claim, and "zero-trust" is removed throughout. |
| 2 | Controllers always in-cluster; deleted Service always recreated | **RESOLVED** | L51, L264, L271 state "in a Kubernetes cluster" / "in a cluster" without claiming it is always the target cluster; L68 conditions recreation on `selfHeal: true` and notes Argo CD's default. |
| 3 | Argo CD and Flux conflated; `gitops-system`; log commands; self-updating Application | **PARTLY** | `argocd` namespace, apps-in-any-namespace rule, app-of-apps, and term attribution are fixed (L170–193, L208, L291–293, L315), but L316 still conflates Flux Git change detection onto `Kustomization`'s `.spec.interval` (New Finding 2). |
| 4 | Loose OpenGitOps paraphrase; "the standard tool"; "in memory"; merge keys; "mathematically sound" | **RESOLVED** | L42–49 accurately reflect OpenGitOps v1.0.0 principles/glossary, L76 describes Kustomize without crowning it, L99 explains the `containers` strategic merge key `name`, and hyperbole/"in memory" are cut. |
| 5 | Signing gaps; unsigned tags; "immutable" tags and history | **RESOLVED** | L239–248 drop redundant `-S`, distinguish `commit.gpgSign` from `git tag -s`/`tag.gpgSign`, explain `gpg.ssh.allowedSignersFile`, and separate content-addressed objects from movable branch/tag refs. |
| 6 | Forge features presented as Git; code owners need a protection setting; tag rulesets | **PARTLY** | L231 scopes features to GitHub, names the code-owner branch protection setting, and adds GitHub tag rulesets, but L231 and Quiz Q6 (L376–378) omit GitHub's default administrator-bypass exception and org-only push-restriction scope (New Finding 3). |
| 7 | HPA guidance; Secrets sources; stale `1.35+` pin | **RESOLVED** | L295, L336, L371 teach removing `spec.replicas` first and `ignoreDifferences` + `RespectIgnoreDifferences=true` second; L276/L707/L712 source Kubernetes Secrets, Flux decryption, and SOPS v3.13.3; L386 aligns to `kubectl` 1.37. |
| 8 | Vendor specifics woven through prose without dated snapshot | **RESOLVED** | L51 labels Argo CD as the worked example; L307–317 quarantine versions, CNCF maturity, resource kinds, and change detection into a dated `as of 2026-12` Landscape Snapshot. |
| 9 | Unsourced history/trivia; unpinned sources; zero Git manual citations; unused source | **RESOLVED** | Weaveworks 2017, Crossplane, webhook "often", and invented scenario numbers are cut; `## Sources` (L687–718) pins Git v2.56.1, OpenGitOps v1.0.0, Argo CD v3.6.4, Flux kustomize-controller v1.10.2, SemVer 2.0.0, and SOPS v3.13.3 with all links used. |
| 10 | Operational advice lacks `**Lesson advice.**` labels | **RESOLVED** | All practitioner recommendations carry `**Lesson advice.**` inline or sit under a `Lesson advice` table column (L299, L326); no unlabelled advice remains. |
| 11 | Outcomes 2–5 unpractised; Outcome 5 not locally achievable; Quiz Q2/Q4 defects | **PARTLY** | Outcomes merged to 4 locally achievable ones, `CODEOWNERS` worked example added (L233–237), lab practises Outcomes 1, 2, 4 and render-comparison for 3, and old Quiz Q2 cut, but Quiz Q3 (L354–359) still duplicates Pause #3 (L218–225) (New Finding 1). |
| 12 | Cards A–D and post-reveal "Write ... before you continue" devices | **RESOLVED** | Cards A–D, all four post-reveal disclaimers, and the inline self-answered question are cut; all three Pause & Predict reveals are properly ordered and closed. |
| 13 | Hands-On Exercise isolation, YAML transcription, no checks, no Git | **RESOLVED** | Rebuilt as 7 runnable Bash blocks with full isolation (`mktemp -d`, env/config scrubbing, `-b main`, local identity), heredocs, Goal/Hint/Solution/Check per task, Git commits/tags/worktree/hotfix/SSH signing, Cleanup, and Transfer challenge. |
| 14 | Heavy repetition (BLOAT) across Patterns & Anti-Patterns, Decision Framework, Common Mistakes | **RESOLVED** | `## Patterns & Anti-Patterns` cut, `## Decision Framework` condensed to one 3-row table plus one advice line (L297–305), and `## Common Mistakes` tightened to 9 distinct rows (L324–336). |
| 15 | Frontmatter `timeToComplete` conflict, banner format, prerequisites, description, Next Module | **RESOLVED** | `timeToComplete` removed, banner uses canonical `` `[MEDIUM]` `` and `(planning estimate for reading, practice and quiz)` matching `index.md`, prerequisites and Next Module link verified targets, and `description` summarizes outcomes and tools. |
| 16 | (NIT) Unlabelled snippets, GNU `sed -i`, legacy image, "high availability" | **RESOLVED** | Pipeline snippets carry `# Illustration:` and "not part of the exercise" (L32–38, L51–59), `sed -i` escapes dots and specifies GNU `sed` (L55, L61), exercise uses labelled practice image `registry.example.com/catalog-api:1.4.0`, and "high availability" is cut. |

---

## 3. Guidance Record (29 Claims)

| Claim ID | Page Lines | Decision | Reason (required for REJECT) |
| :--- | :--- | :--- | :--- |
| `GDD10-G01` | L72 | **APPROVE** | — |
| `GDD10-G02` | L164 | **APPROVE** | — |
| `GDD10-G03` | L166 | **APPROVE** | — |
| `GDD10-G04` | L214 | **APPROVE** | — |
| `GDD10-G05` | L216 | **APPROVE** | — |
| `GDD10-G06` | L223 | **APPROVE** | — |
| `GDD10-G07` | L227 | **APPROVE** | — |
| `GDD10-G08` | L250 | **APPROVE** | — |
| `GDD10-G09` | L276 | **APPROVE** | — |
| `GDD10-G10` | L278 | **APPROVE** | — |
| `GDD10-G11` | L284–289 | **APPROVE** | — |
| `GDD10-G12` | L301 | **APPROVE** | — |
| `GDD10-G13` | L302 | **APPROVE** | — |
| `GDD10-G14` | L303 | **APPROVE** | — |
| `GDD10-G15` | L305 | **APPROVE** | — |
| `GDD10-G16` | L328 | **APPROVE** | — |
| `GDD10-G17` | L329 | **APPROVE** | — |
| `GDD10-G18` | L330 | **APPROVE** | — |
| `GDD10-G19` | L331 | **APPROVE** | — |
| `GDD10-G20` | L332 | **APPROVE** | — |
| `GDD10-G21` | L333 | **APPROVE** | — |
| `GDD10-G22` | L334 | **APPROVE** | — |
| `GDD10-G23` | L335 | **APPROVE** | — |
| `GDD10-G24` | L336 | **APPROVE** | — |
| `GDD10-G25` | L350 | **APPROVE** | — |
| `GDD10-G26` | L357 | **APPROVE** | — (Sound as advice on its own, though Quiz Q3 duplicates Pause #3 under Finding 1.) |
| `GDD10-G27` | L364 | **APPROVE** | — |
| `GDD10-G28` | L378 | **REJECT** | Incomplete for Quiz Q6's "no one can change production alone" requirement: omits GitHub's "Do not allow bypassing the above settings" control, leaving repository administrators able to bypass branch protection and push alone (Finding 3). |
| `GDD10-G29` | L662 | **APPROVE** | — |

Summary: **28 APPROVE**, **1 REJECT** (`GDD10-G28`).

---

## 4. New Numbered Findings

### 1. [MATERIAL] Quiz Q3 (L354–359) still duplicates Pause #3 (L218–225) in scenario, version, and decision
- **Lines:** L218–225 and L354–359.
- **Defect:** Pause #3 asks what to do when production runs `v1.5.0`, `main` carries an unvalidated database upgrade, and an urgent fix is needed (answer: branch from `v1.5.0`, apply only the fix, tag `v1.5.1`, point production at it). Quiz Q3 asks the same question (`Production tracks v1.5.0, and main has an unvalidated database migration. How do you ship an urgent fix to production?`) with the same answer (`v1.5.0` → branch → `v1.5.1`). This violates Prediction and Transfer Card Clause 2 (`docs/quality-rubric.md`), contradicts the preparation record's claim that "the hotfix question is the only one on that scenario", and leaves automated-sync rollback (L227) unquizzed.
- **Fix:** Replace Quiz Q3 with a distinct Outcome 2 scenario—for example, rolling back a faulty `v1.5.1` release to `v1.5.0` under Argo CD automated sync (testing why imperative rollback is blocked, why updating `targetRevision` in Git is required, and why retagging `v1.5.0` with `git tag -f` should be avoided).

### 2. [MATERIAL] Landscape Snapshot (L316) misattributes Flux Git change detection solely to `Kustomization`'s `.spec.interval`
- **Line:** L316.
- **Defect:** Under the row **Default change detection**, the Flux cell reads `Reconciles at each Kustomization's .spec.interval`. In Flux's two-resource architecture (which L315 introduces as `GitRepository` source plus `Kustomization`), `GitRepository`'s `.spec.interval` controls how often `source-controller` polls the Git repository for new revisions (and webhook receivers via `notification-controller` remove that polling delay), while `Kustomization`'s `.spec.interval` controls periodic manifest/drift reconciliation (with `kustomize-controller` also reconciling whenever the referenced `GitRepository` artifact updates). Stating only `Kustomization`'s `.spec.interval` under change detection misstates which Flux resource governs Git polling.
- **Fix:** Update L316's Flux cell to state that `GitRepository`'s `.spec.interval` controls how often Flux polls Git (with webhook receivers able to remove polling delay), while `Kustomization`'s `.spec.interval` controls periodic drift reconciliation, and cite `source-controller`'s `GitRepository` spec in `## Sources`.

### 3. [MATERIAL] GitHub branch protection (L231) and Quiz Q6 (L376–378) omit the administrator-bypass exception and org-only push-restriction scope
- **Lines:** L231, L376–378.
- **Defect:** GitHub's "About protected branches" documentation names two exceptions that materially affect these statements: (1) by default, repository administrators (and roles with bypass permissions) can bypass protected-branch rules unless **"Do not allow bypassing the above settings"** is enabled; and (2) "Restrict who can push to matching branches" is available only in organization repositories, not personal ones. Quiz Q6 asks which controls satisfy compliance requiring that **"no one can change production alone"**, yet L378 omits disallowing bypass on the protected-branch rule (and avoiding bypass actors on the tag ruleset), leaving administrators able to push directly and change production alone.
- **Fix:** Note at L231 that GitHub protected-branch rules exempt administrators by default unless bypassing is disallowed (and that push restrictions apply to organization repositories), and add disallowing bypass (so administrators are subject to the same review rule) to Quiz Q6's answer at L378.

### 4. [NIT] L231 opening sentence states controller reach universally before L274 qualifies it
- **Line:** L231.
- **Defect:** `Once a controller applies whatever the tracked revision says, whoever can change that revision can change the cluster.` This states cluster reach without qualification until L274 notes that the controller's own Kubernetes permissions limit what it can apply.
- **Fix:** Qualify L231 briefly (e.g., `...can change whatever the controller's Kubernetes permissions allow it to apply`).

### 5. [NIT] L322 ("Argo CD retries a self-heal sync after a timeout") reads in tension with L335
- **Lines:** L322, L335.
- **Defect:** L322 says `Argo CD retries a self-heal sync after a timeout. With selfHeal set, Argo CD attempts the sync again after the self-heal timeout, 5 seconds by default.` Thirteen lines later, L335 says `Argo CD's automated sync does not retry a sync that failed against the same commit and parameters.` Without clarifying that L322 refers to re-attempting sync when live state drifts again against the same commit/parameters (whereas a failed automated sync is not retried automatically without a new commit/parameters or retry policy), readers can mistake the two statements as contradictory.
- **Fix:** Clarify at L322 that with `selfHeal` enabled, Argo CD re-attempts sync after the self-heal timeout (5 seconds by default) when live state drifts again after a sync for the same commit and parameters.

---

## 5. Hands-On Exercise Execution & Review Report

### Environment & `lab_proof.py check`
- **Tool check:** `kubectl` is **missing** in this environment (`command -v kubectl` returned empty; standalone `kustomize` is also missing). Available tools: `git version 2.53.0`, `OpenSSH_10.2p1`, `GNU bash 5.3.9`.
- **Proof binding check:** `python3 -I scripts/labs/lab_proof.py check scripts/labs/proofs/gdd-10-gitops-bridge.json` exited **0**, confirming all 7 blocks (53 statements) match `src/content/docs/prerequisites/git-deep-dive/module-10-gitops-bridge.md` SHA-256 `0782eda2cef379cf649ca1507e6f2767ac749e5634b5ed4ead39b2b99e0152a7`.

### Executed Git & `ssh-keygen` Parts (One Bash Session, Disposable Directory, Clean `HOME`)
Because `kubectl` is absent, all non-`kubectl` statements across Blocks 1–7 were executed verbatim in one Bash session inside a disposable working directory with a clean temporary `HOME`:

| Block | Scope Executed | Exit Status | Observed Output vs "Check your result" |
| :--- | :--- | :--- | :--- |
| 1. Setup (L393–407) | Verbatim except `kubectl version --client` | `0` | Created `infra` on `refs/heads/main`, set `user.email=learner@example.invalid`, isolated env/config cleanly. |
| 2. Task 1 (L425–453) | Verbatim except `kubectl kustomize ... \| grep` | `0` | Created `catalog-api/base/{deployment.yaml,kustomization.yaml}` and overlay directories. |
| 3. Task 2 (L480–529) | Verbatim except `kubectl kustomize` and rendered-file `grep`s | `0` | Created both overlay `patch-*.yaml` and `kustomization.yaml` files cleanly. |
| 4. Task 3 (L556–560) | **Full block verbatim** | `0` | Printed `tag` and `v1.0.0 points at HEAD` — exact match to L568. |
| 5. Task 4 (L587–600) | Verbatim except `kubectl kustomize` and `diff` | `0` | Committed `1.5.0` `images` override on `main` (1 commit ahead of `v1.0.0`) and created detached worktree at `v1.0.0^{commit}`. |
| 6. Task 5 (L627–654) | Verbatim except final `kubectl kustomize ... \| grep` | `0` | Switched to `hotfix-1.0.1` at `v1.0.0`, committed memory limit, generated Ed25519 key + `allowed-signers`, signed `v1.0.1`; `git tag -v v1.0.1` exited `0` with `Good "git" signature for learner@example.invalid with ED25519 key SHA256:...`; `git rev-list --count v1.0.0..v1.0.1` printed `1`; ancestry check printed `main is not in v1.0.1` — exact match to L662. |
| 7. Cleanup (L669–671) | **Full block verbatim** | `0` | Printed `practice directory removed` and removed `$lab_root` cleanly — exact match to L671. |

### Reading Review of the `kubectl` Parts
- **Setup (L407):** `kubectl version --client` prints client and Kustomize versions without contacting a cluster (matches L386 and `lab_proof.json` expectation `"Client Version: v1.37"`).
- **Task 1 (L453):** Valid `kustomize.config.k8s.io/v1beta1` base referencing `deployment.yaml`. Kustomize sorts YAML map keys alphabetically, so `image:` precedes `name:` in each `containers` entry and `kubectl kustomize catalog-api/base | grep -E 'replicas|image'` prints `replicas: 1` and `- image: registry.example.com/catalog-api:1.4.0`, matching L461.
- **Task 2 (L525–529):** Both overlays use modern `resources: [../../base]` and `patches: [- path: ...]`, targeting `apps/v1` `Deployment` `catalog-api` and container `name: api` (strategic merge key). Staging adds `ENV_NAME=staging` (leaving `replicas: 1`); production sets `replicas: 3` and `resources.limits.cpu: 500m` without `ENV_NAME`. `grep -c ENV_NAME ... || true` prints `0` without failing the block, matching L537.
- **Task 4 (L598–600):** Base `images` transformer (`name: registry.example.com/catalog-api`, `newTag: 1.5.0`) changes only the rendered `image:` line from `1.4.0` to `1.5.0`. `diff ... || test $? -eq 1` prints that single `<` / `>` pair and accepts exit status 1 while still failing on exit status 2, matching L608.
- **Task 5 (L654):** On `hotfix-1.0.1` branched from `v1.0.0`, `base/kustomization.yaml` has no `images` override, while `patch-production.yaml` adds `memory: 512Mi`, so `kubectl kustomize catalog-api/overlays/prod | grep -E 'image|memory'` prints `- image: registry.example.com/catalog-api:1.4.0` and `memory: 512Mi`, matching L662.

---

## Verification Limits & Workspace State
- Limits: `kubectl` and `kustomize` are not installed in this environment, so `kubectl version --client` and the four `kubectl kustomize` renders were verified by reading and against `scripts/labs/proofs/gdd-10-gitops-bridge.json` rather than live `kubectl` execution.
- Read-only check: `git status --short --branch` reported `## agy/turn-kd-38-gdd10prep-ed2` (zero files modified).

## Call ed3

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google family, native AGY, high effort, read-only) |
| Task | `turn-kd-38-gdd10prep-ed3`, run nonce `4668b2c231be42bdaa68cfc1f00cf410` |
| Pinned head | `c43838f98e1a25f98a6f76602d5a4f97f41a9860` |
| Lesson | SHA-256 `56687d9441da2893d3d0730f842cde4b486d69e01da44a0df0d7b74c4a092818`, 723 lines |
| Input | the 29 `author_guidance` claims of the seed at that head |
| Finished | 2026-12-08T21:53:20Z |
| Sealed reply SHA-256 | `b19070c4e5c76dd5c375c8faf1c01379b4a48d185374fdfeb3ba7b8f4f181a2e` |
| Verdict | `APPROVE`; D1-D8 4, 5, 5, 4, 5, 5, 4, 5 (37/40); L1-L5 4, 5, 4, 4, 4 (21/25); guidance 29 APPROVE, 0 REJECT |

The reply below is verbatim; it contains no local paths, so nothing was redacted.

---

VERDICT: APPROVE

Final whole-page editorial (call ed3) on `src/content/docs/prerequisites/git-deep-dive/module-10-gitops-bridge.md` (pinned head `c43838f98e1a25f98a6f76602d5a4f97f41a9860`, page SHA-256 `56687d9441da2893d3d0730f842cde4b486d69e01da44a0df0d7b74c4a092818`, 723 lines). Not a review of record and not a source verdict.

All 16 baseline findings and all 5 ed2 findings (ED2-1 to ED2-5) are resolved, all 29 guidance claims (`GDD10-G01` through `GDD10-G29`) are approved, all module (37/40) and lab (21/25) rubric floors are met, and zero MATERIAL findings remain open (one optional NIT is noted).

---

## 1. Rubric Scores

### Module Rubric (D1–D8) — Floor: every D >= 4, Sum >= 33/40

| Dimension | Score | One-line reason |
| :--- | :--- | :--- |
| D1 Learning Outcomes | 4/5 | Four measurable Bloom's 3–6 outcomes using action verbs, all locally achievable and mapped across teaching, quiz, and practice. |
| D2 Scaffolding & Structure | 5/5 | Coherent progression from push vs pull to Kustomize overlays, tag-based promotion, repository controls, drift diagnosis, decision guide, and dated snapshot, with worked examples before practice. |
| D3 Active Learning | 5/5 | Three distinct Pause & Predict prompts with closed reveals (all five Prediction & Transfer Card clauses pass), goal-first tasks with planning/prediction prompts, scenario-based quiz, and an open-ended transfer challenge. |
| D4 Real-World Connection | 4/5 | Grounded operational framing, labelled hypotheticals, dated Landscape Snapshot, explicit `**Lesson advice.**` labelling, and accurate operational boundaries (controller RBAC, GitHub bypass/org scope, Flux two-resource change detection). |
| D5 Assessment Alignment | 5/5 | Every stated outcome is assessed across six distinct scenario questions (now covering automated-sync rollback and no-bypass GitHub controls) and an aligned local lab with explanatory feedback. |
| D6 Cognitive Load | 5/5 | Well-chunked sections, integrated ASCII and Mermaid visuals, strategic merge keys explained before patches, and baseline repetition/BLOAT removed. |
| D7 Engagement & Motivation | 4/5 | Direct, authoritative, well-paced prose with crisp examples and tables and zero hype or robotic disclaimers. |
| D8 Practitioner Depth (`[MEDIUM]`) | 5/5 | Actionable decision guidance, concrete failure modes, and accurate practitioner mechanics (HPA `spec.replicas` + `RespectIgnoreDifferences`, app-of-apps admin boundary, SSH `allowedSignersFile`, `selfHeal` vs `prune`, GitHub bypass rules, Flux `GitRepository` vs `Kustomization` intervals). |
| **Sum** | **37/40** | **PASS** (every D >= 4 and sum >= 33/40). |

### Lab Rubric (L1–L5) — Floor: every L >= 4, Sum >= 21/25

| Dimension | Score | One-line reason |
| :--- | :--- | :--- |
| L1 Scenario-Based Design | 4/5 | Coherent `catalog-api` release-and-hotfix scenario with goal-first tasks, full session/environment isolation, and clean cleanup. |
| L2 Progressive Difficulty | 5/5 | Smooth progression from base render to overlays, annotated tag release, detached worktree diff against `main`, SSH-signed hotfix from tag, and an open-ended transfer challenge. |
| L3 Understanding Over Memorization | 4/5 | Tasks prompt learners to plan or predict outputs before running and verify semantic invariants (object type, ancestry exclusion, single diff line, SSH signature, rendered fields). |
| L4 Hint & Feedback Quality | 4/5 | Every task pairs a conceptual Hint, runnable Solution, and Check your result explaining expected outputs and exit-code semantics (`grep -c`, `diff`, `git tag -v`). |
| L5 Transfer Potential | 4/5 | Open-ended Transfer challenge translates local tag-based hotfix work into an Argo CD `Application` update and repository controls. |
| **Sum** | **21/25** | **PASS** (every L >= 4 and sum >= 21/25). |

### Prediction and Transfer Card Checklist

| Clause | Result | Page lines and evidence |
| :--- | :--- | :--- |
| 1. Heading and outcome or task | PASS | Zero standalone cards (retired cleanly); three in-body Pause & Predict prompts sit directly inside the sections they serve (L63–70, L155–162, L218–225). |
| 2. Distinct reasoning and preserved content | PASS | Pause #3 (L218–225) tests cutting a hotfix branch from `v1.5.0` around unvalidated `main`; Quiz Q3 (L354–359) now tests automated-sync rollback from faulty `v1.5.1` to `v1.5.0` without retagging; no duplicate scenarios remain. |
| 3. Order, feedback, disclosure, in-body prompts | PASS | All three Pause & Predict prompts place the complete prompt before a closed `<details><summary>Check your prediction</summary>` with clear rationale; no post-reveal instructions or inline self-answered questions remain. |
| 4. Count and placement | PASS | Zero cards (within 0–4); Transfer challenge sits at L674–676 before Success Criteria (L678–685). |
| 5. Transition and scope copy | PASS | Robotic/inaccurate transition disclaimers removed; remaining scope statements (L32, L51, L309, L384) accurately bound illustrations and snapshots. |

---

## 2. Dispositions of Baseline (1–16) and Call ed2 (ED2-1 to ED2-5) Findings

### Baseline Findings (1–16)

| # | Baseline Finding | Status | One-line evidence |
| :--- | :--- | :--- | :--- |
| 1 | Authorization "relies entirely on Git"; "Cannot access" in diagram; unsourced "zero-trust" | **RESOLVED** | L231 and L274 bound reach by the controller's Kubernetes permissions, L254–267 removes the attacker claim, and "zero-trust" is removed throughout. |
| 2 | Controllers always in-cluster; deleted Service always recreated | **RESOLVED** | L51, L264, L271 state "in a Kubernetes cluster" / "in a cluster" without claiming it is always the managed cluster; L68 conditions recreation on `selfHeal: true` and notes Argo CD's default. |
| 3 | Argo CD and Flux conflated; `gitops-system`; log commands; self-updating Application | **RESOLVED** | `argocd` namespace, apps-in-any-namespace rule, app-of-apps, term attribution, and Flux's `GitRepository` vs `Kustomization` intervals are all accurately separated (L170–193, L208, L291–293, L315–316, L702–703). |
| 4 | Loose OpenGitOps paraphrase; "the standard tool"; "in memory"; merge keys; "mathematically sound" | **RESOLVED** | L42–49 quote/reflect OpenGitOps v1.0.0 principles and glossary accurately, L76 describes Kustomize without crowning it, L99 explains the `containers` strategic merge key `name`, and hyperbole/"in memory" are cut. |
| 5 | Signing gaps; unsigned tags; "immutable" tags and history | **RESOLVED** | L239–248 drop redundant `-S`, distinguish `commit.gpgSign` from `git tag -s`/`tag.gpgSign`, explain `gpg.ssh.allowedSignersFile`, and separate content-addressed objects from movable branch/tag refs. |
| 6 | Forge features presented as Git; code owners need a protection setting; tag rulesets | **RESOLVED** | L231 scopes features to GitHub, states the org-only push restriction, names the code-owner branch protection setting, notes default admin/custom-role bypass and "Do not allow bypassing the above settings", and covers GitHub tag rulesets and bypass actors. |
| 7 | HPA guidance; Secrets sources; stale `1.35+` pin | **RESOLVED** | L295, L336, L371 teach removing `spec.replicas` first and `ignoreDifferences` + `RespectIgnoreDifferences=true` second; L276, L702, L708, L713 source Kubernetes Secrets, Flux decryption, and SOPS v3.13.3; L386 aligns to `kubectl` 1.37. |
| 8 | Vendor specifics woven through prose without dated snapshot | **RESOLVED** | L51 labels Argo CD as the worked example; L307–317 quarantine versions, CNCF maturity, resource kinds, and change detection into a dated `as of 2026-12` Landscape Snapshot. |
| 9 | Unsourced history/trivia; unpinned sources; zero Git manual citations; unused source | **RESOLVED** | Weaveworks 2017, Crossplane, webhook "often", and invented scenario numbers are cut; `## Sources` (L687–719) pins Git v2.56.1, OpenGitOps v1.0.0, Argo CD v3.6.4, Flux kustomize-controller and source-controller v1.10.2, SemVer 2.0.0, and SOPS v3.13.3 with all links used. |
| 10 | Operational advice lacks `**Lesson advice.**` labels | **RESOLVED** | All practitioner recommendations carry `**Lesson advice.**` inline or sit under a `Lesson advice` table column (L299, L326); no unlabelled advice remains. |
| 11 | Outcomes 2–5 unpractised; Outcome 5 not locally achievable; Quiz Q2/Q4 defects | **RESOLVED** | Outcomes merged to 4 locally achievable ones, `CODEOWNERS` worked example added (L233–237), lab practises Outcomes 1, 2, 4 and render-comparison for 3, old Quiz Q2 is cut, and Quiz Q3 (L354–359) now tests automated-sync rollback instead of duplicating Pause #3. |
| 12 | Cards A–D and post-reveal "Write ... before you continue" devices | **RESOLVED** | Cards A–D, all four post-reveal disclaimers, and the inline self-answered question are cut; all three Pause & Predict reveals are properly ordered and closed. |
| 13 | Hands-On Exercise isolation, YAML transcription, no checks, no Git | **RESOLVED** | Rebuilt as 7 runnable Bash blocks with full isolation (`mktemp -d`, env/config scrubbing, `-b main`, local identity), heredocs, Goal/Hint/Solution/Check per task, Git commits/tags/worktree/hotfix/SSH signing, Cleanup, and Transfer challenge. |
| 14 | Heavy repetition (BLOAT) across Patterns & Anti-Patterns, Decision Framework, Common Mistakes | **RESOLVED** | `## Patterns & Anti-Patterns` cut, `## Decision Framework` condensed to one 3-row table plus one advice line (L297–305), and `## Common Mistakes` tightened to 9 distinct rows (L324–336). |
| 15 | Frontmatter `timeToComplete` conflict, banner format, prerequisites, description, Next Module | **RESOLVED** | `timeToComplete` removed, banner uses canonical `` `[MEDIUM]` `` and `(planning estimate for reading, practice and quiz)` matching `index.md`, prerequisites and Next Module link verified existing targets, and `description` summarizes outcomes and tools. |
| 16 | (NIT) Unlabelled snippets, GNU `sed -i`, legacy image, "high availability" | **RESOLVED** | Pipeline snippets carry `# Illustration:` and "not part of the exercise" (L32–38, L51–59), `sed -i` escapes dots and specifies GNU `sed` (L55, L61), exercise uses labelled practice image `registry.example.com/catalog-api:1.4.0`, and "high availability" is cut. |

### Call ed2 Findings (ED2-1 to ED2-5)

| ID | ed2 Finding | Status | One-line evidence |
| :--- | :--- | :--- | :--- |
| ED2-1 | (MATERIAL) Quiz Q3 duplicated Pause #3; automated-sync rollback unquizzed | **RESOLVED** | L354–359 now quiz returning a faulty automated-sync `v1.5.1` Application to `v1.5.0` via a reviewed Git `targetRevision` change without retagging, backed by `GDD10-G26`. |
| ED2-2 | (MATERIAL) Landscape Snapshot L316 misattributed Flux Git polling to `Kustomization`'s `.spec.interval` | **RESOLVED** | L316 now states Flux fetches Git at each `GitRepository`'s `.spec.interval` and each `Kustomization` reconciles at its own `.spec.interval` and on source revision changes, backed by Flux `source-controller` v1.10.2 `GitRepository` in L703. |
| ED2-3 | (MATERIAL) GitHub branch protection (L231) and Quiz Q6 (L376–378) omitted admin bypass and org-only push restriction (`GDD10-G28` rejected) | **RESOLVED** | L231 adds org-only push restriction, default admin/custom-role bypass exemption, "Do not allow bypassing the above settings", and ruleset bypass lists; L378 requires disallowing bypass on the branch rule and no bypass actors on the tag ruleset. |
| ED2-4 | (NIT) L231 stated controller reach before the Kubernetes permission limit | **RESOLVED** | L231 opening sentence now states "...whoever can change that revision can change whatever the controller's Kubernetes permissions let it apply." |
| ED2-5 | (NIT) L322 read in tension with L335 on retries | **RESOLVED** | L322 now explains the one-sync-per-commit-and-parameters baseline rule and that `selfHeal` re-attempts sync after the 5-second default timeout, resolving the apparent contradiction with L335's failed-sync rule. |

---

## 3. Guidance Record (29 Claims)

Verified `guidance-claims.json` binds page SHA-256 `56687d9441da2893d3d0730f842cde4b486d69e01da44a0df0d7b74c4a092818`, and all 29 claims match their exact line spans, text, and visible `**Lesson advice.**` label or `Lesson advice` table column on the page.

| Claim ID | Page Lines | Decision | Reason (required for REJECT) |
| :--- | :--- | :--- | :--- |
| `GDD10-G01` | L72 | **APPROVE** | — |
| `GDD10-G02` | L164 | **APPROVE** | — |
| `GDD10-G03` | L166 | **APPROVE** | — |
| `GDD10-G04` | L214 | **APPROVE** | — |
| `GDD10-G05` | L216 | **APPROVE** | — |
| `GDD10-G06` | L223 | **APPROVE** | — |
| `GDD10-G07` | L227 | **APPROVE** | — |
| `GDD10-G08` | L250 | **APPROVE** | — |
| `GDD10-G09` | L276 | **APPROVE** | — |
| `GDD10-G10` | L278 | **APPROVE** | — |
| `GDD10-G11` | L284–289 | **APPROVE** | — |
| `GDD10-G12` | L301 | **APPROVE** | — |
| `GDD10-G13` | L302 | **APPROVE** | — |
| `GDD10-G14` | L303 | **APPROVE** | — |
| `GDD10-G15` | L305 | **APPROVE** | — |
| `GDD10-G16` | L328 | **APPROVE** | — |
| `GDD10-G17` | L329 | **APPROVE** | — |
| `GDD10-G18` | L330 | **APPROVE** | — |
| `GDD10-G19` | L331 | **APPROVE** | — |
| `GDD10-G20` | L332 | **APPROVE** | — |
| `GDD10-G21` | L333 | **APPROVE** | — |
| `GDD10-G22` | L334 | **APPROVE** | — |
| `GDD10-G23` | L335 | **APPROVE** | — |
| `GDD10-G24` | L336 | **APPROVE** | — |
| `GDD10-G25` | L350 | **APPROVE** | — |
| `GDD10-G26` | L357 | **APPROVE** | — |
| `GDD10-G27` | L364 | **APPROVE** | — |
| `GDD10-G28` | L378 | **APPROVE** | — |
| `GDD10-G29` | L662 | **APPROVE** | — |

Summary: **29 APPROVE**, **0 REJECT**.

---

## 4. New Numbered Findings

Zero MATERIAL findings. One optional NIT:

### 1. [NIT] Landscape Snapshot release row (L313) names only `kustomize-controller v1.10.2`
- **Line:** L313.
- **Defect:** Under **Release checked for this lesson**, the Flux cell lists only `kustomize-controller v1.10.2`, whereas L316 and `## Sources` (L703) now also draw on `source-controller v1.10.2`.
- **Fix:** Optional follow-up: update L313's Flux cell to `kustomize-controller and source-controller v1.10.2`.

---

## 5. Hands-On Exercise Execution & Review Report

### Environment & `lab_proof.py check`
- **Tool check:** `kubectl` is **missing** in this environment (`command -v kubectl` failed; standalone `kustomize` is also missing). Available tools: `git version 2.53.0`, `OpenSSH_10.2p1`, `GNU bash, version 5.3.9(1)-release`.
- **Proof binding check:** `python3 -I scripts/labs/lab_proof.py check scripts/labs/proofs/gdd-10-gitops-bridge.json` exited **`0`**, confirming all 7 blocks (53 statements) match `src/content/docs/prerequisites/git-deep-dive/module-10-gitops-bridge.md` SHA-256 `56687d9441da2893d3d0730f842cde4b486d69e01da44a0df0d7b74c4a092818`.

### Executed Git & `ssh-keygen` Parts (One Bash Session, Disposable Directory, Clean `HOME`)
All non-`kubectl` statements across Blocks 1–7 were run verbatim in one Bash session inside a disposable working directory with a clean temporary `HOME`:

| Block | Scope Executed | Exit Status | Observed Output vs "Check your result" |
| :--- | :--- | :--- | :--- |
| 1. Setup (L393–407) | Verbatim except `kubectl version --client` | `0` | Created `infra` on `refs/heads/main`, set `user.email=learner@example.invalid`, isolated env/config cleanly. |
| 2. Task 1 (L425–453) | Verbatim except `kubectl kustomize ... \| grep` | `0` | Created `catalog-api/base/{deployment.yaml,kustomization.yaml}` and overlay directories. |
| 3. Task 2 (L480–529) | Verbatim except `kubectl kustomize` and rendered-file `grep`s | `0` | Created both overlay `patch-*.yaml` and `kustomization.yaml` files cleanly. |
| 4. Task 3 (L556–560) | **Full block verbatim** | `0` | Printed `tag` and `v1.0.0 points at HEAD` — exact match to L568. |
| 5. Task 4 (L587–600) | Verbatim except `kubectl kustomize` and `diff` | `0` | Committed `1.5.0` `images` override on `main` (`git rev-list --count v1.0.0..main` printed `1`) and created detached worktree at `v1.0.0^{commit}`. |
| 6. Task 5 (L627–654) | Verbatim except final `kubectl kustomize ... \| grep` | `0` | Switched to `hotfix-1.0.1` at `v1.0.0`, committed memory limit, generated Ed25519 key + `allowed-signers`, signed `v1.0.1`; `git tag -v v1.0.1` exited `0` with `Good "git" signature for learner@example.invalid with ED25519 key SHA256:...`; `git rev-list --count v1.0.0..v1.0.1` printed `1`; ancestry check printed `main is not in v1.0.1` — exact match to L662. |
| 7. Cleanup (L669–671) | **Full block verbatim** | `0` | Printed `practice directory removed` and removed `$lab_root` cleanly — exact match to L671. |

### Reading Review of the `kubectl` Parts
- **Setup (L407):** `kubectl version --client` prints client and Kustomize versions without contacting a cluster (matches L386 and `scripts/labs/proofs/gdd-10-gitops-bridge.json` expectation `"Client Version: v1.37"`).
- **Task 1 (L453):** Valid `kustomize.config.k8s.io/v1beta1` base referencing `deployment.yaml`. Kustomize sorts YAML map keys alphabetically (`image:` before `name:` in `containers`), so `kubectl kustomize catalog-api/base | grep -E 'replicas|image'` prints `replicas: 1` and `- image: registry.example.com/catalog-api:1.4.0`, matching L461.
- **Task 2 (L525–529):** Both overlays use `resources: [../../base]` and `patches: [- path: ...]`, targeting `apps/v1` `Deployment` `catalog-api` and container `name: api` (strategic merge key). Staging adds `ENV_NAME=staging` (keeping `replicas: 1`); production sets `replicas: 3` and `resources.limits.cpu: 500m` with no `ENV_NAME`. `grep -c ENV_NAME ... || true` prints `0` without failing the block, matching L537.
- **Task 4 (L598–600):** The base `images` entry (`name: registry.example.com/catalog-api`, `newTag: 1.5.0`) changes only the rendered `image:` line from `1.4.0` to `1.5.0`. `diff ... || test $? -eq 1` prints that single `<` / `>` pair and accepts exit status 1 while failing on exit status 2, matching L608.
- **Task 5 (L654):** On `hotfix-1.0.1` branched from `v1.0.0`, `base/kustomization.yaml` has no `images` override while `patch-production.yaml` adds `memory: 512Mi`, so `kubectl kustomize catalog-api/overlays/prod | grep -E 'image|memory'` prints `- image: registry.example.com/catalog-api:1.4.0` and `memory: 512Mi`, matching L662.

---

## Verification Limits & Workspace State
- Limits: `kubectl` and `kustomize` are absent from this environment, so `kubectl version --client` and the four `kubectl kustomize` renders were verified by reading and against `scripts/labs/proofs/gdd-10-gitops-bridge.json` rather than live `kubectl` execution.
- Read-only check: `git status --short --branch` reported `## agy/turn-kd-38-gdd10prep-ed3` (zero files modified).

## Call ed4

Post-review confirmation call, run once under the lead's ruling after the review-of-record fix for F1 changed the page bytes.

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google family, native AGY, high effort, read-only) |
| Task | `turn-kd-38-gdd10prep-ed4`, run nonce `ecd0c91af48e4fdebc3ace4636c4d229` |
| Pinned head | `d9b53f824827d8acd02da3ec467f5e3b5d239843` |
| Lesson | SHA-256 `1a1ae34f0c2f593687edcd2b935c4a978a88cc923c41efff49fe371ce328dee0`, 724 lines |
| Input | the 29 `author_guidance` claims of the seed at that head |
| Finished | 2026-12-08T22:13:48Z |
| Sealed reply SHA-256 | `89dd721cee8c8dff4a20f6ba500886fe1b48d060faea0432edd3d475c19036ba` |
| Verdict | `APPROVE`; D1-D8 4, 5, 5, 4, 5, 5, 4, 5 (37/40); L1-L5 4, 5, 4, 4, 4 (21/25); guidance 29 APPROVE, 0 REJECT; no new finding |

The reply below is verbatim. Its local paths were already written as `[redacted]` by the reviewer, so nothing further was redacted.

---

VERDICT: APPROVE

Post-review confirmation editorial (call ed4) on `src/content/docs/prerequisites/git-deep-dive/module-10-gitops-bridge.md` at pinned head `d9b53f824827d8acd02da3ec467f5e3b5d239843` (page SHA-256 `1a1ae34f0c2f593687edcd2b935c4a978a88cc923c41efff49fe371ce328dee0`, 724 lines). Not a review of record and not a source verdict.

Verified via `git diff c43838f98e1a25f98a6f76602d5a4f97f41a9860 HEAD -- src/content/docs/prerequisites/git-deep-dive/module-10-gitops-bridge.md` and `git diff 479c13d0a1f9fa804e39bb247e432b488a1609f3 HEAD -- src/content/docs/prerequisites/git-deep-dive/module-10-gitops-bridge.md` (cwd: `[redacted]`): the page changed only in the Hands-On Exercise Setup paragraph (L390) and Setup Bash block (L393–399). All module (37/40) and lab (21/25) floors are met, all 29 guidance claims are approved for the new digest, and zero new findings are raised.

---

## 1. Rubric Scores

### Module Rubric (D1–D8) — Floor: every D >= 4, Sum >= 33/40

| Dimension | Score | One-line reason |
| :--- | :--- | :--- |
| D1 Learning Outcomes | 4/5 | Four measurable Bloom's 3–6 outcomes using action verbs, all locally achievable and mapped across teaching, quiz, and practice. |
| D2 Scaffolding & Structure | 5/5 | Coherent progression from push vs pull to Kustomize overlays, tag-based promotion, repository controls, drift diagnosis, decision guide, and dated snapshot, with worked examples before practice. |
| D3 Active Learning | 5/5 | Three distinct Pause & Predict prompts with closed reveals, goal-first tasks with planning/prediction prompts, scenario-based quiz, and an open-ended transfer challenge. |
| D4 Real-World Connection | 4/5 | Grounded operational framing, labelled hypotheticals, dated Landscape Snapshot, explicit `**Lesson advice.**` labelling, and accurate operational boundaries (controller RBAC, GitHub bypass/org scope, Flux two-resource change detection). |
| D5 Assessment Alignment | 5/5 | Every stated outcome is assessed across six distinct scenario questions (including automated-sync rollback and no-bypass GitHub controls) and an aligned local lab with explanatory feedback. |
| D6 Cognitive Load | 5/5 | Well-chunked sections, integrated ASCII and Mermaid visuals, strategic merge keys explained before patches, and concise tables without bloat. |
| D7 Engagement & Motivation | 4/5 | Direct, authoritative, well-paced prose with precise examples and tables and zero hype or robotic disclaimers. |
| D8 Practitioner Depth (`[MEDIUM]`) | 5/5 | Actionable decision guidance, concrete failure modes, and accurate practitioner mechanics (HPA `spec.replicas` + `RespectIgnoreDifferences`, app-of-apps admin boundary, SSH `allowedSignersFile`, `selfHeal` vs `prune`, GitHub bypass rules, Flux `GitRepository` vs `Kustomization` intervals). |
| **Sum** | **37/40** | **PASS** (every D >= 4 and sum >= 33/40). |

### Lab Rubric (L1–L5) — Floor: every L >= 4, Sum >= 21/25

| Dimension | Score | One-line reason |
| :--- | :--- | :--- |
| L1 Scenario-Based Design | 4/5 | Coherent `catalog-api` release-and-hotfix scenario with goal-first tasks, hardened session/environment isolation, and clean cleanup. |
| L2 Progressive Difficulty | 5/5 | Smooth progression from base render to overlays, annotated tag release, detached worktree diff against `main`, SSH-signed hotfix from tag, and an open-ended transfer challenge. |
| L3 Understanding Over Memorization | 4/5 | Tasks prompt learners to plan or predict outputs before running and check semantic invariants (object type, ancestry exclusion, single diff line, SSH signature, rendered fields). |
| L4 Hint & Feedback Quality | 4/5 | Every task pairs a conceptual Hint, runnable Solution, and Check your result explaining expected outputs and exit-code semantics (`grep -c`, `diff`, `git tag -v`). |
| L5 Transfer Potential | 4/5 | Open-ended Transfer challenge translates local tag-based hotfix work into an Argo CD `Application` update and repository controls. |
| **Sum** | **21/25** | **PASS** (every L >= 4 and sum >= 21/25). |

---

## 2. Assessment of the Setup Change (L390, L393–399)

- **Correctness and completeness:** Correct and complete for its stated purpose (resolving review-of-record round 1 P3 F1).
  - Moving `unalias -a` to L393 and adding `unset -f git kubectl ssh-keygen` at L394 removes inherited aliases and shell functions for all three external lab commands before the first `git` invocation (`git rev-parse --local-env-vars` at L395). Both commands exit `0` when no aliases or functions are defined, including under `set -u`.
  - Adding `GIT_TEMPLATE_DIR` to `unset CDPATH GIT_EXTERNAL_DIFF GIT_DIFF_OPTS GIT_TEMPLATE_DIR` (L399) clears inherited template directories before `git init -q -b main "$lab_root/infra"` (L404); combined with `GIT_CONFIG_NOSYSTEM=1`, `GIT_CONFIG_GLOBAL=/dev/null`, and `XDG_CONFIG_HOME="$lab_root/xdg-config"`, `git init` uses Git's default template (sample hooks only) and cannot inherit an active `pre-commit` hook.
  - The setup prose at L390 accurately describes the added actions ("removes the session's aliases and any shell functions named `git`, `kubectl` or `ssh-keygen`, clears Git's repository variables and the variables that change how `cd`, `git init` and Git's diffs behave...").
- **New defects introduced:** None. No downstream commands, line targets, or guidance claims are broken (`GDD10-G29` shifted cleanly to L663 and matches the updated seed input).

---

## 3. Guidance Record (29 Claims)

Bound to `src/content/docs/prerequisites/git-deep-dive/module-10-gitops-bridge.md` page SHA-256 `1a1ae34f0c2f593687edcd2b935c4a978a88cc923c41efff49fe371ce328dee0`. Verified programmatically against `guidance-claims.json` (cwd: `[redacted]`): `page_sha256` matches, count is 29, total line/text/label mismatches is 0.

| Claim ID | Page Lines | Decision | Reason (required for REJECT) |
| :--- | :--- | :--- | :--- |
| `GDD10-G01` | L72 | **APPROVE** | — |
| `GDD10-G02` | L164 | **APPROVE** | — |
| `GDD10-G03` | L166 | **APPROVE** | — |
| `GDD10-G04` | L214 | **APPROVE** | — |
| `GDD10-G05` | L216 | **APPROVE** | — |
| `GDD10-G06` | L223 | **APPROVE** | — |
| `GDD10-G07` | L227 | **APPROVE** | — |
| `GDD10-G08` | L250 | **APPROVE** | — |
| `GDD10-G09` | L276 | **APPROVE** | — |
| `GDD10-G10` | L278 | **APPROVE** | — |
| `GDD10-G11` | L284–289 | **APPROVE** | — |
| `GDD10-G12` | L301 | **APPROVE** | — |
| `GDD10-G13` | L302 | **APPROVE** | — |
| `GDD10-G14` | L303 | **APPROVE** | — |
| `GDD10-G15` | L305 | **APPROVE** | — |
| `GDD10-G16` | L328 | **APPROVE** | — |
| `GDD10-G17` | L329 | **APPROVE** | — |
| `GDD10-G18` | L330 | **APPROVE** | — |
| `GDD10-G19` | L331 | **APPROVE** | — |
| `GDD10-G20` | L332 | **APPROVE** | — |
| `GDD10-G21` | L333 | **APPROVE** | — |
| `GDD10-G22` | L334 | **APPROVE** | — |
| `GDD10-G23` | L335 | **APPROVE** | — |
| `GDD10-G24` | L336 | **APPROVE** | — |
| `GDD10-G25` | L350 | **APPROVE** | — |
| `GDD10-G26` | L357 | **APPROVE** | — |
| `GDD10-G27` | L364 | **APPROVE** | — |
| `GDD10-G28` | L378 | **APPROVE** | — |
| `GDD10-G29` | L663 | **APPROVE** | — |

Summary: **29 APPROVE**, **0 REJECT** (bound to page SHA-256 `1a1ae34f0c2f593687edcd2b935c4a978a88cc923c41efff49fe371ce328dee0`).

---

## 4. New Numbered Findings

None (0 MATERIAL, 0 NIT).

---

## 5. Hands-On Exercise Execution & Proof Check

### Environment & `lab_proof.py check`
- **Tool check** (cwd: `[redacted]`): `kubectl` is **missing** (`command -v kubectl` failed; `kustomize` is also missing). Available tools: `git version 2.53.0`, `OpenSSH_10.2p1`, `GNU bash, version 5.3.9(1)-release`.
- **Proof check** (`python3 -I scripts/labs/lab_proof.py check scripts/labs/proofs/gdd-10-gitops-bridge.json`, cwd: `[redacted]`): exited **`0`**; reported 7 blocks (54 statements total; Setup = 14 statements) bound to `src/content/docs/prerequisites/git-deep-dive/module-10-gitops-bridge.md` (`1a1ae34f0c2f593687edcd2b935c4a978a88cc923c41efff49fe371ce328dee0`).

### Exercise Run with Failing `GIT_TEMPLATE_DIR/hooks/pre-commit`
- **Setup:** One Bash session (`bash --noprofile --norc`) started via `env -i` in a disposable working directory (`[redacted]`) with a clean temporary `HOME` (`[redacted]`), `GIT_TEMPLATE_DIR` pointing to a template whose executable `hooks/pre-commit` always exits `42`, plus hostile `git` alias (`shopt -s expand_aliases`) and hostile `git`, `kubectl`, and `ssh-keygen` shell functions defined prior to Block 1.
- **Control check:** Verified separately that without unsetting `GIT_TEMPLATE_DIR`, the same failing `hooks/pre-commit` triggers and blocks `git commit` (`CONTROL_BLOCKED_AS_EXPECTED`); verified separately that `unalias -a` and `unset -f git kubectl ssh-keygen` exit `0` in a clean shell with `set -euo pipefail` (`CLEAN_UNSET_OK`).
- **Result across Blocks 1–7 (all Git and `ssh-keygen` statements verbatim; `kubectl` commands omitted):** Exited **`0`**.
  - **Block 1 (Setup, L393–407):** Cleared aliases, functions, local Git env vars, and `GIT_TEMPLATE_DIR`; `find .git/hooks -type f ! -name '*.sample'` was empty; created `infra` on `refs/heads/main` with `user.email=learner@example.invalid`.
  - **Blocks 2–3 (Tasks 1–2):** Wrote base and staging/prod overlay manifests cleanly.
  - **Block 4 (Task 3, L557–561, full block verbatim):** **Task 3's commit succeeded** (exit `0`, hostile `pre-commit` hook never installed or run); printed `tag` and `v1.0.0 points at HEAD`.
  - **Block 5 (Task 4, L588–598):** Committed `1.5.0` `images` override on `main` (`git rev-list --count v1.0.0..main` = `1`) and created detached worktree at `v1.0.0^{commit}`.
  - **Block 6 (Task 5, L628–654):** Cut `hotfix-1.0.1` from `v1.0.0`, committed memory limit, generated Ed25519 key + `allowed-signers`, signed and verified `v1.0.1` (`Good "git" signature for learner@example.invalid with ED25519 key SHA256:...`), printed `1` and `main is not in v1.0.1`.
  - **Block 7 (Cleanup, L670–672, full block verbatim):** Printed `practice directory removed` and removed `$lab_root`.

### Verification Limits & Workspace State
- **Limits:** `kubectl` is absent in this environment, so `kubectl version --client` and the four `kubectl kustomize` renders were not executed live (their commands and manifests are unchanged since ed3).
- **Read-only check:** `git status --short --branch` (cwd: `[redacted]`) returned `## agy/turn-kd-38-gdd10prep-ed4` with zero modified or untracked files.
