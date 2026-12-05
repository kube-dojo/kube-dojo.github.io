# Files and Directories repair (#2278)

The original page blob is `f2583a394c8ea8055129a28ee0c873c4335aadcc`. The repaired page blob is `0466d72c23dc614fcf816446f7a16fd71ff03fb4`, SHA-256 `86045a1a462dc4c7690425d8786fca2d318bbec06792c5fa451f8af0ca134b1b`.

## Inherited editorial findings

The diagnosis was NEEDS_CHANGES, 27/40 for the lesson and 13/25 for practice. The first call reviewed original blob `f2583a394c8ea8055129a28ee0c873c4335aadcc`. See [the full editorial diagnosis](2026-12-04-zero-to-terminal-module-0.4-round1-editorial.md) for all original line references.

| ID | Defect class and original members | Repair and learner effect |
| --- | --- | --- |
| E1 | Untaught prerequisites for permission diagnosis. The sample owner and group were identical, the `id` output and owner-first rule were absent, and the quiz and diagnostic challenge relied on all three. Original 122–124, 369–373, 364–427, 629, 792–808 and 827. | Use distinct owner and group labels, an `id` sample, and the owner → matching group → others rule under ordinary permissions. The group example, owner-first quiz, and hypothetical shared project give the permission outcome a complete explanation and tasks. |
| E2 | Hidden dependencies between walkthrough and lab. Original walkthrough writes at 303–333, 465–479, lab setup/reads at 653, 698, 731, 767, and inverted body reads at 417–421, 433–456, 551–568. | The exercise begins in a fresh workspace and creates every input before reading it. The shared harness starts there from a clean home. |
| E3 | Copy-first practice and completion criteria. Original tasks 1–4 and 7, 649, 786 and 818–827. | Ask for a plan before opening each closed solution. Learners choose output bounds, predict listings and directories, differentiate access failures and transfer a relative path from a new starting point. |
| E4 | Repeated quiz or worked-example decisions. Original questions 1–7 at 599–640 compared with 72–77, 205–220, 226, 263–268, 351–358, 427, 545 and 592–593. | Quiz cases use quoted tilde, same-named configuration directories, screen sharing, owner precedence, the first two lines of a report, and listing names when entry lookup fails. |
| E5 | Diagnosis revealed by the prompt. Original 788–810 and closing 812. | Use neutral symptoms and independently closed feedback. Learners first name the check and result that would explain the error, then inspect the workspace or use the hypothetical data in the access hint. |
| E6 | Advertised directory count contradicted integrated execution. Original 319, 660 and 674. | Practice has three category directories created by the exercise itself. The proof checks each directory from the fresh exercise home. |
| E7 | Navigation and creation re-taught at full length, repeated syslog read and tables, example commands for sensitive paths, duplicated checkpoints. Original 29, 57–87, 89–161, 272–328, 493–507, 511–527, 536–581, 592, 615, 636 and 812. | Keep 0.3 as a prerequisite. Move workspace creation, hidden-name comparison, permission inspection, and recipe writes into the exercise. The body teaches path choice, bounded reads, hidden names and permission diagnosis with illustrative examples. |
| E8 | Contradictory building and kitchen models. Original 37, 44, 63–64, 93, 145, 167 and 413. | Use directory-tree vocabulary consistently. The path-resolution outcome keeps a tree diagram and concrete route examples. |
| M1 | Call 2 found that the hidden-name task, screen-share quiz, and access success criterion omitted a learner decision about what the leading dot protects. | Task 2 asks who can read the hidden draft and has learners inspect its owner and mode. Quiz 3 tests applying the same principle to a proposed privacy shortcut. |
| M2 | Call 2 found that the relative-path diagnosis, follow-up file check, and transfer silently assumed the reader had stayed in the dessert directory. | The challenge states its working directory. The symptom 1 solution names a direct read without a directory change. The proof checks that the read returns the intended recipe and leaves the working directory in place. |

## Incomplete source round

The old-byte round judged 72 of 223 claims across six of 19 batches (68 supported, three unsupported, one contradicted, and zero omissions from the first batch). These results diagnose the original revision. The repaired seed begins a fresh full round.

| Claim | Original line | Disposition and learning effect |
| --- | ---: | --- |
| ZTT04-010 | 39 | Removed the format taxonomy and examples unsupported by the cited definitions. The lesson still teaches entry names and uses small text files for terminal practice. |
| ZTT04-030 | 86 | Removed the bundled shell-configuration claim and concept table. The precise tilde rule and default kubeconfig example still support path reasoning and dotfile recognition. |
| ZTT04-033 | 93 | Removed the unsupported acronym attribution. The recap keeps what `pwd` prints, and the lab asks learners to predict and inspect the result. |
| ZTT04-038 | 118–124 | Replaced the purported complete long listing with labelled excerpts and a note about the possible total line. Learners still interpret the file type, owner, group, and permission columns. |
| F1-seed-proposal-gaps | 147, 169 (repaired page) | The review of record identified two seed gaps. Restored ZTT04-069 with the POSIX tail evidence, and replaced ZTT04-139's command fragment with the full statement and evidence for the metadata read, kubeconfig data, and log sensitivity. The learner page stayed at the approved editorial digest. |

