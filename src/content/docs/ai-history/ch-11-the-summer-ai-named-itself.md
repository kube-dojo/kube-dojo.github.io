---
title: "Chapter 11: The Summer AI Named Itself"
description: "How a 1955 funding proposal and an unproductive 1956 summer at Dartmouth gave Artificial Intelligence its name and four credentialed organizers."
sidebar:
  order: 11
---

:::tip[In one paragraph]
The 1956 Dartmouth Summer Research Project did not invent the ideas of artificial intelligence — those came from McCulloch-Pitts, Wiener, Shannon, Turing, Solomonoff, and others. What it did was give the cluster a name, four credentialed organizers, and a fundable proposal. Most attendees came partway, produced no shared theory, and left with their pre-existing research programs unchanged. Dartmouth mattered because a thin summer meeting made an institutional label stick.
:::

<details>
<summary><strong>Cast of characters</strong></summary>

| Name | Lifespan | Role |
|---|---|---|
| John McCarthy | 1927–2011 | Assistant professor of mathematics at Dartmouth in 1955–56. Lead drafter of the August 1955 funding proposal; institutionalized the term "Artificial Intelligence" through it. Hosted the conference at Dartmouth. |
| Marvin Minsky | 1927–2016 | Junior Fellow at Harvard in Math and Neurology, soon moving to MIT. Co-organizer; wrote the proposal's "neural nets" section. One of three full-time attendees of the eight-week workshop. |
| Nathaniel Rochester | 1919–2001 | Chief architect of the IBM 701. Co-organizer; brought industrial computing weight and IBM access. The proposal's only direct industrial-research voice. |
| Claude Shannon | 1916–2001 | Bell Labs; already famous for the 1948 information-theory paper. Co-organizer; gave the proposal the star name it needed to clear Rockefeller's review. Conference attendance partial. |
| Ray Solomonoff | 1926–2009 | Independent researcher from the Technical Research Group, New York. Full-summer attendee whose contemporaneous handwritten notes are the chapter's most reliable record of what actually happened. |
| Allen Newell & Herbert Simon | 1927–1992 / 1916–2001 | Newell at RAND; Simon at Carnegie Tech. Arrived partway through the summer with a working version of the Logic Theorist program — the only substantial running demonstration of the conference. |

</details>

<details>
<summary><strong>Timeline (1955–1956)</strong></summary>

```mermaid
timeline
    title The Dartmouth Project, 1955–1956
    August 31 1955 : "A Proposal for the Dartmouth Summer Research Project on Artificial Intelligence" drafted : Cover page lists McCarthy (Dartmouth), Minsky (Harvard), Rochester (IBM), Shannon (Bell Labs)
    September 2 1955 : Proposal sent to the Rockefeller Foundation
    Spring 1956 : Rockefeller approves approximately 7,500 dollars against the 13,500-dollar request
    June 18 1956 : Workshop begins at Dartmouth College, Hanover, New Hampshire
    August 17 1956 : Solomonoff delivers the final talk; workshop concludes after eight weeks
```

</details>

<details>
<summary><strong>Plain-words glossary</strong></summary>

- **Dartmouth Summer Research Project on Artificial Intelligence** — The eight-week workshop convened at Dartmouth College in 1956. The first event whose proposal used the phrase "Artificial Intelligence" as a research-programme label. It did not adopt a unified theory or publish proceedings.
- **Cybernetics** — Norbert Wiener's 1948 framework for control and communication in animals and machines. McCarthy's choice of "Artificial Intelligence" distinguished the Dartmouth agenda from Wiener's existing banner.
- **Logic Theorist** — Newell and Simon's 1956 program demonstrated at Dartmouth. It searched for proofs of theorems from *Principia Mathematica*. The summer's only substantial running demonstration; ahead of the organizers' less concrete agenda.
- **Information theory** — Claude Shannon's 1948 mathematical theory of communication. One of the older banners the proposal drew on without folding the new field into.
- **McCulloch-Pitts neuron** — Warren McCulloch and Walter Pitts's 1943 model of an artificial neuron as a binary logical gate. The intellectual ancestry of the proposal's "neural nets" topic.
- **Inductive inference** — Solomonoff's research programme on machine learning from data, developed both before and after the summer. His Dartmouth talks introduced what would become algorithmic probability.
- **Rockefeller Foundation** — The American philanthropic foundation that approved roughly 7,500 dollars of the proposal's 13,500-dollar ask. Rockefeller's willingness to fund the proposal — chiefly on the strength of Shannon's name — turned a private memo into a sponsored event.

