# Every lesson and every chapter: what is missing for "finished"

The list is [every-lesson.csv](every-lesson.csv), one row for each English lesson and each chapter of the AI history book. Hubs (`index` pages) and the five pages outside a course (404, changelog, glossary, progress, status) are not lessons and have no row. The rule is the owner's decision of 29 December 2026 on [#4964](https://github.com/kube-dojo/kube-dojo.github.io/issues/4964).

## When a lesson is finished

1. **commands**: every command ran on the version the lesson names (the exam version in certificate courses), in a practice place that touches nothing else. Commands that need a paid account or special hardware are compared with the official documentation, and the record says that they were not run (`compared`).
2. **reader**: one fresh reader looked for three things only: what destroys a learner's work, what costs an exam answer (without an exam: what teaches something false), and where a learner gets stuck.
3. **judge**, **repaired**, **public**: a judge from another company confirmed the findings, the confirmed ones are repaired, and the repair was seen on the public page.

Finer wording alone does not reopen a lesson. A change to its code does: the program then sets `commands` back to `unknown`.

## When a chapter is finished

**sources**: every statement that carries the story has a source that says exactly this; the method is [book-program.md](book-program.md). Then a fresh **reader** found nothing false and no place where a reader loses the thread, and a **judge** from another company confirmed the findings. A chapter with a confirmed open fault is not finished: repair it and give it to a fresh reader again. The column `older_record` shows the status and claim counts of the book's own records. They were made before this rule, so they set no state.

## The way of one page

| Step | Who | Proof in the list |
| --- | --- | --- |
| commands | Whoever writes the lab proof; the workflow "Lab proofs on kind" runs it | Number of the green run and how many of the page's blocks ran, or for `compared` the pull request with the comparison. A page of the kind `partly` needs both: `run 12345678; #123` |
| sources (chapters) | A researcher, by the book programme | Pull request with a source for each statement |
| reader | A fresh agent that has not worked on the page | Issue or pull request that holds the findings, with the name of the run |
| judge | An agent of another company than the reader | The same, with the verdicts; the number of confirmed faults goes into `open_faults` |
| repaired (lessons) | An author; the review comes from another company | Merged pull request; `open_faults` is 0 |
| public (lessons) | The coordinator, after the deployment | Pull request and number of the deployment run |

States: `unknown`, `partly`, `done`, `compared`, `not needed`. `partly` and `done` need a proof too. Only a page with `open_faults` 0 can be finished. A lesson without a confirmed fault is `repaired: done` with the judge's proof.

**The reader's order must ask** for one page in one order, its text at a fixed commit with line numbers, the version, the three questions, and for each finding the line, what the learner loses, and the words of an opened source. It must ask for the last line read. **It must not ask** for style, finer wording, missing exceptions or a severity scale, nor show older findings, nor ask for repairs. "No finding" is a good answer.

**The judge's order must ask** to try to refute each finding on the same text, to open every source again, to name what the learner loses (destroys, exam or false, stuck, none), and to mark repeats and what only a run can decide. A finding with the loss "none" is not repaired. **It must not ask** for new faults or wording, and must not hold two pages: one long order was cut in half.

## Order of the courses

`order` in the list sorts the work: `01-` are pages with confirmed open faults, then the courses below. The book (`book-`) runs beside them. The owner set the seven open lessons, CKA and CKAD; the rest follows [execution-plan.md](execution-plan.md).

