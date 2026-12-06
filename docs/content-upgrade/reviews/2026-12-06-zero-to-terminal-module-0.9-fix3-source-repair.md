# Software and Packages source repair for a reduced fix round

The [full source round](2026-12-06-zero-to-terminal-module-0.9-full-source-round.md) judged 184 claims SUPPORTED, 2 UNSUPPORTED and 0 CONTRADICTED on **Software and Packages**, reported 2 omissions, and the receipt builder refused the page with `material_omissions`. This repair resolves the two negatives and the two omissions by cutting or narrowing wording, and reseeds the page with the full-round seed as its parent. [Standing repair scope in #2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

## Frozen inputs and outputs

| Input or output | Value |
| --- | --- |
| Base | main `995433ac4e5c909554fa26c812d2c072cbcb94e1` |
| Lesson before | blob `9d3e0e3c7e74646937c4a75aa156a53f55e83c03`, SHA-256 `1977386b238ab4225174a4f134c91ead065581a432d195d0a811d1bf617fb4f2` |
| Lesson after | blob `0d4c95053193370da885811dc9eec12ad119bc70`, SHA-256 `55e90269548b411a94aa5564a9ecae9d4ead7afc38ddfffdd64f045af33a611f` |
| Lab proof after | blob `957d04ed047210b7778ddaefb42daa16fb5ae900`, SHA-256 `cfb2ae8c46ff0bc11801a9e2b3e165b8708c284726992598c978f2d077e1c8e7` |
| Parent seed | SHA-256 `13bba8eb9bc77e7941d19912a79015cade2690890ad49a90de9ebe86ad44f761` (equals the full-round verdicts' `seed_digest`) |
| Prior verdicts | [`2026-12-06-zero-to-terminal-module-0.9-full-source-verdicts.json`](2026-12-06-zero-to-terminal-module-0.9-full-source-verdicts.json), one verifier identity, no verdict flips |
| Seed after | SHA-256 `5cf5766d1959a3df32bd7b9467104960bcf5fdc08cb236a8634217d38af51ddc`, 188 claims, 75 sources |
| Scratch packet | SHA-256 `20ad75b1144a388dae9afba46363a7640a710f7152b66cb1f96570c9f0ed9efa` |

The builder is main's builder, unchanged. `seed`, `packet` and `batch --batch 1` exited 0. The packet has two coverage gaps, both waived link gaps for the Killercoda scenario link (S09-128 in the frontmatter, S09-176 in the exercise), and no literal gap. The lab proof keeps its 20 blocks and expectations; only `page_sha256` and the line numbers of the blocks after the cut line changed. No capture was added: every candidate is a retained capture of the full round or of the previous repair.

## Dispositions

| Item | Full-round finding | Disposition | Capture text the new wording rests on |
| --- | --- | --- | --- |
| S09-049 (line 182) | No retained source attests `Reading package lists... Done` in the synthetic example. | Cut that line from the synthetic example. The claim text is unchanged; the example now shows only the plan header and package names. | The verifier quoted the extra-packages header from APT `apt-private/private-output.cc` ("The following additional packages will be installed:"). |
| S09-144 (line 386) | Only the page and the lab-proof spec were attached; neither proves that Ubuntu packages `htop` and `tree`. | Cut the clause "as Ubuntu packages `htop` and `tree` in this module's lab". The row now reads "Your distribution packages the tool", a condition for using the pattern rather than a fact about any package; its candidate is apt(8), as for the sibling row S09-146. | None needed for the cut; apt(8): "apt provides a high-level commandline interface for the package management system." |
| Omission 1 (line 636) | "look for the same kinds of detail in the `brew info` summary" asserts that `brew info` shows the same categories as the APT commands. | Narrowed to "On macOS, `brew info` shows a summary of information about `htop`" (new S09-192, Homebrew manual). | Homebrew `docs/Manpage.md` at 7.0.19: "If a formula or cask is provided, show summary of information about it." |
| Omission 2 (line 705) | The criterion said `apt-cache policy` and `brew info` diagnose dependency requirements. | Rewritten to the Task 5 parts that claims support: dependencies from `apt show` or `apt-cache depends`; installed version against the candidate from `apt-cache policy`; on macOS, whether `brew outdated` lists it (new S09-193). | apt(8) show: "Show information about the given package(s) including its dependencies"; apt-cache(8): "depends shows a listing of each dependency a package has"; APT `private-show.cc`: `_("  Installed: ")`, `_("  Candidate: ")`; Homebrew manual: "List installed casks and formulae that have an updated version available." |

No SUPPORTED claim's text, kind or candidate list changed (script check over all 184 SUPPORTED claims: 0 changed). No claim left the inventory. The two new claims are S09-192 and S09-193.

## Census

The classes and their members were computed by script over the whole page from the new seed and the full-round verdicts.

**K1, literal output or availability whose only candidate is the page or the lab-proof spec.** Claims whose candidates are only the page and/or the lab-proof spec: S09-001, S09-126, S09-134, S09-003, S09-129, S09-130 (frontmatter, metadata and outcomes describing this page), S09-037 (this module's own examples), S09-167, S09-169, S09-171 (statements about the page's own synthetic transcripts). All were SUPPORTED and describe the page itself, so they are unchanged. S09-144 was the only member asserting an outside fact; it is cut above. Synthetic output on the page (`text` fences): lines 65-68 (diagram), 87-89 (Go output), 184-187 (S09-049 example, fixed), 259-268 (tree outline, S09-063 SUPPORTED, labelled synthetic), 645-652, 656-668 and 672-680 (Task 6 transcripts A to C, each labelled synthetic or simulated; no claim asserts their bytes as real output, and the full round raised no finding). Unchanged.

**K2, summary or criterion lines that generalize a command's purpose.** Lines outside code fences that name `brew info`, `apt-cache policy`, `apt show` or `apt-cache depends`: L37 (intro, names the commands as examples of a pattern without stating a purpose; no finding), L317 S09-072, L327 S09-073, L339 S09-076, L347 S09-077, L371 S09-082, L412 S09-157/S09-094, L446 S09-100/S09-164, L452 S09-101, L635 S09-114/S09-125/S09-192 (fixed), L690 S09-115/S09-167/S09-168, L692 S09-169/S09-170, L694 S09-171/S09-116, L704 S09-193 (fixed). Every other member is a SUPPORTED claim and is unchanged. The remaining Success Criteria lines and the learning outcome S09-133 make no new command-purpose statement and drew no finding; they are unchanged under the frozen scope.

**Changed-line omission census.** The edited lines are 184-187, 386, 635 and 704 (new numbering). Each non-blank edited line is covered: 184-187 by S09-049's example, 386 by S09-144 and S09-084, 635 by S09-114, S09-125 and S09-192, 704 by S09-193.

## Batch plan for the reduced round

The packet carries 131 verdicts and re-verifies 57 claims in 5 batches (12, 12, 12, 12, 9). Because the full round reported omissions, `census_scope` is `page`: batch 1 censuses the whole page. Changed ranges: 162-204, 381-394, 604-638, 698-708.

| Reason | Count | Claims |
| --- | --- | --- |
| `added` | 2 | S09-192, S09-193 |
| `touched` | 3 | S09-084, S09-114, S09-125 |
| `affected` | 18 | S09-047, S09-048, S09-050, S09-051, S09-052, S09-053, S09-054, S09-145, S09-085, S09-146, S09-086, S09-087, S09-147, S09-088, S09-148, S09-089, S09-149, S09-124 |
| `source_changed` | 34 | S09-001, S09-126, S09-002, S09-127, S09-128, S09-134, S09-003, S09-004, S09-129, S09-130, S09-131, S09-132, S09-133, S09-032, S09-037, S09-049, S09-139, S09-144, S09-156, S09-101, S09-176, S09-121, S09-173, S09-172, S09-166, S09-109, S09-110, S09-167, S09-169, S09-171, S09-116, S09-117, S09-123, S09-119 |

Re-opened SUPPORTED claims: S09-084, S09-114 and S09-125 are `touched` because they share a line with edited text (their own wording is unchanged); the 18 `affected` claims sit in blocks whose text changed; the 32 SUPPORTED `source_changed` claims cite this lesson or its lab proof, whose bytes changed.

Owner of any new negative: the next repair owner under #2278 (claude-cto).
