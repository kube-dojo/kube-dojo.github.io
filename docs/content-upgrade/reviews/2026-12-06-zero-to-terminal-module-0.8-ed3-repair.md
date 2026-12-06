# ZTT 0.8 Servers and SSH: editorial repair ED3-01 and ED3-02

- Card: #2278 (rolling Zero to Terminal card). Stream epic 13636.
- Task: `turn-kd-29-ztt08ed3`, author `claude-opus-5-5` (anthropic). Written 2026-12-06T03:17Z; revised for review round 1 at 2026-12-06T03:36Z.
- Scope: the two open editorial findings on #4251 from call `turn-kd-28-ztt08fix2b-ed1` (grok-4.7-high, NEEDS_CHANGES, 33/40 and 21/25; reply sha256 `f32c800598309d7d7155510a76f2c4fc2e4149e5bd9205857d840f68b5a116e6`), every other member of their two classes, and the findings of this PR's review round 1. The security conclusion that #4251's review approved is kept: verify the key out of band, record it as a line with no marker, and contact the administrator unless the stated conditions can be confirmed.
- Covered by the standing reviewed diff exception on #2278 (issuecomment-7441146627).
- Page before: blob `902ee085cede8a3526a311b222dc39c657e07c4c`, sha256 `8a62eee2a949de072e4479c91c3bf06ba9326be60e5d837a7097ec8361551570` (708 lines). Page after: blob `2afc2856ba429ea23a20fa44649effd80d538fa8`, sha256 `63793df785a75f6f736a2a3bb7edad5e70cf84486fc3ca31e3918a2f2fa946f3` (712 lines).

Line numbers below are this page's unless marked "main".

## Findings and dispositions

| ID | Finding (editorial call ed1) | Disposition |
| --- | --- | --- |
| ED3-01 | Question 7 and Incident C step 4 ask a beginner to confirm "a fresh SSH handshake", "a shared existing connection" and "every revocation" without explaining them, and say "two things" but list three. | Fixed at lines 440 and 670 (main 436 and 666). Both say "three things" and "all three", state the administrator fallback before the conditions, and give each condition its own sentence ("First", "Second", "Third"). Question 7 explains them; step 4 names the same three and points to Question 7's answer. |
| ED3-02 | Line 249 still reads as the recovery step after verification, and "marker", `@cert-authority` and `@revoked` are undefined there. | Fixed at line 253 (main 249): the paragraph defines a marker and both marker values from sshd(8), states only what `ssh-keygen -R` removes and keeps, says that removing those lines leaves the server's identity unverified, and says this module does not use `-R` as the response to a changed host key, pointing to Question 7 and Incident C. The Common Mistakes fix cell at line 389 (main 385), which the finding names, adds "for a changed key, follow the careful response in Question 7". |

## Quotes in the new text

Every double-quoted span added by this repair, checked verbatim (whitespace and curly quotes normalized) against the retained capture named. The pre-existing `"Add correct host key in ..."` elision is unchanged; `osh-sshconnect` holds the format string `Add correct host key in %.100s to get rid of this message.`

| Line | Quote | Capture (slug, URI) |
| --- | --- | --- |
| 243 | "Specifies the hash algorithm used when displaying key fingerprints" | `obsd-ssh_config`, https://man.openbsd.org/ssh_config.5 (FingerprintHash: "Valid options are: md5 and sha256 (the default).") |
| 253 | "to indicate that the line contains a certification authority (CA) key" | `obsd-sshd`, https://man.openbsd.org/sshd |
| 253 | "to indicate that the key contained on the line is revoked and must not ever be accepted" | `obsd-sshd`, https://man.openbsd.org/sshd |
| 440, 670 | "Please contact your system administrator." | `osh-sshconnect`, https://raw.githubusercontent.com/openssh/openssh-portable/V_10_2_P1/sshconnect.c (the warning's format string) |
| 440 | "the initial SSH protocol handshake and key exchange" | `obsd-ssh_config`, https://man.openbsd.org/ssh_config.5 (ConnectTimeout: "This timeout is applied both to establishing the connection and to performing the initial SSH protocol handshake and key exchange.") |
| 440 | "how the server authentication is done" | `rfc4253`, https://www.rfc-editor.org/rfc/rfc4253 (section 6.5: "The key exchange method specifies how one-time session keys are generated for encryption and for authentication, and how the server authentication is done.") |
| 440 | "will try to reuse the master instance's network connection rather than initiating new ones" | `obsd-ssh_config`, https://man.openbsd.org/ssh_config.5 (ControlMaster) |
| 440 | "will be refused for host authentication" | `obsd-ssh_config`, https://man.openbsd.org/ssh_config.5 (RevokedHostKeys: "Keys listed in this file will be refused for host authentication.") |

