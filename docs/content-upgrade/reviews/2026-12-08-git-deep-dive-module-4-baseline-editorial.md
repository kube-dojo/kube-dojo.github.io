# Git Deep Dive 4 baseline editorial (#2278)

Independent whole-page editorial on the main bytes before the repair. Not a review of record and not a source verdict.

| Field | Value |
| --- | --- |
| Reviewer | `gemini-4-neon-high` (Google family, native AGY, high effort, read-only) |
| Task | `turn-kd-36-gdd4prep-ed1`, run nonce `009e86dd5c8c4ca1994c8460297fc7b3` |
| Pinned head | `93fc62e6186869f863531e27aab6a319982e19c9` (lesson bytes equal to `main` `0db996a1df29bfff9dabb706bbc6cc0ba1ad91b6`) |
| Lesson | blob `a10e6af0187fb09952af1388a21cd8457ac7629c`, SHA-256 `583d0c80c3927b1421713bf24fea9107ee7719d6abf7d3eed8e3ae86bcb97314`, 648 lines |
| Finished | 2026-12-08T06:53:58Z |
| Sealed reply SHA-256 | `8c4d91a363fd97288d49b2daa9e6cdb368f4fd4ab53f070dc4669fe1652e1f4d` |
| Verdict | `NEEDS_CHANGES`; D1-D8 4, 3, 4, 3, 3, 3, 3, 3 (26/40); L1-L5 3, 3, 3, 3, 3 (15/25) |

The reply below is verbatim except that 7 local checkout links were shortened to `[redacted]/`; the sealed reply's digest is above.

---

VERDICT: NEEDS_CHANGES

Target reviewed: [module-4-undo-recovery.md]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md) (Git blob `a10e6af0187fb09952af1388a21cd8457ac7629c`, 648 lines; checked against Git 2.53.0 locally, [quality-rubric.md]([redacted]/docs/quality-rubric.md), [review-contract.md]([redacted]/docs/review-contract.md), [module-quality.md]([redacted]/agents_extensions/claude/rules/module-quality.md), [durable-vendor-content.md]([redacted]/agents_extensions/claude/rules/durable-vendor-content.md), and sibling [module-3-interactive-rebasing.md]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-3-interactive-rebasing.md)).

## Score Tables

### Module Scores (pass floor: every D ≥ 4, sum ≥ 33/40)

| Dimension | Score | Reason |
| --- | --- | --- |
| D1 Learning Outcomes | 4/5 | Five measurable Level 3–4 outcomes with action verbs; minor overstatement ("architectural mistakes") in outcome 1. |
| D2 Scaffolding & Structure | 3/5 | Logical sequence, but `restore` advice gives way to a `checkout` walkthrough, the lab reverts to `git checkout`, and `Did You Know?` adds no new depth. |
| D3 Active Learning | 4/5 | Six in-body predictions, seven scenario quiz questions, and a hands-on lab; two prompts spoil their answers immediately above. |
| D4 Real-World Connection | 3/5 | Practical K8s framing, but the opening SaaS outage is not a Git failure, advice/practice claims are unlabelled, and `kubectl` is detached. |
| D5 Assessment Alignment | 3/5 | Quiz covers all five outcomes, but the executable lab never practices `--soft`/`--mixed`, `git revert`, or `git restore`. |
| D6 Cognitive Load | 3/5 | Chunked with worked examples, but 60 KB of heavy repetition (4–5x recaps) and a broken reflog block contradict the prose. |
| D7 Engagement & Motivation | 3/5 | Respectful, clear voice, but verbose back-half repetition dilutes pacing and signal-to-noise. |
| D8 Practitioner Depth (`[MEDIUM]`) | 3/5 | Multiple command/semantic imprecisions (`git log --reverse feature-x`, `git show --summary`, `--hard` untracked rule, missing `-x`/`restore -SW`) and a lab solution that breaks its own patterns. |
| **Sum** | **26/40** | **Fails** (sum < 33; D2, D4, D5, D6, D7, D8 < 4). |

### Lab Scores (pass floor: every L ≥ 4, sum ≥ 21/25)

