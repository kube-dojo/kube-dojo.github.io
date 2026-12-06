# ZTT 0.8 Servers and SSH: editorial repair ED4-01, ED4-02, ED4-03 and E27

- Card: #2278 (rolling Zero to Terminal card). Stream epic 13636.
- Task: `turn-kd-29-ztt08ed4`, author `claude-opus-5-5` (anthropic). Written 2026-12-06T05:39Z (`date -u`).
- Scope: the three open findings from the editorial call at #4259's approved head (`turn-kd-29-ztt08ed3b-ed1`, gemini-4-neon-high, NEEDS_CHANGES, D 29/40 with D2, D5 and D6 at 3, L 21/25; reply sha256 `15b42b166d1e06b5cdacad1fe8999d56f6fc6a6ade9f3575e82baed374b6ff33`), the pre-existing P2 E27 from #4259's review round 2, and every member of the three census classes below within the host-key teaching.
- Covered by the standing reviewed diff exception on #2278 (issuecomment-7441146627).
- Page before (main `c8f24f454`): blob `c322720db8c5c676cdc90ff5569f2387612a010b`, sha256 `eda50baf6c75d3cf9f97df7fb9b94c844b61f4ede173bd4761034fd4f634b68c` (711 lines). Page after: blob `551de446b75aa624a2c715e0190381266dd7e327`, sha256 `cc54365110dee07b4ca87c4ddf9a18dd159c6bf03669b025b09f936774b22a64` (733 lines).

Line numbers are this page's unless marked "main". Main line 252 became lines 252-258 (six lines added), and lines 271-286 are new, so main lines 253-264 are six higher here and main lines from 265 on are 22 higher.

## Security conclusion (unchanged)

#4259's review of record (gpt-6.2-sol, round 2, `SECURITY_VERDICT: PASS`) approved this conclusion, quoted from its reply: "Question 7 and Incident C step 4 require out-of-band verification, an unmarked entry, a fresh handshake that can accept only the verified key, and preservation of revocations. They direct the learner to the administrator if those conditions cannot be confirmed. The PR adds no reconnect or delete-then-retry step."

This repair moves that procedure into the body once (lines 271-285) and keeps every part of it: out-of-band verification (step 2), an unmarked entry (step 4), a new connection that can accept only the verified key (the first two conditions), preserved revocations (the third condition), and the administrator fallback in bold before the conditions (line 281). Question 7 (line 461) and Incident C step 4 (line 691) apply the subsection and repeat the fallback. No step removes the old line and connects again; line 273 says not to.

## Findings and dispositions

| ID | Finding | Disposition |
| --- | --- | --- |
| ED4-01 | The changed-host-key procedure was taught only inside Question 7's collapsed answer (main 439); main 252 and 388 pointed forward to it, and the answer introduced connection sharing, multi-file lookup, host certificates and `RevokedHostKeys`. | New body subsection "If the Host Key Changes" (lines 271-285) after the host-trust paragraphs: the warning's two possibilities and its two lines named in words (273), five numbered steps (275-279), the bold administrator fallback (281) and the three conditions as a list (283-285). Line 258 and the Common Mistakes row (410) link to it; Question 7 (461) answers in four sentences by applying it; Incident C step 4 (691) follows its remaining steps. |
| ED4-02 | The field list and the `@cert-authority` definition were recited at main 252, 439 and 669, which were 303, 434 and 210 words. | The field list is given once (252) and the markers once (256). Main 252 is four paragraphs of 86, 73, 68 and 91 words (252-258); Question 7 is 104 words and step 4 is 85. No line in scope exceeds 120 words (census class iii). |
| ED4-03 | `HostkeyAlias`, `CanonicalizeHostname`, the canonical host name, host certificates and manual section tags were untaught for a beginner. | Line 254 says in plain words that the client's configuration can make `ssh` look up and save the key under a different name, such as an alias, and to ask the administrator when unsure; neither option name nor "canonical" remains. Line 256 glosses a host certificate in one clause. Every `name(N)` section tag in prose is replaced by "the `sshd` manual", "the `ssh_config` manual", "the `ssh-keygen` manual" or "the Linux manual page for `connect()`" (200, 242, 252, 337); the Sources list title at line 724 keeps `connect(2)`. |
| E27 (P2, pre-existing) | The `ssh-keygen -R` operand example (`'[hostname]:port'`) misses an ordinary entry stored only under a configured `HostKeyAlias`. | Line 258: "Give it the name as the file stores it: `'[localhost]:2222'` for the lab server's key stored under the name you gave `ssh`, or the alias for a key stored under an alias." |

## Census

Scope: lines 252-286 (host-key paragraphs and the new subsection), the Common Mistakes row (410), Question 7 (459-462) and Incident C (641-694). The census is mechanical (`census.py` in the task archive): class (i) lists the first page line of each term used in scope, class (ii) lists every line holding each definition, and class (iii) counts the words on every non-blank line in scope.

