**NEEDS_CHANGES** · disposition: **revise**

## Review identity and checks performed

- **Page:** `src/content/docs/prerequisites/zero-to-terminal/module-0.2-what-is-a-terminal.md` (671 lines)
- **Revision inspected:** `1e5a866a58a1b14752b06512ebb35ff2d074d098`, the isolated evidence branch HEAD. `git rev-parse` returns the same page blob `e50c86ffbfbf5ef6c6197ad8d88efd2bb896316a` at this revision and at main `4d98e9d40477ec445b5b608dfba8e6bc4c96b08f`, so the bytes are identical.
- **Page SHA-256 I computed:** `2e367f8357bd5de060577045a96650751f3bba9f332079e5eb8634456ade2bf7`. It matches the expected digest.
- **Author:** OpenAI family, `gpt-6.2-sol`. **Reviewer:** Anthropic family, `claude-opus-5-5`. The reviewer is from a different family; this is the editorial verdict only.
- **What I did:** a full line-by-line read, plus `docs/quality-rubric.md`, `docs/review-contract.md`, the `module-quality-reviewer` skill and `agents_extensions/claude/rules/module-quality.md`. I checked sibling modules 0.1 and 0.3 for overlap and how the scope hands off between pages.
- **Verifier:** `scripts/quality/verify_module.py` reported `passed: false` for one reason only: `sources_all_reachable: false`. All 26 links returned `fetch_failed` from the review environment. That means their status is **unknown**, not that the links are wrong. Every other gate was true, including structure, outcomes alignment, anti-fabrication and no source H1. The working tree was unchanged before and after the run.
- **What I did not do:** run any lesson command or the installer preview, render the page, or check that the sources support the claims. Source entailment, lab execution, deployment smoke, PR approval and lead acceptance are separate gates and remain open. Statements below about how Windows behaves come from reviewer knowledge, not from running anything, and are marked that way.

## Outcomes mapped to teaching, practice and assessment

| Outcome | Teaching | Practice | Assessment |
|---|---|---|---|
| O1 Compare GUI and terminal, choose the better tool | 35–60, 71–81, 360–382 | prompts 62–69 and 373–380 | Q5 437–442, Q6 444–449 |
| O2 Open a terminal, diagnose the prompt | 85–132 | Task 1 477–484; scenario 211–218; Transcripts A and C | Q3 423–428, Q8 458–462 |
| O3 Run echo/date/whoami/hostname and interpret the output | 136–224, 288–306 | Tasks 2–5 486–577 | Q3, Q4 430–435; criteria 633–636 |
| O4 Debug copied prompts, typos, unclosed quotes, long-running commands | 124–132, 276–286, 310–338, 392–403 | Task 6 579–591; Task 7 594–625 | Q1, Q2, Q7, Q8 |

Gaps:
- Typos (O4) are taught at 324–328 and 398 but have no item of their own in practice or assessment. Transcript C shares the `command not found` mechanism, so this is a repair opportunity (Finding 3), not a separate blocker.
- O1 has practice items, but its feedback never actually makes the choice (Finding 6).
- The PowerShell route, which is the real Windows path because line 89 defers WSL, is incomplete (Finding 1).

## Module scores (rated as `[MEDIUM]`)

| Dim | Score | Rationale |
|---|---|---|
| D1 Outcomes | 4 | Measurable action verbs at Bloom's level 3–4 (20–23), all delivered; typo debugging has thin practice |
| D2 Scaffolding | **3** | The core terms come after their first use (Finding 4). The page never refers back to Module 0.1. Kubernetes asides break the flow (55, 258, 332) |
| D3 Active learning | 4 | Four in-body prompts with reveals (62, 140, 211, 373) and the predict-run-compare loop (342). The recovery section (310–338) has no prompt. The echo prompt at 140 gives its own answer away |
| D4 Real-world | 4 | Labelled hypothetical (29), practice vs production tabs (209), dashboard then logs (382), Q4 and Q5 consequences; examples stay generic |
| D5 Assessment | 4 | Eight scenario questions cover all four outcomes, and Task 7 requires diagnosis. Q8 is partly recall, and the O1 feedback hedges |
| D6 Cognitive load | **3** | Dense Windows and PowerShell paragraphs (87, 122, 316), repeated activities and text (Findings 2, 3, 5) |
| D7 Engagement | **3** | The tone is clear and respectful, but heavy hedging and documentation hand-offs flatten it (Findings 6, 7) |
| D8 Practitioner depth (MEDIUM) | 4 | Patterns (344–349), anti-patterns (353–358) and a decision table (364–371) all give reasons; the anti-patterns are generic |

