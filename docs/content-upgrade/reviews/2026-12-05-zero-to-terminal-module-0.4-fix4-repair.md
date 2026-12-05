# Files and Directories: repair after fix round 3 (#2278)

Fix round 3 ([record](2026-12-05-zero-to-terminal-module-0.4-fix3-round-record.md), #4211) left one negative. This repair fixes it in the seed and freezes the page for fix round 4. `claude-opus-5-5` (anthropic) wrote the proposal change, the seed and this record in `turn-kd-26-zttfix5`. The page text is unchanged. It was written by `gpt-6.2-sol` (openai), apart from the two lines #4206 changed. The seed keeps the openai author identity, so verifiers and editorial reviewers stay outside both families.

## Parent

- Page blob `dcb488241401d7f332aee993be53f1e7b3494660`, SHA-256 `5565e237148415a471a515c42e41f906ec1df25fbaa91b9846923210719db770`.
- Seed SHA-256 `8696828dde9b4a80fccafd6368f1359eb7c0d88ce6f597950a82072671a3fa9b`: 154 claims, 45 sources.
- [Combined verdicts](2026-12-05-zero-to-terminal-module-0.4-fix3-round-source-verdicts.json) SHA-256 `be4fd3398a27b4c29503e8f405215dc7e0156e3105087f0893c5651794a75993`: 153 SUPPORTED, 1 UNSUPPORTED, no omissions. The set includes the second-family adjudication.

## Negative

| Claim | Line | Class | Disposition |
| --- | ---: | --- | --- |
| ZTT04-ED3-200 | 202 | Link-count field described as "hard links" without a source that defines it | Seed only, so the page bytes are unchanged. Three captures that the seed already retains join the candidates. None is new. |

The claim reads: "Find the entry type, owner, and group before deciding what your account can do. The two rows below are excerpts from a long listing, which can begin with a `total` line. After the mode, `ls -l` displays the number of hard links, then the owner and group."

The adjudicator (`grok-4.7-high`, xai) found two gaps in its only candidate, POSIX `ls`. Each added candidate answers one of them in its retained text:

| Gap | Added candidate | Retained text |
| --- | --- | --- |
| POSIX `ls` names the second field `<number of links>` and never says it counts hard links. | `inode(7)` (man7.org) | "Link count / stat.st_nlink; statx.stx_nlink / This field contains the number of hard links to the file." |
| The same | POSIX Base Definitions, chapter 3 (`basedefs/V1_chap03.html`) | "3.188 Link Count: The number of directory entries that refer to a particular file." and "3.104 Directory Entry (or Hard Link): An object that associates a filename with a file." |
| The opening instruction is not stated: POSIX `ls` points to XBD 4.7, which is not in its capture. | POSIX Base Definitions, chapter 4 (`basedefs/V1_chap04.html`) | 4.7 *File Access Permissions*: access "shall be granted if … the requested access permission bit is set for the class (file owner class, file group class, or file other class) to which the process belongs". |

The repair keeps the page wording rather than narrowing line 202 to "the number of links". Hard links are what this field counts. A page edit would also re-open every claim that cites the page's own blob, and it would need a proof rebind, an editorial call and a smoke check. A candidate change avoids all of that.

## Class census

| Class | Members (line, claim, round-3 verdict) | Disposition |
| --- | --- | --- |
| Link-count field wording | 202 ZTT04-ED3-200 UNSUPPORTED; 453 ZTT04-R-552 SUPPORTED ("Compare the first account name after the link count …") | ED3-200 gains the three candidates above. R-552 already cites `inode(7)` and POSIX chapter 4 and passed, so it keeps its candidates. A fresh verifier can fail a claim whose candidates change. |
| Not members: other "link" words | 209 (`l` means symbolic link, a file type); 347 (workspace "including as a symbolic link"); 565 (`unlink(2)` source title) | These do not describe the link-count field. |

`git grep -n -i -E 'hard[- ]?link|link count|number of links|nlink' -- src/content/docs/prerequisites/zero-to-terminal` lists only 0.4 lines 202, 453 and 565. On line 565 the pattern `nlink` matches inside `unlink(2)`, which the table above lists as a non-member. A site-wide search for "number of hard links" also finds `linux/foundations/system-essentials/module-1.3-filesystem-hierarchy.md` line 317, a diagram label in a module outside this track and outside any source round. It is not a member.

The adjudicator's second gap (the opening instruction) is part of the same claim. The other claims that turn a listing into an access decision already cite more than POSIX `ls`, and all passed round 3. R-271 (line 211) and R-552 (line 453) cite chapter 4. ED3-207 (line 209) cites `path_resolution(7)` and `access(2)`.

## Frozen inventory

- Page unchanged: blob `dcb488241401d7f332aee993be53f1e7b3494660`, SHA-256 `5565e237148415a471a515c42e41f906ec1df25fbaa91b9846923210719db770`.
- Seed SHA-256 `32ad4488bdcd83a12af77f023aafee9f9f56516ade2abfd6dea6d0fc7660327a`, parent `8696828d`: 154 claims and 45 sources (40 retained captures and 5 Git objects).
  - TruffleHog 3.99.0 (release archive SHA-256 `e35ae3fd…`) scanned the seed.
  - All 40 external sources are byte-identical to the parent's.
  - Four claims change. ED3-200 gains the three candidates. ZTT04-001, ZTT04-003 and ZTT04-223 cite the sibling Module 0.5, whose blob changed on `main` since the parent seed (`876d8af1` to `0acd3d61`). The builder rebinds that internal path at HEAD.
- The section-3 packet passes with no `candidate_coverage_gap` and no waiver. It was built with `--prior-seed` (the parent) and `--prior-verdicts` (the set above).
  - It carries 150 claims and re-verifies 4 in one batch, all `source_changed`: ED3-200, ZTT04-001, ZTT04-003 and ZTT04-223.
  - The census scope is `changed`. There are no changed ranges and no removed claims.
  - A shadow census found 0 gaps across the 4 re-verified claims. It strips the page blob and the observation record from each claim's candidates. No verifier was called.
- Lab proof SHA-256 `795c3054eb7daae8f4118d151b42b78476e9e276dfafedd85e005fc9465019d3` is unchanged. `lab_proof.py check` reports it bound to `5565e237…`.
- The editorial review that binds these page bytes is recorded in [2026-12-05-zero-to-terminal-module-0.4-fix3-editorial.md](2026-12-05-zero-to-terminal-module-0.4-fix3-editorial.md): `gemini-4-neon-high`, APPROVE_WITH_NITS, 33/40 and 21/25.
