# Git Deep Dive 8 fix-1 final editorial (#2278)

Independent whole-page editorial on the repaired lesson, with the guidance editorial record. Not a review of record and not a source verdict. It judged the final lesson bytes (SHA-256 `56cb43f79532a84636638543940710765bf9f242843b7305731e700b21f3056a`). The pinned head sits on an unpublished local side branch at the same commit as the repair pull request's first pushed head, with the same page, seed (SHA-256 `b2d6ebe2552825ef74ad993d2eac7fc9dc7e9e0fb381d09d195e6544501d0ff6`) and lab proof (SHA-256 `ba56347b9664d76dae4196d28f49b342ce2b8fec15456ea2c4f01ca0a4ae3089`) bytes.

This is the first and only editorial call of this repair. It approved the page with no MATERIAL finding and three NITs, all declined so that the reviewed bytes stay final:

| NIT | Disposition |
| --- | --- |
| 1 The exercise scenario at line 352 does not mention the new subtree task. | Declined. Line 352 sits in the Hands-On Exercise block, which is the context of every task; an edit there would reopen every lab claim, which the parent round supported. The task heading, goal and success criterion name the subtree. |
| 2 Line 354 does not say that Task 5 needs `git subtree`. | Declined for the same block reason. Line 217 already says `git subtree` is maintained in Git's `contrib/subtree` directory, and Task 5's goal names the command. |
| 3 The `incremental` schedule list at line 263 omits a weekly `pack-refs` run. | Declined, as in the preparation (ED4-2): the v2.56.1 manual's `incremental` schedule list does not include it, and the line does not say "only". |

[Guidance record](2026-12-08-git-deep-dive-module-8-fix1-guidance-editorial.json) · [Repair record](2026-12-08-git-deep-dive-module-8-fix1-repair.md)

## Final editorial

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google family, native AGY, high effort, read-only) |
| Task | `turn-kd-38-gdd8fix1-ed1`, run nonce `01569fa305254c12ad361ec31d07d96a` |
| Pinned head | `e0aa8fee7b89a0947f72709f0d234cfac09797c5` on `claude/turn-kd-38-gdd8fix1-ed1` |
| Lesson SHA-256 | `56cb43f79532a84636638543940710765bf9f242843b7305731e700b21f3056a` |
| Finished | 2026-12-08T21:22Z |
| Sealed reply SHA-256 | `dd37898a49586973f881cba8304a78d3a59b432da7f749247486740a421b0b16` |
| Outcome | `APPROVE`; D1-D8 5, 5, 4, 5, 5, 4, 4, 5 (37/40); L1-L5 5, 5, 5, 4, 4 (23/25); all 16 guidance claims approved; three NITs |

The reply below is verbatim except for one host path, replaced with `[redacted]`.

<details>
<summary>Verbatim reply of turn-kd-38-gdd8fix1-ed1</summary>

VERDICT: APPROVE

Read-only whole-page editorial of `src/content/docs/prerequisites/git-deep-dive/module-8-scale.md` at head `e0aa8fee7b89a0947f72709f0d234cfac09797c5` (669 lines, SHA-256 `56cb43f79532a84636638543940710765bf9f242843b7305731e700b21f3056a`). Citation Gate passes (pinned Git `v2.56.1` and Git LFS `v3.8.1` sources, labelled hypotheticals, all 16 engineering recommendations visibly labelled as lesson advice). Every Round-1 finding class (1–14) is resolved without new overstatement, all 16 guidance items are approved, and the rebuilt 6-task lab passes 10/10 blocks and 84/84 statements. Zero MATERIAL findings; 3 minor NITs below.

## Rubric Scores

### Module Rubric (D1–D8) — Floor: each >= 4, Sum >= 33/40