**Total: 29/40.** D2, D6 and D7 fail the floor of 4, the total is below 33, and no dimension reaches 5. **FAIL.**

## Lab scores (in-page exercise, choose-one-platform setup at 473)

| Dim | Score | Rationale |
|---|---|---|
| L1 Scenario design | **3** | The objective (469) has no problem to solve. Tasks 2–6 hand over exact commands to copy (Finding 2). Only Task 7 is "what to achieve, not how" |
| L2 Progression | 4 | Warm-up (1–2), core (3–5), recovery (6), unguided integration (7). There is no optional stretch |
| L3 Understanding | 4 | Asks the learner to explain the prompt (477), explain output differences (634) and diagnose state (594). No "what would break if" item |
| L4 Hints and feedback | **3** | Each task has one guidance reveal, not tiered. The PowerShell feedback is missing or wrong (Finding 1). The Task 7 answer key gives the state but not the evidence (Finding 8) |
| L5 Transfer | **3** | No generalization statement and no reflection question at the end of the lab (Finding 8) |

**Total: 17/25.** L1, L4 and L5 fail the floor of 4, and the total is below 21. **FAIL.**

## Material findings

**1. The PowerShell branch of the choose-one-platform lab is incomplete and contradicts itself.** Lines 473, 482, 488, 534, 541–547, 581, 87, 175–181, 433.

- **Quotes:** Setup promises "PowerShell has its own branch using `Get-Date`, `Write-Output`, and the `$()` subexpression form" (473). Line 87 says "for a predictable PowerShell path in this module, use the native `Get-Date` and `Write-Output` examples".
- **Census:**
  - Tasks 2, 4 and 6 have only `bash` blocks (488, 534, 581). For a PowerShell learner, Tasks 2 and 6 then depend on the `echo` alias, which the page itself warns against (357, 403).
  - The Task 1 guidance (482) mentions only `%` and `$`, not the `PS C:\…>` prompt taught at 122.
  - The expected outputs `yourname` and `your-mac.local` (541–547) do not match Windows. Reviewer knowledge, not executed: `whoami` prints `computer\user` there.
  - The date example at 175–178 is Unix-only. Lines 181 and 433 say to record the timezone, which the default `Get-Date` display does not show (reviewer knowledge, not executed).
- **Impact:** Line 89 defers installing WSL, so a Windows learner on PowerShell has no branch for three of the seven tasks. They get contradictory advice about aliases and expected output that won't match their screen.
- **Smallest repair:** Add the PowerShell lines (`Write-Output`) to Tasks 2 and 6. Add Windows-form example outputs and the PowerShell prompt to the Task 1 and Task 4 guidance. Label the Unix-only outputs as Unix-only. Say how to show the timezone in PowerShell, or drop that instruction for PowerShell.
- **Fails:** L4, D6.

**2. The lab re-runs the body's commands with the same outputs, as copy-paste steps.**

- **Census:**
  - 142–155 repeated at 486–503 (echo, same output at 152 and 495)
  - 161–178 repeated at 505–523 (same date line at 178 and 522)
  - 185–207 repeated at 532–547 (same outputs at 192/542 and 206/546)
  - 290–300 repeated at 558–570
  - 278–286 repeated at 579–585
- **Impact:** The body already tells the learner to run each command (138, 159). The lab repeats the same activity with nothing new to decide. This is BLOAT and is why L1 scores 3.
- **Smallest repair:** Keep the body as worked, shown examples. Turn Tasks 2–5 into goal statements with a prediction first, for example "find out and record which account and machine this shell belongs to", or vary the arguments. Keep Task 7.
- **Fails:** L1, D6.

**3. The same decisions are posed again under equivalent conditions.**

