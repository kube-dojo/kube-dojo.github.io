# Git Deep Dive 8 fix-2 final editorial (#2278)

Independent whole-page editorial on the repaired lesson, with the guidance editorial record. Not a review of record and not a source verdict. It judged the final lesson bytes (SHA-256 `fbd31d91aad462d634f13ff291fa6e882613a96af79689d61810b411524460cb`). The pinned head sits on an unpublished local side branch at the same commit as the repair pull request's first pushed head, with the same page, seed (SHA-256 `d364314fd46b89045d49c027663dc2b7f3c1474aff47adc0e0fc6798b766cf05`) and lab proof (SHA-256 `4a2e344a6131f1b0d161193d884d934dd62883d5438aaf41d50e7bb762d478d8`) bytes.

This is the first and only editorial call of this repair. It approved the page with no MATERIAL finding and two NITs, both declined so that the reviewed bytes stay final:

| NIT | Disposition |
| --- | --- |
| 1 `git submodule status` and its `-` prefix first appear in quiz 2 (line 322). | Declined. An edit to line 209 would reopen every claim in the Submodules and Subtrees section, which fix round 1 supported; the quiz answer explains the prefix where it uses it, from the submodule manual. |
| 2 The shortened transfer prompt (line 633) does not ask for the before-and-after measurement its self-check names. | Declined. The reviewer found the prompt and self-check aligned with the outcomes, and lines 283 and 292 teach measuring before and after; another page edit would need a second editorial call for a non-material change. |

[Guidance record](2026-12-09-git-deep-dive-module-8-fix2-guidance-editorial.json) · [Repair record](2026-12-09-git-deep-dive-module-8-fix2-repair.md)

## Final editorial

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google family, native AGY, high effort, read-only) |
| Task | `turn-kd-38-gdd8fix2-ed1`, run nonce `78d4a6daad20489fba596e02545c8faa` |
| Pinned head | `f6e43621d21d02e28335e84906120055fe31ee80` on `claude/turn-kd-38-gdd8fix2-ed1` |
| Lesson SHA-256 | `fbd31d91aad462d634f13ff291fa6e882613a96af79689d61810b411524460cb` |
| Finished | 2026-12-09T00:04Z |
| Sealed reply SHA-256 | `4bb15d71e770c31c07b1a8bb6f3f2ff4f1e66b4650f32638be6ce2262f1d6275` |
| Outcome | `APPROVE`; D1-D8 5, 5, 4, 5, 5, 4, 4, 5 (37/40); L1-L5 5, 5, 5, 4, 4 (23/25); all 16 guidance claims approved; two NITs |

The reply below is verbatim.

<details>
<summary>Verbatim reply of turn-kd-38-gdd8fix2-ed1</summary>

VERDICT: APPROVE

Read-only whole-page editorial of `src/content/docs/prerequisites/git-deep-dive/module-8-scale.md` at head `f6e43621d21d02e28335e84906120055fe31ee80` (669 lines, SHA-256 `fbd31d91aad462d634f13ff291fa6e882613a96af79689d61810b411524460cb`). Citation Gate passes (pinned Git `v2.56.1` and Git LFS `v3.8.1` sources, labelled hypotheticals, all 16 recommendations visibly labelled as lesson advice, no unlabelled advice introduced). All five changed lines (L127, L190, L304, L322, L633) align with Git `v2.56.1` and Git LFS `v3.8.1` manual rules and local scratch verification without introducing overbroad universals or overstatement. Zero MATERIAL findings; 2 minor NITs below.

## Rubric Scores

### Module Rubric (D1–D8) — Floor: each >= 4, Sum >= 33/40

| Dimension | Score | One-line reason |
| --- | --- | --- |
| D1 Learning Outcomes | 5/5 | Five measurable Bloom's 3–5 outcomes (`Implement`, `Compare`, `Configure`, `Evaluate`, `Diagnose`), every one taught, practised in Tasks 1–6, and assessed in Quiz Q1–Q6 and Success Criteria. |
| D2 Scaffolding & Structure | 5/5 | Five-weights mental model flows coherently through sparse checkout, clone filters, LFS, submodules/subtrees, maintenance, Decision Framework, Common Mistakes, Quiz, and unified lab. |
| D3 Active Learning | 4/5 | Six distinct in-body `Pause and predict` prompts, three exercise predictions (Tasks 2, 4, 5), goal-first tasks with collapsed hints/solutions, and a transfer challenge with self-check. |
| D4 Real-World Connection | 5/5 | Passes Citation Gate with pinned `v2.56.1`/`v3.8.1` docs, labelled hypotheticals, concrete failure modes (including LFS passthru vs `required` filter failure and `--everything` local-refs scope), and clearly separated `Lesson advice`. |
| D5 Assessment Alignment | 5/5 | All five outcomes are tested by analysis/evaluation Quiz Q1–Q6 (Q2 now also checks uninitialized submodule diagnosis via `git submodule status`) and verified in Tasks 1–6 with exact-output checks and `- [ ]` criteria. |
| D6 Cognitive Load | 4/5 | Clean chunking, three inline-labelled Mermaid diagrams, flags explained before use, and concise tables; introducing `git submodule status` only in Quiz 2 (L322) and pre-existing minor omissions keep it at 4. |
| D7 Engagement & Motivation | 4/5 | Direct, respectful, well-paced prose grounded in real engineering trade-offs with zero hype, emojis, or meta-disclaimers. |
| D8 Practitioner Depth (`[MEDIUM]`) | 5/5 | Explains why before how across cone vs non-cone `O(N*M)`, shallow vs partial promisor fetches, LFS pointer/filter/migration semantics, submodule gitlink vs squashed subtree, and `gc`/commit-graph/`maintenance`. |
| **Sum** | **37/40** | **PASS** (every D >= 4; sum >= 33/40). |

