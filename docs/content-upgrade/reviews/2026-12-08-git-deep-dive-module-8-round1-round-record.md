# Git Deep Dive 8 source verification round 1

GPT-6.2 Sol (OpenAI, Codex) supported 170 of 202 claims, marked 21 unsupported and 11 contradicted. The whole-page census found zero material omissions. Of 87 premise judgments on the 16 guidance claims, 77 were supported, 8 were unsupported and 2 were contradicted. The verifier kept all 16 guidance claims in the guidance class. The source receipt builder exited 1 with `claim_verdict` and `retryable: false`, first refusing `GDD8-002`. The round produced no receipt for the ledger check. [Combined verdicts](2026-12-08-git-deep-dive-module-8-round1-source-verdicts.json)

## Frozen inputs

Preparation PR #4512 landed the English lesson at `d89572e8bde2ef36811a68deaef112a7cd2fc439`. The page Git blob is `1973a193fdff46f20af7046d99e58f4752fe5b16`. The page SHA-256 is `9513f2e804ee3d83cd1321fbca6ebd78ade1cdfbeddcacd700641d484b8201dd` and the canonical seed SHA-256 is `4720c0e8a0d3e3668ef5a58e51ad9a84144ca5a32520434b4e611e9ce62c5111`; the seed holds 202 claims, 16 of them guidance. Claude Opus 5.5 (Anthropic) prepared and repaired the page and seed. Gemini 4 Neon High (Google) wrote the editorials and GPT-6.2 Sol reviewed the preparation PR; neither authored page or seed text. [Preparation PR](https://github.com/kube-dojo/kube-dojo.github.io/pull/4512) · [Canonical seed](../../citation-seeds/prerequisites-git-deep-dive-module-8-scale.json)

The round baseline `ad8f499fec184377c21c88a32ea59d9749bd3286` carried the same page, seed and lab proof bytes as the preparation merge. The preparation archive SHA-256 is `7fc3a7d5f0938872d7cd4008bfdc0b2d65457b83af9efc23b7937c679853113d`; all 105 manifest entries verified. The current main builder produced packet SHA-256 `a2a4e6b77973ae3a3ec614b026bb5ed212e09e39064c219927085fca53be8138`, matching the archive's packet byte for byte. The builder's retained-source replay rebuilt all 67 external captures from the archive with no redactions, including the captures added by the preparation PR's later seed-only fixes, so no source was captured again. The other 4 candidates came from Git blobs. The 17 reduced packets matched the staged batch plan at unpublished commit `8f3f663b867d41741d495ee178b5d71e0e5b763b`. Batch 1 checked its 12 selected claims and the other 190 census entries against the whole page. No seed source is the lesson itself. The local module verifier passed its command-output arithmetic check on the same page bytes before the first batch. [Source receipt procedure](../source-receipt-procedure.md)

## Independent editorial and lab evidence

The guidance editorial record binds the landed page digest and approves all 16 guidance entries; its SHA-256 is `02280d3136efeefd8eb7f59299690f0220aea2bf7238ae2a09f20b9528cfb031`. Gemini 4 Neon High (Google) wrote it. [Final editorial](2026-12-08-git-deep-dive-module-8-final-editorial.md) · [Guidance editorial](2026-12-08-git-deep-dive-module-8-guidance-editorial.json)

The main-push lab job ran at the preparation merge and passed all 9 required blocks and 75 of 75 learner statements. Its summary names page SHA-256 `9513f2e804ee3d83cd1321fbca6ebd78ade1cdfbeddcacd700641d484b8201dd` and proof SHA-256 `def8e80299481112db99f7fbc96de7cc86a1a46fdc621694c881014d45ff060f`. The run's artifact digest is `sha256:ea918d63946321b95c039dff022d2f89c8aa59afb68001533ace8ba838be5766`. The frozen seed contains zero `lab_run` candidates. [Main lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48116688330/job/147655897698)

## Validated batches

