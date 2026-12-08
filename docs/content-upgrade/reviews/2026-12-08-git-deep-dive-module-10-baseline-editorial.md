# Git Deep Dive 10 baseline editorial (#2278)

Independent whole-page editorial on the main bytes before the repair. Not a review of record and not a source verdict.

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google family, native AGY, high effort, read-only) |
| Task | `turn-kd-38-gdd10prep-ed1`, run nonce `5df9e07c54d64b80adc3fb3d47504db4` |
| Pinned head | `c84d17a287680da9d7377b2c6551a17b103461dc` (lesson bytes equal to `main` `994addafe136e6b24cd95b746affbac8fc87a82b`) |
| Lesson | SHA-256 `0c267693186005b321137d85e4995e39b2d6ae1d16688d44fb4e233e7ecc61e4`, 687 lines |
| Finished | 2026-12-08T21:07:31Z |
| Sealed reply SHA-256 | `f70fbeb483648c8e63e41559503ffd486edf72979b72ce3a0477464e365c214c` |
| Verdict | `NEEDS_CHANGES`; D1-D8 3, 3, 2, 3, 2, 3, 3, 3 (22/40); L1-L5 2, 2, 2, 2, 2 (10/25) |

The reply below is verbatim; it contains no local paths, so nothing was redacted.

---

VERDICT: NEEDS_CHANGES

Diagnostic whole-page editorial on `src/content/docs/prerequisites/git-deep-dive/module-10-gitops-bridge.md` (pinned head `c84d17a28768`, lesson bytes matching `main` `994addafe136`, SHA-256 `0c267693186005b321137d85e4995e39b2d6ae1d16688d44fb4e233e7ecc61e4`, 687 lines). Not a review of record and not a source verdict.

**Citation Gate:** **FAIL** — every source URL is unpinned/floating, zero Git manual sources are cited, third-party tools and history claims (2017 Weaveworks origin, Crossplane, SOPS, External Secrets Operator) have no sources, an unused CNCF link appears in `## Sources`, and zero editorial recommendations carry a `**Lesson advice.**` label.

---

## Rubric Scores

### Module Rubric (D1–D8) — Floor: every D >= 4, Sum >= 33/40

| Dimension | Score | One-line reason |
| :--- | :--- | :--- |
| D1 Learning Outcomes | 3/5 | Five Bloom's 3–5 outcomes exist, but Outcomes 2–5 lack hands-on practice and Outcome 5 ("Implement branch protection...") is unimplementable locally and lacks even a worked `CODEOWNERS` example. |
| D2 Scaffolding & Structure | 3/5 | Clear macro arc (push→pull, Kustomize, tags, security, drift), disrupted by three-pass summary repetition, unlinked prerequisites, false transition copy, orphaned Cards A–D, and an exercise that abandons Git after `git init`. |
| D3 Active Learning | 2/5 | Fails all five Prediction & Transfer Card clauses: Cards A–D duplicate the four in-body prompts verbatim, all four post-reveal "Write ..." lines appear after `</details>`, and L289 answers its own question inline. |
| D4 Real-World Connection | 3/5 | Grounded operational framing, but fails Citation Gate via unsourced history/tools, undated vendor specifics, an inaccurate "Cannot access" security diagram, and zero `**Lesson advice.**` labels. |
| D5 Assessment Alignment | 2/5 | Four of five outcomes (2–5) have zero hands-on practice, Quiz Q4 duplicates Pause #3 and Card C verbatim, Quiz Q2 relies on untaught tracking labels/annotations, and the lab checks none of its success criteria. |
| D6 Cognitive Load | 3/5 | Helpful diagrams and chunking are undercut by heavy BLOAT (HPA repeated 7 times, tags 6 times, overlays 4+ times) alongside UNDER-EXPLANATION (strategic merge keys, Flux `GitRepository`, `CODEOWNERS`, self-updating `Application`). |
| D7 Engagement & Motivation | 3/5 | Clear prose and strong opening scenario are degraded by four robotic/inaccurate meta-disclaimers, repetitive decision sections, hyperbole ("mathematically sound"), and a frontmatter/banner duration conflict. |
| D8 Practitioner Depth (`[MEDIUM]`) | 3/5 | Includes Patterns, Decision Framework, and Common Mistakes, but contains material factual errors across Git signing/tags, Argo CD, Flux, OpenGitOps, HPA `replicas`, and GitHub authorization/RBAC. |
| **Sum** | **22/40** | **FAIL** (below 33/40 sum, all D1–D8 below the 4 floor, and Citation Gate failed). |

