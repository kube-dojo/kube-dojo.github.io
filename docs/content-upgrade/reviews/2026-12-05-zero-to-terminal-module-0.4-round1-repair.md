# Files and Directories source repair (#2278)

The lesson is for readers who completed First Terminal Commands and can run commands and read their output. The repair preserves four outcomes: choose paths, select bounded file reads, interpret mode bits, and distinguish hidden names from restricted access. The recipe exercise takes place in an isolated Bash workspace. Administration of access controls and verification on the optional Ubuntu playground are outside this repair.

## Round 1 provenance

- PR #4171 merged as `31d45c627a9f378e9ae332fa5d8633d679a3d694`. Its page blob is `0466d72c23dc614fcf816446f7a16fd71ff03fb4`, SHA-256 `86045a1a462dc4c7690425d8786fca2d318bbec06792c5fa451f8af0ca134b1b`.
- The input manifest verified 222 entries. The archived seed and `origin/main` both returned SHA-256 `5afffd7edecb5de744f05ca245facda44ff9466c3b2c89c42f374c0ef49ff7de`. The [committed verdict set](2026-12-05-zero-to-terminal-module-0.4-round1-source-verdicts.json) preserves the archived bytes, SHA-256 `6cd7a7666bd69ff9e207b476348f4b75d12881ea383aaada9d77b9aacbe3e76f`.
- Google AGY `gemini-4-neon-high` finished 13 of 13 batches for parent `cto-fa49-ztt04-sol`. Batch task IDs, run nonces, exact memberships and times are in the verdict set. It reports 125 supported, 20 unsupported, zero contradicted or unreadable, and nine omissions. The receipt builder refused `material_omissions` with `retryable: false`.
- Codex GPT-6.2 Sol (OpenAI) authored this repair in `turn-kd-26-ztt04fix2`. The new inventory is an author proposal for a separate section-3 fix round.

## Unsupported claims

The locations refer to the round-1 page. Claim IDs remain stable unless a separate new assertion needed its own ID.

| Claim | Old line | Class | Disposition |
| --- | ---: | --- | --- |
| ZTT04-ED3-68 | 68 | Course reference | Bind Module 0.3 as a Git candidate. Teach the previous-directory operation in its own paragraph as ZTT04-FIX-CD and cite both Bash and POSIX. |
| ZTT04-R-271 | 209 | Identity and permission class | Replace sample default output with the POSIX group-name invocation and explicit hypothetical membership. Bind the mode/class and directory-entry rules. |
| ZTT04-102 | 222 | Symbolic modes and directory read/search | Add POSIX long-mode syntax, GNU directory-read semantics, and the Linux directory operation manuals. |
| ZTT04-R-284 | 222–225 | Symbolic modes and directory read/search | Same source repair on all four table rows. Qualify an absent bit as an absent grant in the mode. |
| ZTT04-105 | 225 | Symbolic modes and directory read/search | Cite POSIX long-mode syntax and describe an absent bit. |
| ZTT04-ED3-227 | 227 | Symbolic modes and directory read/search | Add POSIX mode symbols and GNU directory-read semantics. Bind search to Linux path resolution and entry to the directory-change manual. |
| ZTT04-108 | 240–243 | Mode examples and inferred uses | Keep the sample directory mode and explain the permissions it grants. Remove the prevalence claim. Add documented mode and directory rules and a local mode observation. |
| ZTT04-R-305 | 243 | Mode examples and inferred uses | Same repair on the explanation span. |
| ZTT04-109 | 247 | Mode examples and inferred uses | Decode the file mode with POSIX. Drop the inference about its contents. |
| ZTT04-R-309 | 247–251 | Mode examples and inferred uses | Apply the same rule to every row. The mode describes bits granted to the three classes. It cannot establish a file's contents, purpose or format. |
| ZTT04-110 | 248 | Mode examples and inferred uses | Decode the owner-only file mode with POSIX and the observed fixture. Drop the sensitive-file label. |
| ZTT04-111 | 249–250 | Mode examples and inferred uses | Decode both directory modes with POSIX, GNU and Linux. Drop the prevalence and key-store labels. |
| ZTT04-112 | 251 | Mode examples and inferred uses | Decode the execute bits. Drop the claim that the file is necessarily a runnable program. |
| ZTT04-170 | 293 | Symbolic modes and directory read/search | Bind POSIX mode notation and the Linux directory-change rules. |
| ZTT04-R-438 | 333–335 | Quiz premises and directory search | Put group-only read into the question, remove the given answer, and bind the complete question and feedback to directory-read and path-search evidence. |
| ZTT04-R-599 | 497 | Diagnostics and target type | Linux chdir(2) documents ENOTDIR for the named target and Bash returns the observed message from the isolated fixture. |
| ZTT04-R-617 | 515 | Identity and permission class | State the hypothetical owner, membership and mode facts directly. Bind the long-listing fields and mode-class selection. |
| ZTT04-R-624 | 522 | Who may change mode bits | Bind the ordinary mode check, directory search, and the owner or privileged process rule in Linux chmod(2). |
| ZTT04-R-634 | 532–534 | Tilde expansion and return | Keep the commands. Add Bash tilde expansion and the isolated replay. |
| ZTT04-ED3-537 | 537 | Tilde expansion and return | Add the same sources to the feedback that explains returning home. |

