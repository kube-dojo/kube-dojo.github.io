# Editorial call 2 for Files and Directories

The reviewer was Claude Opus 5.5 (Anthropic), native Claude Code, effort high, dispatch `cto-fa49-ztt04-sol-edfinal`. The author was GPT-6.2-Sol (OpenAI). The reply SHA-256 `24d7f7d32cfb4be8e20db2a93eadb142b12de36235dcfafdd58cff0bf9e7f36e` matches the sealed dispatcher result. The call ended at 2026-12-05 03:33:23 UTC.

M1 is fixed by asking learners to inspect a hidden draft's permissions, explain what controls access, and diagnose the same misconception in a screen-share quiz. M2 is fixed by stating the working directory for the whole challenge and giving a direct relative read that leaves the working directory in place. The edited page and proof have a separate final-byte review.

## Sealed reviewer reply

# Editorial round 2: ZTT 0.4 Files and Directories. Verdict: **NEEDS_CHANGES**

The rewrite fixes seven of the eight round-1 defects and partly fixes the eighth. All four former source negatives are gone. The page still fails on two counts:

- **Score:** the module scores **32/40**. Every dimension is a 4 and none is a 5, so it misses the rubric's pass rule (`docs/quality-rubric.md:362`).
- **Two material findings remain.** M1 is a gap left from round-1 Defect 3. M2 is new.

The exercise passes at **21/25**.

## Identity and what I checked

| Field | Value |
|---|---|
| Commit (`git rev-parse HEAD`) | `7801e19a43cad7af254085d024f3ee9fc93c0003`, matches the brief |
| Blob (`git rev-parse <commit>:<path>`, `git hash-object`) | `ba70cf86800462770b4ef37d287e683e40afa6b5`, matches |
| SHA-256 (`sha256sum`) | `ca3d3443…6184`, matches |
| Lines | 584 |
| Base | Parent `745784472`. Its page SHA-256 is `37db6e4c…`, the same bytes round 1 reviewed |
| Author / reviewer | gpt-6.2-sol (OpenAI) / claude-opus-5-5 (Anthropic), native Claude Code, read-only. This is a cross-family review |
| Round-1 record | `af468626d:docs/content-upgrade/reviews/2026-12-04-zero-to-terminal-module-0.4-round1-editorial.md`, with 8 findings |
| Time | 2026-12-05 03:31 UTC (`date -u`). `git status --short` shows 0 entries, so I made no changes |

**What I ran myself:**
- I read the whole page and the base page.
- **Verifier** (`scripts/quality/verify_module.py`): `passed: false`. The only failing gate is `sources_all_reachable`, with 19 of 19 URLs `fetch_failed` from this host. That means reachability is unknown, not that the sources are wrong. The structure order passes. It reports 1 Did You Know, 6 quiz questions and 2,052 body words (round 1 had 4,833).
- **Exercise run:** I ran the setup, tasks 1–7, symptoms 1 and 2, the transfer task and quiz question 1 in page order. I used a throwaway home directory (`env -i HOME=<tmp> bash --norc`) and deleted it afterwards. Every solution note matched what I saw:
  - `ls recipes` printed `appetizers desserts main-courses`.
  - `head -n 1` and `tail -n 1` printed the bread and coffee lines.
  - `cd -` printed the path.
  - Symptom 1 gave `No such file or directory` and symptom 2 gave `Not a directory`.
  - From `recipes`, `../../recipe-summary.txt` failed as the transfer solution predicts.
  - `ls "~/notes.txt"` failed and `ls ~/notes.txt` succeeded.
- **Disclosures:** 24 `<details>` and 24 `</details>`, none with `open`.
- **Module 0.3 overlap** (grep): 0.3 teaches `mkdir -p` (521–528), `echo … >` (383), symbolic links (227) and `ls -ld`. It does **not** teach `cd -`. The `#step-8-clean-up` anchor exists at 0.3:704, and the whole-workspace removal is at 742–751.