### Lab Rubric (L1–L5) — Floor: every L >= 4, Sum >= 21/25

| Dimension | Score | One-line reason |
| :--- | :--- | :--- |
| L1 Scenario-Based Design | 2/5 | Brief context followed by prescriptive copy-paste steps; writes under `~/gitops-dojo` with no isolation, Git identity, or cleanup, and never uses Git after `git init`. |
| L2 Progressive Difficulty | 2/5 | Flat, repetitive file-creation tasks (Tasks 1–4) plus two `kubectl kustomize` commands (Task 5); no progression into Git tagging, drift diagnosis, signing, or `CODEOWNERS`, and no stretch task. |
| L3 Understanding Over Memorization | 2/5 | Relies on eyeballing two rendered manifests with zero automated checks, no failure/drift diagnosis, no "what breaks if X changes" check, and no Git commits or tags. |
| L4 Hint & Feedback Quality | 2/5 | Zero tiered hints across all five tasks; every task jumps straight to a collapsed Solution with raw YAML fences and no verification or error-troubleshooting guidance. |
| L5 Transfer Potential | 2/5 | No generalization guidance and no open-ended transfer challenge; the appended Cards A–D only repeat earlier in-body prompts verbatim. |
| **Sum** | **10/25** | **FAIL** (below 21/25 sum and all L1–L5 below the 4 floor). |

### Prediction and Transfer Card Checklist

| Clause | Result | Page lines and evidence |
| :--- | :--- | :--- |
| 1. Heading and outcome or task | FAIL | L626–660: Cards A–D have no dedicated heading and no opening sentence naming the outcome or exercise task they practise. |
| 2. Distinct reasoning and preserved content | FAIL | Cards A, B, C, and D (L626–660) duplicate Pause #1 (L73–80), Pause #2 (L182–189), Pause #3 (L254–261) + Quiz Q4 (L431–435), and Pause #4 (L371–378) verbatim. |
| 3. Order, feedback, disclosure, in-body prompts | FAIL | L82, L191, L263, L380 place "Write ... before you continue" *after* `</details>`; L289 answers its own question inline in the next sentence with no stop/reveal separation. |
| 4. Count and placement | PARTIAL | Four cards placed after Task 5 and before Success Criteria, but unheaded and 100% redundant (retire all four, matching `module-8-scale.md`). |
| 5. Transition and scope copy | FAIL | L82, L191, L263, L380 are robotic disclaimers; L191 ("The commands below render the overlay") and L263 ("The next section is about how promotion is recorded") are factually wrong about what follows. |

---

## Numbered Findings

### 1. [MATERIAL] Security table and diagram falsely claim authorization relies "entirely on Git" and attackers "Cannot access" the operator (L293, L309, L323)
- **Defect:** L323 (Authorization row) states that GitOps *"Relies entirely on Git repository permissions and branch protection rules."* This is factually false and contradicts L84 and L345: a GitOps controller still requires Kubernetes RBAC (and tool-level boundaries such as Argo CD `AppProject` allowlists or Flux service account impersonation) to constrain what manifests in Git can mutate in the cluster. Separately, the Mermaid diagram at L309 asserts `Attacker2[Attacker] -.->|Cannot access| Operator`, overstating pull-model security and contradicting L293 ("Attackers still have targets"). Calling the setup "Zero-Trust GitOps" (L23, L34, L293, L304, L318) without defining or citing a zero-trust standard is also unsupported hype.
- **Fix:** Correct L323 to explain that Git repository permissions and branch protections gate *change proposals*, while Kubernetes RBAC, admission controls, and controller project/impersonation rules gate *cluster mutation*. Replace `Cannot access` at L309 with an accurate boundary (e.g., `No cluster credentials in CI`) and drop the unsourced "zero-trust" label unless grounded in a cited standard.

### 2. [MATERIAL] Overgeneralisations that GitOps controllers always run inside the target cluster and always auto-recreate deleted resources (L32, L42, L73–80, L293, L320, L341, L626–633)
- **Defect:**
  1. L32, L42, L293, and L320 state unconditionally that the GitOps controller runs *inside* the managed cluster and keeps production credentials in-cluster. Both Argo CD (via external Cluster Secrets in hub-and-spoke setups) and Flux (via `spec.kubeConfig` on `Kustomization`/`HelmRelease`) support remote cluster reconciliation from a management cluster, and OpenGitOps v1.0.0 does not require in-cluster placement.
  2. Pause #1 (L73–80) and Card A (L626–633) state unconditionally that deleting a live Service causes the GitOps operator to recreate it automatically. In Argo CD, automated sync is opt-in and `selfHeal` defaults to `false`; without both enabled, Argo CD only marks the Application `OutOfSync` (which L322 later concedes, creating an internal contradiction).
