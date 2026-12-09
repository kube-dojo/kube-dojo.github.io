# Modern DevOps 1.6 fix-1 editorial 3 (#2278)

- Reviewer: gemini-4-neon-high (Google), agent agy, effort high, mode read-only
- Task: `turn-kd-40-md16fix1-ed3`, parent `turn-kd-40-md16fix1`
- Pinned head: `f80f9f4d80dc48f19f272769ab4949033263a443` on branch `claude/turn-kd-40-md16fix1`
- Started 2026-12-09T13:57:04Z, finished 2026-12-09T13:59:15Z
- Run nonce: `4f8dcad9e3384b0d9f23ab04d9c7d058`
- Prompt SHA-256: `f605b5ebd72b4e2c0919fed6096d1ff34234db42c28a389aa0f44919ffd09bcf`
- Raw result SHA-256: `990eea925291ec81535bc93a91addbdf55240f8c667d190915bf4d91b2f643b3` (the bytes below the next heading, unchanged)
- Page at that head: 922 lines, SHA-256 `d6380ff689d221eef38fbed5a9c2aa633e5996d38cf1aea20c2c23a38f52e876`
- Purpose: the one confirmation editorial the lead granted on the final bytes, after review round 2 changed lines 70 and 376.
- Verdict: PASS. Module 34/40 (D1 5, D2 4, D3 4, D4 4, D5 5, D6 4, D7 4, D8 4), lab 22/25 (L1 4, L2 5, L3 5, L4 4, L5 4), guidance 25 of 25 APPROVE, no material finding.

## Verbatim reply

## Verification Header