Unquoted new statements and the capture text each one restates:

| Line | New statement | Capture text |
| --- | --- | --- |
| 207 | `-t ed25519` selects the type of key to create; ssh-keygen(1) lists `ed25519` among the possible values | `obsd-ssh-keygen` `-t`: "Specifies the type of key to create. The possible values are "ecdsa", "ecdsa-sk", "ed25519 (the default)," ..." |
| 233 | In one man-in-the-middle case that RFC 4251 describes, an attacker places a device between the client and the server, and the device tries to mimic the legitimate server and offers its public key to the client. | `rfc4251` section 9.3.4: "The first is where an attacker places a device between the client and the server before the session is initiated. In this case, the attack device is trying to mimic the legitimate server and will offer its public key to the client when the client initiates a session." |
| 253 | sshd(8) lists a line's fields as an optional marker, the host names, the key type, the base64-encoded key and a comment | `obsd-sshd`: "Each line in these files contains the following fields: marker (optional), hostnames, keytype, base64-encoded key, comment." (the wording #4251 already uses at lines 440 and 670) |
| 253 | Removing those lines leaves the server's identity unverified | `obsd-ssh-keygen` `-R`: "Removes all keys belonging to the specified hostname (with optional port number) from a known_hosts file." (a file edit only; #4251's ssh-keygen.c capture shows marked lines are kept); `rfc4251` section 4.1: when the host key is not checked, the connection "becomes vulnerable to active man-in-the-middle attacks" |
| 440 | connection sharing (`ControlMaster`) | `obsd-ssh_config` ControlMaster: "Enables the sharing of multiple sessions over a single network connection." |
| 440 | the `RevokedKeys` file shown earlier, which the server uses to refuse keys for public key authentication | `obsd-sshd_config` RevokedKeys: "Keys listed in this file will be refused for public key authentication." (page line 262 already says this) |

## Census (both classes, whole page)

Class (i): a word that states or implies a count that does not match the list it introduces, including distributive wording ("each", "first"). Swept with a case-insensitive grep for both, either, neither, two to ten, twice, several, single, "one of", "each" and "first" over all lines.

| Line | Count word and list | Disposition |
| --- | --- | --- |
| 103 | "both on your laptop" (application, photo) | matches |
| 113 | "both a protocol and a family of tools" | matches |
| 117 | "two sides" (client `ssh`, server `sshd`) | matches |
| 137 | "First the client contacts ... Then ... After" | ordered steps, matches |
| 139 | "Both prompts below" (two prompt lines) | matches |
| 224 | "The two methods" (password, SSH key pair table) | matches |
| 232 | "all four the known-hosts files" (two per-user files, two system-wide files) | matches |
| 253 | "either `@cert-authority` ... or `@revoked`" (new) | matches |
| 255 | "five engineers", "five public keys" | matches (one key per engineer) |
| 268 (main 264) | "two common mistakes" (treating connection as the whole job, forgetting to disconnect) | matches |
| 268 (main 264) | "Each phase has a different question" over three phases with four questions | **member (review E2)**, fixed: "Each phase has its own questions: at the beginning, ... and ...; in the middle, ...; and at the end, ..." |
| 318 | "three times" | not a list |
| 324, 398, 686 | "four values" (client IP and port, server IP and port) | matches |
| 354, 379 | "Neither result", "both use it" | matches |
| 440 | "two possibilities" (eavesdropping, changed key) | matches |
| 440 (main 436) | "confirm two things" with three conditions; "If you cannot confirm both" | **member (ED3-01)**, fixed: "three things", "all three", First/Second/Third |
| 446, 499, 517 | "three parts", "three synthetic transcripts", "first and last outcomes" (Diagnose, Evaluate), "three tasks", "all three servers" | matches |
| 461, 469, 484, 677 | "the two files", "the four settings", "the four facts" | matches |
| 546, 551, 556 (main 542, 547, 552) | "**First check:**" over a group of checks | **member (review E2)**, fixed: relabelled "**Checks to start with:**" |
| 606, 616, 664 | "either", "neither", "names both" | matches |
| 670 (main 666) | "confirm two things" with three conditions; "If you cannot confirm both" | **member (ED3-01)**, fixed: "three things", "all three", First/Second/Third |

Class (ii): a term, option or procedure step a beginner meets before the page explains it. Swept with first-use line numbers for the host-trust, key, network and diagnosis terms.

