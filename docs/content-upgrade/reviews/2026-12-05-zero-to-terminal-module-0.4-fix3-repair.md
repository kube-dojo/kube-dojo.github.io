# Files and Directories: repair after fix round 2 (#2278)

Fix round 2 ([record](2026-12-05-zero-to-terminal-module-0.4-fix-round-record.md), #4204) left two negatives. This repair fixes both and freezes the page for fix round 3. `claude-opus-5-5` (anthropic) wrote the page edit, the proposal changes, the seed and this record in `turn-kd-26-ztt04fix3`. The rest of the page and its proposals are by `gpt-6.2-sol` (openai). The seed keeps that author identity, so verifiers and editorial reviewers stay outside both families.

## Parent

- Page blob `0dd82f111f919dce8aa1172af1728acc48ca2224`, SHA-256 `c48737e29d5b068494229cf40eeacf37cb57400d6cd11bd707ed819ae242a746`.
- Seed SHA-256 `65b86293d25c2918616d0628b1fb8c1151d63160aa287b23cf0686658ef8572a`: 154 claims, 45 sources.
- [Combined verdicts](2026-12-05-zero-to-terminal-module-0.4-fix-round-source-verdicts.json) SHA-256 `65f1b258e528ad64136bca4c5d45d0594a08aa6dcd7c4b5fe32f8c02e95ebf7f`: 152 SUPPORTED, 2 UNSUPPORTED, no omissions.

## Negatives

| Claim | Line | Class | Disposition |
| --- | ---: | --- | --- |
| ZTT04-R-424 | 321–323 | Owner-before-group permission precedence | Seed only; the page bytes are unchanged. The retained POSIX Base Definitions chapter 3 capture (`basedefs/V1_chap03.html`, already in the seed) joins the candidates. Its 3.150 *File Owner Class* sends an owner to the owner class. Its *File Group Class* entry places a process there only "if the process is not in the file owner class" and a group ID matches. 3.151 *File Permission Bits* uses each part of the mode with the corresponding class. The verifier missed exactly this owner exclusion in `path_resolution(7)` and chapter 4. |
| ZTT04-R-350 | 347 | Third-party playground link with no admissible source | Link and root-switch sentence cut. The setup keeps "Use Bash as an ordinary user in a Linux terminal". It adds a conditional root check: `id -u` prints the user ID the shell runs as, and `0` means root (POSIX `id`, `capabilities(7)`). The learner then switches with `su -` and the account name (`su(1)`) or uses another terminal. Module 0.5 is no longer a candidate. All new sources were already retained in the seed. |

The playground disposition follows turn-kd-26's ruling on this task (option 1, 2026-12-05). Round 2 had refused the link even with `su(1)` and the sibling Module 0.5 as candidates. Module 0.5 in turn cited this page's route, so the support was circular. No allowlisted capture describes the third-party URL, and claude-cto's standing decision treats that service as a lab link, never a factual source. The KubeDojo lab scenario for this module teaches copying, moving, deletion and mode changes. This page teaches none of those, so the scenario cannot replace the link.

## Class census

Lines are those of the repaired page, which keeps every line number.

| Class | Members (line, claim, round-2 verdict) | Disposition |
| --- | --- | --- |
| Owner-before-group permission precedence | 209 ZTT04-ED3-207 SUPPORTED; 211 ZTT04-R-271 SUPPORTED; 237 ZTT04-107 and ZTT04-R-297 SUPPORTED; 321–323 ZTT04-R-424 UNSUPPORTED; 453 ZTT04-R-552 SUPPORTED; 518 ZTT04-R-617 SUPPORTED; 525 ZTT04-R-624 SUPPORTED | R-424 gains the chapter 3 candidate. Line 237 said "The group segment `r--` means group members can read but not write". That is false for an owner who also belongs to the group, because the owner bits apply to that account, and quiz 4 teaches exactly this case. It now reads "group members other than the owner". ZTT04-107 and ZTT04-R-297 follow the text and gain the chapter 3 candidate. The other members are correct, passed, and keep their candidates, because a fresh verifier can fail a claim whose candidates change. Lines 245 and 249–250 describe class bits and stay true for an owner in the group. The diagram at 213–220 makes no precedence claim. |
| Third-party playground link with no admissible source | 0.4: 347 ZTT04-R-350 UNSUPPORTED. 0.5: line 80 on #4198 head `377eab5c3`, line 89 on `main` | 0.4: cut, as above. 0.5 is outside this task's owned paths. turn-kd-26 gave its repair the same ruling. If #4198 lands with the old wording, the 0.5 residual belongs to that lane. |
| Related, a different class: links to KubeDojo's own lab scenarios | 0.3 lines 9 and 16; 0.8 lines 9 and 16; 0.9 lines 9, 16 and 492 | Not members. These links point to KubeDojo scenarios that the `kubedojo-labs` repository documents, as accepted 0.3 shows. They are outside this task. |

`git grep -n -i 'killercoda.com/playgrounds' -- src/content/docs` found exactly the two members listed above.

**Process miss.** The first census matched the precedence vocabulary (triplet, class, middle bits) and missed line 237's "group members" wording. The review of record on head `20b908c8` found it (finding `ztt04-group-mode-example`, P3). A second sweep for "group members", "members of", "belong to" and "Group and others" found no further member.

## Material cut

| Cut | Effect on the outcomes |
| --- | --- |
| The optional third-party playground link and its root-switch instruction | None of the four outcomes depends on it. Module 0.3, the prerequisite, already carries its own lab, so a learner reaches this exercise with a terminal. The new `id -u` check keeps the ordinary-user guard and works in any Linux terminal. |

## Frozen inventory

- Page blob `dcb488241401d7f332aee993be53f1e7b3494660`, SHA-256 `5565e237148415a471a515c42e41f906ec1df25fbaa91b9846923210719db770`. Only lines 237 and 347 changed.
- Seed SHA-256 `8696828dde9b4a80fccafd6368f1359eb7c0d88ce6f597950a82072671a3fa9b`, parent `65b86293`: 154 claims and 45 sources (40 retained captures and 5 Git objects).
  - TruffleHog 3.99.0 (release archive SHA-256 `e35ae3fd…`) scanned the seed.
  - Every external source equals the parent's.
  - Only claims cite new Git objects. These are the page itself and the siblings 0.2, 0.3 and 0.5, which changed on `main` since the parent seed.
- The section-3 packet passed with no `candidate_coverage_gap` and no waiver. It carries 120 claims and re-verifies 34 in three batches (12, 12 and 10).
  - 14 are `source_changed`: R-424, R-350, ZTT04-107 and R-297, plus ten whose internal candidates rebind at HEAD.
  - 20 are `affected`. The line-237 edit sits in "Reading Permission Strings from `ls -l`", which has no subsection, so the builder re-opens the whole section (lines 200–258, 18 claims). R-451 and R-458 are in the edited setup block (lines 345–358).
  - The census scope is `changed` and no claim was removed. A shadow census found no gaps; it strips the page and the observation record from the candidates. No verifier was called.
- Lab proof SHA-256 `795c3054eb7daae8f4118d151b42b78476e9e276dfafedd85e005fc9465019d3` rebinds to the new page. The blocks are unchanged. A local `lab_proof.py run` passed 41 of 41 statements on GNU Bash 5.3.9 with a scratch `HOME`. As an ordinary user, `id -u` printed `1000`.
