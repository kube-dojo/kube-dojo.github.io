# Daily Dojo pack specification

Status: binding for every pack written after this note lands (#2278, #4143). Written 2026-12-06.
Implementation of the registry, hub and test changes named here belongs to the pack-building task, not to this note.

A Daily Dojo pack is short daily practice for one **accepted** lesson. Each unit teaches one idea from that lesson,
shows it once, and asks the learner a question about it. A pack never teaches anything the lesson does not teach,
and it is not a summary of the lesson. Rules have IDs so a reviewer can cite them per unit or per check.

## 1. Learner voice

| ID | Rule |
|---|---|
| V1 | Write to the learner in the second person ("you"). The reader is a person learning, not a worker carrying out a task. |
| V2 | Each unit's `idea` teaches **one** idea and says why it matters to the learner **before** any question. |
| V3 | No instructions to an operator or agent: no "record", "note down", "keep X with the result", "so you can explain later", "use N for the entry". Imperatives are allowed only for things a learner does to learn ("look at", "compare", "try"). |
| V4 | No meta-commentary about evidence, sources, claims, reviews, verification or the pack itself in learner-visible text. |
| V5 | The worked example's `takeaway` states what the example **shows**, in one or two sentences. It does not tell the learner what to write down. |

Before and after, from the withdrawn `ztt-module-0.1` pack. Claim IDs refer to the accepted ZTT 0.1 verdict set
(page `sha256:0f2a87e4…`).

| Rule | Before (counter-example) | After |
|---|---|---|
| V3, V5 (takeaway of unit 1) | "Use 8 GiB for the RAM entry. Use 200 GiB and 50 GiB for the file storage entry. Record both capacity and available space so you can explain each number later." | "The 8 GiB is counter space: where your open programs do their work. The 200 GiB is the pantry, and 50 GiB of it is still free for new files. A bigger pantry does not give your programs more room to work." (Z008, Z009, Z191, Z196) |
| L1, L3 (check of unit 3) | "The root filesystem has free space, but the project is on another mounted filesystem. Where should you look first?" (the lesson never teaches mounts) | "Saving a large video fails with a 'disk full' message, but your computer still has plenty of free RAM. What should you check first?" Correct: "How much free storage space is left." (Z118, Z139, Z183, Z191) |
| Q1, Q4 (check of unit 4) | "A Linux command is missing in PowerShell. What does that tell you about the cluster control plane?" Correct: "Check the local command environment first." (does not answer the stem) | "You type a Linux command into PowerShell on your Windows laptop and it fails. What should you do?" Options: **"Run it in the Linux environment the lesson uses, such as WSL."** (Z055) / "Skip it, because Linux commands are optional in this course." (Common Mistake: Linux as optional trivia, Z080) / "Replace the laptop with one that runs Linux first." (contradicts Z083) |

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

The existing `DailyPack` and `DailyUnit` types in `src/data/daily/types.ts` are enough. **No type change is
needed.** The claim map lives in the pack PR body (§5), not in the data, so learner-facing data stays free of
review metadata (V4).

| Field | Rule |
|---|---|
| Pack size | One unit per outcome the pack practises: 3 to 6 units. Exception (G6): a lesson whose accepted bytes carry an inline Daily Dojo line keeps the unit count that line states. |
| `id` | Pack id keeps the old id (`ztt-module-0.1`) so old links keep working. Unit ids are new for every rebuilt unit (for example `ztt-0-1-r2-ram-vs-storage`). A retired unit id is never reused: saved progress is keyed by unit id, and reuse would mark a learner as having done practice they never saw. |
| `title` | Names the idea in plain words the learner already knows (L3). |
| `idea` | One idea (V2), at the lesson's level (§2). 60 to 150 words is typical. |
| `workedExample` | One concrete example of the idea; `language: 'text'` unless the lesson shows the command or file. `takeaway` follows V5. |
| `checks` | 1 or 2 checks per unit (current test limit), each following §4. |
| `parentAnchor` / `parentSectionTitle` | The heading of the section that **teaches** the unit's idea and correct answer (S5). |
| `labId` / `labUrl` | The lesson's hands-on exercise heading. |
| `sources` | §5, rule S4. |
| Length | 120 to 450 words per unit, as counted by `countUnitWords` (the test enforces both limits). `estimatedMinutes` 3 to 5; `reviewMinutes` 1 to 2. |

## 4. Quiz rules

| ID | Rule |
|---|---|
| Q1 | The correct option **directly answers the stem**. If the stem asks "what does X tell you", the answer states what X tells you. |
| Q2 | Every check has **exactly three options**: one correct and two distractors. A fourth option is allowed only when a fourth distinct misconception from Q3's sources exists. Two-option checks are not allowed. (Three plausible options measure as well as more: Rodriguez, 2005, *Educational Measurement: Issues and Practice* 24(2).) |
| Q3 | Each distractor is a real misconception: taken from the lesson's Common Mistakes table, a wrong path its quiz or "Pause and predict" blocks discuss, or a claim the lesson explicitly contradicts. Name the source in the PR claim map. Joke options and options that are wrong because of grammar or scope are not allowed. |
| Q4 | Every option is something a learner at this level could believe (L3 applies to options). |
| Q5 | Options have similar length (no option more than about 1.5 times the length of another), the same grammatical form, and no "all/none of the above". The correct option is not always the longest one or in the same position. |
| Q6 | Every option's `explanation` teaches. The correct option says why it is right. A distractor's explanation names the misconception and what is actually true. "Incorrect." or a restated label is not an explanation. |
| Q7 | The unit's `idea` and worked example alone are enough to answer the check. No check needs a fact the unit has not taught. |
| Q8 | The stem is a situation the learner might meet (apply, predict, diagnose), not a recall of a definition, where the lesson's outcome allows it. |

**Reviewer checklist, applied to every check.** Any "no" fails the check.

- [ ] Does the correct option answer the exact question in the stem? (Q1)
- [ ] Are there three options (or four with a named fourth misconception)? (Q2)
- [ ] Can you name the Common Mistake, quiz wrong path or contradicted claim behind each distractor? (Q3)
- [ ] Would a learner who skipped the unit find each distractor tempting? (Q3, Q4)
- [ ] Are all terms in the stem and options on the pack's term list? (L3, Q4)
- [ ] Could you spot the answer from length, form or position alone? Must be no. (Q5)
- [ ] Does each explanation teach something, including why the distractor is wrong? (Q6)
- [ ] Does the unit's idea teach what is needed to answer? (Q7)
- [ ] Is the correct answer backed by SUPPORTED claim IDs in the PR claim map? (S1)

## 5. Sources and claims

| ID | Rule |
|---|---|
| S1 | Every idea, worked example, correct option and distractor explanation rests on claim IDs with verdict `SUPPORTED` in the lesson's **current accepted** claim set: the seed under `docs/citation-seeds/` whose digest matches `source_acceptance.seed_digest` in `docs/content-upgrade/page-reviews.json`, and that record's verdicts. Claims from superseded rounds do not count. |
| S2 | The pack PR body carries the claim map: one row per unit with columns Idea, Worked example, Check (correct option), Distractors (misconception source). The PR also states the page digest and seed digest the map was made against. Precedent for the format: #4245, #4249, #4258, #4265. |
| S3 | Nothing in the unit goes beyond its claims: no extra numbers, product names, versions or facts. |
| S4 | `sources` lists upstream URLs that the accepted verdicts cite for the unit's claims (`source.retrieval_uri`), and only those. A source that does not support the unit's claims is never added, for example to satisfy a test allowlist. (The withdrawn ZTT 0.1 pack cited Kubernetes node-pressure docs for a lesson about RAM and storage.) Internal `git-object://` sources are not learner sources. When a cited path is not on the test allowlist, the pack PR adds that exact path. Its host must be an official or standards source (vendor or project docs, man pages, RFCs, NIST); encyclopedias are not added. If no supporting source qualifies, choose another SUPPORTED claim for the unit or drop the unit. |
| S5 | `parentAnchor` resolves to a heading on the lesson (the test checks this) **and** that section is where the unit's idea and correct answer are explained. Pointing at a nearby or related section fails (#4266: a hybrid-deployment unit linked to the Build Versus Rent section instead of the section that explains hybrid deployment). |
| S6 | Volatile facts (prices, versions, product rosters) follow `.claude/rules/durable-vendor-content.md`: teach the durable idea and leave volatile facts out of the pack. |

## 6. Green rule

| ID | Rule |
|---|---|
| G1 | A pack is registered, and its page is published, only when the lesson's English page has acceptance recorded: `acceptance_recorded: true` from the coverage API (`/api/content/coverage`), computed from `docs/content-upgrade/page-reviews.json`. |
| G2 | **Mechanism (simplest first):** `registry.ts` exports only green packs. Pack files for lessons that are not green are deleted; they remain in Git history. One exported list of withdrawn pack ids in `src/data/daily/` keeps every withdrawn id that has been published. `[pack].astro` builds the rebuild notice for each withdrawn id, so no published `/daily/<id>/` URL returns 404. |
| G3 | Lessons link to packs only through `/daily/#<id>`, which always loads the hub (no 404 is possible). The hub shows an honest "practice for this lesson is not available yet" message for an id that is not registered, with a link back to the lesson. |
| G4 | **Losing acceptance.** When a change leaves a lesson not accepted (for example an edit to accepted bytes), the same PR withdraws its pack: remove the registry line, delete the file, add the id to the withdrawn list. CI's acceptance guard already reports the loss; the pack test (hand-off item 3) fails if a registered pack's lesson is not accepted. |
| G5 | **Re-acceptance.** When a lesson is re-accepted with new bytes or a new seed, the PR that re-registers its pack re-checks the claim map against the new verdicts (S1, S2) and the anchors (S5). |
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
- [ ] Every unit's claim-map row has SUPPORTED IDs in the current accepted set, and its anchor opens the teaching section (S1–S5).
- [ ] The hub shows the packs in curriculum order, and "Start here" opens the first Fundamentals pack (H1–H3).
- [ ] Withdrawn pack URLs show the notice, not a 404 (G2, G3).

**"Approved"** means two things on the same exact head: the reviewer of record's APPROVE, and the owner's recorded
go-ahead (relayed by claude-cto). Until both exist, no further packs are written. An owner objection becomes a rule
change in this note, through its own reviewed PR, before the next batch.

## 9. Owner complaints and the rules that forbid them

| Owner complaint (withdrawn ZTT 0.1 pack, #4143) | Rules that forbid it |
|---|---|
| Packs read as instructions to an agent, not teaching to a learner | V1, V3, V4, V5 |
| Level jumps (mounted filesystems, control plane for absolute beginners) | L1, L2, L3, L4; Q4; S4 (no off-level sources) |
| Two-option quizzes with one obviously wrong option | Q2, Q3, Q4, Q5 |
| An answer that does not answer its question | Q1, Q7; reviewer checklist item 1 |
| Hub did not show lesson order; "Start here" sent newcomers to CKA 1.1 | H1, H2, H3 |

## Hand-off to the pack-building task

Each item is an implementation step for the pack-building child, listed here so its scope is clear.

1. Registry and data: register only green packs, delete the rest, and add the withdrawn-id list and its notice route (G2).
2. Hub: order by curriculum (H1), make the newcomer start the first Fundamentals pack (H2), and show the honest unknown-id message (G3).
3. Tests: the existing pack test pins `CKA_MODULE_5_1_PACK` (not green) and allows two-option checks. Update it to match this note: at least three options per check (Q2), and every registered pack's lesson accepted (G1). It should also check that no id is both registered and withdrawn. The tests that pin the CKA-first hub order also change. Per the rules core, **a new test case needs CTO approval**; updates to existing tests that pin changed behaviour do not.
