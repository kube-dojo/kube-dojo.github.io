---
title: "Chapter 1: The Laws of Thought"
description: "In 1854, a self-taught mathematician published a calculus of reasoning that reduced the operations of logic to algebraic equations, arguing that human thought is fundamentally dichotomous."
sidebar:
  order: 1
---

:::tip[In one paragraph]
In 1854, the self-taught Lincoln mathematician George Boole published *An Investigation of the Laws of Thought*, arguing that reasoning itself obeys mathematical laws. From a small symbolic vocabulary, he built a calculus of classes and propositions on paper. Its partial treatment of addition would become the pressure point from which modern Boolean algebra emerged.
:::

<details>
<summary><strong>Cast of characters</strong></summary>

| Name | Lifespan | Role |
|---|---|---|
| George Boole | 1815–1864 | Self-taught Lincoln mathematician; chair of mathematics at Queen's College, Cork (1849); author of *An Investigation of the Laws of Thought* (1854). |
| Mary Everest Boole | 1832–1916 | Boole's wife (married 1855); after his death, librarian at Queen's College, London; mathematics educator; inventor of "curve stitching." |
| Augustus De Morgan | 1806–1871 | London mathematician; near-contemporary witness to Boole's work, recorded as writing that Boole had "got hold of the true connection of algebra and logic." |
| Duncan F. Gregory | 1813–1844 | Founding editor of the *Cambridge Mathematical Journal*; helped Boole bring his early mathematical work into print. |
| John Ryall | — | Vice-President and Professor of Greek at Queen's College, Cork; dedicatee of *Laws of Thought*; Mary Everest's uncle on her mother's side. |
| William Stanley Jevons | 1835–1882 | British logician who proposed an inclusive `+` to Boole in 1863; his *Pure Logic* bears an 1864 title page and a November 1863 preface. |

</details>

```timeline
events:
  - date: 1815-11-02
    label: George Boole is born in Lincoln
  - date: 1834
    label: Boole opens a school
    detail: He opens his own school in Lincoln to support his parents.
    when: Mid-1830s
  - date: 1844
    label: Royal Medal for Boole
    detail: The Royal Society records the award for his memoir on a general method in analysis.
  - date: 1845
    label: Queen's Colleges Act
    detail: The act provides for the college that opens in Cork in 1849.
  - date: 1847
    label: The Mathematical Analysis of Logic
  - date: 1849
    label: Boole is appointed at Cork
    detail: Queen's College Cork opens that year.
  - date: 1853-11-30
    label: Boole dates his preface
    detail: He gives his address as 5 Grenville-place, Cork.
  - date: 1854
    label: The Laws of Thought
    detail: Walton & Maberly publishes the book in London.
  - date: 1855
    label: Boole marries Mary Everest
  - date: 1857
    label: Boole elected to the Royal Society
  - date: 1864-12-08
    label: Boole dies in Ballintemple
    detail: He dies of pneumonia at the age of forty-nine.
```

<details>
<summary><strong>Plain-words glossary</strong></summary>

