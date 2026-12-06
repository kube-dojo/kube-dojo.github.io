# Software and Packages source repair for a reduced fix round

The [full source round](2026-12-06-zero-to-terminal-module-0.9-full-source-round.md) judged 184 claims SUPPORTED, 2 UNSUPPORTED and 0 CONTRADICTED on **Software and Packages**, reported 2 omissions, and the receipt builder refused the page with `material_omissions`. This repair resolves the two negatives and the two omissions by cutting or narrowing wording, gives the macOS path of Task 5 a dependency command (review round 1, F1), and reseeds the page with the full-round seed as its parent. [Standing repair scope in #2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

## Frozen inputs and outputs

| Input or output | Value |
| --- | --- |
| Base | main `995433ac4e5c909554fa26c812d2c072cbcb94e1` |
| Lesson before | blob `9d3e0e3c7e74646937c4a75aa156a53f55e83c03`, SHA-256 `1977386b238ab4225174a4f134c91ead065581a432d195d0a811d1bf617fb4f2` |
| Lesson after | blob `e4b849dc0b7eec52dcce58a9f906a5e7e2c7b446`, SHA-256 `6b554a2e5b5e0f734b58cc6138ac22e330fb1b72c010e4f6f9ed879c2a7d6330` |
| Lab proof after | blob `869079a6f2a2b6cb8117eddcb8cbdc07203e2625`, SHA-256 `934523230b3697f8311d4030019a5ce62b23fc5896bc68df370c18288bc4b45f` |
| Parent seed | SHA-256 `13bba8eb9bc77e7941d19912a79015cade2690890ad49a90de9ebe86ad44f761` (equals the full-round verdicts' `seed_digest`) |
| Prior verdicts | [`2026-12-06-zero-to-terminal-module-0.9-full-source-verdicts.json`](2026-12-06-zero-to-terminal-module-0.9-full-source-verdicts.json), one verifier identity, no verdict flips |
| Seed after | SHA-256 `30d09b0881813eaa3003bdaa43474cda03c4c53afc35dd65c0e395f56d1619c2`, 192 claims, 75 sources |
| Scratch packet | SHA-256 `29fb3bcdb634805fdb594120c008fc4b72e99bc360bd316f51b0010daf3687ad` |

The builder is main's builder, unchanged. `seed`, `packet` and `batch --batch 1` exited 0. The packet has two coverage gaps, both waived link gaps for the Killercoda scenario link (S09-128 in the frontmatter, S09-176 in the exercise), and no literal gap. The lab proof keeps its 20 blocks and every expectation. Its `page_sha256` and the line numbers of moved blocks changed, and block 16 (the macOS Task 5 block, `run: skip` because the hosted runner is Ubuntu) has a new hash after `brew deps htop` was added. No capture was added: every candidate is a retained capture of the full round or of the previous repair.

## Dispositions

Line numbers in the first column are the full round's; the lesson lines they now sit on are given in the text.

| Item | Full-round finding | Disposition | Capture text the new wording rests on |
| --- | --- | --- | --- |
| S09-049 (line 182) | No retained source attests `Reading package lists... Done` in the synthetic example. | Cut that line from the synthetic example (now lines 184 to 187). The claim text is unchanged; the example shows only the plan header and placeholder package names. | APT `apt-private/private-install.cc`, function `DoInstall`: `ShowList(c1out, _("The following additional packages will be installed:"), ...)` when `APT::Output-Version` is below 30. The full-round verdict quotes the same function. |
| S09-144 (line 386, now 385) | Only the page and the lab-proof spec were attached; neither proves that Ubuntu packages `htop` and `tree`. | Cut the clause "as Ubuntu packages `htop` and `tree` in this module's lab". The row reads "Your distribution packages the tool", a condition for using the pattern rather than a fact about any package; its candidate is apt(8), as for the sibling row S09-146. | None needed for the cut; apt(8): "apt provides a high-level commandline interface for the package management system." |
| Omission 1 (line 636, still 636) | "look for the same kinds of detail in the `brew info` summary" asserts that `brew info` shows the same categories as the APT commands. | Narrowed to "On macOS, `brew info` shows a summary of information about `htop`" (new S09-192), followed by "`brew deps htop` shows the dependencies of the `htop` formula" (new S09-197, review F1). S09-192 and S09-197 cite the Homebrew manual and the `htop` formula (review F2). | Homebrew `docs/Manpage.md` at 7.0.19: "If a formula or cask is provided, show summary of information about it." and "deps [options] [formula\|cask ...] Show dependencies for formula." homebrew-core `Formula/h/htop.rb`: `class Htop < Formula`, `depends_on "ncurses"`. |
| Omission 2 (line 705, now 705 and 706) | The criterion said `apt-cache policy` and `brew info` diagnose dependency requirements. | Split into two criteria that mirror Task 5, each with its Ubuntu or Debian and its macOS command: dependencies from `apt show` or `apt-cache depends`, or `brew deps` (new S09-193); installed version against the candidate from `apt-cache policy`, or whether `brew outdated` lists it (new S09-194). | apt(8) show: "Show information about the given package(s) including its dependencies"; apt-cache(8): "depends shows a listing of each dependency a package has"; APT `private-show.cc`: `_("  Installed: ")`, `_("  Candidate: ")`; apt_preferences(5): "apt-get selects the version with the highest priority for installation"; Homebrew manual: "Show dependencies for formula." and "List installed casks and formulae that have an updated version available." |
| Review F1 (Task 5 macOS path) | A macOS learner had no command for the dependency part of Task 5. | Hint 1 (line 610) now says one Homebrew command shows a summary, another lists dependencies and a third lists outdated packages (new S09-196); its first clause "One command shows a package's details" replaces "full description" (new S09-195). Hint 2 runs `brew deps htop` between `brew info htop` and `brew outdated htop`. | Homebrew manual, as above; apt(8) show, as above. |

No SUPPORTED claim's text, kind or candidate list changed (script check over all 184 SUPPORTED claims: 0 changed). No claim left the inventory. The new claims are S09-192 to S09-197.

## Census

The classes and their members were computed by script over the whole page from the new seed and the full-round verdicts.

**K1, literal output or availability whose only candidate is the page or the lab-proof spec.** Claims whose candidates are only the page and/or the lab-proof spec: S09-001, S09-126, S09-134, S09-003, S09-129, S09-130 (frontmatter, metadata and outcomes describing this page), S09-037 (this module's own examples), S09-167, S09-169, S09-171 (statements about the page's own synthetic transcripts). All were SUPPORTED and describe the page itself, so they are unchanged. S09-144 was the only member asserting an outside fact; it is cut above. Synthetic output on the page (`text` fences): lines 65-68 (diagram), 87-89 (Go output), 184-187 (S09-049 example, fixed), 259-268 (tree outline, S09-063 SUPPORTED, labelled synthetic), 646-653, 657-669 and 673-681 (Task 6 transcripts A to C, each labelled synthetic or simulated; no claim asserts their bytes as real output, and the full round raised no finding). Unchanged.

**K2, lines that state what a package-manager command does.** Members are every line outside code fences that names a backticked `apt`, `apt-get`, `apt-cache`, `dpkg`, `dpkg-query` or `brew` command (direct), or refers to commands with the word "command" or "commands" (indirect). Headings and table separators are left out. For each member the script removes the text of every claim whose span covers the line; what remains is the uncovered text, and each member gets a disposition for it. 94 members: 4 edited here (L610, L636, L705, L706), 19 fully covered by their claims, 15 whose uncovered text restates a SUPPORTED claim or names a workflow without stating a command purpose, and 56 whose uncovered text is an instruction, question, heading, scenario or framing. Only the 4 edited members changed.

| Line | Reference | Claims on the line | Disposition |
| --- | --- | --- | --- |
| L24 | indirect | S09-129 | Fully covered by its claims. Unchanged. |
| L27 | direct | S09-131 | Fully covered by its claims. Unchanged. |
| L33 | indirect | S09-005 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L37 | direct | none | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L41 | indirect | S09-007, S09-008 | Fully covered by its claims. Unchanged. |
| L79 | indirect | S09-014 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L93 | indirect | none | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L100 | indirect | S09-019 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L104 | indirect | S09-022 | Fully covered by its claims. Unchanged. |
| L121 | direct | S09-029, S09-030, S09-031 | "Those two commands express the same goal" restates S09-029 to S09-031. Unchanged. |
| L123 | indirect | none | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L125 | direct | S09-032 | Fully covered by its claims. Unchanged. |
| L127 | direct | S09-034 | Fully covered by its claims. Unchanged. |
| L131 | direct | S09-037, S09-038 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L135 | indirect | none | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L141 | indirect | S09-041 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L148 | direct | S09-042 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L152 | indirect | S09-045 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L158 | direct | S09-046, S09-137, S09-138 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L160 | indirect | none | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L164 | indirect | S09-047 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L176 | direct | S09-048 | Fully covered by its claims. Unchanged. |
| L182 | direct | S09-049 | Fully covered by its claims. Unchanged. |
| L191 | direct | S09-051 | Fully covered by its claims. Unchanged. |
| L193 | indirect | none | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L207 | direct | S09-055 | Fully covered by its claims. Unchanged. |
| L213 | indirect | S09-056 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L215 | direct | S09-057 | "the Homebrew equivalent of refreshing the catalog" restates S09-057 (`brew update` fetches formula definitions). Unchanged. |
| L227 | indirect | S09-139 | Fully covered by its claims. Unchanged. |
| L283 | direct | S09-066, S09-067 | Fully covered by its claims. Unchanged. |
| L289 | direct | S09-068 | "a similar two-step shape with different verbs" restates S09-068. Unchanged. |
| L297 | direct | S09-069 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L303 | direct | S09-070 | Fully covered by its claims. Unchanged. |
| L305 | direct | S09-071 | "the same idea with a different verb" restates S09-071. Unchanged. |
| L311 | direct | S09-141 | Fully covered by its claims. Unchanged. |
| L317 | direct | S09-072 | "works the same way conceptually" introduces S09-072 on the same line. Unchanged. |
| L323 | indirect | none | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L327 | direct | S09-073 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L333 | direct | S09-142 | Fully covered by its claims. Unchanged. |
| L337 | indirect | S09-075 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L339 | direct | S09-076 | Fully covered by its claims. Unchanged. |
| L347 | direct | S09-077 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L353 | direct | S09-078, S09-079, S09-143 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L359 | indirect | S09-080 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L371 | direct | S09-082 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L379 | indirect | S09-083 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L391 | indirect | S09-087, S09-147 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L392 | indirect | S09-088, S09-148 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L393 | direct | S09-089, S09-149 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L399 | direct | S09-150 | Fully covered by its claims. Unchanged. |
| L402 | direct | S09-120 | Table cells naming the row; the claim S09-120 covers the reason. Unchanged. |
| L408 | direct | S09-091, S09-152 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L409 | direct | S09-153, S09-092 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L410 | direct | S09-154, S09-093 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L411 | direct | S09-155, S09-156 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L412 | direct | S09-157, S09-094 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L413 | direct | S09-158, S09-095 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L418 | indirect | none | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L422 | indirect | S09-161, S09-096 | Fully covered by its claims. Unchanged. |
| L426 | indirect | none | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L428 | indirect | S09-097 | Quiz answer summary restating S09-097. Unchanged. |
| L438 | indirect | none | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L446 | direct | S09-100, S09-164 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L450 | indirect | none | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L452 | direct | S09-101 | Fully covered by its claims. Unchanged. |
| L458 | indirect | none | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L466 | direct | S09-165, S09-121, S09-102 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L472 | indirect | none | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L480 | indirect | S09-122, S09-103 | Success sign for the refresh, beside S09-122 and S09-103. Unchanged. |
| L486 | direct | none | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L492 | direct | S09-173 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L498 | direct | S09-105, S09-174, S09-172 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L504 | indirect | S09-166 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L518 | direct | S09-106, S09-190, S09-191, S09-107 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L524 | direct | none | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L536 | indirect | none | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L566 | indirect | none | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L574 | indirect | none | Task 4 hint restating S09-078 (`apt list --installed`, the `head -n 20` pipe), S09-113 and S09-072 (search) and S09-101 (`htop --version`). Unchanged. |
| L578 | indirect | none | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L600 | direct | S09-112, S09-113 | Summary of the three Task 4 answers, beside S09-112 and S09-113. Unchanged. |
| L606 | indirect | S09-123 | Task 5 prompt; the macOS outdated check restates S09-125 and S09-065. Unchanged. |
| L610 | indirect | S09-124, S09-195, S09-196 | Edited (F1). Claims S09-195, S09-124 and S09-196 now cover the whole hint. |
| L614 | indirect | none | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L636 | direct | S09-114, S09-125, S09-192, S09-197 | Edited (omission 1, F1, F2). S09-192, S09-197 and S09-125 cover the macOS sentence; the uncovered text is framing. |
| L685 | indirect | none | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L691 | direct | S09-115, S09-167, S09-168 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L693 | direct | S09-169, S09-170 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L695 | direct | S09-171, S09-116 | Uncovered text is an instruction, question, heading, scenario or framing; it states no command purpose. Unchanged. |
| L702 | direct | none | Criterion restating S09-042 and S09-106. Unchanged. |
| L703 | indirect | none | Criterion naming workflows to compare; states no command purpose. Unchanged. |
| L704 | indirect | none | Criterion naming update and removal commands; states no command purpose. Unchanged. |
| L705 | direct | S09-193 | Edited (omission 2, F1): the dependency criterion, claimed whole by S09-193. |
| L706 | direct | S09-194 | Edited (omission 2, F1): the version criterion, claimed whole by S09-194. |
| L721 | direct | S09-117, S09-118 | Cleanup instruction beside S09-117 and S09-118. Unchanged. |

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
