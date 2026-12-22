# Daily Dojo coverage review, December 2026

Issue #4880. This is a review and a proposal. It changes no pack, no lesson, no player code and not the
[pack specification](pack-spec.md). Lessons and packs were read as they stood at commit `84701552a`.

## The answer

The present packs ask good questions, but they practise about a third of what needs practice.

- The 46 lessons hold **830 ideas that belong in practice**. A pack question asks for 280 of them.
- **136 ideas stand in a unit's text, but no question asks for them.** They need one more question each.
- **414 ideas have no unit.** Grouped by topic they make **296 missing units**, against 230 units today.
- **20 of 210 learning outcomes have no pack question at all**, spread over 18 lessons.

**Recommendation.** Replace the fixed pack size of 3 to 6 units with the coverage rule below. Then write the 33 units for the 20
outcomes without a question first. Before the other 263 units go out, let reviews stretch beyond 30 days: with today's
intervals a 5-minute day has room for about 160 units, which is fewer than the site already has.

## Gaps per track

| Track | Lessons | Outcomes without a question | Units now | Units missing | Units expected | Questions now | Questions missing |
|---|---|---|---|---|---|---|---|
| Zero to Terminal | 11 | 6 of 46 | 46 | 76 | 122 | 49 | 199 |
| Cloud Native 101 | 5 | 1 of 22 | 30 | 18 | 48 | 32 | 66 |
| Kubernetes Basics | 8 | 3 of 38 | 46 | 49 | 95 | 62 | 142 |
| Philosophy & Design | 4 | 3 of 17 | 16 | 13 | 29 | 20 | 40 |
| Git Deep Dive | 10 | 2 of 49 | 48 | 63 | 111 | 90 | 166 |
| Modern DevOps | 5 | 4 of 25 | 24 | 45 | 69 | 52 | 99 |
| CKA (3 lessons) | 3 | 1 of 13 | 20 | 32 | 52 | 20 | 86 |
| **All** | **46** | **20 of 210** | **230** | **296** | **526** | **325** | **798** |

The 798 questions are two for each missing unit (592), one for each idea that is stated but not asked (136), and a second question
for each remaining unit that has only one (70).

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
2. **One side of a choice is always right.** Several packs ask twice with the same answer. In Git "Undo and Recovery" soft reset wins
   both times, so a learner can pass without knowing when a mixed or hard reset is right.
3. **Broad lessons were cut to fit six units.** Kubernetes Basics 1.3 has no unit for quality-of-service classes, taints or affinity,
   although one outcome names all three.
4. **Hands-on exams are practised in prose.** Of 325 questions, 4 show a block of code or output. No CKA 2.2 question covers outcome 1,
   creating a Deployment.

Of the 550 ideas that need a unit or a question, the lesson itself asks 282 once, in its quiz or a prediction. 171 come up only in the lab, and 97
are never asked anywhere.

## Proposed size rule

This text would replace the "Pack size" row in section 3 of the specification.

| ID | Rule |
|---|---|
| C1 | **Coverage sets the size.** The writer first lists the lesson's outcomes and core ideas and rates each one: must be remembered, better in the lab, or fine to leave in the lesson. Every outcome and every idea that must be remembered gets a question. There is no minimum number of units. |
| C2 | **An idea must be remembered** when all three hold: it serves a stated outcome; a learner who forgot it would decide wrongly, misread evidence or lose work, without an immediate and clear error; and it is durable and taught in this lesson. In a certification lesson, a command or YAML shape that the exam expects from memory also counts. |
| C3 | **One idea per unit, at least two questions per unit.** Where the idea is a choice, each side is the right answer at least once. |
| C4 | **The question has the form of the use.** See the table of question kinds below. |
| C5 | **Sessions stay at 5 minutes:** one new unit a day plus the reviews that are due. A longer pack means more days, not longer days. |
| C6 | **Over 12 units, the lesson is marked for splitting.** The writer first checks that no idea is rated too high. If more than 12 remain, the CTO decides how to split. Until then the pack takes 12 in this order: outcomes without a question, mistakes that lose work or mislead silently, exam tasks, the rest. |
| C7 | **One home per idea.** An idea belongs to the lesson that teaches it first in its track. Later lessons do not repeat its unit. |
| C8 | The pack PR carries the rated list. The reviewer checks the ratings against the lesson, not only the units against the list. |

Two present rules would need a small change:

- **Q9** says a variant tests the same idea *sentence*. It would say the same *decision*, so that the second question can make the other side right (C3).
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
| CKA 2.1 | 23 | CKA 2.6 | 15 |
| Kubernetes Basics 1.3 | 21 | CKA 2.2 | 14 |
| Zero to Terminal 0.6 | 18 | Zero to Terminal 0.7 | 14 |
| Modern DevOps 1.6 | 18 | Modern DevOps 1.4 | 13 |
| Git Troubleshooting | 16 | Git at Scale | 13 |
| Modern DevOps 1.5 | 15 | Git GitOps Bridge | 13 |

The three with 13 are within the reading error, so C6 asks for a second look before a split.

### What it costs the learner

At the player's own reading speed, a first pass of a present unit takes about 2.3 minutes (the packs say 4) and a review about 45 seconds. For a learner who
answers everything right and does reviews first:

