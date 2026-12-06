# Software and Packages repair before a full source round

The [Z9 source round](2026-12-06-zero-to-terminal-module-0.9-fix3-source-round.md) returned 186 supported and six unsupported claims, with zero omissions. The receipt builder refused it with `verdict_flip`. S09-085, S09-146, S09-148 and S09-149 have unadjudicated flips, so this repair uses a fresh seed with no parent and carries zero verdicts. The next verifier must check the full page. [Standing repair scope in #2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

## Frozen inputs and outputs

| Input or output | Value |
| --- | --- |
| Base | `ce10cf8baeb5544b657700dcd1a65f5bba367598` |
| Previous page | Blob `c3d5d0daa53c6b4e520d370a8afeafa676df7741`, SHA-256 `3e2e79877941dafc58d0999f20ea302984e072b3cf32bcf462da1f4f26992810`, 753 lines |
| Repaired page | Blob `b2d68a1f998a6113db76ac73d43b34ddb5b4ba37`, SHA-256 `2f4422ddf8a77010f8dc3476ed24f58d822e21f92d44753ffc874ed48b8edaa1`, 753 lines |
| Rebound lab proof | SHA-256 `01eac714a67b7ef22aad6bb1e7342bbe33dd72a0213d3887190f5d8771eb20c7` |
| Fresh seed | SHA-256 `c4c0be2a886782a968cb4da593d0062930f8abd2575aebcef54d3629c4395efc`, 192 claims, 73 sources |
| Scratch packet | SHA-256 `6a4e1f1f4ccdcfc4bd27183a95b4556a4de9dc4da940d43c4b6182da32064413` |

Main's unchanged builder returned exit 0 for `seed` without `--parent-seed` and for `packet`. Coverage has zero literal gaps and two link gaps, both covered by the existing Killercoda link waivers for S09-128 and S09-176. The full round is 16 batches of 12 claims. Batch 1 also carries the whole-page omission census. All external evidence comes from the retained captures.

Lab inventory and binding checks cover all 20 blocks. Their hashes, headings, line numbers and expectations are unchanged. The hosted **Lab proofs on kind** check supplies execution evidence for the Ubuntu path. No source verifier was called for this repair.

## Six Z9 negatives

| Claim and line | Disposition | Retained evidence |
| --- | --- | --- |
| S09-144, 385 | For the goal of installing a packaged tool, choose the manager for the current OS when it offers the tool. | Debian and Ubuntu apt(8) list `install pkg`. Homebrew's manual documents `install` as “Install a formula or cask.” The mixed claim binds the existing Ubuntu apt(8), APT history, Homebrew installation guide, and this lesson's lines 125, 127 and 131 alongside the original manuals. |
| S09-084, 385 | The reason is the set of operations the managers provide. | apt(8) synopsis lists `list`, `install`, `remove` and `upgrade`. Homebrew's manual lists `list`, `install`, `uninstall` and `upgrade`. |
| S09-085, 386 | The row explains what the learner can inspect before choosing to install, for either OS path. | apt(8) `show` includes “dependencies,” “sources the package is available from” and “the description of the packages content.” Homebrew's manual says `info` can “show summary of information about it” for a formula or cask. |
| S09-146, 387 | The refresh applies when the learner wants recent data for an upgrade or search. | apt(8) says update downloads “package information from all configured sources” and “Other commands operate on this data” for upgrades and searches. Homebrew's `update` says “Fetch the newest version of Homebrew and all formulae” from GitHub. |
| S09-148, 392 | The recommendation follows from the adjacent search rule. If one command name should refer to a single copy, keep only one copy on the search path and check what the shell resolves. | POSIX specifies that the shell searches `PATH` entries in order. bash(1) says with `-v` it displays a “single word indicating the command or filename used to invoke command.” |
| S09-149, 393 | The plan informs the decision when APT asks, and the preceding version-check example shows how to inspect the result. | APT `private-install.cc` calls `YnPrompt` with “Do you want to continue?”; htop(1) says “Output version information and exit.” Lesson line 368 runs `htop --version`. |

## T1 census

The base page was searched with `git grep -nEi` for advice verbs, conditions and recommendations. The result was checked against the whole claim inventory and the surrounding prose, including each table cell. The six Z9 negatives and analogous recommendations in the summary prose and Common Mistakes table were rewritten around the command behavior or an explicit learner goal. The page has zero net line deletions.

| Page range | Advice and disposition |
| --- | --- |
| 1–136, orientation and first examples | Prerequisite and outcome statements, prediction at 93–108, and study-group scenario at 133–135 describe this lesson's aims and choices. |
| 137–204, privilege and dependencies | 141 and 160 reason from the authority `sudo` grants; 148 and 150 are lab instructions; 152 and 158 cite Homebrew's and OWASP's guidance; 203 asks learners to check the outcome after an install. |
| 205–334, package operations | 213 and 245 point to official installation methods. 227, 233 and 251 direct exercises. 270–292 show the update workflow and its available-upgrade list. 295 (S09-140), 297 (S09-069) and 333 (S09-142) now tie the decision to the list, the package-removal command and the APT plan. At 303 apt(8) expressly tells users to check the autoremove list. 305 and 311–329 describe command choices and the metadata exercise. |
| 335–380, inspecting metadata | 339 and 347–371 describe queries, an explicit apt(8) script recommendation at 353, and the version example. 377 and 379 apply those queries to the two-machine scenario and its setup notes. |
| 381–393, all six Patterns and Anti-Patterns rows | 385 replaces S09-144 and S09-084. 386 keeps the inspection pattern S09-145 and rewrites S09-085. 387 gives refresh behavior for both platforms in S09-086 and rewrites S09-146. 391 keeps the privilege fact S09-087 and OWASP's explicit provenance advice S09-147, with inspection as the earlier lesson practice. 392 keeps path-search behavior S09-088 and rewrites S09-148. 393 keeps upgrade side effects S09-089 and rewrites S09-149. |
| 395–402, all four Alternatives rows | 399 uses the four managers' package commands for a utility. 400 cites official vendor guidance for the CLI and Kubernetes version skew. 401 reasons from isolation in the Python documentation. 402 uses dpkg-query status letters to answer what is installed. |
| 404–414, all seven Common Mistakes rows | 408 ties the remedy to root privilege and the optional prompt. 409 cites explicit Homebrew guidance. 410 (S09-093), 411 (S09-156), 413 (S09-095) and 414 (S09-160) now connect the learner's goal to refresh, simulation, package removal and assessing the upgrade plan. 412 follows the name lookup error with queries that can find and inspect a candidate. |
| 416–455, quiz | 422 uses OWASP and official Kubernetes guidance. 428, 434, 440 and 446 are worked decision exercises applying refresh and inspection, removal review, patch compatibility and simulation. At 440 NIST and OWASP give explicit patch management and compatibility guidance. 452 compares shell resolution and metadata in the two-machine scenario. |
| 456–753, exercises, cleanup and sources | 458–636 and 685–709 are instructions, predictions, hints, worked diagnoses and criteria tied to the lab commands and scenarios. 713 and 721 use the removal plan and installed list to check whether the exercise package was removed. Source and navigation links close the page. |

## Editorial finding census

The second editorial returned 33/40 and 21/25 on head `2fe2f088b6ee5424acd51a96da5755657a730a82`. D8 scored 3/5. Its two material findings are addressed here. The first call's reply was withheld after a record-only update moved the PR head.

| Class | Page-wide census and disposition |
| --- | --- |
| ZTT09-ED-01, cross-platform summary loses an OS path or introduces an unexplained tool as its rationale | The three general Patterns rows at 385–387 had all been narrowed to APT. Each now pairs the operations from the APT and Homebrew explanations at 205–363. The new `dpkg-query` reference is removed from 385. The earlier overview and comparison at 110–135, Alternatives at 399–402, Common Mistakes at 408–414, quiz at 422–452, and practice at 458–721 retain their paired OS paths or explicitly platform-specific examples. The earlier explanatory `dpkg-query` reference at 402 remains an optional editorial nit. |
| ZTT09-ED-02, a prevention column gives a diagnostic only | At 392 the alternative now gives an installation choice and explains how that choice prevents a competing command on `PATH`, then gives the diagnostic. The other Anti-Patterns alternatives at 391 and 393 supply a provenance decision and a package-plan decision. The Common Mistakes remedies at 408–414 and the Alternatives choices at 399–402 already give the action that addresses each situation. |

## Review finding census

| Class | Page and seed census |
| --- | --- |
| F1, new OS applicability claim with only general command references | A case-insensitive search for Ubuntu, Debian, macOS, APT and Homebrew was checked against the changed page and all platform claims in the seed. S09-144 is the only new platform selection claim. It now binds the missing OS-specific sources and the lesson's paired examples. S09-084, S09-085, S09-146 and S09-086 describe commands with both manuals. The established platform rows S09-030, S09-032, S09-034 and S09-037 retain their platform or lesson evidence. |
| F2, repair-record citations with a wrong line number or inexact quotation | The six negative dispositions were compared to the numbered page and normalized capture text. The Homebrew row is at line 127. The partial Homebrew update quote ends at “all formulae” and is followed by a paraphrased qualifier. No page or proof bytes changed for either finding. |

## K1 census

The old seed listed the lab proof as a candidate for 13 claims. All 13 were supported in Z9. The lab proof now supplies execution evidence only. The new seed has zero candidates pointing to it.

| Claim | Line | Remaining or replacement evidence |
| --- | ---: | --- |
| S09-130 | 26 | Lesson outcome and Tasks 2–3 commands. |
| S09-133 | 29 | Lesson Task 5 commands and apt-cache(8). |
| S09-032 | 125 | Debian and Ubuntu apt(8), sudo(8) and the lesson's Ubuntu command. |
| S09-049 | 182 | APT plan code and the lesson's explicitly synthetic example. |
| S09-156 | 411 | apt-get(8) simulation, APT plan output code and the corresponding lesson commands. |
| S09-101 | 452 | Bash, htop, APT and Homebrew captures, plus the lesson's command examples. |
| S09-121 | 466 | Debian and Ubuntu apt-get(8), including the `--error-on=any` entry. |
| S09-173 | 492 | Debian apt-get(8) documents simulation and non-root use. |
| S09-172 | 498 | APT install code makes the confirmation prompt conditional. |
| S09-110 | 552 | tree(1) states the level limit, and lesson lines 539–555 define the directory and run the command. The generic runner is also dropped. |
| S09-116 | 695 | Bash and APT captures plus the page commands that the simulated diagnosis uses. |
| S09-117 | 721 | apt(8) documents listing installed packages and the preceding cleanup block names the package. The expected absence is conditional on successful removal. |
| S09-123 | 606 | apt-cache(8) and apt_preferences(5) explain policy and selection. |
