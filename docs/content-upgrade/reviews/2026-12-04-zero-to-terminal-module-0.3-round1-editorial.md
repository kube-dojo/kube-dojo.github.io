# Editorial review of Zero to Terminal 0.3

This was the first whole-page editorial call at page digest `sha256:c3e6fc2b07a5762d667757f4bad5f5690974f3c5b51a33ef2454d0b4dcc1de83`. The reviewer examined one complete module and its in-page exercise and returned **NEEDS_CHANGES**. The module scored **31/40**, with D6 at 3. The exercise scored **16/25**, with L1, L3, L4 and L5 at 3. Both score floors failed. The reviewer counted zero cards and reported all five prediction and transfer clauses.

## Provenance

- Reviewed head `f64b6664ac9626cd55f2e3717a9669dc74962ddf` and page `src/content/docs/prerequisites/zero-to-terminal/module-0.3-first-commands.md`.
- Author `gpt-6.2-sol`, family `openai`, task `turn-kd-23-ztt-sol`.
- Reviewer `claude-opus-5-5`, family `anthropic`, native Claude Code, effort high, read-only. The installed reviewer resolver selected this route.
- Review task `turn-kd-23-ztt-sol-03-ed1`, run nonce `5305a6f5f5c349a192ef79ecc3ba3060`, dispatcher status `done`, duration 216.841 seconds.
- SHA-256 of the verbatim reply is `ba2dd2fa52a07ff485fb730ef7b4e0d3229234e980c75cc3872a0830af0f0d32`. It matches the dispatcher's `result_sha256`.

## Disposition

The page needs revision before acceptance. The six proposed repairs are in the reply. The learner needs a way to check symbolic links wherever the safety instructions require that check. Keep the commands that can overwrite or remove files next to their specific safety checks. Expose the listing predictions and missing-path diagnosis before their answers, and give the last exercise tiered hints and a transfer task. The reviewer could inspect disclosures in the pinned source and reported deployed disclosure rendering as unverified. The deployed smoke receipt covers the title and next-module link.

## Verbatim reviewer reply

````text
I ran the walkthrough and exercise in a scratch directory and compared the outputs with the page. **Verdict: NEEDS_CHANGES.** Both floors fail, and material editorial defects remain.

