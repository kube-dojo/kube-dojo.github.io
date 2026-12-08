# Modern DevOps 1.1 baseline editorial (#2278)

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google, native AGY, high effort, read-only) |
| Task and run nonce | `turn-kd-38-md11prep-ed1`, `6d531d160c244d1f9fe524f99183463e` |
| Pinned head | `36a1690a08bb0b19a6851908d4aaee2c86d908f4`, with the main baseline page blob |
| Page SHA-256 | `86a43811b7bb6c80fd1d2e15f9016e38446e7b7bbdc66259fe5142816f92888c` |
| Finished UTC | `2026-12-08T21:11:42.641668+00:00` |
| Sealed reply SHA-256 | `6222b157e99a4a3d30e549f4e7cf43cbd0512fe125c30d22c37ae4ecd6969f72` |
| Verdict | NEEDS_CHANGES, D 24/40 and L 11/25 |

The reply is reproduced verbatim with local checkout locations redacted.

---

## Editorial Diagnosis: Modern DevOps Module 1.1 (`#2278` Repair Preparation)

**Verdict:** `NEEDS_CHANGES`

> Scope note: This is a read-only baseline whole-page editorial diagnosis for repair preparation (denominator: 1 full English page, [module-1.1-infrastructure-as-code.md]([redacted]), 751 lines). It is not a review of record and does not run the source round or live cluster execution.

### Checkout, Digest & Methodology Verification

- **Checked-out commit:** `36a1690a08bb0b19a6851908d4aaee2c86d908f4` (matches requested checkpoint)
- **Target page SHA-256:** `86a43811b7bb6c80fd1d2e15f9016e38446e7b7bbdc66259fe5142816f92888c` (matches requested digest)
- **Timestamp (UTC):** `Tue Dec  8 09:07:38 PM UTC 2026`
- **Governing docs read:** [quality-rubric.md]([redacted]), [review-contract.md]([redacted]), [README.md]([redacted]), [durable-vendor-content.md]([redacted]) (note: `.claude/rules/durable-vendor-content.md` does not exist at checkout root; the rule lives under `agents_extensions/claude/rules/`), plus [kubernetes.yaml]([redacted]), [module-quality.md]([redacted]), and [index.md]([redacted]).

---

### Rubric Scores

#### Module Scores (D1–D8, Complexity: `[MEDIUM]`)
**Floor:** every dimension `>= 4` AND sum `>= 33/40` → **FAIL** (`24/40`, 0/8 dimensions at floor).

