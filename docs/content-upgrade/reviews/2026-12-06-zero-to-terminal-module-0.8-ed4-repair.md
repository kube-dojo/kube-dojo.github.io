# ZTT 0.8 Servers and SSH: editorial repair ED4-01, ED4-02, ED4-03 and E27

- Card: #2278 (rolling Zero to Terminal card). Stream epic 13636.
- Task: `turn-kd-29-ztt08ed4`, author `claude-opus-5-5` (anthropic). Written 2026-12-06T05:39Z; rewritten for the driver's direction at 2026-12-06T06:59Z (`date -u`). Carried into the replacement PR by task `turn-kd-29-ztt08ed4b` (author `claude-opus-5-5`) with the round-5 fixes, 2026-12-06T10:01Z (`date -u`); see [Replacement](#replacement-for-capped-4260).
- Scope: the three open findings from the editorial call at #4259's approved head (`turn-kd-29-ztt08ed3b-ed1`, gemini-4-neon-high, NEEDS_CHANGES, D 29/40 with D2, D5 and D6 at 3, L 21/25; reply sha256 `15b42b166d1e06b5cdacad1fe8999d56f6fc6a6ade9f3575e82baed374b6ff33`), the pre-existing P2 E27 from #4259's review round 2, every member of the three census classes below within the host-key teaching, the nits of this PR's editorial calls, and the findings of this PR's review rounds.
- Covered by the standing reviewed diff exception on #2278 (issuecomment-7441146627).
- Page before (main `c8f24f454`): blob `c322720db8c5c676cdc90ff5569f2387612a010b`, sha256 `eda50baf6c75d3cf9f97df7fb9b94c844b61f4ede173bd4761034fd4f634b68c` (711 lines). Page after: blob `79cbde8e47b1c6b5da758caed9eb9a94ee6f4779`, sha256 `aeb0f5f96a01997828dc4cf2f188b3aa40d1346bc7c23a946d9560d85ae5004c` (724 lines). At #4260's capped head the page was blob `dbef38c4282bb80d98534909ace1577d01b04410`, sha256 `2388e54bb1dd47d0036f5fe81eda8440742ea53eb81a31d66395ab6ff6ec48e8` (724 lines).

Line numbers are this final page's unless marked "main" or "then". The password-and-keys prediction (main 254-263) moves up to 231-240, right after the comparison table, so main 231-251 are 11 lines higher here (242-262); main 252 became 263-265 and lines 267-277 are new, so main lines from 265 on are 13 higher.

## Driver direction (the final design)

turn-kd-29, 2026-12-06T06:52Z, before the last review head: five repair rounds on this page's changed-host-key text (#4242, #4255 and review rounds 1-4 here) each found a new edge case in the self-service reconnect procedure (connection sharing, revocation files, DNS host-key checking, permissive host checking, fingerprint algorithms, CA lines without a port, wildcard and hashed host names, extra known-hosts files). Stating exact conditions under which a beginner may safely reconnect alone does not converge, so the page stops teaching it. The body subsection teaches the administrator-led response instead, and the advanced mechanisms leave the beginner text. The review-of-record scope for the last round is whether that response is safe and correct.

The round-5 review already launched at `4b22af345c4f84d18c07cf45d7fb95fadf48d69e` (`turn-kd-29-ztt08ed4-r5`) was cancelled before any reply (`dispatch status`: `cancelled`, `result_sha256` null) so that the final round reviews this design.

## Security conclusion

#4259's review of record (gpt-6.2-sol, round 2, `SECURITY_VERDICT: PASS`) approved, quoted from its reply: "Question 7 and Incident C step 4 require out-of-band verification, an unmarked entry, a fresh handshake that can accept only the verified key, and preservation of revocations. They direct the learner to the administrator if those conditions cannot be confirmed. The PR adds no reconnect or delete-then-retry step."