</details>

# Chapter 11: The Summer AI Named Itself

In the summer of 1956, a small group of mathematicians, engineers, and young computer researchers gathered at Dartmouth College in Hanover, New Hampshire. The later shorthand would make the event sound like a clean beginning: Artificial Intelligence was born at Dartmouth. The documents tell a more exact story. The ideas had arrived earlier, from McCulloch and Pitts, Wiener, Shannon, Turing, and other researchers already trying to connect logic, communication, nervous systems, and machines.

Dartmouth did something narrower and, in institutional terms, more durable. It gave those scattered ambitions a name, put four recognizable signatures behind it, and wrapped the whole thing in a foundation proposal. The summer itself did not produce a common theory, a proceedings volume, or a shared program. Its achievement was not invention. It was naming and credentialing.

## The Proposal as Institutional Artifact

The central document was not a manifesto published to the world. It was a funding proposal. Dated August 31, 1955, and sent to the Rockefeller Foundation in early September, "A Proposal for the Dartmouth Summer Research Project on Artificial Intelligence" carried four names across its cover: John McCarthy of Dartmouth, Marvin Minsky of Harvard, Nathaniel Rochester of IBM, and Claude Shannon of Bell Labs. The mixture mattered. McCarthy provided the local host and the phrase. Minsky connected the project to mathematical neurology and the McCulloch-Pitts lineage. Rochester brought industrial computing weight from IBM. Shannon brought the authority of information theory and Bell Labs.

:::note
> "We propose that a 2 month, 10 man study of artificial intelligence be carried out during the summer of 1956 at Dartmouth College in Hanover, New Hampshire."

The opening sentence frames AI as a fundable summer study; the attendance pattern shrank, but the title survived.
:::

The proposal's first move was to compress a large philosophical wager into an administrable research program. Its opening conjecture was that learning, and other features of intelligence, could in principle be described precisely enough for a machine to simulate them. That was not a small claim. But in the proposal it appeared as the premise for a summer project, not as the conclusion of a completed science. The tone was practical: assemble a small group, give them two months, and see how far they could push the problem.

The proposed setting was specific: Dartmouth College, Hanover, New Hampshire, in the summer of 1956. The proposed scale was also specific: a two-month, ten-man study. That number is important because it records the organizers' institutional imagination before the messy reality of attendance intervened. The proposal imagined a concentrated working group. The summer became a rotating gathering, with only a few people present throughout.

The form of the proposal mattered as much as the claims inside it. It translated philosophical questions into a format a foundation could evaluate: personnel, dates, place, budget, and topics. Questions that had previously appeared in papers on nervous systems, feedback, communication, computability, and mathematical logic were now presented as an organized research program. That translation did not make the underlying problems easier. It made them administrable.

The document also listed the research areas that made "Artificial Intelligence" plausible as a category rather than a slogan. Its seven topics were automatic computers, programming computers to use language, neuron nets, the size of a calculation, self-improvement, abstractions, and randomness and creativity. The list gathered several lineages that had not yet become one field. Automatic computers pointed to the stored-program machinery that had just become real. Language programming pointed toward symbolic manipulation and the problem of making machines operate on human-like representations. Neuron nets pulled in the McCulloch-Pitts tradition. The size of a calculation gestured toward computational complexity before the modern field had settled its name. Self-improvement and abstraction made the project sound less like mechanical calculation and more like reasoning. Randomness and creativity acknowledged that intelligence could not be reduced to rote execution.

Read as a document, the list is revealing because it is not a syllabus for a mature discipline. It is a map of unresolved claims. Some topics are about hardware, some about programming, some about mathematical limits, and some about behavior that would have been difficult even to define cleanly. The proposal did not prove that these belonged together. It asserted that they were close enough to study under one roof, for one summer, with one funder.

The budget made the same point in institutional form. The organizers asked Rockefeller for 13,500 dollars. Secondary histories generally report that the award was smaller, roughly 7,500 dollars, and the primary Rockefeller disbursement record remains the missing anchor. Even the requested amount tells the scale. This was not a national laboratory program or a military crash project. It was a modest foundation-funded summer study, built around travel, salaries, and the credibility of the people asking.

