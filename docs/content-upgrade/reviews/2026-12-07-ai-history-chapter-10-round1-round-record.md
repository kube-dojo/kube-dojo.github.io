# AI History Chapter 10 source verification round 1

The source receipt builder refused a receipt for **The Imitation Game** with `claim_verdict`. Gemini 4 Neon High supported 43 of 50 claims, found six unsupported and one contradicted, and reported zero unreadable claims and zero omissions. The builder stopped at CH10-T47-D and wrote no receipt. The complete verdict set retains all seven negative judgments. [Combined verdicts](2026-12-07-ai-history-chapter-10-round1-source-verdicts.json)

## Frozen inputs and verifier

The English chapter at timeline conversion merge `5d3f7c3ae606383a4906afde2b2d82b15a411e14` has blob `a14d7913945d1344fdb7702d6e7aeb416eb76520` and SHA-256 `407ddf4e1f6cb9bd968704ff9e12c703ed599130ee93a36837114771b9297378`. The canonical seed SHA-256 is `b2571228805bb08db9f417915a3d3c3ceb539535b45490c57dbe15937cd00417`. It binds 50 claims and 12 captures. All 12 retained captures replayed against the seed, including the recaptured IEEE Spectrum article. [Timeline conversion](2026-12-07-ai-history-chapter-10-timeline.md) · [Canonical seed](../../citation-seeds/ai-history-ch-10-the-imitation-game.json)

Main's builder reproduced packet SHA-256 `2b9e4fbb786dabe2d87f356243a9548537afbbbe081123e91871a3e4df67e762`. All five batches shared one unpublished Git pin, `accb86428379e98a84f4e0c64047088521760f0a`. Batch 1 checked the whole page, including the timeline's dates, labels and details, the tip, cast, glossary, quotations and Sources section. This initial round has no prior verdict set.

All five attempts returned usable replies. The AGY stream attested `gemini-4-neon-high` for every batch. The runner validated each batch binding and each supplied quotation against its captured source. The batches ran sequentially.

| Batch | Run nonce | Supported | Unsupported | Contradicted | Unreadable | Omissions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `536ac20057484ed59b870aa36ccf84d4` | 11 | 1 | 0 | 0 | 0 |
| 2 | `db8a0ffb2d274bb2bc50afbcecd91889` | 9 | 2 | 1 | 0 | 0 |
| 3 | `37b96ce694694ed0b7652fa513d9df09` | 10 | 2 | 0 | 0 | 0 |
| 4 | `01cbbfd8276b4e89a727d33e5eb00c07` | 11 | 1 | 0 | 0 | 0 |
| 5 | `62aa9035c0eb410a83f1343b3a3afafa` | 2 | 0 | 0 | 0 | 0 |

## Finding classes

| Class | Negative claims | Chapter census |
| --- | --- | --- |
| Strength of historical inference | CH10-T47-D | Timeline line 29 strengthens a proposal into a definition. Line 57 describes the proposal and was supported. |
| Device definition | CH10-009 | Glossary line 45 adds a printing mechanism. Lines 35 and 71 describe the teleprinter's use and were supported. |
| Paper-machine definition | CH10-010, CH10-017 | Lines 46 and 61 both describe written instructions. Line 61 also identifies the rules and operator as the paper machine. |
| Discrete-state terminology | CH10-011 | Glossary line 47 conflates discrete-state and finite-state machines. The body at line 77 describes distinct states and was supported. |
| Attribution and interpretation | CH10-025 | Line 83 combines Jefferson's first name with an interpretation of Turing's argument. The cast and broadcast at lines 19, 38 and 99 were supported. |
| Bibliographic locator | CH10-035 | Sources line 110 attributes page 127 to the collected works. Line 111 concerns a separate offprint and edition and was supported. |

## Verbatim verifier findings

### CH10-T47-D, UNSUPPORTED

Strength of historical inference. Page line 29.

> Neither candidate supports that Turing described intelligence as learning from experience in the 1947 lecture. SEP 'Alan Turing' quotes the 1947 lecture only on mistakes and infallibility ('if a machine is expected to be infallible, it cannot also be intelligent') and does not connect the 1947 lecture to learning from experience. SEP 'The Modern History of Computing' says only that in London in 1947, in 'the earliest public lecture to mention computer intelligence, Turing said, ‘What we want is a machine that can learn from experience’, adding that the ‘possibility of letting the machine alter its own instructions provides the mechanism for this’'. Expressing a desire for a machine that can learn from experience in a lecture mentioning computer intelligence does not establish that Turing described or defined intelligence itself as learning from experience.

### CH10-009, UNSUPPORTED

Device definition. Page line 45.

> Missing evidence: the sole candidate (turing.html, Section 1) says only that "the answers should be written, or better still, typewritten. The ideal arrangement is to have a teleprinter communicating between the two rooms." It never defines what a teleprinter is or explains its mechanism; specifically, it does not state that players type messages on it that would print in the other room.

### CH10-010, UNSUPPORTED

Paper-machine definition. Page line 46.

