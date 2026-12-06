# Servers and SSH source repair after the full round

The [full source round](2026-12-06-zero-to-terminal-module-0.8-full-source-round.md) left 9 unsupported claims and 3 omissions on **Servers and SSH**, and the receipt builder refused the page with `material_omissions`. This repair resolves each negative and omission with quoted capture text or with narrowed or removed wording. [Standing repair scope in #2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

## Frozen inputs and outputs

| Input or output | Value |
| --- | --- |
| Base | main `84ffb11127c3ce67716cae5b5a25a740bad8faed` |
| Lesson before | blob `79cbde8e47b1c6b5da758caed9eb9a94ee6f4779`, SHA-256 `aeb0f5f96a01997828dc4cf2f188b3aa40d1346bc7c23a946d9560d85ae5004c` |
| Lesson after | blob `9f34e5aecbf8141a20121383e2048ba952ae9666`, SHA-256 `b71175e98fb9355cb97ef7c16ff2161a8bcd4f43ef7b11a26b992e5fc635075f` |
| Lab proof after | blob `8073f19d00e7d5a5ddee374206c99787247699cd`, SHA-256 `036da366401b5701fef63fad23058508b369b9c3f50d1d5c1532f5b1a5e7e822` |
| Parent seed | SHA-256 `27c6bd0f22a7847fee2eb1adb4d01f9ebe8041f651e907d3ced853178deb1721`, the seed the full round verified |
| Prior verdicts | [full-round verdicts](2026-12-06-zero-to-terminal-module-0.8-full-source-verdicts.json), SHA-256 `c388a8ee69020b7865987cd25fb3e11c428ca5733b0a4f5c565defa29225fcb7` |
| Seed after | SHA-256 `c6e257c813989cd55ea8e5d4e1f7b839c20fff0ccd4e6e6f4ed03c26f1f2c0d7`, 171 claims, 73 sources |
| Scratch packet | SHA-256 `d4008d543a70d8a4a321c4f00c6ff6177e26ae7501d8692c8fed4f3b7b24debb` |

The seed and the packet come from main's builder, unchanged on this branch. `seed --parent-seed` and `packet --prior-seed --prior-verdicts` both exited 0. The packet has zero literal gaps and one link gap, the Killercoda scenario link of S08-003, which its link waiver admits. `killercoda.com` is not an allowlisted capture domain.

The lab proof keeps its 7 blocks and their expectations. Only `page_sha256` and the digest of block 7, the Incident C transcript that gained one line, changed. `lab_proof.py check` binds the proof to the new page, and a local run with a scratch home directory finished 12 of 12 required statements.

## New captures

All new captures come from allowlisted domains and were retrieved on 2026-12-06.

| Key | Source |
| --- | --- |
| osh-ssh-ed25519 | [OpenSSH `ssh-ed25519.c` at `V_10_2_P1`](https://raw.githubusercontent.com/openssh/openssh-portable/V_10_2_P1/ssh-ed25519.c) |
| osh-sshbuf-io | [OpenSSH `sshbuf-io.c` at `V_10_2_P1`](https://raw.githubusercontent.com/openssh/openssh-portable/V_10_2_P1/sshbuf-io.c) |
| osh-readconf | [OpenSSH `readconf.c` at `V_10_2_P1`](https://raw.githubusercontent.com/openssh/openssh-portable/V_10_2_P1/readconf.c) |
| osh-ssh-c | [OpenSSH `ssh.c` at `V_10_2_P1`](https://raw.githubusercontent.com/openssh/openssh-portable/V_10_2_P1/ssh.c) |
| man7-umask | [Linux manual page umask(2)](https://man7.org/linux/man-pages/man2/umask.2.html) |

S08-003 also cites `src/content.config.ts` and three committed repository files: `agents_extensions/shared/skills/kubedojo-drive-epic/dual-repo.md`, `docs/labs-project-plan.md` and `scripts/ci/check_lab_urls.py`.

## Negative dispositions

Each quote below was checked by script against its retained capture text or committed file. Lines are lesson lines after the repair.

| Claim | Line | Class | Disposition | Quoted capture text |
| --- | ---: | --- | --- | --- |
| S08-003 | 8 | K3 | Text unchanged; the lab-URL convention files are added as candidates, following the ZTT 0.9 S09-128 precedent. The link waiver stays. | dual-repo.md: “url: "https://killercoda.com/kubedojo/scenario/&lt;id&gt;"”; check_lab_urls.py: “module-specific \`\`https://killercoda.com/kubedojo/scenario/&lt;slug&gt;\`\` page”; labs-project-plan.md: “Connected to Killercoda creator account”; kdl-index: “"time": "25 minutes"” |
| S08-023 | 113 | K2 | "a family of tools" removed; the sentence restates RFC 4251's definition. | rfc4251: “The Secure Shell (SSH) Protocol is a protocol for secure remote login and other secure network services over an insecure network.” |
| S08-068 | 261 | K1 | Text unchanged; the lab-proof spec is dropped and `ssh-ed25519.c` is added, which gives the Ed25519 key type name and bit size. | osh-ssh-ed25519: “/\* .shortname = \*/ "ED25519",”; osh-ssh-ed25519: “/\* .keybits = \*/ 256,”; osh-ssh-ed25519: “/\* .size = \*/ NULL,”; osh-sshkey: “return impl-&gt;keybits;”; osh-sshkey: “return impl-&gt;shortname;” |
| S08-181 | 271–274 | K2 | Step 4 no longer confirms a key or a known-hosts line with `ssh-keygen -lf`; the learner asks the administrator how to install the verified key. The `ssh-keygen` manual is dropped. | osh-sshconnect: “Please contact your system administrator.”; aws-ec2-users: “If they match, you can confidently connect to your instance.” |
| S08-155 | 431 | K1 | Text unchanged; ssh(1), the POSIX `exit` utility and hostname(1) are added. | obsd-ssh: “The session terminates when the command or shell on the remote machine exits”; obsd-ssh: “SSH_CONNECTION Identifies the client and server ends of the connection.”; posix-xcu2: “The exit utility shall cause the shell to exit from its current execution environment.” |
| S08-161 | 558 | K2 | "TCP" and "the route from your network" removed; the checks are the ones the guide names. | aws-troubleshoot: “Check your security group rules.”; aws-troubleshoot: “Check the route table for the subnet.”; aws-troubleshoot: “The network ACLs must allow inbound SSH traffic from your local IP address on port 22.”; aws-troubleshoot: “If you have a firewall on your computer, verify that it allows inbound and outbound traffic from your computer on port 22.”; aws-troubleshoot: “Check the CPU load on your instance; the server may be overloaded.” |
| S08-124 | 683 | K1 | The self-reference and the `ssh-keygen -lf` step are removed; the learner asks the administrator how to install the verified key. The page and the `ssh-keygen` manual are dropped as candidates. | osh-sshconnect: “Please contact your system administrator.”; aws-ec2-users: “If they match, you can confidently connect to your instance.” |
| S08-125 | 697 | K1 | Text unchanged; the lab-proof spec is dropped and the file-mode chain is added: `ssh-keygen` saves the private key under umask 077, the file is opened with mode 0644, and umask bits are turned off from that mode. | osh-authfile: “omask = umask(077);”; osh-authfile: “r = sshbuf\_write\_file(filename, keybuf);”; osh-sshbuf-io: “open(path, O\_WRONLY \| O\_CREAT \| O\_TRUNC, 0644)”; man7-umask: “permissions in the umask are turned off from the mode argument to open(2)”; posix-ls: “- Regular file.”; osh-ssh-ed25519: “/\* .shortname = \*/ "ED25519",” |
| S08-127 | 697 | K1 | Text unchanged; the lab-proof spec is dropped and `ssh.c` and `readconf.c` are added, which print the evaluated configuration as keyword and value lines. | osh-ssh-c: “dump\_client\_config(&options, host);”; osh-readconf: “dump\_cfg\_string(oUser, o-&gt;user);”; osh-readconf: “dump\_cfg\_string(oHostname, host);”; osh-readconf: “dump\_cfg\_int(oPort, o-&gt;port);”; osh-readconf: “dump\_cfg\_strarray(oIdentityFile, o-&gt;num\_identity\_files, o-&gt;identity\_files);”; osh-readconf: “printf("%s %s\n", lookup\_opcode\_name(code), val);” |

## Omission dispositions

| Omission | Disposition | Claims |
| --- | --- | --- |
| Line 402, overwriting an existing key | The row now names the question `ssh-keygen` asks before it overwrites a file, and the fix answers `n` and reruns with `-f` and an unused file name. osh-ssh-keygen-c: “printf("Overwrite (y/n)? ");”; osh-ssh-keygen-c: “if (!confirm\_overwrite(identity\_file))”; obsd-ssh-keygen: “Specifies the filename of the key file.” | S08-183 (line 402) |
| Line 403, closing a session | `Ctrl + D` is removed from the row, so the `ignoreeof` caveat at line 302 stays the only place that teaches it. The fix types `exit` and compares `SSH_CONNECTION` with the recorded value. posix-xcu2: “The exit utility shall cause the shell to exit from its current execution environment.”; obsd-ssh: “The session terminates when the command or shell on the remote machine exits” | S08-184 (line 403) |
| Lines 642 and 646–647, the Incident C warning | The transcript gains the strict-checking line that the client prints before it stops, and its label names the source files and the default setting. Every warning line is now claimed. osh-sshconnect: “error("Offending %s key in %s:%lu",”; osh-sshconnect: “error("Host key for %.200s has changed and you have "”; osh-sshconnect2: “fatal("Host key verification failed.");”; obsd-ssh\_config: “If this flag is set to ask (the default)” | S08-185 (line 632), S08-186 (lines 636–638), S08-187 (lines 642–648) |

## Re-opened claims that the full round supported

| Claim | Line | Reason |
| --- | ---: | --- |
| S08-103 | 452 | Question 7 repeated the self-service `ssh-keygen -lf` step of S08-181 and S08-124. It now installs the verified key the way the administrator says. The `ssh-keygen` manual is dropped and the EC2 connection guide is added. |
| S08-102 | 452 | Text unchanged; it shares line 452 with S08-103, so its span changed. |
| S08-174 | 683 | Text unchanged; it shares line 683 with S08-124, so its span changed. |

Every other claim the full round supported keeps its text and candidates. Thirty-five of them have changed bindings only because a bound file changed. The page blob changed for 30 of them and the lab-proof blob for 5, and S08-104 cites both. The ZTT 0.9 page changed on main after the full round, which moves 2 claims that cite it, S08-002 and S08-129.

## Batch plan

The packet carries 79 judgments and re-verifies 92 claims in 8 batches of at most 12. The re-verified claims are 43 `source_changed`, 40 `affected`, 4 `touched` and 5 `added`. The builder computes them from four changed ranges, lines 111–175, 267–277, 393–455 and 509–702, and the census scope is the whole page.

## Class census

Membership is computed by script from the full-round seed and verdicts, not chosen by hand. K1 selects every claim whose candidates include the lesson page or the lab-proof spec, or whose text links to an anchor on the page. K2 selects every claim text that defines SSH or attributes a statement to a named source or to tool output, through `stands for`, `Amazon`, `Microsoft`, `RFC`, `manual`, `README`, `guide`, `OpenSSH`, `IANA`, `Ansible`, `ssh-keygen -l` or `SHA256:`. K3 selects every claim whose text or candidates name the lab link, the KubeDojo lab or a kubedojo-labs file. K4 lists every line of the Common Mistakes table and of the Incident C label and transcript with the claims that cover it.

### K1: candidates include the page or the lab-proof spec, or the text links to an in-page anchor (42 members)

| Claim | Full-round verdict | Disposition |
| --- | --- | --- |
| S08-001 | SUPPORTED | unchanged |
| S08-002 | SUPPORTED | unchanged |
| S08-003 | UNSUPPORTED | candidates added: agents_extensions/shared/skills/kubedojo-drive-epic/dual-repo.md, docs/labs-project-plan.md, scripts/ci/check_lab_urls.py, src/content.config.ts |
| S08-142 | SUPPORTED | unchanged |
| S08-004 | SUPPORTED | unchanged |
| S08-005 | SUPPORTED | unchanged |
| S08-144 | SUPPORTED | unchanged |
| S08-012 | SUPPORTED | unchanged |
| S08-015 | SUPPORTED | unchanged |
| S08-020 | SUPPORTED | unchanged |
| S08-022 | SUPPORTED | unchanged |
| S08-068 | UNSUPPORTED | candidates added: OpenSSH ssh-ed25519.c; candidates dropped: lab proof |
| S08-169 | SUPPORTED | unchanged |
| S08-160 | SUPPORTED | unchanged |
| S08-180 | SUPPORTED | unchanged |
| S08-181 | UNSUPPORTED | text changed; candidates dropped: man.openbsd.org/ssh-keygen |
| S08-182 | SUPPORTED | unchanged |
| S08-084 | SUPPORTED | unchanged |
| S08-153 | SUPPORTED | unchanged |
| S08-170 | SUPPORTED | unchanged |
| S08-155 | UNSUPPORTED | candidates added: man.openbsd.org/ssh, man7.org/linux/man-pages/man1/hostname.1.html, pubs.opengroup.org/onlinepubs/9799919799/utilities/V3_chap02.html |
| S08-103 | SUPPORTED | text changed; candidates added: docs.aws.amazon.com/AWSEC2/latest/UserGuide/connection-prereqs-general.html; candidates dropped: man.openbsd.org/ssh-keygen |
| S08-104 | SUPPORTED | unchanged |
| S08-107 | SUPPORTED | unchanged |
| S08-108 | SUPPORTED | unchanged |
| S08-109 | SUPPORTED | unchanged |
| S08-111 | SUPPORTED | unchanged |
| S08-117 | SUPPORTED | unchanged |
| S08-120 | SUPPORTED | unchanged |
| S08-124 | UNSUPPORTED | text changed; candidates added: docs.aws.amazon.com/AWSEC2/latest/UserGuide/connection-prereqs-general.html; candidates dropped: man.openbsd.org/ssh-keygen, page |
| S08-125 | UNSUPPORTED | candidates added: OpenSSH ssh-ed25519.c, OpenSSH sshbuf-io.c, OpenSSH sshkey.c, man7.org/linux/man-pages/man2/umask.2.html; candidates dropped: lab proof |
| S08-126 | SUPPORTED | unchanged |
| S08-127 | UNSUPPORTED | candidates added: OpenSSH readconf.c, OpenSSH ssh.c, www.rfc-editor.org/rfc/rfc5737.html; candidates dropped: lab proof |
| S08-131 | SUPPORTED | unchanged |
| S08-133 | SUPPORTED | unchanged |
| S08-134 | SUPPORTED | unchanged |
| S08-135 | SUPPORTED | unchanged |
| S08-136 | SUPPORTED | unchanged |
| S08-137 | SUPPORTED | unchanged |
| S08-138 | SUPPORTED | unchanged |
| S08-163 | SUPPORTED | unchanged |
| S08-165 | SUPPORTED | unchanged |

### K2: the text defines SSH, attributes a statement to a named source, or names fingerprint output (49 members)

| Claim | Full-round verdict | Disposition |
| --- | --- | --- |
| S08-012 | SUPPORTED | unchanged |
| S08-023 | UNSUPPORTED | text changed |
| S08-025 | SUPPORTED | unchanged |
| S08-033 | SUPPORTED | unchanged |
| S08-034 | SUPPORTED | unchanged |
| S08-038 | SUPPORTED | unchanged |
| S08-041 | SUPPORTED | unchanged |
| S08-042 | SUPPORTED | unchanged |
| S08-046 | SUPPORTED | unchanged |
| S08-047 | SUPPORTED | unchanged |
| S08-175 | SUPPORTED | unchanged |
| S08-053 | SUPPORTED | unchanged |
| S08-062 | SUPPORTED | unchanged |
| S08-063 | SUPPORTED | unchanged |
| S08-167 | SUPPORTED | unchanged |
| S08-176 | SUPPORTED | unchanged |
| S08-166 | SUPPORTED | unchanged |
| S08-064 | SUPPORTED | unchanged |
| S08-065 | SUPPORTED | unchanged |
| S08-067 | SUPPORTED | unchanged |
| S08-068 | UNSUPPORTED | candidates added: OpenSSH ssh-ed25519.c; candidates dropped: lab proof |
| S08-145 | SUPPORTED | unchanged |
| S08-181 | UNSUPPORTED | text changed; candidates dropped: man.openbsd.org/ssh-keygen |
| S08-147 | SUPPORTED | unchanged |
| S08-148 | SUPPORTED | unchanged |
| S08-149 | SUPPORTED | unchanged |
| S08-150 | SUPPORTED | unchanged |
| S08-082 | SUPPORTED | unchanged |
| S08-151 | SUPPORTED | unchanged |
| S08-152 | SUPPORTED | unchanged |
| S08-153 | SUPPORTED | unchanged |
| S08-092 | SUPPORTED | unchanged |
| S08-093 | SUPPORTED | unchanged |
| S08-097 | SUPPORTED | unchanged |
| S08-099 | SUPPORTED | unchanged |
| S08-101 | SUPPORTED | unchanged |
| S08-156 | SUPPORTED | unchanged |
| S08-103 | SUPPORTED | text changed; candidates added: docs.aws.amazon.com/AWSEC2/latest/UserGuide/connection-prereqs-general.html; candidates dropped: man.openbsd.org/ssh-keygen |
| S08-104 | SUPPORTED | unchanged |
| S08-112 | SUPPORTED | unchanged |
| S08-161 | UNSUPPORTED | text changed |
| S08-162 | SUPPORTED | unchanged |
| S08-115 | SUPPORTED | unchanged |
| S08-157 | SUPPORTED | unchanged |
| S08-158 | SUPPORTED | unchanged |
| S08-124 | UNSUPPORTED | text changed; candidates added: docs.aws.amazon.com/AWSEC2/latest/UserGuide/connection-prereqs-general.html; candidates dropped: man.openbsd.org/ssh-keygen, page |
| S08-165 | SUPPORTED | unchanged |
| S08-185 | new | new claim |
| S08-187 | new | new claim |

### K3: the text or candidates name the lab link, the KubeDojo lab or a kubedojo-labs file (9 members)

| Claim | Full-round verdict | Disposition |
| --- | --- | --- |
| S08-003 | UNSUPPORTED | candidates added: agents_extensions/shared/skills/kubedojo-drive-epic/dual-repo.md, docs/labs-project-plan.md, scripts/ci/check_lab_urls.py, src/content.config.ts |
| S08-084 | SUPPORTED | unchanged |
| S08-085 | SUPPORTED | unchanged |
| S08-153 | SUPPORTED | unchanged |
| S08-159 | SUPPORTED | unchanged |
| S08-155 | UNSUPPORTED | candidates added: man.openbsd.org/ssh, man7.org/linux/man-pages/man1/hostname.1.html, pubs.opengroup.org/onlinepubs/9799919799/utilities/V3_chap02.html |
| S08-104 | SUPPORTED | unchanged |
| S08-110 | SUPPORTED | unchanged |
| S08-128 | SUPPORTED | unchanged |

### K4: Common Mistakes rows and the Incident C label and transcript (22 lines)

| Line | Part | Covering claims |
| ---: | --- | --- |
| 397 | Common Mistakes row: Sharing your private key | S08-154 |
| 398 | Common Mistakes row: Forgetting you are on a remote server | S08-159 |
| 399 | Common Mistakes row: Pasting a password somewhere visible | S08-094 |
| 400 | Common Mistakes row: Using the wrong remote username | S08-095 |
| 401 | Common Mistakes row: Accepting or removing a host key to silence a warning | S08-164, S08-170 |
| 402 | Common Mistakes row: Overwriting an existing key | S08-183 |
| 403 | Common Mistakes row: Leaving sessions open after the task | S08-184 |
| 632 | Incident C label | S08-185 |
| 635 | Incident C transcript | none (the typed command) |
| 636 | Incident C transcript | S08-186 |
| 637 | Incident C transcript | S08-186 |
| 638 | Incident C transcript | S08-186 |
| 639 | Incident C transcript | S08-123 |
| 640 | Incident C transcript | S08-123 |
| 641 | Incident C transcript | S08-123 |
| 642 | Incident C transcript | S08-187 |
| 643 | Incident C transcript | S08-187 |
| 644 | Incident C transcript | S08-187 |
| 645 | Incident C transcript | S08-187 |
| 646 | Incident C transcript | S08-187 |
| 647 | Incident C transcript | S08-187 |
| 648 | Incident C transcript | S08-187 |