The modesty is easy to lose because the later phrase became so large. Nothing in the budget suggests an event that already knew it would become an origin story. The proposal reads more like a bid to create a temporary zone of permission: bring the right people together, suspend ordinary academic schedules for a summer, and see whether a set of hard problems could be made precise enough to attack.

Shannon's own planned participation, as described in the proposal, was partial. That detail cuts against the simplified image of four organizers gathered together all summer and jointly designing a field. Even before the grant was awarded, the project was a loose institutional arrangement. The proposal promised a concentrated attack on intelligence by machine. What it actually secured was smaller: a place, a little money, a title, and a roster convincing enough to make the title fundable.

That is why the proposal belongs at the center of the chapter. It is the place where the later myth can be checked against paper. On paper, Dartmouth was ambitious, orderly, and fundable. In practice, it would become partial, uneven, and thin. The distance between those two versions is not an embarrassment to explain away. It is the historical mechanism by which a modest summer project became a field name.

## The Naming Decision

The most consequential phrase in the proposal was its title. "Artificial Intelligence" now sounds inevitable because the field inherited it. In 1955 it was a choice among competing labels, each of which carried an existing community and an existing set of assumptions. The verified record does not require claiming that McCarthy was the first person ever to put the phrase on paper. The safer claim is stronger for this chapter: the proposal institutionalized the phrase as the name of a research program.

The available alternatives show what the name did. One possible label was "cybernetics," the word Norbert Wiener had made famous after 1948 for the study of control and communication in animals and machines. Cybernetics had prestige, a public identity, and a broad intellectual reach. It also carried the feedback-control vocabulary and analog-machine orientation that McCarthy did not want to inherit as the frame for digital symbol manipulation. Grace Solomonoff's synthesis, paraphrasing McCorduck's McCarthy interview, reports that McCarthy wanted a neutral name that avoided the cybernetics camp, avoided a narrow automata-theory framing, and avoided accepting Wiener as the field's guru or spending the project arguing with him. That should not be turned into a story about Wiener's character. The documented point is about disciplinary ownership. Calling the summer "cybernetics" would have placed it under an existing banner.

"Automata theory" was another possible name. It had mathematical seriousness and an obvious link to machines. But it was also narrow. It suggested formal devices and state transitions more than learning, language, abstraction, or creativity. The Dartmouth proposal wanted the machinery of automatic computation, but it did not want the whole enterprise to sound like a branch of automata theory. The organizers were asking a foundation to fund a study of intelligence, not merely a workshop on formal machines.

"Complex information processing" was closer to what Allen Newell and Herbert Simon were doing. It described symbol systems, organized procedures, and problem solving without sounding biological. But it was cumbersome as a field name, and it belonged too closely to one research program. If "cybernetics" risked surrendering the project to Wiener, "complex information processing" risked making it sound like Newell and Simon's vocabulary had absorbed everyone else's agenda. The Dartmouth proposal needed a title broad enough for McCarthy's abstraction, Minsky's neural interests, Rochester's computing machinery, Shannon's information-theoretic authority, and the still-unsettled work of researchers such as Ray Solomonoff.

The informal phrase "thinking machines" was available too. It had public force, but it carried the wrong kind of vagueness. Turing had already shown how hard it was to ask whether machines could think without sinking into arguments over the word "think." Dartmouth's title made a different move. "Artificial" admitted the made thing. "Intelligence" preserved the ambition. Together they produced a research label that could travel through proposal forms, department conversations, paper titles, and later funding channels.

The new label also made room for disagreement. A cyberneticist, a logician, a computing engineer, and a psychologist might all quarrel over what intelligence was, but they could recognize that a machine-language project, a theorem prover, a neural model, and a self-improving program were now being invited into the same conversation. The name did not settle the argument. It made the argument institutionally portable.

"Neutral" did not mean empty. The phrase carried a claim that intelligence could be made, simulated, or reproduced by artifacts, and that this possibility deserved its own research program. But it was neutral in the local politics of 1955. It did not require the organizers to call themselves cyberneticists. It did not narrow the agenda to automata. It did not ask every participant to adopt Newell and Simon's terminology before they had even arrived.

