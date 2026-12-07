---
title: "Chapter 10: The Imitation Game"
description: "Alan Turing proposed comparing a computer and a person through typed answers. His imitation game made the conditions of that comparison explicit."
sidebar:
  order: 10
---

:::tip[In one paragraph]
In 1950, Alan Turing turned “Can machines think?” into a question about how well a machine could do in a game. He started with two people answering a judge's questions, then asked what would happen if a computer took one person's place. Typed messages kept the judge from using voice or appearance. Turing also proposed building a machine that could learn through teaching and experience.
:::

<details>
<summary><strong>Cast of characters</strong></summary>

| Name | Lifespan | Role |
|---|---|---|
| Alan Turing | 1912–1954 | Proposed the imitation game in *Mind* and discussed machine thinking on the BBC. |
| Max H. A. Newman | — | Took part in the BBC discussion with Turing. |
| Sir Geoffrey Jefferson | — | Raised the objection about feelings that Turing addressed in *Mind*. Also took part in the BBC discussion. |
| R. B. Braithwaite | — | Took part in the BBC discussion with Turing. |
| Ada Lovelace | 1815–1852 | Annotated a description of the Analytical Engine. Turing took up one of her observations about what it could do. |

</details>

```timeline
events:
  - date: 1947-02-20
    label: London Mathematical Society lecture on the ACE
    detail: Turing says "fair play must be given to the machine" and proposes a machine that can learn from experience.
  - date: 1948
    label: NPL report "Intelligent Machinery"
    detail: Unpublished until 1968, it describes unorganised machines that could be trained with rewards and punishments.
  - date: 1950-10
    label: '"Computing Machinery and Intelligence" in Mind'
    detail: The paper defines the imitation game, ideally played through a teleprinter, and proposes a child machine.
  - date: 1952-01-10
    label: BBC discussion recorded
    detail: Turing, Newman, Jefferson and Braithwaite discuss "Can Automatic Calculating Machines Be Said To Think?", broadcast on 14 January.
```

<details>
<summary><strong>Plain-words glossary</strong></summary>

- **Imitation game.** Turing's paper begins with a judge trying to tell a man from a woman by their answers. Turing then asks what happens when a machine replaces the man. His paper also describes a version that compares a machine with a man.
- **Teleprinter.** Turing's suggested way to send written replies between the two rooms.
- **Paper machine.** A person following written instructions to do the work of a computer by hand.
- **Discrete-state machine.** A machine that jumps from one distinct state to another, like a switch clicking from off to on.
- **Unorganised machine.** Turing's term for a network of simple parts that can be organised through training.
- **Child machine.** Turing's proposal to program a machine with the capacity to learn, then teach it and see what it learns.

</details>

Who answered your question? In Alan Turing's 1950 paper, you could ask about chess, request a poem, or pose an arithmetic problem. You had to judge from the answers that came back in writing. Turing used that constraint to ask what a computer would need to do to perform like a person.

## The precursors

On 20 February 1947, Turing described the design of the Automatic Computing Engine to the London Mathematical Society. In the lecture, he pointed out that human mathematicians sometimes make mistakes when they try new methods. He asked for the same latitude for machines. He also proposed letting a machine modify its own instructions so it could learn from experience.

In his 1948 report for the National Physical Laboratory, *Intelligent Machinery*, Turing explored how a network of simple components might acquire useful behaviour through training. He called such networks unorganised machines and suggested the infant cortex as an analogy. The report first appeared in print in 1968.

The report also describes a chess experiment played across two rooms. The player in one room receives moves from the other. Those moves come either from a chess player making their own choices or from a person following written instructions to work out each move by hand. Turing called that combination of operator and instructions a paper machine. He described the setup as an idealised account of an experiment he had done and suggested the player might have trouble telling which opponent they faced.

In the chess example, the player sees moves and tries to work out who produced them. In the 1950 paper, a judge can ask questions on any topic. The evidence the judge receives is still limited to what the other players communicate.

## The imitation game

Turing's paper appeared in the October 1950 issue of *Mind*, volume 59, issue 236, pages 433–460. It opens by asking “Can machines think?” and proposes a game with rules that make a narrower question possible.

Turing first describes a game with three people. A judge in a separate room questions two unseen players, a man and a woman, under the labels X and Y. The man tries to mislead the judge about which is which. The woman tries to help the judge get the identification right.

Turing suggests a teleprinter so that the judge can read the replies without hearing the players' voices. The separation also keeps appearance and touch out of the comparison. If the judge asks how long a player's hair is, as in Turing's example, the evidence is the written answer.

Next Turing asks what would happen if a machine took the man's place. Would the judge make the wrong identification as often as in the two-human game? The rate of mistaken judgments with two people gives him a human comparison. In §5 he describes a machine and a man as the respondents. That variation matters because a judge trying to tell a man from a woman is making a different decision from a judge trying to tell a machine from a person.

## What a computer would need to do

Turing thought a digital computer was suitable for the game because it could imitate the behaviour of other discrete-state machines. Such machines move in steps between distinct states. Think of a switch whose two states are on and off, setting aside what happens during the movement. In Section 5, Turing explains that a computer could imitate such a machine given enough storage and speed and the right program. The question then became whether a program could produce the answers the game demanded.

At the start of Section 6, Turing predicted that in about fifty years computers with roughly one billion bits of storage could hold an average judge to a correct identification rate of no more than 70 percent after five minutes of questioning. That gives the judge at least a 30 percent chance of getting the identification wrong. A judge choosing between two possibilities at random would get it wrong half the time. Turing gave no error rate for the opening man–woman game, so the forecast supplies no numerical comparison with that baseline. He separately expected that by the end of the century, educated opinion would be more willing to speak of machines thinking.

## What the answers can tell the judge