- **Fix:** Scope the in-cluster description explicitly to the single-cluster model and note that hub-and-spoke multi-cluster deployments hold spoke-cluster credentials in the management cluster. In Pause #1 (and L341), specify that automatic recreation occurs when continuous reconciliation/automated sync with self-healing is enabled (and otherwise the controller surfaces drift without mutating).

### 3. [MATERIAL] Argo CD and Flux mechanics conflated, incomplete, or using non-standard defaults (L222–225, L235, L242, L333, L337, L339, L341, L365, L419)
- **Defect:**
  1. **Namespace & controller logs (L235, L337):** Argo CD's standard upstream install uses namespace `argocd`, not `gitops-system` (used without noting it is a custom namespace). L337 instructs diagnosing rendering errors via `statefulset/argocd-application-controller`, omitting `deployment/argocd-repo-server`, which actually runs Kustomize/manifest rendering in Argo CD.
  2. **Argo CD vocabulary treated as universal (L333, L341, L347, L365, L438):** `OutOfSync`, `Degraded`, `selfHeal`, and a "manual sync button" are Argo CD terms/fields, not universal GitOps primitives. Flux uses `Kustomization` conditions (`Ready`, `Reconciling`, `Stalled`), has `spec.prune` (default `false`), and has no separate `selfHeal` toggle (reconciliation runs on `spec.interval` unless `spec.suspend: true`).
  3. **Flux architecture split omitted (L339):** Flux separates Git source fetching (`GitRepository` in `source-controller`, where branch/tag/semver refs live) from manifest rendering/application (`Kustomization` in `kustomize-controller`). Treating Flux `Kustomization` as a direct 1:1 counterpart to an Argo CD `Application` misrepresents Flux.
  4. **Self-updating `Application` hand-wave (L222–225):** The sequence diagram shows `Dev->>Git: Update Prod Operator targetRevision to v1.5.0` → `Git-->>ProdOp: Detects updated targetRevision` without explaining that an `Application` watching `overlays/prod` does not watch its own `Application` manifest unless managed by a parent `Application`/controller or applied separately.
- **Fix:** Pin Argo CD and Flux docs to explicit release tags; use standard namespace conventions (`argocd`, `flux-system`) or label custom names explicitly; include `argocd-repo-server` for rendering failures; explain Flux's `GitRepository` + `Kustomization` split; clearly attribute `OutOfSync`/`selfHeal` to Argo CD and `Ready`/`spec.prune`/`spec.interval` to Flux; and clarify in the sequence diagram/prose how the production `Application` update reaches the cluster.