| Dimension | Score | One-line reason |
| --- | --- | --- |
| D1 Learning Outcomes | 5/5 | Five measurable Bloom's 3–5 outcomes (`Implement`, `Compare`, `Configure`, `Evaluate`, `Diagnose`), every one taught, practised in Tasks 1–6 (now including subtrees), and assessed. |
| D2 Scaffolding & Structure | 5/5 | Cohesive five-weights mental model flows cleanly across working tree, clone filters, LFS, submodules/subtrees, maintenance, Decision Framework, and unified lab. |
| D3 Active Learning | 4/5 | Six distinct in-body `Pause and predict` prompts, three exercise predictions (Tasks 2, 4, 5), goal-first tasks, and a transfer challenge; zero quiz/prediction overlap and full D3 clause compliance. |
| D4 Real-World Connection | 5/5 | Passes Citation Gate with pinned `v2.56.1`/`v3.8.1` docs, labelled hypotheticals, concrete failure modes (`uploadpack.allowFilter`, local-path warnings, `protocol.file.allow`, `.gitattributes`, `push.recurseSubmodules`), and clearly separated `**Lesson advice.**`. |
| D5 Assessment Alignment | 5/5 | All five outcomes are tested by distinct analysis/evaluation Quiz Q1–Q6 and verified in Tasks 1–6 with exact-output checks and `- [ ]` success criteria. |
| D6 Cognitive Load | 4/5 | Clean chunking, three accurate inline-labelled Mermaid diagrams, flags explained before use, and concise tables; minor omissions on L263 (`pack-refs` weekly) and L352 (subtree preview) keep it at 4. |
| D7 Engagement & Motivation | 4/5 | Direct, respectful, well-paced prose grounded in real engineering trade-offs with zero hype, emojis, or meta-disclaimers. |
| D8 Practitioner Depth (`[MEDIUM]`) | 5/5 | Explains why before how across cone vs non-cone `O(N*M)`, shallow vs partial filters, LFS non-empty pointer/filter/migration rules, submodule gitlink vs squashed subtree, and `gc`/commit-graph/`maintenance`. |
| **Sum** | **37/40** | **PASS** (every D >= 4; sum >= 33/40). |

### Lab Rubric (L1–L5) — Floor: each >= 4, Sum >= 21/25

| Dimension | Score | One-line reason |
| --- | --- | --- |
| L1 Scenario-Based Design | 5/5 | Cohesive offline 20-service monorepo across isolated local repositories (`mktemp -d`, unset Git local env vars, disabled global/system config, `--local` LFS, clean teardown) with goal-first tasks. |
| L2 Progressive Difficulty | 5/5 | Smooth progression across six tasks (sparse cone, shallow vs partial lazy fetches, repo-local LFS pointer, submodule init, squashed subtree import contrasting with Task 4, and `git gc` + commit-graph) plus transfer challenge. |
| L3 Understanding Over Memorization | 5/5 | Learners predict commit counts, missing-object transitions (`22` → `1` → `0`), absent `HEAD~1`, empty submodule dir, and squashed subtree commit count (`3`), verifying internal state via `ls-tree`, `rev-list`, `cat-file`, and `count-objects`. |
| L4 Hint & Feedback Quality | 4/5 | Every task (including new Task 5) follows the Goal → Hint → collapsed Solution → Check your result pattern with exact printed outputs and clear explanations. |
| L5 Transfer Potential | 4/5 | Closes with `### Transfer challenge` and `Self-check` applying the five-weights diagnosis and Decision Framework to the learner's own repository with before/after measurement. |
| **Sum** | **23/25** | **PASS** (every L >= 4; sum >= 21/25). |

## Lab Run Result and Tool Versions

