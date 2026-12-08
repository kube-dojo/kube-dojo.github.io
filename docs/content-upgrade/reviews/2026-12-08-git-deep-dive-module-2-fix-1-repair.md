# Git Deep Dive 2 fix-1 repair

This repair resolves every negative of the Git Deep Dive 2 source round 1 for the English lesson [Advanced Merging](../../../src/content/docs/prerequisites/git-deep-dive/module-2-advanced-merging.md). Round 1 refused the receipt with `material_omissions`: 43 unsupported claims, 3 contradicted claims, 8 negative guidance premises and 26 omissions, 80 negatives in 11 classes. [Round 1 record](2026-12-08-git-deep-dive-module-2-round1-round-record.md) · [Round 1 verdicts](2026-12-08-git-deep-dive-module-2-round1-source-verdicts.json)

## Author

Claude Opus 5.5 (`claude-opus-5-5`, Anthropic) authored this repair in dispatch task `turn-kd-36-gdd2fix1` under issue #2278; its commits carry `X-Agent: claude/turn-kd-36-gdd2fix1`. The same model and family prepared the page and authored the parent seed, so the seed's author family stays Anthropic. Round 1's verifier (GPT-6.2 Sol, OpenAI) and the editorial reviewer (Gemini 4 Neon High, Google) are both outside that family.

## Inputs

| Input | Value |
| --- | --- |
| Parent page | blob `7724a49baa634f010e2801f02e32e6d4beb4e502`, SHA-256 `b15755d360e8e12651d46ace88dad5f51571941ed657e36096f7bd3a75e80f8f`, 958 lines |
| Parent seed | SHA-256 `014eb30b6135fe9586ab4d6116d2d0394568b44a407a8359035644a693e8605c`, 204 claims, 11 guidance |
| Prior verdict set | SHA-256 `7dad63b4dc7bed16bd0111a213085bf62176588d00dc3dad6c797c7c6131a5e8` |

## Method

The repair fixed each finding class across the whole page and seed, not only the listed members. It preferred, in order, a seed-only fix (a new upstream capture that states the fact), a narrower sentence, a visible advice label with sourced premises, and a cut. It kept the first page block (frontmatter and introduction) byte-identical. Any edit there would change the context of every claim on the page.

New upstream captures, all on the citation allowlist:

| Capture | What it adds |
| --- | --- |
| [Git `v2.56.0` tag page](https://github.com/git/git/releases/tag/v2.56.0) and `GIT-VERSION-GEN` at commit `a018953` | The tag names commit `a018953`, and that commit sets `DEF_VER=v2.56.0`. |
| [kubeconform v0.8.0 release assets](https://github.com/yannh/kubeconform/releases/expanded_assets/v0.8.0) and its [`.goreleaser.yml`](https://raw.githubusercontent.com/yannh/kubeconform/v0.8.0/.goreleaser.yml) | Archive names and their SHA-256 digests; the archive holds the `kubeconform` binary. |
| [kubernetes-json-schema](https://github.com/yannh/kubernetes-json-schema) `v1.37.0-standalone-strict` Deployment, ConfigMap and Secret schemas | The strict 1.37.0 schemas that kubeconform's default location serves. |
| Git manuals: [git](https://git-scm.com/docs/git), [git-rm](https://git-scm.com/docs/git-rm), [git-bisect](https://git-scm.com/docs/git-bisect), [git-revert](https://git-scm.com/docs/git-revert); `wt-status.c` at commit `a018953` | `--version`, deletion as a resolution, bisect, revert, and the status hint "git add/rm ... as appropriate to mark resolution". |
| [GitHub protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches) | Required reviews and status checks are branch protection settings. |
| [Trunk-based development: branch for release](https://trunkbaseddevelopment.com/branch-for-release/) | Release branches cut from the trunk, with fixes cherry-picked from the trunk. |
| [Kubernetes probes task](https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/), man7 [cat](https://man7.org/linux/man-pages/man1/cat.1.html) and [mkdir](https://man7.org/linux/man-pages/man1/mkdir.1.html) | The lab's readiness probe fields and its `cat` and `mkdir` steps. |
| Starlight frontmatter reference (the commit the Kubernetes Basics hub seed uses) | The meaning of `sidebar.order`. |

The module metadata now cites a page-specific record, [Git Deep Dive 2 module metadata](2026-12-08-git-deep-dive-module-2-fix-1-metadata.md), with the sibling pages and the Starlight reference. The Git Deep Dive Module 1 page is not a candidate: TruffleHog 3.99.0 reports a JDBC pattern in it, so `seed` refuses it.

## Finding classes and dispositions

| Class (round 1) | Members | Disposition |
| --- | --- | --- |
| Module metadata without page-specific evidence | GDD2-002, 003, 004, 006, 007, 009 | Seed only. Each value cites the new metadata record. `sidebar.order` also cites the hub, Module 3 and the Starlight reference; `revision_pending` also cites the content schema comment. |
| Git release identity of the pinned commit | GDD2-013, 170, 172, 186 | Seed: 170, 172 and 186 add the tag page and `GIT-VERSION-GEN`. Page: the version note (013) now says the strategy, configuration and source links point at commit `a018953`, which the `v2.56.0` tag names, and drops the unrecorded check date. |
| Exercise steps and results without lab-run evidence | GDD2-017, 027, 150, 152, 159 | No main-push lab record can bind edited page bytes, so no claim cites one. 017, a cross-reference to Task 1, is cut. 027 drops "which the exercise sets". 150 states the derivation from the exercise's own files and cites the diff3 and `AUTO_MERGE` manuals. 152 and 159 add the strict 1.37.0 schemas. |
| Kubeconform release download beyond the capture | GDD2-134, 136, 137 | Page and proof. The setup block names the archive by a `kc_platform` value and compares it with the digest the release page lists. Extraction runs only inside the matching branch, so a failed comparison can no longer fall through to `tar`. The `uname` mapping and the `CHECKSUMS` download are gone. 134 drops "changes nothing outside it". |
| Lab code block with an undocumented command or field | GDD2-142, 144, 147, 149 | Seed only: Bash (`printf`), man7 `cat`, and the Kubernetes probes task. The class census found `mkdir` in the setup block without a candidate, so the setup claim now cites man7 `mkdir`. Review round 1 (F2) found four more lab claims missing captures the seed already held: GDD2-138, 149, 161 and 227. All four are fixed, and a command-by-command sweep finds no other gap. |
| Git behaviour contradicted by its candidate | GDD2-021 (and P3), 083, 157 | Page. 021 now treats a refused fast-forward as a stop and asks why it was refused, with divergence as one cause. 083 scopes the `-x` trailer to picks without conflicts. 157 describes the remerge diff as a comparison of the re-created merge, markers included, with the recorded result. |
| Git, YAML or validator behaviour beyond the cited candidates | GDD2-022, 040, 064, 113, 121, 128, 132, 133, 167 | 022 says the merge adds no fork or join. 040 cites `merge-ort.c` for the modify/delete case. 064 adds kubeconform's `main.go` (a `-` operand reads stdin) and the strict schemas. 113 adds `git bisect`. 121 drops the indentation clause. 128 adds `git rm` and the `wt-status.c` hint. 132 keeps only "cherry-picks can conflict too". 133 adds the octopus script and the audit manuals. 167 cites the Deployment schema and the API's selector rule. |
| Operational generalizations and tradeoffs without a source | GDD2-010, 011, 066 (and P4), 091, 092, 093, 095, 107, 115, 131 | 010 and 011 are narrowed to Argo CD and controller reconciliation, and to two clean-merge failures that the lesson demonstrates. 066 is rewritten as advice to list the Secret and run a server-side dry run, with sourced premises. 091 drops its unsourced second sentence. 092 adds GitHub branch protection. 093 and 095 become labelled lesson advice. 107 and 115 become labelled advice tables with sourced premises; their unsourced cells (reference inspection and runtime checks, policy checks, owner-only force-push) are narrowed. 131 cites the trunk-based development release-branch page. |
| Labelled advice with no candidate sources | GDD2-102 (P1 to P3), 114 (P1 to P3) | Seed: premises restated so the merge, kubeconform, GitHub merge-method, bisect and revert captures state them. 102's wording now matches its premises. |
| Unlabelled advice or procedure | Omissions 2, 3, 5, 7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 18, 19, 20, 21, 22, 23, 25 | Every member, and every other unlabelled advice sentence the class census found, now carries a visible **Lesson advice.** label. Each is seeded as `author_guidance` with sourced premises. Omission 25 is cut with the `uname` mapping. The repeat of Omission 2 in Quiz 2 is cut. |
| Unseeded factual assertion | Omissions 1, 4, 6, 15, 24, 26 | 1 and 24 are now seeded claims. 1 cites the metadata record and hub, and 24 lists the tools and the network need the blocks use. 4 and 6 are cut. 15 is replaced by a GitHub-scoped sentence, seeded as GDD2-230 (see the review round 1 fixes): on GitHub, required checks and reviews are branch protection settings. 26 is folded into GDD2-167's sourced statement that acceptance needs the target cluster. |

## Cuts and the lesson outcomes

| Cut | Why no source carries it | Outcome kept |
| --- | --- | --- |
| "Task 1 of the exercise runs this case..." (GDD2-017) and "Task 6 of the exercise runs both cases." | Cross-references that only a lab record of these bytes could support. The exercise itself still runs both. | Choose and explain fast-forward, three-way and octopus merges. |
| "Delayed integration increases the amount of divergent work to reconcile." (GDD2-091) | No captured source states it. | Evaluate GitFlow, GitHub flow and trunk-based development. The GitFlow tradeoff about fix routes stays. |
| "This makes the index useful even when a working-tree file has already been edited." (Omission 4) and "Choosing a value is a product decision that Git cannot make from capacity needs." (Omission 6) | Neither has a source. | Diagnose a merge conflict from the merge base, each side's change and the index stages. The stage commands and their meaning stay. |
| "Before integrating a branch, consider whether its commits communicate independent changes clearly." | Unlabelled advice that the next sentence already covers. | No outcome loses content. |
| The `uname` platform mapping and the `CHECKSUMS` download (GDD2-136, 137, Omission 25) | No upstream page lists the `uname` output pairs, and the `CHECKSUMS` asset redirects off the allowlist. | Resolve and validate a multi-file conflict. kubeconform is still installed, now checked against the release page's digest. |

No learning outcome, task, success criterion or code block loses its teaching. The lesson keeps 961 lines, against 958 before.

## Reseed

`seed --parent-seed` on the final page wrote 229 claims (35 guidance) against 83 sources. 26 claims are new, GDD2-205 to 230; 229 and 230 came from the review round 1 fixes below. One claim is removed: GDD2-017, whose text is gone. The scratch packet from main's builder (`packet --prior-seed --prior-verdicts --full-census`) exited 0, with no candidate coverage gap and no waiver. It carries 40 judgments and re-verifies 189 claims:

| Reason | Claims |
| --- | ---: |
| `affected` | 79 |
| `source_changed` | 43 |
| `touched` | 37 |
| `added` | 26 |
| `guidance_label_changed` | 2 |
| `claim_class_changed` | 2 |

Census scope is `page`. The 40 carried claims are GDD2-001, 008, 086, 088, 117 to 119, 168, 169, 171, 173 to 185 and 187 to 203.

### Fix round 1 batch plan

There are 16 batches in claim order, at most 12 claims each; batch 1 holds the whole-page census. Batches 1 to 15 hold 12 claims each and batch 16 holds 9. Boundaries: 1 GDD2-002 to 014, 2 015 to 027, 3 028 to 039, 4 040 to 051, 5 052 to 063, 6 064 to 075, 7 076 to 089, 8 090 to 101, 9 102 to 113, 10 114 to 128, 11 129 to 140, 12 141 to 152, 13 153 to 164, 14 165 to 209, 15 210 to 221, 16 222 to 230. The verifier is GPT-6.2 Sol, the round 1 identity.

## Review round 1 fixes

Gemini 4 Neon High reviewed head `6dd9411c` as the review of record and requested changes with two P2 findings.

| Finding | Fix |
| --- | --- |
| F1: the replacement for round-1 Omission 15 was unseeded and is true for GitHub only | turn-kd-36 decided to scope it to GitHub (option A): "On GitHub, required status checks and required reviews are branch protection settings, separate from the merge method." GDD2-230 seeds it against GitHub's protected-branches page. |
| F2: four lab claims lacked captures that the seed already held | GDD2-138 adds man7 `cat`. GDD2-149 adds the probes task and the ConfigMap concept. GDD2-161 adds the Bash manual. GDD2-227 adds the git manual. A sweep of every claim that holds shell code, checking each command and manifest field against its candidates, finds no other gap. |

The lead also ordered a class census of statements that generalize one forge's behaviour to every forge. It found two more members, and both are scoped:

| Line | Before | After |
| --- | --- | --- |
| 396 | Hosting platforms let administrators restrict which integration methods a repository accepts. | GitHub and GitLab let repository administrators restrict which integration methods a repository accepts. |
| 396 | Required status checks and required reviews are separate branch protection settings, not part of the merge method. | On GitHub, required status checks and required reviews are branch protection settings, separate from the merge method. |
| 434 | Rebase and merge keeps individual commits in a linear history | GitHub's rebase and merge keeps individual commits in a linear history |

The census also checked the other forge mentions. "Required checks and review rules depend on repository configuration" sits inside the GitHub flow section. The platform snapshot table names each forge per row. The learning outcome and the GitHub download notes name their forge. None needs a change. A sentence-level census of the page added two claims and extended one. GDD2-229 covers the Quiz 3 sentence "Show `:1:` and `:2:`...", which became its own sentence when the advice label was added. GDD2-116 now spans its whole labelled paragraph.

## Editorial

Gemini 4 Neon High reviewed the page read-only on AGY three times; turn-kd-36 authorized the third call. The floors are every D at least 4 with a sum of at least 33/40, and every L at least 4 with a sum of at least 21/25.

| Call | Task, head | D | L | Guidance | Verdict | Reply SHA-256 |
| --- | --- | ---: | ---: | --- | --- | --- |
| 1 | `turn-kd-36-gdd2fix1-ed1`, `e55c4c8cdc69f91503e7d25f07b6c9f7535457c9` | 36/40 | 22/25 | 35 of 35 approved | NEEDS_CHANGES | `7e0d40779024d0cb6d461d0be9262c3ccaa97fc11c5697e79b9041ce3a0fe4d1` |
| 2 | `turn-kd-36-gdd2fix1-ed2`, `6a7b9d382de13f095efe6525e4a6f05822e747e5` | 37/40 | 22/25 | 35 of 35 approved | APPROVE | `e699a57cd2842d4993d25383f8ac6f2237a214e50b9cc8d2d9f9776dce17c65e` |
| 3 | `turn-kd-36-gdd2fix1-ed3`, `a9af08cedf730d0344099fb74b55e3842dd41c2b` | 37/40 | 22/25 | 35 of 35 approved | APPROVE | `f158b2a7930661a6f22d04d071e3c2fb7b42409338a8b498ff72a53f0a2ce368` |

Call 1 raised one material finding. EDF1-01: the Quiz 1 answer repeated two points after its first sentence had absorbed them. Commit `dca20e49a` deleted the two repeated sentences. That commit also moved the advice label of resolution steps 3 and 4 into their bold headings (nit EDF1-02). Call 2 confirmed both changes and scored D1 5, D2 5, D3 5, D4 4, D5 5, D6 5, D7 4, D8 4 and L1 4, L2 5, L3 5, L4 4, L5 4. Its three nits are left as they are:

| Nit | Disposition |
| --- | --- |
| EDF2-01: advice-label density in Patterns and Decision Framework | The source-verification contract judges each advice sentence by a visible label, so each advice paragraph keeps one. |
| EDF2-02: GitFlow keeps **Tradeoff:** while GitHub flow and trunk-based development carry advice labels | No captured source states the earlier GitHub flow or trunk-based downsides, so those bullets are labelled advice. |
| EDF2-03: an unsupported `kc_platform` runs `curl` and `shasum` before the mismatch message | The block still refuses, prints the message and returns 1 without extracting anything. |

Call 3 confirmed the three forge-scoping sentences of the review round 1 fixes. Their diff from call 2's head touches only lines 396 and 434. It kept every score and approved all 35 guidance claims, including the extended GDD2-116. It carried the three call-2 nits, with the dispositions above, and raised no new finding. The [guidance editorial record](2026-12-08-git-deep-dive-module-2-fix-1-guidance-editorial.json) lists the 35 approved guidance claim IDs for the final page digest `sha256:02fb345403699233373a6430dd481eb193cc0ad1b881d902ceda0bb601efbc99`.

## Lab

The lab proof binds the repaired page. Only block 2, the kubeconform setup, changed: 5 statements now, with `verify` requiring a known digest, a matching archive and the installed binary on the practice path. Outside the hosted harness, the block ran twice in a clean Bash. With the real v0.8.0 download it printed `v0.8.0` and installed the binary. With a stand-in `curl` that wrote a wrong archive, it printed the mismatch message, returned 1 and created no `bin` directory, so extraction never ran.