That is why the naming decision matters even if the summer itself was thin. A field name is not just a description. It is a sorting device. It tells funders which proposals belong together. It tells young researchers which conferences, labs, and mentors form a path. It tells rivals what they are arguing against. McCarthy's phrase did not create the prior work of Turing, Wiener, Shannon, McCulloch, Pitts, Minsky, Rochester, Solomonoff, Newell, or Simon. It created a container in which pieces of that work could be recognized as part of a common, fundable project.

The chapter therefore has to resist two opposite errors. It would be wrong to treat the phrase as a magic incantation that brought AI into being. It would also be wrong to treat the phrase as cosmetic. In mid-century research culture, names mattered because institutions needed categories before they could allocate money, space, students, and prestige. "Artificial Intelligence" was a boundary marker. It gave the organizers a way to gather machine reasoning, learning, language, abstraction, and creativity without submitting the whole agenda to cybernetics, automata theory, or any single participant's vocabulary.

This is also why the question of first use matters less than it first appears. If some earlier printed use of "Artificial Intelligence" eventually surfaces, Dartmouth's role would still stand in the form the evidence supports. The summer project did not have to coin a phrase in absolute isolation to change the field. It had to place the phrase in an institutional document that other people could remember, repeat, and organize around.

The name also did a kind of future-facing work. It gave later researchers a way to look backward and select ancestors. Turing could become an AI precursor, even though he had not used the Dartmouth label in 1950. Cybernetics could become a neighboring movement rather than the parent field. The McCulloch-Pitts neuron could be folded into AI history without making all AI a branch of neural modeling. A name reorganizes the past as well as the future.

## Who Came and What They Did

The proposal promised a two-month, ten-man study. The summer that followed ran for about eight weeks, from June 18 to August 17, 1956, according to Ray Solomonoff's contemporaneous notes as synthesized by Grace Solomonoff. The often repeated shorter version of the event misses the rhythm that mattered most: people did not all arrive together, stay together, and produce together. They came for different stretches.

Three people were present for the whole eight weeks: McCarthy, Minsky, and Ray Solomonoff. McCarthy was the host and central organizer. Minsky, still early in his career, carried the neural-net and mathematical-neurology lineage into the room. Solomonoff, the only non-organizer present throughout, became especially important to historians because his notes preserve the workshop's actual shape more reliably than later myth does.

Other participants appeared in a more partial pattern. Trenchard More attended three of the eight weeks in place of Rochester, who was occupied with IBM 704 work. Shannon's planned participation had already been described in the proposal as limited by other commitments, and secondary accounts treat his actual attendance as partial as well. This rotating pattern matters because it explains some of the summer's later reputation. A steady research group can accumulate a shared vocabulary, assign tasks, and revise results together. A rotating summer project is more likely to become a series of presentations, arguments, and private continuations of work already underway.

More's substitution is a small detail with large interpretive value. Rochester's IBM connection was one of the proposal's credentials, but industrial computing also meant obligations elsewhere. The people whose names made the summer fundable were not all free to spend two months in Hanover. The workshop therefore depended on representation as much as presence: a famous organizer's signature, a student's attendance, a topic carried forward even when the principal figure was absent.

The most famous arrival was Newell and Simon's. By the time they came to Dartmouth, they were not merely speculating about intelligent machines. They had a working Logic Theorist, a program designed to prove theorems in symbolic logic. The precise in-room demonstration details remain less firmly anchored than the proposal and attendance chronology, so the responsible phrasing is cautious: attendee histories describe the Logic Theorist as the summer's substantial running program, the concrete exception to a meeting otherwise dominated by plans and arguments. Its full story belongs to the next chapter. Here its role is structural. It shows that some of the strongest work associated with Dartmouth was not produced by the Dartmouth summer. It arrived there.

That arrival sharpened the contrast between proposal and practice. The proposal had listed problems that might be attacked. Newell and Simon brought evidence that at least one line of attack had already crossed from speculation into executable procedure. For the organizers, that made the summer more interesting. For historians, it makes the causal story more complicated. Dartmouth did not cause the Logic Theorist; it helped place the Logic Theorist inside a newly named category.

That distinction is central to the chapter's argument. Newell and Simon did not need Dartmouth to imagine automated reasoning. Solomonoff did not need Dartmouth to begin thinking about inductive inference. Minsky did not need Dartmouth to connect computation to neural models. Shannon did not need Dartmouth to legitimize information theory. The summer did not create these research programs. It put them, briefly and unevenly, under a shared sign.