| Dimension | Score | Line Evidence & Rationale |
|---|---|---|
| **D1 Learning Outcomes** | **3/5** | Lines 17–25 state 5 clear Level 4–6 action verbs (`Compare`, `Design`, `Implement`, `Diagnose`, `Evaluate`), but fail alignment: Outcome 2 (`Design` repo layout) and Outcome 4 (`Diagnose` drift origin) are neither worked-exampled nor practiced in the exercise (lines 323–390, 559–679), and Outcome 3 embeds a CLI style rule ("with the full `kubectl` CLI", line 23) inside a learning outcome. |
| **D2 Scaffolding & Structure** | **3/5** | Macro arc is sensible (problem → concepts → tools → K8s → repo/drift → workflow → patterns → decision → quiz → lab), but Prerequisites (line 13) omit Kubernetes/networking concepts heavily assumed later (`Deployment`, `ReplicaSet`, `ConfigMap`, `Service`, `NetworkPolicy`, `etcd`, `CIDR`, `VPC`); line 140 injects an abrupt `kubectl` note inside `## The IaC Tool Landscape`; state, anti-patterns, Did You Know, and Cards duplicate earlier sections; and Cards A–E sit headingless inside `### Task 5` (lines 681–724). |
| **D3 Active Learning** | **3/5** | Has 5 in-body prompts (lines 35, 59, 113, 273, 377), 7 scenario quiz questions (lines 515–557), a 5-task exercise, and 5 cards. However, the 5 in-body prompts have no immediate feedback/reveal, Cards A–E fail 4 of 5 clauses of the Prediction & Transfer Cards rubric (duplicating all 5 in-body prompts + Quiz Q4–Q6), and 4 of 5 exercise tasks are copy-paste recipes (only Task 3 asks learners to author YAML). |
| **D4 Real-World Connection** | **3/5** | Knight Capital opener (lines 29–31) and operational discussions of state locking, rollback limits, and CI least-privilege (lines 128–134, 413–415) are strong. Blocked from 4 by Citation Gate failures (11/12 sources in lines 736–747 are generic doc homepages; Terraform 2023 BSL/OpenTofu fork, server lead times, Chef/Puppet/Salt/Helm, and Ansible etymology lack claim-specific sources), inaccurate K8s selector failure mode (line 405), unisolated volatile vendor claims (lines 147–166, 213–219), and overstated pre-IaC caricature (lines 41–51). |
| **D5 Assessment Alignment** | **3/5** | Quiz questions (lines 517–557) are well-crafted scenario prompts with explanatory `<details>` answers. However, the exercise is mostly prescriptive step-following (Tasks 1, 2, 4, 5), fails to assess Outcome 2 (repo layout design) or authentic Outcome 4 (diagnosing unknown drift origin), omits expected outputs for self-checking, and duplicates scenarios across body prompts, quiz Q4–Q6, and Cards C–E. |
| **D6 Cognitive Load Management** | **3/5** | Individual paragraphs are clear and Mermaid/table formatting is clean, but 751 lines carry heavy bloat/repetition (state twice at lines 128–133 & 193–195; 5 Anti-Patterns repeated verbatim in Common Mistakes at lines 430–436 & 505–513; Did You Know repeating body at lines 498–501; 4x `kubectl` rationale), a broken ASCII decision flowchart (lines 442–473), unintroduced K8s/cloud jargon vs line 13 prerequisites, and a 300–650 line gap between in-body prompts and Cards A–E. |
| **D7 Engagement & Motivation** | **3/5** | Authoritative, respectful voice free of emojis or forced gamification, with strong practical framing. Pacing is dragged down by extensive macro repetition across 751 lines and undercut by optional clichés/caricatures ("Hope you remember… / Ask Dave", lines 41–51; uncited Ansible sci-fi trivia, line 500). |
| **D8 Practitioner Depth (`[MEDIUM]`)** | **3/5** | Contains strong `[MEDIUM]` structural sections (`Patterns & Anti-Patterns`, `Decision Framework`, `Common Mistakes`) and solid conceptual reasoning on state, immutability, push/pull, and rollback. Held below 4 by technical inaccuracies (immutable `apps/v1` selector claimed to "orphan old pods", line 405; API-object idempotency conflated with controller reconciliation, line 315), broken ASCII decision routing (lines 442–473), non-runnable pseudocode/fake `git log` (lines 101–124), and missing concrete mechanics for drift diffing (`kubectl diff`) and multi-environment module wiring. |
| **Sum** | **24/40** | **FAIL** (threshold: `>= 33/40` and all `>= 4`) |

#### Lab Scores (L1–L5, `## Hands-On Exercise`, lines 559–733)
**Floor:** every dimension `>= 4` AND sum `>= 21/25` → **FAIL** (`11/25`, 0/5 dimensions at floor).

| Dimension | Score | Line Evidence & Rationale |
|---|---|---|
| **L1 Scenario-Based Design** | **2/5** | Line 561 is a brief procedural intro with no production scenario, broken starting state, or real decisions. Tasks 1, 2, 4, and 5 (lines 571–621, 647–679) hand the learner exact copy-paste bash commands; only Task 3 (lines 623–645) withholds the commands. |
| **L2 Progressive Difficulty** | **2/5** | Task 1 (copy-paste Deployment) → Task 2 (copy-paste `sed` scale) → Task 3 (write 6-line ConfigMap) → Task 4 (drops *back down* to copy-paste `kubectl patch` + `apply`) → Task 5 (copy-paste cleanup). No integration step or stretch challenge. |
| **L3 Understanding Over Memorization** | **2/5** | Tasks 1–4 verify resource creation or patched field values via copy-paste; Task 2 does not even wait for `rollout status` (lines 613–614). No embedded prediction checks, `kubectl diff` inspection, unknown drift diagnosis, or "what breaks if…" prompts within the lab tasks. |
| **L4 Hint & Feedback Quality** | **2/5** | Zero tiered hints (`concept → component → command`) anywhere. Task 3 puts the entire finished solution directly inside one `<details><summary>Solution for Task 3</summary>` (lines 627–645). Tasks 1, 2, 4, 5 expose commands upfront and provide only post-hoc solution notes with sparse error-to-cause guidance. |
| **L5 Transfer Potential** | **3/5** | Core declarative apply/drift-repair habit is transferable and Task 4/5 notes briefly mention production equivalents (lines 660, 677), but the lab lacks an explicit generalization discussion, reflection question, or open-ended transfer challenge. |
| **Sum** | **11/25** | **FAIL** (threshold: `>= 21/25` and all `>= 4`) |

