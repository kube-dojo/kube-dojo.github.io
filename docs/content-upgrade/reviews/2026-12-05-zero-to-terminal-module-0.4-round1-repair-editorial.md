# Files and Directories final-byte editorial review

Claude Opus 5.5 (Anthropic), native Claude Code, effort high, reviewed the
complete page at `27ab227dab5305fdda4fd1c80ae18ee2e2321368`. The authors are GPT-6.1 Terra
and GPT-6.2 Sol (OpenAI). Branch-bound dispatch `turn-kd-26-ztt04fix2-ed-confirm`
finished at `2026-12-05T07:41:06.913261+00:00` with run nonce
`834a1d497b014bc3ae0f4364e69b7e88`. The dispatcher-verified reply SHA-256 is
`f65078eb2e1cbf206e34e43ac709184560290703362c2221293f2de42858dd49`.

The initial read-only call `turn-kd-26-ztt04fix2-ed` completed at the previous
revision. Its sealed reply SHA-256 is `6088c5d900ab6995bc9fe66a522e9c63a34363567e7cf21422827d4c276c08b3`.
The dispatcher withheld retrieval with `not_a_done_review` because that
call lacked a branch binding. The parent authorized the branch-bound
replacement. The first call contributed no judgment to this record.

The second launch delivered the full-page NEEDS_CHANGES judgment, which is
preserved with both findings in the [findings record](2026-12-05-zero-to-terminal-module-0.4-round1-repair-editorial-findings.json).
The reply below is the authorized editorial fix confirmation at the repaired
page bytes.

## Verbatim editorial reply

## Verdict: **APPROVE_WITH_NITS** on `27ab227dab5305fdda4fd1c80ae18ee2e2321368`. 0 material findings.

Both findings from the previous call (M1 and M2) are fixed, and the fixes add no scored regression. I confirm the prior scores: **33/40** for the module and **21/25** for the exercise. This is a read-only editorial confirmation. It is not the PR's review of record, it gives no source verdict, and it approves no merge or deployment.

### What was examined

| Item | Brief | Observed (command) |
|---|---|---|
| Revision | `27ab227d…2321368` | Same (`git rev-parse HEAD`) |
| Page blob | `0dd82f111f919dce8aa1172af1728acc48ca2224` | Same (`git rev-parse HEAD:<page>`, `git hash-object`) |
| Page SHA-256 | `c48737e2…a746` | Same (`sha256sum`). The page has 586 lines. |
| Seed SHA-256 | `65b86293…8572a` | Same (`sha256sum docs/citation-seeds/prerequisites-zero-to-terminal-module-0.4-files-and-directories.json`) |
| Proof SHA-256 | `2897b4fd…2fd5` | Same (`sha256sum scripts/labs/proofs/ztt-0.4-files-and-directories.json`) |

- **Author and reviewer:** OpenAI wrote the page (GPT-6.2 Sol is the commit author of `2b94e22a4`). I reviewed it as Claude Opus 5.5 (Anthropic) in native Claude Code, read-only, so the review is cross-family.
- **What I read:** the whole current page, the page diff from `15315a0b5` to `HEAD` (four lines changed: 229, 337, 347 and 525), and the prior findings record `docs/content-upgrade/reviews/2026-12-05-zero-to-terminal-module-0.4-round1-repair-editorial-findings.json`.
- **Worktree:** `git status --short` shows 0 entries at the end.

### Digest and binding checks I ran

- **Seed binding:**
  - `page_sha256` is `c48737e2…`, `page_blob` is `0dd82f11…` and `page_commit` is `2b94e22a4`. `git rev-parse 2b94e22a4:<page>` returns `0dd82f11…`.
  - The seed has 154 claims and 45 sources. All 45 distinct `candidate_source_refs` are keys in `sources`.
  - **Literal check (my own script):** every one of the 154 `claim_text` values occurs in the page, and each one falls inside its `line_start`–`line_end` range. Result: 0 missing, 0 out of range.
