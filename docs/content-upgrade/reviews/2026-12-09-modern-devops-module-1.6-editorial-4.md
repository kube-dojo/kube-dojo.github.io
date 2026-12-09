# Modern DevOps 1.6 editorial 4 (#2278)

This call judged the Grok preparation's last head, 817 lines. It is not an approval. Verdict `NEEDS_CHANGES`: module 30/40 (D1 4, D2 4, D3 4, D4 4, D5 3, D6 4, D7 3, D8 4), lab 19/25 (L1 4, L2 4, L3 3, L4 4, L5 4), material findings M1 to M3 and seven nits. The second writer's repair answers them; see [the source-repair record](2026-12-09-modern-devops-module-1.6-source-repair.md).

- Reviewer model: `gemini-4-neon-high` (Google), agent `agy`, read-only, called by the earlier preparation (task `turn-kd-39-md16prep`)
- Pinned head: `ab798739d4d9bc528b726b5e9487205b3949810c`; page SHA-256 `34fa5dbdad4c90996f136d7da9c52a1abd15d02f950e274640c339725b531c58`
- The reply's own `date -u`: Wed Dec  9 07:08:44 AM UTC 2026
- Source of these bytes: the earlier preparation's evidence archive `md16prep-evidence.tar.gz` (SHA-256 `d470d29beef5626d19820c0040438ab3a10a830f038bb133bf52f384d1f26315`), files `editorials/ed4-prompt.md` (SHA-256 `1bdb8341f3cbeac54fde203973d77760fc28cb95cea6749db946990aa6bbda25`) and `editorials/ed4-reply-redacted.md` (SHA-256 `e69a02003715e0d1f37394a3284ea26ca70c22f35496db37ec566a3ecc980633`). Local paths were already `[redacted]` in that file. The dispatch record of the call is outside this task's readable records, so its task ID, nonce and timings are not repeated here.

## Verbatim reply

### Target Verification (Read-Only Editorial)

Verified from `[redacted] at `Wed Dec  9 07:08:44 AM UTC 2026` (`date -u`):

- **Commit (`git rev-parse HEAD`):** `ab798739d4d9bc528b726b5e9487205b3949810c` (`refs/heads/grok/turn-kd-39-md16prep`, `refs/remotes/origin/grok/turn-kd-39-md16prep`, and worktree branch `agy/turn-kd-39-md16prep-ed4` all resolve to this SHA via `git show-ref | grep md16prep`).
- **Page:** [module-1.6-devsecops.md]([redacted]
- **Page SHA-256 (`sha256sum`):** `34fa5dbdad4c90996f136d7da9c52a1abd15d02f950e274640c339725b531c58` (matches expected).
- **Line count (`wc -l`):** `817` (matches expected).
- **Complexity marker:** `` `[MEDIUM]` `` ([L9]([redacted]
- **Lab proof bind check (`.venv/bin/python scripts/labs/lab_proof.py check scripts/labs/proofs/md-1.6-devsecops.json`):** exited `0`, bound to SHA-256 `34fa5dbdad4c90996f136d7da9c52a1abd15d02f950e274640c339725b531c58` (6 bash blocks).
- **Citation gate (`docs/quality-rubric.md`, `docs/review-contract.md`):** Passes for D4 eligibility — 21 specific URLs in `## Sources` ([L791–L813]([redacted] hypotheticals explicitly labelled ([L25]([redacted] [L376]([redacted] and Kubernetes exam pin v1.37 + `kind v0.33.0` + `kubectl v1.37.3` match [kubernetes.yaml]([redacted] and [docs/labs/README.md]([redacted]

---

## 1. Verdict and Score Tables

**Verdict: `NEEDS_CHANGES`**