- **Tool versions:** `git version 2.53.0` (`git-subtree` present in git-core), `git-lfs/3.7.1 (GitHub; linux amd64; go 1.25.0)`, `GNU bash, version 5.3.9(1)-release (x86_64-pc-linux-gnu)`.
- **Command:** `env -i PATH=/usr/bin:/bin HOME=<scratch-home> TMPDIR=<scratch-tmp> python3 -I scripts/labs/lab_proof.py run scripts/labs/proofs/gdd-8-scale.json <empty-run-dir>` from repository root (`TMPDIR` set to a writable scratch directory inside the read-only sandbox so `mktemp -d` can create `$lab_root`); local repositories only, no network.
- **Result:** **PASS** — exit `0`, 10/10 required blocks, 84/84 statements finished in 1s, proof SHA-256 `ba56347b9664d76dae4196d28f49b342ce2b8fec15456ea2c4f01ca0a4ae3089`, page SHA-256 `56cb43f79532a84636638543940710765bf9f242843b7305731e700b21f3056a`.
- **Task 5 and scratch-repo checks:** New Task 5 (L557–590) follows the same Goal → Hint → collapsed Solution → Check structure as Tasks 1–4 and 6; its check (L588) states `policy.yaml` and `3`, matching `ls app-subtree-copy/vendor/shared` (`policy.yaml`) and `git -C app-subtree rev-list --count HEAD` (`3`) verbatim (the `git subtree add` command also prints `git fetch ...`, `From ... * branch main -> FETCH_HEAD`, and `Added dir 'vendor/shared'`, matching how Tasks 3 and 4 omit setup progress messages). Separate scratch-repo tests confirmed empty vs non-empty LFS files and `.git/info/attributes`, `log -p` `oid`/`size` diff rules, `prefetch` skipping `remote.<name>.skipFetchAll=true`, `--filter=blob:none --sparse` requesting cone blobs (`README.md`, parent-dir file, cone dir), `submodule init` then `update`, `push.recurseSubmodules=check` aborting after parent gitlink commit, and `--depth=1` omitting an older tag (`v1`) while `--filter=blob:none` clones `v1` and runs `git log v1..main` with 0 blobs fetched. `git status --short --branch` confirms the checkout remains clean (`## agy/turn-kd-38-gdd8fix1-ed1`).

## Round-1 Classes 1–14

1. **Class 1 (Overgeneralized Git rule):** Resolved — L28 ("with new content"), L34 ("By default"), L127 (conditional blob fetch), L131 & L316 ("requests"), L190 & L309 (any attributes file setting `filter=lfs`), L209 & L236 (non-exclusive population; only clones/jobs that need submodule files), L263 (`remote.<name>.skipFetchAll`), and L328 (top-level `ls-tree` plus merge writing outside-cone paths on conflict) remove every overgeneralization cleanly.
2. **Class 2 (Overgeneralized Git LFS rule):** Resolved — L148, L156, and L199 scope pointers, clean-filter storage, and `oid`/`size` patches to non-empty files; L190 and L290 refer to "a Git LFS client, typically the `git-lfs` command-line tool".
3. **Class 3 (Universal wording not established):** Resolved — L94 quotes the partial-clone design notes and cuts "Automated jobs often need less"; L227 states "Not populated; `git submodule update --init` populates it".
4. **Class 4 (History rewrite and retained blobs):** Resolved — Quiz 4 (L332–334) asks directly whether a fresh full clone downloads earlier archive versions and ends with the migrate manual's force-push step "to take with care"; L304 replaces "replace their clones" with "check the result, force-push every rewritten branch and tell everyone that the history changed."
5. **Class 5 (Maintenance scheduling manual conflict):** Resolved — L263 states `git maintenance start` sets up background maintenance with the system scheduler, explicitly attributes the three `--schedule=<frequency>` runs to the manual's cron example, and omits the invalid `--scheduled` flag.
6. **Class 6 (Submodule gitlink workflow):** Resolved — L209 and L305 explicitly include staging and committing the new submodule commit in the parent before pushing only the parent, and note `on-demand` pushes changed submodules "or aborts if it cannot".
7. **Class 7 (Command and option evidence missing):** Resolved — L217 keeps the `contrib/subtree` scope backed by the new `command-list.txt` capture, and L221, L564, and L577 place `--prefix` and `--squash` before `<url>` and `main` as in the manual's example.
8. **Class 8 (Subtree pull provenance):** Resolved — L240 cuts the unsupported upstream-commit check and keeps only naming an owner who moves the submodule commit or pulls the subtree.
9. **Class 9 (Advice premises outside captured sources):** Resolved — L203 and L290 cut artifact registry, pull request display, and producing-build/checksum claims; L308 replaces repository permissions and review rules with keeping restricted files out of any repository the reader can clone.
10. **Class 10 (Lesson scope and outcome statements):** Resolved — Task 5 (L557–590) and L648 practise subtrees locally alongside submodules so every technique in L3's description is practised, and L30 cuts both ungrounded meta-statements.
11. **Class 11 (Learner prompts and headings):** Resolved — L231 and L633 are clean learner prompts without external assertions, and L642 is now a `### Success Criteria` heading.
12. **Class 12 (Quiz scenario inputs):** Resolved — Quiz 5 (L338–340) specifies that the previous release tag points to a commit far back in `main`'s history and the job lists commits between that tag and the newest commit on `main`.
13. **Class 13 (Version history and replacement claims):** Resolved — L77 cuts "Older guides start with" and the replacement clause, keeping only the verbatim Git 2.56.1 manual deprecation quote.
14. **Class 14 (Missing evidence for a stated step or output):** Resolved on the page — Task 6 (L594) drops the loose-object storage assertion and states only the goal; Task 6's check (L618) matches live lab output (`count: 49` → `count: 0`, `packs: 1`, `commit-graph present`), with seed `lab_run` binding deferred to the landed fix-round run as documented in the repair record.