- **Parent lineage:**
  - The seed's parent `seed_digest` `5afffd7e…7ff de` equals the SHA-256 of the seed at `31d45c627`, the merged round-one repair (#4171).
  - The parent `page_digest` `86045a1a…4b1b` equals the SHA-256 of the page at `31d45c627`.
  - So the parent is the original round-one seed, as the brief states.
- **Proof binding:** `lab_proof.py check` reports the proof bound to `…module-0.4-files-and-directories.md (c48737e2…a746)`, with 11 blocks, rc=0.
- **Proof run:** `lab_proof.py run` in a fresh `env -i` home (bash 5.3.9, uid 1000, not root) gives **PASS on 11/11 blocks and 41/41 statements**, rc=0.
  - My first attempt failed at `cd ~` because I had not created the scratch `HOME` directory. That was my harness error. The page was not at fault, and the rerun with the directory in place passed.
- **Module verifier** (`scripts/quality/verify_module.py`): `passed: false`, tier T3.
  - The only failing gate is `sources_all_reachable`, with 22/22 `fetch_failed`. This sandbox has no network access, so source reachability is unknown here, not failed.
  - Every other gate passed: 2,032 body words, 6/6 quiz questions with details, 6 checkboxes and correct section order.

### M1: fixed

- **Taught before the quiz:** line 229 now reads "Directory `x`, called search permission, lets you enter the directory or look up a name inside it." This comes before Q6 (335) and symptom 3 (513). The table at line 226 and line 295 keep calling the same bit "traverse/enter", so the learner now has both names for one letter.
- **Q6 feedback (337) answers both parts:**
  - "You can list the entry names." answers part one.
  - "Opening a known file inside fails because the directory lookup requires search permission (`x`), which this group lacks." answers part two.
  - It then gives a check the learner can run: "Use `ls -ld` to check the mode on the directory entry itself."
- **Symptom 3 (525) can now be acted on:** "Use `ls -ld` on the containing directory to check its search (`x`) bit for Sam's class too."
- **My own behavior checks:** these used a scratch directory, and only the owner class could be tested.
  - A `dr--------` directory lists `known` with both plain `ls` and `ls --color=always`.
  - `cat q6/known` gives `Permission denied`.
  - `ls -l` shows `-????????? ? ? ? ?`.
  - I could not create a second account, so the group-class case rests on the sources:
    - **path_resolution(7) and chdir(2):** both say "Search permission is denied" gives EACCES. They are in the seed.
    - **GNU Mode Structure, retained capture:** for a directory, read means "permission to list the contents of the directory".

### M2: fixed

- **Line 347:** "If the playground opens as root, try `su - ubuntu` to switch to the Ubuntu account. If the switch fails, use a Linux terminal where Bash already runs as an ordinary user."
  - This gives a command the learner can run and a fallback if it fails.
  - The switch is limited to the case where the playground opens as root.
- **Consistency:** the same playground and command appear in Module 0.5 at line 93 ("If it opens as root, `su - ubuntu` switches to its existing unprivileged account") and in Module 0.3 at line 46.
- **Source:** claim ZTT04-R-350 binds the sentence to su(1). Its retained capture says su "allows commands to be run with a substitute user and group ID", and `-, -l, --login` starts "a login shell with an environment similar to a real login".
- **Stays within the proof:** the switch is prose, not a Bash block. It falls outside the 41 proved statements, and the setup block still starts with `cd ~`, so a login shell changes nothing that follows.
- **Not verified:** like the author, I did not run the hosted playground. Whether the `ubuntu` account exists there, and whether root needs no password, is unchecked. The retained su(1) text says su uses PAM and does not state the root case. The fallback sentence covers a failure either way.

### Effect on outcomes, progression, quiz and practice

