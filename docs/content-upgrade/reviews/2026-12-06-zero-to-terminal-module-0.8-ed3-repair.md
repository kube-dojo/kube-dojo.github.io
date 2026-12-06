# ZTT 0.8 Servers and SSH: editorial repair ED3-01 and ED3-02

- Card: #2278 (rolling Zero to Terminal card). Stream epic 13636.
- Task: `turn-kd-29-ztt08ed3`, author `claude-opus-5-5` (anthropic). Written 2026-12-06T03:17Z.
- Scope: the two open editorial findings on #4251 from call `turn-kd-28-ztt08fix2b-ed1` (grok-4.7-high, NEEDS_CHANGES, 33/40 and 21/25; reply sha256 `f32c800598309d7d7155510a76f2c4fc2e4149e5bd9205857d840f68b5a116e6`), plus every other member of their two classes. The security conclusion that #4251's review approved is kept: verify the key out of band, record it as a line with no marker, and contact the administrator unless the stated conditions can be confirmed.
- Covered by the standing reviewed diff exception on #2278 (issuecomment-7441146627).
- Page before: blob `902ee085cede8a3526a311b222dc39c657e07c4c`, sha256 `8a62eee2a949de072e4479c91c3bf06ba9326be60e5d837a7097ec8361551570`. Page after: blob `de315f87c7b881d8c47100d32a04aa3dfe78eeeb`, sha256 `a361e350742c98570ef7e8b9e0d653bd7f25b3a0a8f48f295ef985537edc2531`.

## Findings and dispositions

| ID | Finding (editorial call ed1) | Disposition |
| --- | --- | --- |
| ED3-01 | Question 7 and Incident C step 4 ask a beginner to confirm "a fresh SSH handshake", "a shared existing connection" and "every revocation" without explaining them, and say "two things" but list three. | Fixed at lines 436 and 666. Both now say "three things", state the administrator fallback before the conditions, and give each condition its own sentence ("First", "Second", "Third"). Question 7 explains them; step 4 names the same three and points to Question 7's answer. |
| ED3-02 | Line 249 still reads as the recovery step after verification, and "marker", `@cert-authority` and `@revoked` are undefined there. | Fixed at line 249: the paragraph now defines a marker and both marker values from sshd(8), states only what `ssh-keygen -R` removes and keeps, and says this module does not use `-R` as the response to a changed host key, pointing to Question 7 and Incident C. The Common Mistakes fix cell at line 385, which the finding names as reading like permission to remove a key, now adds "for a changed key, follow the careful response in Question 7". |

## Quotes in the new text

Every double-quoted span added by this repair, checked verbatim (whitespace and curly quotes normalized) against the retained capture named. The pre-existing `"Add correct host key in ..."` elision is unchanged; `osh-sshconnect` holds the format string `Add correct host key in %.100s to get rid of this message.`

| Line | Quote | Capture (slug, URI) |
| --- | --- | --- |
| 249 | "to indicate that the line contains a certification authority (CA) key" | `obsd-sshd`, https://man.openbsd.org/sshd |
| 249 | "to indicate that the key contained on the line is revoked and must not ever be accepted" | `obsd-sshd`, https://man.openbsd.org/sshd |
| 436 | "how the server authentication is done" | `rfc4253`, https://www.rfc-editor.org/rfc/rfc4253 (section 6.5: "The key exchange method specifies how one-time session keys are generated for encryption and for authentication, and how the server authentication is done.") |
| 436 | "will try to reuse the master instance's network connection rather than initiating new ones" | `obsd-ssh_config`, https://man.openbsd.org/ssh_config.5 (ControlMaster) |
| 436 | "will be refused for host authentication" | `obsd-ssh_config`, https://man.openbsd.org/ssh_config.5 (RevokedHostKeys: "Keys listed in this file will be refused for host authentication.") |

Unquoted new statements and the capture text each one restates:

