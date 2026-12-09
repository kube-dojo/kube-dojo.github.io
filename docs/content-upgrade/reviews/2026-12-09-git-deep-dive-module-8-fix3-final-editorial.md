# Git Deep Dive 8 fix-3 final editorial (#2278)

Independent whole-page editorial on the repaired lesson, with the guidance editorial record. Not a review of record and not a source verdict. It judged the final lesson bytes (SHA-256 `a4fd8d0d16f87e3774bda13fbca7b032a67fe5cdf5254fa3b5d8e595f79b5649`). The pinned head sits on an unpublished local side branch at the same commit as the repair pull request's first pushed head, with the same page, seed (SHA-256 `534caf29958040313ea88e017fc78f7a9f67511f3bc92d9a5dc8540bf1d2059b`) and lab proof (SHA-256 `555aa7b09172f74bfd7e98a76d3e6ce98740b15397cfe721d281b13d9452f6ad`) bytes.

This is the first and only editorial call of this repair. It approved the page with no MATERIAL finding and no NIT.

[Guidance record](2026-12-09-git-deep-dive-module-8-fix3-guidance-editorial.json) · [Repair record](2026-12-09-git-deep-dive-module-8-fix3-repair.md)

## Final editorial

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google family, native AGY, high effort, read-only) |
| Task | `turn-kd-38-gdd8fix3-ed1`, run nonce `1fe84f8263934f058e84f033db5f73ec` |
| Pinned head | `2163694727fbec05cc4ab531428f42d2c0068e43` on `claude/turn-kd-38-gdd8fix3-ed1` |
| Lesson SHA-256 | `a4fd8d0d16f87e3774bda13fbca7b032a67fe5cdf5254fa3b5d8e595f79b5649` |
| Finished | 2026-12-09T02:45Z |
| Sealed reply SHA-256 | `d7191c435469d7be29ce446b9344fe0dcb3056453131b67f418d2e0953d97f3b` |
| Outcome | `APPROVE`; D1-D8 5, 5, 4, 5, 5, 4, 4, 5 (37/40); L1-L5 5, 5, 5, 4, 4 (23/25); all 16 guidance claims approved; no findings |

The reply below is verbatim.

<details>
<summary>Verbatim reply of turn-kd-38-gdd8fix3-ed1</summary>

VERDICT: APPROVE

Read-only whole-page editorial of `src/content/docs/prerequisites/git-deep-dive/module-8-scale.md` at head `2163694727fbec05cc4ab531428f42d2c0068e43` (669 lines, SHA-256 `a4fd8d0d16f87e3774bda13fbca7b032a67fe5cdf5254fa3b5d8e595f79b5649`). Citation Gate passes (pinned Git `v2.56.1` and Git LFS `v3.8.1` sources, labelled hypotheticals, all 16 recommendations visibly labelled as lesson advice, no unlabelled advice introduced). All four changed page lines (L127, L543, L553, L608), the two updated proof blocks (blocks 7 and 9 in `scripts/labs/proofs/gdd-8-scale.json`), and revised premise `GDD8-G15.P4` align with Git `v2.56.1` documentation and local execution without introducing overbroad universals or overstatement. Zero new findings (0 MATERIAL, 0 NIT).

## Rubric Scores

### Module Rubric (D1–D8) — Floor: each >= 4, Sum >= 33/40