## Omissions

| Old line | Class | Disposition |
| ---: | --- | --- |
| 298 | Quiz premises | ZTT04-R-403 now binds the full question and answer. The hypothetical starting conditions explain the result without claiming a particular note or real machine exists. |
| 319 | Quiz premises | ZTT04-R-424 now binds the full question and answer, including the ordinary-access condition and owner/group conflict. |
| 333 | Quiz premises | ZTT04-R-438 now binds the full question and answer, including read-only group membership and the ordinary-access condition. |
| 561 | Sources bibliography | Added ZTT04-FIX-BASH-SOURCE with the retained Bash capture. |
| 566 | Sources bibliography | Added ZTT04-FIX-HEAD-SOURCE with the retained POSIX head capture. |
| 568 | Sources bibliography | Added ZTT04-FIX-MKDIR-SOURCE with the retained POSIX mkdir capture. |
| 569 | Sources bibliography | Added ZTT04-FIX-TOUCH-SOURCE with the retained POSIX touch capture. |
| 570 | Sources bibliography | Added ZTT04-FIX-NULL-SOURCE with the retained Linux null(4) capture. |
| 571 | Sources bibliography | Added ZTT04-FIX-INODE-SOURCE with the retained Linux inode(7) capture. |

## Class census

Line numbers in the member column refer to the round-1 page. Wrapped ranges include the assumptions, examples, instructions and feedback reviewed together. Source-only repairs keep the learner's text.

| Class | Whole-page members | Repair or evidence |
| --- | --- | --- |
| Course references and claims about linked course material | 2–6 metadata, 10 estimate, 12 prerequisites, 68 navigation recap, 554 cleanup, 580 next module. The setup route at 345 is a navigation option. | Use the committed page and linked siblings for course-local content. Separate the new command from the recap and give it a shell source. The playground link offers an environment. The tested shell behavior is backed by Bash and the isolated run. |
| Identity output, ownership and permission-class selection | 200–217 listing fields, the sample users and the mode diagram. 235, 243–253 decoded examples and ordinary scope. 276 final-file vs parent check. 319–321 and 333–335 quiz. 439–450 hands-on identity and listing checks. 510–522 shared-project diagnosis. 548 success criterion. | Use normative long-listing fields and owner-first rules. Use the documented account-name and group-name commands and check their actual output in the lab. Keep fictional membership in the scenario premises. |
| Permission notation, directory read vs search, and whether mode implies use | 169 and 185–194 inspection without opening contents and dot-name scope. 198–255 all listings, the mode diagram, each of the four symbol rows, every mode example and the directory-self comparison. 276 and 293 diagnostics. 312–314, 319–321 and 333–335 quiz. 375–388, 439–450, 503–522, 547–549 practice and criteria. | Bind the relevant spans to POSIX ls and file-access rules, GNU mode semantics and Linux path/operation manuals. Every interpreted permission-string row displays what its bits grant. The permission strings in the practice run are observed locally. |
| Entry-type and path diagnostics | 74–119 path illustrations and choice rules. 255 directory-entry versus contents. 260–276 worked trace and path errors. 286–293 mistakes. 403, 454–468 and 474–537 recovery and transfer. 549–550 check criteria. | Use path resolution for components and chdir(2) for the final target and its search checks. The local fixture reproduced the two named path failure messages and the access denial. |
| Authority to change access | 187 ordinary protection, 227 parent traversal/access conditions, 248–253 ordinary scope and administrator help, 276 diagnosing rather than changing permission, 510 and 522 question and resolution. | Keep advice to inspect first. Cite chmod(2) for the owner and privileged process rule at the one instruction to ask for a permission change. |
| Tilde expansion and relative/absolute home examples | 53–62 kubeconfig and tilde examples and prediction. 88–95 symbol table. 119 path-choice table. 169, 185–187 configuration examples. 290–291 return and hidden-name diagnosis. 298–300 quiz. 345–355 setup. 532–537 return and transfer. 561 bibliography. | Bind tilde-dependent behavior to the Bash expansion rule, including the setup and final return. Keep default kubeconfig documented as a home-relative location and use a harmless fixture for quoted and unquoted tilde behavior. |
| Quiz premise as well as feedback | All six pairs: 298/300, 305/307, 312/314, 319/321, 326/328, 333/335. Also the five in-body prediction pairs at 57/62, 105/110, 154/159, 189/194 and 263/268, plus the hands-on prompts and reveals at 359–539. | Bind each complete quiz pair. In-body and lab scenario premises are given conditions or instructions. The inventory covers their asserted behavior, and the lab checks the stated outcomes for the runnable parts. |
| Bibliography link and documented scope | Every old list item at 558–576. | The existing 13 rows have a claim, six missing rows have new claims, and the three new manuals each have a claim. Final total is 22 links and 22 link-and-scope claims. |
| Literal support for course fixtures | Every parent claim with a code literal, including the worked paths, modes, command flags, quiz examples, all lab commands and their explanatory text. | Use the captured primary sources for utility semantics and the recorded local execution for course-local values and output. The table below checks the final candidate set claim by claim. |