- **Algebra of logic** — A system in which logical reasoning is performed by symbol manipulation, the way arithmetic algebra performs numerical reasoning. Boole's 1854 book is the founding text.
- **Class** — In Boole's vocabulary, the collection of objects that a name picks out. "Men" is a class; "white things" is a class; "white sheep" is the class of objects that belong to both.
- **Calculus (Boole's sense)** — Not differential calculus. Boole uses the word in its older meaning: a system of symbolic computation, a method for getting from premises to conclusions by mechanical manipulation of signs.
- **Universe of discourse** — The class containing every object in the domain under discussion. Boole assigned the symbol $1$ to it, and $0$ to its opposite, the empty class ("Nothing").
- **Law of duality / idempotent law** — Boole's name for the equation $x^2 = x$: intersecting any class with itself returns the class unchanged. The modern name "idempotent law" was given by the Harvard mathematician Benjamin Peirce in 1870.
- **Strict-disjoint addition** — In Boole's 1854 system, $x + y$ was defined only for classes with no shared member. For overlapping classes he wrote $x + y(1 - x)$ as a separate workaround. Jevons later replaced the partial $+$ with an inclusive one (under which $x + x = x$), and modern Boolean algebra followed.

</details>

<details>
<summary><strong>The math, on demand</strong></summary>

The whole of Boole's symbolic system in *Laws of Thought* runs on a short list of equations.

- **Law of duality (the fundamental equation):** $x^2 = x$. Intersecting any class with itself yields the class unchanged. Boole identified this as the algebraic form of Aristotle's principle of contradiction.
- **Complement (logical NOT):** $1 - x$. Subtraction from the universal class produces the class of everything not in $x$.
- **Contradiction:** $x(1 - x) = 0$. Equivalent to $x^2 = x$ by expansion. No object belongs both to a class and to its complement.
- **Strict-disjoint sum:** $x + y$ — defined only when $x$ and $y$ share no member. Equation (3) of Chapter II §11.
- **Inclusive-OR workaround:** $x + y(1 - x)$ — Boole's own construction (Chapter IV §§7-8) for the case where the two classes overlap: $x$, plus the part of $y$ that does not already lie inside $x$.
- **Jevons's proposal and *Pure Logic*:** In 1863 Jevons proposed $x + x = x$ by redefining $+$ as inclusive disjunction. Boole rejected this change. Jevons developed his alternative in *Pure Logic*, whose title page is dated 1864.

</details>

George Boole was born on November 2, 1815, in the small cathedral city of Lincoln, Lincolnshire, England. His father was a tradesman of very limited means whose true and serious avocations were the pursuit of mathematics and the construction of optical instruments. In a household where formal academic pathways were financially out of reach, the elder Boole instructed his son in elementary mathematics and the use of optical devices. A friendly Lincoln bookseller helped the boy with Latin grammar, but beyond these initial foundations, the younger Boole was largely self-taught. Biographers recount a schoolboy translation that reached a local newspaper, though they disagree on the details. Macfarlane describes Horace at twelve; MacTutor gives a Greek poem at fourteen. UCC's bibliography lists *Ode to the Spring* in the *Lincoln Herald* on May 28, 1830. The story survives in differing accounts, not as one securely dated episode.

Between the ages of sixteen and twenty, Boole worked as an assistant teacher, first at Doncaster in Yorkshire and then at Waddington near Lincoln. He devoted his sparse leisure hours to the study of modern languages and patristic literature, teaching himself Greek, German, and French. In his twentieth year, in order to support his ageing parents, he opened his own school in Lincoln; MacTutor dates that opening to 1834, when he was nineteen. Amidst the daily demands of school-teaching, Boole's intellectual focus shifted firmly back to mathematics. Working alone in the original French, he began to study Pierre-Simon Laplace's *Mécanique céleste* and Joseph-Louis Lagrange's *Mécanique analytique*. Out of the meticulous notes he took while working through Lagrange, his first mathematical memoir began to take shape.

He soon found an advocate in Duncan F. Gregory, the founding editor of the *Cambridge Mathematical Journal*, who helped the provincial schoolmaster bring his early work into print. Gregory and others in the Cambridge circle recognised Boole's talent and suggested he take the regular mathematical course at the university. Boole declined; he could not afford to leave his parents or the school that sustained them. Working entirely outside the university system, he submitted a memoir on a general method in analysis—applying the algebraic "separation of symbols" technique to differential equations with variable coefficients—which was published in 1844 in the *Transactions of the Royal Society of London*. The Royal Society's catalogue records the distinction as its 1844 Royal Medal. Three years later, in 1847, he published a slim volume titled *The Mathematical Analysis of Logic*, his first foray into the algebra of reasoning.

The slim volume had a specific occasion. Sir William Hamilton of Edinburgh and Augustus De Morgan of London were quarrelling publicly over what came to be called the *quantification of the predicate* — whether logic should formally distinguish "all men are mortal" from "all men are some-mortals" — and the dispute had given the long-quiet question of logic-as-algebra new currency. Boole's *Mathematical Analysis of Logic* answered the technical question by treating logic itself as an algebra, in which the quantification problem dissolved into a routine of symbolic manipulation. De Morgan was the most-qualified British contemporary witness to what Boole was attempting. In a letter to Sir William Rowan Hamilton — the Irish mathematician, not the Edinburgh philosopher of the quantification dispute — preserved by Macfarlane some sixty-three years later, De Morgan wrote that he would "be glad to see his work out, for he has, I think, got hold of the true connection of algebra and logic." That phrase — a private compliment to a colleague — is as close as the verified record comes to a contemporary verdict on what Boole was about to publish.

In 1849, the Lincoln schoolmaster became a professor at the newly opened Queen's College, Cork, in Ireland. It was one of three non-denominational Queen's Colleges established under legislation passed in 1845; Cork's charter dated from December of that year. Four years after his appointment, Boole dated the preface to *Laws of Thought* November 30, 1853, giving his address as "5, Grenville-place, Cork." The next stage of his work would appear in print the following year.

## The Calculus of Classes

In 1854, the London firm of Walton & Maberly published *An Investigation of the Laws of Thought, on which are founded the Mathematical Theories of Logic and Probabilities*. It was dedicated to Dr. John Ryall, the Vice-President and Professor of Greek at Queen's College, Cork. In its opening chapter, Boole laid out an ambitious, unifying design statement: "to investigate the fundamental laws of those operations of the mind by which reasoning is performed; to give expression to them in the symbolical language of a Calculus."

In Chapter II, "Of Signs in General, and of the Signs Appropriate to the Science of Logic in Particular," Boole established the infrastructure of his system on the printed page. Proposition I, in the fourth section, gives the enumeration in his own words: "All the operations of Language, as an instrument of reasoning, may be conducted by a system of signs composed of the following elements" — first, literal symbols such as $x$ and $y$, representing things or classes of things; second, signs of operation — $+$, $-$, and $\times$ — by which these conceptions are combined or resolved; third, the sign of identity, $=$. Three classes of element, the third of them a single symbol. The whole calculus would be built from this short list.

The move on which the rest of the book depends is the move from a *name* to a *class*. Boole began with words. The substantive "men" picks out, in language, the people who fall under that name; the adjective "good," in "good things," picks out the objects to which the quality applies. Boole's first formal step was to treat both — substantive and adjective alike — as picking out the same kind of thing: a class, the collection of objects to which the word, or the combination of words, refers. Once a noun and an adjective alike denoted classes, the operations of language became operations on classes, and operations on classes admitted an algebra. The leap is small in form and immense in consequence: it is the turn that makes everything in the rest of the book possible.

Boole demonstrated it with what would become his most famous worked example. "Let $x$ represent 'all men,' or the class 'men,'" he wrote in section 6 of Chapter II. If $x$ alone stands for "white things," and $y$ stands for "sheep," then let $xy$ stand for "white sheep." This operation of multiplication represented the logical intersection of two classes, gathering only the objects to which both names apply. From this definition Boole swiftly derived, as equation (1) of section 7, that the multiplication of literal symbols is commutative: $xy = yx$. The order in which the mind conceptually combines "white" and "sheep" does not change the resulting class. The proof is not by inspection but by the meaning of intersection itself: a thing belongs to "white sheep" if and only if it belongs to "sheep that are white," because the two phrases pick out the same objects in the world.

When Boole turned to addition, however, he made a restriction that would define the limits of his original system. He insisted, in section 11 of Chapter II, that "the words 'and,' 'or,' interposed between the terms descriptive of two or more classes of objects, imply that those classes are quite distinct, so that no member of one is found in another." On Boole's reading, ordinary language, used in strictness, did not run together overlapping classes under a single connective; "all the men and all the women in the room" implied two non-overlapping groups, not a category that would double-count anyone who was somehow both. Consequently, in Boole's 1854 calculus the addition $x + y$ was a *partial* operation. Equation (3) — $x + y = y + x$ — was valid, but only when the classes were mutually exclusive. Boole's symbol $+$ was not the modern inclusive-OR; it was strictly disjoint.

The cost of the restriction would emerge in Chapter IV, when Boole had to construct a separate form for the inclusive case, and again ten years later, when a younger logician sat down to write Boole a letter about it.

## Two Symbols, One Law

With the elements defined, Boole proceeded in Chapter III, "Derivation of the Laws," to ask which numerical interpretations were compatible with his calculus. He had noticed already, in working through Chapter II, that the literal symbols of his system are universally subject to a strange equation: $x \cdot x = x$, or in the more familiar shorthand, $x^2 = x$. The equation says that intersecting any class with itself returns the class unchanged — which is true by the meaning of intersection, since the things that are both *men* and *men* are simply the things that are *men*. But $x^2 = x$ is *not* an identity in the ordinary algebra of numbers. If $x$ is a number, the equation $x^2 = x$ is satisfied only by $x = 0$ and $x = 1$. From this collision of the calculus and the number system Boole drew a startling conclusion: the symbols of logic, if interpreted numerically at all, must take only those two values. He assigned them at the boundaries of class extension. Proposition II of Chapter III gives the assignment in plain prose: "the respective interpretations of the symbols 0 and 1 in the system of Logic are Nothing and Universe." Zero is the empty class, the class to which no object belongs; one is the universe of discourse, the class that contains everything in the domain under consideration. If $x$ represents any class of objects, Boole then defined the logical complement, in Proposition III, as $1 - x$ — "the contrary or supplementary class of objects, i.e. the class including all objects which are not comprehended in the class $x$." Subtraction from the universal class produces the negation.

:::tip[Plain reading]
Boole is not assuming modern binary logic and working backward. He is asking what ordinary-number values could fit the class calculus he has just defined, and the algebra forces the answer down to the two boundary cases.
:::

From these three definitions — the literal class symbols, the two extremes 0 and 1, and the complement $1 - x$ — emerged the cornerstone of the entire calculus. In Proposition IV, Boole drew the consequence directly. If the class $x$ is multiplied by its contrary $1 - x$, the result must be empty, because no object can both belong to a class and lie outside it. Algebraically, $x(1 - x) = 0$, which expands to $x - x^2 = 0$, or $x^2 = x$. Boole identified this fundamental equation as the algebraic expression of the Aristotelian principle of contradiction. To prove the lineage, he quoted Aristotle's *Metaphysica* directly in Greek in a footnote: in Boole's own English paraphrase, "It is impossible that the same quality should both belong and not belong to the same thing." What Aristotle had stated in dialectic, Boole had now stated as an equation of the second degree.

He went further. Boole termed the equation $x^2 = x$ the "law of duality" — his own coinage, attached to it in the closing section of Chapter III "for reasons which are made apparent by the above discussion." (It would not receive its modern name, the "idempotent law," until the Harvard mathematician Benjamin Peirce renamed it in 1870, six years after Boole's death.) More importantly, Boole argued that the mathematical *form* of this equation revealed a deep truth about human cognition. "It is a consequence of the fact that the fundamental equation of thought is of the second degree," Boole wrote, "that we perform the operation of analysis and classification, by division into pairs of opposites, or, as it is technically said, by dichotomy." This was Boole's own justification for a two-valued logic. The natural mode of human analysis is binary not because the world has only two kinds of thing, but because the algebra that governs reasoning is a *quadratic* — and a quadratic equation has, in general, two roots.

Boole pursued the argument in the form of a counterfactual that has no equal in the rest of the book. Had the fundamental equation been of the third degree rather than the second, he wrote, "the mental division must have been threefold in character, and we must have proceeded by a species of trichotomy […] the real nature of which it is impossible for us, with our existing faculties, adequately to conceive." Two values are not a convention. They are the natural consequence of an equation Boole has just derived in print. A reasoner with our faculties cannot, on Boole's account, even imagine what reasoning would look like under a cubic.

By the end of Chapter III, in fewer than twenty pages of running text, Boole had finished the symbolic core of *Laws of Thought*. He had a calculus of classes, two values, three operations, and one fundamental law. *An Investigation of the Laws of Thought* runs to twenty-two chapters; the first three give the design, the calculus, and its laws, and the remaining nineteen apply the system — to the elimination of variables in a system of propositions, to the secondary propositions that constitute his propositional logic, and finally, in the long second half of the book, to the science of probability. The algebra is brief, while the applications fill the volume. What he had built, on paper, in symbols, was complete enough that a human reader equipped with a pencil could in principle work out the consequences of any well-formed system of premises by algebraic manipulation alone. He had built a calculus, not a machine.

## The Disjoint-Sum Problem

The strict-disjoint addition was a limitation, and Boole himself knew it. In sections 7 and 8 of Chapter IV, he provided a manual workaround for the non-disjoint case. The construction is in his own text: when the classes denoted by $x$ and $y$ are exclusive, write $x + y$; when they are not exclusive, write $x + y(1 - x)$. The second formula is the modern reader's inclusive-OR, dressed in unfamiliar notation. Read it slowly: $x$, plus the part of $y$ that does not already lie inside $x$, is exactly the union of the two classes — every member of $x$, every member of $y$ not also in $x$, and no double-counting. The construction was therefore present in Boole's own pages from 1854. What Boole did *not* do was redefine his fundamental $+$ symbol to mean union; the partial operation remained partial, and the workaround remained a workaround. He preferred a calculus in which the symbol $+$ retained its strict reading and the inclusive case was an explicit composite, over a calculus in which $+$ silently absorbed the disjointness assumption and the algebra acquired the slightly strange identity $x + x = x$.

:::tip[Plain reading]
Picture two overlapping circles in a Venn diagram. To produce the modern union $x \cup y$ from Boole's three operations, shade all of the $x$ circle; then shade only the part of $y$ that is **not** already shaded. That second step is the factor $(1 - x)$ — "the part of $y$ outside $x$." The formula $x + y(1 - x)$ assembles the union as two non-overlapping pieces and adds them, which keeps Boole's strict-disjoint $+$ honest.
:::

Boole also demonstrated that his algebra was not limited to the classification of objects. The first ten chapters of *Laws of Thought* — what Boole called the "primary propositions" — develop the algebra of classes. Chapters XI and XII then apply the same calculus to "secondary propositions," or propositions about propositions. A primary proposition asserts a relation between classes ("all men are mortal"); a secondary proposition asserts a relation between primary propositions ("if all men are mortal and Socrates is a man, then Socrates is mortal"). What modern logicians and computer scientists call *propositional logic* is recognisable, in this strict sense, in Chapters XI and XII of Boole's 1854 book. The popular framing that Boole invented only a class algebra, and that computer scientists later had to rediscover propositional logic from elsewhere, is wrong by omission; both systems exist side by side in the same volume, treated by the same calculus.

The leap from Boole's partial algebra to what computer scientists today call Boolean algebra occurred not under Boole's hand but under the next generation's. In 1863 the British logician William Stanley Jevons proposed that the $+$ symbol should be redefined as inclusive disjunction, with the consequence that $x + x = x$. The proposal turned Boole's partial operation into a total one. Boole rejected it. In correspondence cited by the *Stanford Encyclopedia of Philosophy*, he replied that "it is not true that in Logic $x + x = x$." The disagreement concerned what the symbol should mean: Boole retained disjoint addition; Jevons made it inclusive. Jevons developed the alternative in *Pure Logic*, with an 1864 title page and a November 1863 preface. The replacement system, with inclusive $+$, is what Stanley Burris's survey calls "the first version of modern Boolean algebra."

Boole's algebra continued to change after his death. In 1870 the Harvard mathematician Benjamin Peirce — father of C. S. Peirce — supplied the name *idempotent law* for $x^2 = x$. Jevons's change to addition and Benjamin Peirce's terminology illustrate two different kinds of development: changing an operation and giving a property a name. C. S. Peirce and Ernst Schröder were among the later contributors to this evolving algebra. It did not remain fixed in its 1854 form.

By the time Jevons's revision began to circulate, Boole's life was drawing to a sudden close. In 1855, a year after the publication of *Laws of Thought*, he married Mary Everest. She was the niece of Dr. John Ryall — the Cork colleague to whom Boole had dedicated his book — and also the niece of Sir George Everest, the former Surveyor General of India for whom Peak XV in the Himalayas would be renamed in 1865. Macfarlane, drawing on Robert Harley's 1866 obituary notice in the *Proceedings of the Royal Society*, connects the dedication and the marriage in a single line that has amused readers ever since: "In the following year, perhaps as a result of the dedication, he married Miss Everest, the niece of that colleague." The couple settled in Cork and had five daughters together. In 1857, Boole's mathematical achievements were formally recognised when he was elected a Fellow of the Royal Society.

In late November 1864 — Britannica gives the date specifically as November 24, though Macfarlane and the MacTutor archive give only "one day in 1864" — Boole walked from his residence to Queen's College Cork in heavy rain. The accounts of the distance differ: Macfarlane and MacTutor say two miles; Britannica says three. The walk was, on either account, long enough that lecturing in wet clothes afterwards mattered. Arriving soaked, Boole delivered his lecture without changing. The chill he contracted soon developed, in Macfarlane's wording, into "a feverish cold which soon fell upon his lungs"; the modern diagnosis, given in the *Stanford Encyclopedia of Philosophy* and in Britannica, is pneumonia. George Boole died at Ballintemple, County Cork, on December 8, 1864 — Macfarlane writes "in the 50th year of his age," the Victorian ordinal-year idiom for a man who was forty-nine years and thirty-six days old.

After Boole's death the family moved to London. With the support of the theologian Frederick Denison Maurice, Mary Everest Boole took a post as librarian at Queen's College, London — the women's college Maurice had helped to found. She taught mathematics to women and children, drawing on methods she had absorbed from Monsieur Deplace, her own tutor as a girl. Her educational work included *curve stitching*: straight threads arranged so that their envelope suggests a curve. In *The Preparation of the Child for Science*, she discusses geometric imagination, tangents, and activities with thread and a needle. Modern NCETM and NRICH resources offer classroom adaptations of curve stitching. From the 1880s onward she published books and pamphlets on mathematical education and on a sometimes-mystical philosophy of mind.

Her work also drew criticism. Macfarlane in 1916 dismissed one of her books as "a paradoxical book of the false kind." Her own writing gives readers something more substantial to examine than that verdict: a sustained interest in how children come to understand mathematics.

George Boole left behind a calculus of classes and propositions, developed on paper. He framed the project, in the opening paragraph of *Laws of Thought*, as the investigation of "the fundamental laws of those operations of the mind by which reasoning is performed." Symbols could be manipulated by a reader, but could logical operations also take mechanical form? In a letter dated June 23, 1868, Jevons described to his brother a logical machine with twenty-one keys. His account brings a mechanical device into the story; [Chapter 3](/ai-history/ch-03-the-physical-bridge/) takes up the later electrical switching work. The starting point for that longer history is the algebra itself: something others could challenge, revise and put to new uses.

:::note[Why this still matters today]
Many combinational digital circuits implement Boolean functions with AND, OR, and NOT (or equivalent gates); sequential circuits also depend on state and storage. Search queries, program conditionals, and database filters often use Boolean expressions. The path from Boole's notation to silicon requires a separate engineering history, which the chapters that follow trace.
:::

## Sources

These references support the claims described beside each link. The original newspaper material behind the childhood poem accounts and the detailed Peirce–Schröder chronology remain research gaps. None of the sources checked for this correction documents Mary's preservation of George's papers or symbolic logic; that absence does not establish that she had no such role. The sources also do not establish classroom prevalence or mechanical-device performance. The [factual review](https://github.com/kube-dojo/kube-dojo.github.io/issues/2302) records these limits; this correction does not constitute a complete chapter review. Access and locator checks were recorded on September 4–5, 2026. PDF-page locators are explicitly marked; other page numbers refer to printed pagination.

- [George Boole, *An Investigation of the Laws of Thought* (1854), Project Gutenberg #15114](https://www.gutenberg.org/files/15114/15114-pdf.pdf) — primary text in a later retypeset edition: preface p. iv (PDF p. 5); Ch. I §1 p. 1; Ch. II §§4, 6, 7, 11 pp. 18–23; Ch. III §§13–16 pp. 33–36; Ch. IV §§7–8 pp. 40–41; Chs. XI–XII pp. 124–142.
- [Alexander Macfarlane, *Lectures on Ten British Mathematicians of the Nineteenth Century* (1916), Project Gutenberg #9942](https://www.gutenberg.org/files/9942/9942-pdf.pdf) — pp. 37–40: Boole’s early life, school, mathematical work, Cork appointment, 1854 book, marriage, rain walk, and death.
- [Stanley Burris, “George Boole,” *Stanford Encyclopedia of Philosophy*](https://plato.stanford.edu/entries/boole/#LifeWork) — checked sections `#MathAnalLogi1847`, `#OperLawsForElecSymb`, `#LawsThou1854`, `#ObjeBoolAlgeLogi`, `#ModeRecoBoolSyst`, and `#BoolGeneMethForSecoProp` for the algebra, Jevons, idempotence, and secondary propositions. Its bibliography lists Schröder's *Algebra der Logik*, Volumes I–III, under the aggregate dates 1890–1910; individual volume dates were not verified here.
- [J. J. O’Connor and E. F. Robertson, “George Boole,” MacTutor](https://mathshistory.st-andrews.ac.uk/Biographies/Boole/) — `Quick Info` and `Biography` for the life chronology, Royal Society recognition, Cork post, and rain-walk account.
- [J. J. O’Connor and E. F. Robertson, “Mary Everest Boole,” MacTutor](https://mathshistory.st-andrews.ac.uk/Biographies/Boole_Mary/) — `Quick Info` and `Biography` for the London librarianship, teaching, curve stitching, and educational publications.
- [“George Boole,” *Encyclopædia Britannica*](https://www.britannica.com/biography/George-Boole) — attributed in the chapter for the exact rain-walk date and a different distance. This page could not be rechecked on 2026-09-04 (HTTP 403); the earlier research notes record this attribution, which remains unconfirmed in this pass.
- [Royal Society fellow record NA6589](https://catalogues.royalsociety.org/calmview/Record.aspx?id=NA6589&src=CalmView.Persons) — “Royal Society activity” → “Medals and prizes” records Royal Medal, 1844. This retrospective institutional register was read through browser retrievals; direct-origin access was intermittent. SEP uses the wording “Gold Medal.”
- [UCC's Queen's College history](https://www.ucc.ie/en/heritage/history/historical-events/some-facts-about-qcc/), [NUI history](https://www.nui.ie/who-we-are/history/), and [the 1845 Hansard debate](https://api.parliament.uk/historic-hansard/commons/1845/may/09/academical-institutions-in-ireland) — the college legislation, opening, and institutional setting.
- [UCC's Boole bibliography](https://georgeboole.com/boole/work/boolebibliography/) — catalogue entry for *Ode to the Spring* in the *Lincoln Herald* on May 28, 1830.
- [Jevons's *Pure Logic*](https://archive.org/details/purelogicorlogi00jevogoog) and [the Jevons letters volume](https://oll-resources.s3.us-east-2.amazonaws.com/oll3/store/titles/2079/Jevons_1357_EBk_v6.0.pdf) — title page 1864 and preface November 1863. The letters volume's editorial narrative gives publication in early 1864 (PDF p. 128); its Appendix B lists December 18, 1863 (PDF p. 323). The machine description is in the June 23, 1868 letter (PDF pp. 164–165), a self-report rather than an independent operating test.
- [Mary Everest Boole, *The Preparation of the Child for Science*](https://archive.org/download/preparationofchi00boolrich/preparationofchi00boolrich.pdf) — primary text, printed pp. 97–98, 110–111, and 117–118, for the documented teaching examples.
- [NCETM's curve-stitching resource](https://www.ncetm.org.uk/media/udpllbx4/ncetm_primary_magazine_issue_21.pdf) and [NRICH's classroom adaptation](https://nrich.maths.org/making-maths-curve-stitching-0) — printed/PDF pp. 10–12 and the “For younger learners” section, respectively; available activities without a prevalence claim.
- [Shannon's 1937 thesis](https://fab.cba.mit.edu/classes/862.16/notes/computation/Shannon-1937.pdf), [MIT OCW combinational logic](https://ocw.mit.edu/courses/6-004-computation-structures-spring-2017/pages/c4/c4s1/), and [MIT OCW sequential logic](https://ocw.mit.edu/courses/6-004-computation-structures-spring-2017/pages/c5/c5s1/) — Shannon printed pp. 1–3, 6, 10–12, 59–61, plus the two linked course sections for the bounded Boolean-circuit and state distinction.