### Lab Rubric (L1–L5) — Floor: each >= 4, Sum >= 21/25

| Dimension | Score | One-line reason |
| --- | --- | --- |
| L1 Scenario-Based Design | 5/5 | Cohesive offline 20-service monorepo across isolated local repositories (`mktemp -d`, unset Git local env vars, disabled global/system config, `--local` LFS, clean teardown) with goal-first tasks. |
| L2 Progressive Difficulty | 5/5 | Smooth progression across six tasks (sparse cone, shallow vs partial lazy fetches, repo-local LFS pointer, submodule init, squashed subtree contrast, `git gc` + commit-graph) plus transfer challenge. |
| L3 Understanding Over Memorization | 5/5 | Learners predict commit counts, missing-object transitions (`22` → `1` → `0`), absent `HEAD~1`, empty submodule dir, and squashed subtree commit count (`3`), verifying internal state via `ls-tree`, `rev-list`, `cat-file`, and `count-objects`. |
| L4 Hint & Feedback Quality | 4/5 | Every task follows the Goal → Hint → collapsed Solution → Check your result structure with exact printed outputs and clear explanations. |
| L5 Transfer Potential | 4/5 | Closes with `### Transfer challenge` (L631–640) applying command/weight/tool diagnosis and before/after measurement to the learner's own repository. |
| **Sum** | **23/25** | **PASS** (every L >= 4; sum >= 21/25). |

## Lab Check, Run Result, and Tool Versions

- **Tool versions:** `git version 2.53.0` (`git-subtree` available), `git-lfs/3.7.1 (GitHub; linux amd64; go 1.25.0)`, `GNU bash, version 5.3.9(1)-release (x86_64-pc-linux-gnu)`, `Python 3.14.4`.
- **Proof check (`python3 -I scripts/labs/lab_proof.py check scripts/labs/proofs/gdd-8-scale.json`):** **PASS** — exit `0`, 10 blocks (84 statements) bound to `src/content/docs/prerequisites/git-deep-dive/module-8-scale.md` (`fbd31d91aad462d634f13ff291fa6e882613a96af79689d61810b411524460cb`).
- **Clean-environment lab run (`env -i PATH=/usr/bin:/bin HOME=<empty> TMPDIR=<empty> python3 -I scripts/labs/lab_proof.py run scripts/labs/proofs/gdd-8-scale.json <empty-dir>`):** **PASS** — exit `0`, 10/10 required blocks (0 skipped), 84/84 statements finished in `1s`, proof SHA-256 `4a2e344a6131f1b0d161193d884d934dd62883d5438aaf41d50e7bb762d478d8`, page SHA-256 `fbd31d91aad462d634f13ff291fa6e882613a96af79689d61810b411524460cb`; local repositories only, no network.
- **Independent scratch verification of the changed lines (local repos, no network):**
  - L127: blobless clone (`--filter=blob:none`) started with 1 missing older blob, `git diff HEAD~1 HEAD -- f.txt` fetched it on demand, missing count dropped `1` → `0`.
  - L190: checkout of an LFS-tracked pointer with no `lfs` filter configured left the pointer text (`version https://git-lfs.github.com/spec/v1...`) in place; with `filter.lfs.required=true` and a missing smudge command, `git checkout main` failed (`fatal: a.tgz: smudge filter lfs failed`, exit `128`), matching `gitattributes(5)` passthru and `required` rules.
  - L304: with `feat` present only as `refs/remotes/origin/feat`, `git lfs migrate import --everything --include="*.tgz"` updated `refs/heads/main`, left `refs/remotes/origin/feat` unchanged, and created no local `feat`; after `git branch feat origin/feat`, re-running rewrote `refs/heads/feat` to a pointer while leaving `origin/feat` untouched, matching `git-lfs-migrate(1)`.
  - L322: in an ordinary clone of a parent with a submodule, `git submodule status` printed `-<sha> vendor/shared` and `git status -s` printed nothing; after `git submodule update --init --recursive`, `git submodule status` prefixed the commit ID with a space, matching `git-submodule(1)`.
- **Checkout hygiene:** `git status --short --branch` confirms clean checkout (`## agy/turn-kd-38-gdd8fix2-ed1`).