The final page keeps its core and is strictly more conservative: out-of-band verification (step 2, line 272), never trusting an unverified key (step 3 reports a mismatch; step 4 checks the administrator's key with `ssh-keygen -lf`), no removal of the old line and no reconnect (step 1 and line 269), and the administrator decides how the verified key is installed and whether any trust setting matters (step 4); the learner does not connect again until the administrator has confirmed the key and how to install it (bold, line 276). The learner no longer confirms the reconnect conditions alone; they belong to the administrator.

## Findings and dispositions

| ID | Finding | Disposition |
| --- | --- | --- |
| ED4-01 | The changed-host-key procedure was taught only inside Question 7's collapsed answer (main 439); main 252 and 388 pointed forward to it, and the answer introduced connection sharing, multi-file lookup, host certificates and `RevokedHostKeys`. | New body subsection "If the Host Key Changes" (lines 267-276) right after the host-key paragraphs: the warning's two possibilities and its two lines named in words (269), four numbered steps (271-274) and the bold rule (276). Line 265 and the Common Mistakes row (401) link to it; Question 7 (452) answers in four sentences by applying it; Incident C step 4 (682) follows its remaining steps. None of the advanced mechanisms remains on the page. |
| ED4-02 | The field list and the `@cert-authority` definition were recited at main 252, 439 and 669, which were 303, 434 and 210 words. | Main 252 is two paragraphs of 49 and 50 words (263, 265); the line contents are given once (263). Question 7 is 100 words and step 4 is 77. No line in scope exceeds 120 words (census class iii). |
| ED4-03 | `HostkeyAlias`, `CanonicalizeHostname`, the canonical host name, host certificates and manual section tags were untaught for a beginner. | All removed: aliases, canonical names, markers and certificates no longer appear. Every `name(N)` section tag in prose is replaced by "the `ssh_config` manual", "the `ssh-keygen` manual" or "the Linux manual page for `connect()`" (200, 253, 328); the Sources list title at line 715 keeps `connect(2)`. |
| E27 (P2, pre-existing) | The `ssh-keygen -R` operand example (`'[hostname]:port'`) misses an ordinary entry stored only under a configured `HostKeyAlias`. | Line 265: "`ssh-keygen -R` followed by that name", the name on the line from 263, which "is usually the one you gave `ssh`". The page no longer uses `-R` in any procedure, and the changed-key response goes through the administrator. |

## Editorial calls (gemini-4-neon-high on AGY, read-only; not reviews of record)

| Call | Head | Verdict | Nits and dispositions |
| --- | --- | --- | --- |
| `turn-kd-29-ztt08ed4-ed1` (reply sha256 `028b9814939ee9a0c952024b765f6e3d1757db55d72570a4ee13b0f552a8b551`) | `4dc224b94` | APPROVE, D 34/40, L 21/25; ED4-01, ED4-02, ED4-03 resolved | ED5-01 (the server's `RevokedKeys` unexplained; that text is now gone); ED5-02 (the prediction sat between the `-R` link and the subsection; it moved unchanged to 231-240); ED5-03 (line 328: "a Linux `iptables` firewall rule"; the same pre-existing sentence in Incident A, 562, is unchanged) |
| `turn-kd-29-ztt08ed4-ed2` (`453504371b3cab25975a6bef595727d87f6135c3fde2b3af70db99700600331f`) | `4bf8a564d` | APPROVE, D 34/40, L 21/25 | pre-existing ED6-01 (158) and ED6-02 (302), whole-page follow-up |
| `turn-kd-29-ztt08ed4-ed3` (`2faa0a22713e233eb12335553c1b8f2a82d40f6916e25f38c7e3470416bc4957`) | `50e4326db` | APPROVE, D 34/40, L 21/25 | ED7-01 ("they" in step 2; that text is now gone); ED7-02 and ED7-03, the same pre-existing nits as ED6 |

turn-kd-29 granted a fourth editorial call at the head the review of record approves (message of 2026-12-06T06:28Z).

## Review of record (gpt-6.2-sol, native Codex)

The resolver selected gemini-4-neon-high every round; this task's brief reserves Neon for the editorial seat, so the next eligible seat, `openai_frontier_b` (gpt-6.2-sol), was seated. Rounds 1-4 returned CHANGES_REQUESTED with `SECURITY_VERDICT: FAIL`; each verdict and its `fixed` outcomes are recorded.

| Round | Head | Findings | Disposition at the final head |
| --- | --- | --- | --- |
| 1 | `4bf8a564d` | E28 (trust sources besides four files), E29 (a `@revoked` line is not enforced under permissive checking), E30 (`-R` operand for hashed names), E31 (fingerprint algorithms), E32 (system-wide file named by the warning), E33-E35 (P3: CA line key, a gloss at 236, batch byte range) | E28-E30 and E32: the self-service conditions, markers, hashed names and file editing are gone; step 4 leaves installation and trust settings to the administrator. E31: step 2 compares fingerprints "in the same form, such as `SHA256:`". E33: reopened in round 5; line 263 now describes "a simple line". E34: line 236 keeps its gloss. E35: batch sizes are the `batch` command's output files (`stat -c %s`). |
| 2 | `50e4326db` | E36 (`VerifyHostKeyDNS`), E37 (`StrictHostKeyChecking no`), E38 (MD5 and SHA256 forms) | E36, E37: the settings are the administrator's call (step 4) and the learner does not reconnect alone. E38: step 2 as above. |
| 3 | `14645dc3e` | E39 (a `@cert-authority` line for the host name without its port) | No self-service check remains; CA lines are the administrator's. |
| 4 | `45bcd98c4` | E40 (wildcard, list and hashed host names), E41 (extra configured known-hosts files) | As E39. |
| - | `4b22af345` | cancelled before any reply (driver direction) | |
| 5 | `16c47aebe` | `SECURITY_VERDICT: PASS`; E42 (P2: "removes all keys belonging to it" overstates `-R`, which keeps CA and revocation lines), E43 (P2: `ssh-keygen -lf` shows `SHA256:` by default, but step 2 allows another form such as MD5), E33 (P3, reopened: "each line" is too broad for CA lines), E44 (P3: the warning names a file only when a known-hosts file is configured) | Fixed in the replacement PR: see [Replacement](#replacement-for-capped-4260). |

## Census

Scope: lines 263-277 (host-key paragraphs and the subsection), the Common Mistakes row (401), Question 7 (450-453) and Incident C (632-685). The census is mechanical (`census.py` in the task archive): class (i) lists the first page line of each term used in scope, class (ii) lists every line holding each definition, and class (iii) counts the words on every non-blank line in scope.

| Class | Member (line) | Disposition |
| --- | --- | --- |
| (i) term before teaching | base64-encoded key (263) | A field of the line, taken from the server's public host key (263). |
| (i) | non-default port form `[localhost]:2222` (263) | Shown in place with the example the lab uses. |
| (i) | known_hosts (242), man-in-the-middle (242), out-of-band check (255), `ssh-keygen -lf` (258), default setting (245), `ssh-keygen -R` (265) | Taught at the line given before their use in the subsection, Question 7 and Incident C. |
| (i), moved block | host key confirmation requests (236, in the moved prediction's collapsed answer) | Glossed in place (E34): "the question, explained below, of whether to trust a server's key"; the prompt is shown at 245-251. |
| (i) removed | markers, `@cert-authority`, `@revoked`, host certificates, aliases, hashed names, wildcards, handshake, `ControlMaster`, `RevokedHostKeys`, `StrictHostKeyChecking`, `VerifyHostKeyDNS`, `KnownHostsCommand` | None appears on the page. |
| (ii) recited definition | line contents and port form (263), what `-R` removes (265), the four steps (271-274), the bold rule (276) | One line each. Incident C's hazard paragraph (673, main 660) applies `-R` to the forum advice: "the forum's `ssh-keygen -R` command removes that stored key". |
| (ii) | the warning's two possibilities | Stated at 269; Question 7 (452) and Incident C (676, unchanged) apply them to their scenario. |
| (iii) over 120 words | none | Largest in scope: 269 (116 words), 452 (100). |

## Quotes in the new text

The only quoted spans added are the warning's own words at line 269: "Please contact your system administrator." and "Add correct host key in". Both are in `osh-sshconnect` (https://raw.githubusercontent.com/openssh/openssh-portable/V_10_2_P1/sshconnect.c): `error("Please contact your system administrator.");` and the format string `Add correct host key in %.100s to get rid of this message.` That second line is printed only inside `if (num_user_hostfiles > 0 || num_system_hostfiles > 0)`, so line 269 ties it to Incident C's warning (E44); Incident C's transcript shows it at line 645.

## Reseed and packet

- Seed `docs/citation-seeds/prerequisites-zero-to-terminal-module-0.8-servers-and-ssh.json` sha256 `27c6bd0f22a7847fee2eb1adb4d01f9ebe8041f651e907d3ced853178deb1721`: 166 claims, 64 sources, no new source, built WITHOUT a parent seed (section-2 seed; see [Replacement](#replacement-for-capped-4260)). At #4260's capped head the seed was `00a7eaf1216d3a3071cc1163d9853ffc633043b5cc6be7589ccab853d1a27a1b`, with parent round-1 seed `b9317c385a130d06109504a278525180b2aceb1f7b756e7fdbefbccc4677c27f` (the seed file at `3bf33eb55`) with the round-1 verdicts `docs/content-upgrade/reviews/2026-12-05-zero-to-terminal-module-0.8-round1-source-verdicts.json` (sha256 `f995f7f3e3a18ba8012f70d82cd839e0d68d82766c6062d6a04beed8563feeb0`).
- Claims against main's seed: text rewritten from the new page for S08-070 (265), S08-082 (328), S08-102 and S08-103 (452), S08-124 and S08-174 (682), S08-157 (673), S08-160 (236, E34 gloss, page added as a candidate), S08-168 (263), S08-169 (265), S08-170 (401), S08-175 (200) and S08-176 (253); S08-171, S08-172 and S08-173 are removed; S08-180 (269), S08-181 (271-274) and S08-182 (276) are added. Line hints moved for S08-083 (330) and S08-095 (400).
- Section-2 scratch packet sha256 `7bf4db223576f22537fd4b88147a36797ada45630e136b8e00bc4fb4e2b4cc6f`, main's builder, no prior seed or verdicts, exit 0 with the coverage check on: no literal gap; one link gap, the S08-003 Killercoda link, waived in the seed. All 166 claims go to verification. (At the capped head the packet `76c7caceaa1b190d533b4b4a6defceaaa0a0bce21ac3fdac8682bb39a9d577b9` used the round-1 parent: carried 0, re-verified 166.)
- Round-1 SUPPORTED claims (88) against main, for information only (the round-1 verdicts are not carried): binding unchanged 67, changed 21. Re-opened by this repair's text: S08-070 (claim text and span, 265), S08-047, S08-048 and S08-131 (spans that include line 200). Re-opened by blob swaps only: the page blob (S08-001, S08-003, S08-084, S08-117, S08-120, S08-133 to S08-138), the lab proof blob (S08-068, S08-109, S08-125, S08-127, and S08-131 as well), and the module 0.9 page blob, which changed on main after main's seed was built (S08-002, S08-129).
- Batch plan (`--parent-task turn-kd-29`): 14 batches, 13 of 12 claims and one of 10 claims; the output files the `batch` command writes are 393932 to 1096590 bytes (`stat -c %s`).

## Lab proof

Every block moved 13 lines against main (465, 476, 484, 490, 516, 575, 635) and the page sha256 was rebound; no command or block changed. The replacement's round-5 fixes move no line; the proof is rebound to page sha256 `aeb0f5f96a01997828dc4cf2f188b3aa40d1346bc7c23a946d9560d85ae5004c` (proof sha256 `566846955112121ff97622bb8bd6d04f1a40512ba054ee112bf0c0817edac1f2`). `lab_proof.py check` exit 0; a local run with a scratch `HOME` finished 12 of 12 statements (4 blocks PASS, 3 synthetic transcripts SKIPPED). The PR's "Lab proofs on kind" run is the execution evidence.

## Changed English lines (for the Ukrainian lane)

Against main: 200, 231-240 (main 254-263, moved; 236 glossed), 253 (main 242), 263-265 (main 252), 267-277 (new), 328 (main 315), 401 (main 388), 452 (main 439), 673 (main 660) and 682 (main 669). The replacement's round-5 fixes change 263, 265, 269, 274 and 452, all inside that list.

## Replacement for capped #4260

- #4260 used its five review heads at `16c47aebecdfd2cf916b71aafd49b668d0c68fb4`. Cap disposition (CTO seat, review policy section 4): https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7455478462 . One replacement PR carries #4260's diff byte for byte plus the prepared round-5 fixes, with a delta review of E42, E43, E33 and E44 (section 4 scope closure applies) and one editorial call on gemini-4-neon-high.
- Carried: the four files #4260 touched, at the same blob ids as its capped head (page `dbef38c42`, seed `49ba902a3`, lab proof `00b966015`, this record `de6316280`); main changed none of them after #4260's merge base `c8f24f454`.
- Fixes, each checked against its retained capture:

| ID | Line | Fix | Source in the capture |
| --- | --- | --- | --- |
| E42 (P2) | 265 | "removes that name's ordinary host-key lines from a `known_hosts` file" | `osh-ssh-keygen-c` (ssh-keygen.c, V_10_2_P1), `known_hosts_find_delete`: "Don't remove CA and revocation lines" (`l->marker != MRK_NONE` lines are written back) |
| E43 (P2) | 274, 452 | step 4: `ssh-keygen -lf` "shows a `SHA256:` fingerprint"; "if the warning used another form, stay disconnected and ask the administrator how to check the key"; Question 7: "(a `SHA256:` fingerprint; for another form, ask the administrator)" | `obsd-ssh-keygen` (ssh-keygen manual), `-E fingerprint_hash`: "Valid options are: “md5” and “sha256”. The default is “sha256”." |
| E33 (P3) | 263 | "A simple line in a `known_hosts` file holds one server's key" | `obsd-sshd` (sshd manual): "The marker is optional, but if it is present then it must be one of “@cert-authority” ... or “@revoked”" |
| E44 (P3) | 269 | "It also says \"Please contact your system administrator.\" In Incident C's warning, a line that starts \"Add correct host key in\" also names the file in which to add the correct key." | `osh-sshconnect` (sshconnect.c, V_10_2_P1): the line is printed only when `num_user_hostfiles > 0 \|\| num_system_hostfiles > 0` |

- Claims re-cut from the new page: S08-168 (263), S08-070 (265), S08-180 (269), S08-181 (271-274) and S08-103 (452); no claim added, removed or moved, no new source. Census rerun: no line in scope over 120 words.
- Reseed parent: turn-kd-29's dispatch note of 2026-12-06T10:00Z (message_a6f3f3e2a530428fae1ba711dd713db0) amended the brief under claude-cto's Option A ruling for 0.9 and 0.8 (message_d316a5c364444bd185f39014f50bbf9b, 2026-12-06T09:47Z): a verdict set with unadjudicated flips is not a usable parent, so the repair reseeds without `--parent-seed` and without prior verdicts, and the next source round on this page is a full section-2 round on gemini-4-neon-high.