**Not done:**
- I ran this on the local host, not the Killercoda playground. The host's permission bits were `-rw-------`, so they are not representative.
- Rendered disclosures and deployed bytes are unknown.
- I fetched no external sources. The one source I checked was the local Bash manual.

## Module scores (D1–D8)

| Dim | Score | Evidence |
|---|---|---|
| D1 Outcomes | 4 | Four measurable outcomes at Bloom level 3–4 (20–23). Not 5: O4 is not fully delivered (M1). |
| D2 Scaffolding | 4 | Order: the tree, then paths (76–124), reading (126–174), hidden names, permissions (203–260), then a worked example (262–281) before practice. Bridges are present (128, 264) and 0.3 is referenced (12, 72). The body no longer depends on the exercise. Small issue: the tree (41–53) comes before "directory" is defined (55). |
| D3 Active learning | 4 | Five body prompts (61, 109, 159, 194, 268), each with a closed reveal. Every task is a goal statement with its solution closed. Then the diagnostic challenge and transfer. Prompt 109 does not give the condition needed to decide, and prompt 159 is repeated by task 5. |
| D4 Real-world | 4 | Personal versus machine-wide config (66), interactive versus script paths (114), kubeconfig metadata without printing it (174), a `.env` file during a screen share (Q3), credentials (192). |
| D5 Assessment | 4 | Q1 (tilde quoting), Q4 (owner-class trap), Q5 (a case where `head` is right) and Q6 (directory `r` without `x`) are new analysis questions. Their answers explain why. Not 5: O4's "does not protect" is never assessed (M1). This is the dimension most likely to reach 5 once M1 is fixed. |
| D6 Cognitive load | 4 | Half the length of the base page. The run convention is stated at 31. The permission diagram is labelled inline (216–223). The class rule (212) is taught before it is used. Held at 4 by undefined terms: "link count" (205, 454), "ordinary permission check" (5 uses) and "derived path" (114, 122). |
| D7 Engagement | 4 | Precise and restrained, and the conflicting analogies are gone. Some paragraphs are choppy one-liners (37, 39, 72). |
| D8 Depth (`[MEDIUM]`, calibrated for absolute beginners) | 4 | Decision tables with "why" columns (118–124, 168–172, 250–256), Common Mistakes with causes and fixes, and honest limits (258, 192). |
| **Total** | **32/40** | **Fails**: no dimension reaches 5 (rubric line 362). |

## Exercise scores (L1–L5)

| Dim | Score | Evidence |
|---|---|---|
| L1 Scenario | 4 | A handoff note to verify (346). Tasks state what to achieve; the commands are in closed solutions. |
| L2 Progression | 5 | Warm-up (tasks 1–3), core (4–6), integration (task 7 sets the location for the symptoms), then a "what would break" extension (530). |
| L3 Understanding | 4 | Predictions in tasks 2, 4 and 7, the class explanation in task 6, diagnosis, and transfer. The O4 explanation is missing (M1). |
| L4 Hints | 4 | Two tiers for symptoms 1 and 3: a concept hint, then data (482–487, 516–521). Solution notes explain why (422, 454). Error guidance at 407. |
| L5 Transfer | 4 | A closed transfer task (530–543). No open-ended challenge. |
| **Total** | **21/25** | Passes, narrowly. |

## Outcome map

| Outcome | Teaching | Practice | Assessment | Result |
|---|---|---|---|---|
| O1 Paths, choose safer form (20) | 57–59, 76–124, 262–281 | Task 7 (458), symptom 1 (480), transfer (530) | Q1 (303), Q2 (310) | Covered |
| O2 Read, choose by size and purpose (21) | 128–172 | Task 5 (426–441) | Q5 (331), body prompt 159 | Covered |
| O3 Permissions: who can read, write or enter (22) | 205–260, 279–281 | Task 6 (443), symptoms 2 and 3 (501, 514) | Q4 (write, owner class), Q6 (enter), symptom 3 (read) | Covered |
| O4 Dotfiles: what the dot does and does not protect (23) | 178–199 | Task 2 (380) covers finding the file only | Only Q3's answer sentence (319); success criterion 551 claims it | **Partial (M1)** |