The absence of a shared machine also limited what the group could do together. The proposal spoke broadly about automatic computers, but the summer was not organized around a common Dartmouth computer on which everyone could run experiments. The important machines were elsewhere, attached to institutions and local practices. Secondary histories describe Newell and Simon's work as tied to RAND's JOHNNIAC and their own programming environment, though the precise machine attribution awaits an extracted primary anchor. IBM's machines shaped Rochester's world. McCarthy's later programming-language work had not yet produced LISP. There was no common software medium in which the group could jointly build what the proposal imagined.

That infrastructure gap kept the summer close to conversation. A participant could describe a program, a proof strategy, a machine architecture, or a mathematical hope. But the group did not share the kind of everyday technical substrate that later laboratories would take for granted: terminals, languages, libraries, example problems, and enough local machine time to iterate together. The distance between ideas and executable collaboration remained large.

So the actual summer looks less like a laboratory and more like a temporary crossing point. It gathered ambitions, not an integrated apparatus. It brought together a host, a few full-time attendees, several partial visitors, and at least one already-working program. That is enough to make the meeting historically important. It is not enough to make it the place where the science of AI began.

Solomonoff's presence is especially useful for keeping that picture grounded. Because he stayed for the whole period and left notes that later researchers could compare with Minsky's and More's, the workshop can be reconstructed as an event with dates, attendance patterns, and substitutions rather than as an origin legend. The more precise the attendance record becomes, the less plausible the clean founding story looks.

## The Unproductive Summer

Measured by the proposal's ambition, the Dartmouth summer was not especially productive. It did not generate a proceedings volume. It did not settle a definition of intelligence. It did not produce a jointly authored theory, a common programming language, or a shared machine architecture. Later accounts repeatedly describe a meeting whose participants mostly left with the research programs they had brought with them.

This does not mean nothing happened. It means the event's real output was not the kind of output the proposal's opening conjecture seemed to promise. The proposal had framed intelligence as a set of features that could be precisely described and simulated. The summer did not deliver those descriptions. It exposed how far apart the component problems still were. Language, learning, abstraction, neural modeling, theorem proving, creativity, and the size of computation could all be placed under one title, but a title was not a theory.

The partial-attendance pattern made that gap worse. With only McCarthy, Minsky, and Solomonoff present throughout, the workshop could not operate as a stable ten-person collaboration. Visitors brought their own problems, reported their own progress, and left. Shannon's limited availability, Rochester's absence from much of the summer, and More's substitution for part of Rochester's role all made the event less cohesive than the proposal's neat roster implied.

The lack of cohesion also helps explain why no single participant's vocabulary immediately conquered the rest. Newell and Simon could continue speaking of complex information processing. McCarthy could continue toward symbolic representation and later LISP. Minsky could continue along lines that mixed neural models, learning, and symbolic questions. Solomonoff could continue his own work on induction. The summer did not erase these paths. It let them coexist under a new sign without requiring immediate unification.

Nor was there a mature shared infrastructure waiting to absorb the discussions. No LISP, no standard AI programming environment, no portable corpus of examples, and no agreed benchmark connected the participants' work. Even the Logic Theorist, the most concrete symbol of the summer, belonged to Newell and Simon's pre-existing trajectory. It could inspire argument and attention, but it did not become the common project of the group.

The absence of proceedings has a second effect. It leaves the later story dependent on proposals, notes, memoirs, and interviews rather than on a published artifact that could be read as the summer's collective statement. That makes the title of the proposal unusually powerful. When a meeting produces little formal output, the document that announced it can become the cleanest surviving object.

The mythology of Dartmouth is therefore easiest to understand if the summer is judged by the wrong metric. If the question is "Where did AI's ideas first appear?", Dartmouth comes too late. Neural abstraction, cybernetic control, information theory, symbolic computation, and Turing's behavioral framing were already in motion. If the question is "Where did a summer group solve intelligence?", Dartmouth did not do that either. But if the question is "Where did a set of scattered machine-intelligence ambitions receive a durable institutional name?", Dartmouth becomes decisive.

That correction is not a takedown. Failed productivity can still produce institutional consequences. Research fields are not built only by discoveries. They are also built by labels, proposals, workshops, lists of topics, and the reputations of people who can persuade funders that a problem deserves a budget line. The summer's weakness as a working group is part of why the naming function stands out so clearly. Almost nothing else from the event can carry the historical weight that later memory placed on it.