| Line | New statement | Capture text |
| --- | --- | --- |
| 231 | In one man-in-the-middle case that RFC 4251 describes, an attacker places a device between the client and the server, and the device tries to mimic the legitimate server and offers its public key to the client. | `rfc4251` section 9.3.4: "The first is where an attacker places a device between the client and the server before the session is initiated. In this case, the attack device is trying to mimic the legitimate server and will offer its public key to the client when the client initiates a session." |
| 249 | sshd(8) lists a line's fields as an optional marker, the host names, the key type, the base64-encoded key and a comment | `obsd-sshd`: "Each line in these files contains the following fields: marker (optional), hostnames, keytype, base64-encoded key, comment." (the same wording #4251 already uses at lines 436 and 666) |
| 436 | the setup at the start of a new SSH connection, which includes the key exchange | `rfc4253` section 4.2: "Key exchange will begin immediately after sending this identifier."; `obsd-ssh_config` ConnectTimeout: "performing the initial SSH protocol handshake and key exchange" |
| 436 | connection sharing (`ControlMaster`) | `obsd-ssh_config` ControlMaster: "Enables the sharing of multiple sessions over a single network connection." |
| 436 | the `RevokedKeys` file shown earlier, which the server uses to refuse keys for public key authentication | `obsd-sshd_config` RevokedKeys: "Keys listed in this file will be refused for public key authentication." (page line 258 already says this) |

## Census (both classes, whole page)

Class (i): a count word that does not match the list it introduces. Swept with a case-insensitive grep for both, either, neither, two to ten, twice, several, single, "one of" and "each of" over all 708 lines.

| Line | Count word and list | Disposition |
| --- | --- | --- |
| 103 | "both on your laptop" (application, photo) | matches |
| 113 | "both a protocol and a family of tools" | matches |
| 117 | "two sides" (client `ssh`, server `sshd`) | matches |
| 139 | "Both prompts below" (two prompt lines) | matches |
| 223 | "The two methods" (password, SSH key pair table) | matches |
| 231 | "all four the known-hosts files" (`~/.ssh/known_hosts`, `~/.ssh/known_hosts2`, `/etc/ssh/ssh_known_hosts`, `/etc/ssh/ssh_known_hosts2`) | matches |
| 249 | "either `@cert-authority` ... or `@revoked`" (new) | matches |
| 251 | "five engineers", "five public keys" | matches (one key per engineer) |
| 264 | "two common mistakes" (treating connection as the whole job, forgetting to disconnect) | matches. The next sentence ("Each phase has a different question") has no count word; its four questions span three phases. Not a member; left unchanged. |
| 314 | "three times" | not a list |
| 320 | "four space-separated values" (client IP, client port, server IP, server port) | matches |
| 350 | "Neither result" (root, regular account) | matches |
| 375 | "both use it" (client and server) | matches |
| 394 | "four values that identify the client and server ends" | matches line 320 |
| 436 | "two possibilities" (eavesdropping, changed key) | matches |
| 436 | "confirm two things" with three conditions; "If you cannot confirm both" | **member (ED3-01)**, fixed: "three things", "all three", First/Second/Third |
| 442 | "three parts" (Part 1, Part 2, Diagnostic Challenge); "three synthetic transcripts" (Incidents A, B, C) | matches |
| 457 | "the two files" (`practice_key`, `practice_key.pub`) | matches |
| 465 | "the four settings" (`user`, `hostname`, `port`, `identityfile`) | matches |
| 480 | "the four facts" (user, host, port, key file) | matches |
| 495 | "first and last outcomes" (Diagnose, Evaluate); "three tasks" (three listed); "The three transcripts" | matches |
| 513 | "all three servers" (three sessions in Incident A) | matches |
| 602 | "either newly created or with an updated timestamp" | matches |
| 612 | "neither the flag's creation nor an outage" | matches |
| 660 | "names both" (the two possibilities) | matches |
| 666 | "confirm two things" with three conditions; "If you cannot confirm both" | **member (ED3-01)**, fixed: "three things", "all three", First/Second/Third |
| 673 | "the two key files", "the four facts" | matches |
| 682 | "four values" (client address and port, server address and port) | matches |

Class (ii): a term or procedure step a beginner meets before the page explains it. Swept with first-use line numbers for the host-trust and procedure terms.