| Class | Member (line) | Disposition |
| --- | --- | --- |
| (i) term before teaching | marker (252) | Named in the field list with "(described below)"; defined at 256. |
| (i) | base64-encoded key (252) | A field name from the `sshd` manual; 252 says it is taken directly from the server's public host key. |
| (i) | client configuration, alias (254) | One plain clause plus the administrator fallback (ED4-03); the option names are removed. |
| (i) | certification authority, host certificate (256) | Glossed in place at first use; reused at 284. |
| (i) | handshake (283) | Glossed in place: the connection's handshake, in which the client checks the server's host key. |
| (i) | connection sharing, `ControlMaster` (283) | One clause naming the option and its effect; the bold fallback (281) covers a learner who cannot tell. |
| (i) | `RevokedHostKeys` (285) | One clause: the client's revocation file, separate from the server's `RevokedKeys` (267). |
| (i) | known_hosts (231), four known-hosts files (231), man-in-the-middle (231), out-of-band check (244), `ssh-keygen -lf` (247), default setting (234), `ssh-keygen -R` (258), `@revoked` (256) | Taught at the line given before their use in the subsection, Question 7 and Incident C. |
| (ii) recited definition | field list, unmarked line form, bracketed port form, `@cert-authority`, host certificate, `@revoked`, what `-R` removes | One line each (252, 252, 254, 256, 256, 256, 258). Incident C's hazard paragraph (682, main 660) no longer restates what `-R` removes: "the forum's `ssh-keygen -R` command removes that stored key". |
| (ii) | procedure steps; three conditions | Defined once (275-279; 283-285). Question 7 and step 4 name them and link to the subsection. |
| (ii) | the warning's two possibilities | Stated at 273; Question 7 (461) and Incident C (685, unchanged) apply them to their scenario. |
| (iii) over 120 words | none | Largest in scope: 273 (112 words), 461 (104). |

## Quotes in the new text

The only quoted spans added are the warning's own words at line 273: "Please contact your system administrator." and "Add correct host key in". Both are in `osh-sshconnect` (https://raw.githubusercontent.com/openssh/openssh-portable/V_10_2_P1/sshconnect.c): `error("Please contact your system administrator.");` and the format string `Add correct host key in %.100s to get rid of this message.`

## Reseed and packet

- Seed `docs/citation-seeds/prerequisites-zero-to-terminal-module-0.8-servers-and-ssh.json` sha256 `3b9d5c0e5588dc090ae03dd22e0d9d558b0b4da16d25d335b223453313b69570`: 169 claims, 64 sources, no new source. Parent: round-1 seed `b9317c385a130d06109504a278525180b2aceb1f7b756e7fdbefbccc4677c27f` with the round-1 verdicts `docs/content-upgrade/reviews/2026-12-05-zero-to-terminal-module-0.8-round1-source-verdicts.json` (sha256 `f995f7f3e3a18ba8012f70d82cd839e0d68d82766c6062d6a04beed8563feeb0`).
- Claims against main's seed: text rewritten from the new page for S08-070, S08-082, S08-102, S08-103, S08-124, S08-157, S08-168, S08-169, S08-170, S08-174, S08-175 and S08-176; S08-171 (the fallback and the first two conditions, 281-284) and S08-172 (the third condition, 285) now hold the body subsection's text; S08-173 is removed; S08-178 (254), S08-179 (256), S08-180 (273) and S08-181 (275-279) are added. S08-070 gains the `ssh_config` manual as a candidate (alias). Line hints moved for S08-083 (339) and S08-095 (409).
- Packet sha256 `07cc7bc23bde2b5834b04a4a9eaf170b158f945ecd9c41150ff1bbea362770db`, main's builder, exit 0 with the coverage check on: no literal gap; one link gap, the S08-003 Killercoda link, waived in the seed and carried. Lineage: carried 0, re-verified 169 (source_changed 54, affected 43, touched 33, added 39); the same 10 removed IDs as main's packet.
- Round-1 SUPPORTED claims (88) against main: binding unchanged 67, changed 21. Re-opened by this repair's text: S08-070 (claim text and span, 258), S08-047, S08-048 and S08-131 (spans that include line 200). Re-opened by blob swaps only: the page blob (S08-001, S08-003, S08-084, S08-117, S08-120, S08-133 to S08-138), the lab proof blob (S08-068, S08-109, S08-125, S08-127, and S08-131 as well), and the module 0.9 page blob, which changed on main after main's seed was built (S08-002, S08-129).
- Batch plan (`--parent-task turn-kd-29`): 15 batches, 14 of 12 claims and one of 1 claim, 247695 to 1030373 bytes.

## Lab proof

Every block moved 22 lines (474, 485, 493, 499, 525, 584, 644) and the page sha256 was rebound; no command or block changed. `lab_proof.py check` exit 0; a local run with a scratch `HOME` finished 12 of 12 statements (4 blocks PASS, 3 synthetic transcripts SKIPPED). The PR's "Lab proofs on kind" run is the execution evidence.

## Changed English lines (for the Ukrainian lane)

Against main: 200, 242, 252-258 (main 252), 271-286 (new), 337 (main 315), 410 (main 388), 461 (main 439), 682 (main 660) and 691 (main 669).