- **Census:**
  - Unclosed quote: 276–286, 400, Q2 416–421, Q8 458–462, Task 6 579–591, Transcript A 596–601
  - Endless output: 401, Q1 409–414, Transcript B 603–610
  - Copied `$`: 130, 355, 396, Q7 451–455, 501, Transcript C 612–618
  - Repeated uniform change: prompt 62–69 and Q5 437–442, with the same "save, review, rerun, check first" reasoning
- **Impact:** Assessment items repeat the practice instead of testing transfer, which is BLOAT. Meanwhile typos, part of O4, get no item of their own.
- **Smallest repair:** Keep the transcripts, since they practise reading real evidence. Retarget Q7 to a typo (`echoo` or `Echo`), retarget Q1 or Q2 to a condition the page hasn't already posed, and vary Q5 or retire it.
- **Fails:** D6, and the D5 coverage gap for typos.

**4. Key terms are used before they are explained, in the wrong order.**

- **Quote:** "It means the shell is ready" (49). The terminal/shell/prompt definitions only arrive at 104.
- **Census:**
  - "shell" at 21–22, 49, 71, 75 and 85–87, before line 104
  - "continuation" and "unfinished input" at 122, before 132 and 276
  - `$(date)` and "subexpression syntax" at 87, before 288–302
  - At 87, "Profiles can define aliases or functions" uses "profile" in a second sense (PowerShell profile) right after the Windows Terminal profile in the same paragraph; "functions" and "host" are never defined
  - "cmdlet" at 173, never defined
  - "foreground process" at 401, never defined
  - "context, namespace … cluster" at 332, never defined
- **Impact:** A learner with no prerequisites (line 12) meets the page's own title concept and several syntax terms before they are taught. This is UNDER-EXPLANATION.
- **Smallest repair:**
  - Move the three-term definition at 104 to before 43.
  - Cut line 87 down to the opening steps plus one sentence on choosing a shell.
  - Move the PowerShell continuation detail from 122 into the quoting section at 276–286.
  - Define or remove the leftover terms.
  - Refer back to Module 0.1.
- **Fails:** D2, D6.

**5. Padding, repeated text and empty transition copy (prediction clause 5).**

- **Census:**
  - 31–33 restate the outcomes list (18–23).
  - 71 restates the reveal at 67.
  - "You will learn the commands needed … later" (81) repeats the warning at 73–75 and only disclaims what comes later.
  - 89–93: the WSL installer preview serves no outcome on this page, sits in a copyable `powershell` block, and Module 0.3 (lines 39–41) already handles Windows setup.
  - 308 is filler.
  - 332 is an off-topic Kubernetes aside.
  - 362 restates 51 and the table at 57–60.
  - Did You Know item 1 (386, punch cards) and the release chronology in item 3 (390) do not serve any outcome.
- **What the learner keeps:** the table at 57–60, the reveal at 67, the safety callout at 73–75, the boundary at 322, the VT100 item (388), and the terminal-vs-shell sentence at the end of 390.
- **Smallest repair:** Delete these passages.
- **Fails:** D6, D7.

**6. The O1 feedback never makes the choice it asks for.**

- **Quotes:** Line 378 answers "Which approach would you choose here and why" with "A GUI may help with initial exploration. Where commands suit the task, include exact commands…". The reveal at 67 also never names a choice.
- **Impact:** The learner can't check their decision against the feedback, which undermines the outcome verb "choose" (20).
- **Smallest repair:** In each reveal, state the choice and the condition in the scenario that decides it. The table at 364–371 already does this.
- **Fails:** D7, and it weakens D3 and D5.

**7. Heavy hedging and hand-offs to documentation the page never teaches how to use.**

- **Census:**
  - "use the command's documentation" (134); also 260, 308, 330, 399 "check your shell's documentation", 412 "consult the program's help". The page never demonstrates `--help` or `Get-Help`.
  - Layered caveats at 138, 216, 316 and 351.
- **Impact:** Beginners are told to do things they haven't been taught, and the prose loses authority. This is the rubric's "refer to documentation" anti-pattern.
- **Smallest repair:** Either demonstrate one concrete help check once and refer back to it, or delete the hand-offs where they aren't needed.
- **Fails:** D7.

