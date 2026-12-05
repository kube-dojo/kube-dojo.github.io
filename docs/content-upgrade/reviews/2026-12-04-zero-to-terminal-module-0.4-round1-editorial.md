# Editorial diagnosis for Zero to Terminal 0.4

- Verdict **NEEDS_CHANGES**, module **27/40**, exercise **13/25**.
- Page blob `f2583a394c8ea8055129a28ee0c873c4335aadcc`, SHA-256 `37db6e4c696f5697d04b46f98bb9e6eebcd6bad3cf8faf57011a0547b20c1bfc`.
- Reviewed commit `37a288dae0383d7a4a3a901d09e09c98e00b94ed` has the same lesson blob as the original main commit `fa3bf04d7a5bf66fd33061781a4664959fb91881`.
- Reviewer `claude-opus-5-5`, Anthropic family, native Claude Code, read-only, effort high. The reviewer resolver selected the route.
- Editorial task `turn-kd-24-ztt04-sol-ed1`, run nonce `60530825489c490986c203e2e49d7571`, dispatcher status `done`, duration 294.531 seconds.
- Verbatim reply SHA-256 `8a1f7f2c273b2c27c324dd39059fe9160138b8aa5870fc13f8755d8073f1dd27` matches the dispatcher result.

## Verbatim reply

````text
# Module review: Module 0.4 Files and Directories. Verdict: NEEDS_CHANGES

This is an editorial diagnosis to guide the repair. It is not acceptance. The page scores **27/40** on the module rubric and **13/25** on the lab rubric. Both fail their floors.

The biggest problems:
- **Permissions:** the "who can read, write or enter" outcome relies on rules the page never teaches.
- **Lab order:** the lab cannot be started directly, because it needs files made earlier in the page body. The body in turn uses files the lab makes later.
- **Copy-first tasks:** most lab tasks give the full command, so the learner makes no decision.
- **Quiz:** most questions repeat a decision the body already answered.
- **Diagnostic challenge:** its symptom headings give away the answers.
- **Wrong solution:** the task 1 solution note says three directories; the run shows four.
- **Bloat:** a large share of the page re-teaches Module 0.3 or repeats itself.

## Identity and provenance

| Field | Value |
|---|---|
| Commit (`git rev-parse HEAD`, worktree `.worktrees/dispatch/claude/turn-kd-24-ztt04-sol-ed1`) | `37a288dae0383d7a4a3a901d09e09c98e00b94ed` |
| Page | `src/content/docs/prerequisites/zero-to-terminal/module-0.4-files-and-directories.md` |
| Blob (`git hash-object`, `git ls-tree HEAD`) | `f2583a394c8ea8055129a28ee0c873c4335aadcc`, matches the brief |
| SHA-256 (`sha256sum`) | `37db6e4c696f5697d04b46f98bb9e6eebcd6bad3cf8faf57011a0547b20c1bfc`, matches the brief |
| Lines | 852 (`wc -l`) |
| Author | gpt-6.2-sol (OpenAI) |
| Reviewer | claude-opus-5-5 (Anthropic), Claude Code harness. This is a cross-family review. |
| Review kind | Read-only editorial diagnosis covering D1–D8, L1–L5, the prediction and transfer checklist, and the outcome map. Not a source verdict, practice of record, deployed smoke test or acceptance. |
| Worktree after review | `git status --short` returned 0 entries; no edits were made. |
| Time | 2026-12-04 22:28 UTC (`date -u`) |

