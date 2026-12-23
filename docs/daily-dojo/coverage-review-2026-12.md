# Daily Dojo coverage review, December 2026

This review uses the lessons and packs at commit `84701552a`. On 23 December 2026,
[the decision on #4880](https://github.com/kube-dojo/kube-dojo.github.io/issues/4880#issuecomment-7992675350)
approved coverage-based sizing (C1 to C8) and a target of 20 practice minutes a day for exam tracks.
Updating the [pack specification](pack-spec.md) and adding practice units are subsequent work.

## The answer

The present packs ask good questions, but they practise about a third of what needs practice.

- The 46 lessons hold **830 ideas that belong in practice**. A pack question asks for 294 of them.
- **125 ideas stand in a unit's text, but no question asks for them.** They need one more question each.
- **411 ideas have no unit.** Grouped by topic they make **297 missing units**, against 230 units today.
- **8 of 210 learning outcomes have no pack question at all.** Most others are practised only in part.

Replace the fixed pack size of 3 to 6 units with the coverage rule below, and write the 11 units for the 8 outcomes without a
question first. Full coverage of CKA is about 670 units. At 5 minutes a day, a learner can reach about 40 to 65 units in three months.

## Gaps in the 46 lessons that have a pack

| Track | Lessons | Outcomes without a question | Units now | Units missing | Units expected | Questions now | Questions to write |
|---|---|---|---|---|---|---|---|
| Zero to Terminal | 11 | 3 of 46 | 46 | 74 | 120 | 49 | 195 |
| Cloud Native 101 | 5 | 0 of 22 | 30 | 18 | 48 | 32 | 66 |
| Kubernetes Basics | 8 | 0 of 38 | 46 | 49 | 95 | 62 | 141 |
| Philosophy & Design | 4 | 1 of 17 | 16 | 14 | 30 | 20 | 42 |
| Git Deep Dive | 10 | 2 of 49 | 48 | 65 | 113 | 90 | 166 |
| Modern DevOps | 5 | 2 of 25 | 24 | 45 | 69 | 52 | 98 |
| CKA (3 lessons) | 3 | 0 of 13 | 20 | 32 | 52 | 20 | 86 |
| **All** | **46** | **8 of 210** | **230** | **297** | **527** | **325** | **794** |

The 794 questions are two for each missing unit (594), one for each idea that is stated but not asked (125), and a second question
for each remaining unit that has only one (75). In one unit, Git "Undo and Recovery" unit 4, the new questions pass the limit of four, so
one of them replaces a present question.

Tables for all 46 lessons, with every outcome and idea, where it is practised, and its rating:
[Zero to Terminal](coverage-2026-12/zero-to-terminal.md) ·
[Cloud Native 101](coverage-2026-12/cloud-native-101.md) ·
[Kubernetes Basics](coverage-2026-12/kubernetes-basics.md) ·
[Philosophy & Design](coverage-2026-12/philosophy-design.md) ·
[Git Deep Dive](coverage-2026-12/git-deep-dive.md) ·
[Modern DevOps](coverage-2026-12/modern-devops.md) ·
[CKA](coverage-2026-12/cka.md)

### What the gaps look like

1. **The unit says it, and the question does not ask it.** Reviews hide the text and show only the question, so an idea that is only in the text is read once.
2. **One side of a choice is always right.** Several packs ask twice with the same answer. In Git "Undo and Recovery" soft reset is the answer
   both times, so nobody has to decide when a mixed or hard reset is right.
3. **Broad lessons were cut to fit six units.** Kubernetes Basics 1.3 has no unit for quality-of-service classes, taints or affinity,
   although one outcome names all three.
4. **Hands-on exams are practised in prose.** Of 325 questions, 4 show a block of code or output. No CKA 2.2 unit asks the learner to read
   or produce a Deployment manifest, which is its first outcome.

Of the 536 ideas that need a unit or a question, the lesson itself asks 273 once, in its quiz or a prediction. 168 come up only in the lab, and 95
are never asked anywhere.

## Proposed size rule

This text would replace the "Pack size" row in section 3 of the specification.

| ID | Rule |
|---|---|
| C1 | **Coverage sets the size.** The writer first lists the lesson's outcomes and core ideas and rates each one: must be remembered, better in the lab, or fine to leave in the lesson. Every outcome and every idea that must be remembered is needed to answer at least one question. There is no minimum number of units. |
| C2 | **An idea must be remembered** when all three hold: it serves a stated outcome; a learner who forgot it would decide wrongly, misread evidence or lose work, without an immediate and clear error; and it is durable and taught in this lesson. In a certification lesson, a command or YAML shape that the exam expects from memory also counts. |
| C3 | **One idea per unit, two to four questions per unit.** The questions of a unit are variants of one another: the first pass shows the first, and each review asks the next one (R6). Where the idea is a choice, each side is the right answer at least once. An unasked idea joins a present unit only as another side of the same decision; otherwise it gets its own unit. If a unit would pass four questions, the new one replaces a question whose answer repeats. |
| C4 | **The question has the form of the use.** See the table of question kinds below. |
| C5 | **Plan for short sessions.** Due reviews come first, then new units while they still fit the day's minutes. What does not fit waits for the next day. With today's stated minutes, a 5-minute day holds at most one new unit; a longer day can hold several. A longer pack means more days, not longer days. |
| C6 | **Over 12 units, the lesson is marked for splitting.** The writer first checks that no idea is rated too high. If more than 12 remain, the pack ships with 12, chosen in this order: outcomes without a question, mistakes that lose work or mislead silently, exam tasks, the rest. The ideas left out stay listed in the pack PR and on its issue as "waiting for the split", and the CTO decides how to split. |
| C7 | **One home per idea and track.** An idea belongs to the lesson that teaches it first in its track. A pack in another track does not count, because a learner may follow only one. |
| C8 | The pack PR carries the rated list. The reviewer checks the ratings against the lesson, not only the units against the list. |

Three present rules would need a small change:

- **Q9** says a variant tests the same idea *sentence*. It would say the same *decision*, so that the second question can make the other side right (C3).
- **The stated minutes** (3 to 5 for a new unit) would follow measured times.
- **G6** keeps the unit count that an accepted lesson states. The texts of CKA 2.1 (8 units) and CKA 2.6 (6 units) block any growth until the operator approves removing the number.

### Expected size

| Lesson | Words | Units needed (range) | Questions |
|---|---|---|---|
| Short | about 3,800 | 9 (6 to 12) | about 18 |
| Median | about 5,800 | 11 (8 to 21) | about 22 |
| Long | about 8,200 | 11 (9 to 23) | about 22 |

The rows are the shortest, middle and longest third of the 46 lessons. Length is a weak guide: "Git Internals" has about 10,400 words
and needs 9 units, and Kubernetes Basics 1.3 has about 6,500 and needs 21. That is why the rule counts ideas and not words.

**12 lessons need more than 12 units:**

| Lesson | Units | Lesson | Units |
|---|---|---|---|
| CKA 2.1 | 23 | Git GitOps Bridge | 15 |
| Kubernetes Basics 1.3 | 21 | CKA 2.6 | 15 |
| Zero to Terminal 0.6 | 18 | CKA 2.2 | 14 |
| Modern DevOps 1.6 | 18 | Zero to Terminal 0.7 | 14 |
| Git Troubleshooting | 16 | Modern DevOps 1.4 | 13 |
| Modern DevOps 1.5 | 15 | Git at Scale | 13 |

The two with 13 are within the reading error, so C6 asks for a second look before a split.

### What one pack costs the learner

The packs state 4 minutes for most new units and 1 for a review, and the player counts those stated minutes against the 5-minute day. At the player's own reading speed a
first pass takes about 2.3 minutes and a review about 45 seconds. For a learner who answers everything right, the last unit is learned on this day:

| Pack | With the stated minutes, as the player counts today | If the packs stated the modelled time |
|---|---|---|
| 5 units (present median) | 6 | 4 |
| 9 units | 14 | 8 |
| 12 units (proposed limit) | 21 | 11 |
| 23 units (CKA 2.1 without a split) | 44 | 23 |

The limit of 12 is a planning choice: two to three weeks for one lesson.

## Fundamentals and the five exam tracks

Daily Dojo covers Fundamentals, CKA, CKAD, CKS, KCNA and KCSA. Most exam lessons have no pack, so their size is estimated: two or three
lessons per track, chosen by length (short, median, long), were read in full with the same rating rules. CKA also has the three lessons above.
The sample: CKA 1.3 and 4.4; CKAD 2.4, 3.2 and 4.5; CKS 0.4, 2.1 and 2.5; KCNA 1.5, 3.3 and 4.3; KCSA 2.1, 2.4 and 6.1.

| Track | Lessons | Units per lesson in the sample | Units expected | Still to write | Work, agent hours |
|---|---|---|---|---|---|
| Fundamentals | 44 | 11 on average (43 lessons read) | about 490 | about 280 | 21 to 26 |
| CKA | 41 | 12, 14, 15, 18, 23 | about 670 (490 to 940) | about 650 | 19 to 61 |
| CKAD | 26 | 9, 9, 13 | about 270 (230 to 340) | about 270 | 12 to 25 |
| CKS | 31 | 6, 12, 14 | about 330 (190 to 430) | about 330 | 14 to 31 |
| KCNA | 28 | 13, 14, 16 | about 400 (360 to 450) | about 400 | 13 to 37 |
| KCSA | 26 | 15, 16, 16 | about 410 (390 to 420) | about 410 | 12 to 38 |
| **All** | **196** | | **about 2,570** | **about 2,340** | **91 to 218** |

The ranges in brackets assume that every lesson is like the smallest or the largest in the sample. Three lessons are a small sample, and length is a weak guide to
the number of units, so a narrow range such as KCSA's only shows that three lessons were alike. Read these numbers as orders of size. The hours are for one agent lane working on one lesson after another: the low figure takes the present 28 minutes per pack PR, the high one the same speed per unit
(see "Effort"). Parallel lanes shorten the calendar, not the work. A pack also needs an accepted lesson first (G1), and that work is not included.

**The learner's time is the real limit.** The table estimates how many units a learner can complete in one track over 90 days,
including reviews. The modelled column uses 2.3 minutes for a first pass and 45 seconds for a review.

| Minutes a day | With the stated minutes, as the player counts today | If the packs stated the modelled time |
|---|---|---|
| 5 | about 40 | about 65 |
| 10 | about 95 | about 149 |
| 20 | about 200 | about 314 |
| 30 | about 315 | about 473 |

The full 670-unit CKA estimate takes longer than three months at 5 minutes a day. At the approved 20 minutes, a learner reaches about 200 to 314 units.
That could cover CKAD if actual times are close to the model, and covers less than half of CKA. The track rollout has three steps:

1. **Keep 5 minutes for Fundamentals and offer 20 for the exam tracks.** This needs a player card: today's limit is one value for the whole site, so a limit per track, or one the learner
   chooses, has to be built.
2. **Measure how long units really take, then correct the stated minutes.** The player already records answer times in the browser. If real times are near the model, correcting the numbers
   teaches about half as many units again in the same day. The specification asks for 3 to 5 stated minutes, so that line would change too.
3. **Use the C6 order inside every exam pack**, so that a learner who stops early has practised the most important units.

Reviews also need longer intervals. The longest is 30 days, so every unit comes back each month for good. A learner who keeps all packs at 5 minutes a day stops at
about 130 to 160 units, fewer than the site has today. With intervals up to 120 days, which the settings list but do not use yet (card DD-7), the present 230
units fit.

## Question kinds and exams

CKA, CKAD and CKS are [performance-based tests on a command line, two hours long](https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/),
and [the Kubernetes documentation may be used](https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed). KCNA and KCSA are
[multiple-choice exams of 90 minutes](https://training.linuxfoundation.org/certification/kubernetes-cloud-native-associate/), and
[no outside resource is allowed](https://docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed).

| Kind of question | Hands-on exams | Multiple-choice exams | Works in today's player |
|---|---|---|---|
| Choose or complete the command | **main** | sometimes | yes |
| Find the wrong or missing line in YAML | **main** | sometimes | yes, with a `code` block |
| Read output: what does this `get`, `describe` or log line tell you? | **main** | useful | yes, with a `code` block |
| From symptom to the next check | **main** | useful | yes |
| Put steps or lines in order | useful | rarely | only as a choice between finished orders |
| Predict what happens next | useful | **main** | yes |
| Choose the design that fits a case | useful | **main** | yes |
| Tell two concepts apart | rarely | **main** | yes |

For a hands-on lesson, at least half of the questions should use one of the first four kinds. No new item kind is needed to start.
A choice question trains recognising and judging, not typing, so writing a manifest and working in a cluster stay in the lab. Because the documentation is open
in the hands-on exams, a unit should train which field or command is needed and where it goes, not rare flags.

## What the research supports

| Finding | Source | Used for |
|---|---|---|
| Practice tests help more than reading again, in the laboratory and in classrooms (classroom effect g = 0.499). | [Adesope et al. 2017](https://doi.org/10.3102/0034654316689306); [Yang et al. 2021](https://doi.org/10.1037/bul0000309) | asking questions at all |
| The benefit carries over least to material that was studied but not tested. With a biology textbook, quizzes helped the tested items and gave no significant benefit for related ones. | [Pan & Rickard 2018](https://doi.org/10.1037/bul0000151); [Wooldridge et al. 2014](https://digitalcommons.lindenwood.edu/faculty-research-papers/189) | C1: check that a question needs each idea, and do not trust neighbours to carry it |
| For lasting recall: three correct recalls at first, then three relearning sessions, widely spaced. | [Rawson & Dunlosky 2011](https://doi.org/10.1037/a0023956) | C5: many short returns |
| The best gap between reviews grows with the time you want to remember: about 5 to 10% of a one-year delay. | [Cepeda et al. 2008](https://doi.org/10.1111/j.1467-9280.2008.02209.x) | intervals beyond 30 days |
| Multiple-choice questions with plausible options also strengthen what learners know about the wrong options. | [Little et al. 2012](https://doi.org/10.1177/0956797612443370) | C3: the other side as an option |
| The match between practice and test, in format and material, changes the size of the effect. | [Yang et al. 2021](https://doi.org/10.1037/bul0000309) | C4 |
| Ordering mixed-up code took less time than fixing or writing it, with no significant difference in learning or in retention a week later. | [Ericson et al. 2017](https://doi.org/10.1145/3141880.3141895) | a possible later item kind for YAML |

**What is our choice and not a finding.** The studies support asking directly for what should be remembered. They do not say how finely to cut a lesson into ideas, how many
questions a lesson needs, or that one question may not cover two ideas. The grain of the ideas, two questions per unit and 12 units per pack are product choices, and
they drive the totals.

**Limits.** Rawson and Dunlosky's learners wrote short answers, and recall tests [help more than recognition tests](https://doi.org/10.1037/a0037559), so our multiple-choice
reviews may do less. Results in real courses vary: in [nine introductory STEM courses](https://doi.org/10.1186/s40594-024-00468-5), spacing helped significantly in two.
We read the abstracts of these papers, not the full texts.

## Two sample packs

| | Zero to Terminal 0.4 | CKA 2.1 |
|---|---|---|
| Draft | [draft pack](drafts/ztt-module-0.4.md) | [draft pack](drafts/cka-module-2.1.md) |
| Units, now and proposed | 4 and 9 | 8 and 23, in parts of 11 and 12 |
| Questions, now and proposed | 4 and 19 | 8 and 47 |
| Written for the draft | 5 units, 15 questions | 15 units, 39 questions |
| Modelled first pass of a new unit | about 100 to 120 seconds | about 90 to 120 seconds |

### Effort

An agent drafted the units and questions of both samples in about six minutes, checks against the word limits included, once the lessons and the
idea lists had been read. Independent review then found two wrong answer keys, so the time that counts is drafting plus review. The last 14 pack PRs show it: a median of 28 minutes from
opening to merge, for 4 to 6 units each, or five to six minutes per unit. Larger packs will take longer to review. The samples do not include the claim map or CI.

## Order of work

1. **Put the approved rule** (C1 to C8) into the specification.
2. **Write the 11 units for the 8 outcomes without a question:** Zero to Terminal 0.1, 0.7 and 0.11, Git Advanced Merging and Git Troubleshooting, Modern DevOps 1.1 and 1.6, and
   Philosophy 1.1.
3. **Add the 125 unasked ideas and 75 second questions** to present units. This needs no new unit and no longer first pass.
4. **Offer the approved 20-minute exam-track target, measure real unit times, and ship longer review intervals (DD-7)** before packs grow further.
5. **Write the remaining units**, track by track in learning order, with the C6 order inside each pack.

The inline unit counts in the two accepted CKA lessons stay in effect pending a separate decision.

## How the review was done, and how far to trust it

- Each lesson and its pack were read in full, by one reader per lesson: nine agents, each given one part of the list, and the author of this
  review (also an agent) for the two samples. All readers used the same written rating rules. The author then read every gap, but did not reread the other 44 lessons.
- An idea counts as practised only if a question needs it. Being in a unit's text or title is not enough.
- **Second check.** Three other agents compared every rated idea and every outcome with the questions of its pack. They changed 14 of 830 ideas, all from "missing" to "practised".
- **Second reading.** Another reader rated five lessons without seeing the first result. The first readers found 36 missing units and the second reader 40; 29 were the same. So the total is steady
  to roughly 10%, but another reader would draw a good number of the units differently. The writer of a pack should therefore check
  the list again (C8) and not treat it as an order.
- Three missing units repeat an idea of another lesson in the same track. They are marked in the tables and left out of the 297.
- The times come from the player's own model (150 words a minute, 8 seconds to decide) and a simulated learner who makes no mistakes. Real learners will need longer.