| Order | Course | Pages | Can we run its commands? | All commands ran (some) |
| --- | --- | ---: | --- | ---: |
| 02 | CKA | 47 | Yes, kind; node work on a Linux runner | 1 (9) |
| 03 | CKAD | 32 | Yes, kind | 1 (8) |
| 04–09 | Prerequisites | 44 | Yes, Linux runner and kind; 5 pages have no commands | 21 (16) |
| 10–12 | Linux | 37 | Yes, Linux runner | 0 (17) |
| 13 | CKS | 31 | Yes, kind and Linux runner; 2 pages only partly (cloud) | 0 |
| 14, 15 | KCNA, KCSA | 54 | Yes, kind; 14 pages have no commands | 0 |
| 16, 17 | CKNE, LFCS | 14 | Yes, kind and Linux runner | 1 (8) |
| 18 | Other Kubernetes courses, releases, bridges | 49 | Yes, kind; 9 pages have no commands | 0 |
| 19 | Cloud | 93 | No for 76 pages (paid account), partly for 8, yes for 9 | 0 |
| 20–22 | Platform | 243 | Partly: 16 pages need an account or hardware, 28 have no commands | 0 |
| 23 | On-Premises | 57 | Partly: real servers, BMC and GPU are missing | 0 (1) |
| 24 | AI | 37 | Partly: one page needs a paid service, 8 have no commands | 0 |
| 25 | AI/ML Engineering | 126 | Partly: 8 pages need an account or GPU tools; training may need a GPU too | 0 |
| book | AI history | 73 | Not needed | – |

The column `kind` comes from a search for account and hardware commands in the code blocks, not from a run. It does not see a cluster or GPU that only the prose asks for.

## Where we are (29 December 2026)

- 937 rows: 864 lessons and 73 chapters. Finished: 1, CKAD 1.1. The full lab run 52579063484 on `main` covers 83 pages: 24 with every command block, 59 with some.
- CKAD 1.1, 1.2 and 1.3 have no confirmed fault left. For 1.2 and 1.3 only 13 of 23 and 9 of 14 blocks ran. A second reader of 1.2 left 11 remarks that have no verdict yet in the ledger of the ten lessons.
- Open confirmed faults, 171 in all: CKA 2.7: 26, 2.9: 26, 3.1: 30 (and 13 remarks to judge), 4.3: 32, 5.4: 27; CKAD 1.4: 20, 2.1: 10. The ledger is older than the rule and counts finer wording too. Ask first what the learner loses.
- Copies of CKA 1.6, 2.1 and 2.2 were read as a test. The ledger holds 38 confirmed faults of the real text for them. Their rows stay `unknown`; compare the faults with today's page before a new reader starts.
- 49 pages are `accepted, frozen` in `older_record`. Their repair needs the owner's approval, and CI refuses it otherwise.

## What it costs

Measured on 13 lessons (Gemini as judge: 6) with the older, longer orders. The allowance is the share of one account's week. The lower number counts runs at the same time once, the upper one adds them.

| Pair | One page | 928 pages without a finished reader and judge |
| --- | --- | --- |
| Codex reads, Gemini judges | 21 minutes, 0.8 to 1.3 % of a week | 322 hours, 7.9 to 12.4 account weeks |
| Gemini reads, Codex judges | 17 minutes, 0.4 to 1.2 % of a week | 255 hours, 3.8 to 11.4 account weeks |

Runs can go side by side, so these are hours of agent time, not of waiting. The 73 chapters are in the sum, but no chapter was measured. **Not measured and not in the sum:** repairs, new lab proofs, comparison with documentation, sources for the book, the look at the public page, and runs that failed. The only repair on record (CKAD 1.2, 24 faults) took 66 minutes and up to 6 % of a week.

## The program

`scripts/content_upgrade/every_lesson.py` runs with the primary checkout's `.venv/bin/python`: `build` reads the pages again, reports new and gone pages and prints the counts; `set PAGE STEP STATE PROOF [OPEN]` enters one state; `lab-run RUN` enters a green full lab run on `main`; `estimate RUNS_JSONL` prints the table above. It refuses a state without a pull request or run number, but does not open the proof.

As the list of open work this replaces the batches of [ticket-map.md](ticket-map.md), the sequence in [execution-plan.md](execution-plan.md), the page list of [inventory-2026-12-20.csv](inventory-2026-12-20.csv) (its version columns stay a dated snapshot) and the sweep-state file of #4964. [page-reviews.json](page-reviews.json) stays, because CI guards accepted pages with it, and so do the book's status files.