| Dimension | Score | One-line reason |
| --- | --- | --- |
| D1 Learning Outcomes | 5/5 | Five measurable Bloom's 3–5 outcomes (`Implement`, `Compare`, `Configure`, `Evaluate`, `Diagnose`), every one taught, practised in Tasks 1–6, and assessed in Quiz Q1–Q6 and Success Criteria. |
| D2 Scaffolding & Structure | 5/5 | Five-weights mental model flows cleanly across sparse checkout, clone filters, LFS, submodules/subtrees, maintenance, Decision Framework, Common Mistakes, Quiz, and unified local lab. |
| D3 Active Learning | 4/5 | Six distinct in-body `Pause and predict` prompts (L127 still teaches the prediction cleanly), three exercise predictions (Tasks 2, 4, 5), goal-first tasks with collapsed hints/solutions, and a transfer challenge with self-check. |
| D4 Real-World Connection | 5/5 | Passes Citation Gate with pinned `v2.56.1`/`v3.8.1` docs, labelled hypotheticals, concrete failure modes (L127 now accurately ties missing-blob fetches to promisor remote availability without assuming network transport), and visibly labelled `Lesson advice`. |
| D5 Assessment Alignment | 5/5 | All five outcomes are tested by analysis/evaluation Quiz Q1–Q6 and verified in Tasks 1–6 with exact-output checks (including explicit `0` count in Task 4 and `gc finished` in Task 6) and `- [ ]` criteria. |
| D6 Cognitive Load | 4/5 | Clean chunking, three inline-labelled Mermaid diagrams, flags and `wc -l` explained before use, and concise tables; the unchanged fix-2 NIT on `git submodule status` first appearing in Quiz 2 (L322) keeps it at 4. |
| D7 Engagement & Motivation | 4/5 | Direct, respectful, well-paced prose grounded in real engineering trade-offs with no hype, emojis, or meta-disclaimers. |
| D8 Practitioner Depth (`[MEDIUM]`) | 5/5 | Explains why before how across cone vs non-cone `O(N*M)`, shallow vs partial promisor fetches, LFS pointer/filter/migration semantics, submodule gitlink vs squashed subtree, and `gc`/commit-graph/`maintenance`. |
| **Sum** | **37/40** | **PASS** (every D >= 4; sum >= 33/40). |

### Lab Rubric (L1–L5) — Floor: each >= 4, Sum >= 21/25

| Dimension | Score | One-line reason |
| --- | --- | --- |
| L1 Scenario-Based Design | 5/5 | Cohesive offline 20-service monorepo across isolated local repositories (`mktemp -d`, unset Git local env vars, disabled global/system config, `--local` LFS, clean teardown) with goal-first tasks. |
| L2 Progressive Difficulty | 5/5 | Smooth progression across six tasks (sparse cone, shallow vs partial lazy fetches, repo-local LFS pointer, submodule init, squashed subtree contrast, `git gc` + commit-graph) plus transfer challenge. |
| L3 Understanding Over Memorization | 5/5 | Learners predict commit counts, missing-object transitions (`22` → `1` → `0`), absent `HEAD~1`, empty submodule directory (`0` entries before `--init`), and squashed subtree commit count (`3`), verifying internal state via `ls-tree`, `rev-list`, `cat-file`, and `count-objects`. |
| L4 Hint & Feedback Quality | 4/5 | Every task follows Goal → Hint → collapsed Solution → Check your result with accurate printed outputs (`0` in L553, `gc finished` matching L610/L628 idiom in L608, and unchanged goal/check/criteria alignment at L594, L618, L647, L649). |
| L5 Transfer Potential | 4/5 | Closes with `### Transfer challenge` (L631–640) applying command/weight/tool diagnosis and before/after measurement to the learner's own repository. |
| **Sum** | **23/25** | **PASS** (every L >= 4; sum >= 21/25). |

## Lab Check, Run Result, and Tool Versions

