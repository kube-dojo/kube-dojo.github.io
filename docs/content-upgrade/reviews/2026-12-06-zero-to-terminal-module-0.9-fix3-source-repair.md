# Software and Packages source repair for a reduced fix round

The [full source round](2026-12-06-zero-to-terminal-module-0.9-full-source-round.md) judged 184 claims SUPPORTED, 2 UNSUPPORTED and 0 CONTRADICTED on **Software and Packages**, reported 2 omissions, and the receipt builder refused the page with `material_omissions`. This repair resolves the two negatives and the two omissions by cutting or narrowing wording, gives the macOS path of Task 5 a dependency command (PR #4282 review round 1, F1; round 2, F6; every F-number in this record is a PR #4282 review finding), and reseeds the page with the full-round seed as its parent. [Standing repair scope in #2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

## Frozen inputs and outputs

| Input or output | Value |
| --- | --- |
| Base | main `995433ac4e5c909554fa26c812d2c072cbcb94e1`; main `ac0d5b62a43423be986adc07c916f6732a568cd5`, the base of PR #4287 that carries this record, has the same lesson, seed, lab proof, verdicts, builder and lab-proof tool blobs |
| Lesson before | blob `9d3e0e3c7e74646937c4a75aa156a53f55e83c03`, SHA-256 `1977386b238ab4225174a4f134c91ead065581a432d195d0a811d1bf617fb4f2` |
| Lesson after | blob `c3d5d0daa53c6b4e520d370a8afeafa676df7741`, SHA-256 `3e2e79877941dafc58d0999f20ea302984e072b3cf32bcf462da1f4f26992810` |
| Lab proof after | blob `22f2e8cfddfc23a3090875eba62beff610deedbf`, SHA-256 `1dc8ee3588521a90d42f6a826ae1c0b7850558a9e596ba6e12cb7b9ebb8ee1f5` |
| Parent seed | SHA-256 `13bba8eb9bc77e7941d19912a79015cade2690890ad49a90de9ebe86ad44f761` (equals the full-round verdicts' `seed_digest`) |
| Prior verdicts | [`2026-12-06-zero-to-terminal-module-0.9-full-source-verdicts.json`](2026-12-06-zero-to-terminal-module-0.9-full-source-verdicts.json), one verifier identity, no verdict flips |
| Seed after | SHA-256 `44f7fd15d73f2819e5992cdc728e304befc13bd83a8f782146d3dfc4ab6445a9`, 192 claims, 75 sources |
| Scratch packet | SHA-256 `4afd6edf7366047d46be26d89953cdf8246c406993ef83a466cc2460ab872e23` |

The builder is main's builder, unchanged. `seed`, `packet` and `batch --batch 1` exited 0. The packet has two coverage gaps, both waived link gaps for the Killercoda scenario link (S09-128 in the frontmatter, S09-176 in the exercise), and no literal gap. The lab proof keeps its 20 blocks and every expectation. Its `page_sha256` and the line numbers of moved blocks changed, and block 16 (the macOS Task 5 block, `run: skip` because the hosted runner is Ubuntu) has a new hash after `brew deps htop` was added. No capture was added: every candidate is a retained capture of the full round or of the previous repair.

## Dispositions

Line numbers in the first column are the full round's; the lesson lines they now sit on are given in the text.

| Item | Full-round finding | Disposition | Capture text the new wording rests on |
| --- | --- | --- | --- |
| S09-049 (line 182) | No retained source attests `Reading package lists... Done` in the synthetic example. | Cut that line from the synthetic example (now lines 184 to 187). The claim text is unchanged; the example shows only the plan header and placeholder package names. | APT `apt-private/private-install.cc`, function `DoInstall`: `ShowList(c1out, _("The following additional packages will be installed:"), ...)` when `APT::Output-Version` is below 30. The full-round verdict quotes the same function. |
| S09-144 (line 386, now 385) | Only the page and the lab-proof spec were attached; neither proves that Ubuntu packages `htop` and `tree`. | Cut the clause "as Ubuntu packages `htop` and `tree` in this module's lab". The row reads "Your distribution packages the tool", a condition for using the pattern rather than a fact about any package; its candidate is apt(8), as for the sibling row S09-146. | None needed for the cut; apt(8): "apt provides a high-level commandline interface for the package management system." |
| Omission 1 (line 636, still 636) | "look for the same kinds of detail in the `brew info` summary" asserts that `brew info` shows the same categories as the APT commands. | Narrowed to "On macOS, `brew info` shows a summary of information about `htop`" (new S09-192), followed by "`brew deps htop` shows the runtime dependencies of the installed `htop` formula" (new S09-197, review F1 and F6). S09-192 and S09-197 cite the Homebrew manual and the `htop` formula (review F2). | Homebrew `docs/Manpage.md` at 7.0.19: "If a formula or cask is provided, show summary of information about it." and "deps [options] [formula\|cask ...] Show dependencies for formula." and "If any version of each formula argument is installed and no other options are passed, this command displays their actual runtime dependencies" homebrew-core `Formula/h/htop.rb`: `class Htop < Formula`, `depends_on "ncurses"`. |
| Omission 2 (line 705, now 705 and 706) | The criterion said `apt-cache policy` and `brew info` diagnose dependency requirements. | Split into two criteria that mirror Task 5, each with its Ubuntu or Debian and its macOS command: dependencies from `apt show` or `apt-cache depends`, or `brew deps` (new S09-193, which also cites Ubuntu noble apt(8), review F5); installed version against the candidate from `apt-cache policy`, or whether `brew outdated` lists it (new S09-194). | apt(8) show: "Show information about the given package(s) including its dependencies"; apt-cache(8): "depends shows a listing of each dependency a package has"; APT `private-show.cc`: `_("  Installed: ")`, `_("  Candidate: ")`; apt_preferences(5): "apt-get selects the version with the highest priority for installation"; Homebrew manual: "Show dependencies for formula." and "List installed casks and formulae that have an updated version available." |
| Review F1 (Task 5 macOS path) | A macOS learner had no command for the dependency part of Task 5. | Hint 1 (line 610) now says one Homebrew command shows a summary, another lists dependencies and a third lists outdated packages (new S09-196); its first clause "One command shows a package's details" replaces "full description" (new S09-195, which also cites APT `private-show.cc` and `cmdline/apt-cache.cc` for the installed-against-candidate part, review F5). Hint 2 runs `brew deps htop` between `brew info htop` and `brew outdated htop`. | Homebrew manual, as above; apt(8) show, as above. |

No SUPPORTED claim's text, kind or candidate list changed (script check over all 184 SUPPORTED claims: 0 changed). No claim left the inventory. The new claims are S09-192 to S09-197.

## Census

K1's members were computed by script over the whole page from the new seed and the full-round verdicts; K2 is frozen to the edited lines.

**K1, literal output or availability whose only candidate is the page or the lab-proof spec.** Claims whose candidates are only the page and/or the lab-proof spec: S09-001, S09-126, S09-134, S09-003, S09-129, S09-130 (frontmatter, metadata and outcomes describing this page), S09-037 (this module's own examples), S09-167, S09-169, S09-171 (statements about the page's own synthetic transcripts). All were SUPPORTED and describe the page itself, so they are unchanged. S09-144 was the only member asserting an outside fact; it is cut above. Synthetic output on the page (`text` fences): lines 65-68 (diagram), 87-89 (Go output), 184-187 (S09-049 example, fixed), 259-268 (tree outline, S09-063 SUPPORTED, labelled synthetic), 646-653, 657-669 and 673-681 (Task 6 transcripts A to C, each labelled synthetic or simulated; no claim asserts their bytes as real output, and the full round raised no finding). Unchanged.

**K2, lines that state what a package-manager command does.** The census is frozen to the lines this repair edits ([review-cap disposition on #2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7462741875)), and each is covered whole or in its command statements by claims:

| Line | Claims | Disposition |
| --- | --- | --- |
| L385 | S09-144, S09-084 | Edited (S09-144): the lab availability clause is cut. |
| L610 | S09-195, S09-124, S09-196 | Edited (F1): Task 5 Hint 1, claimed whole. |
| L636 | S09-114, S09-192, S09-197, S09-125 | Edited (omission 1, F1, F2, F6): every command statement is claimed; the rest is framing. |
| L705 | S09-193 | Edited (omission 2, F1): the dependency criterion, claimed whole. |
| L706 | S09-194 | Edited (omission 2, F1): the version criterion, claimed whole. |

The rest of the page is not re-censused here. The full round's page-wide omission census raised only the two omissions fixed above, and this packet's `census_scope` is `page`, so batch 1 of the reduced round re-censuses every line for omissions. A pre-existing unclaimed statement noticed during review of PR #4282, L560 (what `tree`, not a package manager, prints for a missing folder), is a follow-up for the next repair owner (claude-cto).

**Changed-line omission census.** The edited lines are 184-187, 385, 610, 627 to 631 (the macOS Hint 2 block, a command block), 636, 705 and 706 (current numbering). Each edited prose line is covered: 184-187 by S09-049's example, 385 by S09-144 and S09-084, 610 by S09-195, S09-124 and S09-196, 636 by S09-114, S09-192, S09-197 and S09-125, 705 by S09-193 and 706 by S09-194.

## Batch plan for the reduced round

The packet carries 131 verdicts and re-verifies 61 claims in 6 batches (12, 12, 12, 12, 12, 1). Because the full round reported omissions, `census_scope` is `page`: batch 1 censuses the whole page. Changed ranges: 162-204, 381-394, 604-639, 699-710.

| Reason | Count | Claims |
| --- | --- | --- |
| `added` | 6 | S09-192, S09-193, S09-194, S09-195, S09-196, S09-197 |
| `touched` | 4 | S09-084, S09-114, S09-124, S09-125 |
| `affected` | 17 | S09-047, S09-048, S09-050, S09-051, S09-052, S09-053, S09-054, S09-145, S09-085, S09-146, S09-086, S09-087, S09-147, S09-088, S09-148, S09-089, S09-149 |
| `source_changed` | 34 | S09-001, S09-126, S09-002, S09-127, S09-128, S09-134, S09-003, S09-004, S09-129, S09-130, S09-131, S09-132, S09-133, S09-032, S09-037, S09-049, S09-139, S09-144, S09-156, S09-101, S09-176, S09-121, S09-173, S09-172, S09-166, S09-109, S09-110, S09-167, S09-169, S09-171, S09-116, S09-117, S09-123, S09-119 |

Re-opened SUPPORTED claims: S09-084, S09-114, S09-124 and S09-125 are `touched` because they share a line with edited text (their own wording is unchanged); the 17 `affected` claims sit in blocks whose text changed; the 32 SUPPORTED `source_changed` claims cite this lesson or its lab proof, whose bytes changed.

Owner of any new negative: the next repair owner under #2278 (claude-cto).