All accepted replies came from GPT-6.2 Sol (OpenAI) on Codex at high effort, read-only, pinned to the unpublished packet commit. At most two batches ran at once. Batch 2 launched at a 1-minute load of 16.48, just above the brief's limit of 16; from then on the launcher kept one batch in flight whenever the load passed 16. Six attempts produced no accepted reply; each was rerun as a new attempt, never repaired. Attempts `b02a` and `b03a` quoted an additional source across a line break with changed whitespace, so the quote was not literal; later prompts asked for quotes within one source line. Attempt `b05a` copied a `fetch-pack.c` digest with dropped characters and attempt `b14a` copied a `mktemp` digest with altered characters. Attempt `b11a` exceeded the 24 KiB reply limit (`reply_too_long`); later prompts for batches with several guidance claims added a length budget. Attempt `b17a` put a sentence of prose before its JSON (`reply_unreadable`). Two rejected attempts judged claims differently from their accepted reruns. Attempt `b02a` supported `GDD8-014` and judged `GDD8-024` unsupported, while the accepted `b02b` contradicted `GDD8-014` and supported `GDD8-024`. Attempt `b05a` judged `GDD8-055` unsupported and `GDD8-056` contradicted, while the accepted `b05b` supported both. The other four rejected attempts gave the same claim verdicts as their reruns. A shadow call to Grok 4.7 for batch 1, outside the record, failed before its session started: the Grok CLI refused it with `additionalDirectories is not supported: a session works only in its cwd`. No further shadow call ran.