| Term (first use before this repair) | Disposition |
| --- | --- |
| "fresh SSH handshake" (436, 666; nowhere else) | **member (ED3-01)**, fixed: glossed at 436 as the setup at the start of a new SSH connection, which includes the key exchange, with RFC 4253's "how the server authentication is done"; 666 points to it |
| "shared existing connection" (436, 666) | **member (ED3-01)**, fixed: glossed at 436 with ssh_config(5) ControlMaster's "will try to reuse the master instance's network connection rather than initiating new ones" |
| "every revocation your client applies" (436, 666) | **member (ED3-01)**, fixed: 436 says a revocation marks a key that must be refused, gives a `@revoked` line and `RevokedHostKeys` as examples, and separates them from the server's `RevokedKeys` (line 258) |
| "marker", `@cert-authority`, `@revoked` (249) | **member (ED3-02)**, fixed: defined at 249 from sshd(8) before any later use (436, 657, 666) |
| "ordinary host-key lines" (249, 657) | glossed in place ("those without a marker") at both lines; now follows the marker definition |
| "man-in-the-middle" (231, 247; only paraphrased at 436) | **member**, fixed: line 231 adds RFC 4251's first man-in-the-middle case, at the term's first use |
| "server spoofing" (231) | covered by the same sentence (a device that tries to mimic the legitimate server) |
| "certification authority (CA) key" (436, 666; now 249) | named, not taught: the learner only has to recognize the marker and record a line without one |
| "base64-encoded key" (436, 666; now 249) | a field name in sshd(8)'s list; the learner copies the administrator's key and checks it with `ssh-keygen -lf` |
| "host key" (231), "fingerprint" (231), "out-of-band check" (241), `known_hosts` (231), "public host key" (233) | explained at first use |
| `BatchMode` (187), "passphrase" (213), `authorized_keys` (215), `RevokedKeys` (258) | explained at or before first use |
| `ssh-keygen -R` (249) | explained at first use; no longer reads as a step (ED3-02) |
| "jump host", "proxy" (64) | not near a procedure step; editorial call ed1 read them and raised no finding |

## Reseed and lineage

- Claims: the archived ledger of #4251 (`claims-2b.txt`) with S08-070, S08-103 and S08-124 rewritten from the page and eight claims added: S08-167 (line 231), S08-168 (marker definition, 249), S08-169 (the `-R` pointer, 249, page), S08-170 (Common Mistakes pointer, 385, page), S08-171 and S08-172 (Question 7 conditions, 436), S08-173 (step 4 conditions, 666), S08-174 (step 4 mismatch sentence, split from S08-124 unchanged). 163 claims, 64 sources, one carried waiver (S08-003 Killercoda link). No new capture was added; all candidates are captures that #4251's seed already retains.
- Candidates: S08-070 keeps its candidates (round 1 SUPPORTED it); no candidate was added to any claim the round-1 set SUPPORTED. The only candidate changes on existing claims are the two builder-forced git-object swaps: the page blob `902ee085` to `de315f87` and the lab proof blob `44cba425` to `4bc99496`.
- Parent: the brief asked for `--parent-seed` at main's seed (sha256 `39134d3a...`) with the round-1 verdict set (sha256 `f995f7f3...`). The builder refused that packet: `refused: prior verdict set is not bound to the parent inventory`. The round-1 verdict set binds to the round-1 seed (sha256 `b9317c385a130d06109504a278525180b2aceb1f7b756e7fdbefbccc4677c27f`), which is also the parent recorded in main's seed. This seed uses that parent, the same lineage #4251 used.
- Seed: sha256 `65e1103b18b132e4a8caac2ffaa3a6c374f6dea35a003eb28543133d3cb7a224`; packet sha256 `9e8646d1e91ecfde0a672276f29aff145a2a1af84ee7dea4f3230b1c3aba7864`. The seed's `page_commit` is this branch's page commit `ab4bc9ee`, because the builder records `HEAD` at seed time; no builder step reads that field.
- Lineage against round 1: carried 0, re-verified 163 (source_changed 54, affected 45, touched 31, added 33), removed 10 (the same 10 #4251 removed). Changed range lines 1-708, as on #4251: every claim re-verifies in fix round 1 with or without this repair. The eight added claims and the three rewritten ones (S08-070, S08-103, S08-124) are the claims this edit re-opens; the others had already been re-opened by #4251.
- Packet: main's builder `packet` exits 0 (coverage check on; the S08-003 link gap is waived). Shadow census with this page and the lab proof stripped from every candidate list: no gap beyond the waived link. Character census of lines 231, 249, 385, 436 and 666: every character is inside a claim except the line-385 "Mistake" and "Why It Happens" cells, which #4251's census also left unclaimed.
- Batch plan (`batch`, 12 claims each): 14 batches; 13 of 12 claims and one of 7; packet sizes 450467, 606437, 471128, 439243, 464572, 680798, 1075198, 557079, 701987, 649771, 922562, 1161020, 935213 and 650300 bytes.

## Lab proof

`scripts/labs/proofs/ztt-0.8-servers-and-ssh.json` now binds page sha256 `a361e350...`. `lab_proof.py check` exits 0. A local `run` with a scratch HOME passes 12 of 12 statements; the PR's "Lab proofs on kind" job is the execution evidence.