## Guidance Approval

- GDD8-G01 (L90): APPROVED
- GDD8-G02 (L133): APPROVED
- GDD8-G03 (L203): APPROVED
- GDD8-G04 (L236): APPROVED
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

1. **NIT — Hands-On Exercise scenario summary omits new Task 5 (subtree) (L352)**
   - **Evidence:** L352 reads: "You check out only the two services you work on, compare clone shapes for an automated job, store a chart archive through Git LFS, include a shared repository as a submodule and clean up the local database." Task 5 (`Include the policy as a subtree`, L557–590) and its success criterion (L648) were added in fix 1, so the scenario sentence lists five of the six tasks.
   - **Fix:** Update L352 to "...include a shared repository as a submodule and as a subtree, and clean up the local database."

2. **NIT — Exercise prerequisite line does not mention `git subtree` (L354)**
   - **Evidence:** L217 notes that `git subtree` is maintained in Git's `contrib/subtree` directory apart from the main `git` manual's command list, and Task 5 (L577) runs `git subtree add`. L354 states only "You need Bash, Git and Git LFS." On systems where `git-subtree` is packaged separately from core `git`, learners would not see that requirement until Task 5 (passes on this host because [redacted] is installed).
   - **Fix:** Optionally note on L354 (or in Task 5) that Task 5 requires `git subtree` (shipped in Git's `contrib/subtree`).

3. **NIT — Weekly `pack-refs` task omitted from `incremental` strategy summary (L263)**
   - **Evidence:** L263 mentions `--schedule=hourly`, `--schedule=daily` and `--schedule=weekly` in the cron example, then lists the `incremental` strategy's tasks as "`commit-graph` and `prefetch` hourly, `loose-objects` and `incremental-repack` daily, and `gc` disabled." Running `GIT_TRACE=1 git maintenance run --schedule=weekly` under `maintenance.strategy=incremental` executes `git pack-refs --all --prune` as the weekly task. Because L263 does not say "only", every stated task and cadence is accurate.
   - **Fix:** Optionally add "`pack-refs` weekly" after "`loose-objects` and `incremental-repack` daily" to close the weekly schedule reference.

</details>
