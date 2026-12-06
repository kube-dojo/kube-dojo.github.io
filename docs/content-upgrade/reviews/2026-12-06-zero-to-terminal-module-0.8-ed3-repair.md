# ZTT 0.8 Servers and SSH: editorial repair ED3-01 and ED3-02

- Card: #2278 (rolling Zero to Terminal card). Stream epic 13636.
- Task: `turn-kd-29-ztt08ed3`, author `claude-opus-5-5` (anthropic). Written 2026-12-06T03:17Z; revised for review rounds 1-4 (last revision 2026-12-06T04:24Z). #4255 reached its five reviewed heads at `7a20367b6625c5f3399182256cc56f161b7ed419`; the CTO seat's cap disposition (https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7451664067) authorized one replacement PR, task `turn-kd-29-ztt08ed3b` (author `claude-opus-5-5`), which carries #4255's diff unchanged and fixes the open findings E22, E23 and E24 (revision committed 2026-12-06T04:45:47Z; revised for its review round 1 at 2026-12-06T04:58Z).
- Scope: the two open editorial findings on #4251 from call `turn-kd-28-ztt08fix2b-ed1` (grok-4.7-high, NEEDS_CHANGES, 33/40 and 21/25; reply sha256 `f32c800598309d7d7155510a76f2c4fc2e4149e5bd9205857d840f68b5a116e6`), every other member of their two classes, and the findings of this PR's review rounds. The security conclusion that #4251's review approved is kept: verify the key out of band, record it as a line with no marker, and contact the administrator unless the stated conditions can be confirmed.
- Covered by the standing reviewed diff exception on #2278 (issuecomment-7441146627).
- Page before: blob `902ee085cede8a3526a311b222dc39c657e07c4c`, sha256 `8a62eee2a949de072e4479c91c3bf06ba9326be60e5d837a7097ec8361551570` (708 lines). Page after: blob `c322720db8c5c676cdc90ff5569f2387612a010b`, sha256 `eda50baf6c75d3cf9f97df7fb9b94c844b61f4ede173bd4761034fd4f634b68c` (711 lines). #4255's capped head had blob `a076cbe2b67f515f739234a07f8a2c341807c998`, sha256 `b57320395418fedc045afce597e296e8120bf9e747dd61c44bf9d386346f1ea6`; the replacement changes only line 252 (E22, E25).

Line numbers below are this page's unless marked "main". This page adds one line after main 231 and two after main 240, so main lines 232-240 are one higher here and main lines from 241 on are three higher.

## Findings and dispositions

| ID | Finding (editorial call ed1) | Disposition |
| --- | --- | --- |
| ED3-01 | Question 7 and Incident C step 4 ask a beginner to confirm "a fresh SSH handshake", "a shared existing connection" and "every revocation" without explaining them, and say "two things" but list three. | Fixed at lines 439 and 669 (main 436 and 666). Both say "three things" and "all three", state the administrator fallback before the conditions, and give each condition its own sentence ("First", "Second", "Third"). Question 7 explains them; step 4 names the same three and points to Question 7's answer. |
| ED3-02 | Line 249 still reads as the recovery step after verification, and "marker", `@cert-authority` and `@revoked` are undefined there. | Fixed at line 252 (main 249): the paragraph defines a marker and both marker values from sshd(8), states only what `ssh-keygen -R` removes and keeps, says that removing those lines does not by itself verify the replacement key, and says this module does not use `-R` as the response to a changed host key, pointing to Question 7 and Incident C. The Common Mistakes fix cell at line 388 (main 385), which the finding names, adds "for a changed key, follow the careful response in Question 7". |

## Quotes in the new text

Every double-quoted span added by this repair, checked verbatim (whitespace and curly quotes normalized) against the retained capture named. The pre-existing `"Add correct host key in ..."` elision is unchanged; `osh-sshconnect` holds the format string `Add correct host key in %.100s to get rid of this message.`

