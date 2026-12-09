# Git Deep Dive 9 source verification round 1

Claude Opus 5.5 returned 177 supported, 61 unsupported, and 0 contradicted claims. The whole-page census found 9 material omissions. The verifier judged 26 rows as lesson advice. Premise judgments were 59 supported, 1 unsupported, and 0 contradicted. The source receipt builder exited 1 with `material_omissions` and `retryable: false`. The first omission is O01 (lines 59–65), and GDD9-010 is the first unsupported claim in the verdict set. [Combined verdicts](2026-12-08-git-deep-dive-module-9-round1-source-verdicts.json)

## Frozen inputs

Preparation [PR #4540](https://github.com/kube-dojo/kube-dojo.github.io/pull/4540) landed the English lesson at `e2784241a3257b2d5d6315298dd1786b1338ee7d`. The page blob is `f5af40a6a8ab511f5e316b9869b567974b0902e7` and the page SHA-256 is `e08ef965b91888ba145d67f9c721d0cf5e24af4fb015526185b40e71a9f10c5f`. The canonical seed SHA-256 is `0971c0ce57de008622ef638b9a8b058a6f4d483b2dd4adef5d9363d747bd737b`. It contains 238 claims, including 26 authored as advice, and 23 candidate sources. Grok 4.7 (xAI) wrote the page and seed. [Canonical seed](../../citation-seeds/prerequisites-git-deep-dive-module-9-hooks-rerere.json)

The preparation archive SHA-256 is `f31c9c140b66550ce349f08ede222111c22db4805d3d433d3ca17fd029dc5ef5`. The manifest checksum and all 56 payload entries verified. Main's packet builder reproduced SHA-256 `9d0f62535d93f44693a72d9df71b183491fe042d60f74ff01c009f825ec11bf3` byte for byte. All 18 upstream captures replayed against the seed. Git supplied the five internal source snapshots. The 20 packets used one unpublished Git head, `f3765769109c4a436b06bb9f4b712001a294f842`. Batch 1 carried its 12 selected claims plus the other 226 census entries and the complete lesson. The module verifier passed its command-output arithmetic check. [Source receipt procedure](../source-receipt-procedure.md)

## Independent editorial and lab evidence

Gemini 4 Neon High approved 26 of 26 guidance claims on these exact page bytes. The lesson scored 34/40 and the lab scored 21/25. The guidance editorial SHA-256 is `d4d30f3224b53620bb77ae3babd94a5b7567054279dca36e0b0751712db2fdf1`. [Final editorial](2026-12-08-git-deep-dive-module-9-final-editorial.md) · [Guidance editorial](2026-12-08-git-deep-dive-module-9-guidance-editorial.json)

The main-push lab job passed 9 required blocks and 130 statements. Its summary binds page SHA-256 `e08ef965b91888ba145d67f9c721d0cf5e24af4fb015526185b40e71a9f10c5f` and proof SHA-256 `ce2cbf4228c49215884661cf9c29b2ba95465fedc0cbcb3e17a7704cee9d39cc`. The frozen seed has zero `lab_run` sources. [Main lab job](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48182346685/job/147894657326)

## Validated batches

All accepted batches used the Claude Opus 5.5 model (Anthropic, Claude Code), high effort and read-only access. The runner validated the dispatcher attestation and pin, packet bindings, assigned IDs, and exact single-line quotations against the designated snapshots, including citations on negative judgments.

| Batch | Task | Run nonce | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | `turn-kd-38-gdd9r1-b01a` | `b19cc14257f6434cb19ba10f380972ae` | 11 | 1 | 0 | 9 |
| 2 | `turn-kd-38-gdd9r1-b02a` | `cad9d6ff0e05408893ad4b218e916079` | 12 | 0 | 0 | 0 |
| 3 | `turn-kd-38-gdd9r1-b03a` | `374253d8b8d04bfe943adbefb1e92f16` | 5 | 7 | 0 | 0 |
| 4 | `turn-kd-38-gdd9r1-b04a` | `0488c56af40c4f38b1f3b0061921f729` | 11 | 1 | 0 | 0 |
| 5 | `turn-kd-38-gdd9r1-b05a` | `774f973afa3b438d8130be3de03ebb04` | 8 | 4 | 0 | 0 |
| 6 | `turn-kd-38-gdd9r1-b06a` | `e551f84ca8514c099ced48c7554b5173` | 10 | 2 | 0 | 0 |
| 7 | `turn-kd-38-gdd9r1-b07a` | `96627e3bf35c4db698e15fe4f2fd3b2a` | 12 | 0 | 0 | 0 |
| 8 | `turn-kd-38-gdd9r1-b08a` | `e3e112c64c4b41e39d9dc7d13792da5d` | 12 | 0 | 0 | 0 |
| 9 | `turn-kd-38-gdd9r1-b09a` | `19bea44d0cf74da4b74659fad5c9b1db` | 12 | 0 | 0 | 0 |
| 10 | `turn-kd-38-gdd9r1-b10b` | `10ac2318462549c3967c2b2266a2b861` | 11 | 1 | 0 | 0 |
| 11 | `turn-kd-38-gdd9r1-b11b` | `cd85269a8a5944d2a864f1529972bc2e` | 8 | 4 | 0 | 0 |
| 12 | `turn-kd-38-gdd9r1-b12b` | `f0d9642f10784223b828d10f51778aca` | 3 | 9 | 0 | 0 |
| 13 | `turn-kd-38-gdd9r1-b13a` | `3cbb126590674ac7805bfb7fb0ee4c72` | 7 | 5 | 0 | 0 |
| 14 | `turn-kd-38-gdd9r1-b14a` | `44364855f88a44c48b6020e9d2601dbe` | 10 | 2 | 0 | 0 |
| 15 | `turn-kd-38-gdd9r1-b15a` | `1aa72f3406014f48a4abb6abffb36988` | 6 | 6 | 0 | 0 |
| 16 | `turn-kd-38-gdd9r1-b16a` | `7561fc3907384c57adee9ef059281043` | 7 | 5 | 0 | 0 |
| 17 | `turn-kd-38-gdd9r1-b17a` | `24895de8a6b74155a9cca98acf588e58` | 4 | 8 | 0 | 0 |
| 18 | `turn-kd-38-gdd9r1-b18a` | `cb5c22787d88463aa4aac25f8caa4165` | 7 | 5 | 0 | 0 |
| 19 | `turn-kd-38-gdd9r1-b19a` | `da32c97706514a40b000c17b94ac8c73` | 11 | 1 | 0 | 0 |
| 20 | `turn-kd-38-gdd9r1-b20a` | `4bf000b839754b7b985e92a80e124dfc` | 10 | 0 | 0 | 0 |

The combined verdicts SHA-256 is `34c1c4f06fa454af31b36722e402eb3aebf19097d61429e31025ed06ab9a500a`.

### Rejected attempts and verdict changes

- `b10a`: admission returned `MODEL_HEADROOM_USAGE_UNKNOWN` before the verifier launched. The next attempt, `b10b`, validated.
- `b11a`: the launcher incorrectly switched routes after a refusal caused by missing usage telemetry. The runner cancelled the attempt and excluded it from the verdict set. The launcher now requires an explicit quota refusal before a fallback. The replacement, `b11b`, validated on the required route.
- `b12a`: the receipt validator rejected premise I3 of GDD9-110 with `guidance_premise_evidence` because its supporting citation was the reviewed lesson. The original reply was retained. The replacement, `b12b`, validated.

Three claims changed from supported in the rejected reply to unsupported in the replacement. Gemini 4 Neon High (Google, AGY) independently adjudicated one claim per blind packet. All three adjudications agreed with the replacement.

- `GDD9-108` returned `UNSUPPORTED` in `turn-kd-38-gdd9r1-f108` with nonce `91698353b0534753ba93a8c13c158298`.
- `GDD9-112` returned `UNSUPPORTED` in `turn-kd-38-gdd9r1-f112` with nonce `250510de90364d4e9c86f29b8c9ca3c4`.
- `GDD9-118` returned `UNSUPPORTED` in `turn-kd-38-gdd9r1-f118` with nonce `0f248bbcc6bc4b6984665a7284215ea7`.

A local check initially applied the guidance-premise citation rule to factual claims in `b03a` and `b04a`. The original sealed replies passed when the runner replayed them with the canonical rule. A wait client exceeded its timeout while collecting `b05a`. The runner resumed the wait with the same nonce.

## Finding classes

| Class | Meaning | Claims, premises or omissions | Smallest fix |
| --- | --- | --- | --- |
| Technical statements missing from the seed | The hook-order diagram and pre-push record layout make material claims that the inventory omits. | `O01`, `O02` | Add exact claim spans and cite the hook-order and input-format sections. |
| Factual premises missing from advice rows | Advice about staged content, hook execution and outcomes, stdin, and template initialization relies on facts outside the declared premises. | `O03`, `O04`, `O05`, `O06`, `O07`, `O08`, `O09` | Add the missing premises under the existing advice IDs and attach their exact candidates. |
| Lesson scope and attribution | Claims about the lesson's source split and the exercise's use of client-side pushing require evidence from the lesson. The attribution also overstates the use of the Git manual and the placement of advice labels. | `GDD9-010`, `GDD9-038`, `GDD9-102`, `GDD9-180` | Describe the actual sources and advice labels. Cite the committed lesson for statements about its content. |
| Command behavior missing from the candidate set | The cited excerpts omit the particular option, hook contract, or command behavior the claim invokes. | `GDD9-025`, `GDD9-027`, `GDD9-055`, `GDD9-057`, `GDD9-093`, `GDD9-101`, `GDD9-117`, `GDD9-125`, `GDD9-139`, `GDD9-143`, `GDD9-161`, `GDD9-164`, `GDD9-166`, `GDD9-186`, `GDD9-192` | Attach the relevant Git manual or implementation excerpt for each clause. Source shell utility details separately. |
| Exercise hook behavior and specification | The hook manual describes the hook interface. The exercise code governs which input the hook reads and which types, separators, and markers it accepts. The Conventional Commits specification governs the comparison. | `GDD9-029`, `GDD9-030`, `GDD9-032`, `GDD9-033`, `GDD9-107`, `GDD9-113`, `GDD9-115`, `GDD9-118`, `GDD9-144`, `GDD9-151`, `GDD9-152`, `GDD9-190` | Attach the committed hook code and the relevant specification excerpt to the rows that need them. |
| Nonfactual inventory entries | Disclosure labels, study instructions, and task goals make no factual assertion. | `GDD9-047`, `GDD9-111`, `GDD9-116`, `GDD9-120`, `GDD9-129`, `GDD9-138`, `GDD9-147`, `GDD9-150`, `GDD9-160`, `GDD9-169`, `GDD9-173`, `GDD9-175`, `GDD9-178`, `GDD9-183` | Remove the nonfactual rows from the inventory. |
| Rerere output scope and punctuation | The page presents the selected messages as the implementation's output without bounding the list, and one advice premise cites manuals that omit the relevant punctuation. | `GDD9-056`, `GDD9-G04`, `GDD9-G04.I1` | Limit the list to messages the lesson discusses, and attach the implementation lines that establish their punctuation. |
| Exercise observation without a bound run | The page states a specific exercise result. The manuals establish general semantics and the frozen seed contains no run-scoped observation. | `GDD9-065`, `GDD9-159` | Bind an eligible exact main-push lab statement or phrase the clause as an expectation to check. |
| Whole-blob search and pipeline status | The page treats whole-input consumption and hook rejection as established on the wide-file exercise path. The captured Git documents describe the index and Git commands. They do not establish the shell utility behavior and pipeline status on that path. | `GDD9-026`, `GDD9-119`, `GDD9-121`, `GDD9-187` | Source the exact shell and search behavior and narrow the diagnosis. Bind a hosted observation for any remaining exact exercise result. |
| Rebase diagnostic scope | The hint and solution assign a specific cause to a refused rebase continuation. The candidates direct learners to stage resolved paths before continuing and leave the exclusive diagnosis unestablished. | `GDD9-171`, `GDD9-172` | Say to inspect unmerged paths as one cause and attach the relevant rebase behavior for any remaining assertion. |
| Global configuration write destination | The captured documentation describes which global files Git reads. The lesson relies on where a global write goes when GIT_CONFIG_GLOBAL is set. One row also promises the output layout of rev-parse. | `GDD9-096`, `GDD9-099` | Attach evidence for the write path and output format, or narrow each statement to the behavior its candidates establish. |
| Alias example and attribution | The exercise uses an alias that the text says does not shadow a command, attributes an equivalence more broadly than the manual states, and connects those statements to the lab's accepted subject line. | `GDD9-108`, `GDD9-112` | Scope the alias example to the exercise. Cite the command inventory, exact alias rule, and lesson code or subject-line evidence each clause requires. |
| Cleanup steps outside the Git sources | The cleanup guidance invokes shell working-directory and removal behavior and refers to the exercise's temporary-directory setup. | `GDD9-176`, `GDD9-177` | Cite the setup or describe the cleanup as a learner instruction. Capture a shell source for any retained behavior claim. |

## Verifier findings

Every rationale below is the verifier's text, copied verbatim.

### GDD9-010, UNSUPPORTED

Lesson scope and attribution. Page line 28.

> The githooks capture is one Git manual and says nothing about this page's structure. The sentence is also broader than the page: facts come from Conventional Commits 1.0.0 and rerere.c source, plus an observation about 'the Git that runs the exercise', and the pattern paragraphs at lines 249-257 recommend choices without starting with Lesson advice.

### GDD9-025, UNSUPPORTED

Command behavior missing from the candidate set. Page line 77.

> diff-options supports A/C/M meanings, D exclusion and -z with --name-only. No candidate shows that `--cached` lists staged (index versus HEAD) paths, and no exercise candidate is attached for that part.

### GDD9-026, UNSUPPORTED

Whole-blob search and pipeline status. Page line 79.

> revisions supports the :path index-blob and stage 0 statements. No candidate covers `git show` printing a blob or grep -F reading the whole input; GNU grep may stop at the first match when output is /dev/null, so the whole-blob claim needs a grep source.

### GDD9-027, UNSUPPORTED

Command behavior missing from the candidate set. Page line 105.

> The exercise code shows the shell settings and stderr messages, but the only Git candidate, git-commit, merely lists the hooks it can run. It does not say a non-zero pre-commit exit aborts the commit; githooks was not captured for this claim.

### GDD9-029, UNSUPPORTED

Exercise hook behavior and specification. Page line 113.

> githooks supports that commit-msg receives the message file path. The hook's first-line behaviour and the comparison with the specification need the exercise code and Conventional Commits, neither captured for this claim.

### GDD9-030, UNSUPPORTED

Exercise hook behavior and specification. Page line 115.

> The specification supports the type list's makeup: fix, feat and the eight commitlint types. That the exercise pattern accepts exactly those types is exercise behaviour, and no exercise candidate is attached for this claim.

### GDD9-032, UNSUPPORTED

Exercise hook behavior and specification. Page line 117.

> The only candidate, githooks, describes commit-msg in general and says nothing about an optional `!`. No exercise or Conventional Commits candidate is attached for this claim.

### GDD9-033, UNSUPPORTED

Exercise hook behavior and specification. Page line 118.

> The only candidate, githooks, describes commit-msg in general. It does not show that the exercise pattern needs a colon, a space and a description. No exercise or Conventional Commits candidate is attached.

### GDD9-038, UNSUPPORTED

Lesson scope and attribution. Page line 149.

> Both sentences describe the lesson's own exercise and paragraph. The only candidate, git-push.adoc, documents the pre-push toggle and cannot show the exercise contains no push; no page or githooks candidate was captured for this claim.

### GDD9-047, UNSUPPORTED

Nonfactual inventory entries. Page line 172.

> This is a disclosure-widget label with no factual assertion. Its only candidate, githooks(5), concerns hooks and says nothing about it. The row should leave the census rather than be sourced.

### GDD9-055, UNSUPPORTED

Command behavior missing from the candidate set. Page line 189.

> The only captured candidate is githooks(5), which covers hook programs and never mentions rerere or forget. The git-rerere manual is not a candidate for this claim, so the claim has no supporting evidence.

### GDD9-056, UNSUPPORTED

Rerere output scope and punctuation. Page line 191.

> All five strings and their punctuation match rerere.c. But the sentence presents them as the lines rerere.c prints. rerere.c also prints a Staged line when autoupdate is set (and error lines), so the claim needs a scope such as 'the lines this exercise sees'.

### GDD9-G04, UNSUPPORTED

Rerere output scope and punctuation. Page line 193.

> The label is valid lesson advice. P1, P2 and I2 are supported by the rerere manual and config entry. I1 (punctuation distinguishes rerere messages) needs rerere.c, which is not a candidate for this claim, so it remains unresolved and blocks acceptance.

### GDD9-G04.I1, UNSUPPORTED

Rerere output scope and punctuation. Page line 193. Premise: rerere's printed messages differ in trailing punctuation, so the exact punctuation identifies which message appeared.

> Neither candidate (git-rerere.adoc, config/rerere.adoc) lists rerere's output strings. The closest manual text shows only conflict markers, not message punctuation; rerere.c would be needed as a candidate.

### GDD9-057, UNSUPPORTED

Command behavior missing from the candidate set. Page line 197.

> The only candidate, githooks(5), describes $GIT_DIR/hooks, core.hooksPath and git init template copying, and names git-hook only under SEE ALSO. It does not establish a fourth mechanism or the count of four; configured hooks are documented only in git-hook(1), not captured for this claim.

### GDD9-065, UNSUPPORTED

Exercise observation without a bound run. Page line 216.

> The config shape and the Question 6 order match git-hook(1). The claim that `git hook run` did not execute a configured command is an observed result with no captured receipt or version, and the page cannot be its own evidence. The manual says `run` runs configured hooks.

### GDD9-093, UNSUPPORTED

Command behavior missing from the candidate set. Page line 326.

> The question presupposes a configured hook command that runs before the hookdir script. Its candidates (githooks, git-config, git) only describe the hooks directory and core.hooksPath; none covers hook.<name> configuration or git hook run order. git-hook.adoc, which states it, is not a candidate for this claim.

### GDD9-096, UNSUPPORTED

Global configuration write destination. Page line 336.

> Captured docs say GIT_CONFIG_GLOBAL replaces reading of $HOME/.gitconfig, while --global is documented as writing ~/.gitconfig. No candidate says --global writes go to GIT_CONFIG_GLOBAL, so the final sentence lacks support; the --local-env-vars one-name-per-line format is also uncaptured.

### GDD9-099, UNSUPPORTED

Global configuration write destination. Page line 345.

> First sentence is supported: --global writes the global file. Candidates describe GIT_CONFIG_GLOBAL only as replacing which files are read; none states that --global writes are redirected to it, so 'that write does not touch the home directory' is unsupported.

### GDD9-101, UNSUPPORTED

Command behavior missing from the candidate set. Page line 352.

> First two sentences are supported. The conclusion that templates must be executable before git init requires that copying preserves the template file mode; no candidate states mode preservation, so that premise is unsourced.

### GDD9-102, UNSUPPORTED

Lesson scope and attribution. Page line 356.

> Page-internal completeness assertion about the code block. The only candidate covers hook working directory, not whether the block checks every part of the goal; no page-object candidate was supplied for it.

### GDD9-107, UNSUPPORTED

Exercise hook behavior and specification. Page line 453.

> Not labelled Lesson advice, so factual. The heading presupposes the exercise commit-msg hook accepts the Task 1 first line. That depends on the exercise regex; git-commit.adoc only defines the title, and the lesson blob is not a candidate for this claim.

### GDD9-108, UNSUPPORTED

Alias example and attribution. Page line 455.

> The manual states the hiding rule, and CC gives the general shape, but no candidate shows `st` is not an existing Git command. The exercise's named type list is internal, and the lesson blob is not a candidate for this claim.

### GDD9-111, UNSUPPORTED

Nonfactual inventory entries. Page line 466.

> An exercise directive without the page's Lesson advice label, so classed factual. It makes no claim about Git, and the only candidate, githooks, does not address study order. No captured source supports it.

### GDD9-112, UNSUPPORTED

Alias example and attribution. Page line 481.

> The manual states equivalence only for `last`; `st = status` appears only as a config example, so the attribution overstates it. git-config supports the get output and the blob the hook message, but no candidate gives the commit-subject semantics; git-commit.adoc is not listed for this claim.

### GDD9-113, UNSUPPORTED

Exercise hook behavior and specification. Page line 485.

> revisions.adoc only defines index-blob naming. The claim's substance, that the exercise hook aborts commits for its token and 1048576-byte cap, needs githooks and the exercise hook. Neither githooks nor the lesson blob is a candidate for this claim.

### GDD9-115, UNSUPPORTED

Exercise hook behavior and specification. Page line 490.

> githooks supports the first sentence. The second sentence describes the exercise hook's messages, naming the path and byte count. Only the lesson blob shows those messages, and it is not a candidate for this claim; git-commit and revisions do not cover them.

### GDD9-116, UNSUPPORTED

Nonfactual inventory entries. Page line 495.

> An exercise directive heading without the Lesson advice label. githooks covers aborting, not leaving the repository clean. No candidate supports the cleanup expectation or that a later task depends on it.

### GDD9-117, UNSUPPORTED

Command behavior missing from the candidate set. Page line 497.

> The only candidate, revisions.adoc, names index blobs. It does not establish that an aborted commit creates no commit, which keeps the clean manifest last. It also does not show how to unstage or remove the file. The githooks abort text is not a candidate here.

### GDD9-118, UNSUPPORTED

Exercise hook behavior and specification. Page line 502.

> The heading presupposes the exercise's token search and 1048576-byte cap. Those exist only in the exercise hook, which githooks does not describe. The lesson blob is not a candidate for this claim.

### GDD9-119, UNSUPPORTED

Whole-blob search and pipeline status. Page line 504.

> Factual exercise diagnosis. The only candidate, revisions.adoc, names the stage 0 index blob that git show reads; it says nothing about commit abortion, grep reading the whole blob, pipefail or why an under-cap token file would be accepted. No captured source supports the conditional diagnosis.

### GDD9-120, UNSUPPORTED

Nonfactual inventory entries. Page line 508.

> Unlabelled learner instruction with no factual assertion and no advice label, so it cannot be author guidance. The githooks candidate concerns hook behavior and has no bearing on writing commands before opening a solution; nothing in it supports this sentence.

### GDD9-121, UNSUPPORTED

Whole-blob search and pipeline status. Page line 547.

> Internal outcome claim. The page hook prints these messages and dd creates 2097152 bytes, but the wide.sh result depends on grep reading the whole piped blob under pipefail with output to /dev/null. No captured source establishes that grep behavior, and GNU grep may stop at the first match there, so git show can fail and the check be skipped.

### GDD9-125, UNSUPPORTED

Command behavior missing from the candidate set. Page line 561.

> Its implied premise is that the new commit can be dropped. The only candidate, githooks, covers hook invocation and bypass, not resetting or removing commits. git-reset was not captured for this claim, so no candidate supports it.

### GDD9-129, UNSUPPORTED

Nonfactual inventory entries. Page line 574.

> Unlabelled learner instruction with no factual assertion and no advice label, so it cannot be author guidance. The githooks candidate does not address when to read a solution, so nothing supports this sentence.

### GDD9-138, UNSUPPORTED

Nonfactual inventory entries. Page line 615.

> This is a learner instruction with no factual assertion and no advice label. The only candidate, githooks, describes hooks and says nothing about study order. No source can support it; reclassify it as a non-claim rather than seeking evidence.

### GDD9-139, UNSUPPORTED

Command behavior missing from the candidate set. Page line 638.

> Most of the line is supported: a non-executable hook is ignored, a renamed file is not the hook, and both feat: messages match the exercise pattern (line 415). But no candidate supports the claim that chmod +x restores the executable bit. A chmod (POSIX) source is needed.

### GDD9-143, UNSUPPORTED

Command behavior missing from the candidate set. Page line 652.

> The heading implies an --allow-empty commit records no new blob. The only candidate, revisions, defines how ':path' names an index blob; it says nothing about what an empty commit records. git-commit's --allow-empty text (same tree as parent) was not captured for this claim.

### GDD9-144, UNSUPPORTED

Exercise hook behavior and specification. Page line 654.

> Sentence 1 is supported: git commit invokes pre-commit before obtaining the message, and --allow-empty only bypasses the same-tree safety, not hooks. Sentence 2 describes the exercise script's first-line extraction; githooks only says commit-msg may inspect the message file, and no lesson-internal candidate was captured for this claim.

### GDD9-147, UNSUPPORTED

Nonfactual inventory entries. Page line 665.

> This is a study instruction with no factual assertion about Git, and it is not labelled Lesson advice. The only candidate, githooks, does not address it. It needs a waiver or removal from the claim set rather than a source.

### GDD9-150, UNSUPPORTED

Nonfactual inventory entries. Page line 688.

> A disclosure label with no factual assertion and no advice label. The githooks candidate does not address it, so no source can support it; it needs a waiver or removal from the claim set.

### GDD9-151, UNSUPPORTED

Exercise hook behavior and specification. Page line 690.

> revisions supports that ':path' names the stage 0 index blob, which an unstaged edit is not. That this pre-commit reads blobs via git show ":$file" for cached ACM paths is the exercise script's behavior; githooks says nothing about what pre-commit reads, and no lesson-internal candidate was captured, so the outcome is unbacked.

### GDD9-152, UNSUPPORTED

Exercise hook behavior and specification. Page line 694.

> Most items are supported: core.hooksPath=/dev/null disables all hooks per command, another hooksPath directory is searched instead, and post-commit cannot affect the commit. The first item, that an unstaged token does not abort, depends on the exercise hook reading the index; neither githooks nor core.adoc states that, and no internal candidate was captured.

### GDD9-159, UNSUPPORTED

Exercise observation without a bound run. Page line 717.

> An observed outcome on an unidentified Git; no captured run evidence exists and the lesson cannot attest it. The 2.56.1 git-hook manual says run executes configured hooks (with hook.<name>.event also required), so the observation is neither shown nor explained.

### GDD9-160, UNSUPPORTED

Nonfactual inventory entries. Page line 719.

> A learner instruction with no Git fact. The only candidate, githooks, describes hook behaviour and says nothing about this exercise practice; it should be removed from the factual census or reclassified, not cited.

### GDD9-161, UNSUPPORTED

Command behavior missing from the candidate set. Page line 763.

> core.hooksPath and the hook script support several meanings, but no candidate documents git checkout restoring a path from the index or rev-parse --show-toplevel; revisions covers only :path syntax. The printf checks also run unconditionally after each commit.

### GDD9-164, UNSUPPORTED

Command behavior missing from the candidate set. Page line 772.

> The heading asserts that replay does not stage. The only bound candidate is githooks, which covers hooks, not rerere or the index after replay. The rerere manual was not bound to this claim.

### GDD9-166, UNSUPPORTED

Command behavior missing from the candidate set. Page line 779.

> The heading implies rerere forget has applicability conditions. The only bound candidate is githooks, which does not mention rerere forget; the rerere manual's forget scope was not bound to this claim.

### GDD9-169, UNSUPPORTED

Nonfactual inventory entries. Page line 788.

> A details label making no Git assertion. Its only candidate, githooks, describes hooks and says nothing about this rerere prediction or page structure, so no captured candidate supports it. Drop it as a non-claim or reseed with an appropriate candidate.

### GDD9-171, UNSUPPORTED

Rebase diagnostic scope. Page line 795.

> A hint label. It implies git rebase --continue can refuse to finish, but its only candidate, githooks, does not address rebase or rerere, so no captured candidate supports it. Drop it as a non-claim or reseed with git-rebase.

### GDD9-172, UNSUPPORTED

Rebase diagnostic scope. Page line 797.

> The steps are supported: U selects unmerged paths, forget targets current conflicts, git-rebase says add then continue. But no candidate states that --continue refuses while a path is unmerged, or that a refusal means this path is still unmerged; git-rebase only says to continue after resolving conflicts. The final diagnostic sentence is an unsupported inference.

### GDD9-173, UNSUPPORTED

Nonfactual inventory entries. Page line 801.

> A study instruction, not labelled Lesson advice, with no Git assertion. Its only candidate, githooks, says nothing about it, so no captured candidate supports it. Drop it as a non-claim.

### GDD9-175, UNSUPPORTED

Nonfactual inventory entries. Page line 855.

> A task goal about shell location and directory removal, with no Git assertion. Its only candidate, githooks, does not address it, and no page candidate was supplied. No captured candidate supports it.

### GDD9-176, UNSUPPORTED

Cleanup steps outside the Git sources. Page line 858.

> A hint label implying the shell must leave the directory before removal. That is shell behaviour, not hook behaviour. Its only candidate, githooks, does not address it, so no captured candidate supports it.

### GDD9-177, UNSUPPORTED

Cleanup steps outside the Git sources. Page line 860.

> Page line 365 does use mktemp -d, but the page was not supplied as a candidate. The removal advice is shell behaviour outside githooks, which is the only candidate. No captured candidate supports either sentence. Reseed with the page blob, or drop the claim.

### GDD9-178, UNSUPPORTED

Nonfactual inventory entries. Page line 865.

> A hint label making no Git assertion. Its only candidate, githooks, does not address the cleanup outcome, so no captured candidate supports it. Drop it as a non-claim or reseed with an appropriate candidate.

### GDD9-180, UNSUPPORTED

Lesson scope and attribution. Page line 871.

> This is a page-internal statement about the Task 8 block. Its only candidate, githooks, describes hooks and says nothing about the exercise's cleanup check. The seed does not bind the page blob for this claim.

### GDD9-183, UNSUPPORTED

Nonfactual inventory entries. Page line 889.

> This is a disclosure heading, not a factual assertion. Its only candidate, githooks, does not address it. The fix is a seed change that drops or rebinds it, not a page change.

### GDD9-186, UNSUPPORTED

Command behavior missing from the candidate set. Page line 897.

> git.adoc supports the lab-file global config. For 'check: hooks executable', git init must copy the template hooks with their executable bit kept. No candidate states that, and git-init is not among this claim's candidates. githooks only says non-executable hooks are ignored.

### GDD9-187, UNSUPPORTED

Whole-blob search and pipeline status. Page line 898.

> The candidates show that a non-zero pre-commit aborts the commit and that --no-verify bypasses it. They do not show the hook detecting each staged blob, which rests on git diff --cached and git show. The wide-file abort is also uncertain (not run): GNU grep may stop at the first match into /dev/null, and under pipefail git show's SIGPIPE could hide the match.

### GDD9-190, UNSUPPORTED

Exercise hook behavior and specification. Page line 901.

> core.adoc and githooks support the /dev/null, central-directory and post-commit parts. The unstaged-token outcome depends on the hook reading only the index through git diff --cached and git show, and no candidate for this claim documents that. githooks pre-commit says nothing about the index.

### GDD9-192, UNSUPPORTED

Command behavior missing from the candidate set. Page line 903.

> Candidates support that rebase stops on conflict and that --diff-filter=U selects unmerged paths, but none describes rerere replaying the recorded '2.0-beta' resolution into the worktree without staging it. git-rebase only includes rerere-options.adoc, whose text was not captured; git-rerere and rerere.* config are not candidates for this claim.

### O01, MATERIAL OMISSION

Technical statements missing from the seed. Whole-page omission census.

> lines 59-65: the Mermaid diagram asserts the git commit hook order pre-commit, prepare-commit-msg, commit-msg, commit object, post-commit; no seed claim covers it, and GDD9-021 (line 67) does not state that commit-msg runs after prepare-commit-msg.

### O02, MATERIAL OMISSION

Technical statements missing from the seed. Whole-page omission census.

> line 144: the pre-push standard-input line format <local-ref> SP <local-object-name> SP <remote-ref> SP <remote-object-name> LF has no seed claim; GDD9-036 (line 141) ends at 'one line of the form:'.

### O03, MATERIAL OMISSION

Factual premises missing from advice rows. Whole-page omission census.

> line 107 (GDD9-G02): factual premise 'A path can differ between the working tree and the index' is not declared.

### O04, MATERIAL OMISSION

Factual premises missing from advice rows. Whole-page omission census.

> line 231 (GDD9-G05): factual premise behind the trust warning, that Git runs the executable hook files it finds in the configured or copied hooks directory, is not declared.

### O05, MATERIAL OMISSION

Factual premises missing from advice rows. Whole-page omission census.

> line 243 (GDD9-G07): premise that post-receive cannot affect the outcome of git receive-pack is not declared; P3 covers post-commit only.

### O06, MATERIAL OMISSION

Factual premises missing from advice rows. Whole-page omission census.

> line 265 (GDD9-G10): premise that pre-commit runs before a commit exists ('before a commit exists' in the You want column) is not declared; P1 covers parameters and --no-verify only.

### O07, MATERIAL OMISSION

Factual premises missing from advice rows. Whole-page omission census.

> line 268 (GDD9-G13): factual assertion 'Input lines are on standard input' for pre-push is not a declared premise.

### O08, MATERIAL OMISSION

Factual premises missing from advice rows. Whole-page omission census.

> line 272 (GDD9-G17): factual assertion that rerunning git init 'does not overwrite things that are already there' is not a declared premise.

### O09, MATERIAL OMISSION

Factual premises missing from advice rows. Whole-page omission census.

> line 288 (GDD9-G22): premise that pre-commit and commit-msg reject the commit with a non-zero exit, which the advice relies on, is not declared.

## Deployed smoke

The active Pages deployment at `e2784241a3257b2d5d6315298dd1786b1338ee7d` served the frozen lesson with HTTP 200 at `2026-12-08T23:13:15.081651+00:00`. All 5 expected strings were present. The smoke record SHA-256 is `39c358538cc595f632b373b11f144eed5266ad17cbdca126799ae9b561371daf`. [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/48182346183) · [Deployed smoke](2026-12-08-git-deep-dive-module-9-round1-deployed-smoke.json)
