# Seed repair after fix round 2: prerequisites/zero-to-terminal/module-0.6-git-basics.md (fix round 3 seed, not accepted)

This repair answers the refused fix round 2 of Zero to Terminal 0.6 "Git Basics" ([round record](2026-12-05-zero-to-terminal-module-0.6-fix2-round-record.md), [verdicts](2026-12-05-zero-to-terminal-module-0.6-fix2-round-source-verdicts.json)) for #2278. It gives the round's only negative, G06-068, candidates for every category its span names. It also closes the 10 carried claims' link gaps under #4205's check. Then it reseeds with the fix-round-2 seed as parent. The repair changes only the seed: the page and the lab proof keep their bytes. The page is **not** source-accepted; fix round 3 runs in a later task.

## Binding

- Parent: seed SHA-256 `3e314258c6650e9cd45bd8003c364def678ad1e714914b7809f4d8dd3eafe011` (139 claims, 75 sources), the seed at main `e21215085a6bb1cbce4199526f84f0ddbd1ba090`. Its complete verdict set, [`2026-12-05-zero-to-terminal-module-0.6-fix2-round-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.6-fix2-round-source-verdicts.json), has SHA-256 `5ef0c74982cabceff490bb8a03c8d5507e82f76a014d083a2927deef1d15768c`. It holds 138 SUPPORTED, 1 UNSUPPORTED and 0 omissions.
- Page, unchanged: blob `d9d7b88b1bc2222c38358ce0ae58681a503da363`, SHA-256 `acbc83f0edf03385600a020a46e7713c51b42db0e927eb0205edfd3a2091da33`.
- Lab proof `scripts/labs/proofs/ztt-0.6-git-basics.json`, unchanged: blob `13e1c711cbfff8cee85f93f1e950fdf1fb7faa66`, SHA-256 `f3f3b051bcc919acf0fde2a75b48358c893f2d70d561cbc97102d3ff9684227c`.
- Seed: SHA-256 `762659499130398a9e7d0b81676e54f62cb2fc40b2c985559ba21ec17268c9cd`, 139 claims, 82 sources (78 external, 7 of them new), parent `3e314258`. Claim IDs, spans and texts are unchanged. 11 claims gain candidates, and G06-025's kind becomes `mixed` for its internal link. No claim or candidate is removed.
- Scratch packet: SHA-256 `4fd158db1eb5e5210e86d201b401fd031d625fc5614f5706241f4e3bfe0c8301`, built with main's builder (literal check of #4177, link check of #4205) and `--prior-verdicts` set to the fix-round-2 verdicts. It exited 0, and no verifier was called.
  - Census scope `changed`, with no changed ranges, because the page bytes are unchanged and the parent set reported no omission. No claim is removed or requested, and no coverage waiver is recorded.
  - 128 claims carried. 11 re-verify, all `source_changed`, in **1 batch of 11**: G06-010, G06-011, G06-025, G06-041, G06-042, G06-066, G06-068, G06-078, G06-079, G06-080 and G06-081. None is `affected`, so the round has no possible verdict flip. Ten of the 11 were SUPPORTED, but a `source_changed` claim has a new claim digest, so a negative on any of them would be a new verdict, not a flip.
  - `coverage_gaps` over the packet: **0 rows** (fix round 2's packet had 12 link rows on these 10 claims).
  - Shadow census (the literal check rerun with the page, the lab proof and sibling pages stripped from every candidate list): 0 literal gaps.

Rebuild the packet from the worktree root with the parent seed from main `e21215085a6bb1cbce4199526f84f0ddbd1ba090`:

```bash
git show e21215085a6bb1cbce4199526f84f0ddbd1ba090:docs/citation-seeds/prerequisites-zero-to-terminal-module-0.6-git-basics.json > "$TMP/parent-seed.json"
python3 -B -m scripts.quality.build_source_receipt packet \
  --seed docs/citation-seeds/prerequisites-zero-to-terminal-module-0.6-git-basics.json \
  --prior-seed "$TMP/parent-seed.json" \
  --prior-verdicts docs/content-upgrade/reviews/2026-12-05-zero-to-terminal-module-0.6-fix2-round-source-verdicts.json \
  --output "$TMP/packet.json"
```

## G06-068 (line 443)

Claim text, unchanged: "A project has generated files, logs, state files, or local credentials". It is the "When It Appears" cell of the patterns table's repository-root `.gitignore` row. Fix round 2's verifier found that its only candidate, `gitignore.adoc`, states build-generated files and none of the other three categories.

**Disposition: candidate repair, page unchanged.** Narrowing the cell would change the page bytes. That would re-open the patterns table (lines 435-447) and every claim that cites the page or the lab proof, and the lab proof, editorial call and deployed smoke would all have to bind the new bytes. Five candidates are added. Two are already retained in this seed; three are new captures:

| Category | Candidate | Stating text |
|---|---|---|
| generated files | `gitignore.adoc` (kept) | "A project normally includes such `.gitignore` files in its repository, containing patterns for files generated as part of the project build." |
| generated files, logs | Pro Git, "Git Basics - Recording Changes to the Repository" (retained; already a candidate of G06-028, G06-029, G06-065, G06-138 and G06-139) | Under "Ignoring Files": "These are generally automatically generated files such as log files or files produced by your build system." / "You may also include a log, tmp, or pid directory; automatically generated documentation; and so on." |
| local credentials | GitHub, "Removing sensitive data from a repository" (retained; already a candidate of G06-031, G06-062, G06-063, G06-085 and G06-089) | "If the sensitive data is likely to be found in a file that should not be tracked by git, add that filename to .gitignore (and make sure to commit and push that change to .gitignore so other developers are protected)." / "If the sensitive data is a secret, such as a password, token, or credential, first revoke or rotate the secret." |
| state files, logs, local credentials | GitHub's `Terraform.gitignore` template at `github/gitignore` commit `34e7fdd2349595fbbdfa2fb4958a1bd2fb0d9303` (new, raw file) | "# .tfstate files" `*.tfstate` `*.tfstate.*` / "# Crash log files" `crash.log` `crash.*.log` / "# Exclude all .tfvars files, which are likely to contain sensitive data, such as # password, private keys, and other secrets. These should not be part of version # control as they are data points which are potentially sensitive and subject # to change depending on the environment." |
| state files | HashiCorp, Terraform "State" (new) | "By default, Terraform stores each workspace's state in a local file named terraform.tfstate, and a backup of the previous state in terraform.tfstate.backup." / "Avoid storing your state in a version control system or other storage solution that does not support Terraform state locking and secure access control, because doing so can result in data loss or exposure of secrets stored in the state file." |
| the template's standing; repository root | GitHub, "Ignoring files" (new) | "You can create a .gitignore file in your repository's root directory to tell Git which files and directories to ignore when you make a commit." / "GitHub maintains an official list of recommended .gitignore files for many popular operating systems, environments, and languages in the "github/gitignore" public repository." |

Each quote is a literal excerpt of a retained capture. Line breaks are shown as spaces, `/` separates non-adjacent excerpts, and `#` marks the template's comment lines. The page's "state files" are Terraform state: line 396 names "Terraform state", and the example ignore file at lines 417-419 ignores `*.tfstate` and `*.tfstate.backup` under "Ignore terraform state files". Whether the candidates support the cell is fix round 3's verifier's call.

## Link gaps (10 carried claims, 12 rows)

Fix round 2's packet reported these rows in a no-write run of the builder's `coverage_gaps`. Each claim now cites exactly the URL its line links. Four of those pages are new captures. Three were already retained in the seed for other claims. One is an internal page.

| Claim | Line | Linked target (gap) | Candidate added |
|---|---:|---|---|
| G06-010, G06-011 | 59 | `https://git-scm.com/docs/gitglossary` | Retained rendered capture (candidate of G06-012 and G06-056), snapshot `sha256:f4e2c8f70ea2…` |
| G06-025 | 121 | `../module-0.5-editing-files/` | Internal page `src/content/docs/prerequisites/zero-to-terminal/module-0.5-editing-files.md`, blob `c6fb3328b0541814a6da2f722fe49388d452cb6c` (also cited by G06-004, unchanged at HEAD). The claim's kind becomes `mixed`. |
| G06-041, G06-042 | 295 | `https://git-scm.com/docs/git-restore` and `https://git-scm.com/docs/git-rm` (two rows each) | New rendered captures of both pages. git-restore: "Specifying --staged will only restore the index." git-rm (`--cached`): "Use this option to unstage and remove paths only from the index. Working tree files, whether modified or not, will be left alone." The pages say "git-restore last updated in 2.55.0" and "git-rm last updated in 2.50.0", each followed by "→ 2.56.1 no changes". |
| G06-066 | 424 | `https://git-scm.com/docs/gitignore` | Retained rendered capture (candidate of G06-064 and G06-065), snapshot `sha256:06e65d3d6476…` |
| G06-078 | 467 | `https://github.com/progit/progit2/blob/a013e3230a1207cfa5ae94d28ba7d2021063c337/book/01-introduction/sections/history.asc` | New capture of that github.com page; it renders the file: "In 2005, the relationship between the community that developed the Linux kernel and the commercial company that developed BitKeeper broke down, and the tool’s free-of-charge status was revoked." |
| G06-079 | 468 | `https://github.com/git/git/blob/a018953688f1b10bddf91bff8747068f5f4746a4/README.md` | New capture of that github.com page; it renders the README: "The name "git" was given by Linus Torvalds when he wrote the very first version." |
| G06-080, G06-081 | 469 | `https://github.com/git/git/blob/a018953688f1b10bddf91bff8747068f5f4746a4/Documentation/object-format-disclaimer.adoc` | Retained capture of that github.com page (candidate of G06-126 and G06-135), snapshot `sha256:042b43e43e5e…` |

Every claim keeps all of its previous candidates, including the source its fix-round-2 verdict quoted, and the new candidate is appended after them.

## New captures

All seven were taken with the builder's `capture()` (`scripts.fetch_citation._fetch_once`) at 2026-12-05 16:37 UTC. Every domain is on the committed allowlist (tier `upstream`, and tier `vendor` for developer.hashicorp.com). Each is HTTP 200 and untruncated, and the seed's secret scan (TruffleHog 3.99.0) made no redaction.

| Retrieval URI | Snapshot |
|---|---|
| `https://git-scm.com/docs/git-restore` | `sha256:52daa71f781af4def6a133c6e6a8a9701bd582a1f3559a19068beaec9a98b0e1` |
| `https://git-scm.com/docs/git-rm` | `sha256:ef8589cdb4913f21870903166143241bafd9dbe4f4f8d5435e1558f23637c936` |
| `https://github.com/progit/progit2/blob/a013e3230a1207cfa5ae94d28ba7d2021063c337/book/01-introduction/sections/history.asc` | `sha256:c1b6de6a0f00492b8864267cd386c2479ce117db548742f2bfabfb4542149fb8` |
| `https://github.com/git/git/blob/a018953688f1b10bddf91bff8747068f5f4746a4/README.md` | `sha256:22ebfbb77c3c4fcab42a51f31ca0ee73bba1ff34e74a97d5545d36a9805c8d0c` |
| `https://raw.githubusercontent.com/github/gitignore/34e7fdd2349595fbbdfa2fb4958a1bd2fb0d9303/Terraform.gitignore` | `sha256:9a28c8ff77f38c3117921615ff1a09cc15626f80af54cfd33e30db52c1b78215` |
| `https://developer.hashicorp.com/terraform/language/state` | `sha256:603eb4b6344130fa6e1e922bc162bb7947e3fc0d167ec9df4ee6ba2f0b71a22b` |
| `https://docs.github.com/en/get-started/git-basics/ignoring-files` | `sha256:24e80435f1822f8abeb68f200df3d9e8e36fec4f8d47805be9fdd3186d5e0ff0` |

## Class census

**Link class** (a claim's span line links a page that no candidate captures): the builder's `coverage_gaps` is the census. Over fix round 2's packet it reported 12 rows on the 10 claims above and no others. Over the new packet it reports 0 rows, so no member is skipped or waived.

**G06-068 class** (a span that names file categories which no candidate states for ignore rules). The search covered every line from 396 to 481 that names generated files, logs, state, caches, credentials or local configuration.

| Line | Statement | Disposition |
|---:|---|---|
| 443 | G06-068 | Repaired above. |
| 444 | G06-069 "Git may stage files the learner forgot existed, including generated files or local configuration." | Carried SUPPORTED (`affected` in fix round 2, re-verified then); its candidate is `git-add.adoc`. |
| 480 | G06-085 (fix cell: `git rm --cached`, then "add a suitable `.gitignore` pattern") | Carried SUPPORTED (`affected` in fix round 2). The row's cause cell, "Build outputs and logs sit beside source files …", is an unclaimed scenario premise, as the fix-round-1 repair recorded. |
| 398, 424, 431 | G06-060, G06-061, G06-064, G06-065, G06-125 | Carried SUPPORTED; they state ignore-rule behaviour, not file categories. G06-065's `*.log` example cites Pro Git "Recording Changes" and `gitignore.adoc`. |
| 396 | "Build directories, logs, local cache files, operating system metadata, editor swap files, downloaded dependencies, Terraform state, and private environment files can appear beside source files." | Unclaimed framing. The character census of the previous repair (#4220) listed it as an uncovered run, and that repair's class C table put it under "Framing and pedagogy" ("Not factual claims"). Three whole-page verifier censuses (round 1, fix rounds 1 and 2) reported no omission on this line. This repair adds no claim here: a claim would need captures for every category in the list, and none of the categories is a negative. |
| 406-422 | The example ignore file, its comments and patterns | Code example, not claimed. |
| 437, 461 | "keep generated or sensitive files out of the repository"; "Use `.gitignore` before local files pile up …" | Framing and advice, not claimed. |

## Page evidence

The page bytes are unchanged (SHA-256 `acbc83f0…`), so this repair renews no page evidence. Each of the three items below binds those bytes and stays valid:
- Editorial: [`2026-12-05-zero-to-terminal-module-0.6-editorial-call4.md`](2026-12-05-zero-to-terminal-module-0.6-editorial-call4.md), Neon `APPROVE`, 33/40 for the module and 21/25 for the lab, at page SHA-256 `acbc83f0…`.
- Lab: **Lab proofs on kind** run 47536927814, PASS with 82 of 82 statements. The unchanged proof (`f3f3b051…`) binds `page_sha256` `acbc83f0…`.
- Deployed smoke: [`2026-12-05-zero-to-terminal-module-0.6-fix2-deployed-smoke.json`](2026-12-05-zero-to-terminal-module-0.6-fix2-deployed-smoke.json), from Pages run 47537756608 at main `c2e1568bd978061a9c4884d1ee3d0a05bde74a2d`, page digest `acbc83f0…`, HTTP 200 and 7 of 7 checks.

## Review of record

Round 1: `gemini-4-neon-high` (google, AGY), a low-tier red-team pass at `a9b9f929ad3dca77b0a6619448927ae8f78cb39f`, returned APPROVED. It checked the record's 24 source quotes (16 for G06-068 and 8 for the link-gap captures) against the seed text and rebuilt the packet byte for byte. It also confirmed zero coverage gaps and the counts. Its one finding, F1 (P3), said the line 396 row misstated #4220's class C table. The records-only commit after the approval fixes it.

## Evidence archive

`ztt06fix4-evidence.tar.gz` in this task's artifacts holds the 78 retained captures of the new seed, the seven new raw captures, the claim proposals, the parent seed, the scratch packet, the tools and this record's inputs. Pass its retained captures as `--captures-dir` for the receipt.