---

### Prediction and Transfer Review (`docs/quality-rubric.md` Clauses 1–5)

| Field | Evidence |
|---|---|
| Reviewed page revision and digest | `36a1690a08bb0b19a6851908d4aaee2c86d908f4` / `86a43811b7bb6c80fd1d2e15f9016e38446e7b7bbdc66259fe5142816f92888c` |
| Card heading and opening outcome or task line | **Missing.** Cards A–E begin at line 681 directly under `### Task 5. Clean up from the same files` (line 664) with no heading, no opening outcome/task reference, and no shared instruction. |
| Card count and placement | **5 cards (Cards A–E, lines 681–724)** — exceeds the `0–4` maximum; placed between Task 5 and `### Success criteria` (line 726), but orphaned inside Task 5 due to missing heading. |

| Card | Prompt and reveal lines | Distinct inference, diagnosis, or action | Feedback and rendered disclosure | Disposition and destination of any preserved content |
|---|---|---|---|---|
| **Card A** | Prompt: L681; Reveal: L683–688 | **Duplicate** of in-body `Stop and think` (L35); declarative statement with no question asked. | Closed `<details>`, generic `<summary>Check your prediction</summary>`, tautological feedback ("the environment is not in the repository"). | Retire duplicate; if L35 is kept as an in-body prompt, attach concise inline `<details>` feedback at L35. |
| **Card B** | Prompt: L690; Reveal: L692–697 | **Duplicate** of in-body `Pause and predict` (L59); no explicit question. | Closed `<details>`, generic summary, terse 2-line answer without explaining *why* TLS/OpenSSL divergence causes asymmetric health/renewal failure. | Retire duplicate; preserve OpenSSL drift-asymmetry reasoning as closed `<details>` feedback directly beneath L59. |
| **Card C** | Prompt: L699; Reveal: L701–706 | **Duplicate** of in-body `Pause and predict` (L113) and overlaps Quiz Q5 (L541–545). | Closed `<details>`, generic summary, brief explanation of `useradd` retry failure. | Retire duplicate; preserve the `useradd` non-idempotency check directly beneath L113 (keep Quiz Q5 distinct). |
| **Card D** | Prompt: L708; Reveal: L710–715 | **Duplicate** of in-body prompt (L273) and overlaps Quiz Q4 (L535–539). | Closed `<details>`, generic summary, prescriptive answer that omits RBAC/blast-radius trade-off reasoning. | Retire duplicate; preserve multi-layer ownership reasoning beneath L273 or replace with a novel post-lab transfer card. |
| **Card E** | Prompt: L717; Reveal: L719–724 | **Duplicate** of in-body `Pause and predict` (L377) and Quiz Q6 (L547–551). | Closed `<details>`, generic summary, terse 2-line answer. | Retire duplicate; Quiz Q6 (L547–551) already carries stronger reasoning for this exact scenario. |

| Clause | Result | Page lines and evidence |
|---|---|---|
| 1. Heading and outcome or task | **FAIL** | Lines 664–682: no dedicated heading, no outcome/task statement, no shared instruction before Card A. |
| 2. Distinct reasoning and preserved content | **FAIL** | All 5 cards (L681–724) duplicate the 5 in-body prompts (L35, L59, L113, L273, L377); Cards C–E also overlap Quiz Q5, Q4, Q6 (L535–551). |
| 3. Card and in-body prompt order, feedback and rendered disclosure | **FAIL** | Cards A–E omit explicit questions, use identical generic `<summary>Check your prediction</summary>`, and give minimal rationale; the 5 in-body prompts (L35, L59, L113, L273, L377) lack any feedback/reveal. |
| 4. Count and placement | **FAIL** | 5 cards exceed the `0–4` limit; vertically before `### Success criteria` (L726), but structurally trapped inside `### Task 5` without a heading. |
| 5. Transition and scope copy | **PASS (minor)** | L207 and L751 state valid scope/navigation boundaries rather than empty disclaimers. |

---

### Material Findings

#### M1. Factually inaccurate Kubernetes selector failure mode and conflated API-idempotency vs. controller reconciliation
- **Lines:** `405`, `407`, `315`, `501`
- **Quotes:**
  - L405: *"A reviewer can spot that a database would be replaced instead of modified, that a security group opens more ports than intended, or that a Kubernetes selector change will orphan old pods."*
  - L315: *"If you apply the same manifest again, Kubernetes sees that the desired and actual states already match, so the command becomes a safe confirmation rather than a duplicate deployment."*
