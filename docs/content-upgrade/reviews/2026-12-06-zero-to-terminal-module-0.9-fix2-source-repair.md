# Software and Packages source repair for the next round

The [fix-round-1 record](2026-12-06-zero-to-terminal-module-0.9-fix1-round-record.md) left 19 unsupported claims and 3 omissions on **Software and Packages**, and the receipt builder refused the page with `material_omissions`. This repair resolves each negative and omission with quoted capture text or with qualified or removed wording. [Standing repair scope in #2278](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627)

## Route ruling for the next round

The fix-round-1 verdict set still holds two unadjudicated verdict changes, S09-018 and S09-122, so section 3 of the [source receipt procedure](../source-receipt-procedure.md) refuses it as a parent. claude-cto ruled option A on 2026-12-06 (message `message_d316a5c364444bd185f39014f50bbf9b`, relayed by turn-kd-29): reseed without `--parent-seed` and without `--prior-verdicts`, and run the next round as a full section-2 round on the independent checker `gemini-4-neon-high`. The fix-round-1 verdict set stays history, not a parent. This seed has no `parent` field.

## Frozen inputs and outputs

| Input or output | Value |
| --- | --- |
| Base | main `5ea8d47f63e004f9b88372d86173a66fb3952113` |
| Lesson before | blob `953e1b9649a0a99472917cede169ef26fc386856`, SHA-256 `f1b18efd397d9732dd773c6e67c4756419b7f981fd66a6701d55b3de46e0498e` |
| Lesson after | blob `9d3e0e3c7e74646937c4a75aa156a53f55e83c03`, SHA-256 `1977386b238ab4225174a4f134c91ead065581a432d195d0a811d1bf617fb4f2` |
| Lab proof after | blob `a7c41c422aaa67b9635ad261bb753216d5d3dee9`, SHA-256 `5d41b1b774f828c66675feaa15032136ef87807c75a609b4017d6c9fec61f9f1` |
| Seed before | SHA-256 `44f3a0c3cb55230af69b89dd2ff155d319c11b8e8aef996bacf9f9925770b583` |
| Seed after | SHA-256 `13bba8eb9bc77e7941d19912a79015cade2690890ad49a90de9ebe86ad44f761`, 186 claims, 75 sources |
| Scratch packet | SHA-256 `97338cb4f22bf65d0d12268e96a7f774adc5ef7f965f4b9b87a47a9a60fcc129` |

The lab proof keeps its 20 blocks and expectations; only `page_sha256` changed. The builder on this branch is main's builder, unchanged. `seed` and `packet` both exited 0 with zero literal gaps and zero link gaps. The packet admits two link waivers, both for the Killercoda scenario link: S09-128 in the frontmatter and S09-176 in the exercise. `killercoda.com` is not an allowlisted capture domain.

## New captures

All new captures come from allowlisted domains and were retrieved on 2026-12-06.

| Key | Source |
| --- | --- |
| apt-cc | [APT `cmdline/apt.cc` at `45bebdf`](https://raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/cmdline/apt.cc) |
| apt-cache-cc | [APT `cmdline/apt-cache.cc` at `45bebdf`](https://raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/cmdline/apt-cache.cc) |
| apt-fileutl | [APT `apt-pkg/contrib/fileutl.cc` at `45bebdf`](https://raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-pkg/contrib/fileutl.cc) |
| apt-debsystem | [APT `apt-pkg/deb/debsystem.cc` at `45bebdf`](https://raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-pkg/deb/debsystem.cc) |
| hb-htop | [Homebrew core `htop.rb`](https://raw.githubusercontent.com/Homebrew/homebrew-core/e585ff52a0092629bc6844867ed28472e8a81639/Formula/h/htop.rb) |
| hb-tree | [Homebrew core `tree.rb`](https://raw.githubusercontent.com/Homebrew/homebrew-core/e585ff52a0092629bc6844867ed28472e8a81639/Formula/t/tree.rb) |
| deb-mkdir1 | [Debian trixie mkdir(1)](https://manpages.debian.org/trixie/coreutils/mkdir.1.en.html) |
| deb-touch1 | [Debian trixie touch(1)](https://manpages.debian.org/trixie/coreutils/touch.1.en.html) |
| ms-wsl | [Microsoft Learn: Install WSL](https://learn.microsoft.com/en-us/windows/wsl/install) |
| owasp-blob | [OWASP Top 10 2021 A06, GitHub view](https://github.com/OWASP/Top10/blob/3a31f35346c3f4e90f350395124382fa53af2afe/2021/docs/en/A06_2021-Vulnerable_and_Outdated_Components.md) |

S09-128 and S09-176 also cite three committed repository files: `agents_extensions/shared/skills/kubedojo-drive-epic/dual-repo.md`, `docs/labs-project-plan.md` and `scripts/ci/check_lab_urls.py`.

## Negative dispositions

Each quote below was checked by script against its retained capture text or committed file. Lines are lesson lines after the repair.

| Claim | Line | Class | Disposition | Quoted capture text |
| --- | ---: | --- | --- | --- |
| S09-128 | 8 | K3 | Candidates added: three committed repository files that state the lab URL convention. The link waiver stays. | dual-repo.md: “url: "https://killercoda.com/kubedojo/scenario/&lt;id&gt;"”; check_lab_urls.py: “every \`\`lab.url\`\` must point at a module-specific \`\`https://killercoda.com/kubedojo/scenario/&lt;slug&gt;\`\` page”; labs-index: “"imageid": "ubuntu"” |
| S09-018 | 99 | K3 | Narrowed to what execve(2) states; the Go candidate is dropped. | m7-execve2: “An executable is not in a recognized format, is for the wrong architecture” |
| S09-029 | 121 | K1 | The lab observation is replaced by APT's statement that real execution needs root privileges, and the sudo manual. | apt-main: “needs root privileges for real execution”; deb-sudo8: “sudo allows a permitted user to execute a command as the superuser” |
| S09-042 | 148 | K1 | The lab observation is replaced by APT's statement and its lock code; Task 2 lets the learner try the command, and a root shell reads the solution notes. | apt-main: “needs root privileges for real execution”; apt-fileutl: “Could not open lock file %s”; apt-debsystem: “"are you root?"),FrontendLockFile.c\_str());”; apt-debsystem: “d-&gt;FrontendLockFD = GetLockMaybeWait(FrontendLockFile, Progress, lockTimeOutSec);”; deb-sudo8: “sudo allows a permitted user to execute a command as the superuser” |
| S09-055 | 208 | K3 | Text unchanged; the Ubuntu noble apt(8) page is added. | ubu-apt8: “update is used to download package information from all configured sources” |
| S09-139 | 228 | K3 | Names Homebrew's htop formula and adds the formula file. | hb-htop: “class Htop &lt; Formula” |
| S09-062 | removed | K1 | Sentence removed; Task 3 lets the learner run the command. | none (text removed) |
| S09-076 | 340 | K2 | Distribution wording replaced by With APT; the policy and preferences sources are added. | apt-cache-cc: “{"policy",&Policy, \_("Show policy settings")}”; apt-cache-cc: “#include &lt;apt-private/private-show.h&gt;” |
| S09-079 | 354 | K2 | Text unchanged; apt.cc is added, which calls the warning function. | apt-cc: “CheckIfCalledByScript(argc, argv);” |
| S09-082 | 372 | K2 | Output labels and grouping dropped; restates apt-cache(8) and deb-control(5). | deb-aptcache8: “depends shows a listing of each dependency a package has”; deb-debcontrol5: “can perhaps enhance its usefulness, but without which installing this package is perfectly reasonable”; deb-debcontrol5: “will not allow conflicting packages to be installed at the same time” |
| S09-091 | 409 | K1 | Exact error strings dropped from the table; the row states the failure and its cause. | apt-main: “needs root privileges for real execution”; apt-debsystem: “"are you root?"),FrontendLockFile.c\_str());”; apt-debsystem: “d-&gt;FrontendLockFD = GetLockMaybeWait(FrontendLockFile, Progress, lockTimeOutSec);” |
| S09-163 | 441 | K3 | The upgrade plan becomes the list of available upgrades that the lesson teaches with `apt list --upgradeable`; the APT install source is dropped. | deb-apt8: “upgradeable (--upgradeable)” |
| S09-106 | 519 | K1 | The observation is restated from APT's own statement; the lock messages move to the source-bound S09-190. | apt-main: “needs root privileges for real execution”; apt-fileutl: “Could not open lock file %s”; apt-debsystem: “"are you root?"),FrontendLockFile.c\_str());”; apt-debsystem: “d-&gt;FrontendLockFD = GetLockMaybeWait(FrontendLockFile, Progress, lockTimeOutSec);” |
| S09-109 | 545 | K1 | Summary-line wording replaced by the tree(1) report; mkdir(1) and touch(1) are added. | deb-tree1: “Omits printing of the file and directory report at the end of the tree listing”; deb-mkdir1: “make parent directories as needed”; deb-touch1: “A FILE argument that does not exist is created empty” |
| S09-111 | removed | K1 | Error string, counts and exit status removed; the solution note now only frames the message as a file-system state issue. | none (text removed) |
| S09-112 | 601 | K2 | Restates the default warning and that apt.cc dispatches the command after it. | apt-main: “does not have a stable CLI interface”; apt-main: “\_config-&gt;FindB("Apt::Cmd::Disable-Script-Warning", false) == false”; apt-cc: “return DispatchCommandLine(CmdL, Cmds);” |
| S09-114 | 636 | K2 | Output labels dropped; restates apt-cache(8) and deb-control(5). The policy clause is unchanged. | deb-aptcache8: “depends shows a listing of each dependency a package has” |
| S09-170 | 693 | K2 | Relationship-type wording dropped; 'Answer n' becomes 'Answer no at the prompt'. | apt-install: “c2out &lt;&lt; \_("Abort.") &lt;&lt; std::endl;” |
| S09-124 | 611 | K2 | Relationship-type wording dropped. | deb-aptcache8: “depends shows a listing of each dependency a package has” |

## Omission dispositions

| Omission | Disposition | Claims |
| --- | --- | --- |
| L463 Windows lab option and Killercoda body link | Rewritten to the Windows Subsystem for Linux, which installs Ubuntu by default, and the Killercoda scenario, which runs this lab on Ubuntu. ms-wsl: “By default, the installed Linux distribution will be Ubuntu.” labs-index: “"imageid": "ubuntu"” | S09-176 (line 463) |
| L511 htop interface elements | CPU bars and process IDs dropped; the sentence now names the meters at the top of the screen, the process list and `q`. deb-htop1: “configure the meters displayed at the top of the screen”; “F10, q  Quit” | S09-177 (line 511) |
| L724–L748 Sources list | The APT source tree line is removed. The hier(7) line becomes one line with three links, to hier(7), execve(2) and ld.so(8). A Microsoft Learn WSL line is added. Every remaining line is claimed against its own capture. | S09-178 to S09-189 (lines 724–748) |

## Class census

Membership is computed by script from the fix-round-1 claim ledger and the fix-round-1 verdicts, not chosen by hand. K1 selects every claim whose candidates include the lab-proof spec or `lab_proof.py`. K2 selects every claim text that matches APT output wording, labels, messages or wiring, including `Unable to locate`, `WARNING`, and "prints" or "reports" before a code span. K3 selects every claim text that names an operating system or distribution (Ubuntu, Debian, Fedora, Arch, Windows, macOS, Linux), operating-system compatibility, a Homebrew formula command, an upgrade plan or the Killercoda lab. A claim can belong to several classes. Every negative has new text, a new candidate list, or both, or left the inventory with its text. No SUPPORTED claim's text or candidate list changed. Members that were SUPPORTED at fix round 1 keep their wording and candidates, and the next full round judges them again.

### K1: candidates include the lab-proof spec or lab_proof.py (27 members)

| Claim | Fix-round-1 verdict | Disposition |
| --- | --- | --- |
| S09-029 | UNSUPPORTED | text changed; candidates added: apt-main, apt-cc, deb-aptget8, apt-debsystem, apt-fileutl, deb-sudo8; candidates dropped: scripts/labs/proofs/ztt-0.9-software-and-packages.json, src/content/docs/prerequisites/zero-to-terminal/module-0.9-software-and-packages.md, scripts/labs/lab_proof.py |
| S09-032 | SUPPORTED | unchanged |
| S09-042 | UNSUPPORTED | text changed; candidates added: apt-main, apt-cc, deb-aptget8, apt-debsystem, apt-fileutl; candidates dropped: scripts/labs/proofs/ztt-0.9-software-and-packages.json, scripts/labs/lab_proof.py |
| S09-049 | SUPPORTED | unchanged |
| S09-062 | UNSUPPORTED | claim removed with its page text |
| S09-076 | UNSUPPORTED | text changed; candidates added: deb-aptpreferences5, apt-show, apt-cache-cc; candidates dropped: scripts/labs/proofs/ztt-0.9-software-and-packages.json |
| S09-079 | UNSUPPORTED | candidates added: apt-cc; candidates dropped: scripts/labs/proofs/ztt-0.9-software-and-packages.json, src/content/docs/prerequisites/zero-to-terminal/module-0.9-software-and-packages.md |
| S09-082 | UNSUPPORTED | text changed; candidates dropped: scripts/labs/proofs/ztt-0.9-software-and-packages.json |
| S09-091 | UNSUPPORTED | text changed; candidates added: apt-main, apt-cc, deb-aptget8, apt-debsystem, apt-fileutl, deb-sudo8; candidates dropped: scripts/labs/proofs/ztt-0.9-software-and-packages.json, src/content/docs/prerequisites/zero-to-terminal/module-0.9-software-and-packages.md, scripts/labs/lab_proof.py |
| S09-101 | SUPPORTED | unchanged |
| S09-106 | UNSUPPORTED | text changed; candidates added: apt-main, apt-cc, deb-aptget8, apt-debsystem, apt-fileutl, deb-sudo8; candidates dropped: scripts/labs/proofs/ztt-0.9-software-and-packages.json, scripts/labs/lab_proof.py |
| S09-109 | UNSUPPORTED | text changed; candidates added: deb-tree1, deb-mkdir1, deb-touch1, src/content/docs/prerequisites/zero-to-terminal/module-0.9-software-and-packages.md; candidates dropped: scripts/labs/proofs/ztt-0.9-software-and-packages.json |
| S09-110 | SUPPORTED | unchanged |
| S09-111 | UNSUPPORTED | claim removed with its page text |
| S09-112 | UNSUPPORTED | text changed; candidates added: apt-cc, apt-main, apt-output; candidates dropped: scripts/labs/proofs/ztt-0.9-software-and-packages.json, deb-apt8 |
| S09-114 | UNSUPPORTED | text changed; candidates added: apt-cache-cc; candidates dropped: scripts/labs/proofs/ztt-0.9-software-and-packages.json |
| S09-116 | SUPPORTED | unchanged |
| S09-117 | SUPPORTED | unchanged |
| S09-121 | SUPPORTED | unchanged |
| S09-123 | SUPPORTED | unchanged |
| S09-124 | UNSUPPORTED | text changed; candidates added: apt-cache-cc, deb-aptpreferences5; candidates dropped: scripts/labs/proofs/ztt-0.9-software-and-packages.json |
| S09-130 | SUPPORTED | unchanged |
| S09-133 | SUPPORTED | unchanged |
| S09-144 | SUPPORTED | unchanged |
| S09-156 | SUPPORTED | unchanged |
| S09-172 | SUPPORTED | unchanged |
| S09-173 | SUPPORTED | unchanged |

### K2: names an APT command together with what it prints, reports, shows, lists, displays, labels or plans (27 members)

| Claim | Fix-round-1 verdict | Disposition |
| --- | --- | --- |
| S09-027 | SUPPORTED | unchanged |
| S09-048 | SUPPORTED | unchanged |
| S09-049 | SUPPORTED | unchanged |
| S09-064 | SUPPORTED | unchanged |
| S09-069 | SUPPORTED | unchanged |
| S09-070 | SUPPORTED | unchanged |
| S09-073 | SUPPORTED | unchanged |
| S09-076 | UNSUPPORTED | text changed; candidates added: deb-aptpreferences5, apt-show, apt-cache-cc; candidates dropped: scripts/labs/proofs/ztt-0.9-software-and-packages.json |
| S09-078 | SUPPORTED | unchanged |
| S09-079 | UNSUPPORTED | candidates added: apt-cc; candidates dropped: scripts/labs/proofs/ztt-0.9-software-and-packages.json, src/content/docs/prerequisites/zero-to-terminal/module-0.9-software-and-packages.md |
| S09-082 | UNSUPPORTED | text changed; candidates dropped: scripts/labs/proofs/ztt-0.9-software-and-packages.json |
| S09-094 | SUPPORTED | unchanged |
| S09-101 | SUPPORTED | unchanged |
| S09-112 | UNSUPPORTED | text changed; candidates added: apt-cc, apt-main, apt-output; candidates dropped: scripts/labs/proofs/ztt-0.9-software-and-packages.json, deb-apt8 |
| S09-113 | SUPPORTED | unchanged |
| S09-114 | UNSUPPORTED | text changed; candidates added: apt-cache-cc; candidates dropped: scripts/labs/proofs/ztt-0.9-software-and-packages.json |
| S09-115 | SUPPORTED | unchanged |
| S09-116 | SUPPORTED | unchanged |
| S09-141 | SUPPORTED | unchanged |
| S09-142 | SUPPORTED | unchanged |
| S09-152 | SUPPORTED | unchanged |
| S09-156 | SUPPORTED | unchanged |
| S09-157 | SUPPORTED | unchanged |
| S09-164 | SUPPORTED | unchanged |
| S09-168 | SUPPORTED | unchanged |
| S09-170 | UNSUPPORTED | text changed |
| S09-172 | SUPPORTED | unchanged |

### K3: names an operating system or distribution, OS compatibility, Homebrew or a `brew` command, an upgrade plan or lab metadata (55 members)

| Claim | Fix-round-1 verdict | Disposition |
| --- | --- | --- |
| S09-008 | SUPPORTED | unchanged |
| S09-010 | SUPPORTED | unchanged |
| S09-012 | SUPPORTED | unchanged |
| S09-014 | SUPPORTED | unchanged |
| S09-017 | SUPPORTED | unchanged |
| S09-018 | UNSUPPORTED | text changed; candidates dropped: go-build-doc |
| S09-027 | SUPPORTED | unchanged |
| S09-028 | SUPPORTED | unchanged |
| S09-029 | UNSUPPORTED | text changed; candidates added: apt-main, apt-cc, deb-aptget8, apt-debsystem, apt-fileutl, deb-sudo8; candidates dropped: scripts/labs/proofs/ztt-0.9-software-and-packages.json, src/content/docs/prerequisites/zero-to-terminal/module-0.9-software-and-packages.md, scripts/labs/lab_proof.py |
| S09-030 | SUPPORTED | unchanged |
| S09-032 | SUPPORTED | unchanged |
| S09-033 | SUPPORTED | unchanged |
| S09-034 | SUPPORTED | unchanged |
| S09-035 | SUPPORTED | unchanged |
| S09-036 | SUPPORTED | unchanged |
| S09-037 | SUPPORTED | unchanged |
| S09-038 | SUPPORTED | unchanged |
| S09-040 | SUPPORTED | unchanged |
| S09-042 | UNSUPPORTED | text changed; candidates added: apt-main, apt-cc, deb-aptget8, apt-debsystem, apt-fileutl; candidates dropped: scripts/labs/proofs/ztt-0.9-software-and-packages.json, scripts/labs/lab_proof.py |
| S09-045 | SUPPORTED | unchanged |
| S09-046 | SUPPORTED | unchanged |
| S09-048 | SUPPORTED | unchanged |
| S09-050 | SUPPORTED | unchanged |
| S09-055 | UNSUPPORTED | candidates added: ubu-apt8 |
| S09-056 | SUPPORTED | unchanged |
| S09-057 | SUPPORTED | unchanged |
| S09-065 | SUPPORTED | unchanged |
| S09-068 | SUPPORTED | unchanged |
| S09-071 | SUPPORTED | unchanged |
| S09-072 | SUPPORTED | unchanged |
| S09-076 | UNSUPPORTED | text changed; candidates added: deb-aptpreferences5, apt-show, apt-cache-cc; candidates dropped: scripts/labs/proofs/ztt-0.9-software-and-packages.json |
| S09-077 | SUPPORTED | unchanged |
| S09-080 | SUPPORTED | unchanged |
| S09-082 | UNSUPPORTED | text changed; candidates dropped: scripts/labs/proofs/ztt-0.9-software-and-packages.json |
| S09-091 | UNSUPPORTED | text changed; candidates added: apt-main, apt-cc, deb-aptget8, apt-debsystem, apt-fileutl, deb-sudo8; candidates dropped: scripts/labs/proofs/ztt-0.9-software-and-packages.json, src/content/docs/prerequisites/zero-to-terminal/module-0.9-software-and-packages.md, scripts/labs/lab_proof.py |
| S09-092 | SUPPORTED | unchanged |
| S09-093 | SUPPORTED | unchanged |
| S09-094 | SUPPORTED | unchanged |
| S09-095 | SUPPORTED | unchanged |
| S09-097 | SUPPORTED | unchanged |
| S09-101 | SUPPORTED | unchanged |
| S09-103 | SUPPORTED | unchanged |
| S09-108 | SUPPORTED | unchanged |
| S09-118 | SUPPORTED | unchanged |
| S09-125 | SUPPORTED | unchanged |
| S09-128 | UNSUPPORTED | candidates added: agents_extensions/shared/skills/kubedojo-drive-epic/dual-repo.md, docs/labs-project-plan.md, scripts/ci/check_lab_urls.py |
| S09-129 | SUPPORTED | unchanged |
| S09-131 | SUPPORTED | unchanged |
| S09-139 | UNSUPPORTED | text changed; candidates added: hb-htop |
| S09-144 | SUPPORTED | unchanged |
| S09-153 | SUPPORTED | unchanged |
| S09-156 | SUPPORTED | unchanged |
| S09-161 | SUPPORTED | unchanged |
| S09-163 | UNSUPPORTED | text changed |
| S09-166 | SUPPORTED | unchanged |

### New claims (17)

| Claim | Candidates |
| --- | --- |
| S09-175 | hb-tree, hb-manpage |
| S09-176 | ms-wsl, labs-index, agents_extensions/shared/skills/kubedojo-drive-epic/dual-repo.md, docs/labs-project-plan.md, scripts/ci/check_lab_urls.py, src/content/docs/prerequisites/zero-to-terminal/module-0.9-software-and-packages.md |
| S09-177 | deb-htop1 |
| S09-178 | deb-apt8, deb-aptget8, deb-aptcache8, deb-aptsecure8 |
| S09-179 | deb-dpkg1, deb-debcontrol5 |
| S09-180 | deb-sudo8, deb-sudoers5 |
| S09-181 | deb-bash1, deb-htop1, deb-tree1 |
| S09-182 | m7-hier7, m7-execve2, m7-ldso8 |
| S09-183 | posix-xbd8 |
| S09-184 | owasp-blob |
| S09-185 | nist-80040 |
| S09-186 | hb-install, hb-faq, hb-manpage, hb-cookbook |
| S09-187 | ubu-dnf8, deb-pacman8 |
| S09-188 | ms-winget, ms-wsl |
| S09-189 | py-venv, k8s-tools |
| S09-190 | apt-fileutl, apt-debsystem |
| S09-191 | deb-sudo8, apt-main, apt-cc |


### SUPPORTED claims with new bindings

A claim's binding covers its text, its candidates' snapshots and its page span. The script compares the prior seed (main `5ea8d47f6`) with this seed for every one of the 152 claims that fix round 1 judged SUPPORTED. Text and candidate lists match for all 152. Bindings changed for 39 of them: 30 have a new candidate snapshot and 10 have a span line that also holds edited text (one has both). The new snapshots are this lesson and its lab proof, which this PR edits, and Module 0.8 and Module 0.10, which changed on main in #4259 and #4262 after the prior seed was built. A seed binds each Git candidate at its current blob, so these claims cannot keep their old snapshots. The next round verifies all 186 claims, so no prior judgment is carried.

| Claim | Why its binding changed |
| --- | --- |
| S09-001 | new snapshot of `module-0.9-software-and-packages.md` |
| S09-002 | new snapshot of `module-0.9-software-and-packages.md`, `module-0.8-servers-and-ssh.md`, `module-0.10-what-is-the-cloud.md` |
| S09-003 | new snapshot of `module-0.9-software-and-packages.md` |
| S09-004 | new snapshot of `module-0.9-software-and-packages.md` |
| S09-030 | its span line also holds edited text |
| S09-031 | its span line also holds edited text |
| S09-032 | new snapshot of `ztt-0.9-software-and-packages.json`, `module-0.9-software-and-packages.md` |
| S09-037 | new snapshot of `module-0.9-software-and-packages.md` |
| S09-049 | new snapshot of `ztt-0.9-software-and-packages.json`, `module-0.9-software-and-packages.md` |
| S09-063 | its span line also holds edited text |
| S09-099 | its span line also holds edited text |
| S09-101 | new snapshot of `ztt-0.9-software-and-packages.json` |
| S09-107 | its span line also holds edited text |
| S09-110 | new snapshot of `ztt-0.9-software-and-packages.json` |
| S09-113 | its span line also holds edited text |
| S09-116 | new snapshot of `ztt-0.9-software-and-packages.json` |
| S09-117 | new snapshot of `ztt-0.9-software-and-packages.json` |
| S09-119 | new snapshot of `module-0.9-software-and-packages.md`, `module-0.10-what-is-the-cloud.md` |
| S09-121 | new snapshot of `ztt-0.9-software-and-packages.json` |
| S09-123 | new snapshot of `ztt-0.9-software-and-packages.json` |
| S09-125 | its span line also holds edited text |
| S09-126 | new snapshot of `module-0.9-software-and-packages.md` |
| S09-127 | new snapshot of `module-0.9-software-and-packages.md` |
| S09-129 | new snapshot of `module-0.9-software-and-packages.md` |
| S09-130 | new snapshot of `module-0.9-software-and-packages.md`, `ztt-0.9-software-and-packages.json` |
| S09-131 | new snapshot of `module-0.9-software-and-packages.md` |
| S09-132 | new snapshot of `module-0.9-software-and-packages.md` |
| S09-133 | new snapshot of `module-0.9-software-and-packages.md`, `ztt-0.9-software-and-packages.json` |
| S09-134 | new snapshot of `module-0.9-software-and-packages.md` |
| S09-144 | new snapshot of `ztt-0.9-software-and-packages.json`, `module-0.9-software-and-packages.md` |
| S09-152 | its span line also holds edited text |
| S09-156 | new snapshot of `ztt-0.9-software-and-packages.json`, `module-0.9-software-and-packages.md` |
| S09-162 | its span line also holds edited text |
| S09-166 | new snapshot of `module-0.9-software-and-packages.md` |
| S09-167 | new snapshot of `module-0.9-software-and-packages.md` |
| S09-169 | new snapshot of `module-0.9-software-and-packages.md`; its span line also holds edited text |
| S09-171 | new snapshot of `module-0.9-software-and-packages.md` |
| S09-172 | new snapshot of `ztt-0.9-software-and-packages.json` |
| S09-173 | new snapshot of `ztt-0.9-software-and-packages.json` |

### Changed lesson lines

The table lists every lesson line the diff against main changed, with the claims whose spans cover it. Line 326 is a disclosure label, and lines 487 and 561 are instructions or reasoning for the learner; none states a source fact.

| Line | Claims | Text |
| ---: | --- | --- |
| 99 | S09-018 | 1. **Compatibility**: The executable must be in a format your system recognizes and built  |
| 121 | S09-029, S09-030, S09-031 | Those two commands express the same goal on different platforms. Installing system package |
| 148 | S09-042 | The first command runs `apt install` as your ordinary user, without the root privileges th |
| 228 | S09-139 | On macOS, Homebrew has an `htop` formula, installed with Homebrew's command shape. Compare |
| 246 | S09-175 | Homebrew has a `tree` formula too. On macOS, use the Homebrew form. |
| 258 | S09-063 | This synthetic example shows a possible outline. The actual files depend on what you creat |
| 326 | none | &lt;details&gt;&lt;summary&gt;Check your reasoning&lt;/summary&gt; |
| 340 | S09-076 | With APT, `apt show` displays metadata for a package, such as its version, dependencies an |
| 372 | S09-082 | For deeper dependency inspection, `apt-cache depends` shows a listing of each dependency a |
| 409 | S09-091, S09-152 | \| Forgetting `sudo` with `apt install` on Linux \| The install stops with an error, because |
| 441 | S09-099, S09-162, S09-163 | Automatic upgrades download and install new versions without anyone reading the plan first |
| 463 | S09-176 | On Windows, follow the Ubuntu path in the [Windows Subsystem for Linux](https://learn.micr |
| 487 | none | On Ubuntu or Debian, first predict what happens when you ask `apt` to install `htop` witho |
| 511 | S09-177 | Run `htop` after installation. Explore the meters at the top of the screen and the process |
| 519 | S09-106, S09-190, S09-191, S09-107 | Without `sudo`, `apt install` runs as your ordinary user, without the root privileges that |
| 545 | S09-109 | The listing should show `notes`, `recipes`, `desserts` and `tiramisu.txt`, the folders and |
| 561 | none | If `tree` ran and printed a message about the missing folder, the program itself is instal |
| 601 | S09-112, S09-113 | The installed list, the search results and a version string answer the three questions. Wh |
| 611 | S09-124 | The package manager's metadata answers both parts. One command shows a package's full desc |
| 636 | S09-114, S09-125 | You are not expected to memorize every dependency. The success condition is that you can e |
| 693 | S09-169, S09-170 | Transcript B: The plan adds seven packages that were not named, among them `xterm` and `li |
| 735 | S09-182 | - Linux man-pages: [hier(7)](https://man7.org/linux/man-pages/man7/hier.7.html), [execve(2 |
| 746 | S09-188 | - [Microsoft Learn: Install WSL](https://learn.microsoft.com/en-us/windows/wsl/install) |

## Batch plan for the next round

The seed has no parent, so every one of the 186 claims goes to verification and batch 1 censuses the whole page for omissions. At 12 claims per batch the builder plans 16 batches. Claims S09-062 and S09-111 left the inventory with their page text. The 17 new claims are S09-175 to S09-191.

## Residual risk

The next round judges every claim again. SUPPORTED claims in K1 still cite the lab-proof spec, and S09-012 still states that a compiled executable must match its operating system; this repair does not change them. Any new negative goes to the next repair owner under #2278.

## Candidate keys

| Key | Retrieval URI |
| --- | --- |
| apt-cache-cc | https://raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/cmdline/apt-cache.cc |
| apt-cc | https://raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/cmdline/apt.cc |
| apt-debsystem | https://raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-pkg/deb/debsystem.cc |
| apt-fileutl | https://raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-pkg/contrib/fileutl.cc |
| apt-install | https://raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-private/private-install.cc |
| apt-main | https://raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-private/private-main.cc |
| apt-output | https://raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-private/private-output.cc |
| apt-show | https://raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-private/private-show.cc |
| deb-apt8 | https://manpages.debian.org/trixie/apt/apt.8.en.html |
| deb-aptcache8 | https://manpages.debian.org/trixie/apt/apt-cache.8.en.html |
| deb-aptget8 | https://manpages.debian.org/trixie/apt/apt-get.8.en.html |
| deb-aptpreferences5 | https://manpages.debian.org/trixie/apt/apt_preferences.5.en.html |
| deb-aptsecure8 | https://manpages.debian.org/trixie/apt/apt-secure.8.en.html |
| deb-bash1 | https://manpages.debian.org/trixie/bash/bash.1.en.html |
| deb-debcontrol5 | https://manpages.debian.org/trixie/dpkg-dev/deb-control.5.en.html |
| deb-dpkg1 | https://manpages.debian.org/trixie/dpkg/dpkg.1.en.html |
| deb-htop1 | https://manpages.debian.org/trixie/htop/htop.1.en.html |
| deb-mkdir1 | https://manpages.debian.org/trixie/coreutils/mkdir.1.en.html |
| deb-pacman8 | https://manpages.debian.org/trixie/pacman-package-manager/pacman.8.en.html |
| deb-sudo8 | https://manpages.debian.org/trixie/sudo/sudo.8.en.html |
| deb-sudoers5 | https://manpages.debian.org/trixie/sudo/sudoers.5.en.html |
| deb-touch1 | https://manpages.debian.org/trixie/coreutils/touch.1.en.html |
| deb-tree1 | https://manpages.debian.org/trixie/tree/tree.1.en.html |
| go-build-doc | https://github.com/golang/go/blob/go1.25.0/src/cmd/go/alldocs.go |
| hb-cookbook | https://github.com/Homebrew/brew/blob/7.0.19/docs/Formula-Cookbook.md |
| hb-faq | https://github.com/Homebrew/brew/blob/7.0.19/docs/FAQ.md |
| hb-htop | https://raw.githubusercontent.com/Homebrew/homebrew-core/e585ff52a0092629bc6844867ed28472e8a81639/Formula/h/htop.rb |
| hb-install | https://github.com/Homebrew/brew/blob/7.0.19/docs/Installation.md |
| hb-manpage | https://github.com/Homebrew/brew/blob/7.0.19/docs/Manpage.md |
| hb-tree | https://raw.githubusercontent.com/Homebrew/homebrew-core/e585ff52a0092629bc6844867ed28472e8a81639/Formula/t/tree.rb |
| k8s-tools | https://kubernetes.io/docs/tasks/tools/ |
| labs-index | https://raw.githubusercontent.com/kube-dojo/kubedojo-labs/f2249ec193c76249e7b4bf1ec921484af938ae0e/prereq-0.9-packages/index.json |
| m7-execve2 | https://man7.org/linux/man-pages/man2/execve.2.html |
| m7-hier7 | https://man7.org/linux/man-pages/man7/hier.7.html |
| m7-ldso8 | https://man7.org/linux/man-pages/man8/ld.so.8.html |
| ms-winget | https://learn.microsoft.com/en-us/windows/package-manager/winget/ |
| ms-wsl | https://learn.microsoft.com/en-us/windows/wsl/install |
| nist-80040 | https://csrc.nist.gov/pubs/sp/800/40/r4/final |
| owasp-blob | https://github.com/OWASP/Top10/blob/3a31f35346c3f4e90f350395124382fa53af2afe/2021/docs/en/A06_2021-Vulnerable_and_Outdated_Components.md |
| posix-xbd8 | https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap08.html |
| py-venv | https://github.com/python/cpython/blob/v3.14.0/Doc/library/venv.rst |
| ubu-apt8 | https://manpages.ubuntu.com/manpages/noble/man8/apt.8.html |
| ubu-dnf8 | https://manpages.ubuntu.com/manpages/noble/man8/dnf.8.html |