| Line | Quote | Capture (slug, URI) |
| --- | --- | --- |
| 242 | "Specifies the hash algorithm used when displaying key fingerprints" | `obsd-ssh_config`, https://man.openbsd.org/ssh_config.5 (FingerprintHash: "Valid options are: md5 and sha256 (the default).") |
| 252 | "are taken directly from the host key" | `obsd-sshd`, https://man.openbsd.org/sshd ("The keytype and base64-encoded key are taken directly from the host key; they can be obtained, for example, from /etc/ssh/ssh_host_rsa_key.pub.") |
| 252 | "may optionally be enclosed within ‘[’ and ‘]’ brackets then followed by ‘:’ and a non-standard port number" (E22) | `obsd-sshd`, https://man.openbsd.org/sshd ("A hostname or address may optionally be enclosed within ‘[’ and ‘]’ brackets then followed by ‘:’ and a non-standard port number.") |
| 252 | "the value of the ssh(1) HostkeyAlias if it was specified, or the canonical server hostname if the ssh(1) CanonicalizeHostname option was used" (E25) | `obsd-sshd`, https://man.openbsd.org/sshd ("When ssh(1) is authenticating a server, this will be the host name given by the user, the value of the ssh(1) HostkeyAlias if it was specified, or the canonical server hostname if the ssh(1) CanonicalizeHostname option was used.") |
| 252 | "to indicate that the line contains a certification authority (CA) key" | `obsd-sshd`, https://man.openbsd.org/sshd |
| 252 | "to indicate that the key contained on the line is revoked and must not ever be accepted" | `obsd-sshd`, https://man.openbsd.org/sshd |
| 439, 669 | "Please contact your system administrator." | `osh-sshconnect`, https://raw.githubusercontent.com/openssh/openssh-portable/V_10_2_P1/sshconnect.c (the warning's format string) |
| 439 | "is accepted if any matching line has the proper key" | `obsd-sshd`, https://man.openbsd.org/sshd ("When performing host authentication, authentication is accepted if any matching line has the proper key; ...") |
| 439 | "if the server has presented a certificate for authentication, the key of the certification authority that signed the certificate" | `obsd-sshd`, https://man.openbsd.org/sshd (same sentence as the quote above: "either one that matches exactly or, if the server has presented a certificate for authentication, the key of the certification authority that signed the certificate.") |
| 439 | "the initial SSH protocol handshake and key exchange" | `obsd-ssh_config`, https://man.openbsd.org/ssh_config.5 (ConnectTimeout: "This timeout is applied both to establishing the connection and to performing the initial SSH protocol handshake and key exchange.") |
| 439 | "how the server authentication is done" | `rfc4253`, https://www.rfc-editor.org/rfc/rfc4253 (section 6.5: "The key exchange method specifies how one-time session keys are generated for encryption and for authentication, and how the server authentication is done.") |
| 439 | "will try to reuse the master instance's network connection rather than initiating new ones" | `obsd-ssh_config`, https://man.openbsd.org/ssh_config.5 (ControlMaster) |
| 439 | "will be refused for host authentication" | `obsd-ssh_config`, https://man.openbsd.org/ssh_config.5 (RevokedHostKeys: "Keys listed in this file will be refused for host authentication.") |

Unquoted new statements and the capture text each one restates:

| Line | New statement | Capture text |
| --- | --- | --- |
| 200 | `-t ed25519` selects the type of key to create; ssh-keygen(1) lists `ed25519` among the possible values | `obsd-ssh-keygen` `-t`: "Specifies the type of key to create. The possible values are "ecdsa", "ecdsa-sk", "ed25519 (the default)," ..." |
| 232 | In one man-in-the-middle case that RFC 4251 describes, an attacker places a device between the client and the server, and the device tries to mimic the legitimate server and offers its public key to the client. | `rfc4251` section 9.3.4: "The first is where an attacker places a device between the client and the server before the session is initiated. In this case, the attack device is trying to mimic the legitimate server and will offer its public key to the client when the client initiates a session." |
| 242 | `SHA256:` names the fingerprint's hash algorithm | `osh-sshkey` (OpenSSH 10.2p1 `sshkey.c`): `sshkey_fingerprint` passes `ssh_digest_alg_name(dgst_alg)` to `fingerprint_b64`, which writes the algorithm name before the digest; `osh-digest-openssl` (`digest-openssl.c`) maps `SSH_DIGEST_SHA256` to the name `"SHA256"`; `obsd-ssh_config` FingerprintHash (quoted above) |
| 244 | `-l` shows the fingerprint of a public key file and `-f` names that file | `obsd-ssh-keygen`: "-l Show fingerprint of specified public key file." and "-f filename Specifies the filename of the key file." |
| 252 | sshd(8) lists a line's fields as an optional marker, the host names, the key type, the base64-encoded key and a comment | `obsd-sshd`: "Each line in these files contains the following fields: marker (optional), hostnames, keytype, base64-encoded key, comment." (the wording #4251 already uses at lines 439 and 669) |
| 252 | the fields are separated by spaces and the comment is optional; a line with no marker has the form `<host names> <key type> <base64-encoded key>`, with an optional comment after them | `obsd-sshd`: "The fields are separated by spaces." and "The optional comment field continues to the end of the line, and is not used."; the form follows the field list with the marker left out |
| 252 | Removing those lines does not by itself verify the replacement key | `obsd-ssh-keygen` `-R`: "Removes all keys belonging to the specified hostname (with optional port number) from a known_hosts file."; `rfc4251` section 4.1 on checking the host key (when it is not checked, the connection "becomes vulnerable to active man-in-the-middle attacks") |
| 439 | connection sharing (`ControlMaster`) | `obsd-ssh_config` ControlMaster: "Enables the sharing of multiple sessions over a single network connection." |
| 439 | the `RevokedKeys` file shown earlier, which the server uses to refuse keys for public key authentication | `obsd-sshd_config` RevokedKeys: "Keys listed in this file will be refused for public key authentication." (page line 261 already says this) |
| 439 | your client checks all four known-hosts files by default | page line 231 (S08-166, `obsd-ssh_config` UserKnownHostsFile and GlobalKnownHostsFile defaults) |

