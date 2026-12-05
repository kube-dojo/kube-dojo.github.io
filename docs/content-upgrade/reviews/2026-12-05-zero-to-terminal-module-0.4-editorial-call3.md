# Final-byte editorial review for Files and Directories

Claude Opus 5.5 (Anthropic), native Claude Code, effort high, dispatch `cto-fa49-ztt04-sol-ed3`, reviewed this page independently of GPT-6.2-Sol (OpenAI). The sealed reply finished at 2026-12-05 03:44:30 UTC and has SHA-256 `0e8e9ae51c3e33ce7c4c0361b158e14be7c8373290b2d9be608b64cfcac3e1c5`.

The reviewer scored the module 34/40 and the lab 21/25, gave APPROVE_WITH_NITS, and confirmed M1 and M2 resolved. The reviewer independently checked the path recovery, permission checks, tilde example, and block execution. All eight optional nits are carried with this record to preserve the reviewed bytes. The local author-side verifier reached T0 with 19 reachable links using the Requests dependency in task scratch.

## Sealed reviewer reply

## Verdict: **APPROVE_WITH_NITS** on `7fc4d9420420ab2cea2af6abbd030f60f5fd8183`

Both call-2 material findings are fixed and I found no new material finding. The module scores **34/40** with two dimensions at 5, so it now passes the rule at `docs/quality-rubric.md:362` (sum at least 33, every dimension at least 4). The exercise scores **21/25**.

### Bindings (all match)

| Item | Brief | Observed |
|---|---|---|
| HEAD | `7fc4d942…8183` | `git rev-parse HEAD` returns the same value |
| Page blob | `0466d72c…4fcf` | Same from `git rev-parse HEAD:<page>` and from `git hash-object` |
| Page SHA-256 | `86045a1a…4b1b` | Same from `sha256sum` and `git show HEAD:<page> \| sha256sum` |
| Proof binding | — | `lab_proof.py check` reports the proof bound to `86045a1a…` |

- **Delta `7801e19a4..HEAD`:** one commit by `codex/cto-fa49-ztt04-sol`. It changes three files: the page (+23/−23), the proof JSON and the call-2 record.
- **Author and reviewer:** gpt-6.2-sol (OpenAI) wrote the page. I reviewed it as claude-opus-5-5 (Anthropic) in native Claude Code, read-only, so the review is cross-family.
- `git status --short` shows 0 entries at the end.

### What I ran
- **Verifier** (`scripts/quality/verify_module.py`): `passed: false`. The only failing gate is `sources_all_reachable`: all 19 URLs returned `fetch_failed` from this host. That means reachability is unknown, not that the sources are wrong. Every other gate passed. It reports 2,040 body words, 6 quiz questions, 6 checkboxes and correct structure order.
- **Author's proof, re-run in a throwaway home** (`env -i HOME=<tmp>`): **PASS**, 11 of 11 blocks and 40 of 40 statements, exit 0, bash 5.3.9. This matches the author's claim.
- **My own learner walkthrough**, using commands the proof does not run, in a separate throwaway home. Each result matched the page:
  - Symptom 1: the failing `cat` gives `No such file or directory`. The fix in the prose, `cat ../appetizers/bruschetta.txt`, reads the bread line, and `pwd` stays in `recipes/desserts`.
  - Symptom 2: the teammate's `cd …/tiramisu.txt` gives `Not a directory`. `ls -ld tiramisu.txt` from `desserts` shows a mode starting with `-`.
  - The old M2 failure path (`cd ..`, then `ls -ld tiramisu.txt`) fails with rc=2. The page no longer suggests that move.
  - Transfer: from `desserts` it prints the coffee line. From `recipes` it gives `No such file or directory`, as the solution predicts.
  - Task 2: `.draft-menu` shows `-rw-r--r--` with umask 022 and `-rw-------` with umask 077.
  - Q3: renaming `env.txt` to `.env` keeps the same mode.
  - Q4: owner bits `r--` block a write even though the group bits are `rw-`.
  - Q6: a directory with `r` but no `x` lists `known`, but `cat` gives `Permission denied`.
  - Q1: tilde expansion behaves as described.
- **Disclosures:** 24 `<details>` and 24 `</details>`, none with `open`.
- **Module 0.3 check** (grep): 0.3 does not contain `cd -`.

### Material findings: M1 and M2, with every related line checked

**M1 (the dotfile access part of outcome O4) is resolved.**
- Task 2 now asks the learner to decide (375): "Does the dot change who can read the file? Find the ownership and permission fields…"
- The solution adds `ls -l .draft-menu` (385). It says access comes from the mode, owner and group, and that "The dot affects the default listing. Access depends on the file and directory permissions." (388)
- Q3 now poses the misconception directly (312): "renaming `env.txt` to `.env` to keep its contents private. Would that change who can read it?" The answer is "It grants no protection against reading" (314).
- Related lines are all consistent: outcome 23, body 187, prompt 189–194, success criterion 547 and the Common Mistakes row at 291 (now `ls -l ~/.bashrc`, so it no longer prints the file).
- The proof adds `test -O` and a regular-file check for block 3.

**M2 (the diagnostic challenge silently depending on staying in `desserts`) is resolved.**
- The challenge intro now says where to stay (474): "Stay in `recipes/desserts` for the diagnostic checks and the transfer that follows."
- The symptom 1 solution gives a direct relative read and says the location does not change (493): "Your working directory stays in `recipes/desserts`."
- Related lines are consistent: 476 ("After task 7"), 506 ("From `desserts`"), 510 (symptom 3 is hypothetical and runs nothing) and 526 ("While still in").
- The proof's block 9 now checks both the relative read and `$PWD`.