## Material cuts and teaching outcomes

| Cut or narrowing | Effect on the stated outcomes |
| --- | --- |
| Replace the literal syslog sample with a bounded read of an accessible log and a generic absolute-path example. | Paths and bounded output remain explicit. The lab tests selecting whole, first and last lines with disposable input. Learners do not need a particular system log. |
| Remove illustrative usernames from tilde expansion, omit the extra credential paths, and give the kubeconfig suffix separately. | The same-user/different-user prediction, default kubeconfig location, quoted versus unquoted inference, absolute-path examples, and hidden-name exercise remain. |
| Drop the permission table's inferred normal, private, sensitive and executable contents and the “common shape” assertion. | The five concrete shapes still give mode-decoding practice. The lesson teaches what each bit grants and how to inspect entry fields. |
| Replace the two exact optionless id examples with tool commands and explicit scenario premises. State Q4 and Q6's permission facts in words. | The learner continues to decode real mode strings in the body and task 6, decide owner precedence in Q4, diagnose search access in Q6 and identify the applicable class for Sam. Q4 and Q6 now focus on reasoning from the bits rather than transcribing a mode. |

## Editorial findings and repairs

The branch-bound editorial call scored the candidate 33/40 and 21/25 and returned NEEDS_CHANGES with two material findings. The exact reply, its page binding, and reviewer provenance are preserved in the [findings record](2026-12-05-zero-to-terminal-module-0.4-round1-repair-editorial-findings.json).

| Finding | Disposition |
| --- | --- |
| M1. Search permission was unnamed in the lesson and the Q6 feedback did not state whether the file opens. | Teach search permission as directory `x` before the quiz. Q6 now states the listing and opening outcomes and gives the directory-mode check. The shared-project diagnosis names the same bit and uses the same check. |
| M2. The playground setup required a user switch without showing how. | Give the switch command if the playground opens as root and an ordinary-user Linux fallback if the switch fails. The Module 0.5 Git candidate documents the identical playground and command. Linux su(1) supports the command behavior. |

## Lab and editorial bindings

The proof uses the shared harness, preserves all prior expectations, and checks the account and group outputs in block 7. The local run passed 41 of 41 statements in 11 required blocks. See the [example observations](2026-12-05-zero-to-terminal-module-0.4-example-observations.md).

The final-byte editorial reply is kept [beside this record](2026-12-05-zero-to-terminal-module-0.4-round1-repair-editorial.md). The hosted run and deployed smoke are checked at the PR and merge revisions respectively.

## Frozen inventory

- Repaired page blob `0dd82f111f919dce8aa1172af1728acc48ca2224`, SHA-256 `c48737e29d5b068494229cf40eeacf37cb57400d6cd11bd707ed819ae242a746`.
- Canonical seed SHA-256 `65b86293d25c2918616d0628b1fb8c1151d63160aa287b23cf0686658ef8572a` binds 154 claims and 45 sources (40 raw captures and 5 Git objects) to those bytes, with the round-1 seed as its parent. TruffleHog 3.99.0 scanned the seed and source text. The builder re-derived the source text from all retained raw captures.
- The section-3 builder calculated 5 carried and 149 claims to re-verify in 13 batches, with a whole-page omission census. All 20 unsupported claims enter re-verification and all six bibliography omissions have new IDs. ZTT04-147, the literal syslog example, was removed. ZTT04-007 preserves the bounded-read lesson. The calculation consumed no independent verifier calls.
- Local proof SHA-256 `2897b4fd96fc844db82c67396da1fc3a8a5d449b019ce317c0bfc45ce91fc2d5`. The module verifier reported T0 and HTTP 200 on all 22 Sources links. POSIX opendir is the reader-facing directory-read citation. The GNU mode manual remains a technical candidate in the seed.

## Candidate literal check

Checked 450 claim/literal pairs across 108 of 154 claims, with zero misses and zero waivers. The same check returned 224 misses in 78 parent claims. The repair adds relevant candidates and execution evidence for the concrete examples, or narrows the claim. Each row lists one candidate whose retained text contains every literal shown.

The check reads inline Markdown and HTML code, long flags, dotted fields, and command lines and their words in fenced examples. Git candidates are read from their bound blobs. External candidates are read from the seed's retained text. Matching literals checks evidence coverage. The independent fix round judges semantic support.

