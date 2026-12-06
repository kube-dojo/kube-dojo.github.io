# ZTT 0.8 Servers and SSH: editorial repair ED4-01, ED4-02, ED4-03 and E27

- Card: #2278 (rolling Zero to Terminal card). Stream epic 13636.
- Task: `turn-kd-29-ztt08ed4`, author `claude-opus-5-5` (anthropic). Written 2026-12-06T05:39Z; revised for the first editorial call's nits at 2026-12-06T05:55Z for review round 1 at 2026-12-06T06:09Z for review round 2 at 2026-12-06T06:25Z for review round 3 at 2026-12-06T06:38Z and for review round 4 at 2026-12-06T06:52Z (`date -u`).
- Scope: the three open findings from the editorial call at #4259's approved head (`turn-kd-29-ztt08ed3b-ed1`, gemini-4-neon-high, NEEDS_CHANGES, D 29/40 with D2, D5 and D6 at 3, L 21/25; reply sha256 `15b42b166d1e06b5cdacad1fe8999d56f6fc6a6ade9f3575e82baed374b6ff33`), the pre-existing P2 E27 from #4259's review round 2, every member of the three census classes below within the host-key teaching, and the three nits of this PR's first editorial call, and the findings of this PR's review rounds.
- Covered by the standing reviewed diff exception on #2278 (issuecomment-7441146627).
- Page before (main `c8f24f454`): blob `c322720db8c5c676cdc90ff5569f2387612a010b`, sha256 `eda50baf6c75d3cf9f97df7fb9b94c844b61f4ede173bd4761034fd4f634b68c` (711 lines). Page after: blob `ddd5d029a1ad8ac152bedaef64db985e8985e456`, sha256 `1e80a02f1c6bc437035ef385e2a24fa3f6a00ed4131cbba16e63a20d9f4be48d` (735 lines).

Line numbers are this page's unless marked "main". The password-and-keys prediction (main 254-263) moves up to 231-240, right after the comparison table, so main 231-251 are 11 lines higher here (242-262); main 252 became 263-269 and lines 271-288 are new, so main lines from 265 on are 24 higher. Line numbers in the round and editorial tables below are this final page's too.

## Security conclusion (unchanged)

#4259's review of record (gpt-6.2-sol, round 2, `SECURITY_VERDICT: PASS`) approved this conclusion, quoted from its reply: "Question 7 and Incident C step 4 require out-of-band verification, an unmarked entry, a fresh handshake that can accept only the verified key, and preservation of revocations. They direct the learner to the administrator if those conditions cannot be confirmed. The PR adds no reconnect or delete-then-retry step."