- **Checked-out commit:** `f80f9f4d80dc48f19f272769ab4949033263a443` (PR #4613 target head for `claude/turn-kd-40-md16fix1`; read-only worktree branch `agy/turn-kd-40-md16fix1-ed3` at the same commit, clean via `git status --short --branch`)
- **Page:** `src/content/docs/prerequisites/modern-devops/module-1.6-devsecops.md`
- **Page SHA-256:** `d6380ff689d221eef38fbed5a9c2aa633e5996d38cf1aea20c2c23a38f52e876` (matches expected)
- **Line count:** `922` (matches expected)
- **Complexity marker:** `[MEDIUM]` (L9)
- **Read timestamp (`date -u`):** `Wed Dec  9 01:57:25 PM UTC 2026`
- **Delta verified (`git diff 2eb25ccf9fd7bace746811b333ee891b1ed08397..f80f9f4d80dc48f19f272769ab4949033263a443`):** Exactly two page lines changed (`L70` / `MD16-C020` and `L376` / `MD16-C069`), `docs/citation-seeds/prerequisites-modern-devops-module-1.6-devsecops.json` binds `page_sha256` `d6380ff689d221eef38fbed5a9c2aa633e5996d38cf1aea20c2c23a38f52e876` with all 25 `author_guidance` claims unchanged and matching the page verbatim (`MD16-G012` remains factual at L321–336), and `.venv/bin/python scripts/labs/lab_proof.py check scripts/labs/proofs/md-1.6-devsecops.json` exited `0` bound to `d6380ff689d221eef38fbed5a9c2aa633e5996d38cf1aea20c2c23a38f52e876` across all 6 `bash` blocks (`Setup` L455, `Task 1` L528, `Task 2` L585, `Task 3` L661, `Task 4` L732, `Cleanup` L826).

### Assessment of the Two Changed Lines

- **Line 70 (`MD16-C020`):** `"If you specify neither a tag nor a digest, Kubernetes assumes you mean the tag \`latest\`."` Accurate against the `https://kubernetes.io/docs/concepts/containers/images/` capture in the seed—capture L39–40 shows a bare name with no tag or digest resolves to `:latest`, capture L45–46 treats a digest-only reference as an image name with digest (not `:latest`), and capture L101–102 sets `imagePullPolicy` to `IfNotPresent` when a digest is specified without a tag. The edit is clearer than the upstream shorthand at capture L33 (`"If you don't specify a tag..."`) because it removes the false implication for digest-only references.
- **Line 376 (`MD16-C069`):** `"A reference with neither a tag nor a digest means \`latest\`, and tags can move."` Accurate, concise, and uses the exact phrasing of L70 and L72.
- **Agreement with L72, L78, L380, and L384:** Complete agreement. L72 uses the same condition (`"or you specify neither a tag nor a digest"`) for `Always` and explicitly states `IfNotPresent` for a digest with no tag; L78 distinguishes tag-only non-`:latest` (`IfNotPresent`) from tag-plus-digest (only the digest is used for pulling); and Q1 (L380, L384) explicitly sets `image: api:latest` with no digest before explaining `Always` and digest precedence when both tag and digest are present.

---

## 1. Verdict and Scores

**Verdict: `PASS`**

The final bytes (`d6380ff689d221eef38fbed5a9c2aa633e5996d38cf1aea20c2c23a38f52e876`) resolve the digest-only wording defect on L70 and L376 cleanly while keeping every module dimension >= 4 (`34/40`, floor `33/40`), every lab dimension >= 4 (`22/25`, floor `21/25`), and all 25 `author_guidance` claims bound and approved (`25/25 APPROVE`).

### Module Scores (1–5)

| Dimension | Score | Reason |
| --- | --- | --- |
| D1 Learning Outcomes | 5/5 | Unaffected by the two-line edit (editorial 2 evidence carries over): L15–21 state five measurable Bloom's Level 3–6 outcomes (`Design`, `Evaluate`, `Implement`, `Compare`, `Debug`) that are all taught, practiced, and assessed on the page. |
| D2 Scaffolding | 4/5 | Unaffected in structure (editorial 2 evidence carries over) and cleaner at L70: the module progresses smoothly from lifecycle framing through distribute, deploy, runtime, dated peer tools, risk mapping, and common mistakes with worked manifests before practice. |
| D3 Active Learning | 4/5 | Unaffected by the two-line edit (editorial 2 evidence carries over): the opening scenario, six `Pause and predict` checks, Q1–Q7, four prediction-first lab tasks, and the Compare transfer card sustain active reasoning throughout. |
| D4 Real-World Connection | 4/5 | Strengthened by the L70 and L376 fixes, which bring the `:latest` default into exact alignment with L72's digest-only `IfNotPresent` rule alongside accurate Kubernetes exemptions, RBAC limits, NetworkPolicy exceptions, and Sealed Secrets recovery boundaries. |
| D5 Assessment Alignment | 5/5 | Verified on these bytes (editorial 2 evidence carries over): every stated outcome maps directly to Q1–Q7 (with Q1 at L380–384 consistent with L70–72), fail-closed Tasks 1–4, and the Compare transfer card. |
| D6 Cognitive Load | 4/5 | Unaffected by the two-line edit (editorial 2 evidence carries over): all six Mermaid diagrams follow prose teaching every node, use clean layouts, and keep the two updated sentences concise and readable. |
| D7 Engagement | 4/5 | Unaffected by the two-line edit (editorial 2 evidence carries over): prose across L23–436 remains direct, authoritative, and free of padding, with crisp wording on L70 and L376. |
| D8 Practitioner Depth | 4/5 | Meets `[MEDIUM]` depth and improves precision at L70 and L376 by distinguishing tag-only, digest-only, and tag-and-digest image references alongside SLSA levels, RBAC boundaries, NetworkPolicy caveats, peer tool routing, and Common Mistakes. |
| **Sum** | **34/40** | **PASS (every D >= 4 and sum >= 33/40).** |

### Lab Scores (1–5)

`## Hands-On Exercise` through `### Success criteria` (L438–888) is byte-identical to editorial 2 and remains bound to `scripts/labs/proofs/md-1.6-devsecops.json` at `d6380ff689d221eef38fbed5a9c2aa633e5996d38cf1aea20c2c23a38f52e876`; editorial 2's lab evidence carries over intact.

| Dimension | Score | Reason |
| --- | --- | --- |
| L1 Scenario-Based Design | 4/5 | Unchanged from editorial 2 (L440–507): frames a concrete private-cluster web-container scenario with isolated kind/kubeconfig setup, pinned release links, Docker/node identity guards, and prediction-first tasks. |
| L2 Progressive Difficulty | 5/5 | Unchanged from editorial 2 (L509–817): ramps cleanly from bare privileged Pod rejection to Deployment-vs-Pod comparison, full restricted Deployment controls, NetworkPolicy plus narrow RBAC, and post-admission runtime transfer. |
| L3 Understanding Over Memorization | 5/5 | Unchanged from editorial 2 (L528–803): requires predictions before reveal, verifies manifests inside fail-closed Bash functions, and probes accurate `Egress`-swap, omitted-`policyTypes`, and `cluster-admin` counterfactuals. |
| L4 Hint & Feedback Quality | 4/5 | Unchanged from editorial 2 (L507–821): pairs two-tier non-spoiling hints on every task with plain fail-closed explanations and diagnostic triage advice. |
| L5 Transfer Potential | 4/5 | Unchanged from editorial 2 (L803–888): Task 4's `What would break` counterfactuals, the Compare transfer card tied to Task 3, and the packet-verification reminder in `### Success criteria` generalize cleanly beyond the lab manifests. |
| **Sum** | **22/25** | **PASS (every L >= 4 and sum >= 21/25).** |

---

## 2. Guidance Claims Table (`MD16-G001` – `MD16-G026`, excluding `MD16-G012`)

All 25 `author_guidance` claims bind verbatim to `src/content/docs/prerequisites/modern-devops/module-1.6-devsecops.md` at SHA-256 `d6380ff689d221eef38fbed5a9c2aa633e5996d38cf1aea20c2c23a38f52e876` and remain consistent with the L70 and L376 edits.

| Claim ID | Verdict | Reason |
| --- | --- | --- |
| MD16-G001 | `APPROVE` | Binds verbatim at L29 and its six premises (P1–P6) in the seed sources ground digest pinning, `baseline` non-exempt Pod rejection, narrowing Secret list access, and runtime syscall detection. |
| MD16-G002 | `APPROVE` | Binds verbatim at L58 and its three CNCF Shift Left/DevSecOps premises (P1–P3) ground placing checks early, keeping checks throughout the lifecycle, and giving actionable blocking feedback. |
| MD16-G003 | `APPROVE` | Binds verbatim at L64 and its six Kubernetes premises (P1–P6) ground mapping the three opening risks to distribute, deploy, and runtime access while noting Pod Security Standards sit under runtime compute and run at Pod creation. |
| MD16-G004 | `APPROVE` | Binds verbatim at L80, agrees with the updated L70/L376 digest semantics, and its images premise (P1) directly grounds pinning a digest when container bits must stay fixed. |
| MD16-G005 | `APPROVE` | Binds verbatim at L86 and its Kubernetes images and SLSA v1.1 premises (P1–P3) ground distinguishing content-hash digests from build provenance and forgeability levels. |
| MD16-G006 | `APPROVE` | Binds verbatim at L101 and its SLSA v1.1 premise (P1) grounds asking which build level a team can meet while naming what even L3 leaves open. |
| MD16-G007 | `APPROVE` | Binds verbatim at L191–198 and its seven Kubernetes and Falco premises (P1–P7) ground every branch and state node in Diagram 2. |
| MD16-G008 | `APPROVE` | Binds verbatim at L188 and its five PSA, ReplicaSet, and Deployment premises (P1–P5) ground applying a bare Pod for visible failure and inspecting ReplicaSets and events after a Deployment apply. |
| MD16-G009 | `APPROVE` | Binds verbatim at L258 and its eight Cloud Native Security and RBAC premises (P1–P8) ground dedicated ServiceAccounts, narrow Roles without `escalate`/`bind`, API discovery permissions, RBAC additivity, and parallel authorizers. |
| MD16-G010 | `APPROVE` | Binds verbatim at L302 and its two `network-policies/` premises (P1–P2) ground separating API object read-back from packet enforcement and existing-connection closure. |
| MD16-G011 | `APPROVE` | Binds verbatim at L343–363, agrees with L70/L376 on its `"A tag and no digest"` branch, and its fourteen premises (P1–P14) ground every branch of the eight-branch risk map. |
| MD16-G013 | `APPROVE` | Binds verbatim at L339 and its six tool-README premises (P1–P6) ground routing security questions to scanner/linter, policy-engine (alongside RBAC), runtime, and Sealed Secrets rows. |
| MD16-G014 | `APPROVE` | Binds verbatim at L371 and its three `secrets-good-practices/` and Sealed Secrets premises (P1–P3) ground using an external store or SealedSecret instead of committing base64 Secret manifests. |
| MD16-G015 | `APPROVE` | Binds verbatim at L372 and its two PSA and ReplicaSet premises (P1–P2) ground checking Pod existence and reading the ReplicaSet after a Deployment apply. |
| MD16-G016 | `APPROVE` | Binds verbatim at L374 and its two `network-policies/` premises (P1–P2) ground warning that an unimplemented NetworkPolicy has no effect and existing connections are implementation defined. |
| MD16-G017 | `APPROVE` | Binds verbatim at L375 and its two RBAC premises (P1–P2) ground replacing `cluster-admin` with a Role naming only needed verbs and resources. |
| MD16-G018 | `APPROVE` | Binds verbatim at L434 and its eleven premises (P1–P11) ground placing Secret review, digest pinning/scanning, `baseline`/`restricted` enforcement for non-exempt Pods, and retaining the late cluster scan in Q7. |
| MD16-G019 | `APPROVE` | Binds verbatim at L507 and its five Docker and Bash premises (P1–P5) ground unsetting `DOCKER_HOST` and `DOCKER_CONTEXT`, selecting a local context, and keeping the setup terminal for cleanup. |
| MD16-G020 | `APPROVE` | Binds verbatim at L562 and its PSA premise (P1) grounds not running `describe` on a rejected Pod that was never stored. |
| MD16-G021 | `APPROVE` | Binds verbatim at L638 and its three Deployment and PSA premises (P1–P3) ground reading namespace events and the ReplicaSet before blaming `enforce` alone for a missing Pod. |
| MD16-G022 | `APPROVE` | Binds verbatim at L709 and its five Kubernetes premises (P1–P5) ground triaging a rollout timeout across Pod presence, ReplicaSet/events, and `Pending` state before changing the digest. |
| MD16-G023 | `APPROVE` | Binds verbatim at L815 and its eight tool-documentation premises (P1–P5, P7–P9, including Gatekeeper `intro.md` and Kubescape's lifecycle span) ground the Transfer card reasoning. |
| MD16-G024 | `APPROVE` | Binds verbatim at L821 and its five Docker, kind, and Bash premises (P1, P3–P6) ground running cleanup in the setup terminal and recovering the original context when daemon or node-ID guards fail. |
| MD16-G025 | `APPROVE` | Binds verbatim at L418 and its `network-policies/` premise (P1) grounds reading back the stored policy rather than treating an open existing connection as proof the policy is missing. |
| MD16-G026 | `APPROVE` | Binds verbatim at L308 and its two source-record premises (P1–P2) ground checking each project's current release because each table row describes only its named tag. |

---

## 3. Material Findings

None.

---

## 4. Non-Material Nits

Carried forward unchanged from editorial 2 (none introduced by the two-line edit):

- **N1 (Repeated fail-closed stem; L448, L560, L636, L707, L801):** `"The function returns at the first failed command/check..."` repeats five times across the exercise intro and Tasks 1–4 (intentionally retained per the repair record for per-task claim accuracy).
- **N2 (Terminology mismatch; L339 & L815 vs L306, L308 & L809):** L306, L308, and L809 refer to each row's pinned `"documentation"`, while L339 and L815 still say `"Open the pinned README..."` (still accurate because every row links a pinned README).
- **N3 (Unlinked Mermaid node; L333):** `Cluster["Outside these groups: Trivy also lists Kubernetes as a scan target"]` in Diagram 5 is intentionally unlinked and clear in prose, though unlinked nodes can shift position across Mermaid renderers.
- **N4 (Minor formatting and diagram lead-in; L14 & L191–198):** The `---` rule between the metadata blockquote (L9–13) and `## What You'll Be Able to Do` (L15) is omitted at L14, and Diagram 2 (L191–198, `MD16-G007`) relies on L188's `**Lesson advice.**` label rather than carrying one of its own.