| Term (first use) | Disposition |
| --- | --- |
| "fresh SSH handshake" (440, 670) | **member (ED3-01)**, fixed: explained at 440 as a new connection that performs what ssh_config(5) calls "the initial SSH protocol handshake and key exchange", with RFC 4253's "how the server authentication is done"; 670 points to it |
| "shared existing connection" (440, 670) | **member (ED3-01)**, fixed: explained at 440 with ssh_config(5) ControlMaster |
| "every revocation your client applies" (440, 670) | **member (ED3-01)**, fixed: 440 says a revocation marks a key that must be refused, gives a `@revoked` line and `RevokedHostKeys` as examples, and separates them from the server's `RevokedKeys` (line 262) |
| "marker", `@cert-authority`, `@revoked` (253) | **member (ED3-02)**, fixed: defined at 253 from sshd(8) before later uses (440, 661, 670) |
| "man-in-the-middle" (232, 251; only paraphrased at 440) | **member**, fixed: line 233 gives RFC 4251's first man-in-the-middle case, right after the first use |
| `-t ed25519` (203) | **member (review E3)**, fixed: line 207 says it selects the type of key to create, from ssh-keygen(1) |
| `SHA256:` label (239, 251) | **member (review E3)**, fixed: line 243 says it names the fingerprint's hash algorithm, from ssh_config(5) FingerprintHash |
| "server spoofing" (232) | covered by line 233 (a device that tries to mimic the legitimate server) |
| "ordinary host-key lines" (253, 661) | glossed in place ("those without a marker"), after the marker definition |
| "host key" (81, 137; defined 232) | 81 is a forward pointer ("Later in this module you will see how SSH checks the server's identity itself, with its host key"); 137 says the server proves its identity with it; 232 defines it |
| "fingerprint" (232), "out-of-band check" (245), known-hosts files (232), "public host key" (235) | explained at first use |
| "certification authority (CA) key", "base64-encoded key" (253) | named, not taught: the learner only recognizes the marker and records a line without one, and checks the key with `ssh-keygen -lf` |
| `BatchMode` (187), "passphrase" (214), `authorized_keys` (216), `RevokedKeys` (262), `ssh-keygen -R` (253), `-v` (162), `-p`, `-i` (162), `ECONNREFUSED`, `ETIMEDOUT` (117), `localhost`, loopback (64), superuser, capabilities (354), `ignoreeof`, end-of-file (290) | explained at or before first use |
| DNS name (131), port (162) | taught in the prerequisite module 0.7 (DNS resolution, ports) |
| "jump host", "proxy" (64) | scoping qualifiers for the `localhost` claim; the learner uses neither; editorial call ed1 read them and raised no finding |
| "session channel", "X11 and TCP connections" (290) | incidental: the prediction answer names where remote output travels and quotes when ssh(1) ends a session; no task depends on them |
| security group rules, route table, subnet, network ACL (311, 545), network security group rules (312, 426, 551) | incidental vendor terms: each sits in a check labelled as that vendor's guide for its own servers (the "Checks in a vendor troubleshooting guide" column); the learner reports which check applies, not how to change it |
| `iptables`, `REJECT --reject-with tcp-reset`, "TCP RST packet" (316, 550) | incidental: the sentence names a firewall's reply as one cause of `Connection refused`; the learner's task is to recognize a refused connection |
| "managed nodes" (364) | incidental: names Ansible's target only to contrast its shape with `ssh` |

## Review of record, round 1

Task `turn-kd-29-ztt08ed3-r1`, gpt-6.2-sol (openai, native Codex), head `d91fa48dfa8a6eb35592c65713a3a9692d683425`: CHANGES_REQUESTED, `SECURITY_VERDICT: PASS` (no path that follows the stated conditions accepts another key or drops a revocation). It reproduced the packet digest, the round-1 parent binding and the five new quotations.

| ID | Priority | Finding | Disposition |
| --- | --- | --- | --- |
| E1 | P2 | The line-231 insertion changed the bound span of round-1 SUPPORTED claims S08-061 and S08-063, and the record did not list them. | Fixed: the RFC 4251 sentence is now its own source line (233) in the same paragraph, so the existing host-trust line (main 231, now 232) keeps its bytes. The binding table below lists every round-1 SUPPORTED claim whose binding changes. |
| E2 | P2 | "Each phase has a different question" introduces four questions for three phases; Incident A labels groups of checks "First check". | Fixed (line 268 groups the questions by phase; lines 546, 551, 556 say "Checks to start with"); census rows added. |
| E3 | P2 | The first-use census missed `-t ed25519`, the `SHA256:` label, session channel and X11, security groups and network ACLs, TCP RST, and the host key's earlier uses at 81 and 137. | Fixed: glosses for `-t` (207) and `SHA256:` (243), which the exercise needs; dispositions for the incidental terms; host key row corrected. The class was re-swept (table above). |
| E4 | P2 | The handshake gloss said the setup "includes the key exchange", which the sources do not state. | Fixed: line 440 uses ssh_config(5)'s own phrase, "the initial SSH protocol handshake and key exchange". |
| E5 | P3 | "as the warning says" was attached to the module's conditional fallback. | Fixed at 440 and 670: the fallback is its own sentence, and the warning's words are quoted separately ("Please contact your system administrator."). |
| E6 | P3 | Line 249 did not say that removing a stored key gives no identity evidence. | Fixed: "Removing those lines leaves the server's identity unverified" (S08-169, candidates page, rfc4251, ssh-keygen(1)). |
| E7 | P3 | The batch sizes depend on the `--parent-task` value, which the record omitted. | Fixed: the batch plan names `--parent-task turn-kd-29`. |