- **Consequence:** In `apps/v1` `Deployment` (as well as `StatefulSet`, `DaemonSet`, and `ReplicaSet`), `spec.selector` is **immutable**; changing it causes the API server to reject `kubectl apply` with a validation error rather than applying and orphaning pods. (A `Service` selector typo drops endpoints/traffic; pod orphaning occurs via label mutation on live pods or `kubectl delete --cascade=orphan`.) Separately, L315/L501 conflate `kubectl apply` idempotency (comparing the submitted manifest against the stored API object/last-applied configuration) with controller reconciliation (desired `spec` vs. live pods): `kubectl apply` reports `unchanged` even if pods are currently crashing or pending.
- **Recommended correction:** At L405–407, replace the selector claim with an accurate Kubernetes review catch (e.g., an immutable `Deployment` `spec.selector` change that blocks rollout/requires replacement, or a `Service` selector mismatch that stops routing traffic to pods). At L315 and L501, distinguish API-server object idempotency (`kubectl apply` updates/confirms the stored desired spec without duplicating the Deployment) from controller reconciliation (controllers continuously converge running pods toward that spec).

#### M2. Exercise safety & portability defects: unisolated `default`/shared namespace, uncleaned body apply, and fragile `cd .. && rm -rf`
- **Lines:** `285–311`, `561–569`, `576–598`, `610–615`, `630–640`, `668–673`
- **Quotes:**
  - L561: *"You need access to any Kubernetes 1.35+ compatible practice cluster, such as a local cluster or a shared training namespace where you are allowed to create Deployments and ConfigMaps."*
  - L566–568: `kubectl get namespace default` / `mkdir -p iac-demo` / `cd iac-demo`
  - L671–672: `cd ..` / `rm -rf iac-demo`
- **Consequence:**
  1. None of the exercise manifests or `kubectl` commands isolate resources in a dedicated namespace (`-n iac-lab`), yet L561 explicitly invites shared training namespaces—risking collisions with existing `iac-demo` / `app-settings` objects or deleting another learner's ConfigMap.
  2. The inline worked example at L285–311 writes `deployment.yaml` into the current working directory and runs `kubectl apply -f deployment.yaml` (creating `Deployment/web` in the active namespace) with **no cleanup** and **no warning** that it mutates the cluster.
  3. Cleanup (`cd .. && rm -rf iac-demo`) is unsafe if the learner runs Task 5 from a different directory or already had a directory named `iac-demo`.
  4. Task 2 (L613–614) runs `kubectl get deployment iac-demo` immediately after scaling to 4 replicas without `kubectl rollout status deployment/iac-demo`, so learners may observe `2/4` instead of converged `4/4` state; rerunning L612's `sed` silently exits `0` without changing anything.
  5. Both L279 and L561 cite Kubernetes `1.35+` ("The course target is Kubernetes 1.35+"), conflicting with [kubernetes.yaml]([redacted]) (`exam_pin.kubernetes_minor: "1.37"` and kind/kubectl `v1.37.3` in [README.md]([redacted])). Also `nginx:1.27` (L304, L593) requires external registry pull with no offline/pull-failure note and uses an aging mainline tag.
- **Recommended correction:** Create and target a dedicated namespace (e.g., `kubectl create namespace iac-demo-lab` and `-n iac-demo-lab`, deleted cleanly at Task 5) or guard shared-namespace naming; mark L285–311 as illustrative or add explicit cleanup; use a scoped temp workspace (`LAB_DIR=$(mktemp -d)`) and avoid bare `cd .. && rm -rf`; add `kubectl rollout status deployment/iac-demo` in Task 2; align cluster version guidance with `docs/pins/kubernetes.yaml` (or state why prerequisites accept any modern `apps/v1` cluster rather than claiming a stale `1.35+` course target); and add a bound lab proof file under `scripts/labs/proofs/` per `docs/labs/README.md`.

#### M3. Citation Gate failure & unsupported factual/historical claims
- **Lines:** `43–44`, `147–163`, `166`, `216–219`, `499–500`, `734–748`
- **Quotes:**
  - L43–44: `1. Order physical server (2-4 weeks)` / `2. Wait for data center to rack it (1 week)`
  - L166 & L499: *"Terraform became the default mental model for cloud provisioning... In 2023, HashiCorp moved Terraform to the Business Source License, and the community created OpenTofu as an MPL 2.0 fork..."*
  - L500: *"Ansible's name comes from science fiction, where an ansible is a device for instantaneous communication across distance..."*
