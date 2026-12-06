# ZTT 0.9 source verification fix round 1

The source receipt builder refused a receipt for **Software and Packages**. The combined set records 152 supported, 19 unsupported, 0 contradicted, and 0 unreadable judgments across 171 claims. The page census found 3 omissions. [Combined verdicts](2026-12-06-zero-to-terminal-module-0.9-fix1-source-verdicts.json)

## Frozen inputs

- [Repair PR #4256](https://github.com/kube-dojo/kube-dojo.github.io/pull/4256) merged at `1a0a06f6e2910aabc6ea65f620caff7c8a5a0637`. The [lesson](../../../src/content/docs/prerequisites/zero-to-terminal/module-0.9-software-and-packages.md) has blob `953e1b9649a0a99472917cede169ef26fc386856` and SHA-256 `f1b18efd397d9732dd773c6e67c4756419b7f981fd66a6701d55b3de46e0498e`.
- The [seed](../../citation-seeds/prerequisites-zero-to-terminal-module-0.9-software-and-packages.json) has SHA-256 `44f3a0c3cb55230af69b89dd2ff155d319c11b8e8aef996bacf9f9925770b583`. The parent seed has SHA-256 `c1a2b624b287b6c1a74ba8a55e752c4dafed2ee5773d1e9e71aa9636d01ca662`. The [prior verdict set](2026-12-05-zero-to-terminal-module-0.9-round1-source-verdicts.json) has SHA-256 `952bfb0d9c23204a1a0cbe1cf903ae1a0d3c881d6ff61710f31e3b27b14e4311`.
- Main reproduced the staged repair packet byte for byte. Packet SHA-256 is `43ae8e49d0fbebc3fa78311549d8ef3a197b7be2b409814dc0ee03b3df679ac6`. The builder admitted one existing S09-128 link waiver. It carried forward S09-005 and S09-006, both supported, and scheduled 169 claims for new verification. All 54 retained web captures and the recorded redaction were re-derived.

## Independent batches

All 15 batches used attested Gemini 4 Neon High (Google) on AGY, with the same verifier identity. They read the unpushed packet pin `dbec05e8804ee1817c131a0a88424541d72bb281` directly above main baseline `3cbd5624409202bd266c8f687e8ada98966d9c9d`. The first batch checked the whole page for omitted material claims.

| Batch | Run nonce | Provider seconds | Supported | Unsupported | Contradicted | Omissions |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `334257d040984100a3fe00a095893702` | 430.371 | 11 | 1 | 0 | 3 |
| 2 | `d5c23548faaf45b9a41ebc52a36a52fb` | 404.909 | 12 | 0 | 0 | 0 |
| 3 | `11931ff42b0349108ba8e6a441807428` | 474.797 | 11 | 1 | 0 | 0 |
| 4 | `4ededd0314ed4858821b1ef4e089f016` | 663.320 | 11 | 1 | 0 | 0 |
| 5 | `8684baed56ad4ae9ab36290bb1ab32a1` | 436.492 | 11 | 1 | 0 | 0 |
| 6 | `e82840bb914e4054888b0a1762cc2eaf` | 386.664 | 10 | 2 | 0 | 0 |
| 7 | `54029b983f45492397f987e4b7479c2f` | 401.628 | 11 | 1 | 0 | 0 |
| 8 | `5d31cf31634744acad264c0eda288afb` | 531.970 | 9 | 3 | 0 | 0 |
| 9 | `9ce61f97fdfb4024a79f9ac7724907a6` | 425.875 | 12 | 0 | 0 | 0 |
| 10 | `f5703f6423b742e2bf4b9e1ed7e261b1` | 703.999 | 11 | 1 | 0 | 0 |
| 11 | `399ec4810c2c42818adb04f85fdbcf16` | 423.398 | 12 | 0 | 0 | 0 |
| 12 | `33c40f58cd48478ebaeeafbaf8ea1b40` | 449.533 | 11 | 1 | 0 | 0 |
| 13 | `eaaeb326b2b947698da745ad63c74568` | 559.190 | 7 | 5 | 0 | 0 |
| 14 | `38f9b5c40bce47b8a5dbb50883f4aebe` | 469.247 | 10 | 2 | 0 | 0 |
| 15 | `9164c3290d134ebb9c9d30971ca0b12f` | 88.671 | 1 | 0 | 0 | 0 |

## Negative judgments

### S09-128 at lesson lines 8–12

UNSUPPORTED. External lab URL evidence.

> src/content.config.ts validates the lab schema types and kubedojo-labs prereq-0.9-packages/index.json supports the scenario directory id (prereq-0.9-packages), duration (20 minutes), difficulty (Beginner), and backend environment (ubuntu), but neither non-circular candidate mentions or verifies the external Killercoda URL https://killercoda.com/kubedojo/scenario/prereq-0.9-packages.

### S09-018 at lesson line 99

UNSUPPORTED. Executable platform compatibility evidence.

> execve(2) confirms an executable fails with ENOEXEC if it is not in a recognized format or is for the wrong architecture, but does not state that executables must be built for the system operating system. The retained GitHub HTML capture of Go alldocs.go is truncated ("View remainder of file in raw view") before "go help environment", and its retained GOOS/GOARCH mentions only describe go generate variables, go install package paths, and go list Context struct fields rather than runtime OS compatibility for executables.

### S09-029 at lesson line 121

UNSUPPORTED. Lab runtime and privilege evidence.

> The claim asserts runtime command behavior in this module's Ubuntu lab, but none of its three candidates provides an observed execution result or upstream authority. module-0.9-software-and-packages.md is the page itself (circular for runtime behavior), scripts/labs/proofs/ztt-0.9-software-and-packages.json is only a test specification declaring expect_failures and expect_output, and scripts/labs/lab_proof.py is the runner script with no recorded run output or check that execution occurs as an ordinary user.

### S09-042 at lesson line 148

UNSUPPORTED. Package-manager privilege behavior.

> sudo(8) covers only running a command as root when permitted by policy, not apt behavior. The other candidates are repository lab-proof files (a JSON test spec for an Ubuntu 24.04 runner with no execution output and lab_proof.py) rather than upstream APT/Debian/Ubuntu documentation, and they do not cover Debian or prove that apt install fails with a permission error for an ordinary user.

### S09-055 at lesson line 208

UNSUPPORTED. Distribution-specific APT evidence.

> The sole candidate, Debian trixie's apt(8) manpage, supports that apt update downloads package information from all configured sources and that other commands (such as upgrades and searches) operate on that data separately from install, but it never mentions Ubuntu; the claim's explicit assertion about Ubuntu is unsupported in the retained candidate.

### S09-139 at lesson line 228

UNSUPPORTED. Homebrew formula availability.

> Homebrew's Manpage and Installation docs establish Homebrew's general brew install <formula> command shape on macOS without sudo, and the page itself shows sudo apt install htop and brew install htop on lines 225 and 231, but neither external candidate mentions htop or verifies that Homebrew packages htop under that name on macOS; citing the page itself for that external package fact would be circular.

### S09-062 at lesson line 258

UNSUPPORTED. Command output and exit-status evidence.

> The claim asserts external runtime behavior of tree (error text, zero counts, and non-zero exit status), but its candidates are only this repository's static lab proof specification (ztt-0.9-software-and-packages.json block 11, which records expected failure strings) and the harness code (lab_proof.py). Neither is an upstream tree source or documentation, nor do they contain an execution result proving tree behaves as claimed.

### S09-076 at lesson line 340

UNSUPPORTED. APT policy output and distribution applicability.

> While apt(8), apt-cache(8), and bash(1) support the `apt show`, candidate-version definition, and `command -v` portions, the captured upstream sources do not establish that `apt-cache policy` displays the installed version to compare against the candidate version (apt-cache(8) only states that `policy` prints detailed information about priority selection of the named package) or that these commands apply on Ubuntu. The only candidate mentioning `Installed:`/`Candidate:` or Ubuntu is the repository-internal lab-proof spec `scripts/labs/proofs/ztt-0.9-software-and-packages.json`, which is an author-written test specification rather than an upstream source or recorded execution.

### S09-079 at lesson line 354

UNSUPPORTED. APT entry-point wiring evidence.

> The captured upstream files `private-main.cc` and `private-output.cc` define `CheckIfCalledByScript(int argc, const char *argv[])` (printing `WARNING: <argv[0]> does not have a stable CLI interface. Use with caution in scripts.` when `not IsStdoutAtty()` and `Apt::Cmd::Disable-Script-Warning` defaults to false) and `IsStdoutAtty()` (`isatty(STDOUT_FILENO)`), but neither file shows that the `apt` binary itself invokes `CheckIfCalledByScript` (the file is shared across `apt`, `apt-get`, `apt-cache`, etc., and `cmdline/apt.cc` is not captured). The remaining candidates are the page itself (circular) and the repository's lab-proof specification JSON rather than an upstream source or recorded execution.

### S09-082 at lesson line 372

UNSUPPORTED. APT dependency output formatting.

> While deb-control(5) defines the `Depends:`, `Suggests:`, and `Conflicts:` metadata fields and apt-cache(8) states that `depends` lists a package's dependencies (with flags to omit individual types such as `--no-depends`, `--no-suggests`, and `--no-conflicts`), neither upstream manual states that `apt-cache depends` groups output by relationship type or formats its output lines with `Depends:`, `Suggests:`, or `Conflicts:` labels. The remaining candidate (`scripts/labs/proofs/ztt-0.9-software-and-packages.json`) is a repository-internal test specification rather than an upstream source or recorded execution, and does not cover `Conflicts:` or grouping.

### S09-091 at lesson line 409

UNSUPPORTED. Observed APT failure and user context.

> Retained candidates include only the page itself (line 490 shows apt install htop; line 519 is circular prose), an unexecuted lab-proof expectation file (ztt-0.9-software-and-packages.json block 3 expect_failures), and the runner script (lab_proof.py). None provides a recorded lab execution receipt/output or upstream APT evidence proving the runtime error strings, nor confirms the lab runner executes as an ordinary non-root user.

### S09-163 at lesson line 441

UNSUPPORTED. Upgrade plan preview evidence.

> The retained candidates support refreshing package metadata (apt(8) update), testing updated library compatibility and upgrading promptly (OWASP A06:2021), and verifying installation (NIST SP 800-40 Rev. 4 abstract), but none of the three candidates describes or supports reading a proposed upgrade plan before applying an upgrade (apt(8) does not document an upgrade plan preview or confirmation prompt, OWASP A06 refers to an organizational patch-management plan, and the NIST capture contains only the abstract).

### S09-106 at lesson line 519

UNSUPPORTED. Observed non-root APT error text.

> This asserts external runtime error strings from apt install without sudo (Could not open lock file ... (13: Permission denied) and are you root?). The only candidates are KubeDojo's unexecuted lab proof manifest (ztt-0.9-software-and-packages.json block 3 expect_failures) and runner script (lab_proof.py); neither is an upstream APT source nor a recorded execution receipt showing observed command output.

### S09-109 at lesson line 545

UNSUPPORTED. Observed tree output formatting.

> This asserts runtime tree output formatting (showing notes, recipes, desserts, tiramisu.txt followed by a summary line counting directories and ending with 1 file). The sole candidate is KubeDojo's unexecuted lab proof manifest (ztt-0.9-software-and-packages.json block 10 expect_output), which only lists expected substrings and provides neither upstream tree documentation/code nor an execution receipt.

### S09-111 at lesson line 561

UNSUPPORTED. Observed tree error and exit status.

> This asserts external tree runtime behavior on a missing directory ([error opening dir], 0 directories, 0 files, and non-zero exit status). The only candidates are KubeDojo's unexecuted lab proof manifest (ztt-0.9-software-and-packages.json block 11 expect_failures) and runner script (lab_proof.py), with no upstream tree documentation/source or recorded execution output.

### S09-112 at lesson line 601

UNSUPPORTED. APT warning on piped output.

> apt(8) advises against using apt in scripts because its CLI may change between versions, but never states that piping apt output emits a warning about an unstable CLI interface while package lines still appear. The other candidate (ztt-0.9-software-and-packages.json block 13 expect_output) is only an unexecuted test-expectation manifest, not upstream APT source code or an execution receipt.

### S09-114 at lesson line 636

UNSUPPORTED. APT dependency output formatting.

> While apt show (apt(8), deb-control(5), private-show.cc) and apt-cache policy Installed:/Candidate:/Version table output (private-show.cc lines 564-621, apt_preferences(5)) are supported, no upstream candidate documents that apt-cache depends formats output with Depends: and Suggests: line labels or that htop has those lines. apt-cache(8) and deb-control(5) document dependency types and control-file meanings without apt-cache depends output labels, and ztt-0.9-software-and-packages.json is an unexecuted expectation manifest.

### S09-170 at lesson line 693

UNSUPPORTED. APT output labels and prompt input semantics.

> apt(8) supports apt show displaying package details, but apt-cache(8) only states that depends lists a package's dependencies and accepts --important and --no-<type> flags to filter dependency types—it does not establish that apt-cache depends labels or groups its output by relationship type. Also, private-install.cc shows YnPrompt aborting with "Abort." when declined without defining the n-key input parsing itself.

### S09-124 at lesson line 611

UNSUPPORTED. APT dependency relationship labels.

> private-show.cc and apt-cache(8) support the apt-cache policy clause (printing Installed and Candidate versions), but no captured upstream source establishes that apt-cache depends lists or labels relationships to other packages by type: apt-cache(8) only states that depends lists dependencies and supports --important and --no-<type> filtering flags, and scripts/labs/proofs/ztt-0.9-software-and-packages.json is an internal lab-proof test manifest rather than captured upstream evidence of APT output format.

## Omitted claims

**Body lab-option and link evidence.**

> L463: Asserts that Windows learners can use an authorized Ubuntu WSL shell or the linked Killercoda scenario (https://killercoda.com/kubedojo/scenario/prereq-0.9-packages) as an additional Ubuntu lab option; neither the prose assertion nor this body link is covered by the claim census.

**Interactive command output and key behavior.**

> L511: Asserts specific htop interactive UI elements (CPU bars, memory usage, process list, and process IDs) and that pressing q quits the screen; CPU bars and process IDs are not covered by earlier htop claims (S09-058, S09-059).

**Source list coverage and label mismatch.**

> L724-L748: Lists 25 external reference links with specific document titles, release/version labels, and URLs in ## Sources with no census claims verifying them; notably, L736 labels https://man7.org/linux/man-pages/man7/hier.7.html as "Linux man-pages: hier, execve and ld.so" though that single URL points only to hier(7).

## Unresolved verdict changes

- S09-018 changed from SUPPORTED to UNSUPPORTED at the same claim digest.
- S09-122 changed from UNSUPPORTED to SUPPORTED at the same claim digest.

These judgments require adjudication before this set can serve as the parent of another fix round.
The runner leaves both changes open under turn-kd-29 disposition `message_60dff30e2562427982fcbb51e0fe7c06`. The available families were xAI for the prior round, Google for this round, OpenAI for the page author, and Anthropic for the repairer. The lane has no routine adjudicator outside those four families.

The combined verdict SHA-256 is `65c7151c16b31be6dadf4518332174edb9413603413fcc6c11a17127b3f5e594`. The receipt builder refused the page with `material_omissions`. The negatives and omissions remain open for the repair owner under #2278.

## Evidence at the lesson bytes

- Final editorial returned APPROVE_WITH_NITS, 33/40 for the lesson and 21/25 for the lab, on the same page blob and digest. [Final-bytes editorial evidence](https://github.com/kube-dojo/kube-dojo.github.io/pull/4256#issuecomment-7452115322)
- The hosted lab on the approved repair head passed all 19 required statements. Proof SHA-256 is `59e327cb1ec7e9949511140afdd0b68d00be177d28ed56ad18b0a43caa27017e`. [Hosted lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47610059841) · [Main lab](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47612091251)
- The [repair Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47612091296) succeeded. The canonical smoke matched the same lesson bytes on the active deployment, returned HTTP 200, and found all five expected strings. Smoke SHA-256 is `7a1063a8849c1657c5fee1031395368c63f32e1a19b4266884a537aaf9385ded`. [Active Pages run](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47612760011) · [Smoke record](2026-12-06-zero-to-terminal-module-0.9-fix1-deployed-smoke.json)
- The module verifier found no command-output arithmetic problems and flagged the lesson's section order. Direct HTTP checks returned 200 for all 25 lesson source URLs.