| Dimension | Score | Reason |
| --- | --- | --- |
| L1 Scenario-Based Design | 3/5 | Realistic recovery premise, but Steps 1–2 are copy-paste, setup lacks `mktemp -d`/config isolation/Cleanup, and 3 of 5 outcomes lack tasks. |
| L2 Progressive Difficulty | 3/5 | Only Steps 3 and 4 require real learner choices; misses progressive integration across reset modes, revert, and restore. |
| L3 Understanding Over Memorization | 3/5 | Checks file contents and asks for explanations, but Step 3's hardcoded `HEAD@{1}` undercuts hash verification and rescue-branch reasoning. |
| L4 Hint & Feedback Quality | 3/5 | Tiered hints exist, but Hint 2 flags edge cases that cannot happen in the fixture and Step 3's solution contradicts the prompt and real Git output. |
| L5 Transfer Potential | 3/5 | Conceptual transfer prompt is well aimed, but has no runnable fixture/checks and leaves `revert` and `restore` unpracticed. |
| **Sum** | **15/25** | **Fails** (sum < 21; all L1–L5 < 4). |

---

## Findings

1. **MATERIAL — Broken `git reflog` output directly contradicts the prose (L133–141) and misstates reflog decoration (L165–167, L562).**
   - **Problem:** The block at L133–139 omits the commit hash column (`HEAD@{0}: reset: moving to HEAD~2`), yet L141 states: *"The commit hash at the left is the place `HEAD` ended up after that movement."* Further, L165 decorates `1d2e3f4` with `(HEAD -> main)` while L167 omits it on the same commit hash (`1d2e3f4`), and L562 shows `(HEAD -> feature-scaling)` after resetting to the initial `main` commit when real Git prints `(HEAD -> feature-scaling, main)` because `main` points there too (verified via `git reflog` on Git 2.53.0).
   - **Fix:** Add illustrative short hashes to L133–139, label the block illustrative, align decorations across matching OIDs at L165–167, and include `, main` at L562.

2. **MATERIAL — Wrong `git log` range for cherry-pick selection (L355) and insufficient merge-parent inspection command (L231, L437).**
   - **Problem:** L355 instructs learners to find commits on a messy branch with `git log --oneline --reverse feature-x`, which prints the *entire repository history from the root commit*, not just `feature-x`. At L231 and L437, `git show --summary <hash>` only prints `Merge: <p1> <p2>` short hashes plus mode summaries (verified on a real merge commit via `git show --summary`); without inspecting the parent subjects/lineage, it does not tell you *which* parent is the mainline.
   - **Fix:** Change L355 to `git log --oneline --reverse main..feature-x`. At L231 and L437, pair `git show --no-patch <hash>` (or `--summary`) with inspecting parent subjects (e.g., `git log --oneline --no-walk <p1> <p2>` or `git log --first-parent --oneline`).

3. **MATERIAL — Imprecise Git semantics and defaults (`reset --hard`, `restore` vs `checkout`, `reflog`/gc, `cherry-pick`, version pin) (L12, L111–113, L189, L241, L253, L289–294, L308, L319, L422–424).**
   - **Problem:**
     - L111–113 says `reset --hard` *"overwrites tracked files"* (omitting that it also *deletes* newly added tracked files absent from the target commit) and *"may overwrite untracked files"* without explaining the actual condition (path collision with a file tracked in the target commit).
     - L241 advises preferring `git restore`, yet L289–294 teaches deleted-file recovery solely with `git checkout d4e5f6a^ -- dashboard.json`, which stages the restored file — opposite to `git restore --source=... -- <path>` (worktree only). L253 also omits that `git restore --staged --worktree` requires an explicit `--source`.
     - L189 and L422 stay vague on reflog/gc expiry instead of citing the documented config keys and defaults (`gc.reflogExpire` 90 days, `gc.reflogExpireUnreachable` 30 days, `gc.pruneExpire` 2 weeks).
     - L308 and L424 hedge that cherry-pick *"usually"* creates a new hash without explaining why (new parent/committer metadata), L319 calls the result *"identical changes"* even though conflict resolution changes the patch, and `git cherry-pick -x` (tracking backports) is omitted.
     - L12 pins only *"Git 2.28 or later"* and links unpinned `git-scm.com/docs/` URLs instead of pinning a current reference Git release as Module 3 does.
   - **Fix:** State exact target-commit deletion and untracked-collision rules for `--hard`; show `git restore --source=<hash>~1 --staged --worktree -- dashboard.json` (or worktree-only + `git add`) as primary and note `git checkout` as legacy; state the exact `--staged --worktree` source requirement; cite the real `gc.*` config keys/defaults once; add `git cherry-pick -x`; pin a current Git release for reference claims and setup.

