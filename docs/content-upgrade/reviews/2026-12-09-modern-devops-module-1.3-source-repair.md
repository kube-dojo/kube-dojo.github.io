# Modern DevOps 1.3 source-round preparation (#2278)

> Sections after "Ed4 repair" describe earlier candidates and are not the current page. "Ed4 repair" is the authoritative description of the page this preparation seeds.

Recorded 2026-12-09T03:35:53Z. Grok 4.7 (xAI, native Grok CLI, high effort) prepared this repair as dispatch task `turn-kd-38-md13prep`. Commits carry `X-Agent: grok/turn-kd-38-md13prep`. The round verifier will sit outside xAI. The baseline editorial reviewer is Gemini 4 Neon High (Google). [Standing scoped diff allowance](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

## Ed4 repair

Recorded 2026-12-09T05:13:11Z. `date -u` printed `Wed Dec  9 05:13:11 AM UTC 2026`. This section is the authoritative description of the page this preparation seeds. Sections after this heading, including "Ed3 repair", describe earlier candidates. Do not quote those sections as the current page.

The fourth editorial, pinned to `bfcfcc940518425ccd5b22cfdc5f50707390553d`, scored the 582-line page NEEDS_CHANGES: module 30/40 (D7 3, D8 3) and lab 19/25 (L4 3). Citation Gate passed. Prediction clauses 1 through 5 passed. Guidance G002, G003, G006, G007, and G008 were sound. G001 was unsound. Driver ruling MD13P-ED5 granted one combined repair of findings M1, M2, and M3, a lab re-run, a reseed, and one confirmation editorial. N1 through N4 stay. This section is that repair, plus the later class 8 diagram correction. The fifth editorial and the review of record bind the 586-line bytes named below, not the class 8 bytes.

### Page bytes

The repaired page is 616 lines, SHA-256 `5b02366b4800979b5771899fdc2dd946b55480b40a4f900397f1b8aa1b17afd7`. The page the fifth editorial scored, and the review of record approved, was 586 lines, SHA-256 `e9ab7fd6ab9783843a76eeb690428d4fe0dde867eb9168b31f3366feb8faf328`. The page the fourth editorial scored was 582 lines, SHA-256 `15221a8b2df3f9297fc86970f426b70fffffc77575fda512e6ac62e4ef89623e`. Class 8 adds the two corrected diagrams. It does not trim the page to chase a score.

### Diagrams

Recorded 2026-12-09T06:12:22Z. `date -u` printed `Wed Dec  9 06:12:22 AM UTC 2026`. `git grep -n` for a mermaid fence on `origin/main` for this page finds lines 68 and 148. The repaired page has mermaid fences at lines 77 and 112. Count: main 2, this page 2.

| Main diagram | Disposition | Outcome effect |
| --- | --- | --- |
| Line 68. Stage flowchart whose nodes named Compile, Unit Test, Linting, Docker, and Kubernetes. | Corrected and kept. The figure uses Build, Test, and Deploy, the typical stages the GitLab CI page names, and Job for the task in a stage. Two jobs sit in Test. The caption states that GitLab stages define the order of execution, that typical stages might be build, test, and deploy, that jobs specify the tasks in each stage, and that a GitHub Actions workflow contains jobs which can run in sequential order or in parallel. | Outcome 3 still distinguishes products by the shape of a run. The figure is the visual for stages, jobs, and jobs that can run in parallel. No outcome removed. |
| Line 148. Supply-chain graph that signed an image, failed a vulnerability check, pushed, and deployed to Kubernetes. | Corrected and kept. That order is not the identity gate this page teaches. The figure is now sha256sum checksum, then the same-checksum decision, then `cp copy files` on Yes and a checksum mismatch on No. | Outcome 2 still practises checksum identity on one file. The figure is the visual for that gate. No outcome removed. |

### Outcome effect

The stated outcomes are the five bullets on lines 19–23. None was removed.

| Change | Effect on the stated outcomes |
| --- | --- |
| The blue-green decision row was removed. | No outcome asks for a traffic rule. Canary stays one Deployment per release for a subset of users or servers. The continuous-delivery paragraph still names canary releases and blue-green releases as strategies on the automatic path. |
| The Jenkins selection sentence was removed. The use list stays. | Outcome 3 now distinguishes GitHub Actions, GitLab CI, Tekton, and Argo Workflows by run shape, and states the uses Jenkins lists. The use list is taught at line 95, before the table and before Quiz 4. It is not a reason to pick Jenkins. |
| Both main diagrams were corrected and kept. | Outcomes 2 and 3 keep the teaching those figures illustrate: checksum identity, and stages and jobs. No outcome removed. |
| Audit wording was restated as the engineering fact or limit. | No outcome removed. Each limit stays bounded: Recreate's gap is for upgrades, a hand delete replaces immediately, both RollingUpdate fields at 0 are refused, a canary names a subset rather than a traffic percentage, and a Deployment that never reaches a complete state can retain more ReplicaSets than the limit. |
| Task 4's equal-checksum branch now says the overwrite did not change the checksum, and `exit 1` is `false`. | Outcomes 2 and 5 still practise refuse, store, promote, and restore. The happy path still prints `promoted stored bytes` and `bytes restored`. A failure leaves the shell open. |

### Class census

Grep of the repaired page for `sentence`, `page says`, `does not say`, `does not describe`, `does not state`, `does not define`, and `pinned` has no matches. `glossary` remains only inside the three `glossary.cncf.io` links and the three source-list labels `CNCF glossary:`. `never` remains in two sourced limits: a Deployment that never reaches a complete state, and `rm --force`, which ignores nonexistent files and arguments and never prompts.

| Class | Members | Disposition |
| --- | --- | --- |
| Jenkins chosen by a generic use list | Old G001 and Quiz 4 | G001 now chooses by the four run shapes. Jenkins keeps the use list at line 95 and in the table. Quiz 4 and success criterion 4 ask for the run shape and explain the match. |
| Prose about a page, a sentence, or what a source does not say | The grep above | Restated as the fact or the limit. The heading is `## How a Deployment replaces Pods`. Success criterion 1 asks which stopping point has been reached. |
| Inverted Task 4 message and `exit 1` | The restore fence and the Task 3 mismatch branch | The equal branch prints `overwrite did not change checksum` and does not restore. Each `exit 1` is `false`. The block stays 9 statements. The proof stays 30 statements. |
| Blue-green decision row | The old decision-table row | Cut. No outcome names it. |
| Protected visual aids | Main mermaid fences at lines 68 and 148 | Both corrected and kept. This page has mermaid fences at lines 77 and 112. Neither diagram was cut. |

### Lab

`lab_proof check` and `lab_proof run` passed at 2026-12-09T06:11:20Z. The run log finished at that instant. Result PASS. 6 required blocks, 30 of 30 statements, lab shell exit 0. Page SHA-256 `5b02366b4800979b5771899fdc2dd946b55480b40a4f900397f1b8aa1b17afd7`. Proof SHA-256 `d33d7bf119512b99cb9cecc7ccb8fd586df0f5f8c5b040f3e08f6fc27e44e5a7`. Block fence SHA-256 values are unchanged from the 586-line page: Setup `80cfcad063faed816e04aee4668c5515918376d1449377503939610e7da8bf1c` (line 295, 5), Task 1 `ae6f55f2f3862ed699289f0846ce7cc70d70aa2e4344a17afbd7ca1bab09c373` (line 341, 6), Task 2 `91713a0c786f6030d288b23857be4cd7b3ef6b061be5d17911b246df372df3d8` (line 388, 4), Task 3 `5a2bcc56896eae889e779640871461dbd6fc9ab5ad72264b1c95acd60c919b02` (line 441, 4), Task 4 `aee3711389dba36f3ca1fcfbb96506e5a63be035841ea21766bc2a6d79c721b4` (line 484, 9), Cleanup `4b936717616e3ed7d5ed3513fa80ffa84eb89f32de777b76a7cee3d1b9daf61c` (line 552, 2). The earlier pass at 2026-12-09T05:12:08Z bound the 586-line page.

### Guidance

Six `author_guidance` claims remain. G001's premises are the GitHub Actions run of jobs on a runner or in a container, the GitLab CI file of stages and jobs at the project root, the Tekton Task that runs as a Pod, and the Argo Workflows container step in a custom resource. Jenkins is not a premise of G001. G006 no longer says the principles document does not define push. Principle 3 remains agents pulling desired state, and Recreate and RollingUpdate remain how a Deployment replaces Pods. G007 still separates a `sha256sum` checksum from Cosign signing. G002, G003, and G008 keep their premises.

### Lines this record quotes

The claim ledger cites this file for labels, the planning-estimate line, and the snapshot date. The exact lines are:

- Line 2: `title: "Module 1.3: CI/CD Pipelines"`
- Line 3: `slug: prerequisites/modern-devops/module-1.3-cicd-pipelines`
- Line 4: `revision_pending: false`
- Line 5: `sidebar:`
- Line 6: `  order: 4`
- Line 9: `> **Complexity**: `[MEDIUM]``
- Line 11: `> **Time to Complete**: 100–130 minutes (planning estimate for reading, setup, practice and cleanup).`
- Line 27: `**Hypothetical scenario:** A pipeline checks one file. A later job runs a file that was rebuilt under the same name. The gate has to compare an identity, not the reused name.`
- Line 57: `<summary>Where the hand copy sits</summary>`
- Line 91: `**Snapshot as of 2026-12-09.** This changes fast; verify against the linked vendor docs before relying on specifics.`
- Line 97: `| Project | Source | Arrangement or listed uses |`
- Line 175: `| Decision | What you accept |`
- Line 257: `Commands for every block below:`
- Line 278: `<summary>Concept hint for setup</summary>`
- Line 285: `<summary>Approach hint for setup</summary>`
- Line 292: `<summary>Command hint for setup</summary>`
- Line 324: `<summary>Concept hint for storing bytes</summary>`
- Line 331: `<summary>Approach hint for storing bytes</summary>`
- Line 338: `<summary>Command hint for storing bytes</summary>`
- Line 371: `<summary>Concept hint for the gate</summary>`
- Line 378: `<summary>Approach hint for the gate</summary>`
- Line 385: `<summary>Command hint for the gate</summary>`
- Line 424: `<summary>Concept hint for promotion</summary>`
- Line 431: `<summary>Approach hint for promotion</summary>`
- Line 438: `<summary>Command hint for promotion</summary>`
- Line 467: `<summary>Concept hint for restore</summary>`
- Line 474: `<summary>Approach hint for restore</summary>`
- Line 481: `<summary>Command hint for restore</summary>`
- Line 520: `<summary>What the second name has to earn</summary>`
- Line 535: `<summary>Concept hint for cleanup</summary>`
- Line 542: `<summary>Approach hint for cleanup</summary>`
- Line 549: `<summary>Command hint for cleanup</summary>`
- Line 575: `<summary>How you check the running image</summary>`

The planning-estimate label on line 11 is the hub's 100–130 minute range, labelled here as a planning estimate. The snapshot date on line 91 is 2026-12-09, with the note to verify against the linked vendor docs before relying on specifics.

### Claim batches

291 claims. At most 12 per batch. Batch 1 also carries the whole-page omission census. Uncovered statements: none.

| Batch | Claims | Lines | Count |
| --- | --- | --- | --- |
| 1 | MD13-C001–MD13-C012 | 2–22 | 12 |
| 2 | MD13-C013–MD13-C024 | 23–46 | 12 |
| 3 | MD13-C025–MD13-C035 | 47–75; guidance MD13-G002 | 12 |
| 4 | MD13-C036–MD13-C047 | 79–100 | 12 |
| 5 | MD13-C048–MD13-C059 | 101–119 | 12 |
| 6 | MD13-C060–MD13-C069 | 121–142; guidance MD13-G001, MD13-G003 | 12 |
| 7 | MD13-C070–MD13-C080 | 144–171; guidance MD13-G006 | 12 |
| 8 | MD13-C081–MD13-C092 | 175–193 | 12 |
| 9 | MD13-C093–MD13-C104 | 195–229 | 12 |
| 10 | MD13-C105–MD13-C115 | 231–261; guidance MD13-G007 | 12 |
| 11 | MD13-C116–MD13-C127 | 262–287 | 12 |
| 12 | MD13-C128–MD13-C139 | 292–317 | 12 |
| 13 | MD13-C140–MD13-C151 | 319–346 | 12 |
| 14 | MD13-C152–MD13-C163 | 351–385 | 12 |
| 15 | MD13-C164–MD13-C175 | 388–406 | 12 |
| 16 | MD13-C176–MD13-C186 | 408–441; guidance MD13-G008 | 12 |
| 17 | MD13-C187–MD13-C198 | 442–460 | 12 |
| 18 | MD13-C199–MD13-C210 | 462–488 | 12 |
| 19 | MD13-C211–MD13-C222 | 489–500 | 12 |
| 20 | MD13-C223–MD13-C234 | 501–522 | 12 |
| 21 | MD13-C235–MD13-C246 | 528–555 | 12 |
| 22 | MD13-C247–MD13-C258 | 556–583 | 12 |
| 23 | MD13-C259–MD13-C270 | 584–598 | 12 |
| 24 | MD13-C271–MD13-C282 | 599–610 | 12 |
| 25 | MD13-C283–MD13-C285 | 611–616 | 3 |

## Ed3 repair

Recorded 2026-12-09T04:47:34Z. This section described the 582-line candidate. Ed4 repair is the authoritative description of the page this preparation seeds. Sections before this heading, and the sections after "Baseline" below, describe earlier candidates. Do not quote those sections as the current page.

The third editorial, on the 545-line page (SHA-256 `0deda091298a3371770e4e3053936198c37a0e91278806b5eeac3e6d628b64e6`), returned NEEDS_CHANGES. Module 23/40 and lab 15/25. Driver ruling MD13P-ED4 granted one structural repair of that page, a lab re-run, a reseed, and then one further Neon editorial. This section is that repair. It does not start the source round.

### Page bytes

The repaired page is 582 lines, SHA-256 `15221a8b2df3f9297fc86970f426b70fffffc77575fda512e6ac62e4ef89623e`. Earlier candidates, kept below as history: the main baseline was 717 lines, SHA-256 `189518539c532b8202b35f7a0684def42edf447f34860e1fbfea1b0be0ca26ce`; the second editorial's page was 311 lines, SHA-256 `d55df0219ed9f0582d98c0be4eb77827276c1f512684932bb5b7bc54c4b5bae3`; the third editorial's page was the 545-line digest above. This repair grew the third candidate from 545 lines to 582. It did not trim the page to chase the score.

### Outcome effect

The stated outcomes are the five bullets on lines 19–23. None was removed.

| Change | Effect on the stated outcomes |
| --- | --- |
| The SLSA row and its sources entry were removed. | No outcome names SLSA. Trivy and Cosign stay in their own snapshot table. |
| Sentences that talked about the page's own wording were removed. | No outcome removed. The tradeoffs stay in Patterns, the decision table, and Common Mistakes. |
| Outcome 3's Jenkins clause now follows the README's use list. | The use list is taught in the body at line 85, before the snapshot table and before Quiz 4. GitHub Actions, GitLab CI, Tekton, and Argo Workflows stay distinguished by how each pinned page arranges a run. |
| The both-zero RollingUpdate case is explained from the Deployment page. | Outcome 4 keeps the comparison and adds why that page refuses `maxUnavailable` 0 together with `maxSurge` 0. |
| Exercise checks sit inside `if`, and the failing branch stops. | Outcomes 2 and 5 still practise refuse, store, promote, and restore. A mismatch does not print the success line. |
| The snapshot is two tables, one axis each, and CRD, IaC, SBOM, and CVE are expanded at first use on line 83. | Outcomes 2 and 3 stay. No ranking was added. |

### Class census before this commit

| Class | Members found | Disposition |
| --- | --- | --- |
| Outcome taught only in an answer | Jenkins behaviour | Taught at line 85, then in the table at line 91, then assessed at Quiz 4 (line 200). |
| Learner prose about its own sentences | Grep for `this lesson`, `this paragraph`, and `product sentence` | No matches. |
| Mixed snapshot axis, undefined acronym, unused SLSA | Two tables, headers at lines 87 and 95. Grep for `SLSA` | No SLSA match. Line 83 defines CRD, IaC, SBOM, and CVE. |
| Duplicated assessment or a leaked answer | Quiz summaries, Pause 2, Transfer | The summary states the question. The answer is the next paragraph. The Transfer summary `How you check the running image` does not contain Digest. Pause 2's summary does not name maxSurge. Both-zero, the manual delete, and `revisionHistoryLimit` 0 are assessed in Quizzes 3 and 6. |
| Bare `test` before a success line | Grep for a line that is only `test` | No matches. Task 2 prints `promotion refused` in the unequal branch and does not copy. Tasks 3 and 4 print `checksum mismatch` and run `exit 1` in the failing branch. |
| Guidance wording for G001, G003, G007, and G008 | Lines 100, 104, 224, and 392 | G001 does not say to match a project to the page that describes that project. G003 does not say to read a row. G007 does not say "this lesson's checksum". G008 stays with the sha256sum sentence and the cp sentence. |

Grep for `always` and `only` found no matches. `never` appears once, on line 129, in "A Deployment that never reaches a complete state", which is the Deployment page's exception: cleanup starts after a complete state, and a Deployment that never completes can retain more ReplicaSets than the limit. "All existing Pods" and "by default all of the Deployment's rollout history" are quotations of that same page. The manual-delete exception is stated with the Recreate quotation, so the upgrade gap is not stated as universal.

### Lab decision

Applicable. The hands-on section asks the learner to run the Bash blocks. The proof file is `scripts/labs/proofs/md-1.3-cicd-pipelines.json`. It is not a citation candidate. This preparation has no `lab_run` claim.

`python -m scripts.labs.lab_proof run` returned PASS at 2026-12-09T04:45:07Z. Page SHA-256 `15221a8b2df3f9297fc86970f426b70fffffc77575fda512e6ac62e4ef89623e`. Proof SHA-256 `e76790b80a61078827a72894f32595a24e763a739f170cc70b12bfa387e8070b`. Schema `kubedojo-lab-proof/1`, section `## Hands-On Exercise`, timeout 180 seconds. Six blocks, 30 of 30 statements, lab shell exit 0. GNU bash 5.3.9(1)-release.

| Block | Page line | Statements | Fence SHA-256 |
| --- | --- | --- | --- |
| Setup | 266 | 5 | `80cfcad063faed816e04aee4668c5515918376d1449377503939610e7da8bf1c` |
| Task 1 | 312 | 6 | `ae6f55f2f3862ed699289f0846ce7cc70d70aa2e4344a17afbd7ca1bab09c373` |
| Task 2 | 359 | 4 | `91713a0c786f6030d288b23857be4cd7b3ef6b061be5d17911b246df372df3d8` |
| Task 3 | 412 | 4 | `90e579fa3c7282f482d30a153dc1d73a6c08e1555e39a7844a9a8bbb83fd5513` |
| Task 4 | 455 | 9 | `da1bccb1fcd98250c7af070c15eeba9776f00c20be5822549199fd7a20f056ea` |
| Cleanup | 518 | 2 | `4b936717616e3ed7d5ed3513fa80ffa84eb89f32de777b76a7cee3d1b9daf61c` |

The hosted "Lab proofs on kind" run is the pull-request check on the pushed head. This local pass does not stand in for that check.

### Guidance

Six `author_guidance` claims. Premises are the factual sentences the advice uses. None of them cites this lesson page or the lab proof.

| Claim | Line | Premises |
| --- | --- | --- |
| MD13-G002 | 71 | P1 tags can be moved and digests are fixed. P2 an omitted tag selects `latest`, and that tag should be avoided in production. Source: the Kubernetes images page. |
| MD13-G001 | 100 | P1 GitHub Actions workflows contain jobs that run on a runner or in a container. P2 GitLab CI uses a file at the project root and pipelines of stages and jobs. P3 the Jenkins README lists building, tests, static analysis, and deployment. P4 Tekton runs each Task as a Pod. P5 Argo Workflows is a Kubernetes custom resource and each step is a container. |
| MD13-G003 | 104 | P1 the OCI descriptor requires `digest` and says retrieved content should be verified against it. P2 the Trivy README lists scanner targets and findings. P3 the Cosign README lists signing, verification, and storage in a registry. |
| MD13-G006 | 133 | P1 OpenGitOps principle 3 says agents pull desired state. P2 the v1.0.0 principles document does not define push. P3 the Deployment page describes Pod replacement and does not define principle 3. |
| MD13-G007 | 224 | P1 `sha256sum` prints or checks a SHA256 checksum. P2 the Cosign README describes signing, not a sha256sum checksum. |
| MD13-G008 | 392 | P1 `sha256sum` prints or checks a SHA256 checksum of each file. P2 `cp` copies a source to a destination. |

### Claims this record supports

These claims cite this file and no upstream capture. The quote for each one is the page line itself, which this list repeats, or the sentence in this section that states the same fact.

The frontmatter this seed binds is:

```
title: "Module 1.3: CI/CD Pipelines"
slug: prerequisites/modern-devops/module-1.3-cicd-pipelines
revision_pending: false
sidebar:
  order: 4
```

The banner complexity line, copied from the page, is:

```
> **Complexity**: `[MEDIUM]`
```


Line 27 is a hypothetical scenario: a pipeline checks one file, a later job runs a file rebuilt under the same name, and the gate has to compare an identity rather than the reused name. It is not a reported incident. It states no adoption number and no incident figure.

The time line's parenthetical, "planning estimate for reading, setup, practice and cleanup", is this page's label for the hub's `100–130 min` range. The hub row is the range. This sentence is the label.

The snapshot date 2026-12-09 is the authoring date of this repair. The durable-vendor rule requires a visible date and a verify-before-relying note. Line 81 is that note.

Table headers at lines 87, 95, and 145 name the column axis. They add no vendor fact.

`Command pages for every block below:` introduces the linked command pages. It states no flag of its own.

Each summary line below is a label. The answer is the following paragraph, and that paragraph has its own claim. The transfer summary does not contain the word Digest.

- Line 57: `<summary>Where the hand copy sits</summary>`
- Line 249: `<summary>Concept hint for setup</summary>`
- Line 256: `<summary>Approach hint for setup</summary>`
- Line 263: `<summary>Command hint for setup</summary>`
- Line 295: `<summary>Concept hint for storing bytes</summary>`
- Line 302: `<summary>Approach hint for storing bytes</summary>`
- Line 309: `<summary>Command hint for storing bytes</summary>`
- Line 342: `<summary>Concept hint for the gate</summary>`
- Line 349: `<summary>Approach hint for the gate</summary>`
- Line 356: `<summary>Command hint for the gate</summary>`
- Line 395: `<summary>Concept hint for promotion</summary>`
- Line 402: `<summary>Approach hint for promotion</summary>`
- Line 409: `<summary>Command hint for promotion</summary>`
- Line 438: `<summary>Concept hint for restore</summary>`
- Line 445: `<summary>Approach hint for restore</summary>`
- Line 452: `<summary>Command hint for restore</summary>`
- Line 486: `<summary>What the second name has to earn</summary>`
- Line 501: `<summary>Concept hint for cleanup</summary>`
- Line 508: `<summary>Approach hint for cleanup</summary>`
- Line 515: `<summary>Command hint for cleanup</summary>`
- Line 541: `<summary>How you check the running image</summary>`

The Page metadata table later in this file still matches this page: title, slug, `revision_pending: false`, sidebar order 4, complexity MEDIUM, the 100–130 minute planning estimate, and the two prerequisites.

### Omission census

Uncovered statements: 0. Statement lines: 270. Each has one claim. Headings, blank lines, a lone `---`, a lone `>`, `<details>`, `</details>`, a table separator row, and a fence marker are not statements. Summary lines, the diagram body, and Bash fence lines are statements. Claim text is the full page line at that number. No lab-proof file is a candidate. The SLSA capture is not a candidate.

| Line | Claim | Kind | Candidates |
| --- | --- | --- | --- |
| 2 | MD13-C001 | internal | this record |
| 3 | MD13-C002 | internal | this record |
| 4 | MD13-C003 | internal | this record |
| 5 | MD13-C004 | internal | this record |
| 6 | MD13-C005 | internal | this record |
| 9 | MD13-C006 | internal | this record |
| 11 | MD13-C007 | internal | hub, this record |
| 13 | MD13-C008 | internal | module 1.1, module 1.2 |
| 19 | MD13-C009 | external | capture 00, capture 01, capture 02 |
| 20 | MD13-C010 | external | capture 31, capture 07, capture 06 |
| 21 | MD13-C011 | external | capture 00, capture 37, capture 23, capture 08, capture 09, capture 10 |
| 22 | MD13-C012 | external | capture 12, capture 04 |
| 23 | MD13-C013 | external | capture 13, capture 31 |
| 27 | MD13-C014 | internal | this record |
| 29 | MD13-C015 | mixed | module 1.1, module 1.2, capture 00, capture 04 |
| 33 | MD13-C016 | external | capture 00, capture 01, capture 02 |
| 35 | MD13-C017 | external | capture 00, capture 01 |
| 37 | MD13-C018 | external | capture 01, capture 00, capture 02, capture 12 |
| 39 | MD13-C019 | external | capture 02, capture 00, capture 01 |
| 42 | MD13-C020 | external | capture 00, capture 01 |
| 43 | MD13-C021 | external | capture 00, capture 01 |
| 44 | MD13-C022 | external | capture 00, capture 01 |
| 45 | MD13-C023 | external | capture 00, capture 01 |
| 46 | MD13-C024 | external | capture 00, capture 01 |
| 47 | MD13-C025 | external | capture 00, capture 01 |
| 48 | MD13-C026 | external | capture 00, capture 01 |
| 49 | MD13-C027 | external | capture 00, capture 01 |
| 52 | MD13-C028 | external | capture 00, capture 31 |
| 54 | MD13-C029 | external | capture 00 |
| 57 | MD13-C030 | internal | this record |
| 59 | MD13-C031 | external | capture 00, capture 01, capture 02 |
| 65 | MD13-C032 | external | capture 00, capture 01 |
| 67 | MD13-C033 | external | capture 13 |
| 69 | MD13-C034 | external | capture 05 |
| 71 | MD13-G002 | external | capture 13 |
| 75 | MD13-C035 | external | capture 31 |
| 77 | MD13-C036 | mixed | capture 07, capture 06, durable-vendor rule |
| 81 | MD13-C037 | internal | durable-vendor rule, this record |
| 83 | MD13-C038 | mixed | capture 00, capture 10, capture 07, capture 06, module 1.1 |
| 85 | MD13-C039 | external | capture 08 |
| 87 | MD13-C040 | internal | this record |
| 89 | MD13-C041 | external | capture 37 |
| 90 | MD13-C042 | external | capture 23, capture 00, capture 01 |
| 91 | MD13-C043 | external | capture 08 |
| 92 | MD13-C044 | external | capture 09, capture 00 |
| 93 | MD13-C045 | external | capture 10 |
| 95 | MD13-C046 | internal | this record |
| 97 | MD13-C047 | external | capture 07 |
| 98 | MD13-C048 | external | capture 06, capture 05 |
| 100 | MD13-G001 | external | capture 37, capture 23, capture 08, capture 09, capture 10 |
| 102 | MD13-C049 | external | capture 07, capture 06, capture 05 |
| 104 | MD13-G003 | external | capture 05, capture 07, capture 06 |
| 108 | MD13-C050 | external | capture 12, capture 04 |
| 110 | MD13-C051 | external | capture 12 |
| 112 | MD13-C052 | external | capture 12 |
| 114 | MD13-C053 | external | capture 12 |
| 116 | MD13-C054 | external | capture 12 |
| 118 | MD13-C055 | external | capture 12 |
| 121 | MD13-C056 | external | capture 12 |
| 123 | MD13-C057 | external | capture 12 |
| 127 | MD13-C058 | external | capture 00, capture 01, capture 12 |
| 129 | MD13-C059 | external | capture 12 |
| 131 | MD13-C060 | mixed | capture 04, module 1.2, capture 12 |
| 133 | MD13-G006 | external | capture 04, capture 12 |
| 137 | MD13-C061 | external | capture 00, capture 01, capture 02 |
| 139 | MD13-C062 | external | capture 13, capture 31, capture 34 |
| 141 | MD13-C063 | external | capture 12, capture 04 |
| 145 | MD13-C064 | internal | this record |
| 147 | MD13-C065 | external | capture 12 |
| 148 | MD13-C066 | external | capture 12 |
| 149 | MD13-C067 | external | capture 12 |
| 150 | MD13-C068 | external | capture 12 |
| 151 | MD13-C069 | external | capture 12 |
| 152 | MD13-C070 | external | capture 00, capture 01 |
| 153 | MD13-C071 | external | capture 12, capture 04 |
| 154 | MD13-C072 | external | capture 12 |
| 155 | MD13-C073 | external | capture 13 |
| 156 | MD13-C074 | external | capture 13 |
| 160 | MD13-C075 | external | capture 31 |
| 164 | MD13-C076 | external | capture 31 |
| 166 | MD13-C077 | external | capture 13 |
| 168 | MD13-C078 | external | capture 12 |
| 170 | MD13-C079 | external | capture 12 |
| 172 | MD13-C080 | external | capture 12, capture 04 |
| 174 | MD13-C081 | external | capture 00, capture 07, capture 06, capture 31 |
| 179 | MD13-C082 | external | capture 00, capture 01, capture 02 |
| 181 | MD13-C083 | external | capture 00, capture 01, capture 02 |
| 186 | MD13-C084 | external | capture 07, capture 06 |
| 188 | MD13-C085 | mixed | capture 07, capture 06, capture 31, module 1.1 |
| 193 | MD13-C086 | external | capture 12, capture 04 |
| 195 | MD13-C087 | external | capture 12, capture 04 |
| 200 | MD13-C088 | external | capture 00, capture 37, capture 23, capture 08, capture 09, capture 10 |
| 202 | MD13-C089 | external | capture 00, capture 37, capture 23, capture 08, capture 09, capture 10 |
| 207 | MD13-C090 | external | capture 13 |
| 209 | MD13-C091 | external | capture 13 |
| 214 | MD13-C092 | external | capture 12 |
| 216 | MD13-C093 | external | capture 12 |
| 222 | MD13-C094 | external | capture 31, capture 06, capture 05 |
| 224 | MD13-G007 | external | capture 31, capture 06 |
| 226 | MD13-C095 | external | capture 30 |
| 228 | MD13-C096 | internal | this record |
| 230 | MD13-C097 | external | capture 30, capture 01 |
| 231 | MD13-C098 | external | capture 32 |
| 232 | MD13-C099 | external | capture 33 |
| 233 | MD13-C100 | external | capture 31 |
| 234 | MD13-C101 | external | capture 36 |
| 235 | MD13-C102 | external | capture 34 |
| 236 | MD13-C103 | external | capture 35 |
| 238 | MD13-C104 | external | capture 31, capture 30 |
| 242 | MD13-C105 | external | capture 32 |
| 244 | MD13-C106 | external | capture 32, capture 30 |
| 246 | MD13-C107 | external | capture 32, capture 33 |
| 249 | MD13-C108 | internal | this record |
| 251 | MD13-C109 | external | capture 31, capture 32 |
| 256 | MD13-C110 | internal | this record |
| 258 | MD13-C111 | external | capture 32, capture 33 |
| 263 | MD13-C112 | internal | this record |
| 266 | MD13-C113 | external | capture 32, capture 30 |
| 267 | MD13-C114 | external | capture 30 |
| 268 | MD13-C115 | external | capture 33 |
| 269 | MD13-C116 | external | capture 30 |
| 270 | MD13-C117 | external | capture 30 |
| 275 | MD13-C118 | external | capture 32, capture 33 |
| 279 | MD13-C119 | external | capture 31 |
| 281 | MD13-C120 | external | capture 31, capture 36 |
| 283 | MD13-C121 | external | capture 31, capture 33 |
| 285 | MD13-C122 | external | capture 31, capture 34 |
| 288 | MD13-C123 | external | capture 31 |
| 290 | MD13-C124 | external | capture 31 |
| 295 | MD13-C125 | internal | this record |
| 297 | MD13-C126 | external | capture 31 |
| 302 | MD13-C127 | internal | this record |
| 304 | MD13-C128 | external | capture 31, capture 33, capture 34 |
| 309 | MD13-C129 | internal | this record |
| 312 | MD13-C130 | external | capture 31 |
| 313 | MD13-C131 | external | capture 36, capture 30 |
| 314 | MD13-C132 | external | capture 33, capture 30 |
| 315 | MD13-C133 | external | capture 34, capture 30 |
| 316 | MD13-C134 | external | capture 30 |
| 317 | MD13-C135 | external | capture 30 |
| 322 | MD13-C136 | external | capture 31, capture 05, capture 33, capture 30 |
| 326 | MD13-C137 | external | capture 31 |
| 328 | MD13-C138 | external | capture 31 |
| 331 | MD13-C139 | external | capture 31 |
| 333 | MD13-C140 | external | capture 31 |
| 337 | MD13-C141 | external | capture 31, capture 33, capture 30 |
| 339 | MD13-C142 | external | capture 31 |
| 342 | MD13-C143 | internal | this record |
| 344 | MD13-C144 | external | capture 31, capture 34 |
| 349 | MD13-C145 | internal | this record |
| 351 | MD13-C146 | external | capture 31, capture 33 |
| 356 | MD13-C147 | internal | this record |
| 359 | MD13-C148 | external | capture 30 |
| 360 | MD13-C149 | external | capture 31 |
| 361 | MD13-C150 | external | capture 36, capture 30 |
| 362 | MD13-C151 | external | capture 30 |
| 363 | MD13-C152 | external | capture 30 |
| 364 | MD13-C153 | external | capture 34 |
| 365 | MD13-C154 | external | capture 30 |
| 366 | MD13-C155 | external | capture 30 |
| 367 | MD13-C156 | external | capture 30 |
| 368 | MD13-C157 | external | capture 30 |
| 373 | MD13-C158 | external | capture 31, capture 30 |
| 377 | MD13-C159 | external | capture 31 |
| 379 | MD13-C160 | external | capture 31, capture 33, capture 34 |
| 382 | MD13-C161 | external | capture 31 |
| 384 | MD13-C162 | external | capture 31 |
| 388 | MD13-C163 | external | capture 31, capture 30 |
| 390 | MD13-C164 | external | capture 31 |
| 392 | MD13-G008 | external | capture 31, capture 34 |
| 395 | MD13-C165 | internal | this record |
| 397 | MD13-C166 | external | capture 31 |
| 402 | MD13-C167 | internal | this record |
| 404 | MD13-C168 | external | capture 31, capture 30 |
| 409 | MD13-C169 | internal | this record |
| 412 | MD13-C170 | external | capture 34, capture 30 |
| 413 | MD13-C171 | external | capture 31 |
| 414 | MD13-C172 | external | capture 36, capture 30 |
| 415 | MD13-C173 | external | capture 30 |
| 416 | MD13-C174 | external | capture 30 |
| 417 | MD13-C175 | external | capture 30 |
| 418 | MD13-C176 | external | capture 30 |
| 419 | MD13-C177 | external | capture 30 |
| 420 | MD13-C178 | external | capture 30 |
| 421 | MD13-C179 | external | capture 30 |
| 422 | MD13-C180 | external | capture 30 |
| 427 | MD13-C181 | external | capture 31, capture 30 |
| 431 | MD13-C182 | external | capture 31, capture 34 |
| 433 | MD13-C183 | external | capture 31, capture 30 |
| 435 | MD13-C184 | external | capture 31 |
| 438 | MD13-C185 | internal | this record |
| 440 | MD13-C186 | external | capture 31 |
| 445 | MD13-C187 | internal | this record |
| 447 | MD13-C188 | external | capture 31, capture 34, capture 30 |
| 452 | MD13-C189 | internal | this record |
| 455 | MD13-C190 | external | capture 30 |
| 456 | MD13-C191 | external | capture 30 |
| 457 | MD13-C192 | external | capture 31 |
| 458 | MD13-C193 | external | capture 36, capture 30 |
| 459 | MD13-C194 | external | capture 30 |
| 460 | MD13-C195 | external | capture 30 |
| 461 | MD13-C196 | external | capture 30 |
| 462 | MD13-C197 | external | capture 30 |
| 463 | MD13-C198 | external | capture 30 |
| 464 | MD13-C199 | external | capture 34, capture 30 |
| 465 | MD13-C200 | external | capture 31 |
| 466 | MD13-C201 | external | capture 36, capture 30 |
| 467 | MD13-C202 | external | capture 30 |
| 468 | MD13-C203 | external | capture 30 |
| 469 | MD13-C204 | external | capture 30 |
| 470 | MD13-C205 | external | capture 30 |
| 471 | MD13-C206 | external | capture 30 |
| 472 | MD13-C207 | external | capture 30 |
| 473 | MD13-C208 | external | capture 30 |
| 474 | MD13-C209 | external | capture 30 |
| 479 | MD13-C210 | external | capture 31, capture 30 |
| 483 | MD13-C211 | external | capture 31, capture 34 |
| 486 | MD13-C212 | internal | this record |
| 488 | MD13-C213 | external | capture 31 |
| 494 | MD13-C214 | external | capture 32 |
| 496 | MD13-C215 | external | capture 32, capture 35, capture 30 |
| 498 | MD13-C216 | external | capture 32, capture 35 |
| 501 | MD13-C217 | internal | this record |
| 503 | MD13-C218 | external | capture 32 |
| 508 | MD13-C219 | internal | this record |
| 510 | MD13-C220 | external | capture 32, capture 35, capture 30 |
| 515 | MD13-C221 | internal | this record |
| 518 | MD13-C222 | external | capture 30 |
| 519 | MD13-C223 | external | capture 30 |
| 520 | MD13-C224 | external | capture 30 |
| 521 | MD13-C225 | external | capture 35, capture 30 |
| 522 | MD13-C226 | external | capture 30 |
| 523 | MD13-C227 | external | capture 30 |
| 524 | MD13-C228 | external | capture 30 |
| 525 | MD13-C229 | external | capture 30 |
| 526 | MD13-C230 | external | capture 30 |
| 527 | MD13-C231 | external | capture 30 |
| 532 | MD13-C232 | external | capture 32, capture 35, capture 30 |
| 536 | MD13-C233 | external | capture 13, capture 31 |
| 538 | MD13-C234 | external | capture 13 |
| 541 | MD13-C235 | internal | this record |
| 543 | MD13-C236 | external | capture 13, capture 06, capture 31 |
| 549 | MD13-C237 | external | capture 00, capture 01, capture 02 |
| 550 | MD13-C238 | external | capture 13 |
| 551 | MD13-C239 | external | capture 07, capture 06, capture 31 |
| 552 | MD13-C240 | external | capture 00, capture 37, capture 23, capture 08, capture 09, capture 10 |
| 553 | MD13-C241 | external | capture 12, capture 04 |
| 554 | MD13-C242 | external | capture 31, capture 34, capture 35 |
| 558 | MD13-C243 | external | capture 00 |
| 559 | MD13-C244 | external | capture 01, capture 00 |
| 560 | MD13-C245 | external | capture 02, capture 00 |
| 561 | MD13-C246 | external | capture 13 |
| 562 | MD13-C247 | external | capture 05 |
| 563 | MD13-C248 | external | capture 07 |
| 564 | MD13-C249 | external | capture 06 |
| 565 | MD13-C250 | external | capture 37 |
| 566 | MD13-C251 | external | capture 23, capture 00, capture 01 |
| 567 | MD13-C252 | external | capture 08 |
| 568 | MD13-C253 | external | capture 09 |
| 569 | MD13-C254 | external | capture 10 |
| 570 | MD13-C255 | external | capture 12 |
| 571 | MD13-C256 | external | capture 04 |
| 572 | MD13-C257 | external | capture 30 |
| 573 | MD13-C258 | external | capture 32 |
| 574 | MD13-C259 | external | capture 33 |
| 575 | MD13-C260 | external | capture 31 |
| 576 | MD13-C261 | external | capture 36 |
| 577 | MD13-C262 | external | capture 34 |
| 578 | MD13-C263 | external | capture 35 |
| 582 | MD13-C264 | internal | module 1.4 |

### Round batches

23 batches. At most 12 claims each. Batch 1 also carries this omission census. The runner does the round after this pull request lands. This preparation does not launch it.

| Batch | Claims | Count | Lines |
| --- | --- | --- | --- |
| 1 | MD13-C001–MD13-C012 | 12 | 2–22 |
| 2 | MD13-C013–MD13-C024 | 12 | 23–46 |
| 3 | MD13-C025–MD13-C035 | 12 | 47–75; guidance MD13-G002 |
| 4 | MD13-C036–MD13-C047 | 12 | 77–97 |
| 5 | MD13-C048–MD13-C057 | 12 | 98–123; guidance MD13-G001, MD13-G003 |
| 6 | MD13-C058–MD13-C068 | 12 | 127–150; guidance MD13-G006 |
| 7 | MD13-C069–MD13-C080 | 12 | 151–172 |
| 8 | MD13-C081–MD13-C092 | 12 | 174–214 |
| 9 | MD13-C093–MD13-C103 | 12 | 216–236; guidance MD13-G007 |
| 10 | MD13-C104–MD13-C115 | 12 | 238–268 |
| 11 | MD13-C116–MD13-C127 | 12 | 269–302 |
| 12 | MD13-C128–MD13-C139 | 12 | 304–331 |
| 13 | MD13-C140–MD13-C151 | 12 | 333–362 |
| 14 | MD13-C152–MD13-C163 | 12 | 363–388 |
| 15 | MD13-C164–MD13-C174 | 12 | 390–416; guidance MD13-G008 |
| 16 | MD13-C175–MD13-C186 | 12 | 417–440 |
| 17 | MD13-C187–MD13-C198 | 12 | 445–463 |
| 18 | MD13-C199–MD13-C210 | 12 | 464–479 |
| 19 | MD13-C211–MD13-C222 | 12 | 483–518 |
| 20 | MD13-C223–MD13-C234 | 12 | 519–538 |
| 21 | MD13-C235–MD13-C246 | 12 | 541–561 |
| 22 | MD13-C247–MD13-C258 | 12 | 562–573 |
| 23 | MD13-C259–MD13-C264 | 6 | 574–582 |

## Baseline

The English page on the pinned main bytes has 717 lines and SHA-256 `189518539c532b8202b35f7a0684def42edf447f34860e1fbfea1b0be0ca26ce`. No canonical seed existed. The empty branch pin is `edc2b6d8f2d6f3ae53efc911d0510f9dbe6670e3`, and that commit still carries those page bytes. The preparation does not rewrite for a word quota. It keeps the CI/CD spine and replaces unsourced, volatile, or unsafe material. The repaired page is 311 lines, SHA-256 `d55df0219ed9f0582d98c0be4eb77827276c1f512684932bb5b7bc54c4b5bae3`.

## Baseline editorial

Gemini 4 Neon High returned `NEEDS_CHANGES` on that pin. Module 25/40 (D1 4, D2 through D8 are 3). Lab 11/25 (L1 3, L2 through L5 are 2). Citation Gate failed. Prediction clauses 1, 2, 3, and 5 failed. Clause 4 failed on sectioning: the count was 4 and the raw position passed, but the cards sat inside Task 7. The [baseline reply](2026-12-09-modern-devops-module-1.3-baseline-editorial.md) is the verbatim result with filesystem locations redacted. Dispatch result SHA-256 `c7fe93f92ed4dc72f6e421368d27d6f232f96baabaecb640d92f7912fe28569e`. Finished `2026-12-09T02:59:08.051033+00:00`. Task `turn-kd-38-md13prep-ed1`, run nonce `ff277307cbd34bdd9e36cebd8216ec9e`.

Legacy `check_citations.py` returned PASS with 17 sources, and `verify_module.py` reported `anti_fabrication_no_unsourced_anecdote: true` and `outcomes_aligned: true`. `passed: false` only because `sources_all_reachable: false` with 17 offline `fetch_failed`. That reachability result is unknown. It is not proof that the URLs were broken, and it did not see the unsourced story.

| Baseline finding | Disposition |
| --- | --- |
| M1. Unsourced canary war story, uncited timing claims, and a fabricated Trivy CVE table including `Total: 0`. | Cut. No incident story, no timing number, and no invented scanner output remain. |
| M2. Response instruction after the reveal, disclaimer transitions, and Cards A through D inside Task 7. | Cut. Prompt before reveal. Five scenario quizzes. Zero cards. One transfer after the tasks and before the success criteria. The rubric allows zero cards. |
| M3. Diagram and prose signed an image before it was stored. | Cut the diagram. The advice now says to give the bytes an identity and store that identity before describing a signature. The exercise does not run Cosign. |
| M4. `Kubernetes 1.35+`, undated tool claims, and leadership language such as gold standard. | Cut. One peer snapshot dated 2026-12-09. No ranking and no market-share sentence. |
| M5. Hosted GitHub Actions exercise with floating tags, an npm cache, and `--vuln-type`. | Not carried forward. The exercise is local Bash. It does not use a hosted account, Docker, Trivy, Cosign, or a cluster. |
| M6. Outcomes 2, 3, and 5 were not delivered by the exercise. | Outcome 2 is the checksum, the refusing gate, the store, and the promotion of the same bytes. Scan and sign are read from pinned sentences and are not run. Outcome 3 is matching a quoted sentence, including GitLab CI and Jenkins, not a ranking. Outcome 5 keeps the digest and the earlier gate. Caching and vendor timeouts are cut. |
| M7. Worked example and unexplained names (SAST, OIDC, expand-and-contract). | The worked example is one labelled hypothetical. Those unexplained names are removed rather than defined. |
| M8. The exercise was not a runnable local proof. | Six Bash fences, command-page links, cleanup, three-tier hints, and a proof bound to the repaired page. |
| M9. Orphaned kubectl sentence, re-teaching of Modules 1.1 and 1.2, and duplicated pattern and mistake sections. | The kubectl sentence is gone. One bridge sentence names the two lessons and does not re-teach them. Pattern and mistake sections are removed. The Deployment exceptions and the gate carry the mistakes that still have a source. |
| N1. Banner colons inside bold, and `## Learning Outcomes`. | `**Complexity**:` and `## What You'll Be Able to Do`. |
| N2. Kitchen analogy. | Cut. |
| N3. CruiseControl and Flickr history lines. | Cut. |
| N4. Truncated workflow YAML. | Cut. Illustrative CI YAML is not in the repaired page. |
| N5. Repeated summary labels. | The two pause answers use `Answer`. The five quizzes use numbered questions. No code span inside a summary. |

## Section map

The repaired page is shorter because unsourced and volatile sections were removed. Every stated outcome remains, narrowed where a source was missing. The narrowing is in the outcome table below.

| Baseline section | Lines | Change | Effect on the stated outcomes |
| --- | --- | --- | --- |
| Learning Outcomes | 17–25 | Five outcomes rewritten to the sentences that have sources. | No outcome removed. Outcomes 2, 3, and 5 are narrower. |
| Why This Module Matters | 27–36 | War story and timings replaced by one hypothetical and a bridge to Modules 1.1 and 1.2. | No outcome removed. |
| Core Concepts | 37–61 | Replaced by glossary quotations and one pause. | Outcome 1 stays, and it now includes where each glossary description stops. |
| Anatomy of a Pipeline | 62–131 | Unsourced stage tour, mermaid, and the worked commit story cut. | Outcome 2 no longer promises a live multi-stage vendor pipeline. The identity, store, and promote sequence remains and is practised. |
| Infrastructure as Code in the Pipeline | 132–143 | Re-teaching cut. One bridge sentence remains. | No outcome removed. |
| Container-Native CI/CD | 144–177 | Trivy, Cosign, SLSA, and the images page quoted. Signing-before-store diagram cut. | Outcome 2 reads scan and sign sentences and does not run those programs. |
| Tool Comparison | 178–204 | Rankings cut. One dated peer table. Argo Workflows added because its README was captured. | Outcome 3 is matching a quoted sentence, not a trade-off ranking. |
| Deployment Strategies | 205–236 | Unsourced risk, cost, and rollback-speed table cut. Recreate, RollingUpdate, the canary sentence, and the rollback limits are quoted from the Deployment page. | Outcome 4 stays. Blue-green is named from the glossary and its traffic rules are not defined. |
| Patterns and Anti-Patterns | 237–261 | Cut. | No outcome removed. The sourced exceptions moved to the Deployment section and the gate. |
| Decision Framework | 262–277 | Cut. It ranked tools. | Outcome 3 no longer promises a ranking. |
| Did You Know | 278–284 | CruiseControl, Flickr, and DORA lines cut. | No outcome removed. No adoption number remains. |
| Common Mistakes | 285–295 | Cut as a section. | Caching and vendor timeouts leave outcome 5. The digest and the earlier gate stay. |
| Quiz | 296–339 | Replaced by five scenarios. | Assessment remains. |
| Hands-On, Tasks 1–7 | 340–684 | Hosted GitHub Actions, npm, Docker, and Trivy exercise not carried forward. | Outcome 2 is practised as checksum, refuse, store, and promote. The exercise does not create a Deployment. |
| Success criteria and sources | 685–712 | Rebuilt against the repaired page and the captured URLs. | No outcome removed. |
| Next Module | 713–717 | Title and route only. | No outcome removed. Module 1.4 is not paraphrased. |
| Cards A–D | inside Task 7 | Retired. | Assessment remains the quizzes, the pauses, and the transfer. |

## Repaired outcomes

| Outcome | Where it is taught and checked |
| --- | --- |
| Differentiate continuous integration, continuous delivery, and continuous deployment by the CNCF glossary, including where each description stops. | The three glossary paragraphs, the first pause, quiz 1, and the first success criterion. |
| Rehearse one artifact: checksum, refuse a changed copy, store the original bytes, and promote those same bytes. Read Trivy and Cosign. Do not run them. Do not start a cluster. | The images page, the OCI descriptor, the Trivy and Cosign sentences, Tasks 1 through 3, and quizzes 2 and 5. |
| Match GitHub Actions, GitLab CI, Jenkins, Tekton, and Argo Workflows to one pinned sentence each. Do not rank them. | The dated snapshot, the second pause, and quiz 4. |
| Compare Recreate, RollingUpdate, and the Deployment canary sentence, and contrast that shape with the OpenGitOps pull principle. Do not define blue-green traffic rules. | The Deployment paragraphs, principle 3, and quiz 3. |
| Explain a moved tag versus a digest, and show a gate that refuses promotion when the checksum changes. | The images paragraph, Task 2, and quiz 5. |

Effects recorded here: outcome 2 no longer promises a live scan, a live signature, or a cluster deploy. Outcome 3 no longer promises a ranking. Outcome 5 no longer promises caching or a vendor timeout. The exercise does not create a Deployment.

## Page metadata

| Field | Value |
| --- | --- |
| title | Module 1.3: CI/CD Pipelines |
| slug | prerequisites/modern-devops/module-1.3-cicd-pipelines |
| revision_pending | false |
| sidebar order | 4 |
| Complexity | `[MEDIUM]` |
| Time | 100–130 minutes (planning estimate for reading, setup, practice and cleanup) |
| Prerequisites | Module 1.1: Infrastructure as Code, and Module 1.2: GitOps |

The English hub row still reads CI/CD Pipelines, 100–130 min, "Compare integration, delivery, and deployment workflows." This repair does not edit the hub. The banner labels that same range as a planning estimate. The banner line is `> **Time to Complete**: 100–130 minutes (planning estimate for reading, setup, practice and cleanup).` The complexity line is `> **Complexity**: `[MEDIUM]``.

Frontmatter on the repaired page:

```
title: "Module 1.3: CI/CD Pipelines"
slug: prerequisites/modern-devops/module-1.3-cicd-pipelines
revision_pending: false
sidebar:
  order: 4
```

## Lab decision

The exercise asks the learner to run commands. A lab proof applies. `scripts/labs/proofs/md-1.3-cicd-pipelines.json` binds the repaired page.

| Field | Value |
| --- | --- |
| Page SHA-256 | `d55df0219ed9f0582d98c0be4eb77827276c1f512684932bb5b7bc54c4b5bae3` |
| Proof SHA-256 | `43158be990b6583d5f2e98422524a38c933687452f8d4548a2d20f2cbb7efe84` |
| Schema | `kubedojo-lab-proof/1` |
| Timeout | 180 seconds |
| Blocks | 6 required, 29 statements |
| Local `lab_proof.py check` | exit 0 at 2026-12-09T03:33:58Z |
| Local `lab_proof.py run` | PASS at 2026-12-09T03:34:16Z, 29 of 29 statements, lab shell exit 0, bash GNU bash 5.3.9(1)-release |
| Hosted "Lab proofs on kind" | Not run yet. The PR run is the hosted evidence. |

The exercise does not invoke Git, so it does not clear `GIT_DIR`. It does not start kind, Docker, or a registry. The checksum is a SHA256 checksum of a text file, labelled as a stand-in, not an OCI digest and not a Cosign signature. The gate prints `promotion refused` inside an `if` and does not copy the changed file. Cleanup removes the workspace only when the path matches `/tmp/`.

## Guidance claims

Eight sentences are labelled `**Lesson advice.**` Each is an `author_guidance` claim. Premises cite upstream pages, not this lesson. No lab-proof file is a candidate.

| ID | Line | Advice | Premises |
| --- | --- | --- | --- |
| MD13-G001 | 31 | **Lesson advice.** Product sentences that can go stale live only in the dated snapshot. | P1: The pinned GitHub Actions introduction describes workflows that build and test pull requests.; P2: The GitLab CI/CD page, the Jenkins README, the Tekton pipelines document, and the Argo Workflows README each describe that project's own model. |
| MD13-G002 | 56 | **Lesson advice.** When a manifest names an image, follow the images page: do not rely on a tag that can move, and do not leave the tag off. Name a digest, or a tag you mean, and treat the digest as the identity you can verify. | P1: The Kubernetes images page says tags can be moved to point to different images, but digests are fixed.; P2: The same page says that if you do not specify a tag, Kubernetes assumes you mean the tag latest, and that you should avoid using the latest tag when deploying containers in production. |
| MD13-G003 | 62 | **Lesson advice.** Give the bytes an identity and store that identity before you describe a signature on them. Read the Cosign sentence as signing, verification, and storage in a registry. Do not read it as a test that the application logic is correct. | P1: The OCI image descriptor says the digest property is required and that retrieved content should be verified against this digest when consumed via untrusted sources.; P2: The Cosign v3.1.6 README describes signing OCI containers and other artifacts using Sigstore, including container signing, verification, and storage in an OCI registry. |
| MD13-G004 | 66 | **Lesson advice.** Stop at those sentences. Do not add a SLSA level number this page does not quote. | P1: The SLSA v1.2 index says SLSA is a specification for describing and incrementally improving supply chain security, organized into a series of levels that describe increasing security guarantees.; P2: The same index says version 1.2 defines several SLSA levels and tracks, as well as recommended attestation formats, including provenance. |
| MD13-G005 | 80 | **Lesson advice.** Match a platform to a sentence you can quote from its own page. Do not add a strength, a weakness, or a market position this table does not contain. | P1: The GitHub Actions introduction describes workflows, jobs, and runners for that product.; P2: The GitLab CI page, the Jenkins README, the Tekton pipelines document, and the Argo Workflows README each describe that project's own model. |
| MD13-G006 | 105 | **Lesson advice.** A job that applies a change by calling the cluster API from outside the cluster is not principle 3. Principle 3 names agents that pull. The principles document does not define the word push. The Deployment strategies above are about how a Deployment replaces Pods. They are not a definition of principle 3. | P1: OpenGitOps principle 3 says software agents automatically pull the desired state declarations from the source.; P2: The v1.0.0 principles document does not define the word push.; P3: The Kubernetes Deployment page describes how a Deployment replaces Pods. It does not define OpenGitOps principle 3. |
| MD13-G007 | 148 | **Lesson advice.** Use the rehearsal to see identity, a refusing gate, a store, and a promotion of the same bytes. Do not call the file an image, and do not call the checksum a Cosign signature. | P1: The Debian bookworm sha256sum page describes printing a SHA256 checksum of a file.; P2: The Cosign v3.1.6 README describes container signing, verification, and storage in an OCI registry. It does not describe this lesson's checksum file as a signature. |
| MD13-G008 | 273 | **Lesson advice.** Copy from `store` under the original checksum. The check is the promoted file's checksum against that stored checksum. Leaving the changed `artifact.txt` in place is not a promotion. | P1: sha256sum prints a checksum of the file it reads.; P2: A changed file does not have the same checksum as the file that was stored, so the stored checksum identifies the original bytes. |

## Omission census (superseded, 311-line candidate)

Sixty factual claims and eight guidance claims cover every material statement. Lines outside those claims are frontmatter delimiters, blank lines, the blank blockquote markers between banner fields, headings, disclosure wrappers (`<details>` and `</details>`), the table separator, and the Bash fence markers. The census lists zero uncovered statements. No lab-proof file is a candidate.

| Claim | Lines | Kind | Opening |
| --- | --- | --- | --- |
| MD13-C001 | 2-6 | internal | title: "Module 1.3: CI/CD Pipelines" slug: prerequisites/modern-devops/module-1.3-cicd-pip |
| MD13-C002 | 9-9 | internal | > **Complexity**: `[MEDIUM]` |
| MD13-C003 | 11-11 | internal | > **Time to Complete**: 100–130 minutes (planning estimate for reading, setup, practice an |
| MD13-C004 | 13-13 | internal | > **Prerequisites**: [Module 1.1: Infrastructure as Code](/prerequisites/modern-devops/mod |
| MD13-C005 | 17-17 | external | - Differentiate continuous integration, continuous delivery, and continuous deployment by  |
| MD13-C006 | 18-18 | mixed | - Rehearse one artifact: checksum it, refuse a changed copy, store the original bytes unde |
| MD13-C007 | 19-19 | mixed | - Match GitHub Actions, GitLab CI, Jenkins, Tekton, and Argo Workflows to the operating se |
| MD13-C008 | 20-20 | mixed | - Compare Recreate, RollingUpdate, and the Deployment page's canary sentence, and contrast |
| MD13-C009 | 21-21 | mixed | - Explain a moved tag versus a digest from the Kubernetes images page, and show a gate tha |
| MD13-C010 | 25-25 | internal | **Hypothetical scenario:** A pipeline checks one file. A later job runs a file that was re |
| MD13-C011 | 27-27 | mixed | [Module 1.1: Infrastructure as Code](/prerequisites/modern-devops/module-1.1-infrastructur |
| MD13-C012 | 29-29 | internal | The exercise below is a local Bash rehearsal. It does not install a CI product, push to a  |
| MD13-G001 | 31-31 | author_guidance | **Lesson advice.** Product sentences that can go stale live only in the dated snapshot. |
| MD13-C013 | 35-35 | external | The [continuous integration](https://glossary.cncf.io/continuous-integration/index.md) glo |
| MD13-C014 | 37-37 | external | The [continuous delivery](https://glossary.cncf.io/continuous-delivery/index.md) glossary  |
| MD13-C015 | 39-39 | external | The [continuous deployment](https://glossary.cncf.io/continuous-deployment/index.md) gloss |
| MD13-C016 | 41-41 | internal | **Pause and predict**: A merge produces a tested artifact. A person later copies a file on |
| MD13-C017 | 44-46 | external | <summary>Answer</summary> The continuous-integration page says the CI process ends with a  |
| MD13-C018 | 52-52 | external | The [Kubernetes images page](https://kubernetes.io/docs/concepts/containers/images/) says  |
| MD13-C019 | 54-54 | external | The [OCI image descriptor](https://raw.githubusercontent.com/opencontainers/image-spec/v1. |
| MD13-G002 | 56-56 | author_guidance | **Lesson advice.** When a manifest names an image, follow the images page: do not rely on  |
| MD13-C020 | 58-58 | external | The [Trivy v0.77.0 README](https://raw.githubusercontent.com/aquasecurity/trivy/v0.77.0/RE |
| MD13-C021 | 60-60 | external | The [Cosign v3.1.6 README](https://raw.githubusercontent.com/sigstore/cosign/v3.1.6/README |
| MD13-G003 | 62-62 | author_guidance | **Lesson advice.** Give the bytes an identity and store that identity before you describe  |
| MD13-C022 | 64-64 | external | The [SLSA v1.2 index](https://raw.githubusercontent.com/slsa-framework/slsa/v1.2/docs/spec |
| MD13-G004 | 66-66 | author_guidance | **Lesson advice.** Stop at those sentences. Do not add a SLSA level number this page does  |
| MD13-C023 | 70-70 | internal | Each cell is a sentence from that project's own page, captured for this lesson. The pages  |
| MD13-C024 | 72-72 | internal | / Project / Pinned page / What that page says / |
| MD13-C025 | 74-74 | external | / GitHub Actions / [understand-github-actions.md](https://raw.githubusercontent.com/github |
| MD13-C026 | 75-75 | external | / GitLab CI / [Get started with GitLab CI/CD](https://docs.gitlab.com/ci/), captured 2026- |
| MD13-C027 | 76-76 | external | / Jenkins / [README](https://raw.githubusercontent.com/jenkinsci/jenkins/jenkins-2.594/REA |
| MD13-C028 | 77-77 | external | / Tekton Pipelines / [pipelines.md](https://raw.githubusercontent.com/tektoncd/pipeline/v1 |
| MD13-C029 | 78-78 | external | / Argo Workflows / [README](https://raw.githubusercontent.com/argoproj/argo-workflows/v4.1 |
| MD13-G005 | 80-80 | author_guidance | **Lesson advice.** Match a platform to a sentence you can quote from its own page. Do not  |
| MD13-C030 | 82-82 | internal | **Pause and predict**: A platform team wants each CI task to run as a Pod on the cluster.  |
| MD13-C031 | 85-87 | external | <summary>Answer</summary> The Tekton v1.19.0 row. That page says each Task in a Pipeline e |
| MD13-C032 | 93-93 | external | The [Deployment page](https://kubernetes.io/docs/concepts/workloads/controllers/deployment |
| MD13-C033 | 95-95 | external | For Recreate, that page says all existing Pods are killed before new ones are created when |
| MD13-C034 | 97-97 | external | For RollingUpdate, that page says the Deployment updates Pods in a rolling update fashion, |
| MD13-C035 | 99-99 | external | On canary, that page says that if you want to roll out releases to a subset of users or se |
| MD13-C036 | 101-101 | external | On rollback, that page says that by default all of the Deployment's rollout history is kep |
| MD13-C037 | 103-103 | mixed | The [OpenGitOps principles v1.0.0](https://raw.githubusercontent.com/open-gitops/documents |
| MD13-G006 | 105-105 | author_guidance | **Lesson advice.** A job that applies a change by calling the cluster API from outside the |
| MD13-C038 | 110-112 | external | <summary>1. A tested artifact exists. In this scenario, production changes when someone co |
| MD13-C039 | 117-119 | internal | <summary>2. The file you are about to promote has a different checksum from the file you s |
| MD13-C040 | 124-126 | external | <summary>3. Someone deletes one Pod by hand during a Recreate upgrade and expects the Depl |
| MD13-C041 | 131-133 | external | <summary>4. A workflow must run each task as a Pod, and a second system must orchestrate p |
| MD13-C042 | 138-140 | external | <summary>5. A manifest omits the image tag. A second manifest uses a tag that a later push |
| MD13-C043 | 146-146 | mixed | This exercise uses Bash, `mktemp`, `mkdir`, `sha256sum`, `cut`, `cp`, and `rm` on your mac |
| MD13-G007 | 148-148 | author_guidance | **Lesson advice.** Use the rehearsal to see identity, a refusing gate, a store, and a prom |
| MD13-C044 | 150-158 | external | Command pages for every block below: - [Bash man page](https://man7.org/linux/man-pages/ma |
| MD13-C045 | 162-166 | external | **If you see** an error from `mktemp`, the shell could not create a directory under `/tmp` |
| MD13-C046 | 178-182 | external | **If you see** an empty checksum, `sha256sum` did not write `checksum.txt` or `cut` did no |
| MD13-C047 | 196-200 | external | **If you see** the word `promoted` instead of `promotion refused`, the checksum did not ch |
| MD13-C048 | 217-221 | external | **If you see** `test` fail, the promoted copy's checksum is not the stored checksum. **Bef |
| MD13-C049 | 234-238 | external | **If you see** `test` fail, `promoted/current` does not contain the stored checksum. **Bef |
| MD13-C050 | 250-254 | external | **If you see** `refusing cleanup`, the workspace path did not start with `/tmp/`. The bloc |
| MD13-C051 | 169-173 | external | LAB_DIR=$(mktemp --directory --tmpdir=/tmp) cd "$LAB_DIR" mkdir --parents store promoted p |
| MD13-C052 | 185-191 | external | sha256sum artifact.txt > checksum.txt digest=$(cut --delimiter=' ' --fields=1 checksum.txt |
| MD13-C053 | 203-212 | external | printf 'login-service v2\n' > artifact.txt sha256sum artifact.txt > changed.txt changed=$( |
| MD13-C054 | 224-229 | external | cp "store/$digest/artifact.txt" promoted/artifact.txt sha256sum promoted/artifact.txt > pr |
| MD13-C055 | 241-245 | external | printf '%s\n' other > promoted/current printf '%s\n' "$digest" > promoted/current restored |
| MD13-C056 | 257-266 | external | cd / case "$LAB_DIR" in /tmp/*) rm --recursive --force "$LAB_DIR" printf '%s\n' "workspace |
| MD13-C057 | 271-271 | internal | A second environment should keep the bytes it already runs. Production should receive the  |
| MD13-G008 | 273-273 | author_guidance | **Lesson advice.** Copy from `store` under the original checksum. The check is the promote |
| MD13-C058 | 277-282 | external | - You can point to the glossary sentence that ends CI at a tested artifact, the sentence t |
| MD13-C059 | 286-307 | external | - [CNCF glossary: continuous integration](https://glossary.cncf.io/continuous-integration/ |
| MD13-C060 | 311-311 | internal | Next: [Module 1.4: Observability Fundamentals](/prerequisites/modern-devops/module-1.4-obs |

## Class census (superseded, 311-line candidate)

| Class | Members on the baseline page | Disposition |
| --- | --- | --- |
| Unsourced narrative and fabricated command output | Canary story, timings, DORA, CruiseControl, Flickr, Trivy `Total: 0` | Cut |
| Advice without a Lesson advice label | Product-scope sentences and practice warnings | Eight labelled advice sentences |
| Tool facts outside one dated snapshot | GitHub Actions, GitLab CI, Jenkins, Tekton, plus later Argo | One table dated 2026-12-09. Cells quote each project's own page |
| Universal only, always, never, or all where the manual names an exception | Recreate "all Pods" | The page quotes the Deployment page and then quotes the upgrade-only guarantee, the manual-delete exception, and the StatefulSet sentence |
| Hosted CI and floating image tags | Tasks 1–7 | Replaced by the local Bash rehearsal |
| Next-module paraphrase | Final section | Title and route only |
| Signing before the bytes are stored | Mermaid and the stage list | Cut. Advice states identity, then store, then a signature description |
| Command output whose format no source states | Promised Trivy tables and imagined digests | The exercise prints stable markers. The checksum line format is the sha256sum manual |
| Exercise setup that could follow an inherited Git directory | Not applicable | This exercise never runs Git |

## Round batches (superseded, 311-line candidate)

Six batches, at most twelve claims. Batch 1 also carries this whole-page census.

| Batch | Claims | Note |
| --- | --- | --- |
| 1 | MD13-C001, MD13-C002, MD13-C003, MD13-C004, MD13-C005, MD13-C006, MD13-C007, MD13-C008, MD13-C009, MD13-C010, MD13-C011, MD13-C012 | Whole-page omission census.
| 2 | MD13-G001, MD13-C013, MD13-C014, MD13-C015, MD13-C016, MD13-C017, MD13-C018, MD13-C019, MD13-G002, MD13-C020, MD13-C021, MD13-G003 |
| 3 | MD13-C022, MD13-G004, MD13-C023, MD13-C024, MD13-C025, MD13-C026, MD13-C027, MD13-C028, MD13-C029, MD13-G005, MD13-C030, MD13-C031 |
| 4 | MD13-C032, MD13-C033, MD13-C034, MD13-C035, MD13-C036, MD13-C037, MD13-G006, MD13-C038, MD13-C039, MD13-C040, MD13-C041, MD13-C042 |
| 5 | MD13-C043, MD13-G007, MD13-C044, MD13-C045, MD13-C046, MD13-C047, MD13-C048, MD13-C049, MD13-C050, MD13-C051, MD13-C052, MD13-C053 |
| 6 | MD13-C054, MD13-C055, MD13-C056, MD13-C057, MD13-G008, MD13-C058, MD13-C059, MD13-C060 |

## What this preparation does not do

This record does not open a source round and does not record verifier verdicts. A runner does the round after the repair lands. The hosted lab run ID is filled from the PR's "Lab proofs on kind" job.

## Ed2 repair

Recorded 2026-12-09T04:06:49Z. The second editorial is [the verbatim reply](2026-12-09-modern-devops-module-1.3-editorial-2.md). Reviewer `gemini-4-neon-high`. Task `turn-kd-38-md13prep-ed2`, nonce `b00d51a9db7948bab91a289efea56fcc`, pinned head `95d83d017b7dc7f72e00ff917f49fb27a55d6ae9`. Verdict NEEDS_CHANGES. Module 21/40 (D1 3, D2 2, D3 3, D4 3, D5 3, D6 3, D7 2, D8 2). Lab 9/25 (L1 2, L2 1, L3 2, L4 2, L5 2). Citation Gate passed. This section is the one repair of those findings. It does not claim the floors are met. The repeat editorial is the next call.

The seeded page has 545 lines and SHA-256 `0deda091298a3371770e4e3053936198c37a0e91278806b5eeac3e6d628b64e6`. The baseline page remains 717 lines, SHA-256 `189518539c532b8202b35f7a0684def42edf447f34860e1fbfea1b0be0ca26ce`. The 311-line cut is the refused candidate. This pass puts sourced teaching back. It does not remove a stated outcome.

### Dispositions

| Finding | Disposition |
| --- | --- |
| M1. The 311-line page was under-explained for MEDIUM: no diagram, no worked flow, no patterns, no decision guide, and outcomes worded as read or match. | Restored a text diagram of the glossary handoff, a worked checksum example that prints no checksum value, three sourced patterns, a decision table, Did You Know, and Common Mistakes. Outcomes now use apply, distinguish, compare, and decide. SBOM and CVE stay the Trivy README's parentheticals. The canary sentence keeps the Deployment page's words "described in managing resources" and names the tutorial. This lesson does not quote the tutorial and does not add a traffic percentage. |
| M2. Audit notes and unsound advice, versioned Trivy and Cosign facts outside the snapshot, and no verify-before-relying note. | Audit notes are gone. G004 is cut. The old G001 and G005 are replaced by one advice sentence that matches each project to its own page. G003 no longer states a sign-after-store order. Versioned Trivy and Cosign sentences sit in the snapshot only. The snapshot says to verify against the linked vendor docs before relying on specifics. |
| M3. Transfer answer was visible, had no outcome opening, and repeated Task 3. Body prompts repeated the quiz. | Transfer opens on the moved-tag outcome, asks a distinct question, and hides the answer in a closed disclosure. The two pauses and the five quizzes are different questions. |
| M4. Quiz 2 required `promotion refused` before the lab, and outcomes 2, 3, and 4 were thinly assessed. | Quiz 2 asks which copy is safe to promote and how the Trivy row differs from the Cosign row. It does not require the lab marker. Quizzes 1 through 5 cover the glossary contrast, the scanner and signer rows, RollingUpdate plus canary plus principle 3, all five tools, and the images-page tag and digest sentences. |
| M5. The lab was flat copy-paste, Task 4 only flipped a pointer, and the hints were the commands. | Each task has a concept hint, an approach hint, and a command hint. The commands are only in the third hint. Task 4 overwrites the promoted bytes, shows the checksum differs, restores the stored bytes, and checks equality. A stretch asks what cleanup prints for a path outside `/tmp/*`. The transfer says the checksum is not an OCI digest and not a Cosign signature. |
| N1. Time 100–130 looked long for the short page. | Kept, labelled a planning estimate, because the English hub row uses that range. This repair does not edit the hub. |
| N2. Missing separator and checkboxes. | A `---` sits between the banner and the outcomes heading. Success criteria are `- [ ]` items. |
| N3. Generic Answer summaries. | Each disclosure summary names the question. |
| N4. GNU long options without a platform note. | The limits paragraph says the blocks use GNU coreutils long options from the Debian bookworm pages and Bash as the man7 page documents it. |
| N5. `verify_module` wanted Did You Know and Common Mistakes. | Both sections are restored from sourced sentences. The reachability misses remain unknown, not broken URLs. |

### Outcome effect of this pass

Five outcomes remain. None is removed. Outcome 2 still does not run Trivy or Cosign and does not start a cluster. Outcome 3 matches each tool to its own page and does not rank the tools. Outcome 4 quotes the Deployment canary sentence and does not add a traffic percentage. Outcome 5 still shows the refusing gate.

| Cut from the 311-line candidate | Effect on the stated outcomes |
| --- | --- |
| G004, the "do not add a SLSA level number" advice. | No outcome asked for that prohibition. The SLSA row still quotes the v1.2 index. |
| The temporal "store the identity before you describe a signature" sentence in G003. | Outcome 2 still stores the original bytes and reads the Cosign sentence. It does not teach a signing order. |
| "Product sentences live only in the snapshot" as learner advice. | Versioned product sentences are in the snapshot. The digest rule above the snapshot does not depend on a product name. |
| "Do not add a strength or a market position" as learner advice. | Outcome 3 is distinguish-by-the-pinned-page, not a ranking. The decision table points at sentences. It does not score products. |
| "Do not call the file an image" inside the advice. | The exercise introduction still says the checksum is not an OCI image digest and not a signature. |
| The layout sentence that leaving the changed file in place is not a promotion, inside the advice. | Task 2 still refuses the changed file. Task 3 still copies the stored bytes. |

### Seeded outcomes

| Outcome | Where it is taught and checked |
| --- | --- |
| Apply the glossary stopping points. | The three glossary paragraphs, the diagram, the first pause, quiz 1, and the first success criterion. |
| Apply checksum identity, and explain how the Trivy row differs from the Cosign row. Do not run either program and do not start a cluster. | The worked example, Tasks 1 through 4, quiz 2, and the exercise introduction. |
| Distinguish the five tools by the run structure on each pinned page. | The snapshot rows and quiz 4. |
| Compare Recreate, RollingUpdate, the canary sentence and its limits, and contrast that with OpenGitOps principle 3. | The Deployment paragraphs, the decision rows, the mistakes, and quiz 3. |
| Decide tag versus digest, and show the refusing gate. | The images paragraph, Task 2, quiz 5, and the transfer. |

### Guidance on the seeded page

Six labelled advice sentences. G004 is not reseeded. No premise cites this lesson. No lab-proof file is a candidate.

| ID | Line | What follows from the premises |
| --- | --- | --- |
| MD13-G002 | 73 | Tags can move and digests are fixed, and an omitted tag means latest, which the images page says to avoid in production. The advice is to name a digest or a tag you mean. |
| MD13-G001 | 98 | The pinned GitHub Actions introduction describes workflows, jobs, and runners. The GitLab, Jenkins, Tekton, and Argo pages each describe that project's own model. The advice stops at matching each project to its own page. |
| MD13-G003 | 102 | Cosign lists Container Signing, Verification and Storage in an OCI registry. Trivy lists targets and scanners. The OCI descriptor requires digest and says to verify retrieved content against it. No sign-after-store order. |
| MD13-G006 | 129 | Principle 3 names agents that pull. The principles document does not define push. The Deployment page describes Pod replacement and does not define principle 3. |
| MD13-G007 | 218 | sha256sum prints a SHA256 checksum. Cosign describes signing, verification, and storage, and does not describe this lesson's checksum as a signature. The advice says not to call this checksum a Cosign signature. |
| MD13-G008 | 503 | sha256sum prints a checksum of the file it reads. A changed file is a different read, so the stored checksum still names the original bytes. The advice says to use the stored file when the promoted copy must match that checksum. |

Premise statements, for the repeat editorial:

- MD13-G002 P1: The Kubernetes images page says tags can be moved to point to different images, and that digests are fixed.
- MD13-G002 P2: The same page says an omitted tag means latest, and that you should avoid the latest tag in production.
- MD13-G001 P1: The pinned GitHub Actions introduction describes workflows that contain jobs, and jobs that run on a virtual machine runner or in a container.
- MD13-G001 P2: The GitLab CI page, the Jenkins README, the Tekton pipelines document, and the Argo Workflows README each describe that project's own model.
- MD13-G003 P1: The OCI descriptor says the digest property is required and that retrieved content should be verified against this digest.
- MD13-G003 P2: The Cosign v3.1.6 README lists Container Signing, Verification and Storage in an OCI registry.
- MD13-G003 P3: The Trivy v0.77.0 README lists scanner targets and scanners.
- MD13-G006 P1: OpenGitOps principle 3 says software agents automatically pull the desired state declarations from the source.
- MD13-G006 P2: The OpenGitOps v1.0.0 principles document does not define the word push.
- MD13-G006 P3: The Kubernetes Deployment page describes how a Deployment replaces Pods and does not define principle 3.
- MD13-G007 P1: The Debian sha256sum page describes printing a SHA256 checksum of a file.
- MD13-G007 P2: The Cosign v3.1.6 README describes signing, verification, and storage in an OCI registry and does not describe this lesson's checksum as a signature.
- MD13-G008 P1: sha256sum prints a checksum of the file it reads.
- MD13-G008 P2: A changed file is a different read, so the stored checksum still names the original bytes.

### Lab decision

The exercise asks the learner to run commands. The proof file applies.

| Field | Value |
| --- | --- |
| Page lines | 545 |
| Page SHA-256 | `0deda091298a3371770e4e3053936198c37a0e91278806b5eeac3e6d628b64e6` |
| Proof SHA-256 | `8c151058e8b87d3c77c76182e7074b7efb62600456a8dd00b2816d10cf24df11` |
| Schema | `kubedojo-lab-proof/1` |
| Section | `## Hands-On Exercise` |
| Timeout | 180 seconds |
| Blocks | 6 required, 34 statements |
| Setup | line 262, 5 statements, block SHA-256 `80cfcad063faed816e04aee4668c5515918376d1449377503939610e7da8bf1c` |
| Task 1. Store the original bytes under the checksum | line 299, 7 statements, block SHA-256 `212e8f3ab1a665dadbb73530be4e9d294fc15f059b99b23a47462c1bb554b868` |
| Task 2. Refuse a changed file | line 347, 4 statements, block SHA-256 `91713a0c786f6030d288b23857be4cd7b3ef6b061be5d17911b246df372df3d8` |
| Task 3. Promote the stored bytes | line 389, 6 statements, block SHA-256 `82bbdbd4823d95c578abae35514a882fa99a2e35d2fe2259881e08fa18262981` |
| Task 4. Restore the promoted bytes | line 427, 10 statements, block SHA-256 `b82f4f8c9d3a337dd5be9725c6a7de09536910273f850c59e4809a28ba54ef18` |
| Cleanup | line 480, 2 statements, block SHA-256 `4b936717616e3ed7d5ed3513fa80ffa84eb89f32de777b76a7cee3d1b9daf61c` |
| `lab_proof.py check` | exit 0, command started 2026-12-09T04:03:09Z |
| `lab_proof.py run` | PASS at 2026-12-09T04:03:52Z, 34 of 34 statements, lab shell exit 0, bash GNU bash 5.3.9(1)-release |
| Hosted "Lab proofs on kind" | Not run yet. The PR run on these bytes is the hosted evidence. |

The exercise does not run Git, so it does not clear `GIT_DIR`. It does not start kind, Docker, or a registry. The proof expects the markers stored digest, promotion refused, promoted stored bytes, bytes restored, and workspace removed. Cleanup removes the workspace only when the path matches `/tmp/*`.

### Class census for this pass

| Class | Members | Disposition |
| --- | --- | --- |
| Missing MEDIUM spine (diagram, worked example, patterns, decision guide, mistakes) | The 311-line page had cut Patterns, Decision Framework, Did You Know, and Common Mistakes | Restored from the glossary, the images page, the OCI descriptor, the Deployment page, the principles document, and sha256sum(1) |
| Unsound or leaked advice | Old G001, G004, G005, and the parts of G003, G007, and G008 that did not follow | G004 cut. The others rewritten so each sentence follows a premise. Six advice sentences remain |
| Versioned tool facts outside the dated snapshot | Trivy v0.77.0 and Cosign v3.1.6 paragraphs on the 311-line page | Those sentences are snapshot rows. The snapshot carries as of 2026-12-09 and a verify-before-relying sentence |
| Transfer and quiz defects | Visible transfer answer, duplicated prompts, quiz 2 forward reference | Transfer answer closed. Quizzes rewritten. Quiz 2 does not require the lab marker |
| Lab hints that were the command, and a pointer-only Task 4 | Six fences shown as the task body on the 311-line page | Commands live in the third hint. Task 4 restores bytes and checks the checksum |
| Module-quality shape | Missing separator, plain success bullets, generic summaries, no GNU note | Fixed on the seeded page |
| Universal wording where the manual names an exception | Recreate "all existing Pods" | The page quotes that sentence and then quotes the upgrade-only guarantee, the manual-delete exception, and the StatefulSet sentence |
| Next-module paraphrase | Final section | Title and route only |

### Omission census (authoritative)

170 claims cover every statement on the 545-line page. 6 are `author_guidance`. Lines that are not statements are blanks, `---`, `>`, headings, `<details>`, `</details>`, the table separator, and fence markers. The census lists zero uncovered statements. No lab-proof file is a candidate.

| Claim | Lines | Kind | Opening |
| --- | --- | --- | --- |
| MD13-C001 | 2-6 | internal | title: "Module 1.3: CI/CD Pipelines" slug: prerequisites/modern-devops/module-1.3-cicd-pipelines revision_pending: false sidebar: order: 4 |
| MD13-C002 | 9-9 | internal | > **Complexity**: `[MEDIUM]` |
| MD13-C003 | 11-11 | internal | > **Time to Complete**: 100–130 minutes (planning estimate for reading, setup, practice and cleanup). |
| MD13-C004 | 13-13 | internal | > **Prerequisites**: [Module 1.1: Infrastructure as Code](/prerequisites/modern-devops/module-1.1-infrastructure-as-code/) and [Module 1.2: GitOps](/prerequisites/modern-devops/... |
| MD13-C005 | 19-19 | external | - Apply the CNCF glossary stopping points: say which of continuous integration, continuous delivery, and continuous deployment has finished for a change, and which automatic pat... |
| MD13-C006 | 20-20 | mixed | - Apply checksum identity to one file: refuse a changed copy, store the original bytes, and promote those same bytes. Explain how the pinned Trivy target list differs from the p... |
| MD13-C007 | 21-21 | external | - Distinguish GitHub Actions, GitLab CI, Jenkins, Tekton, and Argo Workflows by the run structure each pinned page states. |
| MD13-C008 | 22-22 | mixed | - Compare Recreate, RollingUpdate, and the Deployment canary sentence, including the exceptions those sentences name, and contrast that Pod replacement with OpenGitOps principle 3. |
| MD13-C009 | 23-23 | mixed | - Decide whether a tag or a digest is the identity to promote, using the Kubernetes images page, and show a gate that refuses promotion when the checksum changes. |
| MD13-C010 | 27-27 | internal | **Hypothetical scenario:** A pipeline checks one file. A later job runs a file that was rebuilt under the same name. The gate has to compare an identity, not the reused name. |
| MD13-C011 | 29-29 | mixed | [Module 1.1: Infrastructure as Code](/prerequisites/modern-devops/module-1.1-infrastructure-as-code/) is the Infrastructure as Code lesson. [Module 1.2: GitOps](/prerequisites/m... |
| MD13-C012 | 31-31 | internal | The exercise is a local Bash rehearsal on GNU coreutils long options from the Debian bookworm pages linked in the exercise, and on Bash as the man7 page documents it. It does no... |
| MD13-C013 | 35-35 | external | A tested artifact is the handoff. Continuous delivery and continuous deployment describe what happens after that handoff, and they stop in different places. |
| MD13-C014 | 37-37 | external | The [continuous integration](https://glossary.cncf.io/continuous-integration/index.md) glossary page defines CI as the practice of integrating code changes as regularly as possi... |
| MD13-C015 | 39-39 | external | The [continuous delivery](https://glossary.cncf.io/continuous-delivery/index.md) glossary page describes a set of practices in which code changes are automatically deployed into... |
| MD13-C016 | 41-41 | external | The [continuous deployment](https://glossary.cncf.io/continuous-deployment/index.md) glossary page says continuous deployment goes a step further than continuous delivery by dep... |
| MD13-C017 | 44-51 | mixed | commit / v CI checks ---- tested artifact ---- name the bytes / / / +-- changed bytes: refuse / +-- a CD system can consume the tested artifact |
| MD13-C018 | 54-54 | internal | The diagram is the glossary handoff plus the checksum gate in the exercise. It is not a vendor pipeline and it does not run a scanner or a signer. |
| MD13-C019 | 56-56 | external | **Pause and predict**: A merge produces a tested artifact. A person later copies a file onto a server by hand. Which glossary description has finished, and which automatic path ... |
| MD13-C020 | 59-59 | external | <summary>Where the hand copy sits</summary> |
| MD13-C021 | 61-61 | external | The continuous-integration page says the CI process ends with a tested artifact ready for a CD system. The hand copy is not the continuous-delivery page's automatic deployment i... |
| MD13-C022 | 67-67 | mixed | The glossary hands a tested artifact to a CD system. A rebuilt file can reuse the artifact's name. The images page and the OCI descriptor are how this lesson names bytes so a la... |
| MD13-C023 | 69-69 | external | The [Kubernetes images page](https://kubernetes.io/docs/concepts/containers/images/) says tags let you identify different versions of the same series of images. It says digests ... |
| MD13-C024 | 71-71 | external | The [OCI image descriptor](https://raw.githubusercontent.com/opencontainers/image-spec/v1.1.1/descriptor.md) for spec v1.1.1 is titled OCI Content Descriptors. It says an OCI im... |
| MD13-G002 | 73-73 | author_guidance | **Lesson advice.** When a manifest names an image, follow the images page: do not rely on a tag that can move, and do not leave the tag off. Name a digest, or a tag you mean, an... |
| MD13-C025 | 77-77 | mixed | Suppose the file is `notes.txt` and the line is `alpha`. `sha256sum` prints a checksum, a space, a character for the input mode, and the name. Field 1 of that line is the checks... |
| MD13-C026 | 79-79 | internal | Scanning a target and signing an artifact are product sentences. They live in the snapshot below so a version change edits the table. The digest rule in this section does not de... |
| MD13-C027 | 83-83 | internal | **Snapshot as of 2026-12-09.** This changes fast; verify against the linked vendor docs before relying on specifics. |
| MD13-C028 | 85-85 | internal | Each cell is a sentence from that project's own page, captured for this lesson. The rows are peers. Each cell is that project's own model. |
| MD13-C029 | 87-87 | internal | / Project / Pinned page / What a run is, on that page / |
| MD13-C030 | 89-89 | external | / GitHub Actions / [understand-github-actions.md](https://raw.githubusercontent.com/github/docs/1786ead80137c817211938e68b02e3cf23b848dd/content/actions/get-started/understand-g... |
| MD13-C031 | 90-90 | external | / GitLab CI / [Get started with GitLab CI/CD](https://docs.gitlab.com/ci/), captured 2026-12-09 / CI/CD is a continuous method of software development, where you continuously bu... |
| MD13-C032 | 91-91 | external | / Jenkins / [README](https://raw.githubusercontent.com/jenkinsci/jenkins/jenkins-2.594/README.md) at tag `jenkins-2.594` / Jenkins is commonly used for: Building projects; Runni... |
| MD13-C033 | 92-92 | external | / Tekton Pipelines / [pipelines.md](https://raw.githubusercontent.com/tektoncd/pipeline/v1.19.0/docs/pipelines.md) at `v1.19.0` / A `Pipeline` is a collection of `Tasks` that yo... |
| MD13-C034 | 93-93 | external | / Argo Workflows / [README](https://raw.githubusercontent.com/argoproj/argo-workflows/v4.1.7/README.md) at `v4.1.7` / Argo Workflows is an open source container-native workflow ... |
| MD13-C035 | 94-94 | external | / Trivy / [README](https://raw.githubusercontent.com/aquasecurity/trivy/v0.77.0/README.md) at `v0.77.0` / Trivy is a security scanner. Targets on that page: container image, fil... |
| MD13-C036 | 95-95 | external | / Cosign / [README](https://raw.githubusercontent.com/sigstore/cosign/v3.1.6/README.md) at `v3.1.6` / The README opens with signing OCI containers and other artifacts using Sigs... |
| MD13-C037 | 96-96 | external | / SLSA / [v1.2 index](https://raw.githubusercontent.com/slsa-framework/slsa/v1.2/docs/spec/v1.2/index.md) / SLSA is a specification for describing and incrementally improving su... |
| MD13-G001 | 98-98 | author_guidance | **Lesson advice.** Match each project to the page that describes that project. A workflow of jobs and runners is the GitHub Actions introduction. The GitLab page, the Jenkins RE... |
| MD13-C038 | 100-100 | external | The Trivy row lists targets and scanners. The parenthetical SBOM is that README's name for software dependencies in use, and the parenthetical CVEs is its name for known vulnera... |
| MD13-G003 | 102-102 | author_guidance | **Lesson advice.** Read the Cosign row as Container Signing, Verification and Storage in an OCI registry. Read the Trivy row as a scanner's targets and scanners. The OCI descrip... |
| MD13-C039 | 106-106 | mixed | A pipeline can produce an artifact. A Deployment is one Kubernetes object that replaces Pods. That replacement is a different decision from which CI product built the artifact, ... |
| MD13-C040 | 108-108 | external | The [Deployment page](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/) says `.spec.strategy` specifies the strategy used to replace old Pods by new ones. I... |
| MD13-C041 | 110-110 | external | For Recreate, that page says all existing Pods are killed before new ones are created when `.spec.strategy.type` is `Recreate`. The same page says this will only guarantee Pod t... |
| MD13-C042 | 112-112 | external | For RollingUpdate, that page says the Deployment updates Pods in a rolling update fashion, gradually scaling down the old ReplicaSets and scaling up the new one, when `.spec.str... |
| MD13-C043 | 114-114 | external | **Pause and predict:** What does the Deployment page refuse when both `maxUnavailable` and `maxSurge` are 0? |
| MD13-C044 | 117-117 | external | <summary>Both surge values at zero</summary> |
| MD13-C045 | 119-119 | external | The page says the value cannot be 0 if the other is 0. A RollingUpdate with both fields at 0 is the case that sentence refuses. |
| MD13-C046 | 123-123 | mixed | On canary, that page says that if you want to roll out releases to a subset of users or servers using the Deployment, you can create multiple Deployments, one for each release, ... |
| MD13-C047 | 125-125 | external | On rollback, that page says that by default all of the Deployment's rollout history is kept so that you can roll back, and that you can change that by modifying the revision his... |
| MD13-C048 | 127-127 | mixed | The [OpenGitOps principles v1.0.0](https://raw.githubusercontent.com/open-gitops/documents/v1.0.0/PRINCIPLES.md) say the desired state of a managed system must be declarative, v... |
| MD13-G006 | 129-129 | author_guidance | **Lesson advice.** A job that applies a change by calling the cluster API from outside the cluster is not principle 3. Principle 3 names agents that pull. The principles documen... |
| MD13-C049 | 133-133 | internal | Three patterns reuse the sentences above. They are applications of those pages, not a ranking of products. |
| MD13-C050 | 135-135 | external | **Handoff at a tested artifact.** The continuous-integration page ends CI with a tested artifact ready for a CD system, and calls CI a prerequisite for continuous delivery. The ... |
| MD13-C051 | 137-137 | mixed | **Promote the bytes you named.** The images page says tags can move and digests are fixed. The OCI descriptor requires `digest` and says retrieved content should be verified aga... |
| MD13-C052 | 139-139 | external | **Replace Pods and pull desired state as two sentences.** Recreate and RollingUpdate are `.spec.strategy.type` values on the Deployment page. Principle 3 is agents that pull des... |
| MD13-C053 | 143-143 | internal | The same sources, collected as decisions. A row is a sentence you can point to. It is not a score. |
| MD13-C054 | 145-145 | internal | / Decision / The cited sentence / |
| MD13-C055 | 147-147 | external | / Recreate on an upgrade / All existing Pods are killed before new ones are created. The Deployment page says this guarantee is for upgrades. / |
| MD13-C056 | 148-148 | external | / Manual delete of one Pod / The ReplicaSet creates the replacement immediately, even if the old Pod is still Terminating. An at-most guarantee is the page's reason to consider ... |
| MD13-C057 | 149-149 | external | / RollingUpdate / The default. The Deployment gradually scales the old ReplicaSet down and the new one up. `maxUnavailable` and `maxSurge` cannot both be 0. Each defaults to 25%... |
| MD13-C058 | 150-150 | mixed | / Canary with more than one Deployment / Multiple Deployments, one for each release, for a subset of users or servers. This lesson does not add a traffic percentage. / |
| MD13-C059 | 151-151 | external | / Blue-green / The continuous-delivery glossary names blue-green releases. That glossary sentence does not define their traffic rules. / |
| MD13-C060 | 152-152 | external | / OpenGitOps principle 3 / Software agents automatically pull the desired state declarations from the source. / |
| MD13-C061 | 153-153 | external | / `revisionHistoryLimit` set to 0 / The Deployment's history is cleaned up and that Deployment will not be able to roll back. Scaling does not create a revision. A rollback rest... |
| MD13-C062 | 154-154 | external | / Omitted image tag / Kubernetes assumes the tag `latest`. The images page says to avoid `:latest` in production and to specify a meaningful tag or a digest. / |
| MD13-C063 | 155-155 | external | / A tag that a later push moves / Tags can be moved to point to different images. Digests are fixed. / |
| MD13-C064 | 159-159 | external | The [sha256sum(1)](https://manpages.debian.org/bookworm/coreutils/sha256sum.1.en.html) page on Debian bookworm says text mode is the default, and that on GNU systems there is no... |
| MD13-C065 | 163-163 | internal | Each mistake is a sentence from a page already quoted, applied to a decision that fails. |
| MD13-C066 | 165-165 | mixed | **Rebuilding under the same name and promoting the new file.** `sha256sum` prints a checksum of the file it reads. After the line changes, the exercise's gate sees unequal check... |
| MD13-C067 | 167-167 | external | **Leaving the image tag off.** The images page says Kubernetes assumes `latest`, and that `:latest` makes the running version harder to track and harder to roll back. The page's... |
| MD13-C068 | 169-169 | external | **Expecting Recreate's termination-before-creation guarantee to cover a hand delete.** The Deployment page limits that guarantee to upgrades. A manual delete is controlled by th... |
| MD13-C069 | 171-171 | external | **Setting `revisionHistoryLimit` to 0 and then expecting a rollback.** The Deployment page says that setting cleans up the history, and that Deployment will not be able to roll ... |
| MD13-C070 | 173-173 | external | **Calling an outside apply principle 3.** Principle 3 names software agents that pull desired state from the source. The principles document does not define push. A Deployment s... |
| MD13-C071 | 175-175 | external | **Reading the Cosign row as a test of application logic.** The row lists Container Signing, Verification and Storage in an OCI registry. The Trivy row lists targets and scanners... |
| MD13-C072 | 180-180 | external | <summary>1. Every green commit is deployed straight to production, with no separate acceptance environment. Which glossary page calls that a step further, and which practice is ... |
| MD13-C073 | 182-182 | external | The continuous-deployment page says it goes a step further than continuous delivery by deploying finished software directly to production. The continuous-integration page calls ... |
| MD13-C074 | 187-187 | external | <summary>2. A rebuild keeps the file name and changes the bytes. Which copy is safe to promote, and how does the Trivy row differ from the Cosign row?</summary> |
| MD13-C075 | 189-189 | external | Promote the stored original, the bytes whose checksum you recorded. The rebuilt file is a different checksum, so the exercise's gate does not copy it. The Trivy row lists scanne... |
| MD13-C076 | 194-194 | external | <summary>3. Old Pods should stay available while new ones start, and a second Deployment should serve a subset of users. Which sentences apply, and why is that not principle 3?<... |
| MD13-C077 | 196-196 | external | RollingUpdate is the default and gradually scales the old ReplicaSet down and the new one up. The canary sentence on the Deployment page is multiple Deployments, one for each re... |
| MD13-C078 | 201-201 | external | <summary>4. Match each behavior to GitHub Actions, GitLab CI, Jenkins, Tekton, or Argo Workflows.</summary> |
| MD13-C079 | 203-203 | mixed | Workflows of jobs, each job on a runner or in a container: GitHub Actions. A `.gitlab-ci.yml` file at the project root, with stages and jobs, typical stages build, test, and dep... |
| MD13-C080 | 208-208 | external | <summary>5. One manifest omits the image tag, one uses a tag that a later push moves, and one pins a digest. What does the images page say about each?</summary> |
| MD13-C081 | 210-210 | external | If you do not specify a tag, Kubernetes assumes the tag latest. Tags can be moved to point to different images. Digests are fixed. The same page says to avoid the latest tag in ... |
| MD13-C082 | 216-216 | mixed | This exercise uses Bash, `mktemp`, `mkdir`, `sha256sum`, `cut`, `cp`, and `rm`. The file is a stand-in for an artifact. The checksum is the SHA256 checksum the sha256sum page pr... |
| MD13-G007 | 218-218 | author_guidance | **Lesson advice.** The sha256sum page prints a checksum of the file it reads. The Cosign row describes signing, verification, and storage in a registry. Do not call this checksu... |
| MD13-C083 | 220-220 | internal | The blocks use GNU long options from the Debian bookworm pages below. Run every block in the same shell. A new shell does not keep `LAB_DIR` or `digest`. |
| MD13-C164 | 222-222 | internal | Command pages for every block below: |
| MD13-C084 | 224-230 | external | - [Bash man page](https://man7.org/linux/man-pages/man1/bash.1.html) for `cd`, `printf`, `test`, `case`, and command substitution. - [mktemp(1)](https://manpages.debian.org/book... |
| MD13-C085 | 232-232 | internal | Each task states what to achieve. The concept hint names the idea. The approach hint names the steps without every flag. The command hint is the block to run. Open that third hi... |
| MD13-C086 | 236-236 | mixed | Create a private directory under `/tmp`, enter it, and write one artifact line. |
| MD13-C087 | 238-238 | mixed | **If you see** an error from `mktemp`, the shell could not create a directory under `/tmp`. If a later block says `digest` is unset, run this setup again in the shell you will u... |
| MD13-C088 | 240-240 | mixed | **Before you run it.** The block sets the template directory to `/tmp` and creates `store` and `promoted` inside the new directory. It writes one line into `artifact.txt`. |
| MD13-C089 | 242-242 | mixed | **What you should see and why.** The script prints the workspace path. That path is the directory `mktemp` created. Later blocks use it. |
| MD13-C090 | 245-245 | internal | <summary>Concept hint for setup</summary> |
| MD13-C091 | 247-247 | mixed | A private directory keeps the rehearsal off any repository you already have open. `mktemp` creates it. The artifact is one line of text so the later checksum has a file to read. |
| MD13-C092 | 252-252 | internal | <summary>Approach hint for setup</summary> |
| MD13-C093 | 254-254 | mixed | Ask `mktemp` for a directory under `/tmp`, change into it, create `store` and `promoted`, and write `login-service v1` into `artifact.txt`. Print the directory path. |
| MD13-C094 | 259-259 | internal | <summary>Command hint for setup</summary> |
| MD13-C095 | 262-266 | external | LAB_DIR=$(mktemp --directory --tmpdir=/tmp) cd "$LAB_DIR" mkdir --parents store promoted printf 'login-service v1\n' > artifact.txt printf '%s\n' "$LAB_DIR" |
| MD13-C096 | 273-273 | mixed | Record the checksum and store the original file under that checksum. Write the checksum into `promoted/current`. |
| MD13-C097 | 275-275 | external | **If you see** an empty checksum, `sha256sum` did not write `checksum.txt` or `cut` did not select a field. |
| MD13-C098 | 277-277 | external | **Before you run it.** `sha256sum` writes the default line. `cut` with a space delimiter and field 1 selects the checksum, which is the first field on that line. |
| MD13-C099 | 279-279 | mixed | **What you should see and why.** The script prints `stored digest` and then the checksum. The file under `store` is still the original bytes. The word digest here is the exercis... |
| MD13-C100 | 282-282 | internal | <summary>Concept hint for storing bytes</summary> |
| MD13-C101 | 284-284 | external | The checksum names the bytes `sha256sum` just read. The store keeps those bytes where a later step can copy them even after the working file changes. |
| MD13-C102 | 289-289 | internal | <summary>Approach hint for storing bytes</summary> |
| MD13-C103 | 291-291 | external | Checksum `artifact.txt`, take field 1, make `store` under that name, copy the original file there, and write the same checksum to `promoted/current`. |
| MD13-C104 | 296-296 | internal | <summary>Command hint for storing bytes</summary> |
| MD13-C105 | 299-305 | external | sha256sum artifact.txt > checksum.txt digest=$(cut --delimiter=' ' --fields=1 checksum.txt) mkdir --parents "store/$digest" cp artifact.txt "store/$digest/artifact.txt" printf '... |
| MD13-C106 | 312-312 | internal | Change the working file. The promoted directory must not receive that changed file. |
| MD13-C107 | 314-314 | external | **Predict.** You are about to change one line. Will the new checksum equal `digest`, and which message should the gate print? |
| MD13-C108 | 317-317 | internal | <summary>Checksum prediction</summary> |
| MD13-C109 | 319-319 | mixed | `sha256sum` reads the file you name. The line changed, so the new field 1 is not `digest`. The unequal branch prints `promotion refused` and does not copy. |
| MD13-C110 | 323-323 | mixed | **If you see** the word `promoted` instead of `promotion refused`, the checksum did not change. Rewrite the file before you checksum it again. If `digest` is empty, run Setup an... |
| MD13-C111 | 325-325 | external | **Before you run it.** The block rewrites `artifact.txt` and checksums it again. The `if` compares the two checksums. They differ, so the branch that copies the changed file doe... |
| MD13-C112 | 327-327 | mixed | **What you should see and why.** The script prints `promotion refused`. `promoted/artifact.txt` is still absent. The stored original is untouched. Refusing the copy is the gate:... |
| MD13-C113 | 330-330 | internal | <summary>Concept hint for the gate</summary> |
| MD13-C114 | 332-332 | external | A promotion copies bytes whose checksum matches the one you stored. A changed file is a different read for `sha256sum`. |
| MD13-C115 | 337-337 | internal | <summary>Approach hint for the gate</summary> |
| MD13-C116 | 339-339 | external | Rewrite `artifact.txt` to `login-service v2`, checksum it to a second file, take field 1, and compare it with `digest`. Print `promotion refused` in the unequal branch. Do not c... |
| MD13-C117 | 344-344 | internal | <summary>Command hint for the gate</summary> |
| MD13-C118 | 347-356 | external | printf 'login-service v2\n' > artifact.txt sha256sum artifact.txt > changed.txt changed=$(cut --delimiter=' ' --fields=1 changed.txt) if test "$digest" = "$changed" then cp arti... |
| MD13-C119 | 363-363 | external | Copy the stored original into the promoted directory and check that the copy's checksum is `digest`. |
| MD13-C120 | 365-365 | external | **If you see** `test` fail, the promoted copy's checksum is not the stored checksum. Copy from `store/$digest/artifact.txt`, not from the changed `artifact.txt`. |
| MD13-C121 | 367-367 | internal | **Before you run it.** The stored file is the original line. The working `artifact.txt` is the changed line from Task 2. The promotion copies the stored file. |
| MD13-C122 | 369-369 | mixed | **What you should see and why.** The script prints `promoted stored bytes`. The promoted file matches the stored file. The check is the checksum, not the file name. |
| MD13-C123 | 372-372 | internal | <summary>Concept hint for promotion</summary> |
| MD13-C124 | 374-374 | external | The second directory should receive the bytes you stored, which are the bytes `digest` names. |
| MD13-C125 | 379-379 | internal | <summary>Approach hint for promotion</summary> |
| MD13-C126 | 381-381 | external | Copy `store/$digest/artifact.txt` to `promoted/artifact.txt`, checksum that copy, test it against `digest`, and write `digest` to `promoted/current` again. |
| MD13-C127 | 386-386 | internal | <summary>Command hint for promotion</summary> |
| MD13-C128 | 389-394 | external | cp "store/$digest/artifact.txt" promoted/artifact.txt sha256sum promoted/artifact.txt > promoted.txt same=$(cut --delimiter=' ' --fields=1 promoted.txt) test "$same" = "$digest"... |
| MD13-C129 | 401-401 | external | Overwrite the promoted file with the changed line, show that its checksum is not `digest`, then copy the stored bytes back and check them. |
| MD13-C130 | 403-403 | external | **If you see** `test` fail on the restored checksum, the copy did not come from `store/$digest/artifact.txt`. |
| MD13-C131 | 405-405 | internal | **Before you run it.** Task 3 left the original bytes in `promoted/artifact.txt`. This task breaks that file on purpose, detects the mismatch, and restores both the bytes and th... |
| MD13-C132 | 407-407 | mixed | **What you should see and why.** The script prints `bytes restored`. The promoted file matches the stored file again. Writing the pointer without copying the stored bytes would ... |
| MD13-C133 | 410-410 | internal | <summary>Concept hint for restore</summary> |
| MD13-C134 | 412-412 | external | A pointer file that holds a checksum does not contain the artifact bytes. Restoring the identity means copying the stored bytes back and checking the checksum. |
| MD13-C135 | 417-417 | internal | <summary>Approach hint for restore</summary> |
| MD13-C136 | 419-419 | external | Write `login-service v2` over `promoted/artifact.txt`, checksum it, and test that the result differs from `digest`. Copy the stored file back, checksum it, test equality, and wr... |
| MD13-C137 | 424-424 | internal | <summary>Command hint for restore</summary> |
| MD13-C138 | 427-436 | external | printf 'login-service v2\n' > promoted/artifact.txt sha256sum promoted/artifact.txt > broken.txt broken=$(cut --delimiter=' ' --fields=1 broken.txt) test "$broken" != "$digest" ... |
| MD13-C139 | 443-443 | external | This stretch uses the cleanup rule before you run it. Suppose `LAB_DIR` were `/var/tmp/lab` instead of a directory under `/tmp`. What would the cleanup block print, and would `r... |
| MD13-C140 | 446-446 | internal | <summary>Why cleanup refuses some paths</summary> |
| MD13-C141 | 448-448 | external | The `case` branch that runs `rm` is `/tmp/*`. A path outside that pattern prints `refusing cleanup` and does not run `rm`. The workspace you created is under `/tmp`, so the real... |
| MD13-C142 | 454-454 | external | Leave the workspace and remove it when the path is under `/tmp`. |
| MD13-C143 | 456-456 | external | **If you see** `refusing cleanup`, the workspace path did not match `/tmp/*`. The block does not remove it. Check `LAB_DIR` in this same shell. |
| MD13-C144 | 458-458 | external | **Before you run it.** The block changes to `/` first, so `rm` is not asked to delete the directory you are standing in. |
| MD13-C145 | 460-460 | mixed | **What you should see and why.** The script prints `workspace removed`. The directory `mktemp` created is gone. |
| MD13-C146 | 463-463 | internal | <summary>Concept hint for cleanup</summary> |
| MD13-C147 | 465-465 | mixed | The rehearsal directory was private and temporary. Removing it is safe when you still know it is the directory under `/tmp` that `mktemp` created. |
| MD13-C148 | 470-470 | internal | <summary>Approach hint for cleanup</summary> |
| MD13-C149 | 472-472 | external | Change to `/`. If `LAB_DIR` matches `/tmp/*`, remove it with `rm` and print `workspace removed`. Otherwise print `refusing cleanup`. |
| MD13-C150 | 477-477 | internal | <summary>Command hint for cleanup</summary> |
| MD13-C151 | 480-489 | external | cd / case "$LAB_DIR" in /tmp/*) rm --recursive --force "$LAB_DIR" printf '%s\n' "workspace removed" ;; *) printf '%s\n' "refusing cleanup" ;; esac |
| MD13-C152 | 496-496 | mixed | This practises the outcome on a moved tag versus a digest. The exercise stored bytes under a checksum. A second environment that verifies an image digest cannot see this directory. |
| MD13-C153 | 498-498 | mixed | Which name on the images page stays fixed when a later environment has to verify the bytes, and which file in this exercise is the stand-in for those bytes? What is that checksu... |
| MD13-C154 | 501-501 | internal | <summary>Digest, stand-in, and what the checksum is not</summary> |
| MD13-G008 | 503-503 | author_guidance | **Lesson advice.** `sha256sum` prints a checksum of the file it reads. The stored checksum still names the original bytes after the working file changes. Use the stored file whe... |
| MD13-C155 | 505-505 | mixed | The images page says digests are fixed and tags can be moved. The name that stays fixed is the digest. `store/$digest/artifact.txt` is the stand-in for the bytes that checksum n... |
| MD13-C156 | 511-511 | external | - [ ] You can point to the glossary sentence that ends CI at a tested artifact, the sentence that deploys automatically into an acceptance environment, and the sentence that dep... |
| MD13-C157 | 512-512 | external | - [ ] You can say what the images page says a movable tag can do, what a digest does not do, and what Kubernetes assumes when the tag is omitted. |
| MD13-C158 | 513-513 | external | - [ ] You can name the Trivy target list and scanner list this lesson quotes, and the Cosign capability it quotes, without claiming this exercise ran either tool. |
| MD13-C159 | 514-514 | external | - [ ] You can match GitHub Actions to jobs on runners, GitLab CI to stages in `.gitlab-ci.yml`, Jenkins to its use list, Tekton to a Task that executes as a Pod, and Argo Workfl... |
| MD13-C160 | 515-515 | external | - [ ] You can say what Recreate guarantees for an upgrade, what a manual Pod delete does instead, what RollingUpdate changes gradually, and why none of those sentences is OpenGi... |
| MD13-C161 | 516-516 | internal | - [ ] The exercise printed `stored digest`, then `promotion refused`, then `promoted stored bytes`, then `bytes restored`, then `workspace removed`. |
| MD13-C162 | 520-541 | external | - [CNCF glossary: continuous integration](https://glossary.cncf.io/continuous-integration/index.md) - [CNCF glossary: continuous delivery](https://glossary.cncf.io/continuous-de... |
| MD13-C163 | 545-545 | internal | Next: [Module 1.4: Observability Fundamentals](/prerequisites/modern-devops/module-1.4-observability/). |

### Round batches

15 batches, at most 12 claims. Batch 1 also carries this whole-page census. Recompute from the committed seed if the seed order differs.

| Batch | Claims | Note |
| --- | --- | --- |
| 1 | MD13-C001, MD13-C002, MD13-C003, MD13-C004, MD13-C005, MD13-C006, MD13-C007, MD13-C008, MD13-C009, MD13-C010, MD13-C011, MD13-C012 | Whole-page omission census. |
| 2 | MD13-C013, MD13-C014, MD13-C015, MD13-C016, MD13-C017, MD13-C018, MD13-C019, MD13-C020, MD13-C021, MD13-C022, MD13-C023, MD13-C024 | |
| 3 | MD13-G002, MD13-C025, MD13-C026, MD13-C027, MD13-C028, MD13-C029, MD13-C030, MD13-C031, MD13-C032, MD13-C033, MD13-C034, MD13-C035 | |
| 4 | MD13-C036, MD13-C037, MD13-G001, MD13-C038, MD13-G003, MD13-C039, MD13-C040, MD13-C041, MD13-C042, MD13-C043, MD13-C044, MD13-C045 | |
| 5 | MD13-C046, MD13-C047, MD13-C048, MD13-G006, MD13-C049, MD13-C050, MD13-C051, MD13-C052, MD13-C053, MD13-C054, MD13-C055, MD13-C056 | |
| 6 | MD13-C057, MD13-C058, MD13-C059, MD13-C060, MD13-C061, MD13-C062, MD13-C063, MD13-C064, MD13-C065, MD13-C066, MD13-C067, MD13-C068 | |
| 7 | MD13-C069, MD13-C070, MD13-C071, MD13-C072, MD13-C073, MD13-C074, MD13-C075, MD13-C076, MD13-C077, MD13-C078, MD13-C079, MD13-C080 | |
| 8 | MD13-C081, MD13-C082, MD13-G007, MD13-C083, MD13-C164, MD13-C084, MD13-C085, MD13-C086, MD13-C087, MD13-C088, MD13-C089, MD13-C090 | |
| 9 | MD13-C091, MD13-C092, MD13-C093, MD13-C094, MD13-C095, MD13-C096, MD13-C097, MD13-C098, MD13-C099, MD13-C100, MD13-C101, MD13-C102 | |
| 10 | MD13-C103, MD13-C104, MD13-C105, MD13-C106, MD13-C107, MD13-C108, MD13-C109, MD13-C110, MD13-C111, MD13-C112, MD13-C113, MD13-C114 | |
| 11 | MD13-C115, MD13-C116, MD13-C117, MD13-C118, MD13-C119, MD13-C120, MD13-C121, MD13-C122, MD13-C123, MD13-C124, MD13-C125, MD13-C126 | |
| 12 | MD13-C127, MD13-C128, MD13-C129, MD13-C130, MD13-C131, MD13-C132, MD13-C133, MD13-C134, MD13-C135, MD13-C136, MD13-C137, MD13-C138 | |
| 13 | MD13-C139, MD13-C140, MD13-C141, MD13-C142, MD13-C143, MD13-C144, MD13-C145, MD13-C146, MD13-C147, MD13-C148, MD13-C149, MD13-C150 | |
| 14 | MD13-C151, MD13-C152, MD13-C153, MD13-C154, MD13-G008, MD13-C155, MD13-C156, MD13-C157, MD13-C158, MD13-C159, MD13-C160, MD13-C161 | |
| 15 | MD13-C162, MD13-C163 | |