## Reseed and lineage

- Claims: the archived ledger of #4251 (`claims-2b.txt`) with its `line=` pins shifted for the four inserted lines, S08-070, S08-103 and S08-124 rewritten from the page, and ten claims added: S08-167 (233, RFC 4251), S08-168 (marker definition, 253), S08-169 (identity unverified and the `-R` pointer, 253), S08-170 (Common Mistakes pointer, 389), S08-171 and S08-172 (Question 7 conditions, 440), S08-173 (step 4 conditions, 670), S08-174 (step 4 mismatch sentence, split from S08-124 unchanged), S08-175 (`-t`, 207), S08-176 (`SHA256:`, 243). 165 claims, 64 sources, one carried waiver (S08-003 Killercoda link). No new capture was added; all candidates are captures that #4251's seed already retains.
- Seed: sha256 `2405dd1a687e4198e4d64f5dcc567eb19250a5ee28db8e0f8fb8e65b180ab58c`; packet sha256 `e3b9288b9eab3658492241afdfb7732f8cc2de5d65bad923450fb897adb76ade`. The seed's `page_commit` is this branch's page commit `1d5be94b4`, because the builder records `HEAD` at seed time; no builder step reads that field.
- Parent: the brief asked for `--parent-seed` at main's seed (sha256 `39134d3a...`) with the round-1 verdict set (sha256 `f995f7f3...`). The builder refused that packet: `refused: prior verdict set is not bound to the parent inventory`. The round-1 verdict set binds to the round-1 seed (sha256 `b9317c385a130d06109504a278525180b2aceb1f7b756e7fdbefbccc4677c27f`), which is also the parent recorded in main's seed. This seed uses that parent, the same lineage #4251 used.
- Lineage against round 1: carried 0, re-verified 165 (source_changed 54, affected 45, touched 31, added 35), removed 10 (the same 10 #4251 removed). Changed range lines 1-712, as on #4251: every claim re-verifies in fix round 1 with or without this repair.
- Bindings of the 88 round-1 SUPPORTED claims, main seed and page against this seed and page (`claim_bindings`): 70 unchanged. S08-070 changes by its own text and span (the edit re-opens it; its candidates are unchanged). 17 change only by the builder-forced git-object swaps: the page blob (`902ee085` to `2afc2856`) for S08-001, S08-002, S08-003, S08-084, S08-117, S08-120, S08-133, S08-134, S08-135, S08-136, S08-137 and S08-138; the lab proof blob (`44cba425` to `c00e42e1`) for S08-068, S08-109, S08-125, S08-127 and S08-131. No other candidate changed on any claim round 1 SUPPORTED.
- Packet: main's builder `packet` exits 0 (coverage check on; the S08-003 link gap is waived). Shadow census with this page and the lab proof stripped from every candidate list: no gap beyond the waived link. Character census of lines 207, 232, 233, 243, 253, 268, 389, 440, 546, 551, 556 and 670: every character is inside a claim except line 268 (the lifecycle framing), the line-389 "Mistake" and "Why It Happens" cells, and the three "Checks to start with:" labels, which #4251's census also left unclaimed at main 264, 385, 542, 547 and 552.
- Batch plan (`batch --parent-task turn-kd-29`, 12 claims each): 14 batches, 13 of 12 claims and one of 9; sizes 452444, 607657, 471738, 439853, 394713, 780065, 1066699, 555598, 692510, 595407, 832590, 874338, 1005196 and 652262 bytes.

## Lab proof

`scripts/labs/proofs/ztt-0.8-servers-and-ssh.json` binds page sha256 `63793df7...`; each block's page line moved by 4 for the inserted lines (453, 464, 472, 478, 504, 563, 623), and block bodies, digests and expectations are unchanged. `lab_proof.py check` exits 0. A local `run` with a scratch HOME passes 12 of 12 statements; the PR's "Lab proofs on kind" job is the execution evidence.