4. **MATERIAL — Pervasive unlabelled advice and unsourcable practice/tradeoff claims (L42, L88, L113, L125, L131, L170, L187–189, L193, L205, L229–235, L241, L247, L294–302, L308, L337, L355, L366, L368–419, Quiz L444–486).**
   - **Problem:** Unlike accepted [module-3-interactive-rebasing.md]([redacted]/src/content/docs/prerequisites/git-deep-dive/module-3-interactive-rebasing.md) (which prefixes guidance with `**Advice.**`), Module 4 mixes dozens of prescriptive commands, team habits, and workflow tradeoffs (*"Mixed reset is the safest everyday command"*, *"helps incident review, compliance review"*, *"write down the chosen command before running it"*, entire Patterns & Decision Framework sections) directly into factual prose. Claim-by-claim verification against upstream Git docs will reject these as unsupported factual claims.
   - **Fix:** Prefix all prescriptive guidance, workflow preferences, and team-process tradeoffs with `**Advice.**` (matching Module 3), and keep upstream Git behavior statements cleanly separated and verifiable.

5. **MATERIAL — Illustrative outputs presented as verbatim Git output with inaccurate formatting (L58–75, L90–109, L145–176, L207–213, L327–335, L561–565).**
   - **Problem:** Despite a distant disclaimer at L30, only L281 and L333 mark output as illustrative locally; L150, L154, L175 use `# Output:` as if copied from a live session, L95–102 omits `git status`'s `On branch ...` header, and L133–139, L165–167, L562 do not match current Git output.
   - **Fix:** Label every conceptual output snippet `# Illustrative output:` (or run and capture exact output from the pinned Git version) and ensure headers, blank lines, hashes, and decorations match real Git output.

6. **MATERIAL — Unsafe exercise setup, missing Cleanup section, and self-contradictory Step 3 solution (L498–507, L536, L548–569, L595).**
   - **Problem:**
     - L502–504 runs `mkdir k8s-disaster-recovery && cd ... && git init -b main` inside the learner's current directory (risking a nested repo inside a real project), lacks `mktemp -d` and `GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null LC_ALL=C` (so personal `commit.gpgsign`, `core.logAllRefUpdates`, or hooks can break the lab), and provides **no `### Cleanup` section**.
     - L536 runs `git reset --hard HEAD~3` without confirming the disposable directory.
     - L548–549 asks the learner to reset to the *exact commit hash* of `"Feature: Set HPA CPU threshold"`, yet the Solution (L569) hardcodes `git reset --hard HEAD@{1}` — which breaks if the learner switched branches to inspect `main` and contradicts L141 (*"not memorizing `HEAD@{1}`"*) and L372 (`rescue/` branch pattern).
     - L514 and L595 use `git checkout -b` / `git checkout main`, contradicting L241 and Module 3's `git switch`.
   - **Fix:** Adopt Module 3's `mktemp -d` + isolated-env Setup and guarded `### Cleanup` block; use `git switch` / `git switch -c`; update Step 3's solution to create `git branch rescue/hpa <verified-hash>` (or reset to the verified commit hash, not `HEAD@{1}`); fix Step 3/4 Hint 2 to address real mistakes (wrong cherry-pick order, resetting to `HEAD@{0}`).

7. **MATERIAL — Exercise fails constructive alignment: 3 of 5 outcomes have no executable practice (L18–22 vs L490–629).**
   - **Problem:** Steps 1–4 only practice `reset --hard` (copy-paste), `reflog` recovery, and `cherry-pick`. Outcome 1 (`--soft` and `--mixed`), Outcome 3 (`git revert`, including a merge revert with `-m`), and Outcome 4 (`git restore` unstaged/staged/deleted file) have zero executable tasks; the Transfer challenge (L624–628) is prose-only and omits `revert` and `restore`.
   - **Fix:** Add concise executable tasks inside the disposable repo for (a) reshaping a local commit with `--soft` and `--mixed` (replacing the prose-only Transfer or making Transfer executable), (b) reverting a commit/merge on a simulated shared branch, and (c) restoring a working/staged/deleted file with `git restore`.

8. **MATERIAL — Opening Atlassian incident is accurate to its source but does not earn its place (L26).**
   - **Problem:** Atlassian's April 2022 PIR confirms the cited figures (April 5, 2022, 07:38 UTC, 883 sites / 775 customers, up to 14 days full restoration; minor omission that site IDs were passed *instead of app IDs*). However, a multi-tenant cloud SaaS deletion-API outage has little structural connection to Git's three trees, `reflog`, or `revert`, making the opening bridge strained.
   - **Fix:** Replace L26 with a tight, explicitly labelled `**Hypothetical scenario.**` grounded in an actual Git mistake (matching Module 3), or cite a verified Git recovery incident.

