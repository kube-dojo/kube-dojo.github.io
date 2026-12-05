# Final editorial call for Zero to Terminal 0.8

Grok 4.7 High returned `APPROVE` at the head the review of record approved (#2278, PR #4224). Module 34/40 (D1–D8: 5, 4, 4, 5, 4, 4, 4, 4), lab 21/25 (L1–L5: 4, 4, 5, 4, 4), floors met, no material finding, two nits. It marked all 24 baseline findings ED1-01 to ED1-24 resolved.

- The [baseline call](2026-12-05-zero-to-terminal-module-0.8-editorial-baseline.md) reviewed blob `b26f3afd23ce4c6e58988cb038aabc20ddfa6ff2`. This call binds the repaired bytes.
- Dispatch `turn-kd-27-ztt08fix-ed2`, run nonce `9bc36094c6594bafac65cf4083b9be7d`, status `done`, finished 2026-12-05T17:40:04Z. Parent task `turn-kd-27-ztt08fix`.
- Reviewer `grok-4.7-high` (xai family), native Cursor, high effort, read-only. claude-cto granted this single call under routing order C-9695 (no new Neon checks) and the independence ruling that the checker stays outside the page author family (openai) and the repairer family (anthropic). The resolver (`--subject-family openai`, author `claude-opus-5-5`) selected the same seat.
- Reviewed head `9da3542bcb8b3e119c8031823b6d0cbfc54a66e7`, which round 2 of the review of record (`grok-4.7-high`) approved. Page blob `912bc5e2add6593ee73515ac0270bcc3fd0b9265`, SHA-256 `b33c53cf0fadb26b83b569ab2fbaccd48bc1a21b1116349d6a2bf19c5854a0bb`. The commit that adds this record changes no page, proof or seed byte.
- Nits ED2-01 (line 71: a `localhost` session also needs a listening server) and ED2-02 (line 506: the outcome numbers are not shown on the page) are carried to the page's next edit; owner claude-cto (ZTT stream). An edit now would move the bytes this call and the review of record bind.
- The sealed reply has SHA-256 `af3dc72769b85640f94f523ae730bb164100c09856854456707754cbf1261942`, equal to the dispatcher's `result_sha256`. This copy has two redactions from the repair: the reviewer's worktree location reads "the reviewer's worktree", and the absolute path of the project interpreter reads `.venv/bin/python`. Review finding F1 of #4234 added six more, each reading `[redacted]`: the local `ssh -V` build string, the local shell version, the `umask` value, the key-file modes that value produced, the local `whoami` implementation, and the account name `whoami` printed. The evidence archive keeps the original bytes.

## Reply (redacted as stated above)

**Canonical Editorial Verdict:** APPROVE

## Pinning verification

Commands were run in the reviewer's worktree.

- `git rev-parse HEAD`: `9da3542bcb8b3e119c8031823b6d0cbfc54a66e7`
- `git rev-parse HEAD:src/content/docs/prerequisites/zero-to-terminal/module-0.8-servers-and-ssh.md`: `912bc5e2add6593ee73515ac0270bcc3fd0b9265`
- `sha256sum src/content/docs/prerequisites/zero-to-terminal/module-0.8-servers-and-ssh.md`: `b33c53cf0fadb26b83b569ab2fbaccd48bc1a21b1116349d6a2bf19c5854a0bb`
- `date -u`: `Sat Dec  5 05:30:56 PM UTC 2026`
- `git status --short --branch`: `## cursor/turn-kd-27-ztt08fix-ed2` (no dirty paths)
- `wc -l` of the page: 715

The blob and SHA-256 match the repaired page recorded in `docs/content-upgrade/reviews/2026-12-05-zero-to-terminal-module-0.8-source-repair.md`. Provenance: model `grok-4.7`, family `xAI`, harness `Cursor` (native, read-only). This seat is outside the OpenAI author family and the Anthropic repair family.

## Outcome map

The four outcomes are the bullets at lines 26–29.

| Outcome | Teaching | Practice | Assessment | Transfer | Gap |
| --- | --- | --- | --- | --- | --- |
| **Diagnose** local versus remote with `hostname`, `whoami`, and `pwd` (line 26) | Lines 67–88 define local, remote, `localhost`, and the three commands. Lines 146–166 treat the prompt as a clue and explain why `whoami` still matters after `USER`. Lines 305–308 make the three checks the habit before a change. Lines 327–335 explain why `hostname` stays the same on `localhost` and what `SSH_CONNECTION` adds. | Part 1 records all three plus `SSH_CONNECTION` (lines 459–466, checkbox 489). Part 2 repeats them before, inside, and after the session (lines 498–502). | Prediction at lines 90–97, quick check at lines 99–116, Question 1 at lines 402–407, Incident B at lines 567–625. | Line 380 asks for one sentence naming the target. Line 502 asks why the host name stayed the same. Incident B is the production case. | None. Quick-check item 5 (line 105) is a browser request; the answer at line 114 says the page comes back from a server. |
| **Implement** `username@host`, an optional port, and a deliberate disconnect (line 27) | Lines 126–180 teach the command, a DNS name, `-p`, `-i`, `-v`, and option order, with one combined example at line 180. Lines 269–294 teach the lifecycle, `exit`, and `Ctrl+D` with `ignoreeof`. Lines 339–353 show a full synthetic session that ends with `exit`. | Part 1 builds a different command and reads it with `ssh -G` (lines 476–480, checkbox 491): `ops@203.0.113.10`, port `2200`, the practice key. Part 2 connects and disconnects on the lab server or another authorized server (lines 494–502). | Lifecycle blanks at lines 288–294. Question 4 at lines 422–427 asks for `ssh -p 2022 -i ~/.ssh/deploy_ed25519 deploy@198.51.100.7` and how to confirm the local shell. | Line 693 says another server uses Question 4's shape. Lines 367–376 say when a repeated manual session is the wrong tool. | Part 2's connect step is the verb "Connect" plus the lab's own steps. The typed command is practiced in Part 1 and Question 4. |
| **Compare** password and SSH key authentication, including operational tradeoffs (line 28) | Lines 183–238 teach the password prompt, `BatchMode`, the signature, the passphrase, `authorized_keys`, and the comparison table (proof, what travels, unattended login, removing one person, what to protect). Line 241 separates host trust from user authentication. | Part 1 generates a throwaway key, shows the two files, and prints the public key's fingerprint (lines 468–474). Checkbox 490 asks which file can go into `authorized_keys` and which file stays on the computer. | Prediction at lines 260–266 (one shared password versus five key pairs). Question 2 at lines 409–413. Question 3 at lines 416–419. | The table's removal and unattended rows are the comparison those three prompts use. | The passphrase and "what travels" rows are taught in the table. The graded comparison is the shared-password prediction and Questions 2 and 3. |
| **Evaluate** access risk before commands that change files, logs, configuration, or service state (line 29) | Lines 241–258 teach the host key, fingerprint, `known_hosts`, the out-of-band check, and `ssh-keygen -R`. Lines 305–308 put `rm` behind a context check. Lines 355–365 cover identical paths, `root`, `sudo`, literal authentication messages, and appending a key on the wrong machine. Lines 367–378 teach observation before mutation and give the decision table. | Checkbox 499 accepts the first host key only when the fingerprints match. Incidents B and C are the judgment practice. | Questions 5–7 at lines 430–448. Incident B at lines 567–625. Incident C at lines 627–677. | Line 380. Question 6. Incident C's four-step procedure at lines 673–677. | None. |

## Scores

Names and score-band definitions are from `docs/quality-rubric.md`. Prediction clauses 1–5 pass; the card evidence is in the checks section.

| ID | Name and the band this score uses | Score | Evidence |
| --- | --- | --- | --- |
| D1 | Learning Outcomes. 5: outcomes use action verbs, are testable, the module delivers on every one, and the set includes Level 4–6. | 5 | Diagnose, Implement, Compare, and Evaluate are testable and at apply, analyze, or evaluate. The map above has teaching, practice, and assessment for each. |
| D2 | Scaffolding & Structure. 4: each section builds on the last, with explicit bridges and references to prior modules. | 4 | The page moves from what a server is, to where a command runs, to the client command, to keys and host trust, to the session lifecycle, then to careful reading and the exercise. Lines 18 name modules 0.5, 0.6, and 0.7. `touch`, `grep`, `nano`, and `git pull` are used after those modules taught them. |
| D3 | Active Learning. 4: prediction prompts in the body, what-if scenarios, decision exercises, and a quiz that tests understanding. | 4 | Five pause-and-predict prompts, a quick check whose five items sit outside the reveal (lines 99–116), lifecycle blanks (lines 281–284), and three diagnostic cards. The quiz scenarios ask for a decision. |
| D4 | Real-World Connection. 5: practical context throughout, with accurate bounded examples, competing tradeoffs, and decision guidance. | 5 | The opening scenario, the failure-stage table (lines 311–317), the password-versus-key table, the automation table (lines 371–376), and Incidents A–C tie a choice to a consequence. Local `ssh(1)` matches the host-key sentence at line 241. |
| D5 | Assessment Alignment. 4: the quiz tests analysis or evaluation, the exercise requires problem-solving, and solutions explain why. | 4 | Question 4 builds a command the body never shows. Questions 2, 3, 6, and 7 and Incidents B and C ask for a judgment. Part 1 still spells the commands out, then asks the learner to name the private file and the four `ssh -G` facts. |
| D6 | Cognitive Load Management. 4: prerequisites come before combinations, diagrams sit with the text, worked examples precede practice, and sections have clear boundaries. | 4 | One connection diagram (lines 273–286), one context block in the body (lines 82–86) and one in the lab, and the authentication material is split into prose, a file tree, and a table. The verifier's length flag was null at 830 words per outcome. |
| D7 | Engagement & Motivation. 4: conversational, authoritative, well-paced explanation with precise examples; optional devices are accurate and restrained. | 4 | The kitchen sentences at lines 74–75 and 120 are one mapping each, and the hypothetical at line 33 is labeled. The voice stays on the command the learner is about to trust. |
| D8 | Practitioner Depth for `[MEDIUM]`. 4: patterns, anti-patterns, and a comparison or decision guide; why before how; prose between code. | 4 | The failure table, the key-comparison table, Common Mistakes, and "Choosing Between SSH and Automation" are those sections. The secure-shell explanation at lines 118–124 comes before the command. |
| **Module total** | Every D at least 4 and total at least 33/40. | **34/40** | **Floors met.** |

| ID | Name and the band this score uses | Score | Evidence |
| --- | --- | --- | --- |
| L1 | Scenario-Based Design. 4: a real problem, with guidance, and steps that say what to achieve. | 4 | Incidents A–C are the problems (a shared-crash claim, a flag created on the wrong machine, a forum post that says to delete the host key). Part 2's checklist states the checks to collect. Part 1 is the guided warm-up. |
| L2 | Progressive Difficulty. 4: a smooth curve, early steps that build confidence, later steps that combine concepts. | 4 | Part 1 runs with no server, Part 2 is one live session, and the three incidents combine failure stage, session boundary, and host trust. |
| L3 | Understanding Over Memorization. 5: the lab is the reasoning exercise; the learner diagnoses, decides, implements, and verifies, and the task tests transfer. | 5 | Part 1 implements and verifies a command without connecting. Part 2 checks context before and after `exit`. Incidents A, B, and C ask for a different decision on a different transcript. The success criteria at lines 681–685 require observations and hypotheses to stay separate. |
| L4 | Hint & Feedback Quality. 4: hints teach; the first gives the concept, the next narrows the approach, and a later one gives specific guidance. | 4 | Incident A has three hints (lines 527–545): stage, evidence versus hypothesis, then whether `-i` proves what the server received. Incidents B and C each have two hints and a diagnosis that explains why. |
| L5 | Transfer Potential. 4: the lab discusses generalization and ends with a reflection. | 4 | Line 502 asks why the host name stayed the same and which value changed. Lines 684–685 generalize to separating observation from hypothesis before acting. Line 693 points the same command shape at another server. |
| **Lab total** | Every L at least 4 and total at least 21/25. | **21/25** | **Floors met.** |

## Findings

| ID | Line(s) | Exact passage | Class | Severity | Why it fails | Smallest fix |
| --- | --- | --- | --- | --- | --- | --- |
| ED2-01 | 71 | `An SSH connection to localhost therefore opens a new login session on the same computer, which makes it a practice target that needs no second machine.` | correctness | nit | The "therefore" treats loopback as enough to open a session. A session also needs a server listening, which line 124 states and line 325 tells the learner to get from the lab or an authorized host. | Attach the condition: when an SSH server is listening on this computer, a connection to `localhost` opens a login session here and can be a practice target with no second machine. |
| ED2-02 | 506 | `This challenge practices outcomes 1, 2, and 4: telling connection failures from authentication failures, tracking which shell received each command, and responding to a host-key warning.` | prediction/transfer | nit | The page never numbers the bullets. A learner who counts them will take "2" as Implement (`username@host`, port, disconnect). The words after the colon describe connection-versus-authentication diagnosis. The three cards do practice those stated tasks. | Drop the numbers and keep the task list, or name the bullets in words: where the command ran, how a failed connection differs from a failed login, and what to do when a host key changes. |

No material finding. BLOAT and UNDER-EXPLANATION floors are clear: the earlier duplicate blocks, the untaught `sudo`/`apt`/`systemctl` path, the undefined `localhost` and `echo $?`, and the dangling transfer prompt are gone.

## Baseline findings ED1-01 through ED1-24

| ID | Status | Reason on this page |
| --- | --- | --- |
| ED1-01 | Resolved | Part 1 has four `bash` blocks (lines 460, 471, 479, 485). `lab_proof.py run` passed 12 of 12 statements. |
| ED1-02 | Resolved | Lines 323–325 and 494–496 say the linked lab starts an SSH server on port `2222` and walks through context, a key, the first connection, and disconnect. The scenario files themselves were not refetched (see limits). |
| ED1-03 | Resolved | The five operations are lines 101–105. Only the classifications are inside `<details>` (lines 107–116). |
| ED1-04 | Resolved | The dangling "Optional transfer" sentence is gone. Question 7 and Incident C keep the changed-key case. |
| ED1-05 | Resolved | The challenge (line 504) follows the Part 1 and Part 2 tasks and precedes success criteria (line 681) and solution guidance (line 688). Line 506 names the tasks the cards practice. |
| ED1-06 | Resolved | Question 4 (lines 422–427) asks for the port, the key file, `user@host`, option order, and how to confirm the local shell. |
| ED1-07 | Resolved | The combined example remains at line 180 as the worked example. Part 1 uses `ops@203.0.113.10`, port `2200`, and `ssh -G`. Question 4 uses another user, host, port, and key. |
| ED1-08 | Resolved | The touch prediction stays at lines 90–97, including `echo $?` and `ls`. Question 4 is the new command question. |
| ED1-09 | Resolved | The comparison table is lines 230–238, the passphrase paragraph is lines 220, and Part 1 generates a key and prints its fingerprint. The "three practical weaknesses" sentence is gone. |
| ED1-10 | Resolved | Line 71 defines `localhost`, `127.0.0.1`, and loopback at first use. |
| ED1-11 | Resolved | Host key and fingerprint are defined at lines 241–250, before the prompt. Line 256 shows the `ssh-keygen -lf` shape. Line 256 says that for `localhost` the learner's own terminal is the console. Line 88 is a forward reference. |
| ED1-12 | Resolved | `echo $?` is taught at line 95, `ssh-keygen -R` at line 258, and "out-of-band" at line 250. Incident A no longer mentions an agent or configured identities. |
| ED1-13 | Resolved | Lines 327–335 explain the four `SSH_CONNECTION` values and show a synthetic empty-then-four-value transcript. The Part 1 and Part 2 checklists include it. |
| ED1-14 | Resolved | The `sudo apt` / `systemctl` block is gone. Line 325 sends the learner to the lab or an authorized server. `sudo` is glossed once, at line 359. |
| ED1-15 | Resolved | The jargon lists are gone. The prediction answer names SSH (line 63). The automation section names automation tools, rebuilt images, and later Kubernetes controllers (lines 369–376). |
| ED1-16 | Resolved | The Kubernetes paragraph closes "Choosing Between SSH and Automation" (line 380). The reading section is renamed and opens with paths (lines 355–357). |
| ED1-17 | Resolved | One `echo $USER` / `echo $HOME` block (lines 155–158), no bare `ssh -v` block, no repeated `ssh localhost` blocks, and one connection diagram. |
| ED1-18 | Resolved | The two decision sections are one section with one table (lines 367–376). |
| ED1-19 | Resolved | Line 210 uses `-f ~/.ssh/practice_ed25519`. Lines 207 and 220 explain overwrite and the passphrase. Lines 363–365 say that appending a key on the laptop authorizes it for the local account. |
| ED1-20 | Resolved | Lines 169 and 385 state port 22 as the default and the registered port. The password-count sentence is gone. Incident A's first check (lines 550–553) talks about firewall, route, and whether the host is running. |
| ED1-21 | Resolved | Line 578 uses `e4f5a6b`. |
| ED1-22 | Resolved | Lines 245–248 use `ED25519 key fingerprint is:` and `(yes/no/[fingerprint])?`. Both strings are in the local `ssh` binary. |
| ED1-23 | Resolved | Each hint is its own `<details>` with a Markdown body. Incidents B and C have two hints. |
| ED1-24 | Resolved | The Sources list (lines 698–711) is the manuals, RFCs, IANA, `connect(2)`, and the pinned lab tree. The dropped-connection row and `ec2-user` are gone. Line 321 names `ubuntu` and `admin` only. |

## Checks, sources, and limits

**Checks run** in the worktree above:

- Pinning commands in section 2. `ssh -V` printed `[redacted]`. `printenv SSH_CONNECTION` printed nothing.
- `HOME=$(mktemp -d) python3 -I scripts/labs/lab_proof.py run scripts/labs/proofs/ztt-0.8-servers-and-ssh.json "$(mktemp -d)"` exited 0. Result **PASS**, 12 of 12 statements, `[redacted]`, proof SHA-256 `bab73bf782126d4d088363a87344af168ba4391a09e2e9ec2667498fc0ad7932`. Blocks 1–4 passed. Blocks 5–7 were skipped as synthetic transcripts. Block 2 printed `256 SHA256:… practice (ED25519)` and mode `600` on the private key. Block 3 printed `user ops`, `hostname 203.0.113.10`, `port 2200`, and one `identityfile` line ending in `/practice_key`.
- `HOME=$(mktemp -d) python3 -I scripts/labs/lab_proof.py inventory` on the page exited 0: 4 required `bash` blocks and 3 skipped `text` blocks under `## Hands-On Exercise`.
- `.venv/bin/python -I scripts/quality/verify_module.py` on the page exited 0 and reported `passed: false`, tier `T3`, because `sources_all_reachable` was false (13 URLs `fetch_failed`). The other gates it listed were true. It reported 3,318 body words, 830 words per outcome, length flag null, 27 code blocks, 5 tables, 7 quiz items, and 9 exercise checkboxes. Its alignment object attributes every outcome to `quiz_1`; that matcher is too coarse, and the outcome map above is the judgment used here.
- `umask` printed `[redacted]`. A throwaway `ssh-keygen` in a temp directory wrote both the private key and the `.pub` file as `[redacted]`. That matches `ssh(1)`: a public key can, but need not, be readable by anyone. The solution text at line 691 attaches `-rw-------` to `practice_key` and identifies `practice_key.pub` by name.

**Sources opened:** the page; the editorial baseline and the source-repair record; `docs/quality-rubric.md` (dimension tables, prediction clauses, passing floors); `docs/review-contract.md` (Teaching coverage and acceptance); `docs/rubric-profiles/prerequisites.yaml`; `agents_extensions/shared/skills/module-quality-reviewer/SKILL.md`; `scripts/labs/proofs/ztt-0.8-servers-and-ssh.json`; local manual pages `ssh(1)`, `ssh-keygen(1)`, `sshd(8)`, and `sshd_config(5)`; strings from the local `ssh` binary; prerequisite pages 0.3, 0.5, 0.6, and 0.7 for `touch`, `grep`, `nano`, `hostname`, and `git`.

Local `ssh(1)` supports the sentences that were checked: `USER` is the user logging in, `HOME` is that user's home directory, `SSH_CONNECTION` is the four space-separated values, a changed host identification warns and disables password authentication, `ssh` ignores a private key others can access, and the session ends when the remote shell exits and forwarded X11 and TCP connections have closed. `ssh-keygen(1)` documents `-R hostname` and `[hostname]:port`, the passphrase, and the lack of recovery. `sshd_config(5)` `RevokedKeys` refuses listed public keys. `sshd(8)` matches the writable-home / `StrictModes` sentence.

**Limits:**

- All 13 source URLs failed to fetch, so this is an editorial verdict. It does not close the source round.
- `curl` of the pinned lab `index.json` returned HTTP 403. The port `2222` and step claims were not re-read from `kubedojo-labs` at `f2249ec`.
- The AWS default-user examples `ubuntu` and `admin` were not re-checked against an AWS page.
- No SSH server was installed, started, or configured. Part 2 and the three transcripts were not executed.
- Starlight's rendered `<details>` were not opened in a browser. The judgment uses the Markdown order: prompts outside, answers inside closed `details`.
- This host's `whoami(1)` is `[redacted]` and says "Print the current username." The page's "effective user ID" wording was not compared with a `geteuid` probe.
- The proof transcript showed exit 0 for `hostname` and no hostname characters. The proof does not assert that text. `whoami` printed `[redacted]` and `pwd` printed the temp workspace.