| Claim | Literal(s) | Candidate |
| --- | --- | --- |
| ZTT04-005 | <code>echo</code> | S01 |
| ZTT04-005 | <code>pwd</code>, <code>mkdir</code>, <code>touch</code> | S02 |
| ZTT04-006 | <code>cat</code>, <code>head</code>, <code>tail</code>, <code>ls -l</code>, <code>ls</code>, <code>-l</code> | S03 |
| ZTT04-007 | <code>tail -n 20</code> | S04 |
| ZTT04-007 | <code>tail</code>, <code>-n</code>, <code>20</code> | S05 |
| ZTT04-ED3-37 | <code>sauce.txt</code> | S04 |
| ZTT04-R-37 | <code>sauce.txt</code> | S04 |
| ZTT04-017 | <code>/</code> | S05 |
| ZTT04-018 | <code>/home</code> | S06 |
| ZTT04-018 | <code>/Users</code> | S07 |
| ZTT04-019 | <code>/etc</code>, <code>/var/log</code>, <code>/tmp</code> | S06 |
| ZTT04-020 | <code>/etc/kubernetes/manifests</code> | S08 |
| ZTT04-021 | <code>kubectl</code>, <code>.kube/config</code> | S09 |
| ZTT04-R-59 | <code>~</code> | S10 |
| ZTT04-ED3-68 | <code>pwd</code>, <code>ls</code>, <code>cd</code>, <code>cd ..</code>, <code>..</code> | S02 |
| ZTT04-FIX-CD | <code>cd -</code>, <code>cd</code>, <code>-</code> | S11 |
| ZTT04-R-78 | <code>/</code> | S12 |
| ZTT04-R-90 | <code>/home/yourname</code>, <code>Documents/report.txt</code>, <code>/tmp</code>, <code>/tmp/Documents/report.txt</code> | S04 |
| ZTT04-054 | <code>/</code> | S12 |
| ZTT04-054 | <code>/home/yourname</code> | S04 |
| ZTT04-055 | <code>~</code> | S10 |
| ZTT04-055 | <code>~/Documents</code>, <code>/home/yourname/Documents</code> | S04 |
| ZTT04-056 | <code>.</code>, <code>..</code> | S12 |
| ZTT04-056 | <code>./script.sh</code>, <code>script.sh</code>, <code>../Downloads</code>, <code>Downloads</code> | S04 |
| ZTT04-R-117 | <code>.</code> | S13 |
| ZTT04-R-117 | <code>./script.sh</code>, <code>script.sh</code> | S04 |
| ZTT04-R-119 | <code>/home/user/projects/app/src</code>, <code>/home/user/projects/app/README.md</code>, <code>../README.md</code>, <code>README.md</code> | S04 |
| ZTT04-R-124 | <code>cat ../README.md</code>, <code>../README.md</code> | S04 |
| ZTT04-R-124 | <code>cat</code> | S14 |
| ZTT04-ED3-110 | <code>/home/user/projects/app/README.md</code>, <code>../README.md</code>, <code>src</code> | S04 |
| ZTT04-ED3-116 | <code>/</code> | S12 |
| ZTT04-ED3-116 | <code>~</code> | S10 |
| ZTT04-063 | <code>~</code> | S10 |
| ZTT04-R-130 | <code>cat</code> | S14 |
| ZTT04-ED3-127 | <code>notes.txt</code>, <code>cat notes.txt</code> | S04 |
| ZTT04-ED3-127 | <code>cat</code> | S14 |
| ZTT04-066 | <code>cat</code> | S14 |
| ZTT04-067 | <code>head</code>, <code>-n</code> | S15 |
| ZTT04-068 | <code>head long-file.txt</code>, <code>long-file.txt</code>, <code>head -n 5 long-file.txt</code> | S04 |
| ZTT04-068 | <code>head</code>, <code>-n</code>, <code>5</code> | S15 |
| ZTT04-069 | <code>tail</code> | S16 |
| ZTT04-070 | <code>tail log-file.txt</code>, <code>log-file.txt</code>, <code>tail -n 20 log-file.txt</code> | S04 |
| ZTT04-070 | <code>tail</code>, <code>-n</code>, <code>20</code> | S16 |
| ZTT04-071 | <code>tail</code>, <code>cat</code> | S16 |
| ZTT04-072 | <code>cat</code> | S14 |
| ZTT04-073 | <code>head</code> | S15 |
| ZTT04-074 | <code>tail</code> | S16 |
| ZTT04-139 | <code>ls -l</code>, <code>ls</code>, <code>-l</code> | S17 |
| ZTT04-R-178 | <code>ls</code>, <code>-a</code> | S17 |
| ZTT04-R-178 | <code>recipes</code>, <code>shopping-list.txt</code>, <code>.draft-menu</code> | S04 |
| ZTT04-092 | <code>.kube/config</code> | S09 |
| ZTT04-094 | <code>ls</code> | S17 |
| ZTT04-ED3-200 | <code>total</code>, <code>ls -l</code>, <code>ls</code>, <code>-l</code> | S17 |
| ZTT04-ED3-207 | <code>d</code>, <code>-</code>, <code>l</code> | S17 |
| ZTT04-R-271 | <code>id -Gn</code>, <code>id</code>, <code>-Gn</code> | S18 |
| ZTT04-102 | <code>r</code> | S19 |
| ZTT04-R-284 | <code>r</code>, <code>w</code>, <code>x</code>, <code>-</code> | S19 |
| ZTT04-105 | <code>-</code> | S19 |
| ZTT04-ED3-227 | <code>r</code>, <code>x</code>, <code>w</code> | S19 |
| ZTT04-107 | <code>-</code>, <code>rw-</code>, <code>r--</code> | S17 |
| ZTT04-107 | <code>notes.txt</code> | S04 |
| ZTT04-R-297 | <code>-</code>, <code>rw-</code>, <code>r--</code> | S17 |
| ZTT04-R-297 | <code>notes.txt</code> | S04 |
| ZTT04-108 | <code>d</code>, <code>rwx</code>, <code>r-x</code> | S17 |
| ZTT04-R-305 | <code>d</code>, <code>rwx</code>, <code>r-x</code> | S17 |
| ZTT04-109 | <code>-rw-r--r--</code> | S17 |
| ZTT04-R-309 | <code>-rw-r--r--</code>, <code>drwxr-xr-x</code> | S17 |
| ZTT04-R-309 | <code>-rw-------</code>, <code>drwx------</code>, <code>-rwxr-xr-x</code> | S04 |
| ZTT04-110 | <code>-rw-------</code> | S04 |
| ZTT04-111 | <code>drwxr-xr-x</code> | S17 |
| ZTT04-111 | <code>drwx------</code> | S04 |
| ZTT04-112 | <code>-rwxr-xr-x</code> | S04 |
| ZTT04-R-260 | <code>recipes</code>, <code>ls -l recipes</code>, <code>ls -ld recipes</code>, <code>ls -ld</code>, <code>-ld</code> | S04 |
| ZTT04-R-260 | <code>ls</code>, <code>-l</code> | S17 |
| ZTT04-R-266 | <code>echo &#x27;Ingredients: coffee&#x27; &gt; recipes/desserts/tiramisu.txt</code>, <code>recipes</code>, <code>desserts</code>, <code>&#x27;Ingredients: coffee&#x27;</code>, <code>recipes/desserts/tiramisu.txt</code> | S04 |
| ZTT04-R-266 | <code>echo</code> | S13 |
| ZTT04-R-273 | <code>&gt;</code>, <code>ls</code> | S20 |
| ZTT04-R-273 | <code>echo</code>, <code>pwd</code> | S13 |
| ZTT04-R-279 | <code>recipes/desserts/tiramisu.txt</code>, <code>recipes</code>, <code>recipes/desserts</code> | S04 |
| ZTT04-R-279 | <code>pwd</code> | S21 |
| ZTT04-R-379 | <code>No such file or directory</code>, <code>Permission denied</code>, <code>ls -ld</code>, <code>-ld</code> | S04 |
| ZTT04-R-379 | <code>ls -l</code> | S17 |
| ZTT04-R-379 | <code>ls</code> | S12 |
| ZTT04-R-379 | <code>-l</code> | S22 |
| ZTT04-R-383 | <code>/dev/null</code> | S23 |
| ZTT04-R-383 | <code>/proc</code> | S24 |
| ZTT04-163 | <code>cd</code>, <code>cat</code>, <code>tail</code> | S11 |
| ZTT04-163 | <code>head</code> | S15 |
| ZTT04-R-389 | <code>cd</code>, <code>cat</code>, <code>tail</code>, <code>\</code>, <code>ls</code>, <code>-l</code> | S11 |
| ZTT04-R-389 | <code>head</code> | S15 |
| ZTT04-R-389 | <code>cd Documents</code>, <code>/home/you/Documents</code> | S04 |
| ZTT04-R-389 | <code>touch</code> | S25 |
| ZTT04-R-389 | <code>mkdir</code>, <code>Documents</code> | S13 |
| ZTT04-R-389 | <code>ls -l</code> | S17 |
| ZTT04-166 | <code>touch</code> | S25 |
| ZTT04-166 | <code>mkdir</code>, <code>ls</code> | S26 |
| ZTT04-166 | <code>ls -l</code>, <code>-l</code> | S17 |
| ZTT04-167 | <code>pwd</code>, <code>cd</code> | S21 |
| ZTT04-167 | <code>ls</code> | S12 |
| ZTT04-167 | <code>cd ~</code> | S04 |
| ZTT04-167 | <code>~</code> | S10 |
| ZTT04-ED3-291 | <code>ls</code>, <code>-a</code>, <code>-l</code> | S17 |
| ZTT04-ED3-291 | <code>ls -a</code>, <code>ls -l ~/.bashrc</code> | S04 |
| ZTT04-ED3-291 | <code>~/.bashrc</code> | S13 |
| ZTT04-169 | <code>cat</code>, <code>tail</code>, <code>-n</code>, <code>20</code>, <code>head</code> | S16 |
| ZTT04-169 | <code>tail -n 20</code>, <code>head -n 20</code> | S04 |
| ZTT04-170 | <code>x</code> | S19 |
| ZTT04-R-410 | <code>config</code> | S12 |
| ZTT04-R-410 | <code>ls config</code> | S04 |
| ZTT04-R-410 | <code>pwd</code> | S21 |
| ZTT04-R-410 | <code>ls</code> | S17 |
| ZTT04-ED3-314 | <code>env.txt</code>, <code>.env</code>, <code>ls -ld .env</code>, <code>-ld</code> | S04 |
| ZTT04-ED3-314 | <code>ls</code> | S17 |
| ZTT04-R-431 | <code>head -n 2</code>, <code>tail -n 2</code> | S04 |
| ZTT04-R-431 | <code>cat</code>, <code>head</code>, <code>-n</code>, <code>2</code>, <code>tail</code> | S15 |
| ZTT04-R-438 | <code>x</code>, <code>ls</code> | S17 |
| ZTT04-R-438 | <code>ls -ld</code>, <code>-ld</code> | S04 |
| ZTT04-R-350 | <code>su - ubuntu</code>, <code>ubuntu</code> | S27 |
| ZTT04-R-350 | <code>kubedojo-recipes</code> | S04 |
| ZTT04-R-350 | <code>su</code>, <code>-</code> | S28 |
| ZTT04-R-451 | <code>cd ~</code>, <code>mkdir kubedojo-recipes</code>, <code>kubedojo-recipes</code>, <code>cd kubedojo-recipes</code>, <code>ls -a</code> | S04 |
| ZTT04-R-451 | <code>cd</code>, <code>pwd</code> | S11 |
| ZTT04-R-451 | <code>~</code>, <code>ls</code> | S10 |
| ZTT04-R-451 | <code>mkdir</code>, <code>-a</code> | S26 |
| ZTT04-R-458 | <code>pwd</code>, <code>.</code> | S21 |
| ZTT04-R-458 | <code>ls -a</code> | S04 |
| ZTT04-R-458 | <code>..</code>, <code>ls</code>, <code>-a</code> | S17 |
| ZTT04-R-468 | <code>mkdir -p recipes/appetizers</code>, <code>recipes/appetizers</code>, <code>mkdir -p recipes/main-courses</code>, <code>recipes/main-courses</code>, <code>mkdir -p recipes/desserts</code>, <code>recipes/desserts</code>, <code>ls recipes</code>, <code>recipes</code> | S04 |
| ZTT04-R-468 | <code>mkdir</code>, <code>-p</code>, <code>ls</code> | S26 |
| ZTT04-R-474 | <code>recipes</code> | S04 |
| ZTT04-ED3-375 | <code>.draft-menu</code>, <code>ls -a</code> | S04 |
| ZTT04-ED3-375 | <code>ls</code>, <code>-a</code> | S17 |
| ZTT04-ED3-380 | <code>pwd</code> | S21 |
| ZTT04-ED3-380 | <code>touch .draft-menu</code>, <code>.draft-menu</code>, <code>ls -a</code>, <code>ls -l .draft-menu</code> | S04 |
| ZTT04-ED3-380 | <code>touch</code>, <code>ls</code>, <code>-a</code> | S25 |
| ZTT04-ED3-380 | <code>-l</code> | S17 |
| ZTT04-R-484 | <code>pwd</code> | S21 |
| ZTT04-R-484 | <code>touch .draft-menu</code>, <code>.draft-menu</code>, <code>ls -a</code> | S04 |
| ZTT04-R-484 | <code>touch</code>, <code>ls</code>, <code>-a</code> | S25 |
| ZTT04-ED3-388 | <code>pwd</code> | S21 |
| ZTT04-ED3-388 | <code>ls</code>, <code>-a</code>, <code>-l</code> | S17 |
| ZTT04-ED3-388 | <code>recipes</code>, <code>.draft-menu</code>, <code>ls -l .draft-menu</code> | S04 |
| ZTT04-185 | <code>touch recipes/appetizers/bruschetta.txt</code>, <code>recipes/appetizers/bruschetta.txt</code>, <code>touch recipes/main-courses/pasta-carbonara.txt</code>, <code>recipes/main-courses/pasta-carbonara.txt</code> | S04 |
| ZTT04-185 | <code>touch</code> | S25 |
| ZTT04-R-500 | <code>touch recipes/appetizers/bruschetta.txt</code>, <code>recipes/appetizers/bruschetta.txt</code>, <code>touch recipes/main-courses/pasta-carbonara.txt</code>, <code>recipes/main-courses/pasta-carbonara.txt</code>, <code>touch recipes/desserts/tiramisu.txt</code>, <code>recipes/desserts/tiramisu.txt</code> | S04 |
| ZTT04-R-500 | <code>touch</code> | S25 |
| ZTT04-128 | <code>touch recipes/desserts/tiramisu.txt</code>, <code>recipes/desserts/tiramisu.txt</code> | S04 |
| ZTT04-128 | <code>touch</code> | S25 |
| ZTT04-186 | <code>recipes/</code>, <code>/home/...</code>, <code>ls recipes</code>, <code>recipes</code> | S04 |
| ZTT04-186 | <code>ls</code> | S25 |
| ZTT04-R-515 | <code>echo &#x27;Ingredients: bread, tomatoes, basil, olive oil&#x27; &gt; recipes/appetizers/bruschetta.txt</code>, <code>&#x27;Ingredients: bread, tomatoes, basil, olive oil&#x27;</code>, <code>recipes/appetizers/bruschetta.txt</code>, <code>echo &#x27;Ingredients: pasta, eggs, pancetta, parmesan&#x27; &gt; recipes/main-courses/pasta-carbonara.txt</code>, <code>&#x27;Ingredients: pasta, eggs, pancetta, parmesan&#x27;</code>, <code>recipes/main-courses/pasta-carbonara.txt</code>, <code>echo &#x27;Ingredients: coffee, mascarpone, ladyfingers, cocoa&#x27; &gt; recipes/desserts/tiramisu.txt</code>, <code>&#x27;Ingredients: coffee, mascarpone, ladyfingers, cocoa&#x27;</code>, <code>recipes/desserts/tiramisu.txt</code> | S04 |
| ZTT04-R-515 | <code>echo</code> | S29 |
| ZTT04-130 | <code>echo &#x27;Ingredients: coffee, mascarpone, ladyfingers, cocoa&#x27; &gt; recipes/desserts/tiramisu.txt</code>, <code>&#x27;Ingredients: coffee, mascarpone, ladyfingers, cocoa&#x27;</code>, <code>recipes/desserts/tiramisu.txt</code> | S04 |
| ZTT04-130 | <code>echo</code> | S29 |
| ZTT04-R-520 | <code>&gt;</code>, <code>echo</code> | S29 |
| ZTT04-ED3-422 | <code>ls -a</code>, <code>recipe-summary.txt</code> | S04 |
| ZTT04-ED3-422 | <code>ls</code>, <code>-a</code> | S17 |
| ZTT04-R-530 | <code>ls -a</code>, <code>cat recipes/appetizers/bruschetta.txt recipes/main-courses/pasta-carbonara.txt recipes/desserts/tiramisu.txt &gt; recipe-summary.txt</code>, <code>recipes/appetizers/bruschetta.txt</code>, <code>recipes/main-courses/pasta-carbonara.txt</code>, <code>recipes/desserts/tiramisu.txt</code>, <code>recipe-summary.txt</code>, <code>cat recipe-summary.txt</code>, <code>head -n 1 recipe-summary.txt</code>, <code>tail -n 1 recipe-summary.txt</code> | S04 |
| ZTT04-R-530 | <code>ls</code>, <code>-a</code>, <code>cat</code>, <code>-n</code>, <code>1</code> | S17 |
| ZTT04-R-530 | <code>head</code>, <code>tail</code> | S15 |
| ZTT04-191 | <code>cat recipes/appetizers/bruschetta.txt recipes/main-courses/pasta-carbonara.txt recipes/desserts/tiramisu.txt &gt; recipe-summary.txt</code>, <code>recipes/appetizers/bruschetta.txt</code>, <code>recipes/main-courses/pasta-carbonara.txt</code>, <code>recipes/desserts/tiramisu.txt</code>, <code>recipe-summary.txt</code>, <code>cat recipe-summary.txt</code>, <code>head -n 1 recipe-summary.txt</code>, <code>tail -n 1 recipe-summary.txt</code> | S04 |
| ZTT04-191 | <code>cat</code>, <code>-n</code>, <code>1</code> | S20 |
| ZTT04-191 | <code>head</code>, <code>tail</code> | S15 |
| ZTT04-ED3-435 | <code>cat</code>, <code>-n</code>, <code>1</code> | S14 |
| ZTT04-ED3-435 | <code>head -n 1</code>, <code>tail -n 1</code> | S04 |
| ZTT04-ED3-435 | <code>head</code>, <code>tail</code> | S15 |
| ZTT04-R-547 | <code>ls -l recipes/appetizers/bruschetta.txt</code>, <code>recipes/appetizers/bruschetta.txt</code>, <code>ls -ld recipes</code>, <code>-ld</code>, <code>recipes</code> | S04 |
| ZTT04-R-547 | <code>ls</code>, <code>-l</code>, <code>id</code>, <code>-u</code>, <code>-n</code> | S17 |
| ZTT04-R-547 | <code>id -u -n</code>, <code>id -Gn</code>, <code>-Gn</code> | S18 |
| ZTT04-R-552 | <code>-</code>, <code>d</code> | S17 |
| ZTT04-R-562 | <code>cd recipes/desserts</code>, <code>recipes/desserts</code> | S04 |
| ZTT04-R-562 | <code>cd</code>, <code>pwd</code>, <code>cd ..</code>, <code>..</code>, <code>cd -</code>, <code>-</code> | S11 |
| ZTT04-R-570 | <code>pwd</code>, <code>cd -</code>, <code>cd</code>, <code>-</code> | S11 |
| ZTT04-R-570 | <code>recipes/desserts</code>, <code>recipes</code> | S04 |
| ZTT04-R-578 | <code>cat recipes/appetizers/bruschetta.txt</code>, <code>No such file or directory</code>, <code>recipes/appetizers/bruschetta.txt</code> | S04 |
| ZTT04-R-578 | <code>cat</code> | S14 |
| ZTT04-R-492 | <code>pwd</code> | S21 |
| ZTT04-R-492 | <code>ls</code> | S17 |
| ZTT04-ED3-493 | <code>recipes/desserts</code>, <code>recipes</code>, <code>cat ../appetizers/bruschetta.txt</code>, <code>../appetizers/bruschetta.txt</code> | S04 |
| ZTT04-ED3-493 | <code>..</code>, <code>cat</code> | S12 |
| ZTT04-R-599 | <code>cd recipes/desserts/tiramisu.txt</code>, <code>recipes/desserts/tiramisu.txt</code> | S04 |
| ZTT04-R-599 | <code>Not a directory</code> | S12 |
| ZTT04-R-599 | <code>cd</code> | S11 |
| ZTT04-R-605 | <code>ls -ld tiramisu.txt</code>, <code>-ld</code>, <code>tiramisu.txt</code> | S04 |
| ZTT04-R-605 | <code>ls</code> | S17 |
| ZTT04-R-608 | <code>desserts</code>, <code>cd recipes/desserts</code>, <code>recipes/desserts</code> | S04 |
| ZTT04-R-608 | <code>-</code> | S17 |
| ZTT04-R-608 | <code>cd</code> | S11 |
| ZTT04-R-514 | <code>cat recipes/bread.txt</code>, <code>Permission denied</code>, <code>recipes/bread.txt</code> | S04 |
| ZTT04-R-514 | <code>cat</code> | S22 |
| ZTT04-R-624 | <code>ls -ld</code>, <code>-ld</code> | S04 |
| ZTT04-R-624 | <code>x</code>, <code>ls</code> | S30 |
| ZTT04-R-634 | <code>tail -n 1 ../../recipe-summary.txt</code>, <code>../../recipe-summary.txt</code>, <code>cd ~</code> | S04 |
| ZTT04-R-634 | <code>tail</code>, <code>-n</code>, <code>1</code> | S16 |
| ZTT04-R-634 | <code>cd</code>, <code>pwd</code> | S11 |
| ZTT04-R-634 | <code>~</code> | S10 |
| ZTT04-R-93 | <code>cd ~</code> | S04 |
| ZTT04-R-93 | <code>cd</code>, <code>pwd</code> | S11 |
| ZTT04-R-93 | <code>~</code> | S10 |
| ZTT04-ED3-537 | <code>..</code> | S12 |
| ZTT04-ED3-537 | <code>recipes</code> | S04 |
| ZTT04-R-558 | <code>kubedojo-first-commands</code> | S02 |