| Batch | Task | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-37-gdd8rounds1-b01a` | `3bf906007e584010839528fadb77bf52` | 11 | 1 | 0 | 0 |
| 2 | `turn-kd-37-gdd8rounds1-b02b` | `024dae2fa99a425ea9b5c6cec5c527c5` | 9 | 2 | 1 | 0 |
| 3 | `turn-kd-37-gdd8rounds1-b03b` | `074563e3d7fe4b87859520efb2444f77` | 11 | 1 | 0 | 0 |
| 4 | `turn-kd-37-gdd8rounds1-b04a` | `e9cf524295dc4771881eae64e2dbf1b9` | 11 | 1 | 0 | 0 |
| 5 | `turn-kd-37-gdd8rounds1-b05b` | `dc41ffef31ea4f9798a20da419e7bfcd` | 12 | 0 | 0 | 0 |
| 6 | `turn-kd-37-gdd8rounds1-b06a` | `289e91c717f846d2a0b06d50ed75b0a9` | 12 | 0 | 0 | 0 |
| 7 | `turn-kd-37-gdd8rounds1-b07a` | `103772857d4f4f909dab9d5656f4cfde` | 10 | 0 | 2 | 0 |
| 8 | `turn-kd-37-gdd8rounds1-b08a` | `fdc8d732f8944e30b7f61242bcfdc661` | 8 | 1 | 3 | 0 |
| 9 | `turn-kd-37-gdd8rounds1-b09a` | `1673b6f46dfa4d378c7c2c60e4be9bc4` | 7 | 4 | 1 | 0 |
| 10 | `turn-kd-37-gdd8rounds1-b10a` | `a62e56e04bcc487b8995c46418647151` | 11 | 1 | 0 | 0 |
| 11 | `turn-kd-37-gdd8rounds1-b11b` | `c793c2d167a1463e8c32356edea535f6` | 9 | 1 | 2 | 0 |
| 12 | `turn-kd-37-gdd8rounds1-b12a` | `ab1bf56baeab403e964d6c9d605fad8f` | 10 | 1 | 1 | 0 |
| 13 | `turn-kd-37-gdd8rounds1-b13a` | `79d29c7d6f614eb3a4c918331cc2e61a` | 8 | 3 | 1 | 0 |
| 14 | `turn-kd-37-gdd8rounds1-b14b` | `978aea4d589c4c76b0aed0b172b46364` | 12 | 0 | 0 | 0 |
| 15 | `turn-kd-37-gdd8rounds1-b15a` | `fd54a06959234183ac3ef5b2ad5e96f9` | 11 | 1 | 0 | 0 |
| 16 | `turn-kd-37-gdd8rounds1-b16a` | `e4994de497c045f98bd487e2223015d4` | 9 | 3 | 0 | 0 |
| 17 | `turn-kd-37-gdd8rounds1-b17b` | `bd0064a017164235a8bc354b94489c0f` | 9 | 1 | 0 | 0 |

The combined verdicts have SHA-256 `854f2fac4e33fc9c2f4babfab49578dd54d4fd2933044523ca9329c33ad3fec8`. Each accepted reply passed the packet binding, coverage, attested model and literal quotation checks, including the citations on negative judgments. `merge-batches` accepted the OpenAI verifier as independent of the Anthropic author.

## Finding classes

| Class | Meaning | Claims and premises |
| --- | --- | --- |
| Overgeneralized Git rule | The page states a Git behaviour as universal or exclusive, and the captured sources show an exception: a commit that restores earlier archive bytes reuses the same blob; repository-local, user or system attribute files can assign filter=lfs without the committed .gitattributes; git submodule update --init populates a direct submodule, init and update can run as separate steps, and a user can leave unneeded submodules unpopulated; a configured remote exclusion stops prefetch for that remote; a dynamic fetch response can carry objects beyond the cone; and a merge can write excluded paths, for example to show conflicts. | `GDD8-014`, `GDD8-076`, `GDD8-089`, `GDD8-G04`, `GDD8-G04.P2`, `GDD8-G04.I2`, `GDD8-120`, `GDD8-128`, `GDD8-132` |
| Overgeneralized Git LFS rule | The page states a Git LFS behaviour as universal, and the LFS specification names an exception: other tools can implement the pointer format, so the command-line extension is not the only client that can retrieve the content; and an empty file passes through unchanged, so an edit that empties the file adds no new oid line. | `GDD8-077`, `GDD8-084` |
| Universal wording the candidates do not establish | The page states a universal or specific outcome that the candidates neither support nor contradict: that a clone downloads every commit and every version of every file, and how often automated jobs need less; and that an ordinary clone creates an empty directory at the submodule path. | `GDD8-036`, `GDD8-101` |
| History rewrite and retained blobs | The candidates support writing the tracking rule and migrating already-pushed history, but not the quiz premise that fresh clones stay large because they still carry the earlier archive versions, or that every collaborator needs a new clone after the rewrite. | `GDD8-133`, `GDD8-134` |
| Maintenance scheduling manual conflict | The captured git-maintenance manual disagrees with itself: its start entry describes one hourly --scheduled invocation that also runs the daily and weekly tasks when due, while its POSIX example shows a separate --schedule invocation per frequency. The verifier followed the start entry and contradicted the page's three-schedule description. | `GDD8-118` |
| Submodule gitlink workflow | The page says a commit inside a submodule plus a push of only the parent leaves the parent recording an unfetchable commit. In the documented workflow the parent records the new commit only after its gitlink is staged and committed in the parent; only a parent push that references the unpublished commit triggers check and on-demand. | `GDD8-091` |
| Command and option evidence missing from candidates | The candidates do not establish a command form or listing the page relies on: the main git manual's command lists are unexpanded include directives, so they cannot show that git subtree is absent from them; and the subtree manual shows --squash before the repository and ref, not after them as the page writes it. | `GDD8-094`, `GDD8-099` |
| Subtree pull provenance | The candidates support pulling upstream changes into a subtree but do not document how to check which exact upstream commit the parent contains after a squashed subtree pull of a branch that can move. | `GDD8-G05`, `GDD8-G05.I2` |
| Advice premises outside the captured sources | Lesson advice rests on premises outside Git that no candidate documents: publishing and retrieving rebuildable outputs through an artifact registry, how a pull request displays an LFS pointer change, what a producing build supplies to reviewers, and the access effects of repository permissions and review rules. Each parent guidance claim fails on these premises. | `GDD8-G03`, `GDD8-G03.I2`, `GDD8-G03.I3`, `GDD8-G03.I5`, `GDD8-G07`, `GDD8-G07.I5`, `GDD8-G12`, `GDD8-G12.I1`, `GDD8-G12.I2` |
| Lesson scope and outcome statements | Statements about what the description, the module or its features cover rest on the metadata record or general manuals, which do not establish them: practising each technique, when the exercise implements only a submodule and the subtree command is illustrative; each feature in the module answering one of the stated burdens, when the module also teaches submodules and subtrees; and how the module teaches. | `GDD8-002`, `GDD8-017`, `GDD8-018` |
| Learner prompts and headings | Questions, exercise instructions and headings that make no external factual assertion or refer only to concepts the page defines, so no candidate can support them: a pause-and-predict question with hypothetical inputs, a transfer exercise built on the page's five weights and Decision Framework, and the Success Criteria heading. | `GDD8-104`, `GDD8-175`, `GDD8-177` |
| Quiz scenario inputs | The quiz answer asserts what the release job needs, but the question gives no tag targets or merge-base inputs that show the job needs commits beyond the depth-one boundary. | `GDD8-G15`, `GDD8-G15.I2` |
| Version history and replacement claims | The manual confirms that init is deprecated and that set now handles setup, but it does not document what older guides say or name clone --sparse as a replacement for init. | `GDD8-032` |
| Missing evidence for a stated step or output | The page states an exercise step or result that the candidates do not establish: inspecting what Git stored for the committed archive, that seed stored each object as a loose file at commit time, and the counts and commit-graph line after git gc. The frozen seed binds no lab_run candidate, although the main-push lab job passed all 75 statements on these page and proof bytes. | `GDD8-159`, `GDD8-169`, `GDD8-172` |

## Verifier findings

Each rationale below is the verifier's text, copied verbatim.

### GDD8-002, UNSUPPORTED

Lesson scope and outcome statements. Page line 3.

> The record establishes the intended description and the local setting. The promise to practise each technique is broader than the exercise. The page compares subtrees and submodules, but its local exercise only has learners implement a submodule. The subtree command is illustrative.

### GDD8-014, CONTRADICTED

Overgeneralized Git rule. Page line 28.

> The team and its waits are hypothetical. The technical claim that every newly committed archive version adds another large object is too broad. A revision that restores earlier archive bytes refers to the same content-identified blob, so a full clone has no additional archive blob to transfer for that revision.

### GDD8-017, UNSUPPORTED

Lesson scope and outcome statements. Page line 30.

> The five named mappings are documented, with the LFS mapping applying to versions stored as pointers. The opening sentence covers every feature taught, which also includes submodules and subtrees. The candidates document submodule clone behavior but supply no evidence that the five-way mapping covers subtree behavior.

### GDD8-018, UNSUPPORTED

Lesson scope and outcome statements. Page line 30.

> The captured manuals describe the tools and their effects. None establishes how this particular module teaches learners to diagnose a cost before choosing a tool.

### GDD8-032, UNSUPPORTED

Version history and replacement claims. Page line 77.

> The manual confirms the deprecation, explains the historical `init`-then-`set` workflow and shows that `set` now handles setup. That evidence stops short of documenting what older guides say or establishing `clone --sparse` as the other replacement.

### GDD8-036, UNSUPPORTED

Universal wording the candidates do not establish. Page line 94.

> The manuals establish that sparse checkout narrows the working tree and that depth limits and object filters reduce transfers in different ways. They do not establish that the clone transfers every commit and file version in the source repository or how often automated jobs need less.

### GDD8-076, CONTRADICTED

Overgeneralized Git rule. Page line 190.

> A committed .gitattributes distributes the repository's rule. A clone that lacks the file can nevertheless assign filter=lfs to the same paths through its repository-local, user or system attribute file and stage pointers when the LFS driver is configured.

### GDD8-077, CONTRADICTED

Overgeneralized Git LFS rule. Page line 190.

> An ordinary checkout without an LFS driver exposes the stored pointer. The specification describes the command-line extension as the typical implementation and explicitly contemplates other tools implementing the format. A compatible client can resolve the pointer and retrieve the real content.

### GDD8-084, CONTRADICTED

Overgeneralized Git LFS rule. Page line 199.

> The OID and size explanation holds for a patch between ordinary LFS text pointers. The exercise leaves the file unrestricted. An edit that leaves it empty removes the pointer fields without adding a new OID because the specification passes empty files through unchanged.

### GDD8-G03, UNSUPPORTED

Advice premises outside the captured sources. Page line 203.

> The captures explain why early tracking avoids rewriting earlier commits and what a pointer records. They do not establish how a pull request displays LFS changes, how an artifact registry serves build outputs, or what evidence the producing build supplies.

### GDD8-G03.I2, UNSUPPORTED

Advice premises outside the captured sources. Page line 203. Premise: A rebuildable output can be published and retrieved from an artifact registry while remaining outside Git history.

> The captures describe Git LFS storage and migration. Neither documents publishing or retrieving build outputs through an artifact registry.

### GDD8-G03.I3, UNSUPPORTED

Advice premises outside the captured sources. Page line 203. Premise: A pull request that changes an LFS pointer shows only the changed pointer lines, such as a new oid.

> The pointer format describes what is stored in Git. Neither capture specifies how a pull request interface renders an LFS change.

### GDD8-G03.I5, UNSUPPORTED

Advice premises outside the captured sources. Page line 203. Premise: The producing build can supply the binary or evidence that lets a reviewer check which binary the pointer references.

> The captures do not specify how a build is linked to its output or what artifact or provenance evidence the build makes available to reviewers.

### GDD8-089, CONTRADICTED

Overgeneralized Git rule. Page line 209.

> An ordinary clone leaves the submodule unpopulated, and both listed commands can populate it. The exclusive wording fails because git submodule update --init also populates a direct submodule. The recursive flag extends the update to nested submodules.

### GDD8-091, CONTRADICTED

Submodule gitlink workflow. Page line 209.

> A submodule commit and parent push alone leave the parent's recorded commit unchanged. The documented workflow stages the submodule path and commits the new gitlink in the parent. Once a parent push references the unpublished commit, check aborts if the commit is missing from the submodule's remotes, and on-demand attempts to push the needed submodule revision before proceeding.

### GDD8-094, UNSUPPORTED

Command and option evidence missing from candidates. Page line 217.

> The subtree manual is captured under contrib/subtree. The main manual snapshot leaves the generated command lists as unexpanded includes, so it cannot establish that the rendered manual omits the command.

### GDD8-099, UNSUPPORTED

Command and option evidence missing from candidates. Page lines 220–221.

> The manual supports importing a valid remote branch into the chosen prefix with --squash. Its example places --squash before the repository and ref, and the capture does not establish that the trailing position in the lesson works.

### GDD8-101, UNSUPPORTED

Universal wording the candidates do not establish. Page line 227.

> The captures support the content contrast and document population with update --init for a direct submodule. They do not establish the row's more specific claim that an ordinary clone creates an empty directory at the submodule path.

### GDD8-104, UNSUPPORTED

Learner prompts and headings. Page line 231.

> The sizes and update frequencies are hypothetical inputs. The line asks learners to choose a mechanism and explain its clone requirements. It makes no factual assertion about which mechanism fits or which commands the team needs.

### GDD8-G04, CONTRADICTED

Overgeneralized Git rule. Page line 236.

> The storage trade-off supports the two conditional choices. The stated requirement for every clone and job is too broad because the manual explicitly allows leaving unneeded submodules unpopulated. The submodule manual also documents separate init and update steps.

### GDD8-G04.P2, CONTRADICTED

Overgeneralized Git rule. Page line 236. Premise: A clone leaves a submodule unpopulated unless it uses --recurse-submodules or git submodule update --init is run.

> The clone and submodule manuals support both listed methods under ordinary conditions. The submodule manual's init entry, lines 98–120, also documents running init and then update separately, which contradicts the premise's exclusive wording.

### GDD8-G04.I2, CONTRADICTED

Overgeneralized Git rule. Page line 236. Premise: Clones and automated jobs must populate the vendor submodule even when they do not use its files.

> The Transfer size passage in gitsubmodules, lines 64–69, explicitly says a user can avoid fetching the working trees of submodule repositories they do not need.

### GDD8-G05, UNSUPPORTED

Subtree pull provenance. Page line 240.

> The manuals support advancing a submodule pin and pulling upstream changes into a subtree. The exact upstream commit check remains unresolved for the squashed subtree workflow shown in the lesson.

### GDD8-G05.I2, UNSUPPORTED

Subtree pull provenance. Page line 240. Premise: A maintainer can verify which exact upstream commit the parent incorporates after a subtree pull, including a squashed pull.

> The manual describes fetching a remote ref and producing a new commit containing the combined changes under squash. It leaves undocumented how to verify the exact upstream revision represented by the result after pulling a branch that can move.

### GDD8-118, CONTRADICTED

Maintenance scheduling manual conflict. Page line 263.

> The manual confirms global registration and shows separate --schedule invocations in its POSIX example. Its start entry specifies one hourly --scheduled invocation that also handles daily and weekly tasks when due, contradicting the lesson’s general description.

### GDD8-120, CONTRADICTED

Overgeneralized Git rule. Page line 263.

> The task fetches into refs/prefetch/ and leaves remote-tracking branches unmoved. A configurable remote exclusion defeats the claim that it fetches every remote.

### GDD8-G07, UNSUPPORTED

Advice premises outside the captured sources. Page lines 283–292.

> The sources ground the Git recommendations. The premise about storing and serving rebuildable outputs from an artifact registry lacks captured evidence.

### GDD8-G07.I5, UNSUPPORTED

Advice premises outside the captured sources. Page lines 283–292. Premise: An artifact registry can store and distribute rebuildable outputs independently of the Git repository.

> The closest candidate describes downloads for checked-in artifacts. It gives no evidence about an artifact registry.

### GDD8-G12, UNSUPPORTED

Advice premises outside the captured sources. Page line 308.

> The captures establish working-tree selection and continued access to committed trees. They do not establish the access effects of repository permissions or review rules.

### GDD8-G12.I1, UNSUPPORTED

Advice premises outside the captured sources. Page line 308. Premise: Repository permissions can enforce the intended repository access boundary.

> The candidates describe working-tree selection and tree listing without defining authorization.

### GDD8-G12.I2, UNSUPPORTED

Advice premises outside the captured sources. Page line 308. Premise: Review rules enforce access to the paths that sparse checkout can leave out.

> No candidate documents the behavior of review rules.

### GDD8-128, CONTRADICTED

Overgeneralized Git rule. Page line 316.

> The filter definitions, cone rules, warning, and demand fetching support the setup. The checkout narrows its requests, but the design expressly permits extra objects in a dynamic fetch response, so the asserted download bound fails.

### GDD8-132, CONTRADICTED

Overgeneralized Git rule. Page line 328.

> The manual says merge can materialize excluded paths, for example to show conflicts, so their absence is conditional. A clean merge can give the stated result, and ls-tree can list the committed paths from the repository root.

### GDD8-133, UNSUPPORTED

History rewrite and retained blobs. Page line 332.

> The manual documents writing a tracking pattern to .gitattributes. It leaves the question's premise about full clones and the retained historical archive data unverified.

### GDD8-134, UNSUPPORTED

History rewrite and retained blobs. Page line 334.

> The migration manual supports pattern-limited migration of already-pushed history and force-pushing the rewritten branches. The snapshots give no basis for requiring a fresh clone for every collaborator.

### GDD8-G15, UNSUPPORTED

Quiz scenario inputs. Page line 340.

> The sources establish the shallow boundary, default tag cloning and blob filtering. The quiz gives no tag targets or merge-base inputs to establish that this job needs commits beyond that boundary.

### GDD8-G15.I2, UNSUPPORTED

Quiz scenario inputs. Page line 340. Premise: The release job's actual tag or merge-base lookups require commits beyond the depth-one boundary.

> The shallow-repository definition explains the missing ancestry. The required tag target or merge base in this job is unspecified.

### GDD8-159, UNSUPPORTED

Missing evidence for a stated step or output. Page line 473.

> The candidate captures establish repository-local LFS setup, writing the wildcard tracking rule to .gitattributes, and creating the gzip archive from app.yaml. They leave the final step of inspecting the stored Git object after committing it unsupported.

### GDD8-169, UNSUPPORTED

Missing evidence for a stated step or output. Page line 559.

> The captures document commit creation, object counting, and housekeeping. The initial storage of every object in seed as a loose file remains unverified.

### GDD8-172, UNSUPPORTED

Missing evidence for a stated step or output. Page line 583.

> The captures define the counters and document repacking and default commit-graph writing. The lab’s positive starting count, zero loose objects and one pack after gc, and the resulting graph layout needed for the final message remain unverified.

### GDD8-175, UNSUPPORTED

Learner prompts and headings. Page line 598.

> The metadata summarizes the module topics and lab. The five-weight classification, the Decision Framework, and the transfer exercise tying them to a learner’s slowest command appear only in the page context.

### GDD8-177, UNSUPPORTED

Learner prompts and headings. Page line 607.

> This is a checklist heading. The captured lesson metadata records the exercise tools but supplies no success criteria.

## Deployed smoke

The active Pages deployment at `e9bed7f2826fca38437695fa2cf6a9f4a95669ad` served the reviewed lesson with HTTP 200. All 5 expected strings were present. The smoke record SHA-256 is `f495d23e1ecc31756041c2f750cc72e8a60dded6c020c371d2181861552bca1d`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48134921216) · [Deployed smoke](2026-12-08-git-deep-dive-module-8-round1-deployed-smoke.json)

The Prerequisites lead owns the source repair and any later ledger adoption.
