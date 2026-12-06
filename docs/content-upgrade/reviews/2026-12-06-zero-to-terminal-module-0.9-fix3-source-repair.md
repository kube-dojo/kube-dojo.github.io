# Software and Packages source repair for a reduced fix round

The [full source round](2026-12-06-zero-to-terminal-module-0.9-full-source-round.md) judged 184 claims SUPPORTED, 2 UNSUPPORTED and 0 CONTRADICTED on **Software and Packages**, reported 2 omissions, and the receipt builder refused the page with `material_omissions`. This repair resolves the two negatives and the two omissions by cutting or narrowing wording, gives the macOS path of Task 5 a dependency command (review round 1, F1; round 2, F6), and reseeds the page with the full-round seed as its parent. [Standing repair scope in #2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

## Frozen inputs and outputs

| Input or output | Value |
| --- | --- |
| Base | main `995433ac4e5c909554fa26c812d2c072cbcb94e1` |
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

The classes and their members were computed by script over the whole page from the new seed and the full-round verdicts.

**K1, literal output or availability whose only candidate is the page or the lab-proof spec.** Claims whose candidates are only the page and/or the lab-proof spec: S09-001, S09-126, S09-134, S09-003, S09-129, S09-130 (frontmatter, metadata and outcomes describing this page), S09-037 (this module's own examples), S09-167, S09-169, S09-171 (statements about the page's own synthetic transcripts). All were SUPPORTED and describe the page itself, so they are unchanged. S09-144 was the only member asserting an outside fact; it is cut above. Synthetic output on the page (`text` fences): lines 65-68 (diagram), 87-89 (Go output), 184-187 (S09-049 example, fixed), 259-268 (tree outline, S09-063 SUPPORTED, labelled synthetic), 646-653, 657-669 and 673-681 (Task 6 transcripts A to C, each labelled synthetic or simulated; no claim asserts their bytes as real output, and the full round raised no finding). Unchanged.

**K2, lines that state what a package-manager command does.** The census has no keyword filter: every prose line outside code fences and the frontmatter is a member, except blank lines, headings and table separator rows (review rounds 1 to 3, F3, found two keyword rules that missed lines whose command is set by context or plain prose). For each member a script removes the text of every claim whose span covers the line; what remains is the uncovered text, and each member gets a disposition for it. 233 members: 5 edited here (L385, L610, L636, L705, L706), 68 fully covered by their claims, 46 whose uncovered text states or implies command behaviour that a named SUPPORTED claim states (for example L498 and L524, "read the plan it prints", restate S09-156 and S09-172), and 114 whose uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing. Every uncovered text was read (review rounds 3 and 4 found rows whose disposition lacked the claim it restates; those rows now name it). One member is outside K2 but unclaimed: L560 states what `tree`, not a package manager, prints for a missing folder. It is pre-existing, unchanged here, and drew no omission in the full round's page-wide census; it is recorded as a follow-up for the next repair owner (claude-cto). Only the 5 edited members changed.

| Line | Edited | Claims on the line | Disposition |
| --- | --- | --- | --- |
| L14 | - | S09-134 | Fully covered by its claims. Unchanged. |
| L16 | - | S09-003 | Fully covered by its claims. Unchanged. |
| L18 | - | S09-004 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L24 | - | S09-129 | Fully covered by its claims. Unchanged. |
| L26 | - | S09-130 | Fully covered by its claims. Unchanged. |
| L27 | - | S09-131 | Fully covered by its claims. Unchanged. |
| L28 | - | S09-132 | Fully covered by its claims. Unchanged. |
| L29 | - | S09-133 | Fully covered by its claims. Unchanged. |
| L33 | - | S09-005 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L35 | - | S09-006 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L37 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L41 | - | S09-007, S09-008 | Fully covered by its claims. Unchanged. |
| L43 | - | S09-009 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L49 | - | S09-135 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L51 | - | S09-010, S09-011 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L63 | - | S09-012, S09-013 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L79 | - | S09-014 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L85 | - | S09-015 | Fully covered by its claims. Unchanged. |
| L91 | - | S09-016, S09-136, S09-017 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L93 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L95 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L97 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L99 | - | S09-018 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L100 | - | S09-019 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L101 | - | S09-020 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L102 | - | S09-021 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L104 | - | S09-022 | Fully covered by its claims. Unchanged. |
| L106 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L110 | - | S09-024, S09-025 | Fully covered by its claims. Unchanged. |
| L112 | - | S09-026, S09-027 | Fully covered by its claims. Unchanged. |
| L114 | - | S09-028 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L121 | - | S09-029, S09-030, S09-031 | "Those two commands express the same goal" restates S09-029 to S09-031. Unchanged. |
| L123 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L125 | - | S09-032 | Fully covered by its claims. Unchanged. |
| L126 | - | S09-033 | Fully covered by its claims. Unchanged. |
| L127 | - | S09-034 | Fully covered by its claims. Unchanged. |
| L128 | - | S09-035 | Fully covered by its claims. Unchanged. |
| L129 | - | S09-036 | Fully covered by its claims. Unchanged. |
| L131 | - | S09-037, S09-038 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L133 | - | S09-039 | S09-039 covers what package queries return; the uncovered text is a list of framing questions. Unchanged. |
| L135 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L139 | - | S09-040 | Fully covered by its claims. Unchanged. |
| L141 | - | S09-041 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L148 | - | S09-042 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L150 | - | S09-043, S09-044 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L152 | - | S09-045 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L158 | - | S09-046, S09-137, S09-138 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L160 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L164 | - | S09-047 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L176 | - | S09-048 | Fully covered by its claims. Unchanged. |
| L182 | - | S09-049 | Fully covered by its claims. Unchanged. |
| L189 | - | S09-050 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L191 | - | S09-051 | Fully covered by its claims. Unchanged. |
| L193 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L195 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L197 | - | S09-052 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L199 | - | S09-053 | Fully covered by its claims. Unchanged. |
| L201 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L203 | - | S09-054 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L207 | - | S09-055 | Fully covered by its claims. Unchanged. |
| L213 | - | S09-056 | "Homebrew has its own metadata update workflow" frames S09-056 and restates S09-057 (`brew update`). Unchanged. |
| L215 | - | S09-057 | "the Homebrew equivalent of refreshing the catalog" restates S09-057 (`brew update` fetches formula definitions). Unchanged. |
| L221 | - | S09-058 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L227 | - | S09-139 | Fully covered by its claims. Unchanged. |
| L233 | - | S09-059 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L239 | - | S09-060 | Fully covered by its claims. Unchanged. |
| L245 | - | S09-175 | Fully covered by its claims. Unchanged. |
| L251 | - | S09-061 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L257 | - | S09-063 | Fully covered by its claims. Unchanged. |
| L270 | - | none | "refresh the index, then list available upgrades" introduces the block below it and restates S09-055 (`apt update`) and S09-064 (`apt list --upgradeable`, line 274). Unchanged. |
| L277 | - | S09-065 | Fully covered by its claims. Unchanged. |
| L283 | - | S09-066, S09-067 | Fully covered by its claims. Unchanged. |
| L289 | - | S09-068 | "a similar two-step shape with different verbs" restates S09-068. Unchanged. |
| L295 | - | S09-140 | Fully covered by its claims. Unchanged. |
| L297 | - | S09-069 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L303 | - | S09-070 | Fully covered by its claims. Unchanged. |
| L305 | - | S09-071 | "the same idea with a different verb" restates S09-071. Unchanged. |
| L311 | - | S09-141 | Fully covered by its claims. Unchanged. |
| L317 | - | S09-072 | "works the same way conceptually" introduces S09-072 on the same line. Unchanged. |
| L323 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L325 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L327 | - | S09-073 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L329 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L331 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L333 | - | S09-142 | Fully covered by its claims. Unchanged. |
| L337 | - | S09-075 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L339 | - | S09-076 | Fully covered by its claims. Unchanged. |
| L347 | - | S09-077 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L353 | - | S09-078, S09-079, S09-143 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L359 | - | S09-080 | S09-080 covers the list command; the uncovered text is advice on reading its list. Unchanged. |
| L365 | - | S09-081 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L371 | - | S09-082 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L377 | - | none | Scenario instruction; the comparison commands are claimed by S09-101 and S09-116. Unchanged. |
| L379 | - | S09-083 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L383 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L385 | edited | S09-144, S09-084 | Edited (S09-144): the lab availability clause is cut; S09-144 and S09-084 cover the row. |
| L386 | - | S09-145, S09-085 | Fully covered by its claims. Unchanged. |
| L387 | - | S09-146, S09-086 | Fully covered by its claims. Unchanged. |
| L389 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L391 | - | S09-087, S09-147 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L392 | - | S09-088, S09-148 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L393 | - | S09-089, S09-149 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L397 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L399 | - | S09-150 | Fully covered by its claims. Unchanged. |
| L400 | - | S09-090 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L401 | - | S09-151 | Fully covered by its claims. Unchanged. |
| L402 | - | S09-120 | Table cells naming the row; the claim S09-120 covers the reason. Unchanged. |
| L406 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L408 | - | S09-091, S09-152 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L409 | - | S09-153, S09-092 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L410 | - | S09-154, S09-093 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L411 | - | S09-155, S09-156 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L412 | - | S09-157, S09-094 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L413 | - | S09-158, S09-095 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L414 | - | S09-159, S09-160 | S09-159 and S09-160 cover what `apt upgrade` and `apt full-upgrade` can do; the uncovered text is the row title. Unchanged. |
| L418 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L420 | - | none | Quiz question; its answer claim S09-096 covers the package-manager approach. Unchanged. |
| L422 | - | S09-161, S09-096 | Fully covered by its claims. Unchanged. |
| L424 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L426 | - | none | Quiz question; its answer claim S09-097 covers what stays the same. Unchanged. |
| L428 | - | S09-097 | Quiz answer summary restating S09-097. Unchanged. |
| L430 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L432 | - | none | Quiz question; its answer claim S09-098 covers `remove`, `purge` and `autoremove`. Unchanged. |
| L434 | - | S09-098 | Quiz answer: S09-098 covers the removal subcommands; the uncovered text is an instruction. Unchanged. |
| L436 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L438 | - | none | Quiz question; its answer claims S09-099 and S09-163 cover automatic upgrades and the safer workflow. Unchanged. |
| L440 | - | S09-099, S09-162, S09-163 | Fully covered by its claims. Unchanged. |
| L442 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L444 | - | none | Quiz question; its premise (a plan with extra packages) is answered by S09-100 and S09-164. Unchanged. |
| L446 | - | S09-100, S09-164 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L448 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L450 | - | none | Quiz question; its answer claim S09-101 covers the comparison commands. Unchanged. |
| L452 | - | S09-101 | Fully covered by its claims. Unchanged. |
| L454 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L458 | - | none | Exercise scenario; each command it names is claimed in Tasks 1 to 6. Unchanged. |
| L460 | - | none | "the package lists and installed package counts can differ" restates S09-113 (each machine's own list from its configured sources). Unchanged. |
| L462 | - | S09-176 | Fully covered by its claims. Unchanged. |
| L466 | - | S09-165, S09-121, S09-102 | "refresh the package list" introduces the `apt-get update` block and restates S09-055 and S09-165. Unchanged. |
| L472 | - | none | "refresh Homebrew's metadata" introduces the `brew update` block and restates S09-057 and S09-068. Unchanged. |
| L478 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L480 | - | S09-122, S09-103 | Success sign for the refresh, beside S09-122 and S09-103. Unchanged. |
| L482 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L486 | - | none | "read the error" restates S09-042 and S09-106 (a non-root install stops with an error). Unchanged. |
| L492 | - | S09-173 | "preview the plan" introduces the `apt-get install -s` block; restates S09-173 and S09-156. Unchanged. |
| L498 | - | S09-105, S09-174, S09-172 | "read the plan `apt` prints" and "if it does ask" restate S09-156 (the real install prints a plan) and S09-172 (`apt` can install without asking); S09-105 covers `-y`. Unchanged. |
| L504 | - | S09-166 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L510 | - | S09-177 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L516 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L518 | - | S09-106, S09-190, S09-191, S09-107 | Troubleshooting instruction beside S09-106 and S09-107. Unchanged. |
| L520 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L524 | - | none | "Read the plan it prints, and if it asks for confirmation" restates S09-156 and S09-172 for the `sudo apt install tree` block. Unchanged. |
| L530 | - | S09-108 | "install `tree` through Homebrew" introduces the `brew install tree` block; S09-108 covers the outdated-formula behaviour. Unchanged. |
| L536 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L544 | - | S09-109 | Fully covered by its claims. Unchanged. |
| L546 | - | none | Instruction to predict `tree` output for a missing folder; `tree` is not a package-manager command (outside K2). Unchanged. |
| L552 | - | S09-110 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L558 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L560 | - | none | `tree` behaviour, not a package-manager command (outside K2), and unclaimed: pre-existing, not changed here, and the full round's page-wide census raised no omission. Recorded as a follow-up for the next repair owner (claude-cto). Unchanged. |
| L562 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L566 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L568 | - | none | Task 4 question; "Show only the first 20 lines" restates S09-078 (`head -n 20`). Unchanged. |
| L569 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L570 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L572 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L574 | - | none | Task 4 hint restating S09-078 (`apt list --installed`, the `head -n 20` pipe), S09-080 (`brew list`), S09-113 and S09-072 (search) and S09-101 (`htop --version`). Unchanged. |
| L576 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L578 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L580 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L588 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L596 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L598 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L600 | - | S09-112, S09-113 | Summary of the three Task 4 answers, beside S09-112 and S09-113. Unchanged. |
| L602 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L606 | - | S09-123 | Task 5 prompt; the macOS outdated check restates S09-125 and S09-065. Unchanged. |
| L608 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L610 | edited | S09-124, S09-195, S09-196 | Edited (F1). Claims S09-195, S09-124 and S09-196 cover the whole hint. |
| L612 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L614 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L616 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L624 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L632 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L634 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L636 | edited | S09-114, S09-125, S09-192, S09-197 | Edited (omission 1, F1, F2, F6). S09-192, S09-197 and S09-125 cover the macOS sentence; the uncovered text is framing. |
| L638 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L642 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L644 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L655 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L671 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L683 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L685 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L687 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L689 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L691 | - | S09-115, S09-167, S09-168 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L693 | - | S09-169, S09-170 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L695 | - | S09-171, S09-116 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L697 | - | none | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |
| L701 | - | none | Criterion restating S09-130. Unchanged. |
| L702 | - | none | Criterion restating S09-042 and S09-106. Unchanged. |
| L703 | - | none | Criterion naming workflows to compare; states no command purpose. Unchanged. |
| L704 | - | none | Criterion naming update and removal commands; states no command purpose. Unchanged. |
| L705 | edited | S09-193 | Edited (omission 2, F1): the dependency criterion, claimed whole by S09-193. |
| L706 | edited | S09-194 | Edited (omission 2, F1): the version criterion, claimed whole by S09-194. |
| L707 | - | none | Criterion restating S09-177 (`q` quits) and S09-101 (`htop --version`). Unchanged. |
| L708 | - | none | Criterion naming the Task 3 checks (S09-109, S09-110); its error part is the L560 follow-up. Unchanged. |
| L709 | - | none | Criterion naming Task 6, whose claims are S09-115, S09-167 to S09-171 and S09-116. Unchanged. |
| L713 | - | none | "Review the proposed changes before confirming" is an instruction; S09-098 and S09-089 state what removal and upgrade commands can remove. Unchanged. |
| L721 | - | S09-117, S09-118 | Cleanup instruction beside S09-117 and S09-118; S09-071 (`brew autoremove`) and S09-098 (`purge`, `autoremove`) state what the named commands remove. Unchanged. |
| L725 | - | S09-178 | Fully covered by its claims. Unchanged. |
| L726 | - | S09-178 | Fully covered by its claims. Unchanged. |
| L727 | - | S09-178 | Fully covered by its claims. Unchanged. |
| L728 | - | S09-178 | Fully covered by its claims. Unchanged. |
| L729 | - | S09-179 | Fully covered by its claims. Unchanged. |
| L730 | - | S09-179 | Fully covered by its claims. Unchanged. |
| L731 | - | S09-180 | Fully covered by its claims. Unchanged. |
| L732 | - | S09-180 | Fully covered by its claims. Unchanged. |
| L733 | - | S09-181 | Fully covered by its claims. Unchanged. |
| L734 | - | S09-181 | Fully covered by its claims. Unchanged. |
| L735 | - | S09-181 | Fully covered by its claims. Unchanged. |
| L736 | - | S09-182 | Fully covered by its claims. Unchanged. |
| L737 | - | S09-183 | Fully covered by its claims. Unchanged. |
| L738 | - | S09-184 | Fully covered by its claims. Unchanged. |
| L739 | - | S09-185 | Fully covered by its claims. Unchanged. |
| L740 | - | S09-186 | Fully covered by its claims. Unchanged. |
| L741 | - | S09-186 | Fully covered by its claims. Unchanged. |
| L742 | - | S09-186 | Fully covered by its claims. Unchanged. |
| L743 | - | S09-186 | Fully covered by its claims. Unchanged. |
| L744 | - | S09-187 | Fully covered by its claims. Unchanged. |
| L745 | - | S09-187 | Fully covered by its claims. Unchanged. |
| L746 | - | S09-188 | Fully covered by its claims. Unchanged. |
| L747 | - | S09-188 | Fully covered by its claims. Unchanged. |
| L748 | - | S09-189 | Fully covered by its claims. Unchanged. |
| L749 | - | S09-189 | Fully covered by its claims. Unchanged. |
| L753 | - | S09-119 | Uncovered text is an instruction, question, heading, table row title, `<details>` tag, scenario or framing beside the claims on its line; where it names the action of the adjacent block (install, run, check), that block's own command shows it. Unchanged. |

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