There is a useful discipline in leaving the summer this small. If the historian tries to make Dartmouth produce a theory, the record fights back. If the historian lets it be a lightly funded, partially attended, underproductive meeting, its importance becomes easier to see. A thin event can still be a strong hinge when it changes the labels through which later work is recognized.

This also keeps credit from being misassigned. The pre-Dartmouth traditions do not need to be erased so that Dartmouth can matter. Turing's question, Wiener's cybernetic frame, Shannon's mathematical communication theory, McCulloch and Pitts's logical neurons, and Solomonoff's emerging work on induction all remain part of the ancestry. Dartmouth's failure to synthesize them in 1956 is evidence of their depth, not proof that the meeting was pointless.

## What Dartmouth Made Durable

The aftermath is where Dartmouth did its work. A small Rockefeller-backed summer project became, in memory and institutional practice, the place where "Artificial Intelligence" acquired its public standing as a research label. The label did not spread because the summer had solved its agenda. It spread because the proposal and workshop made the agenda legible.

The four organizers helped make that legibility stick. McCarthy, Minsky, Rochester, and Shannon were not interchangeable names on a flyer. They represented Dartmouth mathematics, Harvard mathematical neurology, IBM computing machinery, and Bell Labs information theory. That mix gave the proposal a credibility no single young researcher could have supplied alone. It also meant that the phrase "Artificial Intelligence" entered circulation attached to institutions that funders and later students could recognize.

This is the credentialing side of Dartmouth. McCarthy's phrase gained force because it was not merely his private preference. It appeared on a formal proposal with four signatories, a foundation audience, a budget, a date, a place, and a research list. The document did the bureaucratic work that intellectual ideas cannot do by themselves. It made "AI" something one could apply for, attend, cite, and later claim lineage from.

The summer also helped separate the new label from older banners without fully severing the ideas underneath. Cybernetics continued. Automata theory continued. Information theory continued. Neural models continued. What changed was that a particular cluster of digital, symbolic, learning-oriented, and language-oriented ambitions had a name that did not belong wholly to any one of those older fields. By the early 1960s, secondary histories describe "Artificial Intelligence" as the increasingly established label for much of this work, though the exact paper-title and curriculum chronology still needs more primary anchoring than this chapter should pretend to have.

James Moor's fiftieth-anniversary framing is useful here because it treats Dartmouth less as a technical breakthrough than as the beginning of a self-conscious community. That is the defensible version of the familiar origin story. A community can begin before it has a settled theory. It can begin when people who were already working near one another acquire a shared label, a remembered gathering, and a small set of names through which outsiders can identify the area.

ARPA's later support for AI research belongs to a later chapter, and the specific program documents should not be smuggled into this one without their own anchors. But the broad institutional pattern is visible in the sources on Cold War computing. Funders did not simply buy ideas; they bought organized problems, named communities, and credible people. Dartmouth helped supply all three. It made machine intelligence easier to recognize as a line of research distinct from general computing, control engineering, mathematical logic, or psychology.

This does not make the later funding path automatic. A name can fail. A workshop can be forgotten. A proposal can disappear into an archive. Dartmouth mattered because the people attached to it kept working in institutions able to amplify the term. McCarthy and Minsky would become especially visible in the academic AI world. Rochester kept the industrial-computing connection in view. Shannon's name continued to lend retrospective authority even where his own summer participation was limited.

The same pattern helps explain why the summer's unproductiveness did not disqualify it from memory. Later communities often remember the moment when they acquired a name more vividly than the dispersed labor that made the name plausible. That memory can be misleading, but it is not random. A name gives a community a calendar. It gives anniversaries something to commemorate and textbooks a place to pause.

The Logic Theorist shows the same point from the research side. Newell and Simon's program was not a product of Dartmouth, but Dartmouth gave their work a stage within the emerging AI category. The next chapter will follow that program on its own terms: theorem proving, symbolic search, and the claim that a machine had performed a task associated with human reasoning. Here the important point is placement. A working theorem-proving program could now be read not merely as a clever computing project, but as evidence for "Artificial Intelligence."

McCarthy's later work would make the vocabulary more operational. LISP, time-sharing, and symbolic AI are out of scope for this chapter, but they show why the Dartmouth label survived the disappointment of the summer. The name attached itself to people who went on building labs, languages, programs, and curricula. Once that happened, the naming event could be remembered as an origin even though the intellectual origins were older and more distributed.