This repair moves that procedure into the body once (lines 271-287) and keeps every part of it: out-of-band verification (step 2), an unmarked entry (step 4: the verified key replaces the old offending line, in the learner's own known-hosts file only), a new connection that can accept only the verified key (the first two conditions), preserved revocations (the third condition), and the administrator fallback in bold before the conditions (line 281), followed by the default-settings gate (283). Question 7 (line 463) and Incident C step 4 (line 693) apply the subsection and repeat the fallback. No step removes the old line and connects again; line 273 says not to.

## Findings and dispositions

| ID | Finding | Disposition |
| --- | --- | --- |
| ED4-01 | The changed-host-key procedure was taught only inside Question 7's collapsed answer (main 439); main 252 and 388 pointed forward to it, and the answer introduced connection sharing, multi-file lookup, host certificates and `RevokedHostKeys`. | New body subsection "If the Host Key Changes" (lines 271-287) right after the host-key paragraphs: the warning's two possibilities and its two lines named in words (273), five numbered steps (275-279), the bold administrator fallback (281), the default-settings gate (283) and the three conditions as a list (285-287). Line 269 and the Common Mistakes row (412) link to it; Question 7 (463) answers in four sentences by applying it; Incident C step 4 (693) follows its remaining steps. |
| ED4-02 | The field list and the `@cert-authority` definition were recited at main 252, 439 and 669, which were 303, 434 and 210 words. | The field list is given once (263) and the markers once (267). Main 252 is four paragraphs of 90, 73, 68 and 109 words (263-269); Question 7 is 108 words and step 4 is 85. No line in scope exceeds 120 words (census class iii). |
| ED4-03 | `HostkeyAlias`, `CanonicalizeHostname`, the canonical host name, host certificates and manual section tags were untaught for a beginner. | Line 265 says in plain words that the client's configuration can make `ssh` look up and save the key under a different name, such as an alias, and to ask the administrator when unsure; neither option name nor "canonical" remains. Line 267 glosses a host certificate in one clause. Every `name(N)` section tag in prose is replaced by "the `sshd` manual", "the `ssh_config` manual", "the `ssh-keygen` manual" or "the Linux manual page for `connect()`" (200, 253, 263, 339); the Sources list title at line 726 keeps `connect(2)`. |
| E27 (P2, pre-existing) | The `ssh-keygen -R` operand example (`'[hostname]:port'`) misses an ordinary entry stored only under a configured `HostKeyAlias`. | Line 269: "Give it the name `ssh` looks up, not text copied from the file: `'[localhost]:2222'` for the lab server's key saved under the name you gave `ssh`, or the alias for a key saved under an alias." (wording as revised for E30 below) |

## Editorial call 1 (this PR)

`turn-kd-29-ztt08ed4-ed1`, gemini-4-neon-high on AGY, read-only, pinned to `4dc224b947f18c3a1c08c580ac18f0a087317d5c` (page sha256 `cc54365110dee07b4ca87c4ddf9a18dd159c6bf03669b025b09f936774b22a64`); reply sha256 `028b9814939ee9a0c952024b765f6e3d1757db55d72570a4ee13b0f552a8b551`. Verdict APPROVE: D 34/40 (D1 5, D2 4, D3 5, D4-D8 4), L 21/25; ED4-01, ED4-02 and ED4-03 resolved; no material finding. Its three nits are fixed here, so the head moved and the editorial runs again at the new head.

| ID | Nit | Disposition |
| --- | --- | --- |
| ED5-01 | The revocation condition (now 287) named the server's `RevokedKeys` without saying what it does. | Line 287 now ends "separate from the server's `RevokedKeys` file, which refuses keys for public key authentication". |
| ED5-02 | The password-and-keys prediction (then 260-269) sat between the `-R` paragraph's link and the subsection. | The prediction moves up unchanged to 231-240, after the comparison table; 269 now leads straight into the subsection at 271, and step 4's "the form shown above" refers to 263. |
| ED5-03 (pre-existing) | Line 339 names `iptables` without saying what it is. | "a Linux `iptables` firewall rule". The same pre-existing sentence in Incident A (573) is unchanged. |

## Review of record, round 1

`turn-kd-29-ztt08ed4-r1`, gpt-6.2-sol (openai, native Codex), read-only at `4bf8a564d4b9f748fad2fa5be2b76ca812be801c`, reply sha256 `2fd4e6fb3670525d7a2dcc3149cafd637a902bddc82dc043a418c7dcbbd1189b`: CHANGES_REQUESTED, `SECURITY_VERDICT: FAIL` (recorded). It confirmed the packet digest, the 169 claims and 64 sources, the single S08-003 waiver, the 15-batch split, the census maximum, `lab_proof.py check` and the seven unchanged block expectations. At the same head, editorial call 2 (`turn-kd-29-ztt08ed4-ed2`, gemini-4-neon-high, reply sha256 `453504371b3cab25975a6bef595727d87f6135c3fde2b3af70db99700600331f`) returned APPROVE, D 34/40, L 21/25, with ED4-01 to ED5-03 resolved and two pre-existing nits (ED6-01 at 158, ED6-02 at 311), left for the whole-page follow-up.

| ID | Finding (Sol) | Fix |
| --- | --- | --- |
| E28 (P2, security) | The only-verified-key condition named four files and a CA line as if they were every trust source; the client's configuration can add others (`KnownHostsCommand`, `VerifyHostKeyDNS`). | Round 1 fix, later replaced by the gate (283, round 2) and the concrete check (286, round 3). At the time, line 286: the files are "the known-hosts files it reads, by default the four named earlier"; a `@cert-authority` line counts for a host certificate "signed by that CA"; "The client's configuration can also add other sources of trusted keys; if you cannot tell which keys your client would accept for this host, contact the administrator." |
| E29 (P2, security) | The revocation condition equated a `@revoked` line with refusal; with permissive host checking OpenSSH warns and continues. | Line 287: "The client must still refuse every key it treats as revoked"; "A client whose `StrictHostKeyChecking` option is `no` only warns about a `@revoked` key and can continue, so if you cannot confirm that your client refuses revoked keys, contact the administrator." The OpenSSH 10.2 `sshconnect.c` capture aborts on `HOST_REVOKED` unless strict checking is off, and then goes to `continue_unsafe`. |
| E30 (P2) | "the name as the file stores it" is the wrong operand for a hashed entry. | Line 269: "Give it the name `ssh` looks up, not text copied from the file"; "That also works when the file stores names in hashed form, which hides them." |
| E31 (P2) | Fingerprints shown with different hash algorithms cannot be compared. | Step 2 (276): "Compare only fingerprints that start with the same hash algorithm name, such as `SHA256:`; if they differ, ask the administrator." Step 3 (277): `ssh-keygen -lf` "shows SHA256 fingerprints by default". Revised for E38 (round 2 below). |
| E32 (P2) | Step 4 told the learner to edit whatever file the warning names, which can be a system-wide file. | Step 4 (278): record the key only in "your own known-hosts file, such as `~/.ssh/known_hosts`"; "If it names no file, or a system-wide file such as `/etc/ssh/ssh_known_hosts`, which the administrator prepares, contact the administrator instead." Question 7 records the key "as the subsection describes". |
| E33 (P3) | The field paragraph said every line's key comes from the server's public host key, but a `@cert-authority` line holds a CA key. | Line 263: "For an ordinary line, the key type and the key are taken directly from the server's public host key". |
| E34 (P3) | The moved prediction's answer used "host key confirmation requests" before the prompt is shown. | Line 236 glosses it: "(the question, explained below, of whether to trust a server's key)". |
| E35 (P3) | The record's batch byte range (247833 to 1030511) differed by 7 bytes from an in-memory rebuild. | The record now names the measurement: the sizes of the files the `batch` command writes (`stat -c %s`), rebuilt for this head. |