Both module and lab rubrics miss their floors (`D5=3`, `D7=3`, module sum `30/40 < 33/40`; `L3=3`, lab sum `19/25 < 21/25`), and three material findings block acceptance: Task 4's `policyTypes` prediction/explanation contradicts the cited Kubernetes NetworkPolicy defaulting rule (`M1`), Diagram 2 / `MD16-G007` equates a stored Pod with a running process and sends all missing Pods to a ReplicaSet (`M2`), and verbatim multi-line repetition plus clipped boilerplate prose breaks D7 pacing and bloat limits (`M3`).

### Module Scores (1–5)

**Pass threshold**: sum >= 33/40 AND every dimension >= 4

| Dimension | Score | Lines | Reason |
| --- | --- | --- | --- |
| D1 Learning Outcomes | 4/5 | [L15–L21]([redacted] | Five measurable Level 3–6 action-verb outcomes align with taught content, though "Design a delivery sequence" (L17) is assessed piecewise rather than in one integrative design task. |
| D2 Scaffolding & Structure | 4/5 | [L13]([redacted] [L40–L316]([redacted] | Progresses cleanly from image identity and pull policy (L46) through PSS/PSA, Secrets/RBAC, NetworkPolicy, SLSA, and tools into the quiz and lab, with worked manifests before practice (L90–109, L176–200, L214–223) and title-and-route bridges (L40, L64). |
| D3 Active Learning | 4/5 | [L25–L31]([redacted] [L48–L233]([redacted] [L320–L718]([redacted] | Weaves an opening decision scenario, four in-body `Pause and predict` disclosures, six misconception-based quiz items, four predict-before-solution lab tasks, and a transfer card throughout the lesson. |
| D4 Real-World Connection | 4/5 | [L44–L281]([redacted] [L307–L316]([redacted] [L791–L813]([redacted] | Passes the citation gate with 21 pinned primary URLs and ties operational failure modes to realistic decisions (Deployment vs Pod admission, unencrypted etcd Secrets, CNI-dependent NetworkPolicy), capped at 4/5 by M1 and M2. |
| D5 Assessment Alignment | 3/5 | [L318–L372]([redacted] [L633]([redacted] [L697–L704]([redacted] | Q1–Q6 and Tasks 1–3 test genuine analysis, but Task 4's prediction prompt and `What would break` answer (L633, L704) state a false Kubernetes `policyTypes` outcome that contradicts the cited NetworkPolicy docs, and L697 does not check `policyTypes`. |
| D6 Cognitive Load | 4/5 | [L42–L305]([redacted] | Chunks one security domain per section with worked manifests before practice and six adjacent Mermaid diagrams, though repeated verbatim rules and Diagram 6's disconnected boxes (L294–303) add unnecessary friction. |
| D7 Engagement & Motivation | 3/5 | [L157]([redacted] [L208–L210]([redacted] [L231]([redacted] [L254–L267]([redacted] [L305]([redacted] [L484]([redacted] | Clipped, staccato sentences and verbatim repetition across adjacent lines and 20 `Lesson advice` blocks make the prose mechanical and flat rather than conversational and well-paced. |
| D8 Practitioner Depth (`[MEDIUM]`) | 4/5 | [L66–L109]([redacted] [L176–L223]([redacted] [L258–L316]([redacted] | Includes concrete patterns with worked manifests, a Common Mistakes anti-pattern table (L307–316), and comparison/decision tables (L66–70, L125–129, L258–263, L273–281), with limited tool-selection tradeoff depth keeping it at 4/5. |
| **Sum** | **30/40** | — | Fails floor (`D5=3`, `D7=3`) and sum (`30 < 33`). |

### Lab Scores (1–5) — `## Hands-On Exercise` ([L374]([redacted] through `### Success criteria` ([L790]([redacted]

**Pass threshold**: sum >= 21/25 AND every dimension >= 4

| Dimension | Score | Lines | Reason |
| --- | --- | --- | --- |
| L1 Scenario-Based Design | 4/5 | [L376–L435]([redacted] [L439]([redacted] [L490]([redacted] [L566]([redacted] [L633]([redacted] | Frames a concrete private-cluster rollout where prompts state WHAT to configure and predict while exact YAML/commands stay inside closed solution disclosures, starting from rejected privileged workloads. |
| L2 Progressive Difficulty | 4/5 | [L437–L718]([redacted] | Smooth ramp from baseline Pod rejection (Task 1) to Deployment/ReplicaSet diagnosis (Task 2), restricted pod+container controls with rollout verification (Task 3), NetworkPolicy + narrow RBAC (Task 4), and runtime transfer (L708). |
| L3 Understanding Over Memorization | 3/5 | [L633]([redacted] [L697–L704]([redacted] | Tasks include predictions and explanations, but the lab's only `What would break` item (L633, L704) teaches an inaccurate `policyTypes` defaulting consequence (`M1`) and Task 4's checks (L697–699) do not validate `policyTypes` or `subjects`. |
| L4 Hint & Feedback Quality | 4/5 | [L435]([redacted] [L441–L645]([redacted] [L627]([redacted] [L722]([redacted] | Pairs two tiered non-spoiling hints per task with explicit non-silent Bash failure messages and setup/rollout/cleanup troubleshooting advice (with one minor misdirected pointer at L494). |
| L5 Transfer Potential | 4/5 | [L708–L718]([redacted] | Closes the exercise with a dedicated Transfer prompt extending the admission/static lab to a post-admission unexpected shell spawn using the security-tool snapshot. |
| **Sum** | **19/25** | — | Fails floor (`L3=3`) and sum (`19 < 21`). |

### Prediction and Transfer Review

| Field | Evidence |
| --- | --- |
| Reviewed page revision and digest | `ab798739d4d9bc528b726b5e9487205b3949810c`, SHA-256 `34fa5dbdad4c90996f136d7da9c52a1abd15d02f950e274640c339725b531c58` (817 lines) |
| Card heading and opening outcome or task line | `### Transfer: match one running-process failure to the snapshot` ([L708]([redacted] opening task line [L710]([redacted] *"Match one failure to the snapshot row whose README describes that kind of check."* |
| Card count and placement | 1 transfer card ([L708–L718]([redacted] placed after Task 4 ([L706]([redacted] and before Cleanup ([L720]([redacted] and Success criteria ([L782]([redacted] plus 5 closed in-body prompts ([L25–L31]([redacted] [L48–L56]([redacted] [L111–L117]([redacted] [L133–L139]([redacted] [L227–L233]([redacted] |

| Clause | Result | Page lines and evidence |
| --- | --- | --- |
| 1. Heading and outcome or task | PASS | Dedicated descriptive heading at L708 and task-mapping sentence at L710 aligned with Outcome 4 (L20). |
| 2. Distinct reasoning and preserved content | PASS | L712 tests post-admission runtime shell detection across snapshot tools, distinct from the 5 in-body prompts and Q1–Q6. |
| 3. Card and in-body prompt order, feedback and rendered disclosure | PASS | Transfer card (L712–718) and all 5 in-body prompts put the complete prompt before a closed `<details>` with non-spoiling `<summary>`. |
| 4. Count and placement | PASS | 1 card (within 0–4), placed after Task 4 (L706) and before Success criteria (L782). |
| 5. Transition and scope copy | PASS | No empty "next section" disclaimers; retained scope notes (L378, L633) set concrete lab boundaries. |

### Repaired-Spots Audit

- **Image pull policy taught before quiz:** PASS — taught at L46, quizzed in Q1 at L320.
- **No instruction to read an unstored Pod rejected by enforce:** PASS — L141, L147–148, L312, L484, L500, L560, L627 check Pod absence / ReplicaSet / events and explicitly warn not to describe an unstored Pod.
- **States a missing Pod is not, by itself, proof that enforce was the only check:** PASS — verbatim at L141, L560, L627.
- **Moved tag not described as restarting a running container:** PASS — explicitly refuted at L54 and L326.
- **Does not say `docker inspect` documents a container ID field:** PASS — L384 and L722 refer only to node identity and `docker inspect` matching the node recorded at setup.
- **Six diagrams remain, and each node follows a sentence on the page:** **PARTIAL FAIL** — all 6 diagrams remain, but (a) Diagram 2 L148–149 (`Was a Pod stored? -->|Yes| A process is running` and unconditional `No --> Read the ReplicaSet`) does not follow a page sentence and contradicts L627 (`M2`), and (b) Diagram 6 L301 includes `"using admission controls and background scans"`, which is in the Kyverno README (P9) but absent from L277 prose (`Nit 2`).
- **Snapshot table has one axis (Project / Tag / Job at that tag), rows are peers:** PASS — L271, L273–281.
- **Lesson advice labelled; Next Module is title and route only:** PASS (with 1 nit) — 20 `**Lesson advice.**` blocks + `Lesson advice` table column (L309); Next Module (L815–817) is title and route only. (Nit: L484 ends with `"Do not describe a Pod object that was not stored."` unlabelled, unlike L560.)
- **Module 1.2 and Module 1.3 bridges are title and route only:** PASS — L40 and L64.
- **Task prompts name the object created or read:** PASS — L439, L490, L566, L633.
- **Hints name what to read without stating stored/rejected:** PASS (with 1 nit) — L443, L449, L494, L500, L570, L576, L637, L643. (Nit: L494 points to "The mode table" instead of L131 below it.)
- **Observation and policy decision are separate sentences except the three kept uses:** PASS — `because` appears only at L44 (images-page `:latest`), L315 (mistake-row name), and L346 (Q4 misconception stem).

---

## 2. Guidance Claims Table (`MD16-G001`–`MD16-G026`)

Every premise string across all 26 claims was verified present in its captured source in [prerequisites-modern-devops-module-1.6-devsecops.json]([redacted] and exact line alignment checked against [module-1.6-devsecops.md]([redacted] (0 mismatches).

| Claim ID | Verdict | Assessment |
| --- | --- | --- |
| MD16-G001 | `NIT` | Premises P1–P4 are on their cited pages and support the guidance, though `"Reject the Pod when the namespace enforce label says violations are rejected"` reads awkwardly as if the reader rejects the Pod rather than setting the `enforce` label so admission rejects it. |
| MD16-G002 | `NIT` | Premises P1–P4 are on their cited pages and back all four nodes, though L37 names Falco before prose introduces it at L153/L278. |
| MD16-G003 | `APPROVE` | P1 is on the cited Kubernetes Images page and supports starting with image naming alongside the title-and-route Module 1.3 link. |
| MD16-G004 | `APPROVE` | P1–P3 are on the cited Kubernetes Images page and directly support pinning a digest and not calling a moved tag a container restart. |
| MD16-G005 | `APPROVE` | P1–P2 are on the cited Pod Security Admission and Standards pages and support choosing among the three levels alongside the title-and-route Module 1.2 link. |
| MD16-G006 | `APPROVE` | P1–P4 are on their cited pages (including repair-record P4) and support sending a Pod to test create rejection, checking the ReplicaSet for a Deployment, and not treating a missing Pod as sole proof of enforce. |
| MD16-G007 | `MATERIAL` | P1–P3 are on their cited pages, but L149 (`Was a Pod stored? -->|Yes| A process is running`) equates API storage with container execution (unsupported by P1–P3 and contradicted by L627) and L148 sends every missing Pod (`No`) to `Read the ReplicaSet` even for bare Pod manifests. |
| MD16-G008 | `APPROVE` | P1–P6 are on their cited pages and support each check-placement statement. |
| MD16-G009 | `APPROVE` | P1–P2 are on the cited RBAC page and support avoiding `cluster-admin` in favor of a Role naming required verbs and resources. |
| MD16-G010 | `APPROVE` | P1–P2 are on the cited NetworkPolicy page and support separating API object storage from packet enforcement and existing-connection closure. |
| MD16-G011 | `NIT` | P1–P8 are on their cited pages and support each branch, though L248 (`"Isolate a direction only when a controller implements NetworkPolicy"`) is slightly ambiguous compared to `"A NetworkPolicy isolates a direction only when a controller implements it"`. |
| MD16-G012 | `APPROVE` | P1–P5 are on the cited Images and SLSA v1.1 (tag v1.2) pages and support bridging digest pinning to SLSA L1–L3 tampering focus. |
| MD16-G013 | `APPROVE` | P1–P5 are on the cited SLSA v1.1 (tag v1.2) page and support assessing what each build level does not stop, including L3's "most adversaries" scope. |
| MD16-G014 | `NIT` | P1–P11 are on their cited pages and all stated tool capabilities exist in the cited READMEs, though P1–P3 truncate Trivy's `OS packages` bullet used at L287, Diagram 6 L301 (`admission controls and background scans`) is absent from L277 prose, and Diagram 5's linear arrow order simplifies Kubescape's lifecycle span. |
| MD16-G015 | `NIT` | P1–P13 are on their cited pages and match the cited READMEs and snapshot table, though the truncated premise excerpts omit Trivy's `OS packages` / `misconfigurations` and Kubescape's `across development and deployment` text present in those READMEs. |
| MD16-G016 | `APPROVE` | P1–P3 are on the cited Pod Security Admission and ReplicaSet pages and support verifying Pod absence and reading the ReplicaSet after a Deployment apply. |
| MD16-G017 | `APPROVE` | P1–P2 are on the cited NetworkPolicy page and support both the missing-controller no-op and implementation-defined existing-connection behavior. |
| MD16-G018 | `APPROVE` | P1–P2 are on the cited RBAC page and support replacing `cluster-admin` with explicit verbs and resources in a Role. |
| MD16-G019 | `APPROVE` | P1–P3 are on the cited Kubernetes Images page and support pinning a digest and distinguishing `Always` pulls on container launch from a restart. |
| MD16-G020 | `APPROVE` | P1–P3 are on the cited RBAC page and support preferring a scoped Role over `cluster-admin` even in a namespace RoleBinding. |
| MD16-G021 | `APPROVE` | P1–P2 are on the cited NetworkPolicy page and support not treating an open existing connection as proof that the policy object is missing. |
| MD16-G022 | `APPROVE` | P1–P3 are on the cited Docker contexts, `docker info`, and Bash manual pages and support switching to a local Docker context and keeping the setup terminal for cleanup. |
| MD16-G023 | `APPROVE` | P1–P4 are on their cited pages (including repair-record P4) and support not describing an unstored Pod and not treating a missing Pod as sole proof of enforce. |
| MD16-G024 | `APPROVE` | P1–P6 are on their cited pages (including repair-record P5) and support checking Pod existence before changing the digest when `rollout status` times out. |
| MD16-G025 | `NIT` | P1–P9 are on their cited READMEs and match the snapshot table, though the premise excerpts truncate Trivy's `Kubernetes` target / `misconfigurations` and Kubescape's `across development and deployment`, and L716 does not explicitly label which rows answer the prompt's pre-admission sub-question. |
| MD16-G026 | `APPROVE` | P1–P5 are on their cited Docker, kind, and Bash pages and support running cleanup in the setup terminal and stopping on a daemon or `docker inspect` node mismatch without claiming a documented container ID field. |

---

## 3. Material Findings

### M1 — Task 4's `policyTypes` prediction and "What would break" answer contradict the cited Kubernetes NetworkPolicy defaulting rule (plus weak Task 4 verification)
- **Lines:** [L633]([redacted] [L697–L704]([redacted]
- **Quote:**
  - L633: `"Predict what omitting Ingress from policyTypes would change, and what binding cluster-admin would grant instead."`
  - L704: `"**What would break:** If policyTypes omitted Ingress, that policy would not isolate the selected pods for ingress."`
- **Why a learner would be wrong:** The cited Kubernetes [Network policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/) page (captured in the seed at lines 111–113) states: *"If no `policyTypes` are specified on a NetworkPolicy then by default `Ingress` will always be set and `Egress` will be set if the NetworkPolicy has any egress rules."* On `netpol.yaml` ([L650–L659]([redacted] deleting `- Ingress` or removing `policyTypes:` still defaults `policyTypes` to `["Ingress"]`, so selected pods remain isolated for ingress. Only setting `policyTypes: ["Egress"]` (without `Ingress`) stops isolating ingress—and it simultaneously isolates egress instead. In addition, L697 (`grep -F 'name: default-deny-ingress'`) checks only the object name, not `policyTypes: [Ingress]`, despite Next hint L643 telling the learner to compare `policyTypes`.
- **Smallest correction:** Change L633 and L704 to ask/explain replacing `Ingress` with `Egress` in `policyTypes` (`policyTypes: ["Egress"]` would leave ingress unisolated and isolate egress instead; note if helpful that omitting `policyTypes` altogether defaults to `Ingress`), and extend L697–L699 to verify `Ingress` on the stored NetworkPolicy and `dso-reader` on the RoleBinding (updating the lab proof to match).

### M2 — Diagram 2 (`MD16-G007`) equates a stored Pod with a running process and sends every missing Pod to a ReplicaSet
- **Lines:** [L143–L151]([redacted]
- **Quote:**
  ```mermaid
  Manifest["Manifest"] --> Apply["Apply"]
  Apply --> Stored{"Was a Pod stored?"}
  Stored -->|No| Reject["No Pod object was stored"]
  Reject --> Read["Read the ReplicaSet"]
  Stored -->|Yes| Running["A process is running"]
  Running --> Watch["Falco can observe syscalls"]
  ```
- **Why a learner would be wrong:** Passing admission and storing a Pod object does not mean a container process is running—the Pod can still fail scheduling, image pull, or container start (which Task 3 itself acknowledges at L627: *"If the rollout times out, check whether a Pod was stored... If a Pod exists, read that Pod"*). Likewise, `No --> Read the ReplicaSet` is untrue when applying a bare Pod manifest (Task 1), which creates no ReplicaSet. Neither step is supported by `MD16-G007` premises P1–P3.
- **Smallest correction:** Scope the left node or branch to a Deployment (`Manifest["Deployment manifest"]` or `Read["For a Deployment, read the ReplicaSet"]`) and revise the `Yes` branch to `Stored -->|Yes| Start["Pod stored; once a container runs"] --> Watch["Falco can observe syscalls"]`.

### M3 — Verbatim multi-line repetition and clipped boilerplate prose degrade clarity and violate D7 pacing / review-contract bloat limits
- **Lines:** [L157]([redacted] [L208–L210]([redacted] [L231]([redacted] [L254–L267]([redacted] [L275–L305]([redacted] [L484]([redacted] [L558–L560]([redacted]
- **Quote:**
  - L208 vs L210: `"The allow rules that apply then combine additively. Policies do not conflict."` repeated two lines later as `"The effects of those ingress lists combine additively. Network policies do not conflict; they are additive."`
  - L231: `"Creating the resource without a controller that implements it has no effect. Posting a policy has no effect unless the chosen networking solution supports NetworkPolicy."`
  - L254 vs L267: `"L1 provenance can be forged. L2 is aimed at tampering after the build. L3 is aimed at tampering during the build."` stated before the SLSA table and repeated verbatim right after it.
  - L484: `"You set the baseline enforce label, then read it back. ... This exercise sets the baseline enforce label. Policy violations cause the Pod to be rejected."`
  - L558 vs L560: `"Policy violations cause the Pod to be rejected."` repeated two lines apart (and 5× on the page).
- **Why a learner would be wrong / impaired:** Redundant back-to-back sentences and 20 `**Lesson advice.**` blocks repeating the same lines (including L305 re-reciting all 7 snapshot rows in one 129-word paragraph right after the table and Diagrams 5–6) create flat, mechanical prose that obscures what is newly introduced in each section and falls below the D7=4 bar.
- **Smallest correction:** Prune immediate duplicate sentences in L157, L210, L231, L254/L267, L484, and L558–560, and tighten L305 into concise selection triggers instead of re-listing every snapshot row verbatim—preserving every cited fact and the separation of observations from policy decisions.

---

## 4. Non-Material Nits

1. **Task 2 Hint mispoints to the mode table ([L494]([redacted] Says *"The mode table says which objects enforce applies to, and which objects audit and warn apply to"*, but the table ([L125–L129]([redacted] only defines the three modes; the workload-vs-Pod rule is in the paragraph *below* the table ([L131]([redacted] Point to "the paragraph below the mode table" or "the Pod Security Admission section".
2. **Diagram 6 node prose alignment and unlinked boxes ([L277]([redacted] [L294–L303]([redacted] `K[...]` at L301 includes `"using admission controls and background scans"` (from the Kyverno README, `MD16-G014` P9) which is missing from the Kyverno row at L277, and nodes `E`, `K`, and `G` float ungrouped beside the `Detect` subgraph. Add that phrase to L277 and place `E`, `K`, `G` inside a labelled subgraph (e.g., `Admission and policy`).
3. **Unlabelled advice sentence in Task 1 solution ([L484]([redacted] `"Do not describe a Pod object that was not stored."` sits inside the factual solution paragraph without `**Lesson advice.**`, unlike the identical sentence in Task 2 ([L560]([redacted]
4. **Awkward phrasing in `MD16-G001` ([L29]([redacted] and `MD16-G011` ([L248]([redacted] Reword L29 (`"Set the namespace enforce label so violations reject the Pod"`) and L248 (`"A NetworkPolicy isolates a direction only when a controller implements it"`).
5. **Falco forward reference ([L37]([redacted] Diagram 1 names Falco before prose introduces it at L153/L278; either keep the generic `"Runtime detector"` label in Diagram 1 or add a one-clause parenthetical.
6. **Transfer answer grouping ([L712]([redacted] [L716]([redacted] Explicitly group which rows correspond to the third sub-question (*"before the Pod is admitted"*) in L716 so the learner can check all three parts cleanly.
7. **Truncated premise excerpts in guidance-claims record (`MD16-G014`, `MD16-G015`, `MD16-G025`):** Add the adjacent Trivy (`OS packages`, `IaC issues and misconfigurations`, `Kubernetes`) and Kubescape (`across the entire development and deployment lifecycle`) README phrases already cited on the page to those three premise tables for complete bookkeeping.

---

## 5. Strengths Worth Keeping

- **Disciplined source and version hygiene:** Kubernetes v1.37 exam pin, `kind v0.33.0`, `kubectl v1.37.3`, pinned `kindest/node` and `nginx` digests, dated tool snapshot (`2026-12-09`), and 21 specific primary URLs with zero invented CLI outputs or unsourced war stories.
- **Strong Pod-vs-Deployment admission sequence:** Teaching `enforce` on Pods vs workload templates ([L131–L141]([redacted] reinforcing it in Q2 ([L330–L336]([redacted] and contrasting Task 1 (Pod rejected) with Task 2 (Deployment stored, ReplicaSet + events inspected) and Task 3 (restricted Deployment rollout) is genuinely effective applied pedagogy.
- **Worked manifests before lab practice:** Showing pod- vs container-level `securityContext` ([L90–L109]([redacted] Role + RoleBinding ([L176–L200]([redacted] and default-deny-ingress NetworkPolicy ([L214–L223]([redacted] before Tasks 3–4 keeps cognitive load well managed.
- **Safe, isolated, non-silent lab harness:** Private `kind` cluster + private kubeconfig + Docker daemon/node identity guards in `dso_setup` and `dso_cleanup` ([L391–L430]([redacted] [L727–L777]([redacted] with explicit failure messages and a passing `lab_proof check` binding.
- **Clear separation of observation from inference:** Explicitly cautioning that a missing Pod is not by itself proof that `enforce` was the only check, that reading back a NetworkPolicy does not prove packets changed, and that a moved tag does not restart a running container teaches careful operator reasoning.
