# Chapter 10 source preparation (#2289, #2290)

## Baseline

The Chapter 10 page at main `3cc10f510a04cafce39f329c8df75e95b1061d0b` has 169 lines and SHA-256 `79246096b87cb9bc48c760e6614509feb50ec9f6db24e49c47f4a1729dbc449c`. Coverage lists it as unreviewed, with the editorial and technical source layers unknown and the source receipt missing. The repair author is GPT-6.2 Sol (OpenAI, Codex).

## Editorial criteria

Review the whole page for a general technical reader, including the metadata, body and reader aids. The reader should be able to explain Turing's comparison, what the typed interface controls, and why he turned to learning machines. Apply the prose dimensions D1, D2, D4, D6, D7 and D8 from the [quality rubric](../../quality-rubric.md). The final revision needs at least 4 in each dimension and 25 of 30 overall, with every material finding resolved. Active-learning, assessment and lab dimensions do not apply to this narrative.

## Source preparation

Use the [source receipt procedure](../source-receipt-procedure.md) to bind claim proposals and captured source text to the repaired page. Include all reader aids and metadata in the author census. An independent source runner repeats the whole-page census in the first batch after the repair lands.

## Baseline editorial

Gemini 4 Neon High (Google, native AGY, high effort) reviewed the baseline page on checkpoint `7d647cb663e3d24166993e43fd0db472b794f396`. The read-only call finished on 2026-12-07 at 10:34:32 UTC with `NEEDS_CHANGES`. D1, D2, D4, D6, D7 and D8 each scored 3, for 18/30. The sealed reply SHA-256 is `ec644eda20734283fd94a02b23f53593d8ef2f1ee63c65c9056a940b32f57072`. The evidence archive retains the reply with host paths redacted and the seal recorded separately.

| Finding | Disposition |
|---|---|
| CH10-ED-01 | Align the glossary with the two-human setup, the substitution in Section 1 and the machine-and-man formulation in Section 5. |
| CH10-ED-02 | Paraphrase the replacement question in plain language. Cut the misquoted atomic-pile passage. Section 7's design-and-teaching cycle carries the iterative learning argument. |
| CH10-ED-03 | Remove the draft's commentary about its evidence. Give the 1952 broadcast a date, cast and sourced jury formulation. Keep Jefferson's 1949 objection distinct from his participation in 1952. |
| CH10-ED-04 | Attribute the 1843 notes to Lovelace, remove the 1953 professorial title from the 1952 cast entry, and describe the game Turing actually specified. |
| CH10-ED-05 | Replace the universal ancestry claim with the chapter's labelled takeaway about choosing the question, evidence, and judgment for an evaluation. |
| CH10-ED-06 | Reconcile the recording, broadcast, publication year and journal citation in the prose. The existing timeline layout stays in place. Correct the 1947 quotation and remove the one detail awaiting PDF capture. The colon split and mobile density belong to the separate timeline component delivery. |
| CH10-ED-07 | Explain the 70 percent forecast in terms of identification errors, distinguish it from the two-human comparison and show how the choice of questions affects the judgment. Compare Sections 1 and 5, and include the broadcast's jury formulation. |
| CH10-ED-08 | Place the forecast before the objections, define discrete states with a switch, and connect the staffing estimate to the scale of the proposed store. Drop the low-level Manchester and ACE counts. |
| CH10-ED-09 | Remove the 1956 aside and three-move promise. Include the learning proposal in the summary. |
| CH10-ED-10 | Remove the repeated pull quote and keep the child-machine idea in the explanation of the teaching process. |

The chapter also drops the Gauss anecdote, the peripheral Helen Keller example, the exhaustive objections recap and the reception-by-decade survey. The chess comparison, Jefferson and Lovelace objections, and the contrast between the printed and broadcast games carry those sections. The cast focuses on roles in the retained story and drops unsupported or peripheral biographical details.

## Timeline events

| Date | Event | Claim IDs |
|---|---|---|
| 20 February 1947 | London Mathematical Society lecture | CH10-T47-A, CH10-T47-B and CH10-T47-D |
| 1948 | National Physical Laboratory report | CH10-T48-A through CH10-T48-D |
| October 1950 | *Mind* paper | CH10-T50-A through CH10-T50-E |
| 10 and 14 January 1952 | BBC recording and first broadcast | CH10-T52-A and CH10-T52-B |

CH10-T47-C, Turing's 1947 estimate of ten thousand million binary digits for the brain, is absent from the source-ready revision. The date, lecture topic, plea for fair treatment and proposal to learn from experience still carry the 1947 argument. The estimate is in the [lecture transcription, p. 13](https://www.vordenker.de/downloads/turing-vorlesung.pdf#page=13) and *The Essential Turing*, p. 393. The PDF capture work owns that evidence dependency. CH10-T47-B quotes the full clause reproduced by Hodges in Section 6, including the words “must be given to.”

## Frozen source inventory

The 112-line chapter has SHA-256 `30a2f854e45cdcfaa5dc424f6ab80948f9cf29984c085e0c79173760c1e75333`. The [canonical seed](../../citation-seeds/ai-history-ch-10-the-imitation-game.json) binds 53 claims to 12 captures. One claim is labelled author guidance. The seed SHA-256 is `768c0a23ff75074c8c13f419ab56f14edf7cdcfd3ca83ae5c27ff516eee425b3`.

The main source builder, blob `12b396707ad4093f3030d8ea684670253619699c`, exited 0 for seed and packet. The scratch packet SHA-256 is `5d6ed8c82cc2ee15de64c95e31e87d8e56f9ba9e05d0063de95f90208fe10baf`. Candidate literal and link checks passed without waivers. The author census includes metadata, all four timeline entries, the cast, glossary, asides and reference labels. It found zero uncovered material lines. The independent source runner repeats the whole-page census in batch 1. The planned batches contain 12, 12, 12, 12 and 5 claims.