The three checks and the conditional administrator fallback in Question 7 and Incident C step 4 are this module's guidance, not a procedure a source prescribes. Their claims (S08-171, S08-172, S08-173) are bound as mixed: the page itself plus the captures that state each mechanism (the warning, ControlMaster, RevokedHostKeys, the `@revoked` marker, the key exchange).

## Census (both classes, whole page)

Class (i): a word that states or implies a count that does not match the list it introduces, including distributive wording ("each", "every", "different") and ordinals ("first"). Swept with a case-insensitive grep for both, either, neither, two to ten, twice, several, single, "one of", each, every, different, first, separate, distinct and another over all lines.

| Line | Count word and list | Disposition |
| --- | --- | --- |
| 103 | "both on your laptop" (application, photo) | matches |
| 113 | "both a protocol and a family of tools" | matches |
| 117 | "two sides" (client `ssh`, server `sshd`) | matches |
| 137 | "Naming each step ... First the client contacts ... Then ... After" | ordered steps, matches |
| 139 | "Both prompts below" (two prompt lines) | matches |
| 223 | "The two methods" (password, SSH key pair table) | matches |
| 231 | "all four the known-hosts files" (two per-user files, two system-wide files); "every later connection" | matches |
| 252 | "either `@cert-authority` ... or `@revoked`" (new) | matches |
| 254, 259, 261 | "five engineers", "five public keys", "each design", "each login", "Each engineer's public key is its own line" | matches (one key per engineer) |
| 267 (main 264) | "two common mistakes" (treating connection as the whole job, forgetting to disconnect) | matches |
| 267 (main 264) | "Each phase has a different question" over three phases with four questions | **member (review E2, E17)**, fixed: "The questions change as the session moves on: at the beginning, ... and ...; in the middle, ...; and at the end, ..." (no count word) |
| 293 (main 290) | "every ordinary command keeps its spelling but changes its target" | describes all commands on the remote side; not a list |
| 306 (main 303) | "each message points at a different stage", while the table puts two messages at "Connecting" | **member (review E8)**, fixed: "each message helps identify which stage failed" |
| 315 (main 312) | "Each check in the last column comes from the named vendor's guide" | matches (each cell names its vendor) |
| 317 | "three times" | not a list |
| 323, 397, 685 | "four values" (client IP and port, server IP and port) | matches |
| 353, 378 | "Neither result", "both use it" | matches |
| 388 | "independent channel first" | ordering, not a count |
| 425 | "a different stage" ("Permission denied" vs connection) | matches |
| 439 | "two possibilities" (eavesdropping, changed key) | matches |
| 439 (main 436) | "confirm two things" with three conditions; "If you cannot confirm both" | **member (ED3-01)**, fixed: "three things", "all three", First/Second/Third |
| 445, 498, 516 | "three parts", "three synthetic transcripts", "first and last outcomes" (Diagnose, Evaluate), "three tasks", "all three servers" | matches |
| 460, 468, 483, 676 | "the two files", "the four settings", "the four facts" | matches |
| 545, 550, 555 (main 542, 547, 552) | "**First check:**" over a group of checks | **member (review E2)**, fixed: relabelled "**Checks to start with:**" |
| 605, 615, 663 | "either", "neither", "names both" | matches |
| 669 (main 666) | "confirm two things" with three conditions; "If you cannot confirm both" | **member (ED3-01)**, fixed: "three things", "all three", First/Second/Third |