| Candidate | Source |
| --- | --- |
| S01 | `src/content/docs/prerequisites/zero-to-terminal/module-0.2-what-is-a-terminal.md` at `f2f3c2fa1f3edf48891f51d223aea3da28f7adf0` |
| S02 | `src/content/docs/prerequisites/zero-to-terminal/module-0.3-first-commands.md` at `f18a0239ef4aaf98c454444369d996bafaa5884d` |
| S03 | `src/content/docs/prerequisites/zero-to-terminal/module-0.4-files-and-directories.md` at `0dd82f111f919dce8aa1172af1728acc48ca2224` |
| S04 | `docs/content-upgrade/reviews/2026-12-05-zero-to-terminal-module-0.4-example-observations.md` at `7e427c5c8c70c0cb51db35a2a0ee56355ebca05d` |
| S05 | [Retained upstream capture](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap03.html) |
| S06 | [Retained upstream capture](https://man7.org/linux/man-pages/man7/hier.7.html) |
| S07 | [Retained upstream capture](https://developer.apple.com/library/archive/documentation/FileManagement/Conceptual/FileSystemProgrammingGuide/FileSystemOverview/FileSystemOverview.html) |
| S08 | [Retained upstream capture](https://kubernetes.io/docs/reference/setup-tools/kubeadm/implementation-details/) |
| S09 | [Retained upstream capture](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_config/) |
| S10 | [Retained upstream capture](https://www.gnu.org/software/bash/manual/html_node/Tilde-Expansion.html) |
| S11 | [Retained upstream capture](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/cd.html) |
| S12 | [Retained upstream capture](https://man7.org/linux/man-pages/man7/path_resolution.7.html) |
| S13 | [Retained upstream capture](https://man7.org/linux/man-pages/man1/bash.1.html) |
| S14 | [Retained upstream capture](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/cat.html) |
| S15 | [Retained upstream capture](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/head.html) |
| S16 | [Retained upstream capture](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/tail.html) |
| S17 | [Retained upstream capture](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/ls.html) |
| S18 | [Retained upstream capture](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/id.html) |
| S19 | [Retained upstream capture](https://man7.org/linux/man-pages/man7/inode.7.html) |
| S20 | [Retained upstream capture](https://www.gnu.org/software/bash/manual/html_node/Redirections.html) |
| S21 | [Retained upstream capture](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/pwd.html) |
| S22 | [Retained upstream capture](https://man7.org/linux/man-pages/man2/open.2.html) |
| S23 | [Retained upstream capture](https://man7.org/linux/man-pages/man4/null.4.html) |
| S24 | [Retained upstream capture](https://man7.org/linux/man-pages/man5/proc.5.html) |
| S25 | [Retained upstream capture](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/touch.html) |
| S26 | [Retained upstream capture](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/mkdir.html) |
| S27 | `src/content/docs/prerequisites/zero-to-terminal/module-0.5-editing-files.md` at `332bab4baba8dd1f046508ed933f7a0a93a509b0` |
| S28 | [Retained upstream capture](https://man7.org/linux/man-pages/man1/su.1.html) |
| S29 | [Retained upstream capture](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/echo.html) |
| S30 | [Retained upstream capture](https://man7.org/linux/man-pages/man1/id.1.html) |