`docs/review-contract.md:227` lists ZTT 0.4 (#4106) as a split-module pilot stream: ceiling 3, consumed 0. At this commit the page is still a single unsplit file; the directory has no child lesson pages. I therefore scored it under the unsplit rubric (each D1–D8 at least 4 and a total of at least 33/40). Whether this diagnosis call counts against that stream's budget is the lead's decision.

## What I checked myself

- **Full read** of the page, `docs/quality-rubric.md`, `docs/review-contract.md`, `agents_extensions/shared/skills/module-quality-reviewer/SKILL.md` and `agents_extensions/claude/rules/module-quality.md`.
- **Verifier** (`.venv/bin/python scripts/quality/verify_module.py <page>`) returned `"passed": false`:
  - `structure_order_correct: false`
  - `sources_all_reachable: false`, with `fetch_failed: 14` of 14 URLs. Reachability is **unknown**, not proof the sources are false.
  - `did_you_know_count: 0`, `quiz_count: 7`, `hands_on_checkboxes: 10`, `tables: 11`, `code_blocks: 61`, `body_words: 4833`.
  - Its `outcomes_to_sections` mapping is keyword-based and wrong, so I mapped the outcomes by hand (below). For example, it maps "Interpret file permissions" to the "Why This Module Matters" paragraph.
- **Sandbox run:** I ran every runnable workspace, body and lab command in page order, under a throwaway home directory (`env -i HOME=<tmp> bash --norc`), then deleted it. What I observed:
  - `ls recipes` after task 1 printed `appetizers desserts italian main-courses`: four directories.
  - Task 5 output matched the solution: `head -n 1` gives the bread line, `tail -n 1` the coffee line.
  - `cd -` printed the directory path itself.
  - `ls -l recipes/appetizers/` printed a `total 4` line first.
  - Symptom 1 produced `cat: recipes/appetizers/bruschetta.txt: No such file or directory`.
  - Symptom 2 produced `cd: recipes/desserts/tiramisu.txt: Not a directory`.
  - The host's restrictive default permissions gave `-rw-------` files, so the exact permission bits are not representative. The page itself says they vary (line 760).
- **Links:**
  - Prerequisite links (line 12) point to existing files.
  - Next module (line 852) points to `module-0.5-editing-files.md`, which exists with sidebar order 6, directly after this page's order 5.
  - The cleanup anchor `#step-8-clean-up` (line 831) matches `### Step 8: Clean up` at `module-0.3-first-commands.md:704`. Whether the rendered anchor matches is unverified.
- **Disclosures:** the source has 22 `<details>` and 22 `</details>`, none with an `open` attribute, so every reveal is closed by default. **Deployed rendering is unknown**; I did not bind deployed bytes.
- **Overlap with Module 0.3:** I compared the pages. 0.3 already teaches `pwd`, `ls`, `ls -l`, `ls -la`/hidden names, `cd`, `cd ..`, `cd ~`, absolute paths, `mkdir`, `touch`, `head -n`, `cat`, symbolic links and `ls -ld`. Evidence: 0.3 lines 22–29, 62–200, 205–240, 375–378.

## Module scores (D1–D8)

Pass needs every dimension at least 4 **and** a total of at least 33/40.

| Dimension | Score | Justification (line evidence) |
|---|---|---|
| D1 Learning Outcomes | 4 | Four measurable outcomes at Bloom level 3+, each with an action verb and a decision clause (lines 20–23: "choose the safer form", "select the command that fits", "diagnose who can…", "explain what a leading dot does and does not protect"). Not 5: the page does not deliver O3's "who", and O2's "fits the size" is never practised (see the outcome map). |
| D2 Scaffolding | **3** | The order is mostly logical and the prerequisite is stated (line 12). But dependencies run both ways. Body sections use lab-created files: lines 417–421 ("The appetizer directory is created in the hands-on exercise"), 433–456 and 551–568. The lab then depends on scattered body commands (line 653: "complete the file-creating examples above first"). The `cd /` detour (lines 147–161) needs repair copy at line 298. The navigation section (89–161) re-teaches 0.3 without saying so. |
| D3 Active Learning | **3** | There are in-body prompts at lines 72, 154, 213, 263, 353 and 482, plus lab predictions. However, line 154 is trivial (the table at line 145 already says `cd /` goes to root), and lines 213 and 263 are repeated by quiz questions 4 and 6. The diagnostic challenge gives its answers away in the headings (788, 790, 792). The quiz is mostly recall. |
| D4 Real-World Connection | 4 | The examples are concrete and bounded: kubeconfig and the risk of leaking secrets (lines 70, 290, 505), static Pod manifests and `/var/log/pods` (531), the destructive `>` redirect (476, 503), and "No such file" versus "Permission denied" (519). Not 5: the examples are mostly illustrative, and the same syslog line is repeated five times. |
| D5 Assessment Alignment | **3** | Most quiz questions repeat decisions the body already answered (Defect 4). Lab tasks 1–4 and 7 are copy-first; line 786 admits "The tasks above told you which command to run". Three outcomes lack suitable practice (O2 size choice, O3 who/write/enter, O4 dotfile task). The task 1 solution is wrong (Defect 6). Question 5 depends on untaught rules (Defect 1). |
| D6 Cognitive Load | **3** | For an absolute beginner this is a 4,833-word, 90–120 minute page with 11 tables and 61 code blocks. "Illustrative, do not run" `text` blocks (283–287, 420, 446, 456, 511–527, 536–541, 554–567) are mixed in with runnable `bash` blocks, and the page never explains that convention. Heavy hedging for a beginner: privileged capabilities (415), shells that refuse overwrites (476), `open(2)`/`unlink(2)` man-page links (391), unnamed "additional access rules" (415, 629, 808). Plus the repetition in Defect 7. |
| D7 Engagement | **3** | The tone is clear and respectful. But the analogies contradict each other: line 44 calls root "the very top, the ground floor"; root is "the building itself" at line 63 and "the ground floor" at line 145. On top of that, pwd is "which room" (93), home is a "workstation" (64), files are "drawers" (37), an absolute path is a "street address" (167), and permissions are "keys" (413). 0.3 uses a different building mapping (0.3 line 80). Repetition flattens the pace. |
| D8 Practitioner Depth (`[MEDIUM]`, calibrated for absolute beginners) | 4 | There are real decision guides: path choice (222–228), reading tool (272–276), command risk (493–503), and the checkpoint diagnosis method (547–562). Common mistakes include causes and fixes (585–594). That is the right depth for the audience. Not 5: these guides are not exercised by learner decisions. |
| **Total** | **27/40** | **Fails:** D2, D3, D5, D6 and D7 are below 4, and the total is below 33. |

## Lab scores (L1–L5)

Pass needs every dimension at least 4 **and** a total of at least 21/25.

| Dimension | Score | Justification |
|---|---|---|
| L1 Scenario-Based Design | **2** | "Small recipe project" (line 649) is context, not a problem. Tasks 1–4 and 7 hand over the exact commands. The one problem-based part (784–810) states its diagnoses in its own headings. |
| L2 Progressive Difficulty | **2** | Tasks 1–7 are all at the same copy level (two only add "predict the first character"). Then there is a jump to unaided diagnosis. There is no warm-up, core, integrate sequence. |
| L3 Understanding Over Memorization | **3** | There are predictions (734, 750) and an "explain why" success criterion (822). Diagnosis is asked for (786) but pre-answered by the headings. |
| L4 Hint & Feedback Quality | **3** | There is one concept-level hint (797), solution notes for each task, and some error-message guidance (708, 694). The hints are not tiered for symptom 3, and the task 1 note is wrong. |
| L5 Transfer Potential | **3** | The closing reflection names the general troubleshooting loop (812), and line 649 points ahead to manifests and logs. There is no open "now apply it to…" task. |
| **Total** | **13/25** | **Fails** every floor. |

## Outcome map

| Outcome | Teaching | Practice | Assessment | Gap |
|---|---|---|---|---|
| O1 Navigate absolute and relative paths; choose the safer form (line 20) | 163–228, 429–459, 547–549 | Task 7 (764–782), copy only. Symptom 1 (788), location given in the prompt. | Q1 (599), Q2 (605), Q4 (619) | The learner never writes or chooses a path themselves. |
| O2 Read with `cat`/`head`/`tail`; select by size and purpose (21) | 230–290 | Task 5 (726–748). All files are 1–3 lines; line 734 admits "the outputs alone do not show the difference". | Q6 (633), which repeats the body prompt at 263–268 | No size-based choice is ever practised. |
| O3 Interpret `ls -l` permissions; diagnose who can read, write or enter (22) | 364–427 | Task 6 (750–762) asks only for the first character. Symptom 3 (792) supplies the `ls -l` and `id` results. | Q5 (626), Q7 (640) | The "who" rule is untaught; write and enter are never practised (Defect 1). |
| O4 Find dotfiles; explain what the dot does and does not protect (23) | 330–362, 507 | Body example 333–346 (copy); setup check 656. Line 649 promises to "reveal a controlled dotfile", but no task does. | Q3 (612), which repeats 351–358 and 592 | There is no learner decision. |

Material outside the outcomes: `mkdir`, `touch` and `>` (292–328, 461–503, lab tasks 1, 3 and 4). These are 0.3 topics, apart from `>`. They are needed for the workspace, but they take up a disproportionate share of the page (Defect 7).

## Material defects

Each entry gives the defect class, all known occurrences, what goes wrong for the learner, and the smallest repair.

**1. Permission diagnosis depends on untaught rules (UNDER-EXPLANATION).**
- **Occurrences:**
  - `id` gets one sentence with no sample output (line 373).
  - The owner and group columns of `ls -l` are never labelled, and every sample shows identical values (`yourname yourname`, lines 122–124 and 369–370), so the learner cannot tell which column is which.
  - The rule that only the first matching class applies (owner, else group, else others) is taught nowhere in 364–427.
  - Question 5's answer (629) introduces "search permission", while the body says "traverse"/"enter", and mentions unnamed "additional access rules".
  - Symptom 3 (792, 808) and success criterion 827 rely on all of the above.
- **Learner impact:** a beginner cannot decide which permission group applies to them, so O3's "who" is unachievable. Question 5 becomes a guess, and symptom 3 is answered by the facts handed to them.
- **Smallest repair:** label the owner and group columns on one `ls -l` line. Show one sample `id` output with `groups=`. State the three-step rule (owner? use the owner bits; else in the group? use the group bits; else use the others bits) with one worked example. Replace "search permission" with "execute (enter) permission on each parent directory".

**2. The lab cannot be started directly, and body and lab depend on each other (ordering / scaffolding).**
- **Occurrences:**
  - Lab setup (line 653) requires the body examples at 303–307, 313, 319, 325, 333, 465, 473 and 479.
  - Task 3 (698) relies on `tiramisu.txt` from 479. Task 5 (731) needs that file. Task 7 (767) needs `desserts` from 465.
  - In the other direction, body lines 417–421, 433–456 and 551–568 use `appetizers/bruschetta.txt`, which only the lab creates.
- **Learner impact:** a reader who did not type along, or who jumps to the lab from the table of contents, must hunt for about eight scattered commands. Some worked examples cannot be run when they are read.
- **Smallest repair:** give the Setup one self-contained block that builds the full starting tree (workspace, `recipes/desserts/tiramisu.txt` with its content, `.practice-hidden`). Rewrite body references to the appetizer files so they use files that already exist at that point, or move those examples after the lab.

**3. Copy-first tasks with no learner decision (assessment / L1).**
- **Occurrences:**
  - Tasks 1–4 and 7 (664–775) give every command.
  - Task 1 even names the flag in its instruction (664).
  - Line 786 admits it.
  - No task requires choosing between an absolute and a relative path (O1), choosing a reader by file size (O2), predicting an access result (O3), or revealing the dotfile, despite the promise at line 649 (O4).
- **Learner impact:** the learner can complete the exercise without the decisions the outcomes promise. Success criteria 818–826 measure typing, not choosing.
- **Smallest repair:** turn at least three tasks into goal statements, with the commands moved into the closed solution notes:
  - From `recipes/desserts`, write the relative path that reads the bruschetta file, predict the result, then run it.
  - Pick `head`, `tail` or `cat` for a supplied multi-line file and justify the choice.
  - Predict whether a listing of a root-only directory will succeed, then run `ls -ld` on it. This is read-only and safe.
  - Reveal and inspect `.practice-hidden` and state what the dot does and does not protect.

**4. Quiz questions repeat decisions the body already answered (prediction/transfer clause 2; assessment).**
- **Occurrences:**
  - Q4 (619) uses the same path and the same question as body lines 205–220.
  - Q6 (633) repeats the body prompt at 263–268, plus 545 and 593.
  - Q7 (640) repeats the explanation at 427.
  - Q3 (612) repeats 351–358 and 592.
  - Q2 (605) repeats the table row at 226. Its answer also relies on "derive the path from the script's own location", which is never taught.
  - Q1 (599) partly repeats 72–77; only its point that the current directory does not change `~` is new.
  - Only Q5 asks for a new decision, and it depends on Defect 1.
- **Learner impact:** answering the quiz tests recognition of text just read, not transfer.
- **Smallest repair:** retire or change the duplicates. Change Q4 to a different starting directory or depth (for example `../../`). Change Q6 to a file-head case where `head` wins. Change Q7 to a case where the directory blocks entry. Keep any distinct content in place.

**5. The diagnostic challenge gives the answers away (prediction/transfer clause 3, if treated as cards; L1 and L3).**
- **Occurrences:**
  - Symptom headings state the diagnosis: "wrong starting point" (788), "file treated as a directory" (790), "access, not spelling" (792).
  - Symptom 1's prompt states the current directory. Symptom 3's prompt supplies the `ls -l` and `id` results.
  - One shared reveal covers all three (801–810).
- **Learner impact:** the "Three Failures, No Recipe" challenge needs no checkpoint reasoning, so the closing claim at 812 ("If you diagnosed all three…") is unearned.
- **Smallest repair:** use neutral symptom titles (Symptom 1/2/3 plus the observed error). Remove the facts the learner should gather themselves. Give each symptom its own closed reveal.

**6. Factual error in a solution note (correctness).**
- **Occurrence:** line 674 says "`recipes` should contain three category directories". In the sandbox, `ls recipes` printed `appetizers desserts italian main-courses`; `italian` comes from line 319.
- **Learner impact:** line 660 tells beginners that "Unexpected entries mean stop", so a learner who followed the page exactly is told their state is wrong.
- **Smallest repair:** "four category directories, including `italian` from the earlier `mkdir -p` example".

**7. Bloat: re-teaching another module and repeating itself (BLOAT).**
- **Occurrences:**
  - Lines 89–161 and 292–328 re-teach 0.3's navigation and creation material (0.3 lines 62–240). The prerequisite at line 12 already assumes those skills.
  - `tail -n 20 /var/log/syslog` appears at 29, 283, 540, 545 and 636.
  - Three overlapping command tables: 272, 493 and 574.
  - The concept table at 81 repeats the prose and table at 57–70.
  - "Hidden is not secret" appears at 351, 507 and 615.
  - The checkpoint method appears at 547–570 and again at 812.
  - Four don't-run `.kube` and `.ssh` blocks: 511–527.
- **Learner impact:** a 90–120 minute load for an absolute beginner, with the new material (permissions, choosing a reader, the meaning of the dot) diluted.
- **Smallest repair:**
  - Cut 89–161 to a short recap that references 0.3, keeping only `cd -` and the point that relative paths depend on the starting directory.
  - Delete the "Choosing a Command" table (572–581); the 272 and 493 tables already cover it.
  - Delete the duplicate syslog block (536–541) and the 511–527 blocks.
  - The learner keeps every explanation that an outcome needs.

**8. Contradictory core analogy (D7/D6).**
- **Occurrences:** line 44 "the very top, the ground floor"; line 63 "The building itself"; line 145 "Go to the ground floor"; several more metaphors at 37, 64, 93, 167 and 413; 0.3 line 80 uses a different mapping.
- **Learner impact:** the beginner's first picture of the root directory contradicts itself ("top" versus "ground floor") and conflicts with the previous module.
- **Smallest repair:** keep the tree language. Remove "the ground floor" from lines 44 and 145. Either align with 0.3's building mapping or drop the kitchen mapping for paths.

## Specific checks the brief asked about

- **Safe direct entry:** the workspace procedure is sound and self-contained. It uses a fresh `mkdir` with no `-p`, stops on error, picks an unused name on collision, and on the playground switches to an unprivileged user with `su - ubuntu` (lines 296–310). The lab is **not** directly enterable (Defect 2). A learner who has to rename the workspace (line 300) still sees `~/kubedojo-practice` in examples at 433, 440 and 456. That is only a minor substitution burden, since 433 and 440 are not run.
- **Dependency on prior examples:** Defect 2.
- **Copy-first tasks:** Defect 3.
- **A new decision in every quiz or practice prompt:** only Q5 (with Defect 1), the task 5 prediction, Q1 (partly) and Q2 (partly) ask for one. Q3, Q4, Q6 and Q7 do not (Defect 4). Symptoms 1–3 do not (Defect 5).
- **Access diagnosis depending on an untaught concept:** yes (Defect 1).

## Prediction and transfer review

| Field | Evidence |
|---|---|
| Reviewed revision and digest | `37a288dae038…` / blob `f2583a39…` / SHA-256 `37db6e4c…` |
| Card heading and opening line | There is no section labelled as prediction/transfer cards. "Diagnostic Challenge: Three Failures, No Recipe" (784) sits in the slot where cards go (after the tasks, before Success Criteria at 814) and is card-like. Its opening line (786) is a shared instruction but does not name the outcome it practises. |
| Card count and placement | **0 formal cards.** If the challenge is treated as cards, there are 3, correctly placed. The clauses below are judged both ways. |

| Clause | Result | Evidence |
|---|---|---|
| 1. Heading and outcome/task | Partial | The heading is descriptive (784). The opening sentence (786) does not name O1/O3. |
| 2. Distinct reasoning | **Fail** | Duplicates: 213↔Q4, 263↔Q6, 353↔Q3, 427↔Q7. Symptom 2 repeats the Common Mistakes row at 587. Defect 4. |
| 3. Order, feedback, disclosure | **Fail** for the challenge; mostly pass for in-body prompts | Challenge: answers in the titles and prompts, one combined reveal (Defect 5). In-body prompts at 72, 213, 263, 353 and 482 come before their closed reveals and explain why. Line 154 comes after the code block it asks about and is trivial (nit). All 22 `<details>` are closed in the source. **Rendered disclosure unknown.** |
| 4. Count and placement | Pass | Zero to three card-like items, placed after the tasks and before the success criteria. |
| 5. Transition and scope copy | Partial | The scope and safety lines at 278, 280, 509 and 533 are justified boundaries. The repair copy at 147 and 298 ("ends at `/`… will return you home") and the forward-reference disclaimers at 417, 443 and 551 exist only because of the ordering problem (Defect 2) and should go once it is fixed. |

## Source disclosures (recorded, not judged)

- A Sources section with 14 entries is present (833–848). Verifier reachability is unknown (`fetch_failed` 14/14).
- Concrete claims with no matching entry: the Killercoda playground and its existing `ubuntu` account (298), `head` defaulting to 10 lines (249, with no POSIX `head` entry), and `mkdir -p`/`touch` behaviour (no `mkdir` or `touch` entry). I checked the semantics of these against the sandbox run, not against the sources.
- There are no incident stories. The hypothetical scenarios (Q2, symptom 3 "Suppose") are framed as scenarios. The analogies have no stated limits and contradict each other (Defect 8).
- Source verdicts belong to the separate source gate.

## Minor issues (do not block on their own)

1. Line 753 / solution 760: `ls -l <dir>` prints a `total N` first line. When the learner is asked to "predict the first character", it is unexplained (observed in the sandbox).
2. Line 771 / solution 780: `cd -` prints the directory path, so the learner sees it twice. This is not mentioned (observed).
3. Line 203: "the shell's command-search rules" is unexplained for an absolute beginner.
4. Line 300: the symbolic-link definition comes in abruptly; 0.3 already teaches it.
5. Line 588: Tab completion is introduced in a row about a missing space.
6. The verifier reports `structure_order_correct: false` and no "Did You Know?" section. That section is optional where facts would not serve the outcomes, but the omission is not recorded as accepted.

## Strengths worth keeping in the repair

- The safety design of the owned workspace (296–310) and the warnings about the destructive `>` redirect (476–489).
- The checkpoint diagnosis method (547–562) and the distinction between "No such file" and "Permission denied" (519).
- The prediction reveals at 72–79 and 482–489, which explain why the answer holds.
- The `ls -d` explanation (427), which can be kept once Q7 is reworked.

## What this verdict does not cover

This is an editorial diagnosis of the exact bytes above. It is not acceptance. These gates remain open:
- the source and claim verdicts (verifier reachability unknown),
- practice of record on the target playground (my sandbox was a local throwaway home directory, not Killercoda),
- deployed rendering (unknown, not bound),
- lead acceptance.

The repaired revision needs an exact-revision re-review.

| Field | Value |
|---|---|
| Verdict | **NEEDS_CHANGES** |
| Head | `37a288dae0383d7a4a3a901d09e09c98e00b94ed` |
| Material findings | 8 |
| Module total | 27/40; D2, D3, D5, D6, D7 = 3 |
| Lab total | 13/25 |
````