## Material cuts

| Removed or narrowed material | Effect on outcomes |
| --- | --- |
| File-format taxonomy, directory analogies, and overlapping glossary table | The tree diagram, two path forms, and examples still explain where resolution starts. File-format classification stays outside the stated outcomes. |
| Tour of the root directory, repeated run-through of 0.3 navigation, and the second runnable workspace | The recap and the single hands-on setup retain the location checks. The learner can start with the exercise and run every fenced Bash block in sequence. |
| Repeated syslog reads and sample commands aimed at real credentials | The lab uses disposable files of known content for all reads. Learners can still explain why a bounded read matters and why a dot does not protect contents. |
| Unscaffolded permission edge cases and repeated diagnosis instructions | The ordinary permission check and parent traversal remain. The learner can compare owner/group membership and decide which bits apply. Administration of additional controls stays outside the lesson. |
| Unsupported explanation of the name `cat` and the repeated command-risk table | The file-reading outcome keeps the documented concatenation behavior, the reader-choice table, and the exercise task with three real files. Redirection safety stays in the worked example and the task's pre-write check. |
| Unexplained script-relative path option and the repeated long-log decision in task 5 | The path prediction now asks for an absolute file path from an arbitrary starting directory. The reading outcome retains the long-log prediction, the hands-on first and last line checks, and the quiz's long-report header case. |

## Class-first census

The census compared the original page, the inherited repair, and the final author candidate with `git grep` on headings, command starts, disclosure summaries, workspace and recipe names, and permission and source terminology.

| Class | Reviewed locations | Disposition |
| --- | --- | --- |
| Runnable instructions outside exercise and hidden entry dependencies | Original walkthrough and worked examples, original exercise setup and tasks 1–9, inherited Bash at 93–94, 203–207, 213–221, 229–238, 318–319, 331–342 and 373–376 | All runnable Bash is in final setup (348–352), tasks (365–465), diagnosis (489–503) and transfer (532–534). The former walkthrough becomes static examples in the body. |
| Copy-first or answer-revealing prompts | Original questions 1–7, tasks 1–4 and 7, and all three diagnostic symptoms | Final quizzes are at 295–337. Goals precede the task reveals at 357–470. The three symptoms have separate feedback and the transfer task uses another starting point at 472–539. |
| Permission entries, identity selection, and failure explanation | Original listings, permission explanation, quiz and shared-access challenge, matched against final 200–255, 276, 312–335, 439–450 and 510–522 | Distinct owner/group in examples, label columns, explain ordinary permission selection, practise owner precedence and directory lookup. |
| Lab setup and listing expectations | Original recipe directory count, lab input creation, expected location, listing and return paths | Proof verifies the fresh workspace, three directories, hidden draft, recipe files and contents, summary order, selected lines, ownership, file and directory modes, and transfer result. |
| Unsupported attribution or generic configuration claim | Original format taxonomy, shell config locations, `pwd` name and unqualified listing; inherited `cat` name at 148 | Remove scope-free taxonomy, generalization, and name-origin claims. Keep file operations supported in the Bash and POSIX materials. Use excerpts for long listings and record the ordinary permissions scope. |
| Repeated command tours and competing analogies | Original root/kitchen mapping, repeated creation examples and syslog tours, multiple command and directory tables | Retain one tree diagram, one focused reader table, and one runnable exercise. Remove competing mappings and extra command tours. |
| Mistaking a hidden name for access control | Call 2 task 2, quiz 3 and the success criterion, checked against the hidden-name explanation and permission lessons | Final task 2 (375–388), quiz 3 (312–314) and the existing success criterion cover the same skill in practice and assessment. |
| Implicit working directory through a scenario | Call 2 symptom 1 reveal, symptom 2 and transfer, checked across all location changes and relative paths in the exercise | Final challenge intro (474) and symptom 1 (493) establish the context without requiring a directory change. The next check (503) and transfer (532) use that context explicitly. |
| Missing material command behavior or subsection of a seed quotation | Review of record located lines 147 and 169. The sweep compared all 42 matches for defaults, tail, long listing and sensitive-file terminology against the seed spans. It checked the remaining uncovered lines as scenario prompts, output examples, instructions or statements already supported by nearby claim text. | Tail's default line count and the entire kubeconfig metadata example are now proposed explicitly. |

## Citation and lab binding

The canonical seed has 145 proposed claims and 37 source snapshots, for 13 verifier batches. The earlier attempts are diagnostic. The full source round uses the merged page digest and the final seed.

The seed was regenerated after the First Commands repair and the citation-scanner update landed. TruffleHog 3.99.0 passed the seed and captured-text scans. No source text required redaction. The page and lab proof hashes stayed at their reviewed values.

The local run of `scripts/labs/lab_proof.py` from an isolated home passed 40 of 40 statements across all 11 Bash blocks. The proof SHA-256 is `dce3907939c07ed69f2f84581a5fd1eca3d95a92593026471018189e6ec92d3e`. The permission comparison involving Sam is a hypothetical reasoning task. Hosted lab evidence comes from the repair PR's Lab proofs on kind run.