```
Editorial review — Module 0.3: First Terminal Commands (#2278, #4098)
Reviewer: claude-opus-5-5 (Anthropic), Claude Code harness, read-only worktree
Author: gpt-6.2-sol (OpenAI). Cross-family, editorial only. This is not source
acceptance, lab execution of record, deployed smoke or lead acceptance.

BINDING
- git rev-parse HEAD: f64b6664ac9626cd55f2e3717a9669dc74962ddf
- sha256sum of the page: c3e6fc2b07a5762d667757f4bad5f5690974f3c5b51a33ef2454d0b4dcc1de83 (matches the pin)
- Page: src/content/docs/prerequisites/zero-to-terminal/module-0.3-first-commands.md, 757 lines
- Read: the page, docs/quality-rubric.md, docs/review-contract.md and the module-quality-reviewer skill.
  The skill is not at .agents/skills/ in this checkout. I read it at
  agents_extensions/shared/skills/module-quality-reviewer/SKILL.md.
- Time: date -u gives Fri Dec 4 19:07 UTC 2026

CHECKS I RAN
1. verify_module.py: passed=false, tier T3. Diagnostics only (#3744):
   - structure_order_correct=false: there is no "Did You Know" section.
     This is a legacy template check, not a defect.
   - sources_all_reachable=false: 12 of 12 fetches failed because this
     sandbox has no network. That is unknown, not evidence the sources are bad.
   - anti_leak=false: has_47 fired on the commit SHA "fe6f47c3…" in the URLs
     at L50 and L744. This is a false positive.
   - Outcome alignment reported all four outcomes covered.
2. Execution: I ran the walkthrough (L227–L406) and exercise Steps 1–8 under
   bash with GNU coreutils, using a scratch HOME. The observed output matches:
   - L298 menu-backup.txt menu.txt my-first-folder restaurant
   - L577 grill.txt oven.txt
   - L603 chopping-board.txt ice-cream.txt
   - L637 "touch: cannot touch 'storage/pantry/olive-oil.txt': No such file or directory"
   - L657 cooking-stations olive-oil.txt prep-area
   - L684 flour.txt olive-oil.txt sugar.txt, then kitchen/ shows only the two directories
   - L706 empty output (grep exit 1)
   I did not run anything on macOS or in the Killercoda lab. The lab claims at
   L43–L50 and L134 (lowercase "documents") belong to source acceptance and
   I did not judge them.
3. Rendered disclosures: the deployed URL could not be fetched (curl got a
   proxy 403 and WebFetch was refused). I could not inspect the deployed
   bytes bound to this digest. In the source, none of the 20 <details> blocks
   has an `open` attribute, so all are closed by default in source. Deployed
   rendering is UNVERIFIED.

MODULE SCORES (declared [MEDIUM])
D1 Outcomes 4: L26–L29 use measurable verbs at Bloom 3+ ("diagnose", "compare",
   "evaluating risk"), and each is taught. Not 5: outcome 4 ("inspect files")
   is practised only by `ls | grep` at L706.
D2 Scaffolding 4: L218 ("Navigation tells you where commands will act, but
   useful work begins…") links each section to the next. Worked examples come
   before the exercise. Not 5: the macOS track (L68–L78, L148) runs beside the
   Ubuntu lab with no adapted path for lab users.
D3 Active learning 4: there are in-body prompts at L122, L204, L329, L341 and
   L419, predictions at L574 and L594, a diagnostic at Step 7, and a 7-item
   scenario quiz. Prompt quality issues M3–M5 below keep it from 5.
D4 Real-world 4: L33 is a clearly labelled hypothetical. L375 (clear can wipe
   scrollback) and L369 (scope of --preserve-root) are concrete, bounded
   consequences. L443–L451 gives tradeoffs.
D5 Assessment 4: quiz items L469–L507 are scenarios with explained answers.
   Step 7 requires diagnosis. Not 5: Q5 (L493, "Which two commands restore
   your context?") is close to recall.
D6 Cognitive load 3 (FAIL): see M1 and M2. The stop conditions repeated across
   L234, L236, L245, L259, L307, L315, L323, L397, L512, L516, L526, L588, L614,
   L630, L637, L689 and L714 interrupt the worked examples. One of them is a
   check on an untaught concept, "a path is a symbolic link" (L236, L512, L689).
   That counts as BLOAT plus UNDER-EXPLANATION, and both block.
D7 Engagement 4: clear, respectful and precise, e.g. L82 "It answers 'Where am
   I?' before you create, copy, move, or delete anything." Not 5: it mixes
   analogies (building at L80, drawer at L96, kitchen at L429, assembly line at
   L385) and is heavily hedged.
D8 Practitioner depth (MEDIUM) 4: L443–L451 is a decision guide by problem type,
   L453–L464 lists anti-patterns with causes, and L359 gives a two-phase cleanup
   pattern with its rationale.
TOTAL 31/40. FAILS the floor (D6=3) and the total (needs 33, and at least one 5).

LAB SCORES (in-page Hands-On Exercise, L510–L738)
L1 Scenario 3: L512 sets the scene, but Steps 2, 3, 5 and 6 (L531–L619) are
   exact copy-paste blocks.
L2 Progression 4: warm-up (Steps 1–4), core (Steps 5–6), integration (Step 7:
   pwd/ls/cd/mv), then cleanup using a pipe (L706). There is no stretch task.
L3 Understanding 3: L574 asks the learner to predict files they created eight
   lines earlier. L637 states the diagnosis before L645 asks them to explain
   it. There is no "what would break if" question.
L4 Hints and feedback 3: Step 3's notes (L561) give targeted recovery. Step 7
   has a single full-solution reveal (L648–L685) and no tiered hints.
L5 Transfer 3: the core relative-path skill does transfer, but nothing on the
   page generalises it, asks a reflection question or sets a transfer
   challenge (L717–L738 is a checklist and cleanup).
TOTAL 16/25. FAILS the floor (four dimensions below 4) and the total (needs 21).

PREDICTION AND TRANSFER REVIEW
Reviewed revision: f64b6664…, page sha256 c3e6fc2b…
Card heading and opening line: none.
Card count: 0. There is no card section, so placement is not applicable.
Per-card evidence: none, because there are no cards.

In-body prompts:
- P1 L122/L128–L132: closed <details>. The prompt leaks the answer (M3).
- P2 L204/L210–L214: closed <details>. The answer was already given at L174
  and L198, so the prompt asks for nothing new.
- P3 L329/L331–L335: closed <details>. The prompt is underdetermined and the
  feedback does not commit to an answer (M5).
- P4 L341/L343–L347: closed <details>. Adequate.
- P5 L419/L421–L425: closed <details>. Adequate. The feedback introduces
  concurrency, which the prompt did not ask about (preference only).
- E1 L574–L577: inline reveal in the same paragraph, with no clear stop (M4).
- E2 L594–L604: the command block separates the prompt from the expected
  output. Acceptable.
- E3 L637 versus L645: the diagnosis is revealed before the task asks for it (M4).

Clause results:
1 Heading and outcome: N/A (zero cards). PASS.
2 Distinct reasoning: FINDING. The L329 prompt poses the same copy-or-move
  decision as Q2 (L475), with fewer conditions and an evasive answer. The L204
  answer is restated from L174 and L198.
3 Order, feedback and disclosure: FAIL.
  - L122 "paying attention to names that start with a dot" gives the answer
    before the reveal.
  - L574 "…pause and predict… The expected output confirms…" puts prompt and
    answer in one paragraph after the command, so the learner cannot stop first.
  - L637 "The relative path looks for `storage` inside `kitchen`" answers the
    "explain why" task at L645.
  - All <details> are closed in source. Deployed rendering is unverified.
4 Count and placement: PASS (zero cards; in-body prompts are suitable).
5 Transition and scope copy: FINDING (minor). L387 "the examples below show the
  connection before you work with more complex output" only describes what
  comes next. Cut L387. The learner loses nothing, because L385 already
  defines the pipe. The scope copy at L66, L182 and L429 informs applicability
  and should stay.

MATERIAL DEFECTS (actionable)
M1 [D6, under-explanation] L236, L512, L689 say "a path is a symbolic link" as a
   stop condition. Symbolic links are never taught and the learner is not shown
   how to detect one, so they cannot follow the instruction.
   Repair: delete the clause, or define it in one sentence with how `ls -l`
   shows it (a leading "l" and "->").
   Tradeoff: deleting relies on the plain-mkdir guarantee of a fresh workspace
   (L234). Defining adds a concept to an already dense page. I recommend
   deleting it.
M2 [D6, bloat/repetition] L259 "If `mkdir` reports that the name already
   exists, stop; do not reuse or remove…" repeats L234. The workspace-ownership
   caveat appears three times: L516, L526 "Those location checks alone do not
   establish ownership of an existing directory", and L714 "it does not
   establish that you created it or may delete it". This is abstract wording
   for a beginner and breaks up the worked steps.
   Repair: cut the second half of L259 and the last sentence of L526, and cut
   L714 or reduce it to one line. Merge the per-step generic "stop if"
   restatements into the single rule at L236.
   Keep the collision checks right before the commands that can overwrite:
   cp (L307), mv (L315, L323, L588), `>` (L397) and Step 6 (L614). The learner
   keeps every safety check that matters for an action. Only duplicates go.
M3 [Clause 3, D3] L122: "Think about what kinds of files a graphical file
   manager might hide… paying attention to names that start with a dot."
   Impact: the prediction is given away. The reveal at L131 also does not
   mention that `-la` keeps the `-l` long format.
   Repair: move the dot hint into the reveal. Add to the reveal that `-la`
   combines `-l` and `-a`.
M4 [Clause 3, L3] L574 shows the prediction and expected output together after
   the listing command. L637 states the cause that L645 asks the learner to
   explain.
   Repair: for L574, move the prediction before the code block at L568, and put
   the expected output after the run or in a closed <details>. For L637, keep
   only the observed-error check ("Expect an error such as `No such file or
   directory`"). Move "looks for `storage` inside `kitchen`" into the Step 7
   solution, where L659 already explains it.
M5 [Clause 2, D3] L329: "which approach would you choose… copying a sample file
   first or moving it immediately, and why?" The case does not say whether the
   original must remain. The reveal at L334 ("Choose based on whether the
   original should remain") does not answer.
   Repair (a): add a deciding condition, e.g. "the sample must remain the
   team's reference", and make the reveal state cp and explain why.
   Repair (b): retire P3, because Q2 (L475) already assesses this decision with
   full conditions.
M6 [Lab L1, L4, L5] L645 calls the task an "unguided diagnostic sequence" while
   listing every step. Step 7 has one full-solution reveal and nothing
   generalises the skill.
   Repair:
   (1) Restate Steps 2, 5 and 6 as goals (the target tree, or "relocate the ice
       cream to prep") and move the commands into Solution notes.
   (2) Give Step 7 tiered hints: concept (relative paths start at pwd), then
       component (kitchen and storage are siblings), then command (`..`).
       Delete the step list at L645.
   (3) After Step 7, add a reflection and transfer task. For example: "From
       restaurant/dining-room, predict the relative path to pantry/sugar.txt
       and verify it with ls. What would break if you ran Step 7's touch from
       restaurant/?"

NON-MATERIAL (preferences and notes)
- L204: a trivial prompt. Keep it or cut it.
- L424: the concurrency remark goes beyond what P5 asked.
- Mixed analogies (L80, L96, L385, L429).
- The `[MEDIUM]` marker does not fit the content (the frontmatter says lab
  difficulty "beginner"). Per the rubric this is a separate follow-up, not a
  rescore.
- Citation hygiene: the page has a Sources section (L740–L753) with 12 entries
  pinned to versions, including an exact-SHA lab verifier link. There are no
  war stories, and the only scenarios (L33, L512, L630) are labelled
  hypothetical. Whether the sources support the claims was not judged here.
- Safety: the destructive examples are bounded. `rm -rf /` is shown in a
  non-runnable text block (L371–L373) with an accurate preserve-root caveat,
  and cleanup is scoped to a workspace the learner created.
- Expected outputs: every Linux output I ran matches its setup. The macOS
  samples are labelled as shape examples (L102, L114).

WHAT RAISES THE FAILING SCORES
- D6 3→4: fix M1 and M2.
- Total ≥33: needs D6=4 plus at least one 5. The most direct route is D3→5:
  fix M3–M5, and make Step 7 a genuine try-before-solution task (M6 part 2).
- Lab, each dimension ≥4 and total ≥21:
  - L1→4 via M6 part 1
  - L3→4 via M4 plus the "what would break" question
  - L4→4 via M6 part 2
  - L5→4 via M6 part 3
  That gives about 20–21; one more 5 (for example L2 with the stretch task)
  secures the total.

DISPOSITION: REVISE. The core teaching is accurate and the runnable outputs are
correct. The defects are local: repetition, prompt leaks, and transfer missing
from the exercise. An expansion is not needed.

VERDICT: NEEDS_CHANGES
{"verdict":"NEEDS_CHANGES","head":"f64b6664ac9626cd55f2e3717a9669dc74962ddf","findings":[
{"id":"M1","severity":"material","path":"src/content/docs/prerequisites/zero-to-terminal/module-0.3-first-commands.md","line":236,"quote":"a path is a symbolic link","why":"untaught, undetectable stop condition (also L512, L689)","fix":"delete clause or define with ls -l detection"},
{"id":"M2","severity":"material","path":"src/content/docs/prerequisites/zero-to-terminal/module-0.3-first-commands.md","line":259,"quote":"If `mkdir` reports that the name already exists, stop","why":"repeats L234; ownership caveat triplicated L516/L526/L714","fix":"cut duplicates, keep per-overwrite checks"},
{"id":"M3","severity":"material","path":"src/content/docs/prerequisites/zero-to-terminal/module-0.3-first-commands.md","line":122,"quote":"paying attention to names that start with a dot","why":"prompt leaks answer","fix":"move hint into reveal; note -la = -l + -a"},
{"id":"M4","severity":"material","path":"src/content/docs/prerequisites/zero-to-terminal/module-0.3-first-commands.md","line":637,"quote":"The relative path looks for `storage` inside `kitchen`","why":"answers L645 explain task; L574 inline reveal without stop","fix":"move cause into solution; predict before L568 block"},
{"id":"M5","severity":"material","path":"src/content/docs/prerequisites/zero-to-terminal/module-0.3-first-commands.md","line":329,"quote":"copying a sample file first or moving it immediately, and why?","why":"underdetermined; reveal L334 non-committal; duplicates Q2","fix":"add deciding condition and committed feedback, or retire"},
{"id":"M6","severity":"material","path":"src/content/docs/prerequisites/zero-to-terminal/module-0.3-first-commands.md","line":645,"quote":"Work through this unguided diagnostic sequence","why":"prescriptive steps, single full-solution reveal, no transfer; lab floors fail","fix":"goal-stated steps, tiered hints, reflection/transfer task"}]}

Residual gaps (owner: lead for this stream):
- Deployed-page disclosure check: network blocked here.
- Source acceptance of the lab claims at L43–L50 and L134.
- Running the steps in macOS and Killercoda.
```
````