In Section 6's fourth objection, Turing takes up Geoffrey Jefferson's argument about consciousness. Jefferson asked for evidence that artistic work came from feelings or thoughts the machine experienced. Turing replied that if we required direct access to an experience as proof of thought, each of us could verify only our own thinking. In practice, he wrote, we take it for granted that other people think. He then asked how Jefferson would respond if a machine could explain its choice of words in a sonnet.

The sixth objection takes up Ada Lovelace's description of the Analytical Engine in her notes to the translation she published in 1843. As Turing quotes her there, the engine “has no pretensions to originate anything.” He considers a stronger claim, that a machine could never surprise its designer, and says that machines have often surprised him. A program's instructions can be known while some of their consequences are hard to foresee.

The judge sees only the behaviour the questions elicit. Skilful replies can make a five-minute exchange convincing even if the judge never asks about a weakness. Turing's own sample dialogue has the respondent pause before giving a wrong answer to an addition problem. An error that counts against the respondent on a maths test might help it sound human in the game.

## The child machine

How might someone build such a machine? To get a sense of the labour that might go into a program, Turing used his own rate of about a thousand digits a day. In Section 7 he imagined sixty people working for fifty years, assuming all of their work could be used. The idea of filling a store of roughly a billion bits helped set the scale of that estimate.

His alternative was to start with a simpler program, a child machine, and work on how to teach it. He separated the machine's starting design from its education and other experience. He suggested using reward and punishment signals to change how likely the machine was to repeat a behaviour. He also noted that these signals would be only part of teaching. A teacher would need other ways to communicate information.

Turing compared the cycle of designing, teaching, and trying a new version to evolution. Changes to the design played the part of mutations, and the experimenter's judgment played the part of selection. He ended by proposing two directions for research. One was to work on an abstract task such as playing chess. Another was to give a machine ways to sense the world and teach it English. He thought both deserved a try.

## The BBC discussion and later readings

On 10 January 1952, the BBC recorded a discussion titled “Can Automatic Calculating Machines Be Said To Think?” with Turing, Max Newman, Geoffrey Jefferson, and R. B. Braithwaite. The Third Programme aired it on 14 and 23 January. In the broadcast, Turing described a machine trying to convince a jury that it was human. The setup gave the listeners another way to picture a test based on the machine's answers.

Later scholarship uses the name “Turing test” for a number of proposals. A familiar version asks a judge to tell a person from a computer by questioning both of them. In their survey for the *Stanford Encyclopedia of Philosophy*, Graham Oppy and David Dowe defend that reading of Turing's intention while discussing alternatives that keep the man and woman in the design. Reading §1 alongside §5 shows where the different readings start.

:::note[Why this still matters today]
The chapter's takeaway for evaluating a conversational system is to specify who judges the exchange, what each participant can see and send, and what decision the judge must make. Turing's choice of typed messages and his five-minute forecast show how those conditions give a result its meaning. A trial designed to measure how human the replies sound can count mistaken identifications. A trial designed to measure whether replies are accurate needs a way to check their answers.
:::

## Sources

- Alan Turing, [“Lecture to the London Mathematical Society,” 20 February 1947](https://turingarchive.kings.cam.ac.uk/publications-lectures-and-talks-amtb/amt-b-1). The typescript catalogue records the date and subject. The passages on fallibility and learning appear in Andrew Hodges's [“Alan Turing,” §6](https://plato.stanford.edu/entries/turing/#BuiBra) and Jack Copeland's [“The Modern History of Computing,” on the universal machine](https://plato.stanford.edu/archives/fall2020/entries/computing-history/#UTM).
- Alan Turing, [*Intelligent Machinery*](https://turingarchive.kings.cam.ac.uk/unpublished-manuscripts-and-drafts-amtc/amt-c-11). The archive holds the draft. Jack Copeland and Diane Proudfoot discuss [Turing's networks and teaching signals](https://museum.cs.auckland.ac.nz/rutherfordjournal/article040101.html). A [preprint by Sharon Temtsin and Christoph Bartneck](https://arxiv.org/html/2608.05558v1) quotes the report's chess experiment in its opening discussion. The Stanford Encyclopedia of Philosophy explains [how the paper machine generates chess moves](https://plato.stanford.edu/entries/chinese-room/#TuriPapeMach).
- Alan Turing, [“Computing Machinery and Intelligence,” *Mind*, October 1950](https://turingarchive.kings.cam.ac.uk/publications-lectures-and-talks-amtb/amt-b-19). Read the original offprint in the archive or [the Tufts reading edition](https://www.cs.tufts.edu/comp/50cog/readings/turing.html). The game's rules are in §§1–2 and 5, objections and forecasts in §6, and the learning proposal in §7.
- Geoffrey Jefferson, [“The Mind of Mechanical Man”](https://turingarchive.kings.cam.ac.uk/publications-lectures-and-talks-amtb/amt-b-44). The archive catalogues the offprint of Jefferson's 1949 Lister Oration, which Turing quotes in §6(4).
- [*Can Automatic Calculating Machines Be Said To Think?*](https://turingarchive.kings.cam.ac.uk/publications-lectures-and-talks-amtb/amt-b-6). The Turing Digital Archive lists the broadcast dates and participants and holds the typescript. Diane Proudfoot quotes the discussion in [*IEEE Spectrum*](https://spectrum.ieee.org/what-turing-himself-said-about-the-imitation-game).
- Computer History Museum, [“Ada Lovelace”](https://www.computerhistory.org/babbage/adalovelace). The museum records her lifespan and the publication of her translation and notes in 1843.
- Graham Oppy and David Dowe, [“The Turing Test,” §3.1](https://plato.stanford.edu/entries/turing-test/#IntImiGam). The entry compares readings of the game's rules.
