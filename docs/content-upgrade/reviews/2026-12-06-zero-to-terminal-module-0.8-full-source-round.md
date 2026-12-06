# ZTT 0.8 full source round after ED4

The builder refused a source acceptance receipt with `material_omissions`. Gemini 4 Neon High judged all 166 seeded claims. The combined set records 157 supported, 9 unsupported, 0 contradicted, and 0 unreadable. The whole-page census recorded 3 omissions. [Combined verdicts](2026-12-06-zero-to-terminal-module-0.8-full-source-verdicts.json)

## Frozen inputs and checks

- [Repair PR #4267](https://github.com/kube-dojo/kube-dojo.github.io/pull/4267) merged at `c0d953983740324036cff1f46dcf875df866ca49`. The [lesson](../../../src/content/docs/prerequisites/zero-to-terminal/module-0.8-servers-and-ssh.md) has blob `79cbde8e47b1c6b5da758caed9eb9a94ee6f4779` and SHA-256 `aeb0f5f96a01997828dc4cf2f188b3aa40d1346bc7c23a946d9560d85ae5004c`.
- The [seed](../../citation-seeds/prerequisites-zero-to-terminal-module-0.8-servers-and-ssh.json) has SHA-256 `27c6bd0f22a7847fee2eb1adb4d01f9ebe8041f651e907d3ced853178deb1721`. Under the CTO's option A, the seed has no parent and the round follows section 2 of the receipt procedure. The builder carried zero judgments. [Editorial repair record](2026-12-06-zero-to-terminal-module-0.8-ed4-repair.md)
- The rebuilt packet matched the repair packet, SHA-256 `7bf4db223576f22537fd4b88147a36797ada45630e136b8e00bc4fb4e2b4cc6f`. It binds 166 claims and 64 sources. The candidate check passed with the existing S08-003 link waiver. The verifier judged S08-003 independently. All 57 external source snapshots re-derived from the staged raw captures.
- The module verifier passed its command-output arithmetic check. The final editorial call approved the same page bytes at 34/40 for the lesson and 21/25 for the lab. [Final editorial and review](https://github.com/kube-dojo/kube-dojo.github.io/pull/4267)
- The hosted lab finished 12 of 12 required statements. The proof SHA-256 is `566846955112121ff97622bb8bd6d04f1a40512ba054ee112bf0c0817edac1f2`. [Hosted lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47636688650/job/146042081022)
- The [Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47638248191) succeeded. Deployed smoke matched the page digest, returned HTTP 200, and found five of five exact strings. [Deployed smoke](2026-12-06-zero-to-terminal-module-0.8-full-source-deployed-smoke.json)
- Batch 13's first reply exceeded the 24,576-byte limit at 34,819 bytes and failed a separate JSON parse. The retry used the same mounted packet and verifier with a smaller reply budget. Only the valid retry contributes judgments. The archive retains both replies.

## Independent source verification

All 14 batches used the same attested Gemini 4 Neon High identity on AGY. One batch ran at a time. Each batch was pinned to the unpushed packet commit `56cb0ef738ad79ec4025aa8a79d236962080825c` and read its matching mounted packet. Batch 1 also checked the complete lesson for omissions.

| Batch | Run nonce | Dispatch seconds | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `e150f4dff95d43e0a5306255df792410` | 449.975 | 11 | 1 | 0 | 3 |
| 2 | `3d54c8df17244c48a634fd9e24478904` | 470.769 | 12 | 0 | 0 | 0 |
| 3 | `b1d496559af64946aaaf19310764fdd4` | 357.541 | 11 | 1 | 0 | 0 |
| 4 | `b381944ed81c452a989dd2a4982daca5` | 292.455 | 12 | 0 | 0 | 0 |
| 5 | `9d1dde248bce417297c0aba45c6ec567` | 228.429 | 12 | 0 | 0 | 0 |
| 6 | `673afb24cd044a5793e63ab67299993f` | 424.429 | 12 | 0 | 0 | 0 |
| 7 | `a1baaa302b0549f683beaa99dfb0ed91` | 759.927 | 10 | 2 | 0 | 0 |
| 8 | `8268edd8ed3c4e9e8b9dfb92483a89b9` | 431.851 | 12 | 0 | 0 | 0 |
| 9 | `89c3451ad61d4ed5bb98ce1b24f745d7` | 447.185 | 12 | 0 | 0 | 0 |
| 10 | `47a914d6d00944848e8bef252dddd215` | 460.779 | 12 | 0 | 0 | 0 |
| 11 | `60c73afaaccc43e2a23700ba3ad751b1` | 508.186 | 11 | 1 | 0 | 0 |
| 12 | `9666ee0a74994360b6c271340f123107` | 510.054 | 11 | 1 | 0 | 0 |
| 13 | `2304f15d25714b9aa8639ea7ddc2cb3e` | 662.123 | 9 | 3 | 0 | 0 |
| 14 | `c8faec1898e2439a811430f053fb8833` | 470.613 | 10 | 0 | 0 | 0 |

The combined verdict SHA-256 is `c388a8ee69020b7865987cd25fb3e11c428ca5733b0a4f5c565defa29225fcb7`.

## Findings for repair

### S08-003 · External lab link evidence

Lesson lines 8–12. Verdict `UNSUPPORTED`.

> The lab index.json candidate supports duration ('25 minutes'), difficulty ('Beginner'), and environment ('ubuntu'), and its GitHub path includes 'prereq-0.8-servers-ssh', but nothing in index.json mentions or verifies the external Killercoda URL 'https://killercoda.com/kubedojo/scenario/prereq-0.8-servers-ssh'. The page's own frontmatter is not independent evidence for that external URL.

### S08-023 · SSH terminology and scope

Lesson lines 113. Verdict `UNSUPPORTED`.

> RFC 4251 defines Secure Shell (SSH) strictly as a protocol for secure remote login and network services, ssh(1) defines ssh as the remote login and command-execution client program, and the OpenSSH README describes OpenSSH (an implementation of the SSH protocol) as including ssh, sshd, scp, sftp, ssh-keygen, ssh-agent, and supporting programs. None of the retained candidates states that SSH itself is a "family of tools."

### S08-068 · Command output and lab evidence

Lesson lines 261. Verdict `UNSUPPORTED`.

> The OpenSSH candidates establish the four-field output format (%u %s %s (%s)), default sha256 hash with a SHA256: prefix, and default user@host comment, but no external candidate in this claim's refs proves that an Ed25519 key reports bit size 256 and key-type shortname ED25519 (sshkey_ed25519_impl is only declared extern in sshkey.c, and man ssh-keygen only says Ed25519 has a fixed length). The only candidate containing '256 SHA256:' and '(ED25519)' is scripts/labs/proofs/ztt-0.8-servers-and-ssh.json, an in-repo lab-proof expectation spec rather than an external OpenSSH source or captured command output.

### S08-181 · Host-key fingerprint command evidence

Lesson lines 271–274. Verdict `UNSUPPORTED`.

> Steps 1-3 and out-of-band fingerprint comparison follow from RFC 4251, AWS EC2, sshconnect.c, and ssh_config(5). However, Step 4 asserts that either the verified public host key or the known_hosts line itself can be confirmed with 'ssh-keygen -lf', 'which shows a SHA256: fingerprint'. Among this claim's external candidates, man ssh-keygen documents -l only for a 'specified public key file' (listing known_hosts_file only with -F, -H, and -R, and ssh-keygen.c is not a candidate here), and no external candidate in this claim links ssh-keygen -lf output to the literal 'SHA256:' prefix (man ssh-keygen only notes default hash 'sha256', while AWS EC2 shows 'SHA256:' only in EC2 console logs, and the lesson page itself cannot support external tool behavior).

### S08-155 · Post-disconnect diagnostic evidence

Lesson lines 431. Verdict `UNSUPPORTED`.

> In Question 4 context this asserts that running hostname and echo "$SSH_CONNECTION" after exit and comparing with pre-connection values confirms return to the local computer, but the only external candidate (kubedojo-labs step3/text.md) never mentions exit, SSH_CONNECTION, or post-disconnect verification, and the other candidate is the lesson page itself, which cannot independently support external technical behavior.

### S08-161 · Vendor attribution and route scope

Lesson lines 558. Verdict `UNSUPPORTED`.

> The sole candidate (Amazon EC2 TroubleshootingInstancesConnecting.html) does not support two material parts attributed to it: it checks the VPC subnet's route table for an outbound route (0.0.0.0/0 or ::/0) to the internet gateway rather than 'the route from your network', and it never mentions 'TCP' (only 'port 22 (SSH)' or 'port 22').

### S08-124 · Host-key confirmation procedure evidence

Lesson lines 682. Verdict `UNSUPPORTED`.

> Self-reference to #if-the-host-key-changes is repeated lesson text, not independent support. sshconnect.c only prints contact sysadmin / add correct host key, and ssh-keygen(1) documents -l only for a public key file, not a known_hosts line.

### S08-125 · Key file permissions and fingerprint output evidence

Lesson lines 696. Verdict `UNSUPPORTED`.

> External docs support pwd, unset SSH_CONNECTION, key filenames, and ls -l syntax, but authfile.c omits sshbuf_write_file()'s creation mode (0600/-rw-------), ssh-keygen.c omits sshkey_type() ('ED25519'), and the proof JSON is only an unexecuted expectation spec.

### S08-127 · Evaluated configuration output evidence

Lesson lines 696. Verdict `UNSUPPORTED`.

> ssh(1) only states -G prints evaluated configuration and exits without documenting the user, hostname, port, or identityfile output lines; the lab proof JSON is an unexecuted expect_output/verify spec, not observed output or upstream documentation.

### Omission 1 · Command behavior and overwrite prompt

> Line 402 (Common Mistakes table): asserts that pressing Enter at ssh-keygen's file-name prompt without reading it causes overwriting an existing key and that passing '-f' with a new file name avoids it; omitted from the claim census (and note line 200 states ssh-keygen asks before overwriting an existing file).

### Omission 2 · Session closure and shell setting

> Line 403 (Common Mistakes table): asserts that typing 'exit' or pressing 'Ctrl + D' closes an SSH session (without the 'ignoreeof' caveat from line 302); omitted from the claim census while rows 1-5 of the same table are included.

### Omission 3 · Warning transcript evidence

> Lines 642 and 646-647 (Incident C warning example): presents OpenSSH host-key mismatch diagnostic lines ('The fingerprint for the ED25519 key sent by the remote host is', 'Offending ED25519 key in /home/user/.ssh/known_hosts:42', and 'Host key verification failed.') as part of a full example referenced by lines 269 and 679, but only lines 639-641 (S08-123) are in the claim census.

The next repair owner under #2278 owns the findings above.