## Fix-Round-1 Classes 1–7

1. **Class 1 (Unseeded learner prompts reported as omissions — L231, L633):** Resolved without new overstatement — L633 drops the page self-references ("from this module", "from the Decision Framework") while remaining aligned with L638 and the outcomes, and the seed spans both prompts (`GDD8-G04` L231–236, `GDD8-176` L633–638).
2. **Class 2 (Fetch condition not established — GDD8-055, L127):** Resolved without new overstatement — L127 replaces the inference that an older blob was not downloaded with the strictly conditional "If the clone lacks that older version's blob, Git fetches it from the remote before showing the diff."
3. **Class 3 (Git LFS client requirement — GDD8-077, L190):** Resolved without new overstatement — L190 narrows the checkout outcome to "can leave the pointer text in place of the file, or fail if the configuration marks the `lfs` filter as required," accurately reflecting `gitattributes(5)` passthru and `required` rules.
4. **Class 4 (Command evidence — GDD8-094 L217, GDD8-189 L572–580):** Resolved without page change or new overstatement — page lines L217 and L572–580 are accurate, and the seed adds the `contrib/subtree/git-subtree.sh` capture for `GDD8-094` and the `git` manual (`-C`) for `GDD8-189` and all other `git -C` claims.
5. **Class 5 (Migration scope for remote-only branches — GDD8-G08 + I3, L304):** Resolved without new overstatement — L304 instructs making sure every branch to convert exists as a local branch because `git lfs migrate import --everything` updates only local refs, matching `git-lfs-migrate(1)` and new premise P4.
6. **Class 6 (Empty submodule directory and clone outputs — GDD8-130 L322, GDD8-181 L647):** Resolved on the page without new overstatement — L322 now instructs checking `git submodule status` for the `-` prefix (uninitialized submodule) before populating and removes "from the parent's top level"; L647 matches live Task 4 output and awaits post-merge `lab_run` binding in the fix-round-2 seed.
7. **Class 7 (Lab results in `seed` without a lab record — GDD8-169 L594, GDD8-182 L649):** Resolved at the page level without new overstatement — both lines match live Task 6 output (`count: 49` → `count: 0`, `packs: 1`, `commit-graph present`), with seed `lab_run` binding deferred to the post-merge main-push lab run as recorded in `docs/content-upgrade/reviews/2026-12-09-git-deep-dive-module-8-fix2-repair.md`.

## Guidance Approval

- GDD8-G01 (L90): APPROVED
- GDD8-G02 (L133): APPROVED
- GDD8-G03 (L203): APPROVED
- GDD8-G04 (L231–236): APPROVED
- GDD8-G05 (L240): APPROVED
- GDD8-G06 (L279): APPROVED
- GDD8-G07 (L283–292): APPROVED
- GDD8-G08 (L304): APPROVED
- GDD8-G09 (L305): APPROVED
- GDD8-G10 (L306): APPROVED
- GDD8-G11 (L307): APPROVED
- GDD8-G12 (L308): APPROVED
- GDD8-G13 (L309): APPROVED
- GDD8-G14 (L310): APPROVED
- GDD8-G15 (L340): APPROVED
- GDD8-G16 (L346): APPROVED

Approved guidance IDs: `GDD8-G01`, `GDD8-G02`, `GDD8-G03`, `GDD8-G04`, `GDD8-G05`, `GDD8-G06`, `GDD8-G07`, `GDD8-G08`, `GDD8-G09`, `GDD8-G10`, `GDD8-G11`, `GDD8-G12`, `GDD8-G13`, `GDD8-G14`, `GDD8-G15`, `GDD8-G16`.

## New Findings

1. **NIT — `git submodule status` and its `-` prefix appear in Quiz 2 (L322) without prior mention in the submodules body section (L205–230)**
   - **Evidence:** L322 answers Question 2 with `Check with git submodule status. If it shows the commit ID for vendor/shared prefixed with -, vendor/shared is a submodule that is not initialized.` Neither `git submodule status` nor the `-` prefix is introduced in `Core Content: Submodules and Subtrees` (L205–240). The answer is factually accurate and directly answers Question 2, so this is a minor scaffolding note rather than a factual defect.
   - **Fix:** If the submodules section is reopened in a future revision, optionally add one sentence in L209 noting that `git submodule status` prefixes uninitialized submodules with `-`.

2. **NIT — Transfer challenge self-check (L638) checks for a before/after measurement not explicitly asked for in the shortened prompt (L633)**
   - **Evidence:** L633 asks for "the slowest Git command you run there, which weight it stresses and the one change you would test first" (having dropped the explicit pointer to the Decision Framework), whereas L638's self-check adds "with a measurement before and after." The measurement rule is taught in L283 and L292, so the prompt and self-check remain aligned with the outcomes.
   - **Fix:** If L633 is edited in a future pass, optionally append ", and how you would measure it before and after" to match L638 explicitly.

</details>