| Outcome | Teaching | Practice | Assessment | Change |
|---|---|---|---|---|
| O1 Paths (20) | 37–121 | Tasks 3 and 7, symptom 1, transfer | Q1, Q2, prompts 57 and 107 | None |
| O2 Reading (21) | 123–169 | Task 5 | Q5, prompt 156 | None |
| O3 Permissions (22) | 200–257 (now names search at 229), 274–278 | Task 6, symptoms 2 and 3 (525 now actionable) | Q4, Q6 (337 now answers both parts) | Better |
| O4 Dotfiles (23) | 173–198 | Task 2 | Q3, prompt 191 | None |

- **Progression:** the order of warm-up, core, integration, diagnosis and transfer is unchanged.
- **Setup:** it no longer stalls a learner who arrives as root.
- **Disclosures:** none were added or removed.

### Module scores (D1–D8), confirmed

| Dim | Score | Note |
|---|---|---|
| D1 Outcomes | 5 | Unchanged |
| D2 Scaffolding | 4 | Unchanged. The search term is introduced before it is used. |
| D3 Active learning | 4 | Unchanged |
| D4 Real-world | 4 | Unchanged |
| D5 Assessment | 4 | Q6 is fixed. Kept at 4 because no assessment item asks the learner to decode a mode string (N13), and the Q4 feedback still does not say "No" (N11). |
| D6 Cognitive load | 4 | "Search permission" is now defined. "Hard links" and the two tilde phrasings are still undefined (N3, N10). |
| D7 Engagement | 4 | Unchanged |
| D8 Depth `[MEDIUM]` | 4 | Unchanged |
| **Total** | **33/40** | Every dimension is at least 4, the total is at least 33, and D1 is 5. |

### Exercise scores (L1–L5), confirmed

L1 4, L2 5, L3 4, L4 4, L5 4, for **21/25**. The symptom 3 solution is now actionable, and the hint is unchanged.

### Prediction and transfer review

- The page has 0 cards. The in-body prompts at 57, 107, 156, 191 and 265 are unchanged.
- Clauses 1 and 4 do not apply because there are no cards. Clauses 2, 3 and 5 pass in the source, as in the previous call. Prompt 156 still gives away its answer (N7).
- I did not check the rendered page.

### Optional nits (not material)

**Kept from the previous call:** N1 (549), N2 (390), N3 (202 and 453), N5 (8–10), N6 (263, 500 and 343), N7 (156), N8 (566 and 582), N9 (29), N10 (55 and 300), N11 (323), N12 (211) and N13 (Q4, Q6 and symptom 3 give modes only in words).

**New in this call:**
- **N14, line 347:** "the Ubuntu account" — the account is named `ubuntu`, in lower case. Module 0.5 at line 93 says "its existing unprivileged account". Either wording would be clearer.
- **N15, line 525:** "for Sam's class" — the directory's owner and group can differ from the file's, so Sam's class for the directory has to be worked out from the directory's own entry. Line 229 also says that every parent directory needs `x`, not only the containing one. The diagnostic still works as written.
- **N16, lines 278 and 295:** these still say "execute bits" and "enter or traverse" without the "search" label. Line 229 links the terms, so this is a style point only.

### Limits of this call

- Source reachability is unknown from this sandbox (22/22 `fetch_failed`).
- I did not run the Killercoda playground, check the rendered page or run a full-site build.
- I could not run the group and others class cases because this environment has a single account. Those cases rest on the retained sources.
- I made no edits and no GitHub writes. My scratch directories were under the system temporary directory and I removed them.

---

- **Current page SHA-256:** `c48737e29d5b068494229cf40eeacf37cb57400d6cd11bd707ed819ae242a746`
- **Editorial verdict:** **APPROVE_WITH_NITS**
- **D1–D8:** 5, 4, 4, 4, 4, 4, 4, 4, for a total of **33/40**
- **L1–L5:** 4, 5, 4, 4, 4, for a total of **21/25**
- **Material findings:** **0**