### Module scores (D1–D8)

| Dim | Score | Evidence |
|---|---|---|
| D1 Outcomes | **5** | The four outcomes (20–23) use action verbs and are testable. The module now delivers every one, including O4. "Diagnose" (22) and "choose the safer form" (20) are Bloom level 4 or higher. |
| D2 Scaffolding | 4 | The directory definition now comes before the tree (37). Bridges at 123 and 259. A worked example (257–276) comes before practice. No expertise-reversal handling. |
| D3 Active learning | 4 | Body prompts at 57, 105, 154, 189 and 263. Prompt 105 now gives the deciding condition ("a teammate can start from any directory"). Tasks state goals, then the diagnostic challenge and transfer. Prompt 154 is leading (see the nits). The body is reasoning-only (31). |
| D4 Real-world | 4 | kubeconfig without printing it (169), the `.env` rename (Q3), a script started from any directory (105, 118), logs (138). Bounded and accurate, but the exercise is a toy scenario. |
| D5 Assessment | **5** | Every outcome is both practised and assessed (outcome map below). Quiz answers explain why (300, 314, 321, 335). Exercise difficulty progresses. Success criteria 545–550 let the learner check themselves. |
| D6 Cognitive load | 4 | The permission diagram is labelled inline (211–218). The class rule (207) is taught before it is used. Held at 4 by "hard links" (200) and the loosely defined "ordinary permission check" (227, 253, 319, 333). |
| D7 Engagement | 4 | Precise and restrained. Some paragraphs are still choppy strings of short sentences (68, 493). |
| D8 Depth (`[MEDIUM]`) | 4 | Decision tables with "why" columns (114–119, 163–167, 245–251), Common Mistakes with causes and fixes (284–293), and honest limits (253). |
| **Total** | **34/40** | **Passes.** |

### Exercise scores (L1–L5)

| Dim | Score | Evidence |
|---|---|---|
| L1 Scenario | 4 | A handoff note to check (341). Tasks state what to achieve; the commands are in closed solutions. |
| L2 Progression | 5 | Warm-up (tasks 1–3), core (4–6), integration (task 7 sets the location for the challenge), then the "what would break" extension (526). |
| L3 Understanding | 4 | Predictions in tasks 2, 4 and 7, the dot/access decision (375), diagnosis, and "what would break" (526). Tasks 1, 3 and 4 are mostly construction. |
| L4 Hints | 4 | Two tiers for symptoms 1 and 3 (478–483, 512–517). Error guidance at 403. |
| L5 Transfer | 4 | The transfer task is closed (526–539). There is no open-ended challenge. |
| **Total** | **21/25** | **Passes** (every dimension at least 4). |

### Outcome map

| Outcome | Teaching | Practice | Assessment |
|---|---|---|---|
| O1 Paths (20) | 53–64, 70–119 | Task 7 (454), symptom 1 (476–495), transfer (526) | Q1 (298), Q2 (305) |
| O2 Reading files (21) | 121–167 | Task 5 (422–437) | Q5 (326), prompt 154 |
| O3 Permissions (22) | 198–255, 272–276 | Task 6 (439), symptoms 2 and 3 (497, 510) | Q4 (319), Q6 (333), symptom 3 |
| O4 Dotfiles (23) | 171–196 | Task 2 (375–390) | Q3 (312), success criterion 547 |

### Prediction and transfer review
- **Cards:** none. In-body prompts are at 57, 105, 154, 189 and 263.
- **Clause 1:** not applicable (no cards).
- **Clause 2:** passes. Prompt 105 now has its deciding condition, and the task 5 duplicate was removed.
- **Clause 3:** passes in source. All 24 disclosures are closed; rendering is unverified.
- **Clauses 4 and 5:** pass.

### Nits (optional, none blocking)
1. **Success criterion 546** still says "explain the choice if the summary grows", but this delta removed task 5's growth question. The same reasoning is still taught at 138 and 154 and assessed in Q5. Drop the clause or re-point it.
2. **Task 2 solution (388)** does not interpret a typical result. One conditional sentence would help a beginner check themselves, for example: "a mode such as `-rw-r--r--` lets group and others read it if they can traverse the directories."
3. **Terms:** "number of hard links" (200) is undefined for beginners, and 450 calls the same field "link count". "Ordinary permission check" is defined only implicitly (207, 253).
4. **`cd -` (68)** still sits under "Recall the Module 0.3 navigation commands", but 0.3 never teaches it.
5. **Lines 8–10:** "Long-form" and "90–120 minutes" are stale for 2,040 words. The `[MEDIUM]` versus `[QUICK]` tier question is the rubric's separate follow-up.
6. **Wording:** "project root" (261, 497) and "workspace" (341 onwards) name the same directory.
7. **Prompt 154** contains its own answer ("one that shows just the end"). It is now the only body prompt about choosing a reader by file size.
8. **Sources:** capabilities(7) (563) and Logging Architecture (576) back no current page text. This belongs to the source gate.

### Not covered by this verdict
- The run was on this host, not the Killercoda playground.
- Rendered disclosures and the deployed page bytes are unchecked.
- Reachability of all 19 sources is unknown from this host.

Source acceptance, the hosted lab run and the deployed smoke test remain separate stages, and their owner is the stream lead. I made no edits and published nothing.