## Round-1 findings: what happened to each

| # | Round-1 defect | Status at this revision |
|---|---|---|
| 1 | Permission diagnosis relied on untaught rules | **Resolved.** Owner and group are labelled (205) with distinct names (208–209), the class rule is stated (212), and a sample `id` with `groups=` is shown (214). "Search permission" is now execute bits (232, 281). Nit: "link count" is still undefined. |
| 2 | Exercise could not be started directly; body and exercise depended on each other | **Resolved.** Setup is self-contained (350–360) and the body uses only hypothetical examples (178, 266, 279). Nit left over: 132 says "create `notes.txt` first". |
| 3 | Tasks gave every command; learner made no decision | **Partly resolved.** The tasks now need decisions for O1–O3. The requested O4 "what the dot does and does not protect" step was never added (M1). |
| 4 | Quiz repeated body decisions | **Resolved.** Q1, Q4, Q5 and Q6 are new; Q2 and Q3 were reframed. Leftover duplicate: body prompt 159 and the task 5 growth question (N3). |
| 5 | Diagnostic challenge gave its answers away | **Resolved.** Neutral titles (480, 501, 514), separate reveals, no location given away, and symptom 3's data moved into a hint. |
| 6 | Task 1 solution said three directories, the run showed four | **Resolved.** I saw three directories. |
| 7 | Bloat | **Resolved.** 4,833 → 2,052 words. Navigation is a 2-line recap (72), the three overlapping command tables are reduced to one reading-tool table, syslog appears 2 times instead of 5, and the don't-run blocks are gone. |
| 8 | Contradictory root analogy | **Resolved.** The analogies are removed and the tree says "Root directory" (42). |

## Former source negatives (editorial check only, not a source verdict)

| Negative | At this revision |
|---|---|
| Format examples | The base line 39 text/binary list is gone. Line 35 still has generic examples, unchanged from base. **Resolved.** |
| Shell config locations | The base line 86 "shell settings" claim is gone. One related mention remains: `cat ~/.bashrc` (296). The local Bash manual supports it: `~/.bashrc` is the interactive startup file, "if these files exist" (man lines 180–224). **Resolved**, with nit N8. |
| `pwd` acronym attribution | The base line 93 is gone. Line 72 says "`pwd` prints your working directory". **Resolved.** |
| Listing presented as complete | The base `ls -l` sample at 120–124 is gone. Line 205 now says the rows are "entries from a longer `ls -l` listing, which can begin with a `total` line". The `ls -a` example at 178–188 is complete for a project defined to hold three entries. **Resolved.** |

## Material findings

**M1. O4's "does not protect" is never practised or assessed** (alignment / under-explanation; an incomplete fix of round-1 Defect 3).
- **Where:**
  - Outcome 23: "explain what a leading dot does and does not protect".
  - Task 2 asks only "Predict which of `ls` and `ls -a` will show its name" (380). Its solution covers only the listings (392).
  - Success criterion 551 asks the learner to "explain what controls access to it", but no task or solution covers that.
  - Q3 (316) asks which command to use. The dot point appears only in its answer (319).
- **Effect:** a learner can tick 551 without ever saying that permissions, not the dot, control access. This also caps D5 at 4.
- **Smallest repair:**
  - Add to task 2's prompt: "Then decide whether the leading dot changes who can read `.draft-menu`, and name the command that shows what does."
  - Add `ls -l .draft-menu` to the solution, with one sentence: the dot only hides the name from plain `ls`; the owner and permission bits control access.

**M2. The diagnostic challenge silently depends on staying in `desserts`** (new; exercise input dependency).
- **Where:**
  - The symptom 1 solution reads like an instruction to move: "first go up to `recipes` with `..`, then name `appetizers/bruschetta.txt`" (497).
  - The symptom 2 solution runs `ls -ld tiramisu.txt` "From `desserts`" (507–510).
  - The transfer starts "While still in `recipes/desserts`" (530).
  - The challenge intro (478) never says where to stay.