> Missing evidence: neither candidate defines Turing's term "paper machine" as a procedure a person carries out by following written instructions. Temtsin and Bartneck (arxiv.org/html/2608.05558v1) only reproduce Turing's 1948 chess quotation mentioning "a paper machine which will play a not very bad game of chess" and "B is the operator who works the paper machine" without defining what a paper machine is or mentioning written instructions. Copeland and Proudfoot (article040101.html) state that Turing simulated chess routines "by hand, using paper and pencil" (including the Turochamp "loose system of rules") and separately quote Turing contrasting a UPCM with "having to work with a paper machine as at present" for unorganised machines, without defining "paper machine" as following written instructions.

### CH10-011, CONTRADICTED

Discrete-state terminology. Page line 47.

> Conflicting evidence: turing.html defines discrete-state machines as machines moving by sudden jumps or clicks between definite states, without restricting them to a finite set of states. Section 5 states finiteness only as a condition for table representation ("provided they have only a finite number of possible states"), classifies Section 4's digital computers (which include infinite-capacity computers with an unlimited store) amongst discrete-state machines, and Section 6(3) explicitly treats an infinite-capacity digital computer as a discrete-state machine. Defining a discrete-state machine as moving between a finite set of states conflates discrete-state with finite-state and conflicts with the candidate.

### CH10-017, UNSUPPORTED

Paper-machine definition. Page line 61.

> Temtsin and Bartneck quote the 1948 chess experiment (two rooms communicating moves, C playing A or the paper machine worked by operator B, difficulty telling them apart, and Turing's note that it is an idealized form of an experiment he had done), but neither candidate defines a 'paper machine' as someone choosing moves by following written rules or states that Turing called the rules and their operator a 'paper machine' (the quote calls B 'the operator who works the paper machine' without defining the term, and Copeland and Proudfoot do not define 'paper machine').

### CH10-025, UNSUPPORTED

Attribution and interpretation. Page line 83.

> The sole candidate source (Turing 1950, Tufts edition) does not substantiate two elements: (1) it refers only to 'Professor Jefferson' and never gives the first name 'Geoffrey'; (2) in §6(4), Turing argues that demanding first-person knowledge of thought leads to solipsism—avoided in practice by 'the polite convention that everyone thinks' and illustrated by viva voce questioning—rather than stating that we judge other people 'through what they say and do'.

### CH10-035, UNSUPPORTED

Bibliographic locator. Page line 110.

> AMT/C/11 confirms the archive holds Turing's typed draft of 'Intelligent machinery,' Copeland & Proudfoot (Rutherford Journal) discuss Turing's unorganised-machine networks and pleasure/pain ('reward'/'punishment') inputs, and the preprint by Sharon Temtsin and Christoph Bartneck reproduces the chess passage citing '[6, p. 127].' However, none of the three captured candidates mentions Turing's collected works or verifies that page 127 comes from the collected works; the preprint's bibliography entry [6] instead cites 'In Machine Intelligence 5, B. Meltzer and D. Michie (Eds.), pp. 3–23.'

## Editorial and deployment evidence

The readability review scored the pre-conversion page 26/30 at `a6553ca2d7493d9a5a2088074520c7057dc7325e`, page SHA-256 `30a2f854e45cdcfaa5dc424f6ab80948f9cf29984c085e0c79173760c1e75333`. The converted timeline has its own exact-head PR approval. A lead readability decision for the converted page needs to cite both scopes and account for the changed timeline. [Final readability editorial](https://github.com/kube-dojo/kube-dojo.github.io/pull/4348) · [Timeline review](https://github.com/kube-dojo/kube-dojo.github.io/pull/4351#issuecomment-7482167084)

The same editorial reply approved CH10-033. Its sealed reply SHA-256 is `8641b32e454f68c7a6e059556d7e0c4b16ad4da5b72beb7f28928ba0cc773584`. The label, guidance paragraph, source references and three premise declarations match across the conversion. The runner supplied a carry statement bound to the converted page digest as the guidance editorial input, SHA-256 `5aa5937fc35b5388f2805d30d9ed8a8d25f3e88c260b8c32273e5e598a071e84`. Batch 4 supported all three premises. The receipt builder stopped at the first negative before applying the editorial binding. [Guidance approval and repair PR](https://github.com/kube-dojo/kube-dojo.github.io/pull/4348)

Pages served the frozen chapter at HTTP 200 on 2026-12-07 at 13:49:38 UTC. All seven HTML checks passed on deployed head `bd0a37d9e33d6522d28be41b0506f3dbc06f05af`, including the converted timeline. Smoke record SHA-256 is `2c374a0e1226eac94bbeb3231500198303c07facf685461fca9ac87cba2ed2fd`. Lab evidence is `not_applicable` because the narrative contains no runnable lab. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47833149537) · [Smoke record](2026-12-07-ai-history-chapter-10-round1-deployed-smoke.json)

## Method fit

For a history chapter, an attested use of a term and its general definition need distinct evidence. The paper-machine definition recurs in two places, and the 1947 timeline strengthens the source phrasing even though the body preserves it. Bibliographic locator claims also need their own evidence: the article that reproduces a passage may leave its original edition unresolved.

The module verifier's arithmetic check passed with zero diagnostics. Its overall result flagged missing learning outcomes and lesson section structure, which are outside this chapter's narrative rubric. The source census covered the glossary, timeline and bibliography directly.