- **Consequence:** Although `scripts/check_citations.py` passes syntactically (`sources: 12`), 11 of 12 `## Sources` entries (L737–747) are generic top-level documentation URLs that do not verify concrete factual/chronological claims. Unsourced specifics include physical provisioning timelines (`2-4 weeks`, `1 week`), HashiCorp's 2023 BSL relicensing and OpenTofu's MPL 2.0 fork, Ansible's sci-fi naming history, Chef/Puppet/Salt/Helm categorizations in the Mermaid diagram (zero sources for those four tools), and the `HCP Terraform` / `Huge ecosystem` table entries. Also L29 links the SEC order PDF (`34-70694.pdf`) while L736 lists the press release (`2013-222`) without the order PDF.
- **Recommended correction:** Replace generic homepage links with claim-specific primary documentation URLs (including HashiCorp's BSL announcement/license FAQ and OpenTofu's governance/license source if retained, plus the SEC order PDF at L736). Cut unsourced numeric lead times (L43–44) and uncited Ansible etymology trivia (L500). Remove or attribute market-position phrasing ("default mental model", "Huge ecosystem").

#### M4. Misleading literal output & non-runnable code blocks tagged as `bash` / unannotated legacy HCL
- **Lines:** `101–107`, `117–124`, `168–191`, `225–261`, `575–673`
- **Quotes:**
  - L101–107 (` ```bash `): `create_server web-1` / `ensure_server_exists web-1`
  - L117–124 (` ```bash `):
    ```bash
    git log --oneline infrastructure/
    abc123 Add production database replica
    def456 Increase web server count to 5
    ghi789 Initial infrastructure setup

    # "Who changed production?" - Just check git blame
    ```
  - L178–179 (` ```hcl `): `ami = "ami-0c55b159cbfafe1f0"` / `instance_type = "t2.micro"` (no `terraform { required_providers }` block and no illustrative note).
- **Consequence:**
  1. L117–124 mixes a command with fabricated literal output inside a `bash` block, uses an impossible non-hex commit hash (`ghi789`), breaks if copied, and inaccurately implies `git blame` answers "Who changed production?" (it only shows who edited Git, not live drifted infrastructure).
  2. L101–107 tags nonexistent pseudocode commands as `bash`, violating `module-quality.md` ("All code must be runnable (not pseudocode)").
  3. L168–191 presents a stale hardcoded AWS AMI without `required_providers` or an illustrative label; L225–261 references nonexistent `nginx.conf.j2` / `inventory.ini` without an illustrative label.
  4. None of the 5 Hands-On Exercise tasks show expected/observed command output (`deployment.apps/iac-demo created`, `unchanged`, `configured`, `light`/`dark`), leaving learners without concrete output expectations.
- **Recommended correction:** Replace L101–107 with a real runnable comparison (e.g., `mkdir` vs `mkdir -p`, or `text` pseudocode clearly labeled). Fix L117–124 by separating command from labeled `Illustrative output`, using valid hex prefixes, and correcting the comment to "Who changed the *declared* config in Git?" Label HCL/Ansible snippets explicitly as illustrative (adding `required_providers` or modern syntax notes). Add labeled `Expected output` blocks for Tasks 1–5 once verified on kind.

#### M5. Prediction and Transfer Cards violate 4 of 5 rubric clauses (and duplicate all in-body prompts)
- **Lines:** `35`, `59`, `113`, `273`, `377`, `535–551`, `681–724`
- **Consequence:** Cards A–E sit headingless inside `### Task 5`, exceed the 4-card cap (5 cards), repeat the 5 in-body prompts word-for-word (and overlap Quiz Q4–Q6), lack actual prediction questions and descriptive `<summary>` titles, and provide terse 2-line answers—while the 5 in-body prompts offer zero feedback where learners encounter them.
- **Recommended correction:** Retire Cards A–E as duplicates. Attach concise closed-by-default `<details>` feedback directly beneath the strongest 2–3 in-body prompts (removing redundant overlap with Quiz Q4–Q6). If the page keeps a post-exercise Prediction & Transfer section, place **2–4 distinct, novel transfer cards** under a dedicated `### Check Your Prediction` (or `### Transfer Scenarios`) heading after the exercise tasks and before `### Success criteria`, with an opening sentence naming the practiced outcomes, explicit prompts, descriptive `<summary>` lines, and mechanism-based explanations.

#### M6. Constructive-alignment gaps on Outcomes 2 and 4, plus weak lab progression, zero tiered hints, and no transfer challenge
- **Lines:** `13`, `21–25`, `323–390`, `559–679`, `726–732`
- **Consequence:**
  - **Outcome 2 (`Design` repo layout)** has no worked example of wiring a shared module + environment inputs/overlays and zero hands-on or design practice.
  - **Outcome 4 (`Diagnose` drift origin)** never teaches or practices diagnostic commands (`kubectl diff`, `kubectl get ... -o yaml` / `last-applied-configuration`, audit/CI run comparison); Task 4 tells the learner to `patch` and immediately `apply` over it without diagnosing an unknown drift.
  - **Lab pedagogy (L1–L5 = 11/25):** No realistic scenario; 4 of 5 tasks are copy-paste recipes; difficulty drops in Task 4; zero tiered hints (`concept → component → command`—Task 3 dumps the full solution in one `<details>`); no end-of-lab generalization, reflection, or open-ended transfer task.
  - **Prerequisites (L13)** omit Kubernetes fundamentals even though the body and exercise assume `Deployment`, `ReplicaSet`, `ConfigMap`, `Service`, `NetworkPolicy`, `etcd`, and `kubectl` (contradicting [index.md]([redacted])).
- **Recommended correction:** Update L13 prerequisites to match `index.md` (mentioning Kubernetes Basics or explaining K8s objects on first use). Remove the CLI style convention from Outcome 3. Add a concrete worked example of shared-module/overlay environment separation and a concrete `kubectl diff` drift-inspection sequence in the body. Redesign `## Hands-On Exercise` around a realistic scenario (e.g., taking over a service with live drift), remove copy-paste solutions from Tasks 2–4 in favor of **3-tier `<details>` hints** (Concept → Component/Field → Command/Solution), include a `kubectl diff` diagnosis + decide-whether-to-backport-or-revert step, and close with a generalization/transfer challenge (e.g., designing a dev/prod overlay or auditing a second drifted manifest).

#### M7. Volatile vendor specifics not isolated per `durable-vendor-content.md`
- **Lines:** `142–166`, `168–191`, `213–219`, `344–359`, `475–482`, `499`
- **Quotes:**
  - L166: *"Terraform became the default mental model for cloud provisioning..."*
  - L216 & L219: `Built-in (e.g., HCP Terraform, S3)` / `Huge ecosystem` / `AWS-limited`
  - L147–151: `Terraform (cloud-agnostic, BSL)`, `OpenTofu (open-source fork, MPL 2.0)`, `ARM Templates (Azure only)`
- **Consequence:** Violates `durable-vendor-content.md` §1–§4: asserts a market-leadership/default claim ("default mental model", "Huge ecosystem"), weaves volatile product names (`HCP Terraform`), licenses (`BSL`, `MPL 2.0`), and tool rosters (omitting Azure Bicep alongside ARM, AWS CDK, etc.) directly into prose, Mermaid, and an undated lopsided 2-tool table (`Terraform/OpenTofu` vs `CloudFormation`), and repeatedly uses AWS/Terraform as the default worked example without marking it illustrative or providing a Rosetta/dated snapshot.
- **Recommended correction:** Teach the durable spine (provisioning vs. configuration vs. cluster reconciliation; state models; push vs. pull; mutable vs. immutable) without market-leadership language. Quarantine volatile vendor facts (licenses, product names, cloud-native templates, language support) into a single **dated Rosetta / Landscape Snapshot table** (`as of YYYY-MM` + "verify against vendor docs before relying on specifics") covering durable capabilities as rows and peer tools as columns. Explicitly label the HCL/Ansible/K8s snippets as illustrative worked examples.

#### M8. Overstated pre-IaC history, logically broken ASCII decision flowchart, and blocking structural bloat/repetition
- **Lines:** `41–51`, `128–133` vs `193–195`, `140`/`279`/`561`, `430–436` vs `505–513`, `442–473`, `496–502`
- **Quotes & Evidence:**
  - L41–51: Caricatures pre-cloud/pre-K8s ops as purely manual (`Hope you remember what you did` / `Pray nothing breaks` / `Ask Dave, he set it up`) with unsourced week lead times, ignoring earlier configuration automation (Kickstart, CFEngine, Puppet, Chef).
  - L442–473 (ASCII decision tree): Routes `Cloud resources outside K8s? -> No -> Kubernetes objects? -> Yes -> YAML/Kustomize/Helm/GitOps/Crossplane -> Need app-language abstractions? -> Yes -> Pulumi may fit` — incorrectly placing Pulumi *only* under non-cloud Kubernetes objects and providing **no `No` branch** from `Kubernetes objects?` (making on-prem VM/OS configuration with Ansible unreachable unless you first answered `Yes` to cloud resources).
  - **Structural duplication (BLOAT per `docs/review-contract.md` L126–130):**
    - State locking/secrets/remote backend taught twice (L128–133 and L193–195).
    - All 5 rows of the Anti-Patterns table (L430–436) are duplicated in `## Common Mistakes` (L505–513).
    - `## Did You Know?` (L496–502) repeats 3 facts already covered in the body (Knight Capital, Terraform 2023/OpenTofu, K8s reconciliation) plus 1 uncited trivia item.
    - Full `kubectl` CLI rationale repeated 4 times (L23, L140, L279, L561), with L140 disrupting `## The IaC Tool Landscape`.
- **Recommended correction:** Replace L41–51 with a neutral, realistic description of manual/ad-hoc provisioning risks without unsourced lead times. Fix the ASCII decision flowchart (or replace it with a properly branched Mermaid diagram) so provisioning (cloud/multi-cloud, including Pulumi alongside Terraform/OpenTofu and native templates), machine/OS configuration (cloud or on-prem), and Kubernetes workload management are orthogonal reachable branches. Consolidate duplicated state prose, merge or differentiate `Anti-Patterns` vs `Common Mistakes` (e.g., keep architectural anti-patterns vs. day-to-day operational mistakes without overlapping rows), cut repetitive `## Did You Know?` bullets (keep only verified, outcome-serving facts or omit if redundant), and state the full `kubectl` convention once right before the first `kubectl` block.

---

### Optional Nits (Non-Blocking)

1. **Ansible YAML modernization (L230, L237, L249):** Uses legacy `yes` booleans and short module names (`apt`, `template`, `service`) instead of `true` and FQCN (`ansible.builtin.apt`, etc.) favored by modern `ansible-lint`.
2. **Terraform `plan` state-refresh wording (L205):** *"refreshes/synchronizes state information"* could be misread as writing back to remote state during `plan`; clarify that `plan` refreshes an in-memory view (while still reading provider APIs and potentially acquiring a state lock).
3. **Banner text after canonical marker (L9):** `> **Complexity**: \`[MEDIUM]\` - Foundational concept.` — canonical token `[MEDIUM]` is backticked correctly; verify with `scripts/normalize_complexity_markers.py --check` if trailing `- Foundational concept.` is expected by the normalizer.
4. **Cliché callout (L381–385):** `Manual changes = configuration drift = bugs at 3 AM` is slightly informal relative to the rest of the module's measured tone.
5. **Terraform vs. OpenTofu CLI snippet (L197–203):** Shows `terraform` commands only; a one-line note that `tofu init/plan/apply/destroy` follows the same workflow keeps peer parity.

---

### Strong Original Material to Preserve

- **Lines 29–31 (Knight Capital opener):** Unusually disciplined and accurate—cites the SEC order, notes Knight neither admitted nor denied findings, and explicitly refuses to overclaim ("IaC can make intended configuration reviewable, but it does not by itself establish that a deployment succeeded or that these other safeguards are effective"). Keep this framing intact.
- **Lines 128–134 (State as operational memory and risk surface):** Clear, practitioner-grade explanation of what state stores, why local state races, why state files are secret-bearing, and how lost state differs from drift. (Just remove the duplicate restatement at L193–195.)
- **Lines 209–211 (Immutable vs. mutable, push vs. pull, composition):** High-value durable-spine trade-off prose that teaches enduring architectural axes rather than tool marketing.
- **Lines 319 & 321 (Kubernetes label/selector coupling and declared vs. runtime fields):** Directly addresses a real beginner mistake (committing live `kubectl get -o yaml` status/metadata fields).
- **Lines 342 & 387–389 (Abstraction cost in modules, emergency incident backporting, and brownfield import realism):** Strong operational judgment.
- **Lines 407–415 (Blast-radius review, rollback non-reversibility, least-privilege plan vs. apply CI):** Concise, memorable practitioner guidance.
- **Lines 484–494 (Conservative lifecycle decision rules, ratchet policy, exit criteria):** Excellent decision-making heuristics worth keeping as the core of `## Decision Framework`.
- **Lines 517–557 (Quiz scenarios Q1–Q7):** Strong scenario-based prompts and multi-sentence "why" explanations (just de-duplicate against body prompts/cards).
- **Line 612 (`sed ... > temp.yaml && mv`):** Good POSIX/macOS-portable alternative to GNU `sed -i` (once guarded or replaced by learner-driven editing).

---

### Commands Executed & Observed Output

All checks were read-only inside `[redacted]`:

1. **Checkout, commit, page digest & profiles check:**
   ```bash
   git status --short --branch && git rev-parse HEAD && sha256sum src/content/docs/prerequisites/modern-devops/module-1.1-infrastructure-as-code.md && ls -la docs/rubric-profiles/
   ```
   Observed (exit `0`):
   - Branch: `## agy/turn-kd-38-md11prep-ed1` (clean)
   - `HEAD`: `36a1690a08bb0b19a6851908d4aaee2c86d908f4`
   - `sha256sum`: `86a43811b7bb6c80fd1d2e15f9016e38446e7b7bbdc66259fe5142816f92888c  src/content/docs/prerequisites/modern-devops/module-1.1-infrastructure-as-code.md`
   - `docs/rubric-profiles/prerequisites.yaml` present (equal weights `1`, `severe_failed_checks: 5`).

2. **Sibling modules, lab proofs, and lab inventory check:**
   ```bash
   ls -la src/content/docs/prerequisites/modern-devops/ && ls -la scripts/labs/proofs/ && .venv/bin/python scripts/labs/lab_proof.py inventory src/content/docs/prerequisites/modern-devops/module-1.1-infrastructure-as-code.md
   ```
   Observed (exit `0`):
   - `module-1.2-gitops.md` exists (validating the `../module-1.2-gitops/` link target at L751).
   - `scripts/labs/proofs/` contains 32 proof files (`cka-*`, `cn101-*`, `gdd-*`, `kb-*`, `pd-1.2-*`, `ztt-*`), **none** for `modern-devops` / Module 1.1.
   - `lab_proof.py inventory` parsed 6 `bash` blocks under `## Hands-On Exercise` (Setup L566, Task 1 L576, Task 2 L611, Task 3 `<details>` L630, Task 4 L652, Task 5 L669; 23 statements total).

3. **Citation check, complexity-marker CLI check, and UTC timestamp:**
   ```bash
   .venv/bin/python scripts/check_citations.py src/content/docs/prerequisites/modern-devops/module-1.1-infrastructure-as-code.md
   .venv/bin/python scripts/normalize_complexity_markers.py --check src/content/docs/prerequisites/modern-devops/module-1.1-infrastructure-as-code.md
   date -u
   ```
   Observed:
   - `check_citations.py`: `PASS src/content/docs/prerequisites/modern-devops/module-1.1-infrastructure-as-code.md` (`sources: 12`) — syntactic count check only.
   - `normalize_complexity_markers.py`: exited with argument error because it takes `--root`, not a positional file path (not rerun repo-wide).
   - `date -u`: `Tue Dec  8 09:07:38 PM UTC 2026`.

4. **Final clean checkout check:**
   ```bash
   git status --short --branch
   ```
   Observed (exit `0`): `## agy/turn-kd-38-md11prep-ed1` (zero modifications).

---

### Missing Runtime Proof & Explicit Verification Gaps

- **No runtime lab proof exists:** `scripts/labs/proofs/` has no proof manifest for `module-1.1-infrastructure-as-code.md`, and no live `kubectl` / `kind` cluster run was executed in this read-only diagnosis. Runtime behavior of Setup and Tasks 1–5 (including `nginx:1.27` pull, `kubectl rollout status`, `kubectl patch` + `kubectl apply` 3-way merge drift restoration on Kubernetes `v1.37.x`, and cleanup) is **unverified**.
- **No external source-round verification performed:** Per instructions, external URLs in `## Sources` (L736–747) and the inline SEC PDF link (L29) were not fetched or content-verified in this pass; live URL reachability and exact primary-source quote fidelity remain **unverified** for the downstream source round.
- **No Astro build/render check performed:** Markdown/Mermaid rendering and link validation via Astro build were not run in this read-only editorial diagnosis.
- **Complexity marker normalizer not executed:** `scripts/normalize_complexity_markers.py --check` was not run against the repository tree (single-file CLI argument unsupported).