9. **MATERIAL — Severe bloat and cross-section repetition (~180–220 lines cuttable with zero outcome loss) (L34–42, L270–273, L296–300, L368–437).**
   - **Problem:** At 648 lines / 60 KB (more than double Module 3's prose bytes), the module repeats the same rules 3–5 times:
     - **L34–42:** Explains the three trees three times in prose/list before the Mermaid diagram (L44–52) repeats them a fourth time (also mixing "The Moving Truck" into `HEAD` alone). Cut to one crisp list + diagram.
     - **L270–273:** Redundant `git restore --staged` snippet immediately after the L260–267 prediction prompt on the exact same command. Cut.
     - **L296–300 (+ Sources L644):** Off-topic, unverifiable `kubectl apply --dry-run=client` snippet with disclaimer boilerplate. Cut.
     - **L368–419 (`Patterns & Anti-Patterns` + `Decision Framework`) + L427–437 (`Common Mistakes`):** ~150 lines restating the same five rules across prose, a 6-row table, two more prose paragraphs, two more prose paragraphs, an ASCII decision tree, two more prose paragraphs, and a 7-row mistakes table. Collapse into one tight Decision Table/Tree + one crisp Common Mistakes table (keeping distinct anti-patterns once).
     - **L420–426 (`Did You Know?`):** All 4 bullets are verbatim recaps already taught in Sections 2, 3, and 5 (reflog expiry appears **5 times**: L131, L189, L383, L422, L435). Replace with genuinely new, outcome-serving Git facts (e.g., `gc.reflogExpire*`/`gc.pruneExpire` defaults, `git cherry-pick -x`, `git fsck --lost-found`, and `git restore --staged --worktree --source`).

10. **NIT — Prediction prompt spoilers and quiz overlap (L56 vs L77, L247 vs L260, L346–364, L440–488).**
    - **Problem:** L77 asks what `git commit` does after `reset --soft`, which L56 already stated verbatim; L260 repeats L247; L346 and L357 sit back-to-back; Quiz Q1/Q2/Q4/Q7 largely replay in-body prompts.
    - **Fix:** Move or rewrite L77/L260 so the learner predicts *before* seeing the rule, drop the weaker L346 prompt, and make Quiz questions test fresh edge cases (e.g., `restore --source=HEAD` leaving staged changes intact, or reintroducing a reverted merge).

11. **NIT — Minor metadata, Sources hygiene, and formatting mismatches (L1–6, L18, L442–484, L617, L630–645).**
    - **Problem:** Outcome 1 says *"correct architectural mistakes"* (overstated for `reset`); `## Sources` lists `git-fsck` (L640, never mentioned in text) and `kubectl apply` (L644, off-topic) while omitting inline sources (L26, L233); frontmatter omits `slug:`; Quiz uses unnecessary `<summary><span>...</span></summary>` HTML wrappers; `Success criteria:` (L617) is plain text placed before the Transfer challenge instead of `### Success Criteria` at the end.
    - **Fix:** Change L18 to *"reshape local commit and staging history"*; align `## Sources` strictly with cited, version-pinned Git references; add `slug:`; remove `<span>` wrappers; promote `### Success Criteria` and place it before `### Cleanup`.

---

## What Is Good and Must Be Preserved

- **Clear five-tool conceptual arc** (`reset` → `reflog` → `revert` → `restore` → `cherry-pick`) and strong emphasis on the **three-state model** (working tree, index, `HEAD`) and the **local vs. shared history boundary**.
- **Three-version `statefulset.yaml` example (L245–247):** `replicas: 1` (HEAD) / `2` (index) / `3` (working tree) is an unusually clear demonstration of why `git restore`, `git restore --source=HEAD`, and `git restore --staged` differ.
- **Faulty-merge revert reintroduction explanation (L233–235)** citing upstream `revert-a-faulty-merge.adoc` — high-value practitioner knowledge.
- **Rescue-branch habit (`git branch rescue/<name> <hash>`, L372)** and **chronological dependency order for multi-commit cherry-picks (L355–364)** — preserve both and wire them into the exercise.
- **Two clean Mermaid diagrams (L44–52, L310–323) and the ASCII decision tree (L395–414)** — preserve as visual assets (fixing only the minor wording labels noted above) while cutting the redundant prose around them.