## Review of record, round 2

`turn-kd-29-ztt08ed4-r2`, gpt-6.2-sol (openai, native Codex), read-only at `50e4326db215d1549bff92a150ba9d5696722d3f`, reply sha256 `265ced089001d7a6e8dc15df71e9506ced95116bf53aabc622aaff2fd44ecb26`: CHANGES_REQUESTED, `SECURITY_VERDICT: FAIL` (recorded). E28 and E29 accepted as fixed for what they named; E30 and E33-E35 resolved; E31 incomplete at step 3 (E38). At the same head, editorial call 3 (`turn-kd-29-ztt08ed4-ed3`, gemini-4-neon-high, reply sha256 `2faa0a22713e233eb12335553c1b8f2a82d40f6916e25f38c7e3470416bc4957`) returned APPROVE, D 34/40, L 21/25, with one nit on changed text (ED7-01, the "they" in step 2, rewritten below) and two pre-existing nits (158, 311).

| ID | Finding (Sol) | Fix |
| --- | --- | --- |
| E36 (P2, security) | With `VerifyHostKeyDNS yes`, OpenSSH can accept a key matching a secure SSHFP record before it reads the known-hosts files, so a `@revoked` line is not checked. | One gate paragraph at line 283, after the bold fallback: "The conditions assume your SSH client's default host-key settings." It names `VerifyHostKeyDNS yes` ("makes the client trust keys that match a secure fingerprint from DNS"; the `ssh_config` capture: "The default is no") and sends a configuration that sets it, or a learner who cannot tell, to the administrator before connecting. |
| E37 (P2, security) | `StrictHostKeyChecking no` can let a connection with an unrecorded, changed key proceed, so one recorded key is not an enforced restriction. | The same gate names `StrictHostKeyChecking no` ("lets connections to a host with a changed key proceed, with some restrictions", the `ssh_config` capture's words for `no` or `off`) and `KnownHostsCommand` ("adds keys from a command"). |
| E38 (P2) | Step 2 allowed matching MD5 fingerprints, but step 3's command prints SHA256. | Step 2 (276): "Compare only `SHA256:` fingerprints, the default form; if the warning or the expected fingerprint uses another form, ask the administrator. If the two fingerprints do not match, ..." Step 3 is unchanged (`ssh-keygen -lf` "shows SHA256 fingerprints by default"). |

## Review of record, round 3

`turn-kd-29-ztt08ed4-r3`, gpt-6.2-sol (openai, native Codex), read-only at `14645dc3e663f1b091f0a65c1e509d0dd2938215`, reply sha256 `b09dca154c70226759c452d337deea57f8b899003568a3e09d16e485b7379adc`: CHANGES_REQUESTED, `SECURITY_VERDICT: FAIL` (recorded). E36, E37 and E38 accepted as resolved; one new finding.

| ID | Finding (Sol) | Fix |
| --- | --- | --- |
| E39 (P2, security) | With default settings, on a non-default port, a presented host certificate is also checked against `@cert-authority` lines for the host name without its port (OpenSSH 10.2 `sshconnect.c`, the `HOST_NEW` case: "checking without port identifier"), so a different, CA-signed key can be accepted. | Line 286 names the two ways another key is still accepted with default settings, "another ordinary line for the same name in any of the four known-hosts files", and "a `@cert-authority` line when the server presents a host certificate signed by that CA, even a line for the host name without its port", and turns the condition into a check: "If the files hold any `@cert-authority` line or another line for this host, or you cannot tell, contact the administrator." The sentence on other configured trust sources moved into the gate at 283 in round 2 and is removed here. |

## Review of record, round 4

`turn-kd-29-ztt08ed4-r4`, gpt-6.2-sol (openai, native Codex), read-only at `45bcd98c4a3f1d295892e5150857d7a27d048ab0`, reply sha256 `a5df091928d3ea8e02cfd235afb25d448bf586373ea006b04e5b68e85d5c3334`: CHANGES_REQUESTED, `SECURITY_VERDICT: FAIL` (recorded). E39 accepted as covered; two new findings.

| ID | Finding (Sol) | Fix |
| --- | --- | --- |
| E40 (P2, security) | Host names on a line are a comma-separated list of patterns with `*` and `?` wildcards, so a wildcard line can still accept the previous key while a learner checking for the literal name sees only the new line. | Line 286 counts "any other ordinary line whose host names match this host", says "A line's host names can be a comma-separated list, can use `*` and `?` as wildcards, or can be hashed so that you cannot read them" (`sshd` capture: "Hostnames is a comma-separated list of patterns (‘*’ and ‘?’ act as wildcards)"; hashed form "hides host names and addresses"), and sends "any `@cert-authority` line, any wildcard or hashed entry, or another line that names this host, or you cannot tell" to the administrator. |
| E41 (P2, security) | The settings paragraph named three settings, so a client reading additional known-hosts files could pass it while a file outside the four is consulted. | Line 283 states the assumption generally, "its configuration does not change where or how it finds and checks host keys", keeps the three settings as examples, and sends a configuration that "changes any of this, including which known-hosts files it reads", or a learner who cannot tell, to the administrator (`ssh_config` capture: `UserKnownHostsFile` and `GlobalKnownHostsFile` each specify "one or more files"). |
| (author, same round) | With the E40 check, the old offending line, which step 1 keeps, is itself "another line that names this host", so the check could never pass. | Step 4 (278) replaces that line: "The warning's \"Offending ... key in\" line names the file and line number of the old key. If that is your own known-hosts file, such as `~/.ssh/known_hosts`, replace that line with the verified key, as a line with no marker"; a system-wide file or no file goes to the administrator. Question 7 (463) puts the key "in place of the old line"; Incident C step 4 (693) replaces "line 42 of `~/.ssh/known_hosts`". No step removes a line and then connects to accept a prompt. |

## Census

Scope: lines 263-288 (host-key paragraphs and the new subsection), the Common Mistakes row (412), Question 7 (461-464) and Incident C (643-696). The census is mechanical (`census.py` in the task archive): class (i) lists the first page line of each term used in scope, class (ii) lists every line holding each definition, and class (iii) counts the words on every non-blank line in scope.

| Class | Member (line) | Disposition |
| --- | --- | --- |
| (i) term before teaching | marker (263) | Named in the field list with "(described below)"; defined at 267. |
| (i) | base64-encoded key (263) | A field name from the `sshd` manual; 263 says it is taken directly from the server's public host key. |
| (i) | client configuration, alias (265) | One plain clause plus the administrator fallback (ED4-03); the option names are removed. |
| (i) | certification authority, host certificate (267) | Glossed in place at first use; reused at 286. |
| (i) | handshake (285) | Glossed in place: the connection's handshake, in which the client checks the server's host key. |
| (i) | connection sharing, `ControlMaster` (285) | One clause naming the option and its effect; the bold fallback (281) covers a learner who cannot tell. |
| (i) | `RevokedHostKeys` (287) | One clause: the client's revocation file, separate from the server's `RevokedKeys` file, which 287 also glosses (ED5-01). |
| (i) | `StrictHostKeyChecking`, `VerifyHostKeyDNS`, `KnownHostsCommand` (283) | One clause each on what the setting changes, then the administrator fallback; the learner checks only whether any is set. |
| (i) | known_hosts (242), four known-hosts files (242), man-in-the-middle (242), out-of-band check (255), `ssh-keygen -lf` (258), default setting (245), `ssh-keygen -R` (269), `@revoked` (267) | Taught at the line given before their use in the subsection, Question 7 and Incident C. |
| (i), moved block | host key confirmation requests (236, in the moved prediction's collapsed answer) | Glossed in place (E34): "the question, explained below, of whether to trust a server's key"; the prompt is shown at 245-251. |
| (ii) recited definition | field list, unmarked line form, bracketed port form, `@cert-authority`, host certificate, `@revoked`, what `-R` removes | One line each (263, 263, 265, 267, 267, 267, 269). Incident C's hazard paragraph (684, main 660) no longer restates what `-R` removes: "the forum's `ssh-keygen -R` command removes that stored key". |
| (ii) | procedure steps; three conditions | Defined once (275-279; 285-287). Question 7 and step 4 name them and link to the subsection. |
| (ii) | the warning's two possibilities | Stated at 273; Question 7 (463) and Incident C (687, unchanged) apply them to their scenario. |
| (iii) over 120 words | none | Largest in scope: 286 (113 words), 273 (112), 463 (110), 269 (109); the settings paragraph at 283 is 85. |

## Quotes in the new text

The only quoted spans added are the warning's own words: "Please contact your system administrator." and "Add correct host key in" at line 273, and "Offending ... key in" at line 278. All are in `osh-sshconnect` (https://raw.githubusercontent.com/openssh/openssh-portable/V_10_2_P1/sshconnect.c): `error("Please contact your system administrator.");`, the format string `Add correct host key in %.100s to get rid of this message.` and the format string `Offending %s key in %s:%lu` (key type, file, line number).

## Reseed and packet

- Seed `docs/citation-seeds/prerequisites-zero-to-terminal-module-0.8-servers-and-ssh.json` sha256 `f543fcff2e2e605fe74a4a0198011439bdeca32ad33c67259b3296ccc89deee3`: 170 claims, 64 sources, no new source. Parent: round-1 seed `b9317c385a130d06109504a278525180b2aceb1f7b756e7fdbefbccc4677c27f` with the round-1 verdicts `docs/content-upgrade/reviews/2026-12-05-zero-to-terminal-module-0.8-round1-source-verdicts.json` (sha256 `f995f7f3e3a18ba8012f70d82cd839e0d68d82766c6062d6a04beed8563feeb0`).
- Claims against main's seed: text rewritten from the new page for S08-070, S08-082, S08-102, S08-103, S08-124, S08-157, S08-160 (E34 gloss, page added as a candidate), S08-168, S08-169, S08-170, S08-174, S08-175 and S08-176; S08-171 (the first two conditions, 285-286) and S08-172 (the third condition, 287) now hold the body subsection's text; S08-173 is removed; S08-178 (265), S08-179 (267), S08-180 (273), S08-181 (275-279) and S08-182 (the bold fallback and the default-settings gate, 281-283) are added. S08-070 gains the `ssh_config` manual as a candidate (alias); S08-172 also names the OpenSSH 10.2 `sshconnect.c` source (E29) and S08-181 the `ssh_config` manual (E31). Line hints moved for S08-083 (341) and S08-095 (411).
- Packet sha256 `4323942504ab9003b9ed48f35642e527ba6a412f2fb3620b3f5bc892220d4b45`, main's builder, exit 0 with the coverage check on: no literal gap; one link gap, the S08-003 Killercoda link, waived in the seed and carried. Lineage: carried 0, re-verified 170 (source_changed 54, affected 43, touched 33, added 40); the same 10 removed IDs as main's packet.
- Round-1 SUPPORTED claims (88) against main: binding unchanged 67, changed 21. Re-opened by this repair's text: S08-070 (claim text and span, 269), S08-047, S08-048 and S08-131 (spans that include line 200). Re-opened by blob swaps only: the page blob (S08-001, S08-003, S08-084, S08-117, S08-120, S08-133 to S08-138), the lab proof blob (S08-068, S08-109, S08-125, S08-127, and S08-131 as well), and the module 0.9 page blob, which changed on main after main's seed was built (S08-002, S08-129).
- Batch plan (`--parent-task turn-kd-29`): 15 batches, 14 of 12 claims and one of 2 claims; the output files the `batch` command writes are 368349 to 1033940 bytes (`stat -c %s`).

## Lab proof

Every block moved 24 lines (476, 487, 495, 501, 527, 586, 646) and the page sha256 was rebound; no command or block changed. `lab_proof.py check` exit 0; a local run with a scratch `HOME` finished 12 of 12 statements (4 blocks PASS, 3 synthetic transcripts SKIPPED). The PR's "Lab proofs on kind" run is the execution evidence.

## Changed English lines (for the Ukrainian lane)

Against main: 200, 231-240 (main 254-263, moved unchanged), 253 (main 242), 263-269 (main 252), 271-288 (new), 339 (main 315), 412 (main 388), 463 (main 439), 684 (main 660) and 693 (main 669).