- **Effect:** a beginner who acts on 497 with `cd ..` gets `No such file or directory` from the symptom 2 check, and the transfer's "still" becomes false. This is inferred from the path logic; I did not run it.
- **Smallest repair:**
  - Change 497 to: "From here, `cat ../appetizers/bruschetta.txt` reads it without changing directories."
  - Add to 478: "Stay in `recipes/desserts` for all three symptoms and the transfer."

## Nits (optional)

- **N1** (132): "create `notes.txt` first" contradicts line 31's run convention. Drop the parenthetical.
- **N2** (109): the prompt has no deciding condition, so the reveal (114) has to answer "it depends". Say in the prompt whether the learner is working interactively or in a script. "Derived path" (114, 122) is never explained.
- **N3** (426): the "thousands of lines … newest entry" question repeats body prompt 159 and the task's own last-line choice. Retire it; Q5 keeps the size-choice decision.
- **N4** (426): "use `ls -a` before creating the summary" comes after the instruction to create it. Move it first.
- **N5** (411, 439, 541): task 4 never fixes the ingredient text, yet the solutions refer to the "bread" and "coffee" lines. Say "the appetizer line" and "the dessert line" instead.
- **N6** (205, 454; 212/232/258/324/338): define "link count" with one clause, and "ordinary permission check" once.
- **N7** (72): `cd -` is framed as recall from 0.3, but 0.3 never teaches it. Present it as new.
- **N8** (296): `cat ~/.bashrc` contradicts the no-print advice at 174. Use `ls -l ~/.bashrc`.
- **N9** (232): "Opening a file requires … `r`" should say "Reading".
- **N10** (8–10): "Long-form" and "90–120 minutes" are stale after the cut. `[MEDIUM]` for absolute beginners conflicts with the rubric's beginner → `[QUICK]` mapping; the rubric tracks that as a separate follow-up.
- **N11** (41–55, 124): the tree has no lead-in sentence. The "Explaining a filesystem concept" table row is about teaching, not a decision for the learner.
- **N12** (567, 580): capabilities(7) and Logging Architecture no longer back any page text. Left to the source gate.

## Prediction and transfer review

| Field | Evidence |
|---|---|
| Revision | `7801e19a4` / blob `ba70cf86` / SHA-256 `ca3d3443…` |
| Cards | **0 formal cards.** In-body prompts at 61, 109, 159, 194, 268. The diagnostic challenge (476–543) sits after the tasks and before Success Criteria (545). |

| Clause | Result | Evidence |
|---|---|---|
| 1 | n/a, passes | No cards. |
| 2 | Partial | 159 and task 5 (426) pose the same decision (N3). 109 lacks a deciding condition (N2). The others are distinct. |
| 3 | Pass | Each prompt comes before its own closed reveal, and the feedback explains why. 24 of 24 disclosures are closed in source; rendering is unknown. |
| 4 | Pass | Zero cards. The challenge is placed correctly. |
| 5 | Pass | 31, 57 and 174 are justified scope and safety statements. |

## Verdict

**NEEDS_CHANGES** on `7801e19a43cad7af254085d024f3ee9fc93c0003`.
- **Material findings this round:** 1 new (M2) and 1 carried over (M1, the unfinished part of round-1 Defect 3). Both fixes are a sentence or two.
- **Path to passing:** with M1 fixed, D5 is the most likely dimension to reach 5. The exercise already passes at 21/25.
- **Review budget:** `docs/review-contract.md:227` sets this stream's ceiling at 3 rounds, and this is round 2 per the brief. The lead keeps the counter.
- **Not covered by this verdict:** source acceptance, the lab run on the target playground, deployment and the formal PR verdict.
- **Owner:** the parent author owns the fixes.