**8. The Task 7 answer key and the lab ending are thin.**

- **Quote:** "Transcript B shows continuing output without a returned prompt; try Ctrl+C once" (623). One shared reveal covers all three cases.
- **Impact:** The key doesn't explain how the evidence leads to the state:
  - Transcript A: `dquote>` names the open double quote.
  - Transcript B: no new prompt after line 3 means the command is still running.
  - Transcript C: the error names `$` as the command word.
  
  There is also no reflection or transfer item at the end of the lab.
- **Smallest repair:** Add one evidence-to-state sentence per transcript, and add one closing transfer question, for example about an unfamiliar remote session.
- **Fails:** L4, L5.

## Optional nits (not blocking)

- The echo prompt at 140 gives its own answer. Asking whether the quotes will appear would be a real inference.
- Line 250 calls the argument `"Hello"`, quotes included, and then says the quotes are removed.
- Line 274: `echo` prints `Hello World` and `"Hello World"` identically, so say that the difference matters later.
- The `>` at 283 is the Bash marker; macOS zsh shows `dquote>`. Label it.
- The composed command (293, 299, 562) shows no example output.
- The `<summary>` labels are generic ("Solution guidance", "Check your prediction").
- Tier label: the banner marks the page `[MEDIUM]` but says "absolute beginners" (8). The rubric maps beginner content to `[QUICK]`, and re-tiering is a separate follow-up. I scored it as `[MEDIUM]` as the brief asked.

## Prediction and transfer review

| Field | Evidence |
|---|---|
| Reviewed revision and digest | `1e5a866a…d098` (same blob as main `4d98e9d4…4f08f`); `2e367f83…bf7` |
| Card heading and opening line | None |
| Card count and placement | **0 cards.** Task 7 (594–625) is a three-case exercise task sitting in the card slot, before Success Criteria (627). If it were reclassified as cards, it would fail clause 1 (no dedicated heading or opening outcome line) and clause 3 (one shared `<details>` for three cases) |
| In-body prompts | 4 with reveals: 62 (reveal 64–69), 140 (reveal 146–155), 211 (reveal 213–218), 373 (reveal 375–380). 2 instruction-only: 222 and 342 |
| Other disclosures | 8 quiz items and 7 lab reveals; 19 `<details>` in total |

| Clause | Result | Evidence |
|---|---|---|
| 1. Heading and outcome | N/A, zero cards | — |
| 2. Distinct reasoning | Applied to equivalent decisions elsewhere: **duplicates found** | Finding 3 census |
| 3. Order, feedback, disclosure | Order passes for all 4 body prompts and Task 7; **feedback fails** at 67 and 378 (Finding 6) and 623 (Finding 8) | Prompts come before their reveals |
| 4. Count and placement | Pass: 0 cards, within the 0–4 limit | — |
| 5. Transition and scope copy | **Fail** at 81, 308, 332. Lines 89, 252, 288, 322 and 556 are kept as genuine boundaries | Finding 5 |

**Disclosures:** a source check shows all 19 `<details>` elements without an `open` attribute. I did not render the page, and there is no build output in the worktree, so how they behave on the rendered page is unverified and belongs to the deployment smoke check.

## Strengths

- The safety framing is sound: the do-not-run loop is in a `text` block (73–79), the transcript is labelled as simulated and uses a documentation-range address (603–607), and the "confirm the session" habit is well taught (209–218).
- The scenario-based quiz covers all four outcomes.
- Task 7 is a genuine unguided diagnosis exercise.
- The example weekday is consistent: 2026-03-23 is a Monday (`date -u -d 2026-03-23 +%a`).

## Repair path and remaining gates

Findings 1–8 all fit a single revision pass with no new scope.
- **Lab floors:** Findings 1 and 2 fix L1 and L4, and Finding 8 fixes L4 and L5.
- **Module floors:** Findings 4 and 5 fix D2 and D6, and Findings 6 and 7 fix D7.

Still open, owned by the lead and not done here: source entailment, lab execution receipt, deployment smoke including the rendered disclosures, PR review of record, and lead acceptance.