# Source repair after round 1: prerequisites/zero-to-terminal/module-0.8-servers-and-ssh.md (fix 2)

Zero to Terminal 0.8 "Servers and SSH" (#2278) failed its first source round. The [round-1 record](2026-12-05-zero-to-terminal-module-0.8-round1-source-round.md) has 52 UNSUPPORTED claims and 30 omissions, and its receipt was refused with `material_omissions`. This repair changes the page, the lab proof and the seed so that fix round 1 can run. It runs no source round. Fix round 1 runs after this PR lands, with the same verifier seat as round 1. The standing reviewed diff exception on #2278 covers the paths (https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627).

The rule used throughout: state what the captured sources state. Where no captured source states an inference, a piece of advice or a framing sentence, the page now states the facts the sources give, or the sentence is cut.

## Binding

- Page before: blob `912bc5e2add6593ee73515ac0270bcc3fd0b9265`, SHA-256 `b33c53cf0fadb26b83b569ab2fbaccd48bc1a21b1116349d6a2bf19c5854a0bb` (715 lines).
- Page after: blob `902ee085cede8a3526a311b222dc39c657e07c4c`, SHA-256 `8a62eee2a949de072e4479c91c3bf06ba9326be60e5d837a7097ec8361551570` (708 lines). The capped head of #4242 had blob `a8794ac3208572b16c404a17bb2e09814d4d9dc8`, SHA-256 `837670fbfddd9aac401ed3b767be388713f98b0fc9c7bd628ca309f16539608c` (709 lines); the replacement section below lists the changes since.
- Seed: SHA-256 `39134d3ac178bc5906cccf546e2baeec02edc731b60ba15b8ab76fb7de81aeb6`. It holds 155 claims and 64 sources, and keeps one link waiver (S08-003, the frontmatter lab link).
  - Parent seed (main): `b9317c385a130d06109504a278525180b2aceb1f7b756e7fdbefbccc4677c27f`.
  - Prior verdict set: [`2026-12-05-zero-to-terminal-module-0.8-round1-source-verdicts.json`](2026-12-05-zero-to-terminal-module-0.8-round1-source-verdicts.json), SHA-256 `f995f7f3e3a18ba8012f70d82cd839e0d68d82766c6062d6a04beed8563feeb0`.
  - The seed was rebuilt on the replacement branch, which starts from main `0233c3b04f08f8e06a0c4870c58033741496bed7`, so the sibling pages it cites (0.5, 0.6, 0.7, 0.9 and the track index) are bound at main's bytes. The seed's `page_commit` is the replacement's page commit. No tool reads that field.
  - Seed author: `claude-opus-5-5` (anthropic). TruffleHog 3.99.0 ran on the seed (archive checked against the pinned SHA-256), with no finding and no redaction.
- Scratch packet: main's builder (`build_source_receipt packet --seed <seed> --prior-seed <parent> --prior-verdicts <prior set>`) exited 0. Packet SHA-256: `3b0df332f4871b82729d6e5438ec9e838e20f0c548b8f81a620919a30cb1cdc4`.
  - Literal gaps: 0. Link gaps: 0 apart from the waived S08-003 frontmatter link.
  - A shadow census reran `coverage_gaps` with every repository path removed from each claim's candidates. It found 0 literal gaps.
- The lab proof `scripts/labs/proofs/ztt-0.8-servers-and-ssh.json` was regenerated from a fresh inventory with the same expectations. Only `page_sha256` and block line numbers changed, because no code block changed. `lab_proof.py check` binds it to the new page. Execution evidence is the PR's "Lab proofs on kind" run. This task runs no SSH client or server on the host.

## Fix-round plan

The edit reaches the first block (frontmatter and metadata) and almost every section, so nothing carries: all 155 claims are re-verified. Census scope is `page`, because the prior set reported omissions.

| Reason | Count | Claims |
|---|---:|---|
| `source_changed` | 54 | Every claim that cites the page or the lab proof, S08-035 (now with the ssh(1) capture as a candidate) and the claims given new candidates |
| `touched` | 31 | Wording, span or scope changed |
| `added` | 25 | S08-142 to S08-166 |
| `affected` | 45 | Unchanged claims in a changed block, listed below |

Removed claims (their text is off the page): S08-006, S08-059, S08-060, S08-069, S08-071, S08-100, S08-122, S08-130, S08-140, S08-141.

Batch plan: 13 batches, 12 claims each and 11 in the last. Probe batch packets range from 437 KB to 1.01 MB; batches 12 and 7 are the largest.

**Affected claims (could flip).** These 45 claims kept their claim digest and were SUPPORTED in round 1. A negative verdict on any of them is a verdict flip, and its adjudicator must come from outside openai (page author), anthropic (this repairer) and xai (round-1 verifier): S08-007, S08-008, S08-016, S08-017, S08-018, S08-019, S08-023, S08-027, S08-028, S08-029, S08-030, S08-036, S08-037, S08-038, S08-039, S08-040, S08-042, S08-043, S08-044, S08-045, S08-046, S08-047, S08-048, S08-049, S08-050, S08-051, S08-052, S08-053, S08-054, S08-055, S08-057, S08-058, S08-076, S08-092, S08-093, S08-094, S08-095, S08-110, S08-114, S08-116, S08-118, S08-119, S08-121, S08-123, S08-139. Claims under `source_changed`, `touched` or `added` have new digests, so a negative on them is not a flip.

**S08-035.** Round 1 marked it SUPPORTED but quoted `https://man.openbsd.org/ssh`, which was not one of its candidates. That page is now a candidate, so the claim is `source_changed` and is re-verified in the fix round. Do not pass `--reverify S08-035`: the packet already lists it under `reverified`.

## Censuses

- **Character-level omission census.** Every page character was marked as covered by some claim text at its span, using the seed. The census lists 174 uncovered runs of three or more words outside code fences. They are headings, questions and hints, `<summary>` lines, synthetic-transcript labels, Sources links, and advice and framing sentences the round-1 census did not report. Each of the 30 statements the round-1 census reported is now covered by a claim, narrowed into one, or cut (table below).
- **Manual inline-literal pass.** Every inline code span in each claim's text was searched in that claim's candidates: 203 matched and 30 missed at #4242's capped head, and 203 matched and 30 missed at the replacement's final seed, with no new miss. The misses are composed examples (for example `ssh -p 2022 -i ~/.ssh/deploy_ed25519 deploy@198.51.100.7`), placeholders (`BLANK 1`, `'[hostname]:port'`), the scenario's own values (`chef`, `echo $USER`), and commands assembled from documented parts (`REJECT --reject-with tcp-reset`, `cat /etc/os-release`). One real miss was fixed before seeding: S08-082 says `Connection refused`, so errno(3) is now among its candidates.

## New captures

Six new allowlisted captures, each with the builder's fetcher:

| Slug | URI | Used by |
|---|---|---|
| aws-troubleshoot | https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/TroubleshootingInstancesConnecting.html | S08-082, S08-112, S08-115, S08-147, S08-149, S08-150, S08-151, S08-161 |
| gh-test-ssh | https://docs.github.com/en/authentication/connecting-to-github-with-ssh/testing-your-ssh-connection | S08-066, S08-145 |
| ansible-adhoc | https://docs.ansible.com/ansible/latest/command_guide/intro_adhoc.html (final URL under `/projects/ansible/`) | S08-152, S08-153, S08-156 |
| posix-cat | https://pubs.opengroup.org/onlinepubs/9799919799/utilities/cat.html | S08-075 |
| ms-ssh-trouble | https://learn.microsoft.com/en-us/troubleshoot/azure/virtual-machines/linux/troubleshoot-ssh-connection | S08-082, S08-101, S08-148, S08-162 |
| gcp-ssh-trouble | https://cloud.google.com/compute/docs/troubleshooting/troubleshooting-ssh-errors | none (dropped in the replacement) |

Google Cloud's SSH troubleshooting page was set aside at first: for a host key mismatch it tells readers to delete the host key and retry the connection, with no verification step. Review round 3 asked for a source that states that remove-then-reconnect order, so S08-103 and S08-124 cited it for the order only. The replacement removed that procedure, its Sources link and the capture from the seed (F10, below). Two captures failed: a NIST interagency report (a PDF the fetcher could not decode) and another vendor's OpenSSH guide (HTTP 403).

## Disposition

Classes are the round-1 record's grouping. "narrow" means the page now states what the quoted source states. "source" means a new candidate was added. "cut" means the statement is off the page; "Now covered by" then names the claim, if any, that keeps the taught point. Source names are capture slugs (legend at the end) or repository paths. Each quote was checked, after whitespace normalization, as a substring of the named source.

Counts. Negatives (52): narrow 32, narrow + source 10, cut 10. By class: A 4, B 8, C 32, D 4, E 1, F 3. Omissions (30): claim added 6, narrow + claim added 7, narrow 1, cut 16.

| Claim | Class | Fix | Now covered by | Quoted capture text |
|---|---|---|---|---|
| S08-004 | A | narrow | S08-004 | src/content/docs/prerequisites/zero-to-terminal/index.md: "These ranges are the Time to Complete values from the eleven module headers." |
| S08-005 | A | narrow + source | S08-005 | src/content/docs/prerequisites/zero-to-terminal/module-0.6-git-basics.md: "title: "Module 0.6: Git Basics — Track Your Work""<br>src/content/docs/prerequisites/zero-to-terminal/index.md: "Follow the suggested order.** Later exercises combine earlier skills" |
| S08-006 | B | cut | S08-143 | obsd-ssh: "ssh (SSH client) is a program for logging into a remote machine and for executing commands on a remote machine." |
| S08-009 | B | narrow | S08-009 | wiki-server: "many run unattended without a computer monitor or input device"<br>wiki-server: "Many servers do not have a graphical user interface (GUI). They are configured and managed remotely." |
| S08-010 | B | narrow | S08-010 | wiki-server: "a client sends a request to the server, which performs some action and sends a response back to the client" |
| S08-011 | B | narrow | S08-011 | wiki-server: "Remote management can be conducted via various methods including Microsoft Management Console (MMC), PowerShell, SSH" |
| S08-012 | B | narrow | S08-012 | obsd-ssh: "ssh (SSH client) is a program for logging into a remote machine and for executing commands on a remote machine." |
| S08-015 | C | narrow | S08-015 | obsd-ssh: "logs into the machine and gives the user a normal shell as an interactive session" |
| S08-020 | C | narrow | S08-020 | posix-touch: "If file does not exist: The creat() function is called" |
| S08-022 | C | narrow | S08-022 | page: "In this module, local means the computer your terminal runs on." |
| S08-026 | C | narrow | S08-026 | man7-connect: "found no one listening on the remote address"<br>man7-errno: "ECONNREFUSED Connection refused"<br>man7-errno: "ETIMEDOUT Connection timed out" |
| S08-032 | B | narrow | S08-032 | man7-environ: "HOME A user's login directory." |
| S08-034 | C | narrow | S08-034 | man7-environ: "may include commands that add variables to the shell's environment"<br>man7-whoami: "Print the user name associated with the current effective user ID." |
| S08-041 | C | narrow + source | S08-041 | posix-xbd11: "If ECHO is clear, input characters shall not be echoed." |
| S08-056 | C | narrow | S08-056 | rfc4252: "validate it against the password database" |
| S08-059 | C | cut | S08-146 | obsd-sshd_config: "Keys listed in this file will be refused for public key authentication." |
| S08-060 | C | cut | S08-046 (unchanged) | obsd-ssh: "These files contain sensitive data and should be readable by the user but not accessible by others" |
| S08-062 | B | narrow | S08-062 | rfc4251: "Such fingerprints can easily be verified by using telephone or other external communication channels." |
| S08-065 | E | narrow | S08-065 | osh-sshconnect: ""'%.200s (%s)' can't be established""<br>osh-sshconnect: ""%s key fingerprint is: %s", type, fp" |
| S08-066 | D | narrow + source | S08-066 | rfc4251: "may also include secured Web pages, physical pieces of paper"<br>aws-ec2-users: "compare the fingerprint you obtained in this procedure with the fingerprint that is displayed"<br>gh-test-ssh: "Verify that the fingerprint in the message you see matches GitHub's public key fingerprint." |
| S08-069 | C | cut | S08-145 | aws-ec2-users: "If the fingerprints don't match, someone might be attempting a man-in-the-middle attack." |
| S08-071 | C | cut | S08-146, S08-160 | obsd-ssh: "has one key per line"<br>obsd-sshd_config: "Keys listed in this file will be refused for public key authentication." |
| S08-072 | C | narrow | S08-072 | rfc4254: "Data transfer for a session is done using SSH_MSG_CHANNEL_DATA and SSH_MSG_CHANNEL_EXTENDED_DATA packets" |
| S08-074 | C | narrow | S08-074 | obsd-ssh: "The session terminates when the command or shell on the remote machine exits and all X11 and TCP connections have been closed." |
| S08-075 | C | narrow + source | S08-075 | posix-cat: "The cat utility shall read files in sequence and shall write their contents to the standard output" |
| S08-077 | C | narrow | S08-077 | posix-date: "The date utility shall write the date and time to standard output" |
| S08-082 | C | narrow + source | S08-082 | aws-troubleshoot: "Check the route table for the subnet."<br>man7-iptables-ext: "this causes a TCP RST packet to be sent back" |
| S08-085 | C | narrow | S08-085 | kdl-step3: "The hostname matches your local snapshot — of course: `localhost` *is* this machine." |
| S08-086 | C | narrow | S08-086 | obsd-ssh: "The variable contains four space-separated values: client IP address, client port number, server IP address, and server port number." |
| S08-089 | C | narrow | S08-089 | man7-capabilities: "Linux divides the privileges traditionally associated with superuser into distinct units, known as capabilities, which can be independently enabled and disabled." |
| S08-091 | C | narrow | S08-091 | obsd-sshd: "if this option is not specified, the default is ~/.ssh/authorized_keys and ~/.ssh/authorized_keys2. Each line of the file contains one key" |
| S08-096 | C | narrow | S08-096 | obsd-ssh: "SSH_CONNECTION Identifies the client and server ends of the connection."<br>obsd-ssh: "Host keys are stored in ~/.ssh/known_hosts" |
| S08-097 | D | narrow | S08-097 | obsd-ssh: "The user should then copy the public key to ~/.ssh/authorized_keys in their home directory on the remote machine." |
| S08-100 | C | cut | S08-155 | kdl-step3: "Compare with `/tmp/kd-ssh/local-context.txt` from step 1." |
| S08-101 | C | narrow + source | S08-101 | man7-connect: "found no one listening on the remote address"<br>ms-ssh-trouble: "Check that SSH service is running"<br>osh-sshconnect2: "Permission denied (%s)." |
| S08-102 | F | narrow | S08-102 | osh-sshconnect: "It is also possible that a host key has just been changed."<br>rfc4251: "verifying this association before any session is initiated" |
| S08-103 | D | narrow + source | S08-103 | rfc4251: "Server administrators are encouraged to make host key fingerprints available for checking by some means whose security does not rely on the integrity of the actual host keys"<br>obsd-sshd: "Each line in these files contains the following fields: marker (optional), hostnames, keytype, base64-encoded key, comment."<br>obsd-sshd: "“@cert-authority”, to indicate that the line contains a certification authority (CA) key"<br>osh-sshconnect: "Please contact your system administrator." |
| S08-104 | A | narrow | S08-104 | man7-mktemp: "Create a temporary file or directory, safely, and print its name." |
| S08-105 | C | narrow | S08-105 | posix-xcu2: "Command substitution allows the output of one or more commands to be substituted in place of the commands themselves." |
| S08-107 | C | narrow | S08-107 | obsd-ssh-keygen: "-f filename Specifies the filename of the key file." |
| S08-108 | C | narrow | S08-108 | obsd-ssh: "-G Causes ssh to print its configuration after evaluating Host and Match blocks and exit."<br>obsd-ssh: "no configuration files will be read"<br>posix-grep: "selecting lines matching one or more patterns" |
| S08-111 | A | narrow | S08-111 | page: "- **Diagnose** whether a command is running locally or on a remote server" |
| S08-112 | C | narrow + source | S08-112 | man7-connect: "The server may be too busy to accept new connections."<br>aws-troubleshoot: "Check the network access control list (ACL) for the subnet." |
| S08-113 | C | narrow | S08-113 | man7-connect: "found no one listening on the remote address"<br>man7-iptables-ext: "this causes a TCP RST packet to be sent back" |
| S08-115 | C | narrow + source | S08-115 | obsd-ssh: "This is helpful in debugging connection, authentication, and configuration problems."<br>aws-troubleshoot: "verify that you are connecting with the appropriate username for your AMI and that you have specified the proper private key (.pem) file for your instance" |
| S08-122 | F | cut | S08-158 | osh-sshconnect: "Someone could be eavesdropping on you right now (man-in-the-middle attack)!" |
| S08-124 | D | narrow + source | S08-124 | obsd-ssh-keygen: "Show fingerprint of specified public key file."<br>obsd-sshd: "Each line in these files contains the following fields: marker (optional), hostnames, keytype, base64-encoded key, comment."<br>obsd-sshd: "“@cert-authority”, to indicate that the line contains a certification authority (CA) key"<br>osh-sshconnect: "Please contact your system administrator." |
| S08-126 | C | narrow | S08-126 | obsd-ssh: "should be readable by the user but not accessible by others" |
| S08-128 | C | narrow | S08-128 | kdl-setup: "/usr/sbin/sshd -p 2222"<br>kdl-step3: "`localhost` *is* this machine" |
| S08-130 | B | cut | none | none |
| S08-140 | C | cut | S08-157 | rfc4251: "it becomes vulnerable to active man-in-the-middle attacks"<br>obsd-ssh_config: "The default is /etc/ssh/ssh_known_hosts, /etc/ssh/ssh_known_hosts2." |
| S08-141 | F | cut | S08-158 | osh-sshconnect: "It is also possible that a host key has just been changed." |

| Omission (round-1 line) | Fix | Now covered by | Quoted capture text |
|---|---|---|---|
| O-14 Complexity | claim added | S08-142 | page: "> **Complexity**: `[MEDIUM]` - Long-form: concepts plus a hands-on connection" |
| O-35 remote operation framing | narrow + claim added | S08-143, S08-144 | obsd-ssh: "ssh (SSH client) is a program for logging into a remote machine and for executing commands on a remote machine." |
| O-37 later modules | cut | none | none |
| O-45 laptop screen | cut | none | none |
| O-46 laptop for one person | cut | none | none |
| O-47 laptop GUI | cut | none | none |
| O-48 laptop uses | cut | none | none |
| O-192 password entry advice | cut | S08-094 (mistakes row) | none |
| O-256 compare, stop and ask | claim added | S08-145 | aws-ec2-users: "If the fingerprints don't match, someone might be attempting a man-in-the-middle attack. If they match, you can confidently connect to your instance." |
| O-258 never remove a key | cut | S08-070 keeps the condition | none |
| O-265 shared password | narrow + claim added | S08-160 | rfc4252: "validate it against the password database"<br>obsd-ssh_config: "This option is useful in scripts and other batch jobs where no user is present" |
| O-293 check prompt is local | cut | none | none |
| O-297 terminal window did not move | cut | none | none |
| O-308 context checks, trusted clock | narrow | S08-077 | posix-date: "The date utility shall write the date and time to standard output" |
| O-314 timeout first check | claim added | S08-147 | aws-troubleshoot: "Check your security group rules."<br>aws-troubleshoot: "Check the CPU load on your instance; the server may be overloaded." |
| O-315 refused first check | claim added | S08-148 | ms-ssh-trouble: "Check that SSH service is running"<br>ms-ssh-trouble: "Verify the network security group rules permit SSH traffic" |
| O-316 permission denied first check | claim added | S08-149 | aws-troubleshoot: "verify that you are connecting with the appropriate username for your AMI and that you have specified the proper private key (.pem) file for your instance" |
| O-317 host key first check | claim added | S08-150 | aws-troubleshoot: "start by confirming that there was an expected change to the host key"<br>aws-troubleshoot: "Before you connect to the instance, you might also want to verify the host fingerprint." |
| O-321 wrong username advice | narrow + claim added | S08-151 | aws-troubleshoot: "verify that you are connecting with the appropriate username for your AMI" |
| O-325 authorized server, do not install | cut | none | none |
| O-337 lifecycle, authorized host | cut | none | none |
| O-357 same path, different contents | cut | none | none |
| O-361 investigate connection first | cut | none | none |
| O-363 runbook and staging premise | cut | none | none |
| O-369 SSH vs automation | narrow + claim added | S08-152 | ansible-adhoc: "An Ansible ad hoc command uses the /usr/bin/ansible command-line tool to automate a single task on one or more managed nodes." |
| O-373 lab row tradeoff | narrow + claim added | S08-153 | kdl-intro: "The setup started a dedicated lab SSH server on port `2222`" |
| O-376 automation row | narrow + claim added | S08-153 | ansible-adhoc: "ad hoc commands are quick and easy, but they are not reusable." |
| O-380 Kubernetes API sentence | cut | none | none |
| O-398 unattended jobs row | cut | none | none |
| O-440 Question 6 answer | narrow + claim added | S08-156 | ansible-adhoc: "automate a single task on one or more managed nodes" |

## Material cuts and their effect on the stated outcomes

Per the repair-first approval (P1), these cuts remove taught material. None removes an outcome.

- **Password and key comparison table (outcome 3, Compare).** The rows "How is one person's access removed?" and "What must you protect?" are gone. No captured source states the password-side cells, and round 1 refused the key-side cells. The team-access question now asks what reaches the server in each design, which one a script can use (S08-160), and how the server can refuse one engineer's key (S08-146, from `authorized_keys` and `RevokedKeys`). Private-key protection is still taught in S08-046, S08-051 and the mistakes table (S08-154). The comparison keeps three rows: proof, what travels, and scripted login.
- **Automation section (outcome 4, Evaluate).** The "review the change once" rationale, the "Give several people access" row and the Kubernetes API sentence are cut. The section now contrasts one `ssh` login with an Ansible ad hoc command across managed nodes, and keeps the observe-before-mutate paragraph and the one-sentence target check. Question 6's answer now states that mechanism instead of listing manual-change risks.
- **Safety advice with no stating source.** Cut: "never paste [the password] into a chat window", "never remove a key only to make the warning go away", "treat debug output as potentially sensitive", "do not install or start an SSH server on a shared or everyday machine", "substitute only a host and account your lab owner has explicitly authorized", "if authentication never starts, investigate the connection first", and the unattended-jobs mistakes row. The host-key safety teaching stays and is now sourced: verify before answering (S08-066, S08-145), verify before a session (S08-102, RFC 4251), and remove the old key only after the fingerprints match (S08-070, S08-103, S08-124). The mistakes table keeps "Accepting or removing a host key to silence a warning".
- **Framing.** Cut: the laptop half of the server comparison, "Later modules apply this context-checking habit to Kubernetes", the "same path, different contents" paragraph (the section heading drops "Paths"), "The visible terminal window did not move, but the shell did", the trusted-clock check, the runbook/staging premise, the maintenance-mode consequence in Incident B and the trust-boundary sentence in Question 3. Outcome 1 (Diagnose with `hostname`, `whoami`, `pwd`) is still taught in the Local and Remote section, the lifecycle section, Part 1, Part 2 and Incident B.

The page also takes the two editorial nits carried from the final editorial call of #4224:
- ED2-01: the `localhost` practice sentence now states its condition, "When an SSH server listens on your computer".
- ED2-02: the Diagnostic Challenge names its outcomes in words instead of numbers.

## Review of record, round 1

`gpt-6.2-sol` (codex, openai) reviewed head `e493d05e6672528521434aa6ec4c018c1061ccdf` (task `turn-kd-28-ztt08fix2-r1`) and returned CHANGES_REQUESTED with ten P2 findings, all in this repair's own sentences. The reviewer rebuilt the packet byte for byte and found that every quote in the disposition table matched its capture. Commit `17a44299c` (page and lab proof) and the reseed commit that carries this record address each finding:

| ID | Finding | Fix |
|---|---|---|
| F1 | The team-access question no longer practiced the password-versus-key comparison (outcome 3) | The question asks what reaches the server in each design and which one a script can use; S08-160 answers from the comparison table's sources |
| F2 | "another channel" weakened the fingerprint check | S08-066, S08-103 and Incident C step 2 now use RFC 4251's "a means whose security does not rely on" the connection (S08-165 claims the steps) |
| F3 | The teammate answer granted access to an account on request | The teammate copies their own public key to their own home directory, as ssh(1) describes (S08-097) |
| F4 | The prompt after `ssh-keygen -R` ignored the system-wide known-hosts file | S08-064, S08-070, S08-103, S08-124 and S08-157 condition the prompt on `/etc/ssh/ssh_known_hosts` holding no key for the host |
| F5 | The troubleshooting checks assumed port 22 and key login | The timeout and Permission denied rows use the port tried and "for a key login"; S08-082 presents `connect(2)` as the source of the error's cause |
| F6 | The regular-account sentence dropped the Linux capabilities qualification | S08-089 adds it, from capabilities(7) |
| F7 | The `echo $USER` prediction ignored shell startup | S08-034 says it prints `chef` unless the shell's startup changed it |
| F8 | `authorized_keys` was described as listing a file | S08-091, S08-126 and the Part 1 checklist describe key lines in the account's authorized keys file |
| F9 | The `localhost` sentence omitted the port and authentication conditions | S08-014 states both |
| F10 | Census gaps at the empty passphrase, the Incident A first checks and the Incident B risk | Claimed (S08-106, S08-115, S08-161, S08-162, S08-163, S08-164) or cut, and the census was rerun |

## Review of record, round 2

`gpt-6.2-sol` reviewed head `7f9ec1d93c65835cd7def42cadbb13e18e8490ed` (task `turn-kd-28-ztt08fix2-r2`) and returned CHANGES_REQUESTED. It confirmed F2, F3 and F6 resolved. It rebuilt the packet byte for byte and matched all 91 quoted excerpts to their captures. It contested seven of the round-1 fixes as narrower edges of the same sentences. Commit `d21316dd3` (page and lab proof) and the reseed commit that carries this record address them:

| ID | Round-2 point | Fix |
|---|---|---|
| F1 | A password prompt does not strictly need a person (askpass), and `BatchMode` also disables host-key confirmation | The question asks which design works with `BatchMode yes`; S08-160 states both effects of `BatchMode` |
| F4 | OpenSSH checks four default known-hosts files, not two | S08-166 names the four files from ssh_config(5). S08-064, S08-070 and S08-157 condition the prompt on none of them holding a key. S08-103 and S08-124 make the fingerprint comparison conditional on a prompt appearing |
| F5 | The first checks generalized one vendor's port-22 guidance and treated error meanings as a procedure | The column is now "Checks in a vendor troubleshooting guide", and each cell names its vendor. The refused checks come from Microsoft's guide for refused SSH connections (new capture), used in S08-101, S08-148 and S08-162 |
| F7 | An authorized key's `environment=` option can override `USER` before the shell starts | S08-034 says `chef` if nothing has overridden `USER`, and names that option from sshd(8) |
| F8 | Authorized-keys files also hold comments and empty lines | S08-091 says one key per line, with empty lines and `#` lines ignored |
| F9 | A forced `command=` can replace the shell | S08-014 adds "the server lets your account start an interactive shell" |
| F10 | Incident C step 4's condition and stop branch were unclaimed | S08-124 now claims the whole step, which is reworded to AWS's "expected change" check and the warning's own "contact your system administrator" |

## Review of record, round 3

`gpt-6.2-sol` reviewed head `697bbee0fe692f6de0eada38e67f2627b81cb79a` (task `turn-kd-28-ztt08fix2-r3`) and returned CHANGES_REQUESTED. It confirmed F1, F7 and F8 resolved. It rebuilt the packet byte for byte and found all 93 quoted excerpts in their captures. It contested F4, F5, F9 and F10. Commit `a0b2649da` (page and lab proof) and the reseed commit that carries this record address them:

| ID | Round-3 point | Fix |
|---|---|---|
| F4 | A changed key, with an old key still on record, is refused, not prompted | S08-064 separates the new-key prompt from the changed-key refusal, quoting `StrictHostKeyChecking ask` in ssh_config(5). S08-070 and S08-157 add "while any of them still holds the old key, it refuses to connect" |
| F5 | An absent listener is one cause, not the cause, and the network security group check is Azure-specific | S08-082 says "one cause". S08-101 and S08-162 scope Microsoft's checks to Azure Linux VMs, with the network security group check "on Azure" |
| F9 | A client-side remote command (`RemoteCommand`) also replaces the shell | S08-014 adds "you specify no remote command" |
| F10 | AWS puts old-key removal after connecting, so the remove-then-reconnect order was unsourced | S08-103 and S08-124 attribute the order to Google Cloud's guidance for a host key mismatch ("delete the host key from the ~/.ssh/known_hosts file, then retry the connection"). At that head, Google Cloud replaced the AWS EC2 troubleshooting capture as a candidate of S08-124, and the AWS EC2 connection prerequisites capture stayed. Round 4 restored the troubleshooting capture (see below) |

## Review of record, round 4

`gpt-6.2-sol` reviewed head `38aab785e59ff1756496640a72057080262f07c3` (task `turn-kd-28-ztt08fix2-r4`) and returned CHANGES_REQUESTED. It confirmed F5 resolved. It rebuilt the packet byte for byte and matched all 94 quoted excerpts. It contested F4, F9 and F10, and added F11 (P3) on the round-3 note above. Commit `732b0b804` (page and lab proof) and the reseed commit that carries this record address them:

| ID | Round-4 point | Fix |
|---|---|---|
| F4 | A trusted key can coexist with an old entry (for example after `UpdateHostKeys`), so "a different key on record means refusal" overclaims | S08-064 now states only the default `ask` policy from ssh_config(5): ask about a new key, refuse a changed key. S08-070 and S08-157 drop every prediction about the next connection and say only what `ssh-keygen -R` removes ("all keys belonging to" the host from a `known_hosts` file) |
| F9 | A forwarding-only client (`-N`, `SessionType none`) authenticates without a shell | S08-014 is scoped to a login "that requests an interactive shell" |
| F10 | The captures did not state the combined match, remove and retry procedure, and `-R` removes every key for the host | Question 7 (S08-103) and Incident C step 4 (S08-124) give the condition ("If the fingerprints match"), then attribute each part to the text that states it. The warning itself asks for the correct host key ("Add correct host key"). `ssh-keygen -R` removes all keys belonging to the host. AWS's EC2 guide confirms the expected change, suggests verifying the fingerprint before connecting and says the old key can be removed after connecting. Google Cloud's Compute Engine guide deletes the host key and then retries the connection |
| F11 | The round-3 note said AWS was no longer a candidate of S08-124, but the AWS prerequisites capture remained | The note above is corrected. S08-124 now has both AWS captures again |

## Review of record, round 5, and the replacement

`gpt-6.2-sol` reviewed head `7656cb44c94a5ddd1a7d44b33dfd385322269efd` (task `turn-kd-28-ztt08fix2-r5`) and returned CHANGES_REQUESTED. It confirmed F4 and F11 resolved, contested F9 and F10 and added F12. That was the fifth and last review head of #4242. The CTO's cap disposition on #2278 (https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7447562626) authorized one replacement PR. The replacement carries #4242's diff at `7656cb44` byte for byte and then fixes the three open findings:

| ID | Round-5 point | Fix |
|---|---|---|
| F10 (security) | Both recovery answers left the check of the retried key conditional on a prompt, which `accept-new` can skip, and the Google Cloud procedure retries after deletion with no verification | Question 7 (S08-103) and Incident C step 4 (S08-124) now make the verified key a prerequisite. The learner gets the server's public host key from the administrator and confirms that its fingerprint is the verified one (step 4 uses `ssh-keygen -lf`, as shown earlier on the page). The warning's own "Add correct host key in ..." line asks for that key to be recorded in a known_hosts file (osh-sshconnect: "Add correct host key in %.100s to get rid"), as a line with no marker (obsd-sshd: "Each line in these files contains the following fields: marker (optional), hostnames, keytype, base64-encoded key, comment." and "“@cert-authority”, to indicate that the line contains a certification authority (CA) key"). Before any new connection, the learner confirms that the connection will make a fresh SSH handshake, not reuse a shared existing connection (obsd-ssh_config: "These sessions will try to reuse the master instance's network connection rather than initiating new ones"), that can authenticate the server only with that key, and that every revocation the client applies still applies, and contacts the administrator before connecting if they cannot confirm both, as the warning says ("Please contact your system administrator."). RFC 4251 states the goal (rfc4251: "users to understand the importance of verifying this association before any session is initiated."). The answers give no command for the retry, so no client setting is assumed. The "if a connection asks you to confirm" sentences, the AWS after-connect sentence and the Google Cloud procedure are cut, with the Google Cloud Sources link and capture |
| F9 | A `ProxyJump` client can request a shell with `localhost` as the destination and get one on the jump host | S08-014 is scoped to a login "that connects directly to your own loopback address, with no jump host or proxy in between" |
| F12 | `ssh-keygen -R` keeps matching `@cert-authority` and `@revoked` lines | S08-070 and S08-157 say it removes the host's ordinary host-key lines, "those without a marker"; S08-070 adds that it keeps `@cert-authority` and `@revoked` lines. osh-ssh-keygen-c: "Don't remove CA and revocation lines". The ssh-keygen.c capture is a candidate of both, and obsd-sshd is a candidate of S08-070. S08-103 and S08-124 no longer describe `-R` (F13) |

### Replacement review, round 1

`gpt-6.2-sol` reviewed head `10ca4737b5ebd68ca9b08a8a5157bcf685f2b234` (task `turn-kd-28-ztt08fix2b-r1`) and returned CHANGES_REQUESTED with `SECURITY_VERDICT: FAIL`. It confirmed F9 and F12 resolved, rebuilt the packet byte for byte and matched the record's numbers and replacement quotes.

| ID | Round-1 point | Fix |
|---|---|---|
| F10 (security) | Adding the key to the file the warning names did not make the retry enforce it: the path in the warning is cut at 100 characters, `HostKeyAlias` changes the lookup name, and a policy that permits changed keys ignores the pin | Fixed at `7e9c44c9f` with a retry that read no configuration file (`-F none`) and used the verified file as its only host-key record, with `StrictHostKeyChecking yes`; replaced in round 2 (below) |
| F13 | Deleting the old record first was a required step that no candidate prescribes | Both answers drop the deletion step and the `-R` description; the verified connection does not need the old record removed |
| F14 (P3) | The inline-literal tally was the predecessor's | Recounted below |

### Replacement review, round 2

`gpt-6.2-sol` reviewed head `a34ecbf972d55f9f507edfc49a03a8f6bc52e460` (task `turn-kd-28-ztt08fix2b-r2`) and returned CHANGES_REQUESTED with `SECURITY_VERDICT: FAIL`. It confirmed F9, F12 and F13 resolved and reproduced the F14 tally and the packet.

| ID | Round-2 point | Fix |
|---|---|---|
| F10 (security) | "An optional marker" let a learner write a `@cert-authority` line, which trusts certificates signed by that key | Fixed at `e74c8b66b`: both answers said "with no marker" and gave the `@cert-authority` meaning from sshd(8). The marker requirement stays; the retry command was replaced in round 3 (below) |
| F15 (security) | `-F none` and a replaced global file dropped administrator-managed revocations (`RevokedHostKeys`, `@revoked` lines) | Fixed at `e74c8b66b` with a retry that kept the configuration and replaced only the user known-hosts files; replaced in round 3 (below) |
| F16 (P3) | A quoted diagnostic spanned two C string literals | The record quotes the contiguous fragment "requested strict checking." |

### Replacement review, round 3

`gpt-6.2-sol` reviewed head `591989120f85b400336b946432af469e755e11a8` (task `turn-kd-28-ztt08fix2b-r3`) and returned CHANGES_REQUESTED with `SECURITY_VERDICT: FAIL`. It confirmed F9, F12, F13 and F16 resolved, reproduced the packet and the tally, and contested F10 and F15.

| ID | Round-3 point | Fix |
|---|---|---|
| F10 (security) | The retry command came before the condition that the configuration trusts only the verified key; `VerifyHostKeyDNS` and connection sharing can bypass the file | The answers give no retry command. Recording the unmarked verified line comes first, then the learner confirms, before any connection, that the connection can authenticate the server only with that key; if they cannot, they contact the administrator before connecting (row F10 above) |
| F15 (security) | Replacing the user known-hosts files dropped their `@revoked` lines | No file is replaced. The learner also confirms that every revocation the client applies still applies, or contacts the administrator first |
| F17 (P3) | "never adds host keys automatically" ignored an explicitly enabled `UpdateHostKeys` | The sentence is cut with the retry command |

### Replacement review, round 4

`gpt-6.2-sol` reviewed head `fc489ecba6b2169951ddb52a118271343685c6c1` (task `turn-kd-28-ztt08fix2b-r4`) and returned CHANGES_REQUESTED with `SECURITY_VERDICT: FAIL`. It confirmed F15 resolved and F9, F12, F13, F16 and F17 still resolved, and reproduced the packet and the batch plan.

| ID | Round-4 point | Fix |
|---|---|---|
| F10 (security) | The preconditions did not require the retry to authenticate the server afresh; a session over a shared existing connection checks neither the new key nor current revocations | Both answers require "a fresh SSH handshake, not reuse a shared existing connection, that can authenticate the server only with that key" (row F10 above) |

The fixes change only those five claims' text and candidates. The fix-round plan is unchanged: 155 claims re-verified, 0 carried (source_changed 54, touched 31, added 25, affected 45), 13 batches. The character census has no uncovered run on the five changed lines, and the shadow census finds 0 literal gaps. The lab proof is rebound to the new page bytes; its block lines did not change.

## Evidence still to come

- The review of record, the final editorial call at the approved head and the "Lab proofs on kind" run are recorded in the PR body and in the task's evidence archive. They are not committed here, so the approved head does not move.
- Fix round 1 runs after this PR lands. It uses this seed with the parent and prior set above, and the 13-batch plan.

## Capture slugs

- `page`: this page at the repaired bytes
- `ansible-adhoc`: https://docs.ansible.com/ansible/latest/command_guide/intro_adhoc.html
- `aws-ec2-users`: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/connection-prereqs-general.html
- `aws-troubleshoot`: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/TroubleshootingInstancesConnecting.html
- `gcp-ssh-trouble`: https://cloud.google.com/compute/docs/troubleshooting/troubleshooting-ssh-errors (no longer a candidate)
- `gh-test-ssh`: https://docs.github.com/en/authentication/connecting-to-github-with-ssh/testing-your-ssh-connection
- `kdl-intro`: https://raw.githubusercontent.com/kube-dojo/kubedojo-labs/f2249ec193c76249e7b4bf1ec921484af938ae0e/prereq-0.8-servers-ssh/intro.md
- `kdl-setup`: https://raw.githubusercontent.com/kube-dojo/kubedojo-labs/f2249ec193c76249e7b4bf1ec921484af938ae0e/prereq-0.8-servers-ssh/setup.sh
- `kdl-step3`: https://raw.githubusercontent.com/kube-dojo/kubedojo-labs/f2249ec193c76249e7b4bf1ec921484af938ae0e/prereq-0.8-servers-ssh/step3/text.md
- `man7-capabilities`: https://man7.org/linux/man-pages/man7/capabilities.7.html
- `man7-connect`: https://man7.org/linux/man-pages/man2/connect.2.html
- `man7-environ`: https://man7.org/linux/man-pages/man7/environ.7.html
- `man7-errno`: https://man7.org/linux/man-pages/man3/errno.3.html
- `man7-iptables-ext`: https://man7.org/linux/man-pages/man8/iptables-extensions.8.html
- `man7-mktemp`: https://man7.org/linux/man-pages/man1/mktemp.1.html
- `man7-whoami`: https://man7.org/linux/man-pages/man1/whoami.1.html
- `ms-ssh-trouble`: https://learn.microsoft.com/en-us/troubleshoot/azure/virtual-machines/linux/troubleshoot-ssh-connection
- `obsd-ssh`: https://man.openbsd.org/ssh
- `obsd-ssh-keygen`: https://man.openbsd.org/ssh-keygen
- `obsd-ssh_config`: https://man.openbsd.org/ssh_config.5
- `obsd-sshd`: https://man.openbsd.org/sshd
- `obsd-sshd_config`: https://man.openbsd.org/sshd_config
- `osh-ssh-keygen-c`: https://raw.githubusercontent.com/openssh/openssh-portable/V_10_2_P1/ssh-keygen.c
- `osh-sshconnect`: https://raw.githubusercontent.com/openssh/openssh-portable/V_10_2_P1/sshconnect.c
- `osh-sshconnect2`: https://raw.githubusercontent.com/openssh/openssh-portable/V_10_2_P1/sshconnect2.c
- `posix-cat`: https://pubs.opengroup.org/onlinepubs/9799919799/utilities/cat.html
- `posix-date`: https://pubs.opengroup.org/onlinepubs/9799919799/utilities/date.html
- `posix-grep`: https://pubs.opengroup.org/onlinepubs/9799919799/utilities/grep.html
- `posix-touch`: https://pubs.opengroup.org/onlinepubs/9799919799/utilities/touch.html
- `posix-xbd11`: https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap11.html
- `posix-xcu2`: https://pubs.opengroup.org/onlinepubs/9799919799/utilities/V3_chap02.html
- `rfc4251`: https://www.rfc-editor.org/rfc/rfc4251
- `rfc4252`: https://www.rfc-editor.org/rfc/rfc4252
- `rfc4254`: https://www.rfc-editor.org/rfc/rfc4254
- `wiki-server`: https://en.wikipedia.org/wiki/Server_(computing)