- **Tool versions:** `git version 2.53.0` (`git-subtree` available), `git-lfs/3.7.1 (GitHub; linux amd64; go 1.25.0)`, `GNU bash, version 5.3.9(1)-release (x86_64-pc-linux-gnu)`, `Python 3.14.4`.
- **Proof check (`python3 -I scripts/labs/lab_proof.py check scripts/labs/proofs/gdd-8-scale.json`):** **PASS** — exit `0`, 10 blocks (84 statements) bound to `src/content/docs/prerequisites/git-deep-dive/module-8-scale.md` (`a4fd8d0d16f87e3774bda13fbca7b032a67fe5cdf5254fa3b5d8e595f79b5649`), proof SHA-256 `555aa7b09172f74bfd7e98a76d3e6ce98740b15397cfe721d281b13d9452f6ad`.
- **Clean-environment lab run (`env -i` with fresh empty `HOME`, `TMPDIR`, and output dir, `python3 -I scripts/labs/lab_proof.py run scripts/labs/proofs/gdd-8-scale.json <empty-dir>`):** **PASS** — exit `0`, 10/10 required blocks (0 skipped), 84/84 statements finished in `1s`, local repositories only, no network.
  - **Block 7 (Task 4, L542–545):** statement 2 (`ls -A app-copy/vendor/shared | wc -l`) printed `0` on stdout; statement 3 (`submodule update --init`) printed `Submodule path 'vendor/shared': checked out '...'` on stdout; statement 4 (`ls app-copy/vendor/shared`) printed `policy.yaml`; new `expect_output` entry `"0\nSubmodule path 'vendor/shared': checked out"` and `"policy.yaml"` matched and both `verify` checks passed.
  - **Block 9 (Task 6, L607–610):** statement 1 printed `count: 49` and `packs: 0`; statement 2 (`git -C "$lab_root/seed" gc --quiet && echo 'gc finished'`) printed `gc finished`; statement 3 printed `count: 0` and `packs: 1`; statement 4 printed `commit-graph present`; new `expect_output` entries `"gc finished\ncount: 0"`, `"packs: 1"`, and `"commit-graph present"` matched and both `verify` checks passed.
- **Independent scratch verification of changed claims (local repos, no network):**
  - **L127 (`GDD8-055`):** in a `file://` `--filter=blob:none` clone, moving the promisor remote away caused `git diff HEAD~1 HEAD -- a.txt` to exit `128` (`fatal: could not fetch ... from promisor remote`), while restoring it succeeded with exit `0`, confirming that partial clone requires that promisor remote to be reachable for on-demand blob fetches regardless of transport.
  - **L340 (`GDD8-G15.P4`):** in the same blobless clone with the promisor remote unreachable, `git rev-list HEAD` printed both commit hashes with exit `0` and no blob fetch, whereas `git rev-list --objects HEAD` (with remote reachable) triggered a promisor fetch and printed commits, trees, and blobs.
- **Changed-line universal and label audit:** L127's `"every commit and tree"` (unchanged) and `"must still be able to reach the remote after the clone"` (scoped to `"a job that needs the missing blob"`) match `Documentation/technical/partial-clone.adoc`; L543, L553, and L608 introduce no universals or unlabelled advice; `git status --short --branch` confirms clean read-only checkout (`## agy/turn-kd-38-gdd8fix3-ed1`).

## Fix-Round-2 Classes 1–3

1. **Class 1 (Network condition with local transport — `GDD8-055`, L127):** Resolved without new overstatement — L127 replaces the unestablished network-only failure claim with the partial-clone design note's promisor-availability requirement (`"Partial clone requires that remote to be available for that fetch, so a job that needs the missing blob must still be able to reach the remote after the clone."`), while still teaching the prediction.
2. **Class 2 (Empty lab output has no citable quote — `GDD8-169` L594/L608, `GDD8-181` L647/L543/L553):** Resolved on the page and proof without new overstatement — Task 4 (`ls -A app-copy/vendor/shared | wc -l`, check L553, proof block 7) now emits `0` on stdout and Task 6 (`git -C "$lab_root/seed" gc --quiet && echo 'gc finished'`, proof block 9) emits `gc finished` on stdout, while keeping goals (L529, L594), checks (L553, L618), and success criteria (L647, L649) accurate; `lab_run` seed binding awaits the post-merge main-push run as documented in `docs/content-upgrade/reviews/2026-12-09-git-deep-dive-module-8-fix3-repair.md`.
3. **Class 3 (Advice premise stated as a universal — `GDD8-G15`, `GDD8-G15.P4`, L340):** Resolved in the seed without new overstatement — `GDD8-G15.P4` in `docs/citation-seeds/prerequisites-git-deep-dive-module-8-scale.json` drops `"only with --objects"` (which `--objects-edge` contradicted) and accurately restates the Git glossary (`commit object`) and `git-rev-list` manual examples.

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

None. (0 MATERIAL, 0 NIT; the two previously declined fix-2 NITs at L322 and L633 remain unchanged.)

</details>
