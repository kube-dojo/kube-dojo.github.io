# Daily Dojo pack specification

Status: binding for every pack written after this note lands (#2278, #4143). Written 2026-12-06.
Implementation of the registry, hub and test changes named here belongs to the pack-building task, not to this note.

A Daily Dojo pack is short daily practice for one **accepted** lesson. Each unit teaches one idea from that lesson,
shows it once, and asks the learner a question about it. A pack never teaches anything the lesson does not teach,
and it is not a summary of the lesson. Rules have IDs so a reviewer can cite them per unit or per check.

**Source records (compact `v2` and legacy `v1`).** Where this specification cites a **claim map** or a
**`SUPPORTED` claim ID** (P1, §4 checklist, S1–S4, G5, §8): for a lesson accepted with a **compact `v2`**
source record (`kubedojo.source_acceptance.v2` in `docs/content-upgrade/page-reviews.json`), the equivalent
is the exact accepted lesson revision (`page_digest`), its corresponding lesson section heading, and the
qualifying official source URL(s) in `source_acceptance.sources`, confirmed by independent reading of every
question and explanation. For a lesson accepted with a **legacy `v1`** seeded record
(`kubedojo.source_acceptance.v1`), the existing citation-seed and `SUPPORTED` verdict rules stay in force
unchanged. The official-source bar (S4) is never relaxed for either route.

## 1. Learner voice

| ID | Rule |
|---|---|
| V1 | Write to the learner in the second person ("you"). The reader is a person learning, not a worker carrying out a task. |
| V2 | Each unit's `idea` teaches **one** idea and says why it matters to the learner **before** any question. |
| V3 | No instructions to an operator or agent: no "record", "note down", "keep X with the result", "so you can explain later", "use N for the entry". Imperatives are allowed only for things a learner does to learn ("look at", "compare", "try"). |
| V4 | No meta-commentary about evidence, sources, claims, reviews, verification or the pack itself in learner-visible text. |
| V5 | The worked example's `takeaway` states what the example **shows**, in one or two sentences. It does not tell the learner what to write down. |

Before and after, from the withdrawn `ztt-module-0.1` pack. Claim IDs refer to the accepted ZTT 0.1 verdict set
(page `sha256:0f2a87e4…`). Each cited claim is SUPPORTED, and its recorded source qualifies under S4 (NIST
glossary, Linux man pages). The correct option is in bold.

| Rule | Before (counter-example) | After |
|---|---|---|
| V3, V5 (worked example of unit 1) | Example: "Installed RAM: 8 GiB / Filesystem: 200 GiB capacity, 50 GiB available". Takeaway: "Use 8 GiB for the RAM entry. Use 200 GiB and 50 GiB for the file storage entry. Record both capacity and available space so you can explain each number later." | Example: "10:00 You save report.txt and the save finishes / 10:05 You type a new paragraph / 10:06 The power goes out". Takeaway: "The 10:00 version was already on storage, so it should normally still be there after the restart, but the new paragraph was only in RAM, which needs power to keep its contents." (Z020, Z040, Z135) |
| L1, L3, Q2, Q3 (check of unit 3) | "The root filesystem has free space, but the project is on another mounted filesystem. Where should you look first?" Two options. (The lesson never teaches mounts.) | "Saving a file fails, and an update will not install either. What should you check first?" "How much RAM your open apps are using." (Common Mistake: confusing RAM and storage; contradicted by Z139) / **"How much free storage space is left."** (Z118, Z183) / "How busy the CPU is while you save." (contradicted by Z139: a full disk breaks saves even with a fast CPU and enough RAM) |

## 2. Level fit

Before writing, the writer builds the pack's **term list** and keeps every unit inside it.

| ID | Rule |
|---|---|
| L1 | Read the audience from the lesson: its track and position in the sidebar, `Prerequisites`, `Complexity`, and its learning outcomes. A Zero to Terminal lesson with `Prerequisites: None` is written for someone who has never used a terminal. |
| L2 | The term list is every term the lesson **defines** in its core sections, plus terms defined by the lessons named in `Prerequisites` and by earlier lessons in the same track. A term that the lesson only mentions, or explains only in an `Optional preview` section, is not on the list. |
| L3 | A term that is not on the list does not appear in any idea, example, stem, option or explanation. Example: ZTT 0.1 mentions the Kubernetes control plane but never teaches it, so a ZTT 0.1 unit may not ask about it. |
| L4 | Commands, outputs and file names in worked examples are ones the lesson itself shows or are trivially derived from them (same command, the learner's own values). |
| L5 | Every unit maps to one of the lesson's stated outcomes. A unit that serves no outcome is cut. |
| L6 | Units are ordered as the lesson orders their sections. A later unit may build on an earlier one, never the reverse. |

## 3. Unit shape

### Coverage and pack size

The [decision on #4880](https://github.com/kube-dojo/kube-dojo.github.io/issues/4880#issuecomment-7992675350)
adopted the [coverage rules](coverage-review-2026-12.md#proposed-size-rule).

| ID | Rule |
|---|---|
| C1 | **Coverage sets the size.** List every outcome and core idea first. Rate each as **must be remembered**, **better in the lab** or **fine to leave in the lesson**. Every outcome and every must-remember idea must be needed to answer at least one pack question. There is no minimum unit count. |
| C2 | **An idea must be remembered** if it serves a stated outcome, is durable and taught here, and forgetting it would lead to a wrong decision, misread evidence or lost work without an immediate, clear error. A command or YAML shape a certification exam expects from memory also counts. |
| C3 | **One idea per unit, two to four questions in one variant group.** The first pass asks the original and reviews rotate through the group (R6). For a choice, make each side correct at least once. Add an unasked idea to an existing unit only if it is another side of the same decision (Q9). Otherwise give it its own unit. Instead of adding a fifth question, replace one whose answer repeats. |
| C4 | **Match the question to how the learner will use the idea.** See the question kinds below. |
| C5 | **Plan short sessions.** Budget for due reviews first, then new units that fit. Leave the rest for the next day. At the stated times, a five-minute session holds at most one new unit and a longer session can hold several. Spread a larger pack over more days. |
| C6 | **Over 12 units, check whether any idea was rated too high.** If more than 12 units are still needed, mark the lesson for splitting and ship 12 (subject to G6). Select units in priority order — outcomes without a question, mistakes that lose work or silently mislead, exam tasks, then the rest. List omitted ideas as “waiting for the split” in both the pack PR and its issue. The CTO decides how to split the lesson. |
| C7 | **One home per idea per track.** The lesson that first teaches the idea in that track owns it. Practice in another track cannot count towards coverage. |
| C8 | **Include the rated list in the pack PR.** The reviewer checks the ratings against the lesson and the questions against the list. |

**G6 takes precedence over C6** until a separate decision changes the inline counts. Keep gaps visible
in the rated list. The [December CKA audit](coverage-2026-12/cka.md) found these gaps in the two fixed packs.

- **CKA 2.1 keeps 8 units.** It lacked 15 units and questions on five ideas in existing units.
- **CKA 2.6 keeps 6 units.** It lacked 9 units and questions on two ideas in existing units.

**C5 is a planning rule.** The player uses the same five-minute budget for every track. Plan for five minutes
a day in Fundamentals. The approved 20 minutes a day for exam tracks is a target that requires a player change.

### Question kinds (C4)

| Task | Hands-on (CKA, CKAD, CKS) | Multiple-choice (KCNA, KCSA) |
|---|---|---|
| Choose or complete a command | Main | Sometimes |
| Find a wrong or missing YAML line | Main | Sometimes |
| Interpret command output or a log line | Main | Useful |
| Choose the next check from a symptom | Main | Useful |
| Choose between completed orders of steps or lines | Useful | Rarely |
| Predict what happens next | Useful | Main |
| Choose a design for a case | Useful | Main |
| Tell two concepts apart | Rarely | Main |

In each hands-on exam pack, **at least half of all questions** must use the first four kinds combined.
Focus on which command or field to use and where it goes. Leave rare flags to the documentation.
All eight tasks use choice items in the current player. Writing manifests and working in a cluster belong in the lab.

### Pack and unit fields

Pack and unit fields are defined in `src/data/daily/types.ts`. The claim map lives in the pack PR body (§5)
to keep review metadata out of the learner-facing data (V4).

| Field | Rule |
|---|---|
| `id` | Pack id keeps the old id (`ztt-module-0.1`) so old links keep working. Unit ids are new for every rebuilt unit (for example `ztt-0-1-r2-ram-vs-storage`). A retired unit id is never reused: saved progress is keyed by unit id, and reuse would mark a learner as having done practice they never saw. |
| `title` | Names the idea in plain words the learner already knows (L3). |
| `idea` | One idea (V2), at the lesson's level (§2). 60 to 150 words is typical. |
| `workedExample` | One concrete example of the idea; `language: 'text'` unless the lesson shows the command or file. `takeaway` follows V5. |
| `checks` | 2 to 4 items per unit and at least 2 items per group (C3, Q9). Each variant uses `variantOf` to name the original item in the same unit. The build rejects chains. Packs awaiting the DD-5 backfill are temporarily exempt from the minimums. A choice item can include a plain-text `code` block shown with its stem (P1). |
| `parentAnchor` / `parentSectionTitle` | The heading of the section that **teaches** the unit's idea and correct answer (S5). |
| `labId` / `labUrl` | The lesson's hands-on exercise heading. |
| `sources` | §5, rule S4. |
| Length | The first pass has 120 to 450 words, as counted by `countUnitWords`. It includes the title, idea, worked example, and first item of each group. Each item has at most 200 words, including code, options, and explanations. `estimatedMinutes` is 3 to 5 and `reviewMinutes` is 1 to 2. |

## 4. Quiz rules

| ID | Rule |
|---|---|
| Q1 | The correct option **directly answers the stem**. If the stem asks "what does X tell you", the answer states what X tells you. |
| Q2 | A choice item has **exactly three options** with one correct answer and two distractors. A fourth option is allowed only when a fourth distinct misconception from Q3's sources exists. Two-option choices are not allowed. Three plausible options measure as well as more (Rodriguez, 2005, *Educational Measurement: Issues and Practice* 24(2)). |
| Q3 | Each distractor is a real misconception: taken from the lesson's Common Mistakes table, a wrong path its quiz or "Pause and predict" blocks discuss, or a claim the lesson explicitly contradicts. Name the source in the PR claim map. Joke options and options that are wrong because of grammar or scope are not allowed. |
| Q4 | Every option is something a learner at this level could believe (L3 applies to options). |
| Q5 | Options have similar length (no option more than about 1.5 times the length of another), the same grammatical form, and no "all/none of the above". Absolute words (only, any, always, never) do not appear in distractors unless the correct option uses them too. The correct option is not always the longest one. Options never refer to each other or to a position ("both of the above", "the first option"), because the player shuffles them (§10, R3). An item keeps its authored order only with `fixedOrder` set to a written reason (for example, lines of a file that must stay in file order); the build fails on an empty reason. The stem does not name the answer or rule out a distractor (a stem that says "disk full" answers a storage question), and every distractor responds to the stem's situation. |
| Q6 | Every option's `explanation` teaches. The correct option says why it is right. A distractor's explanation names the misconception and what is actually true. "Incorrect." or a restated label is not an explanation. |
| Q7 | The unit's `idea` and worked example alone are enough to answer the check. No check needs a fact the unit has not taught. |
| Q7a | Each stem is self-contained, because reviews hide the idea: it restates its situation and never refers to the example, to "above", or to another item ("that cluster"). Q7 stays as an authoring rule. Enforcement: `tests/daily-state.test.ts` flags the back-references a pattern can find; the writer and the reviewer read every stem with the idea and example hidden, because only a reading catches a stem that leans on a fact only the idea or example states (#4424). |
| Q8 | The stem is a situation the learner might meet (apply, predict, diagnose), not a recall of a definition, where the lesson's outcome allows it. |
| Q9 | A variant (`variantOf`) tests **the same decision in a different situation**. A different premise taught in the unit may make the other side correct (C3, Q7). A paraphrase, a renamed entity or reordered options does not qualify. A different decision needs its own unit. |
| P1 | Code and outputs come from the lesson or, for legacy `v1` seeded records, from claims with a `SUPPORTED` verdict (S3, L4). |

**Reviewer checklist, applied to every check.** Any "no" fails the check.

- [ ] Does the correct option answer the exact question in the stem? (Q1)
- [ ] Does the choice item have three options (or four with a named fourth misconception)? (Q2)
- [ ] Can you name the Common Mistake, quiz wrong path or contradicted claim behind each distractor? (Q3)
- [ ] Would a learner who skipped the unit find each distractor tempting? (Q3, Q4)
- [ ] Are all terms in the stem and options on the pack's term list? (L3, Q4)
- [ ] Could you spot the answer from length, form, absolute wording or a word in the stem alone? Must be no. Does any option refer to another option or to a position? Must be no. Is any `fixedOrder` justified by its stated reason? Does every distractor respond to the stem's situation? (Q5)
- [ ] Does each explanation teach something, including why the distractor is wrong? (Q6)
- [ ] Does the unit's idea teach what is needed to answer? (Q7)
- [ ] With the idea and example hidden, does the stem still state every fact its answer and distractors depend on, with no reference to the example, "above" or another item? (Q7a)
- [ ] Do the item/claim-map rows show the same decision in different situations, with the taught premise for each answer? For a choice, is each side correct at least once? (C3, Q9, S2)
- [ ] Does every code block and output come from the lesson (or, for legacy `v1` records, a `SUPPORTED` claim)? (P1)
- [ ] Is the correct answer backed in the PR item/claim map by the lesson section and qualifying official source link (compact `v2`), or by `SUPPORTED`, qualifying claim IDs (legacy `v1`)? (S1, S4)

## 5. Sources and claims

| ID | Rule |
|---|---|
| S1 | Every idea, worked example, correct option and distractor explanation rests directly on the lesson's **current accepted** English revision (`page_digest` in `docs/content-upgrade/page-reviews.json`) and its qualifying official sources, confirmed by independent reading of every question and explanation. For **compact `v2` lessons** (`kubedojo.source_acceptance.v2`), support comes directly from that exact accepted lesson revision and the qualifying official URLs in `source_acceptance.sources`. For **legacy `v1` seeded records** (`kubedojo.source_acceptance.v1`), every item also rests on claim IDs with verdict `SUPPORTED` in the seed under `docs/citation-seeds/` whose digest matches `source_acceptance.seed_digest` and that record's verdicts. Superseded rounds never count. |
| S2 | The pack PR body carries the item/claim map with one row per item, including each variant. Name the decision, the situation and the premise taught in the unit that supports this answer. For **compact `v2` lessons**, cite the corresponding lesson section heading and qualifying official source URL(s) in each column — Idea, Worked example, Check (correct option) and Distractors (each explanation, with its misconception source under Q3) — and state the exact accepted `page_digest`. For **legacy `v1` seeded records**, give qualifying `SUPPORTED` claim IDs in each column and state both the page digest and seed digest (precedent includes #4245, #4249, #4258, and #4265). |
| S3 | Nothing in the unit goes beyond the accepted lesson and its cited sources (or accepted `v1` claims): no extra numbers, product names, versions or facts. Values in a hypothetical scenario (a time, a file name) are allowed only when they assert no fact about the world. |
| S4 | A source **qualifies** for a pack only when it is an official or standards source: vendor or project documentation, man pages, RFCs, NIST. Encyclopedia and internal `git-object://` sources do not qualify; this bar is never relaxed. For **compact `v2` lessons**, qualifying sources come from the official URLs in `source_acceptance.sources`; for **legacy `v1` seeded records**, they come from `source.retrieval_uri` in the accepted verdicts. Every item a unit uses, in its idea, example, correct option or explanations, must be backed by qualifying sources; otherwise drop the unit. `sources` lists only the qualifying sources that actually support the unit's items, never an unrelated source added to satisfy a test allowlist. (The withdrawn ZTT 0.1 pack cited Kubernetes node-pressure docs for a lesson about RAM and storage.) When a recorded official source path is not on the test allowlist, the pack PR adds that exact path. |
| S5 | `parentAnchor` resolves to a heading on the lesson (the test checks this) **and** that section is where the unit's idea and correct answer are explained. Pointing at a nearby or related section fails (#4266: a hybrid-deployment unit linked to the Build Versus Rent section instead of the section that explains hybrid deployment). |
| S6 | Volatile facts (prices, versions, product rosters) follow `.claude/rules/durable-vendor-content.md`: teach the durable idea and leave volatile facts out of the pack. |

## 6. Green rule

| ID | Rule |
|---|---|
| G1 | A pack is registered, and its page is published, only when **both** hold: (a) the lesson's English page has acceptance recorded (`acceptance_recorded: true` from the coverage API `/api/content/coverage`, computed from `docs/content-upgrade/page-reviews.json`); (b) the pack was written under this note and approved: §8 for the three previews, an exact-head APPROVE against this note for each later pack. A legacy pack never qualifies under (a) alone, even when its lesson is green (for example CKA 2.6, whose old pack has two-option checks). |
| G2 | **Mechanism (simplest first):** `registry.ts` exports only packs that meet G1. On the first preview PR that is the three previews and nothing else. Every other pack file is deleted and remains in Git history. One exported list in `src/data/daily/` records each withdrawn pack as `{ id, parentModulePath }`, copied from the deleted file. It covers every id ever published that is not registered. On the first preview PR, the three preview ids (which reuse their legacy ids) serve practice and the other 52 legacy ids are withdrawn records; the two sets are disjoint and together cover all 55 published ids. `[pack].astro` builds a notice page for each withdrawn record, linking to its lesson, so no published `/daily/<id>/` URL returns 404. A rebuilt pack keeps its old pack id and leaves the withdrawn list in the same PR. |
| G3 | Lessons link to packs only through `/daily/#<id>`, which always loads the hub (no 404 is possible). For a withdrawn id, the hub uses the same withdrawn records to show "practice for this lesson is not available yet" with a link to the lesson. An id that is neither registered nor withdrawn gets a generic message. |
| G4 | **Losing acceptance.** The acceptance guard in the required pytest job already fails any PR that loses or re-stamps an accepted page, so an ordinary lesson edit cannot drop acceptance; that guard is the first line and this note does not change it. If acceptance is nevertheless lost, the pack is withdrawn: remove the registry line, delete the file, add its withdrawn record. An authorized loss withdraws the pack in the same PR. A loss no PR caused (the coverage API stops reporting the page as accepted) is withdrawn in the next Daily Dojo PR. The pack test (hand-off item 3) fails while any registered pack's lesson is not accepted. A pack is also withdrawn on its own (pack-only PR) when a review finds it breaks this note. |
| G5 | **Re-acceptance.** When a lesson regains acceptance through the acceptance process with new bytes (or a new seed for legacy `v1` records), the PR that re-registers its pack re-checks the item/claim map against the new accepted lesson and official sources (or new `v1` verdicts for legacy seeded records) (S1, S2) and the anchors (S5). |
| G6 | An accepted lesson's bytes are never edited for a pack. Its inline Daily Dojo line, if present, stays, and the pack keeps the unit count that line states. Today this applies to CKA 2.1 (8 units) and CKA 2.6 (6 units). |

## 7. Hub order

| ID | Rule |
|---|---|
| H1 | The hub lists packs in curriculum order: tab order, then the section order in the `astro.config.mjs` sidebar, then each lesson's `sidebar.order`. It does not sort alphabetically. Today's sort puts `/k8s/` before `/prerequisites/` and Git Deep Dive before Philosophy & Design. |
| H2 | "Start here" for a newcomer (no saved progress) points at the first pack in H1 order. That is the first Fundamentals pack (Zero to Terminal 0.1 when it is registered), never CKA. |
| H3 | Each pack card shows its track and lesson number (for example "Zero to Terminal · Module 0.1") so the order is visible. |

## 8. Owner review of the first three preview packs

The pack-building task first delivers three preview packs: the first three green lessons in H1 order (today ZTT 0.1,
0.2 and 0.3, the newcomer's path). They come as one PR **before** any other pack is written. The owner and the reviewer of record read each preview pack on the
PR's preview build or the rendered unit text. They apply:

- [ ] Every unit reads as teaching to a learner, with no task or recording instructions (V1–V5).
- [ ] Nothing assumes knowledge the lesson does not teach (L1–L6). The reviewer lists the term list used.
- [ ] Every check passes the §4 checklist: three options, real misconceptions, and an answer that answers.
- [ ] Every item's item/claim-map row cites the corresponding lesson section and qualifying official source link (compact `v2`) or `SUPPORTED` claim IDs in the current accepted set (legacy `v1`), and its unit's anchor opens the teaching section (S1–S5).
- [ ] The hub shows the packs in curriculum order, and "Start here" opens the first Fundamentals pack (H1–H3).
- [ ] Only the three preview packs are registered, and their `/daily/<id>/` URLs serve practice. The other 52 legacy URLs show their notice; the registered and withdrawn sets are disjoint and cover all 55 published ids. Every lesson `/daily/#<id>` link reaches a pack or the withdrawn message, never a 404 (G1–G3).

**"Approved"** means two things on the same exact head: the reviewer of record's APPROVE, and the owner's recorded
go-ahead (relayed by claude-cto). Until both exist, no further packs are written. An owner objection becomes a rule
change in this note, through its own reviewed PR, before the next batch.

## 9. Owner complaints and the rules that forbid them

| Owner complaint (withdrawn ZTT 0.1 pack, #4143) | Rules that forbid it |
|---|---|
| Packs read as instructions to an agent, not teaching to a learner | V1, V3, V4, V5 |
| Level jumps (mounted filesystems, control plane for absolute beginners) | L1, L2, L3, L4; Q4; S4 (no off-level sources) |
| Two-option quizzes with one obviously wrong option | Q2, Q3, Q4, Q5 |
| An answer that does not answer its question (withdrawn unit 4: "A Linux command is missing in PowerShell. What does that tell you about the cluster control plane?" Correct: "Check the local command environment first." The option does not answer the stem.) | Q1, Q7; reviewer checklist item 1 |
| Hub did not show lesson order; "Start here" sent newcomers to CKA 1.1 | H1, H2, H3 |

## 10. Review behaviour

What a learner gets on a pack page, from the design for #4417 (v4, rules R1–R14). Each rule is listed here
when the player ships it; later cards extend this section. Write every item so it works under these rules.

| ID | Rule as the learner gets it |
|---|---|
| R1 | **First pass is open-book.** A new unit shows its idea and worked example, then its questions, each with feedback right after its answer. |
| R2 | **Every review is closed-book.** Only the question and its options show; the idea and example stay hidden until the unit is answered or the learner presses **"I don't remember"**, which counts as a miss and shows the answer. Without JavaScript, or when the player fails to start, the page shows the first unit's reading with a notice that nothing is saved. |
| R3 | **Options are shuffled** on every showing, first pass included, with a seed of the item, the local date and the attempt, so a reload keeps the order. `fixedOrder`, with a written reason, keeps the authored order (Q5). |
| R4 | **Feedback.** Each answer gets its verdict at once and is locked. In a unit with one question, the full feedback follows: the chosen option's explanation and, after a miss, the right answer with its explanation. In a review with multiple questions, each answer shows and announces only its verdict (or "Marked as missed"). Full feedback appears after the last answer. This delay keeps one question's explanations from answering the next. |
| R5 | **After a review's feedback**: a right unit's idea and example sit in a closed "Re-read the idea"; after a miss the idea is open and the example closed. |
| R6 | **A review asks one item from each variant group.** The first item is the original, followed by its variants in their written order. The first pass shows each original. A scored review selects `items[reviewCount % groupSize]` using the saved count when the review opens. A group with one item is asked every review. A review is correct when every item asked is right on the first try. |
| R7 | **A missed question is asked again later in the visit**, closed-book and reshuffled, once two other questions have come between and the 5-minute practice still has room for it. Asking again never changes the schedule; a missed review is already due tomorrow. A new unit is learned when each question was right first time or on its re-ask. There is no immediate "Retry this unit". |
| R8 | **Only the first answer counts.** Once the full feedback shows, other options can be checked; their explanations are marked "Not scored". |
| R10 | **A saved unit that is not due is practice**: it shows open-book and its questions can be answered, but nothing is saved. Due-ness is judged on the saved record re-read at the moment of saving, so a review another tab already recorded saves nothing. |
| R14 | **Streak** (unchanged): a day counts when a unit is saved right that day. Whether a right re-ask counts is an open owner decision. |

A review's results also go to a separate display-only statistics key in the browser, which never affects
the schedule.

## Hand-off to the pack-building task

Each item is an implementation step for the pack-building child, listed here so its scope is clear.

1. Registry and data: register only the packs that meet G1 (the three previews first), delete every other pack file, and add the withdrawn records and their notice routes (G2).
2. Hub: order by curriculum (H1), make the newcomer start the first Fundamentals pack (H2), and resolve withdrawn and unknown fragments as G3 says.
3. Tests. These existing tests pin behaviour this note changes, so they are updated, not deleted:
   - `tests/daily-state.test.ts` pins `CKA_MODULE_5_1_PACK` and allows two-option checks. It should require at least three options per check (Q2) and an accepted lesson for every registered pack (G1). It should also refuse an id that is both registered and withdrawn. Its CKA-first hub-order assertions follow H1 and H2.
   - `tests/daily-state.test.ts` and `tests/daily-banner.test.ts` import the CKA 5.1 pack directly; their player and banner fixtures move to a registered pack or a local fixture.
   - `tests/daily-e2e.mjs` (run by the required Astro build job) asserts that CKA 1.1 is registered and that every pack route serves the rebuild notice. It should instead assert that registered ids serve practice, and that withdrawn direct URLs serve their notice.
   Per the rules core, **a new test case needs CTO approval**; updates to existing tests that pin changed behaviour do not.
4. Proof on the built site: each registered id serves practice; each withdrawn `/daily/<id>/` serves its notice; a lesson's `/daily/#<id>` link reaches the pack or the withdrawn message.