### 4. [MATERIAL] OpenGitOps v1.0.0 principles paraphrased loosely; Kustomize overgeneralised and patch mechanics under-explained (L42, L90, L150–170, L391, L622, L672–673)
- **Defect:**
  1. L42 and L391 loosely paraphrase the four OpenGitOps v1.0.0 principles ("versioned immutability", omitting "observe actual system state and attempt to apply the desired state" and conflating OpenGitOps's store-agnostic "versioned and immutable" principle exclusively with Git). L673 links floating `blob/main/PRINCIPLES.md` instead of tag `v1.0.0`.
  2. L90 calls Kustomize *"the standard tool for that job"* (violates `durable-vendor-content.md` §3 against single-tool crowning; Kustomize is built into `kubectl`, alongside alternatives such as Helm).
  3. L170 claims an operator renders the Deployment *"in memory"*, an unverified implementation detail (`argocd-repo-server` and controllers may use temporary directories/caches).
  4. L150–168 never explains *why* the patch merges into container `web` (Kubernetes strategic merge patch matching on `name: web`), leaving a common failure mode (typo in container `name` creating a broken second container) unexplained (UNDER-EXPLANATION).
  5. L622 calls matching `kubectl kustomize` output *"mathematically sound"*, which is unsourced hyperbole (`kubectl kustomize` does not even validate schemas against a Kubernetes API server).
- **Fix:** Quote/cite the four OpenGitOps v1.0.0 principles accurately from the pinned `v1.0.0` tag; describe Kustomize as Kubernetes's built-in declarative overlay tool (via `kubectl kustomize` / `kubectl apply -k`); replace "in memory" with "renders the final manifests before applying them"; briefly explain strategic merge keys (`name`); and replace "mathematically sound" with what `kubectl kustomize` actually verifies (valid Kustomize composition and expected rendered fields).

### 5. [MATERIAL] Git signing, tag mutability, and commit-integrity claims have mechanical gaps and overgeneralisations (L205, L220, L269, L278–285, L321, L355, L433, L454)
- **Defect:**
  1. **Redundant `-S` and missing verification config (L278–285):** The block sets `commit.gpgsign true` and comments "(Git automatically uses the configured key)" yet still passes `-S` to `git commit`, obscuring what `commit.gpgsign` does. It also omits `gpg.ssh.allowedSignersFile`, which `git` requires to *verify* SSH signatures locally (`git log --show-signature` / `git verify-commit`).
  2. **Unsigned tags vs signed-tag claims (L220, L454):** L220 teaches `git tag -a` (unsigned annotated tag) and L278–285 configures only `commit.gpgsign`, which does **not** sign tags (`tag.gpgSign` / `git tag -s` is separate per `git-config(1)` and `git-tag(1)`), yet L454 cites "required signed commits or tags".
  3. **Tags and Git history called "immutable" (L205, L321, L355, L433, L454):** In core Git, tags are refs under `refs/tags/` that can be deleted or force-moved, and branches can be force-pushed; immutability comes from **forge branch/tag protection rules**, not Git refs alone (which L269 hints at, contradicting L205/L321).
- **Fix:** Cite Git v2.56.1 (`git-config`, `git-commit`, `git-tag`, `git-verify-commit`, `git-verify-tag`); distinguish `commit.gpgsign` vs `-S` and `tag.gpgSign` vs `git tag -s`; note `gpg.ssh.allowedSignersFile` for local SSH verification; and state accurately that Git commit objects are content-addressed/tamper-evident while ref/tag immutability requires forge protection rules.

### 6. [MATERIAL] GitHub-specific forge features presented as generic Git rules and missing enforcement prerequisites (L197, L273, L287, L291, L454, L681–682)
- **Defect:**
  1. `CODEOWNERS`, branch protection, tag rulesets, required status checks, and signature rejection are **forge** features (GitHub, GitLab, etc.), not core Git mechanics, yet the prose mixes them seamlessly with Git commands.
  2. L197 and L291 claim a `CODEOWNERS` rule "can require" approvals without stating that on GitHub `CODEOWNERS` only auto-requests reviews unless **"Require review from Code Owners"** is enabled in a branch protection rule or repository ruleset.
  3. Tag protection (needed to keep release tags immutable) uses GitHub **tag rulesets**, not branch protection rules, and L681–682 links neither `CODEOWNERS` docs nor tag ruleset docs.
- **Fix:** Clearly separate core Git capabilities from forge enforcement; place GitHub-specific mechanics (`CODEOWNERS` + "Require review from Code Owners", branch/tag rulesets, commit signature verification) into a sourced, dated forge note citing the exact GitHub Docs pages (including `CODEOWNERS` and rulesets).

### 7. [MATERIAL] Kubernetes HPA guidance omits omitting `spec.replicas` and Argo CD `RespectIgnoreDifferences`; Secrets tools unsourced; stale `1.35+` version pin (L34, L84, L287, L325, L343, L359, L399, L445–448, L462)
- **Defect:**
  1. **HPA + GitOps (L343, L445–448):** Recommends only configuring the GitOps operator to "ignore the specific field". Kubernetes HPA docs and Argo CD best practices recommend **omitting `spec.replicas` from the Deployment manifest** when an HPA manages scaling; if `spec.replicas` is kept in Git, Argo CD requires both `ignoreDifferences` and `syncOptions: [RespectIgnoreDifferences=true]` (or Server-Side Apply field-manager ownership) to avoid overwriting replicas during sync.
  2. **Secrets (L325, L359, L399):** Cites SOPS and External Secrets Operator with zero sources in `## Sources`, and omits a `kubernetes.io` Secrets source backing the base64-encoding statement.
  3. **Stale Kubernetes pin (L34, L287, L462):** References `Kubernetes 1.35+`, whereas `docs/pins/kubernetes.yaml` sets `exam_pin.kubernetes_minor: "1.37"` (verified `2026-11-28`; supported minors `["1.37", "1.36", "1.35"]`).
- **Fix:** Teach omitting `spec.replicas` for HPA-managed workloads alongside tool-specific diff-ignoring/SSA caveats; add `kubernetes.io` Secrets docs (and either cite pinned SOPS/ESO docs or state the pattern generically as encrypted-in-Git vs external-secret-reference without unverified vendor details); update/align the Kubernetes reference to `docs/pins/kubernetes.yaml` (`1.37`) or remove unnecessary version qualifiers where the Kustomize/Deployment features are version-stable.

### 8. [MATERIAL] Vendor-specific statements woven through timeless prose without a dated snapshot (L42, L50–59, L227–250, L337–339, L392–393, L674–683)
- **Defect:** Under `agents_extensions/claude/rules/durable-vendor-content.md`, fast-moving vendor specifics (AWS EKS CLI command, Argo CD `v1alpha1` `Application` CRD and `syncPolicy` fields, Flux `Kustomization`, Crossplane, SOPS, External Secrets Operator, GitHub rulesets/branch protection) must be isolated in a dated snapshot or Rosetta-style capability table (`as of YYYY-MM` + "verify before relying"), and one vendor (Argo CD) should not serve as the unlabeled hero tool while Flux receives two sentences.
- **Fix:** Organize the prose around the durable spine (OpenGitOps v1.0.0 principles, Git repository layout/Kustomize overlays, Git tag/commit mechanics, signing, drift/reconciliation model) and quarantine Argo CD vs Flux vs GitHub specifics (pinned to explicit release versions and dated `as of 2026-12`) into a compact Rosetta capability table / dated snapshot.

### 9. [MATERIAL] Unsourced figures, history, and trivia; unpinned `## Sources`; zero Git manual citations; unused source (L28–31, L322, L390–393, L670–683)
- **Defect:**
  1. **L390:** `"The term GitOps was coined in 2017: Alexis Richardson of Weaveworks..."` has no captured source in `## Sources` and adds historical trivia rather than serving a learning outcome.
  2. **L392:** Crossplane claim is completely unsourced and outside the five stated outcomes.
  3. **L393 & L322:** `"production systems often add webhooks"` and `"within minutes"` are unsourced operational claims (Argo CD's default 3-minute poll and Flux's `spec.interval` are verifiable from pinned docs; "often" is not).
  4. **L28–31:** The hypothetical scenario includes invented numeric specifics (`2:00 PM`, `thousands of customers per minute`, `Three days earlier`), which `module-8-scale.md` stripped even from hypotheticals so the source verifier has no fabricated figures to contest.
  5. **L670–683 (`## Sources`):** Every URL is unpinned (`blob/main`, `/en/stable/`, floating docs); **zero** Git v2.56.1 manual pages are cited despite this being Git Deep Dive Module 10; and L683 (`CNCF Argo project`) supports no claim in the body.
- **Fix:** Cut the unsourced 2017 Weaveworks item and the off-topic Crossplane item (replace Did You Know with 2–3 verifiable facts from pinned Git v2.56.1, OpenGitOps v1.0.0, or Kubernetes/Kustomize docs that serve the outcomes). Strip invented metrics from the hypotheticals. Pin every source URL (Git `v2.56.1`, OpenGitOps `v1.0.0`, pinned Argo CD and Flux releases, `kubernetes.io` at the exam pin, exact GitHub Docs URLs) and remove unused links.

### 10. [MATERIAL] Operational advice and trade-offs lack `**Lesson advice.**` labels throughout (L46, L86, L94, L193, L199, L203–205, L252, L265, L269, L289, L325–327, L335, L347–405, L419–454, L631–658)
- **Defect:** Zero occurrences of `**Lesson advice.**` appear on the page. Extensive engineering recommendations (permission-first rollouts, trunk overlays vs environment branches, separate app/infra repos, staging-on-`main`/prod-on-tags, SemVer habits, break-glass policy, 4-step debugging order, Patterns & Anti-Patterns, Decision Framework, Common Mistakes fixes, and prescriptive Quiz/Card answers) are written in the same declarative voice as upstream documentation facts.
- **Fix:** Prefix all non-manual recommendations and trade-offs with `**Lesson advice.**` and rename the Common Mistakes third column from `How to Fix It` to `Lesson advice` (matching `module-8-scale.md` L302), so the source round cleanly separates `author_guidance` from verified technical claims.

### 11. [MATERIAL] Severe outcome-to-practice misalignment: Outcomes 2–5 have zero hands-on practice; Outcome 5 lacks a worked example; Quiz Q2/Q4 defects (L20–24, L197, L291, L416–421, L430–435, L458–668)
- **Defect:**
  - **Outcome 1 (Kustomize overlays):** Taught, quizzed (Q3), and practised (Tasks 1–5).
  - **Outcome 2 (Git tag-based promotion):** Taught and quizzed (Q4), but **0 hands-on practice** (the lab never runs `git commit`, `git tag -a`, or a hotfix branch from a tag).
  - **Outcome 3 (Diagnose state drift):** Taught and quizzed (Q1, Q2, Q5, Q6), but **0 hands-on practice** (no local drift comparison or broken-overlay diagnosis).
  - **Outcome 4 (Evaluate branch protection & commit signing):** Taught and partially quizzed (Q7), but **0 hands-on practice** (no local SSH commit signing/verification or signature-failure inspection).
  - **Outcome 5 (Implement branch protection & directory isolation):** Uses "Implement" for a forge setting that cannot be implemented locally, never shows even a single `CODEOWNERS` snippet in the body (UNDER-EXPLANATION), and has **0 hands-on practice**.
  - **Quiz Q2 (L416–421):** The answer hinges on *"tracked via owner labels or annotations"*, a mechanism never taught anywhere in the body.
  - **Quiz Q4 (L430–435):** Duplicates Pause #3 (L254–261) and Card C (L644–651) with identical scenario and reasoning.
- **Fix:** Reframe Outcome 5 so it is honestly achievable locally (e.g., *Configure directory ownership rules (`CODEOWNERS`) and specify branch/tag protection requirements...*) and add a worked `CODEOWNERS` example in the body. Expand the local Hands-On Exercise so every outcome (1–5) has a concrete task (Kustomize overlays + Git commit; annotated tag promotion & hotfix branch from tag; local drift diff + broken overlay diagnosis; local SSH commit/tag signing & verification with `allowedSignersFile`; `CODEOWNERS` path mapping). Teach resource tracking in the drift section if Q2 stays, and replace Quiz Q4 with a distinct promotion/rollback scenario that does not duplicate Pause #3.

### 12. [MATERIAL] Cards A–D and post-reveal "Write ... before you continue" devices fail all five Prediction & Transfer Card clauses (L73–82, L182–191, L254–263, L289, L371–380, L626–660)
- **Defect:**
  1. Cards A–D (L626–660) have no heading or outcome line, are 100% verbatim duplicates of the four earlier Pause & Predict prompts, and state broken premises without a shared learner instruction.
  2. L82, L191, L263, and L380 place `"Write ... before you continue."` *after* `</details>`, followed by robotic meta-disclaimers — two of which are flatly wrong (L191 claims "The commands below render the overlay" when prose about branch-per-environment follows; L263 claims "The next section is about how promotion is recorded" when the next paragraph is Semantic Versioning in the same section).
  3. L289 asks a decision question and immediately answers it in the next sentence without a pause or `<details>` reveal.
- **Fix:** Retire Cards A–D completely (matching `module-8-scale.md`). Delete all four post-reveal "Write ..." and disclaimer lines (L82, L191, L263, L380). Convert L289 into a proper `**Pause and predict:**` block with a closed `<details><summary>Check your prediction</summary>` reveal (or rewrite as a labelled `**Lesson advice.**` paragraph without a rhetorical question).

### 13. [MATERIAL] Hands-On Exercise fails isolation, reproducibility, verification, and Git-course integration (L458–669)
- **Defect:**
  1. **Writes to learner's home directory (L469):** `mkdir -p ~/gitops-dojo && cd ~/gitops-dojo` mutates `$HOME` instead of using `mktemp -d`.
  2. **No Git environment isolation or identity (L468–471):** Does not unset Git local env vars (`git rev-parse --local-env-vars`), `CDPATH`, aliases, or global/system config (`GIT_CONFIG_NOSYSTEM=1`, `GIT_CONFIG_GLOBAL=/dev/null`, `GIT_ATTR_NOSYSTEM=1`, `XDG_CONFIG_HOME`, `LC_ALL=C`); uses bare `git init` without `-b main` or repo-local `user.name`/`user.email`.
  3. **No Cleanup block:** Leaves `~/gitops-dojo` on disk.
  4. **Manual YAML transcription (L495–602):** Tasks 2–4 supply six bare `yaml` blocks instead of runnable Bash heredocs (`cat <<'EOF' > ...`), preventing deterministic hosted-lab replay and inviting learner copy-paste typos.
  5. **No checks of Success Criteria (L614–620, L662–668):** Never asserts rendered replica counts, `ENV_NAME` presence/absence, CPU limit, or pristine `base/` (`git diff`).
  6. **Zero Git commands after `git init`:** In a Git Deep Dive capstone, the exercise never commits, tags, diffs, signs, or verifies a single Git object, and has zero hints (L4) or transfer challenge (L5).
- **Fix:** Rebuild the exercise following `module-8-scale.md`'s isolation pattern (`mktemp -d`, env/config scrubbing, `-b main`, local identity, prerequisite check at end of Setup, Bash heredocs for file creation, Tasks 1–5 covering all five outcomes with Goal / Hint / Solution / Check your result, verifiable assertions for every success criterion, a `### Cleanup` block, and a `### Transfer challenge`).

### 14. [MATERIAL] Heavy repetition (BLOAT) across body prose, Patterns & Anti-Patterns, Decision Framework, and Common Mistakes (L84, L94, L193–199, L203–205, L325, L333–405)
- **Defect:** The same core points are restated three to seven times across consecutive sections: HPA replica drift (L84, L333, L343, L357, L384, L405, L445), immutable production tags vs moving `main` (L203–205, L254–261, L355, L371–378, L431–435, L644–660), trunk overlays vs environment branches (L94, L193–195, L351, L382, L401, L426), plaintext secrets vs SOPS/ESO (L325, L359, L399), separate app/infra repos (L199, L353, L404), and manual sync button diagnosis (L335, L365, L438). `## Patterns & Anti-Patterns` (L349–366) and `## Decision Framework` (L367–386) largely re-summarize what the body just taught and what `## Common Mistakes` (L395–405) immediately repeats.
- **Fix:** Cut `## Patterns & Anti-Patterns` as a standalone prose repetition and condense `## Decision Framework` into one compact, `**Lesson advice.**`-labelled decision table (matching `module-8-scale.md` L281–293), keeping `## Common Mistakes` focused on distinct failure modes and fixes without re-explaining the same rules.

### 15. [MATERIAL] Frontmatter `timeToComplete` contradicts the banner; banner formatting, prerequisites, and Next Module line diverge from standards (L3–4, L10–14, L685–687)
- **Defect:**
  1. Frontmatter L4 states `timeToComplete: "60 minutes"`, directly contradicting the banner at L12 (`80–110 minutes (long-form read + hands-on exercise)`) and `src/content/docs/prerequisites/git-deep-dive/index.md` L28 (`80–110 min`).
  2. L10 has a stray trailing period after `` `[MEDIUM]` `` (`> **Complexity**: `[MEDIUM]`.`).
  3. L12 labels time `(long-form read + hands-on exercise)` instead of a planning estimate (`(planning estimate for reading, practice and quiz)` as in `module-8-scale.md` L10 and `index.md` L30).
  4. L14 lists prerequisites in plain text without linking `[Module 9: Automation and Customization — Hooks and Rerere](../module-9-hooks-rerere/)`.
  5. L3 `description` is a vague tagline instead of summarising the outcomes practised.
  6. L687 `## Next Module` alters the target page's actual title (`Module 1.1: Infrastructure as Code`), uses an absolute path instead of aligning with `index.md` L42 (`[Modern DevOps](../modern-devops/)`), and appends an unlabelled promotional blurb that creates unnecessary source-round claims.
- **Fix:** Remove `timeToComplete:` from frontmatter (keeping the banner as single source of truth at `80–110 minutes (planning estimate for reading, practice and quiz)`), remove the trailing period on L10, rewrite L3 `description` around the concrete outcomes, link Module 9 in L14, and simplify L687 to a clean title-and-route link (either `[Modern DevOps](../../modern-devops/)` or `[Module 1.1: Infrastructure as Code](../../modern-devops/module-1.1-infrastructure-as-code/)` without promotional filler).

### 16. [NIT] Unlabelled/non-portable illustrative shell snippets, legacy image tag, and "high availability" overstatement (L50–71, L514, L569)
- **Defect:**
  1. L50–59 (`aws eks update-kubeconfig ...`, `kubectl apply -f ...`) and L63–71 (`sed -i 's/frontend:v1.2.0/frontend:v1.2.1/g' deployment.yaml`) are not marked `# Illustrative:` (`module-quality.md` L56), and `sed -i` without backup extension fails on BSD/macOS while unescaped dots in `v1.2.0` match arbitrary characters.
  2. L514 uses `registry.k8s.io/echoserver:1.10` (an old archived sample image; fine as unpulled practice text if labelled, though `registry.k8s.io/pause` or current Kubernetes doc examples avoid legacy references).
  3. L569 claims `replicas: 3` and a `500m` CPU limit provide *"high availability"* (3 replicas without topology spread/anti-affinity, PDBs, or readiness probes is basic redundancy, not HA; also setting only `limits.cpu` omits explicit `requests` and memory settings).
- **Fix:** Prefix non-runnable concept snippets with `# Illustrative:` (and avoid GNU-only `sed -i` / unescaped regex dots, or show a clean `git commit` update); note explicitly that exercise manifests are local practice text (or update the example image); and soften L569 from "high availability" to "multiple replicas and a CPU limit".

---

## Hands-On Exercise Review Report

### Execution Status
- **Environment check:** `command -v kubectl kustomize` returned no output (exit status non-zero when tested directly: neither `kubectl` nor standalone `kustomize` is installed in this environment). `git` is available (`git version 2.53.0`).
- **Result:** Because no `kubectl` (1.35+ or otherwise) or `kustomize` binary is available here, **the Hands-On Exercise blocks could not be executed end-to-end**, and no live rendered output was captured. Every block below is reviewed by reading.

### Block-by-Block Reading Review
1. **Setup Instructions (L468–471):**
   ```bash
   mkdir -p ~/gitops-dojo && cd ~/gitops-dojo
   git init
   ```
   - **Isolation & hygiene defects:** Writes directly into the learner's `$HOME` (`~/gitops-dojo`) instead of a `mktemp -d` directory; does not clear inherited Git env vars (`git rev-parse --local-env-vars`), `CDPATH`, aliases, or global/system Git config/attributes; omits `-b main` (leaving default branch host-dependent); sets no repo-local `user.name`/`user.email`; and performs no tool prerequisite check (`kubectl version --client`).
2. **Task 1 (L480–484):**
   - `mkdir -p` creates `catalog-api/base`, `catalog-api/overlays/staging`, and `catalog-api/overlays/prod`. Valid shell commands, assuming cwd is `~/gitops-dojo`.
3. **Tasks 2–4 (L495–602):**
   - **Authoring/runner defect:** Six raw `yaml` blocks (`base/deployment.yaml`, `base/kustomization.yaml`, `overlays/staging/patch-env.yaml`, `overlays/staging/kustomization.yaml`, `overlays/prod/patch-production.yaml`, `overlays/prod/kustomization.yaml`) require manual file creation by the learner instead of runnable Bash heredocs.
   - **Static YAML/Kustomize trace:** All six manifests are valid 2-space YAML. `resources: [../../base]` referencing a base directory with its own `kustomization.yaml` is valid under Kustomize's default load restrictor. Both patches match `apps/v1` `Deployment` named `catalog-api` and container `name: api` (the strategic merge key for `containers`):
     * `catalog-api/overlays/staging` should render `replicas: 1`, `image: registry.k8s.io/echoserver:1.10`, `containerPort: 8080`, and `env: [{name: ENV_NAME, value: "staging"}]`.
     * `catalog-api/overlays/prod` should render `replicas: 3`, `image: registry.k8s.io/echoserver:1.10`, `containerPort: 8080`, `resources.limits.cpu: "500m"`, and no `env`.
4. **Task 5 (L614–620):**
   - Runs `kubectl kustomize catalog-api/overlays/staging` and `kubectl kustomize catalog-api/overlays/prod` without checking exit status or asserting any of the five Success Criteria (L664–668).
   - **Missing Git & cleanup:** Never commits the repository, never runs any Git command after `git init`, never verifies `base/` stayed unmodified, and provides no `### Cleanup` block to remove `~/gitops-dojo`.

---

## Verification Summary & Limits
- Verified file revision `c84d17a28768` (bytes matching `main` `994addafe136`, SHA-256 `0c267693186005b321137d85e4995e39b2d6ae1d16688d44fb4e233e7ecc61e4`, 687 lines) and read `docs/quality-rubric.md`, `docs/review-contract.md`, `agents_extensions/claude/rules/module-quality.md`, `agents_extensions/claude/rules/durable-vendor-content.md`, `docs/pins/kubernetes.yaml`, `src/content/docs/prerequisites/git-deep-dive/index.md`, `src/content/docs/prerequisites/git-deep-dive/module-8-scale.md`, `docs/content-upgrade/reviews/2026-12-08-git-deep-dive-module-8-source-repair.md`, and headers of `module-9-hooks-rerere.md` and `module-1.1-infrastructure-as-code.md`.
- Note: `.claude/rules/module-quality.md` and `.claude/rules/durable-vendor-content.md` do not exist at `.claude/rules/` in this checkout; the authoritative copies were read at `agents_extensions/claude/rules/module-quality.md` and `agents_extensions/claude/rules/durable-vendor-content.md`.
- Limit: `kubectl` and `kustomize` are absent from this environment, so Task 5 rendering was verified statically by reading rather than live execution; hosted lab evidence will be required after the exercise is repaired.
- Worktree state: read-only review; zero files modified.