| Pack | Last unit learned, by the minutes stated in the packs | By the modelled time |
|---|---|---|
| 5 units (present median) | day 6 | day 4 |
| 11 units (proposed median) | day 18 | day 10 |
| 12 units (proposed limit) | day 21 | day 11 |
| 23 units (CKA 2.1 without a split) | day 44 | day 23 |

The limit of 12 is a planning choice: about two to three weeks for one lesson. No study sets that number.

The larger cost is reviews. The longest interval is 30 days, so every unit comes back each month for good. In the simulation, a
learner who keeps all packs and practises 5 minutes a day stops at about 160 units. With intervals up to 120 days, which the settings already list
but do not use (card DD-7), the present 230 units fit in 5 minutes a day and take about 14 months to learn. All 526 units would take 10 minutes a day for about 15 months.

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
| Practice tests help more than reading again, in the laboratory and in classrooms (classroom effect g = 0.499). | [Adesope et al. 2017](https://doi.org/10.3102/0034654316689306); [Yang et al. 2021](https://doi.org/10.1037/bul0000309) | questions at all |
| The benefit carries over least to material that was studied but not tested. With a biology textbook, quizzes helped the tested items and gave no significant benefit for related ones. | [Pan & Rickard 2018](https://doi.org/10.1037/bul0000151); [Wooldridge et al. 2014](https://digitalcommons.lindenwood.edu/faculty-research-papers/189) | C1: every idea needs its own question |
| For lasting recall: three correct recalls at first, then three relearning sessions, widely spaced. | [Rawson & Dunlosky 2011](https://doi.org/10.1037/a0023956) | C5: more short returns, not longer sessions |
| The best gap between reviews grows with the time you want to remember: about 5 to 10% of a one-year delay. | [Cepeda et al. 2008](https://doi.org/10.1111/j.1467-9280.2008.02209.x) | intervals beyond 30 days |
| Multiple-choice questions with plausible options also strengthen what learners know about the wrong options. | [Little et al. 2012](https://doi.org/10.1177/0956797612443370) | C3: the other side as an option |
| The match between practice and test, in format and material, changes the size of the effect. | [Yang et al. 2021](https://doi.org/10.1037/bul0000309) | C4 |
| Ordering mixed-up code took less time than fixing or writing it, with no significant difference in learning or in retention a week later. | [Ericson et al. 2017](https://doi.org/10.1145/3141880.3141895) | a possible later item kind for YAML |

**Limits of this evidence.** No study we found says how many questions a lesson needs. The number follows from coverage, which the studies support; two questions per unit and 12 units per pack are our choices. Rawson and
Dunlosky's learners wrote short answers, and recall tests [help more than recognition tests](https://doi.org/10.1037/a0037559), so our multiple-choice
reviews may do less. Results in real courses vary: in [nine introductory STEM courses](https://doi.org/10.1186/s40594-024-00468-5), spacing helped significantly in two.
We read the abstracts of these papers, not the full texts.

## Two sample packs

| | Zero to Terminal 0.4 | CKA 2.1 |
|---|---|---|
| Draft | [draft pack](drafts/ztt-module-0.4.md) | [draft pack](drafts/cka-module-2.1.md) |
| Units, now and proposed | 4 and 10 | 8 and 23, in parts of 11 and 12 |
| Questions, now and proposed | 4 and 21 | 8 and 47 |
| Written for the draft | 6 units, 17 questions | 15 units, 39 questions |
| Modelled first pass of a new unit | 98 to 118 seconds | 92 to 120 seconds |

**Effort.** An agent drafted the 21 units and 56 questions in about six minutes, checks against the word limits included, once the lessons and the
idea lists had been read. Drafting is the small part. The last 14 pack PRs took a median of 28 minutes from opening to merge, for 4 to 6 units each. One
PR per lesson makes 46 PRs, or about 21 hours one after another, and less with parallel lanes. Larger packs will take longer to
review. The sample does not include the claim map, the review or CI.

## Order of work

1. **Decide the rule** (C1 to C8, with the changes to Q9 and G6) and put it into the specification.
2. **Write the 33 units for the 20 outcomes without a question**, in 18 lessons. Start with Modern DevOps 1.6 (two outcomes, six units) and
   Zero to Terminal 0.11 (two outcomes, three units).
3. **Ship longer review intervals (DD-7)** before the packs grow further.
4. **Add the 206 missing questions to present units** (136 unasked ideas and 70 second questions). This needs no new unit and no longer first pass.
5. **Write the other 263 units**, track by track in learning order. Lessons over 12 units wait for their split.

**Decisions for the operator:** the size rule itself, and removing the unit counts from the two accepted CKA lessons.

## How the review was done, and how far to trust it

- Each lesson and its pack were read in full, by one reader per lesson: nine agents, each given one part of the list, and the author of this
  review (also an agent) for the two samples. All readers used the same written rating rules. The author then read every gap, but did not reread the other 44 lessons.
- An idea counts as practised only if a question needs it. Being in a unit's text or title is not enough.
- **A second reader rated five lessons without seeing the first result.** The first readers found 36 missing units and the second reader 40; 29 were the same. So the total is steady
  to roughly 10%, but another reader would draw a good number of the units differently. The writer of a pack should therefore check
  the list again (C8) and not treat it as an order.
- Six missing units repeat an idea of another lesson in the same track or a neighbouring one. They are marked "counted elsewhere" and are left out of the 296.
- The times come from the player's own model (150 words a minute, 8 seconds to decide) and a simulated learner who makes no mistakes. Real learners will need longer.