There is a temptation to tidy this into a heroic origin scene: four men name the field, brilliant visitors arrive, the future opens. The evidence resists that shape. Attendance was partial. The budget was modest. The output was thin. Some of the strongest ideas were older than the meeting; some of the strongest programs came from outside the organizers' plan. Nor should the chapter overcorrect by calling Dartmouth irrelevant. Historical importance does not always look productive while it is happening.

The better formulation is more modest and more useful. Dartmouth did not create intelligence as a machine problem. It did not create computation, neural modeling, control theory, symbolic logic, or theorem proving. It forcefully staged a community name. From then on, researchers could attach their work to "AI" and have that attachment mean something to outsiders.

Dartmouth's durable achievement was institutional condensation. It condensed prior lines of thought into a fundable name. It condensed four credentials into a recognizable organizing group. It condensed a scattered set of machine-intelligence problems into seven topics that could be printed on a proposal and defended to a foundation. It condensed a disappointing summer into a later origin story.

The word "condensation" matters because it avoids the false choice between invention and irrelevance. Dartmouth was not where the intellectual ingredients were created. It was where enough of them were compressed into a form that institutions could carry. That form was imperfect, selective, and retrospective. But it endured in a way the summer's actual working output did not.

That endurance is the honest measure of the event. Not the number of theorems proved in Hanover. Not the number of programs written there. Not the number of definitions agreed. The measure is that a phrase attached to a modest proposal became the name under which later laboratories, papers, students, and funders could recognize one another.

That origin story needs qualification, not erasure. Artificial Intelligence was not born from nothing in Hanover. The field had parents, cousins, and rival households already: logical neurons, cybernetics, information theory, universal computation, behavioral tests, inductive inference, and practical stored-program machines. Dartmouth gave this family of ideas a new surname. Once it had one, institutions could file it, fund it, teach it, and argue over it.

The next chapter turns from naming to demonstration. Newell and Simon's Logic Theorist did not wait for Dartmouth to invent AI; it arrived with its own proof-making machinery and its own vocabulary of complex information processing. But after Dartmouth, that machine could be received as something more than an isolated theorem-proving trick. It could be received as the first great exhibit in a newly named field.

:::note[Why this still matters today]
Every research lab named "AI" — every paper title that calls a programme "artificial intelligence" rather than "machine learning," "decision systems," or "applied statistics" — carries forward the labelling decision four men made on a 1955 proposal. The decision was not innocent. It defined a programme by what it was not (cybernetics, automata theory, complex information processing) as much as by what it was. The pattern repeats whenever a working community needs funders, students, and rival programmes to recognise it as a coherent line. Naming is institutional infrastructure. Dartmouth's durable contribution was less a research result than a category that organisations could thereafter file, teach, and argue over.
:::

## Sources

### Primary
- **McCarthy, Minsky, Rochester, Shannon, "A Proposal for the Dartmouth Summer Research Project on Artificial Intelligence," August 31, 1955. URL: http://jmc.stanford.edu/articles/dartmouth/dartmouth.pdf**
- **Ray Solomonoff Papers, Solomonoff Archive. URL: http://world.std.com/~rjs/**
- **Allen Newell and Herbert Simon, "The Logic Theory Machine — A Complex Information Processing System," IRE Transactions on Information Theory, vol. IT-2, no. 3 (September 1956), pp. 61-79.**

### Secondary
- **Grace Solomonoff, *Ray Solomonoff and the Dartmouth Summer Research Project in Artificial Intelligence, 1956* (`dartray.pdf`, Solomonoff Archive). URL: https://raysolomonoff.com/dartmouth/dartray.pdf (verified 2026-04-27)**
- **Pamela McCorduck, *Machines Who Think* (W. H. Freeman, 1979; 2nd ed. A K Peters, 2004).**
- **Daniel Crevier, *AI: The Tumultuous History of the Search for Artificial Intelligence* (Basic Books, 1993).**
- **Nils J. Nilsson, *The Quest for Artificial Intelligence* (Cambridge University Press, 2010).**
- **James Moor, "The Dartmouth College Artificial Intelligence Conference: The Next Fifty Years," *AI Magazine* vol. 27, no. 4 (Winter 2006), pp. 87-91.**
- **Paul N. Edwards, *The Closed World: Computers and the Politics of Discourse in Cold War America* (MIT Press, 1996).**