Class (ii): a term, option or procedure step a beginner meets before the page explains it. Swept by a script inventory (`tools/inventory.py` in the evidence archive) of every backticked span in prose and a lexicon of about 150 technical words and phrases, with each term's first prose line: 292 entries. Literal example values (addresses, host names, file names, sample output and messages quoted as output) are not terms. Every remaining technical entry has a row below. This PR changes only lines 200, 232, 242, 244, 252, 267, 306, 388, 439, 545, 550, 555 and 669 (232 and 242 are new); every term whose rows cite only other lines is on main's page with the same wording, so it is pre-existing rather than introduced by this PR (review policy section 4).

| Term or option (first use) | Disposition |
| --- | --- |
| "fresh SSH handshake" (439, 669) | **member (ED3-01)**, fixed: explained at 439 as a new connection that performs what ssh_config(5) calls "the initial SSH protocol handshake and key exchange", with RFC 4253's "how the server authentication is done"; 669 points to it |
| "shared existing connection" (439, 669) | **member (ED3-01)**, fixed: explained at 439 with ssh_config(5) ControlMaster |
| "every revocation your client applies" (439, 669) | **member (ED3-01)**, fixed: 439 says a revocation marks a key that must be refused, gives a `@revoked` line and `RevokedHostKeys` as examples, and separates them from the server's `RevokedKeys` (line 261) |
| "marker", `@cert-authority`, `@revoked` (252) | **member (ED3-02)**, fixed: defined at 252 from sshd(8) before later uses (439, 660, 669) |
| "man-in-the-middle" (231, 250; 439 and 663 pair the term with the warning's "eavesdropping") | **member**, fixed: line 232 gives RFC 4251's first man-in-the-middle case, right after the first use |
| `ssh-keygen -t ed25519` (203) | **member (review E3, E9)**, fixed: line 200, before the command, says `-t` selects the type of key to create, from ssh-keygen(1) |
| `SHA256:` label (238, 250) | **member (review E3)**, fixed: line 242, directly after the synthetic prompt that first shows it and before the learner is asked to compare fingerprints (244-250), says it names the fingerprint's hash algorithm (sshkey.c, digest-openssl.c, ssh_config(5) FingerprintHash) |
| `ssh-keygen -lf` (247; again 465, 669) | **member (review E9)**, fixed: line 244, before the command, says `-l` shows the fingerprint of a public key file and `-f` names that file |
| `grep -E` and its pattern (468, 471) | the sentence says in plain words what the filter keeps ("selects the lines that match its pattern, here the four settings `user`, `hostname`, `port` and `identityfile`", main's wording, restored after review E16). `-E` selects extended regular expressions (POSIX grep: "-E Match using extended regular expressions."); how that option and the pattern work is outside this exercise, which asks the learner to read the four printed lines |
| the pipe `\|` (471), standard output (293) | taught in module 0.3 (First Commands: a pipe sends the left command's output to the right command; standard output and input) |
| "fast-forward" (571, 615) | taught in module 0.6 (Git Basics) |
| the server's console (244), "On the server, print its host key fingerprint" (491) | 244 lists the out-of-band means (a telephone call with the administrator, a secured web page or the server's own console output); the console command is for whoever has console access. In Part 2 the learner's own lab machine is the server (`localhost`); on another server, line 489 says to use what its owner gives |
| `environment=` option, shell initialization scripts (158) | incidental: named only as reasons `USER` can differ; the learner compares the printed values |
| cloud images and their default user names (317, 387) | incidental: the learner uses the user name the lab or provider instructions give, as the fix cell says |
| "kernel", "thread" (353) | incidental: inside the capabilities sentence; the learner's task is to read `whoami`'s output |
| "API server" (637) | incidental: a scenario label for the host in Incident C |
| "server spoofing" (231) | covered by line 232 (a device that tries to mimic the legitimate server) |
| "ordinary host-key lines" (252, 660) | glossed in place ("those without a marker"), after the marker definition |
| "host key" (81, 137; defined 231) | 81 is a forward pointer ("Later in this module you will see how SSH checks the server's identity itself, with its host key"); 137 says the server proves its identity with it; 231 defines it |
| "effective user ID" (81, 158) | incidental: the context check needs only the user name `whoami` prints; line 353 explains what the user ID means for permission checks (the superuser has ID 0, a regular account does not) |
| "fingerprint" (231), "out-of-band check" (244), known-hosts files (231), "public host key" (234) | explained at first use |
| host certificate (439: "if the server has presented a certificate for authentication") | **review E24**: named, not taught; the learner recognizes a matching `@cert-authority` line as another trust path and uses the administrator fallback when its effect is unclear |
| bracketed host name and non-default port (252), `HostkeyAlias`, `CanonicalizeHostname`, "canonical server hostname" (252) | **review E22, E25**: the bracketed form is shown with an example (`[localhost]:2222`; ports are taught in module 0.7); the two options and the canonical name are named, not taught, inside the quoted sshd(8) sentence: the learner needs only that the name `ssh` looks up can differ from the one given, and Question 7 (439) says that not being able to tell which keys the client would accept is a reason to contact the administrator |
| "certification authority (CA) key", "base64-encoded key" (252) | named, not taught: the learner only recognizes the marker and records a line without one, and checks the key with `ssh-keygen -lf` |
| `BatchMode` (187), "passphrase" (213), `authorized_keys` (215), `RevokedKeys` (261), `ssh-keygen -R` (252), `ssh-keygen -p` (213), `-v`, `-p`, `-i` (162), `-f` (200), `-N`, `-C` (460), `-G`, `-F none` (468), `mktemp -d` (449), `ECONNREFUSED`, `ETIMEDOUT` (117), `localhost`, loopback (64), superuser, capabilities (353), `ignoreeof`, end-of-file (289) | explained at or before first use |
| `rm -rf` (302), `rm -r` (478), `ls -l` (464), `ls -la` (578) | taught in the earlier module 0.3 (First Commands) |
| DNS name (131), port (27, 64) | taught in the prerequisite module 0.7 (DNS resolution, ports) |
| "transport layer", "integrity protection" (115) | named, not taught: line 115 lists what the protocol's lower part provides; the module's tasks use only server authentication (taught at 231-252) and the encrypted connection (56) |
| "hash" (231), "hash algorithm" (242) | named: a fingerprint is defined as a hash of a public key, and the learner's task is to compare two fingerprint strings (244-250); what a hash function computes is not needed for that |
| "key exchange method" (439) | inside the quoted RFC 4253 sentence; the page glosses the phase itself ("the initial SSH protocol handshake and key exchange") and needs only that server authentication happens there |
| "interactive shell" (56), "login shell" (170) | 137 says the server starts a shell for your remote user and your terminal becomes its window; 170 contrasts it with a one-off remote command |
| "synopsis", "destination" (170) | explained in place: the manual's order of options, destination and command |
| "signature" (189) | explained in place: created with the private key, checked with the public key |
| `StrictModes`, file permissions (215) | explained in place (`sshd` refuses a file others can write unless that check is off); permissions are taught in module 0.4 |
| `sshconnect.c` (234), `connect(2)`, `connect()` (315, 425) | provenance pointers to the OpenSSH source and the manual page; the learner reads the quoted messages, not the code |
| exit status, `echo $?` (88) | explained in place (`0` means success, any other value an error) |
| `#` comment lines (359) | explained in place (lines starting with `#` are ignored) |
| `touch`, `nano`, `git pull`, `-rw-------` (88, 293, 615, 683) | taught in modules 0.3-0.6 (files, editing, Git, file modes) |
| "jump host", "proxy" (64) | scoping qualifiers for the `localhost` claim; the learner uses neither; editorial call ed1 read them and raised no finding |
| "session channel", "X11 and TCP connections" (289) | incidental: the prediction answer names where remote output travels and quotes when ssh(1) ends a session; no task depends on them |
| security group rules, route table, subnet, network ACL (310, 544), network security group rules (311, 425, 550) | incidental vendor terms: each sits in a check labelled as that vendor's guide for its own servers (the "Checks in a vendor troubleshooting guide" column); the learner reports which check applies, not how to change it |
| `iptables`, `REJECT --reject-with tcp-reset`, "TCP RST packet" (315, 549) | incidental: the sentence names a firewall's reply as one cause of `Connection refused`; the learner's task is to recognize a refused connection |
| "managed nodes" (363) | incidental: names Ansible's target only to contrast its shape with `ssh` |

## Review of record

Rounds by gpt-6.2-sol (openai, native Codex), each with `SECURITY_VERDICT: PASS` (no path that follows the stated conditions accepts another key or drops a revocation).

- Round 1: task `turn-kd-29-ztt08ed3-r1`, head `d91fa48dfa8a6eb35592c65713a3a9692d683425`, CHANGES_REQUESTED.
- Round 2: task `turn-kd-29-ztt08ed3-r2`, head `3215d28b23c72e9d0aded0c3132bef22f54259b5`, CHANGES_REQUESTED. It confirmed E1, E4, E5 and E7 resolved and contested E2, E3 and E6 through new findings E8, E9 and E13.
- Round 3: task `turn-kd-29-ztt08ed3-r3`, head `9b3981da1067ebb160e0a53f5b64816b649fea88`, CHANGES_REQUESTED. It confirmed E1, E4, E5, E7, E8 and E10-E13 resolved and contested E2, E3 and E9 through E15, E16 and E17.
- Round 4: task `turn-kd-29-ztt08ed3-r4`, head `8a0d89427adf1ccd8085cbaa6f77b4efe506bc71`, CHANGES_REQUESTED. It confirmed E1, E2, E4, E5, E7, E8, E11-E13 and E17 resolved and found no remaining count-word mismatch; it contested E15 through E18, and E3, E9 and E16 through E19 and E20.
- Round 5: task `turn-kd-29-ztt08ed3-r5`, head `7a20367b6625c5f3399182256cc56f161b7ed419`, CHANGES_REQUESTED, with open findings E22 (P2), E23 (P2) and E24 (P3). That head was #4255's fifth reviewed head, so the PR was capped there.
- Replacement: under the cap disposition above, this PR carries #4255's diff at `7a20367b` byte for byte and adds the fixes for E22, E23 and E24. Its delta review starts at round 1 of its own budget and covers those IDs (review policy section 4 scope closure).
- Replacement round 1 (#4259): task `turn-kd-29-ztt08ed3b-r1`, gpt-6.2-sol (native Codex), head `d500966034b2b88fd01b527e97bbac26c075d61f`, CHANGES_REQUESTED, `SECURITY_VERDICT: PASS`. It confirmed the carried diff byte for byte, E23 and E24 resolved and the packet, bindings and batch plan; it raised E25 (P2, on the E22 sentence) and E26 (P3).

| ID | Round, priority | Finding | Disposition |
| --- | --- | --- | --- |
| E1 | 1, P2 | The line-231 insertion changed the bound span of round-1 SUPPORTED claims S08-061 and S08-063, and the record did not list them. | Fixed: the RFC 4251 sentence is its own source line (232) in the same paragraph, so line 231 keeps main's bytes. The binding list below names every round-1 SUPPORTED claim whose binding changes, with its cause. |
| E2 | 1, P2 | "Each phase has a different question" introduces four questions for three phases; Incident A labels groups of checks "First check". | Fixed at 267, 545, 550 and 555; census rows added. |
| E3 | 1, P2 | The first-use census missed `-t ed25519`, the `SHA256:` label, session channel and X11, security groups and network ACLs, TCP RST, and the host key's earlier uses at 81 and 137. | Fixed: glosses for `-t` and `SHA256:`; dispositions for the incidental terms; host key row corrected. |
| E4 | 1, P2 | The handshake gloss said the setup "includes the key exchange", which the sources do not state. | Fixed: line 439 uses ssh_config(5)'s phrase "the initial SSH protocol handshake and key exchange". |
| E5 | 1, P3 | "as the warning says" was attached to the module's conditional fallback. | Fixed at 439 and 669: the fallback is its own sentence, and the warning's words are quoted separately. |
| E6 | 1, P3 | Line 249 did not say that removing a stored key gives no identity evidence. | Replaced by E13's wording. |
| E7 | 1, P3 | The batch sizes depend on the `--parent-task` value. | Fixed: the batch plan names `--parent-task turn-kd-29`. |
| E8 | 2, P2 | Line 307 (main 303) says "each message points at a different stage", but the table puts two messages at "Connecting". | Fixed at 306: "each message helps identify which stage failed"; census row added. |
| E9 | 2, P2 | The `-t` gloss followed the command; `ssh-keygen -lf`'s options and "effective user ID" had no gloss or disposition. | Fixed: the `-t` gloss is in the lead-in at 200; the `-l`/`-f` gloss is at 244, before the command; "effective user ID" has an incidental disposition; every command option on the page now has a row. |
| E10 | 2, P2 | The PR body described an earlier head; the man-in-the-middle row said the term was only paraphrased at 440. | Fixed: PR body refreshed for this head; the row now says 439 and 663 pair the term with "eavesdropping". |
| E11 | 2, P2 | S08-176 (`SHA256:`) had only ssh_config(5), which does not state the prefix. | Fixed: S08-176 adds `osh-sshkey` and `osh-digest-openssl`, both already retained. |
| E12 | 2, P2 | S08-171 and S08-172 bound the module's checklist and fallback as external-only claims. | Fixed: both are mixed (the page plus the mechanism captures), like S08-173. |
| E13 | 2, P3 | "leaves the server's identity unverified" says more than the sources. | Fixed at 252: "Removing those lines does not by itself verify the replacement key". |
| E15 | 3, P2 | Question 7's second check does not explain why recording one verified key may not make it the only accepted key. | Fixed at 439: "Recording one key does not remove the others: sshd(8) says that host authentication "is accepted if any matching line has the proper key", and your client checks all four known-hosts files by default, so a line for this host in another of them can still be accepted. If you cannot tell which keys your client would accept for this host, that is a reason to contact the administrator." Incident C step 4 points to this answer. |
| E16 | 3, P2 | The `grep -E` gloss introduced regular-expression syntax; the census missed transport layer, integrity protection, hash, hash algorithm and key exchange method; the `SHA256:` gloss follows its first appearance. | Fixed: line 468 is back to main's plain-language wording and the pattern has a disposition; rows added for every listed term and for the rest of a scripted first-use inventory; the `SHA256:` row states its placement. |
| E17 | 3, P3 | "Each phase has its own questions" still distributes a plural over phases with one question. | Fixed at 267: "The questions change as the session moves on: ...". |
| E18 | 4, P2 | Question 7's second check does not say that a matching `@cert-authority` line is another trust path. | Fixed at 439: "A matching `@cert-authority` line counts as well: the proper key can also be, sshd(8) says, "if the server has presented a certificate for authentication, the key of the certification authority that signed the certificate"." Incident C step 4 points to this answer. |
| E19 | 4, P2 | The answers ask for an unmarked `known_hosts` line without showing its form. | Fixed at 252: the fields are separated by spaces, the comment is optional, the key type and base64-encoded key "are taken directly from the host key" (for example the server's public host key file), and a line with no marker has the form `<host names> <key type> <base64-encoded key>`. Lines 439 and 669 say "Record it as a line with no marker, in the form shown with the `ssh-keygen -R` paragraph". No connection command is added. |
| E20 | 4, P2 | The census omitted `-E`'s role, the pipe, the server console (244, 491), `environment=` and shell initialization scripts, standard output, cloud images, kernel and thread, fast-forward and API server, and pinned port at 162. | Fixed: a row for each (prerequisite module, in-place explanation or incidental, with the reason); port now cites 27 and 64. All are on main's page unchanged. |
| E21 | 4, P3 | The PR body said "Both review rounds". | Fixed in the PR body. |
| E22 | 5, P2 | The unmarked-line template at 252 does not say that a server on a non-default port (the lesson uses 2222) is written `[hostname]:port` in the host-name field. | Fixed at 252 in the replacement PR (wording as revised for E25): after the template, "When `ssh` looks up the key by the host name you gave it and the server uses a non-default port, write that name in the bracketed form: sshd(8) says a host name "may optionally be enclosed within ‘[’ and ‘]’ brackets then followed by ‘:’ and a non-standard port number", as in `[localhost]:2222`." The quote is verbatim in the retained `obsd-sshd` capture. S08-168's span runs from the marker sentence to the `@revoked` quote, so it now contains this sentence. |
| E23 | 5, P2 | S08-103 contains a page-local reference ("in the form shown with the `ssh-keygen -R` paragraph") but has only external candidates. | Fixed in the seed: S08-103 has the page itself as a candidate (kind mixed), as S08-124 has. |
| E24 | 5, P3 | The certification authority sentence at 439 introduces a host certificate with no census disposition. | Fixed: class (ii) row "host certificate (439)": named, not taught. |
| E25 | #4259 round 1, P2 | The E22 sentence applies the bracketed form to every non-default port, but `ssh` can look up a `HostKeyAlias` value instead of the host name. | Fixed at 252: the sentence applies "When `ssh` looks up the key by the host name you gave it", and the next sentence says the name looked up is not always the one given, quoting sshd(8): "the value of the ssh(1) HostkeyAlias if it was specified, or the canonical server hostname if the ssh(1) CanonicalizeHostname option was used". S08-168 contains both sentences. |
| E26 | #4259 round 1, P3 | The record dated its revision 05:05Z, after its own commit (04:45:47Z) and CI. | Fixed: line 4 gives the commit time and this revision's `date -u` time. |

## Reseed and lineage

- Claims: the archived ledger of #4251 (`claims-2b.txt`) with its `line=` pins shifted for the inserted lines; S08-070, S08-103 and S08-124 rewritten from the page (S08-108 is back to main's text); and eleven claims added: S08-167 (232, RFC 4251), S08-168 (marker definition, 252), S08-169 (the `-R` limit and pointer, 252), S08-170 (Common Mistakes pointer, 388), S08-171 and S08-172 (Question 7 conditions, 439, mixed), S08-173 (step 4 conditions, 669, mixed), S08-174 (step 4 mismatch sentence, split from S08-124 unchanged), S08-175 (`-t`, 200), S08-176 (`SHA256:`, 242), S08-177 (`-l` and `-f`, 244). 166 claims, 64 sources, one carried waiver (S08-003 Killercoda link). No new capture was added; all candidates are captures that #4251's seed already retains.
- Seed: sha256 `e409ad24b2c93f615caf19c064890eb0ca5f193ff74360262ca8a018b30dff83`; packet sha256 `3b9b76b41d9cf54fa3deb47f6c457b11a428b854469b0bf5bfb1a9d9013bd2b6`. The seed's `page_commit` is this branch's page commit `47d35bee6`, because the builder records `HEAD` at seed time; no builder step reads that field. Against #4255's capped seed (sha256 `e6ff099a...`, packet `4639c30a...`), the replacement seed changes only the page blob (`a076cbe2` to `c322720d`) and the lab proof blob (`e0da5d3c` to `90b2e4f9`) in the claims that cite them, S08-168's text (E22, E25) and S08-103's candidates and kind (E23).
- Parent: the brief asked for `--parent-seed` at main's seed (sha256 `39134d3a...`) with the round-1 verdict set (sha256 `f995f7f3...`). The builder refused that packet: `refused: prior verdict set is not bound to the parent inventory`. The round-1 verdict set binds to the round-1 seed (sha256 `b9317c385a130d06109504a278525180b2aceb1f7b756e7fdbefbccc4677c27f`), which is also the parent recorded in main's seed. This seed uses that parent, the same lineage #4251 used.
- Lineage against round 1: carried 0, re-verified 166 (source_changed 54, affected 43, touched 33, added 36), removed 10 (the same 10 #4251 removed). Changed range lines 1-711, as on #4251: every claim re-verifies in fix round 1 with or without this repair.
- Bindings of the 88 round-1 SUPPORTED claims, main seed and page against this seed and page (`claim_bindings`): 67 unchanged; 21 changed:
  - S08-070: its own text and span (ED3-02 rewrote it; its candidates are unchanged).
  - S08-047, S08-048 and S08-131: span only (line 200), because E9 asks for the `-t` gloss before the command; their text and candidates are unchanged. S08-131 also has the lab proof blob swap.
  - S08-067: span only (lines 244-247), because E9 asks for the `-l`/`-f` gloss before the command; text and candidates unchanged.
  - 16 by the builder-forced git-object swaps only: the page blob (`902ee085` to `c322720d`) for S08-001, S08-002, S08-003, S08-084, S08-117, S08-120, S08-133, S08-134, S08-135, S08-136, S08-137 and S08-138; the lab proof blob (`44cba425` to `90b2e4f9`) for S08-068, S08-109, S08-125 and S08-127.
  - No candidate was added to any claim round 1 SUPPORTED.
- Packet: main's builder `packet` exits 0 (coverage check on; the S08-003 link gap is waived). Shadow census with this page and the lab proof stripped from every candidate list: no gap beyond the waived link. Character census of the changed lines 200, 231, 232, 242, 244, 252, 267, 306, 388, 439, 545, 550, 555 and 669 (468 is back to main's bytes): every character is inside a claim except framing that main's census also left unclaimed (200: "You do not need to create a key to read this module;" and "When you create one for real use,"; 244: "This module calls that an out-of-band check."; 267 and 306: the lifecycle and connection-failure lead-ins; 388: the "Mistake" and "Why It Happens" cells; 545, 550, 555: the bullet labels).
- Batch plan (`batch --parent-task turn-kd-29`, 12 claims each): 14 batches, 13 of 12 claims and one of 10; sizes 457783, 611153, 473486, 441601, 396466, 656571, 1158203, 526671, 699093, 587114, 848487, 878009, 1008798 and 660363 bytes.

## Lab proof

`scripts/labs/proofs/ztt-0.8-servers-and-ssh.json` binds page sha256 `eda50baf...`; each block's page line moved by 3 for the inserted lines (452, 463, 471, 477, 503, 562, 622), and block bodies, digests and expectations are unchanged. The replacement's E22 and E25 edits add no line, so only the page digest changed from #4255's proof. `lab_proof.py check` exits 0. A local `run` with a scratch HOME passes 12 of 12 statements; the PR's "Lab proofs on kind" job is the execution evidence.
