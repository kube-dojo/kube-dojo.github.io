# Servers and SSH source repair after fix round 5

The [fix source round](2026-12-06-zero-to-terminal-module-0.8-fix5-source-round.md) left 4 unsupported claims and 1 omission on **Servers and SSH**, and the receipt builder refused the page with `material_omissions`. This repair resolves each one with quoted capture text. The lesson bytes do not change: every fix is a change of candidate sources or a new claim. [Standing repair scope in #2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

## Frozen inputs and outputs

| Input or output | Value |
| --- | --- |
| Base | main `7c3d7302030eb6633eb7fa97b401c45b4b6f37e3` |
| Lesson before and after | blob `9e6617854efbd35b45afc8f6e502cbc08da563a7`, SHA-256 `7296f9d89bfc433e734747662441f63065663595b6ebd7a05c4ec83ce626de5f` (unchanged) |
| Lab proof | blob `017f329bf80d885a43f3e0ec0088bbf2065629f2`, SHA-256 `ec26d42ac6bcbf98aaf1e743b65af44898ae024c80e946364d188cec5cef9b81` (unchanged) |
| Parent seed | SHA-256 `92d2fff6699d83d507e6e402a1e31daddb8528d58dc1aff7acbe1036e07e1efc`, the seed fix round 5 verified |
| Prior verdicts | [fix-round-5 verdicts](2026-12-06-zero-to-terminal-module-0.8-fix5-source-verdicts.json), SHA-256 `a57206d11df67c9e59a0ef460557910cd934623c5ba77847544e2661430bcdb8` |
| Seed after | SHA-256 `cc602de796faab05ab43ed0f4b7a3750a310cf2121990e6dd0afc332c95cbcb5`, 172 claims, 71 sources |
| Scratch packet | SHA-256 `437f5be83fe38991f198a8a47cbb19048cf5cc25dd780fa76c739b050dafdfc4` |

The seed and the packet come from main's builder, unchanged on this branch. `seed --parent-seed` and `packet --prior-seed --prior-verdicts` both exited 0. The packet has zero literal gaps and one link gap, the Killercoda scenario link of S08-003, which its link waiver admits.

The lab proof still binds the lesson: `lab_proof.py check` exits 0, and a local run with a scratch home directory finished 12 of 12 required statements. Because neither the lesson nor the proof changed, the bytes are the ones the hosted proof passed for #4272.

No new capture was taken. The new candidates are captures already bound in the fix-5 seed (`readconf.c` and `ssh.c` at `V_10_2_P1`, POSIX `grep`, mktemp(1), ssh(1)) and two committed files, `docs/quality-rubric.md` and the track index.

## Negative and omission dispositions

Each quote below was checked by script against its retained capture text or committed file.

| Claim | Line | Class | Disposition | Quoted capture text |
| --- | ---: | --- | --- | --- |
| S08-142 | 14 | K2 | Text unchanged; the quality rubric, which defines the complexity marker and makes the page's own marker the source of truth, and the track index are added, following the ZTT 0.11 S11-002 precedent. | quality-rubric.md: “Every module carries exactly one \*\*complexity marker\*\* in its top-of-module banner.”; quality-rubric.md: “Controlled vocabulary — five tiers only:\*\* \`[QUICK]\`, \`[MEDIUM]\`, \`[COMPLEX]\`,”; quality-rubric.md: “The \*\*body marker is the single source of truth\*\*”; index.md: “\| 0.8 \| \[Servers and SSH\](module-0.8-servers-and-ssh/) \| 80–100 min \| What servers are, how to connect remotely \|” |
| S08-108 | 481 | K1 | Text unchanged; the lab-proof spec is dropped and `readconf.c` and `ssh.c` are added: `-G` makes `ssh` dump its configuration, one lowercase keyword and its value per line. | obsd-ssh: “Causes ssh to print its configuration after evaluating Host and Match blocks and exit.”; osh-ssh-c: “case 'G':”; osh-ssh-c: “config\_test = 1;”; osh-ssh-c: “dump\_client\_config(&options, host);”; osh-readconf: “{ "user", oUser },”; osh-readconf: “{ "hostname", oHostname },”; osh-readconf: “{ "port", oPort },”; osh-readconf: “{ "identityfile", oIdentityFile },”; osh-readconf: “return(keywords[i].name);”; osh-readconf: “printf("%s %s\\n", lookup\_opcode\_name(code), val);”; posix-grep: “Match using extended regular expressions.” |
| S08-109 | 484 | K1 | Text unchanged; the lab-proof spec is dropped and POSIX `grep`, `readconf.c` and `ssh.c` are added. | posix-grep: “Match using extended regular expressions.”; obsd-ssh: “If set to “none”, no configuration files will be read.”; osh-readconf: “dump\_cfg\_string(oUser, o-&gt;user);”; osh-readconf: “dump\_cfg\_string(oHostname, host);”; osh-readconf: “dump\_cfg\_int(oPort, o-&gt;port);”; osh-readconf: “dump\_cfg\_strarray(oIdentityFile, o-&gt;num\_identity\_files, o-&gt;identity\_files);”; osh-readconf: “printf("%s %d\\n", lookup\_opcode\_name(code), val);” |
| S08-131 | 200 | K1 | Text unchanged; the lab-proof spec is dropped and the lesson's own Part 1 commands and mktemp(1) are added. The claim is about what this lesson's exercise does. | lesson: “workdir="$(mktemp -d)"”; lesson: “Generate a throwaway key pair inside the workspace.”; lesson: “ssh-keygen -t ed25519 -N "" -C practice -f "$workdir/practice\_key"”; man7-mktemp: “Create a temporary file or directory, safely, and print its name.” |
| Omission 1 | 699 | K3 | Text unchanged; new claim S08-188 cites the lesson's Question 4 answer and the ssh(1) synopsis. | lesson: “\`ssh -p 2022 -i ~/.ssh/deploy\_ed25519 deploy@198.51.100.7\`. The options come before the destination, in the order the ssh manual uses”; obsd-ssh: “[-p port]”; obsd-ssh: “destination [command [argument ...]]”; obsd-ssh: “ssh connects and logs into the specified destination, which may be specified as either [user@]hostname” |

## Class census

Membership is computed by script from the fix-5 seed and verdicts.

### K1: the lab-proof spec as a candidate (5 members)

The verifier never accepts `scripts/labs/proofs/ztt-0.8-servers-and-ssh.json` as evidence, and every lesson edit rebinds that file's `page_sha256`, which reopens every claim that lists it. This repair removes the proof spec from every claim, including the SUPPORTED members. For this class only, that overrides the usual rule of not changing the candidates of a SUPPORTED claim. No claim in the seed lists the proof spec now.

| Claim | Line | Fix-5 verdict | Disposition |
| --- | ---: | --- | --- |
| S08-104 | 458 | SUPPORTED | Proof spec dropped; the lesson, the lab's `intro.md` and mktemp(1) remain. |
| S08-108 | 481 | UNSUPPORTED | Proof spec dropped; `readconf.c` and `ssh.c` added. |
| S08-109 | 484 | UNSUPPORTED | Proof spec dropped; POSIX `grep`, `readconf.c` and `ssh.c` added. |
| S08-126 | 697 | SUPPORTED | Proof spec dropped; the ssh-keygen(1), ssh(1) and sshd(8) manuals remain. |
| S08-131 | 200 | UNSUPPORTED | Proof spec dropped; the lesson and mktemp(1) added. |

### K2: the lesson is the only candidate (6 members)

| Claim | Line | Fix-5 verdict | Disposition |
| --- | ---: | --- | --- |
| S08-142 | 14 | UNSUPPORTED | The quality rubric and the track index added. |
| S08-170 | 401 | SUPPORTED | Unchanged. The claim is an in-page link, and its target heading is on another line of the lesson (line 267). |
| S08-111 | 511 | SUPPORTED | Unchanged. The claim maps the challenge to the outcomes listed on lines 26 and 29 and to the three incidents that follow. |
| S08-133 | 615 | SUPPORTED | Unchanged. The claim describes the Incident B transcript on lines 575–592. |
| S08-138 | 628 | SUPPORTED | Unchanged. The claim describes the Incident B transcript on lines 575–592. |
| S08-163 | 628 | SUPPORTED | Unchanged. The claim describes the Incident B transcript on lines 575–592. |

Only S08-142 cites the very line it claims. The other five cite other lines of the lesson, which is why the verifier accepted them.

### K3: unclaimed sentences in the solution guidance (1 member)

| Line | Sentence | Disposition |
| ---: | --- | --- |
| 699 | “The remote command you would build for another server follows the same shape as Question 4: options first, then \`user@host\`.” | New claim S08-188. The other sentences on lines 697 and 699 are claimed by S08-125, S08-126, S08-127 and S08-128. |

No lesson line changed, so there are no changed lines for a new omission census. Batch 1 of the next round still checks the whole lesson.

## Re-opened claims that fix round 5 supported

| Claim | Line | Reason |
| --- | ---: | --- |
| S08-104 | 458 | K1: the proof spec was dropped. |
| S08-126 | 697 | K1: the proof spec was dropped. |

Every other claim that fix round 5 supported keeps its text, candidates and bindings.

## Batch plan

The packet carries 165 judgments and re-verifies 7 claims in 1 batch: 6 `source_changed` (S08-142, S08-104, S08-108, S08-109, S08-126, S08-131) and 1 `added` (S08-188). It has no changed ranges, and the census scope is the whole lesson.
