# ZTT 0.9 repair for fix round 1

This repair prepares Zero to Terminal 0.9 "Software and Packages" for its first fix round under #2278. It answers every negative and omission in the [round 1 record](2026-12-05-zero-to-terminal-module-0.9-round1-source-round.md): 41 unsupported claims and 25 omissions. The page is **not** source-accepted; no verifier was called. Fix round 1 runs in a later task on the same verifier seat as round 1 (`grok-4.7-high`).

## Binding

- Base `main` `8a49f8331` (#4241 landed the round 1 record). Page before: blob `30fe75ff2d036f929007e995b850013141cf09e8`, SHA-256 `aeb3ed2ae12e183cf792942892468139f969d9dd8ec27bc3ec69850315ab57f2`. Page after: blob `654f2fe5acfcea2dadfdc20c2708da4974306570`, SHA-256 `9a0c347de8d2e6ebe6a597a2ed407b4af660b31371d8c721b26bc24a9b5a77f9`, 752 lines (77 insertions, 73 deletions).
- Lab proof `scripts/labs/proofs/ztt-0.9-software-and-packages.json`: blob `27dbeff393dd783a9e9ce665c0c68ce46c9cd222`, SHA-256 `83ad0495d932396f85695f03bfb74b8d80af5e1d63caa642387748ed6031b2ea`; `lab_proof.py check` binds it to the new page bytes. The lab workflow is unchanged.
- Seed `docs/citation-seeds/prerequisites-zero-to-terminal-module-0.9-software-and-packages.json`: SHA-256 `f191eeafb3fb8c26cde90df5134bf0489a625a82e5a81c406bf0b18bdfab902e`, 171 claims (124 external, 23 internal, 24 mixed) and 62 sources (54 retained captures, 8 Git objects). Its parent is the round 1 seed `c1a2b624b287b6c1a74ba8a55e752c4dafed2ee5773d1e9e71aa9636d01ca662`. Its `page_commit` is this branch's page commit, because the builder records `HEAD` at seed time; no tool reads that field. TruffleHog 3.99.0 redacted the same `sources.list(5)` example URI as in round 1; no claim quotes it.
- Prior set: [round 1 verdicts](2026-12-05-zero-to-terminal-module-0.9-round1-source-verdicts.json), SHA-256 `952bfb0d9c23204a1a0cbe1cf903ae1a0d3c881d6ff61710f31e3b27b14e4311`.
- Scratch packet from main's builder (`scripts/quality/build_source_receipt.py` identical to `main`): SHA-256 `c7ed0e64a473bc113a152a83ae5a7b881805e2df136d11b0a0e61418d11b8abb`, exit 0, no `candidate_coverage_gap`. One stated link waiver, below.

Rebuild the packet from the worktree root (the captures directory is in the hand-off archive):

```bash
git show 8a49f8331:docs/citation-seeds/prerequisites-zero-to-terminal-module-0.9-software-and-packages.json > "$TMP/parent-seed.json"
.venv/bin/python -m scripts.quality.build_source_receipt packet \
  --seed docs/citation-seeds/prerequisites-zero-to-terminal-module-0.9-software-and-packages.json \
  --prior-seed "$TMP/parent-seed.json" \
  --prior-verdicts docs/content-upgrade/reviews/2026-12-05-zero-to-terminal-module-0.9-round1-source-verdicts.json \
  --output "$TMP/packet.json"
```

## Fix round plan

- `batch` reports 14 batches of up to 12 claims (packets from 0.44 MB to 0.96 MB). The census scope is the whole page.
- Re-verified: 168 claims. 49 added, 41 `source_changed` (every claim that cites the page blob or the lab proof, plus claims whose candidates changed), 33 `touched` (their own lines changed) and 45 `affected` (unchanged text in a changed section). Carried: 3 (S09-005, S09-006, S09-118). Removed: 3 (S09-023, S09-074, S09-104).
- **Flip exposure.** These 44 `affected` claims carry a round 1 SUPPORTED verdict on an unchanged claim digest; a negative on any of them is a flip that needs an adjudicator outside OpenAI, Anthropic and xAI: S09-007, S09-008, S09-009, S09-010, S09-011, S09-012, S09-013, S09-014, S09-018, S09-019, S09-020, S09-021, S09-024, S09-025, S09-028, S09-033, S09-034, S09-036, S09-038, S09-040, S09-041, S09-043, S09-044, S09-047, S09-053, S09-055, S09-056, S09-057, S09-058, S09-061, S09-063, S09-064, S09-065, S09-068, S09-070, S09-071, S09-072, S09-073, S09-075, S09-080, S09-090, S09-098, S09-103, S09-108. S09-122 is also `affected`, with a round 1 UNSUPPORTED verdict.
- Why so wide: the page edits fall in three changed ranges (lines 39-456, 465-698 and 722-749), and any page byte change re-opens every claim that cites the page blob or the proof.

## Dispositions

Quotes are from the captures the new seed binds, with whitespace normalized; a script checked each against its capture (0 misses). Claims with no quote in the table keep their existing candidates or cite the page blob or the lab proof.

### Unsupported claims (41)

Fix counts: narrow 24, narrow + source 7, source 5, cut 3, command change 2 (one with narrowing).

| Item, line | Class | Fix | Claims | Quoted capture text | Note |
|---|---|---|---|---|---|
| S09-015, 85 | Execution lifecycle | narrow | S09-015 | github.com/golang/go/blob/go1.25.0/src/fmt/print.go: “Println formats using the default formats for its operands and writes to standard output.” | Cut the clause that the program exits after one job. |
| S09-016, 91 | Prevalence and scope | narrow + source | S09-016, S09-136 | kubernetes.io/docs/tasks/tools/install-kubectl-linux/: “Install kubectl binary with curl on Linux”<br>kubernetes.io/docs/tasks/tools/install-kubectl-linux/: “Install using native package management” | Cut the cloud-native generalization; the kubectl sentence states the documented install paths. |
| S09-022, 104 | Install effect | narrow | S09-022 | manpages.debian.org/trixie/apt/apt-get.8.en.html: “All packages required by the package(s) specified for installation will also be retrieved and installed.” | Says a package and the packages it depends on, not an executable. |
| S09-023, 110 | Manual build lifecycle | cut | - | – | Paragraph cut. The Why section (S09-005) already says a package manager makes installs reviewable, repeatable and removable. |
| S09-027, 114 | Terminology scope | narrow | S09-027 | manpages.debian.org/trixie/apt/sources.list.5.en.html: “The source list /etc/apt/sources.list and the files contained in /etc/apt/sources.list.d/ are designed to support any number of active sources”<br>manpages.debian.org/trixie/apt/sources.list.5.en.html: “to require a repository to pass apt-secure(8) verification” | States what APT's own manual calls a repository instead of a Linux-wide definition, and names both source locations (review F5). |
| S09-029, 123 | Privilege rationale | narrow | S09-029 | – | Now an observation of the Ubuntu lab run: the proof requires the no-sudo failure (block 3) and the sudo install (block 4). |
| S09-031, 123 | Cross-platform extrapolation | narrow | S09-031 | manpages.debian.org/trixie/apt/apt-get.8.en.html: “All packages required by the package(s) specified for installation will also be retrieved and installed.” | Scoped to APT, and 'can also install' because installed packages can already satisfy a requirement (review F2); dpkg-query(1) covers the installed-package record. |
| S09-032, 127 | Command qualification | source | S09-032 | manpages.debian.org/trixie/sudo/sudo.8.en.html: “sudo allows a permitted user to execute a command as the superuser” | Row unchanged. Added sudo(8), Wikipedia APT, the proof (Ubuntu 24.04 runner runs `sudo apt install htop`) and the page blob. |
| S09-035, 130 | Command qualification | source | S09-035 | manpages.debian.org/trixie/pacman-package-manager/pacman.8.en.html: “pacman -S qt”<br>manpages.debian.org/trixie/makepkg/makepkg.conf.5.en.html: “Specify a command prefix for running pacman as root. If unset, makepkg will check for the presence of sudo(8) and su(1) in turn” | Cell unchanged (`sudo pacman -S package-name`); makepkg.conf(5) states that pacman runs as root and names sudo(8) (review F1). |
| S09-046, 162 | PATH integration | narrow | S09-046 | – | Cut the PATH clause; the maintainer-script half was already supported by dpkg(1). |
| S09-048, 180 | Installation default | narrow | S09-048 | manpages.debian.org/trixie/apt/apt-get.8.en.html: “All packages required by the package(s) specified for installation will also be retrieved and installed.” | Cut the recommended-by-default clause; no capture states the default. 'can also install' (review F2). |
| S09-049, 186 | Interactive output | narrow + source | S09-049 | raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-private/private-install.cc: “The following additional packages will be installed:”<br>raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-private/private-output.cc: “The following NEW packages will be installed:” | Now says apt prints a plan of packages to install, observed in Task 2; the proof requires `The following NEW packages will be installed:`. |
| S09-050, 194 | Conflict mechanism | narrow | S09-050 | manpages.debian.org/trixie/dpkg-dev/deb-control.5.en.html: “Lists packages that conflict with this one, for example by containing files with the same names. The package maintenance software will not allow conflicting packages to be installed at the same time.” | States deb-control's conflict rule instead of a single-location mechanism. |
| S09-051, 196 | Dependency solver semantics | narrow | S09-051 | – | Cut the solver clause; the database and upgrade clauses were supported. |
| S09-052, 202 | Replacement effect | narrow | S09-052 | manpages.debian.org/trixie/dpkg-dev/deb-control.5.en.html: “The package maintenance software will not allow conflicting packages to be installed at the same time.” | Cut the replacement alternative. |
| S09-054, 208 | Version expectation | narrow | S09-054 | – | Cut the newer-library clause; the configuration-file half was supported by dpkg(1). |
| S09-067, 288 | Default failure behavior | narrow + command change | S09-067 | manpages.debian.org/trixie/apt/apt-get.8.en.html: “Fail the update command if any error occured, even a transient one.” | Cut the default-exit claim. The chain now runs `apt-get update --error-on=any`, the command the manual documents. |
| S09-069, 302 | Manual-removal state | narrow + source | S09-069, S09-158 | manpages.debian.org/trixie/dpkg/dpkg.1.en.html: “Verifies the integrity of package-name or all packages if omitted, by comparing information from the files installed by a package with the files metadata information stored in the dpkg database”<br>manpages.debian.org/trixie/dpkg/dpkg.1.en.html: “either a literal missing when the file is not present” | Replaced the unsupported state claim with what `dpkg --verify` reports for the files listed in the dpkg database (review F8). |
| S09-074, 334 | Trust inference | cut | - | – | Cut. The trust limit stays in S09-026 and S09-137 (apt-secure(8)). |
| S09-078, 358 | Platform scope | narrow | S09-078 | – | Dropped 'On Ubuntu and Debian'. |
| S09-079, 358 | Warning trigger | source | S09-079, S09-143 | raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-private/private-main.cc: “if (not IsStdoutAtty() &&”<br>raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-private/private-main.cc: “does not have a stable CLI interface.”<br>raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-private/private-output.cc: “static bool is = isatty(STDOUT_FILENO);”<br>manpages.debian.org/trixie/apt/apt.8.en.html: “The apt(8) commandline is designed as an end-user tool and it may change behavior between versions.” | APT 3.0.3 source states the stdout-not-a-terminal trigger; the proof now requires the full warning text. |
| S09-081, 370 | Prevalence | narrow | S09-081 | – | Cut 'many command-line tools'; htop(1) states `--version`/`-V`. |
| S09-083, 386 | Platform extrapolation | narrow | S09-083 | – | Dropped 'platform or'; release-specific versions stay (apt(8)). |
| S09-086, 394 | Operational advice | narrow | S09-086 | manpages.debian.org/trixie/apt/apt.8.en.html: “update is used to download package information from all configured sources.” | Cut the check-output advice. |
| S09-087, 398 | Knowledge of provenance | narrow | S09-087 | github.com/Homebrew/brew/blob/7.0.19/docs/FAQ.md: “When a Homebrew-installed binary is executed, it runs with the privileges of the user who launched it.”<br>manpages.debian.org/trixie/sudo/sudo.8.en.html: “sudo allows a permitted user to execute a command as the superuser” | Cut 'without knowing its source'. |
| S09-088, 399 | Intent and command resolution | narrow + source | S09-088 | pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap08.html: “the list shall be searched from beginning to end”<br>manpages.debian.org/trixie/bash/bash.1.en.html: “Bash uses a hash table to remember the full pathnames of executable files” | States the PATH search order and Bash's remembered paths instead of the user's intent. |
| S09-089, 400 | Upgrade output | narrow | S09-089 | manpages.debian.org/trixie/apt/apt.8.en.html: “New packages will be installed if required to satisfy dependencies”<br>manpages.debian.org/trixie/apt/apt.8.en.html: “remove currently installed packages if this is needed to upgrade the system as a whole” | States what upgrade and full-upgrade can change instead of what the output lists. |
| S09-091, 415 | Exercise inference | narrow | S09-091 | – | Column renamed 'What Happens'; the cell is the lab observation the proof requires. |
| S09-097, 435 | Platform privilege comparison | narrow | S09-097 | github.com/Homebrew/brew/blob/7.0.19/docs/Installation.md: “so that you don’t need sudo after Homebrew's initial installation when you install formulae” | Cut the privilege-model comparison; keeps Homebrew's no-sudo formula installs. |
| S09-100, 453 | Defaults and examples | narrow | S09-100 | manpages.debian.org/trixie/dpkg-dev/deb-control.5.en.html: “Lists packages that would be found together with this one in all but unusual installations.” | Cut the default and the library examples. |
| S09-101, 459 | Diagnostic output semantics | narrow + source | S09-101 | raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-private/private-show.cc: “char const * const msgInstalled = _(" Installed: ");”<br>raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-private/private-show.cc: “pkgCache::VerIterator V = Plcy->GetCandidateVer(Pkg);”<br>raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-private/private-show.cc: “std::cout << _(" Version table:") << std::endl;” | Added APT 3.0.3 `private-show.cc`, which prints those lines; 'where each version comes from' became the priority and package lists APT shows (review F6). |
| S09-104, 493 | Root-shell counterfactual | cut | - | – | Cut; the step now says to run it as the ordinary user, and a learner whose lab shell is already root skips it and reads the recorded error in the notes (review F4). |
| S09-106, 519 | Output variability | narrow | S09-106 | – | Cut the version-and-language clause. |
| S09-107, 519 | Literal error message | narrow | S09-107 | – | Cut 'rather than printing command not found'. |
| S09-113, 601 | Machine-to-machine comparison | narrow | S09-113 | manpages.debian.org/trixie/apt/apt.8.en.html: “search can be used to search for the given regex(7) term(s) in the list of available packages and display matches.” | States what search reads instead of comparing machines. |
| S09-114, 636 | Diagnostic output semantics | narrow + source | S09-114 | raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-private/private-show.cc: “// Installed version”<br>raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-private/private-show.cc: “Plcy->GetCandidateVer(Pkg)” | Added `private-show.cc`; the version table is described by its priorities and package lists (review F6). |
| S09-115, 691 | Error interpretation | source | S09-115 | raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-pkg/cacheset.cc: “// canNotFindPkgName - handle the case no package has this name”<br>raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-pkg/cacheset.cc: “Unable to locate package %s” | States when APT prints the message, from APT 3.0.3 `cacheset.cc`, as a missing entry in APT's package information (review F7). |
| S09-116, 695 | Diagnostic output semantics | narrow + source | S09-116 | raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-private/private-show.cc: “Plcy->GetCandidateVer(Pkg)” | 'installed package' became 'the package's details' and the version wording follows F6; added `private-show.cc`. |
| S09-120, 409 | Installed provenance | narrow | S09-120 | – | Cut 'install source'; dpkg-query(1) covers version and dependencies. |
| S09-122, 487 | Command and flag binding | command change | S09-122 | manpages.debian.org/trixie/apt/apt-get.8.en.html: “Fail the update command if any error occured, even a transient one.” | Task 1 now runs `sudo apt-get update --error-on=any`, the documented command; the proof binds the new block. |
| S09-124, 611 | Diagnostic output semantics | source | S09-124 | raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-private/private-show.cc: “pkgCache::VerIterator V = Plcy->GetCandidateVer(Pkg);” | Text unchanged; added `private-show.cc`. |

| Item, line | Class | Fix | Claims | Quoted capture text | Note |
|---|---|---|---|---|---|
| O09-001, 3 | Page metadata | claim added | S09-126 | – | Page blob. |
| O09-002, 6 | Page metadata | claim added | S09-127 | – | Page blob and `src/content.config.ts`. |
| O09-003, 8-12 | Lab metadata | claim added | S09-128 | raw.githubusercontent.com/kube-dojo/kubedojo-labs/f2249ec193c76249e7b4bf1ec921484af938ae0e/prereq-0.9-packages/index.json: “"difficulty": "Beginner"”<br>raw.githubusercontent.com/kube-dojo/kubedojo-labs/f2249ec193c76249e7b4bf1ec921484af938ae0e/prereq-0.9-packages/index.json: “"time": "20 minutes"” | Page blob, schema and the kubedojo-labs scenario at f2249ec1; the Killercoda URL carries a stated link waiver. |
| O09-004, 14 | Page metadata | claim added | S09-134 | – | Page blob. |
| O09-005, 24 | Lesson outcome | claim added | S09-129 | – | Page blob (internal outcome). |
| O09-006, 26-29 | Lesson outcome | claim added | S09-130 to S09-133 | manpages.debian.org/trixie/apt/apt.8.en.html: “apt provides a high-level commandline interface for the package management system.”<br>raw.githubusercontent.com/OWASP/Top10/3a31f35346c3f4e90f350395124382fa53af2afe/2021/docs/en/A06_2021-Vulnerable_and_Outdated_Components.md: “If software developers do not test the compatibility of updated, upgraded, or patched libraries.” | Page blob, plus the proof and manuals for the facts in each bullet. |
| O09-007, 49 | Concept explanation | narrow + claim added | S09-135 | en.wikipedia.org/wiki/Software: “They must be both human-readable and capable of being translated into unambiguous instructions for computer hardware.” | Recipe and cook analogy cut. |
| O09-008, 139 | Operational advice | cut | - | – | Paragraph cut; S09-005 states the reviewable, repeatable command. |
| O09-009, 162 | Trust guidance | narrow + claim added | S09-137, S09-138 | manpages.debian.org/trixie/apt/apt-secure.8.en.html: “trusting an archive does not mean that you trust its packages not to contain malicious code, but means that you trust the archive maintainer.”<br>raw.githubusercontent.com/OWASP/Top10/3a31f35346c3f4e90f350395124382fa53af2afe/2021/docs/en/A06_2021-Vulnerable_and_Outdated_Components.md: “Only obtain components from official sources over secure links.”<br>raw.githubusercontent.com/OWASP/Top10/3a31f35346c3f4e90f350395124382fa53af2afe/2021/docs/en/A06_2021-Vulnerable_and_Outdated_Components.md: “Prefer signed packages” | The pipe-to-shell caution is cut here; the Homebrew installer paragraph still says to copy it only from its documentation and read it first. |
| O09-010, 232 | Platform comparison | narrow + claim added | S09-139 | github.com/Homebrew/brew/blob/7.0.19/docs/Installation.md: “so that you don’t need sudo after Homebrew's initial installation when you install formulae” | Now a direct comparison of the two commands on the page; Homebrew's no-sudo rule from Installation.md. |
| O09-011, 250 | Platform comparison | cut | - | – | Clause cut; 'On macOS, use the Homebrew form.' remains. |
| O09-012, 316 | Trust guidance | narrow + claim added | S09-141 | manpages.debian.org/trixie/apt/apt.8.en.html: “search can be used to search for the given regex(7) term(s) in the list of available packages and display matches.” | Safety comparison cut. |
| O09-013, 338 | Dependency behavior | narrow + claim added | S09-142 | manpages.debian.org/trixie/apt/apt.8.en.html: “New packages will be installed if required to satisfy dependencies”<br>manpages.debian.org/trixie/apt/apt.8.en.html: “autoremove is used to remove packages that were automatically installed to satisfy dependencies for other packages and are now no longer needed” |  |
| O09-014, 392 | Operational advice | narrow + claim added | S09-144 | scripts/labs/proofs/ztt-0.9-software-and-packages.json: “Unpacking htop”<br>scripts/labs/proofs/ztt-0.9-software-and-packages.json: “Setting up tree” | Condition cell names the Ubuntu lab's `htop` and `tree` packages, which the proof installs (review F10). |
| O09-015, 406 | Operational advice | narrow + claim added | S09-150 | manpages.debian.org/trixie/apt/apt.8.en.html: “upgrade is used to install available upgrades of all packages currently installed on the system from the sources configured via sources.list(5).” | Reason cell states what the managers do. |
| O09-016, 408 | Dependency scope | narrow + claim added | S09-151 | github.com/python/cpython/blob/v3.14.0/Doc/library/venv.rst: “each with their own independent set of Python packages installed in” | Reason cell is the venv example. |
| O09-017, 418 | Operational advice | narrow + claim added | S09-155, S09-156 | raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-private/private-install.cc: “The following additional packages will be installed:”<br>raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-private/private-install.cc: “if (Cache->InstCount() == verset[MOD_INSTALL].size() && Cache->DelCount() == 0)”<br>raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-private/private-install.cc: “After this operation, %sB of additional disk space will be used.\n” | Fix cell previews the plan with `apt-get install -s`, an estimate, and takes the plan lines, including disk space, from the real install that proof block 5 checks (review F2; F3 and F11, rounds 1 to 3). |
| O09-018, 421 | Change control | narrow + claim added | S09-159, S09-160 | raw.githubusercontent.com/OWASP/Top10/3a31f35346c3f4e90f350395124382fa53af2afe/2021/docs/en/A06_2021-Vulnerable_and_Outdated_Components.md: “If software developers do not test the compatibility of updated, upgraded, or patched libraries.”<br>csrc.nist.gov/pubs/sp/800/40/r4/final: “installing, and verifying the installation of patches, updates, and upgrades” |  |
| O09-019, 429 | Trust guidance | claim added | S09-161 | raw.githubusercontent.com/OWASP/Top10/3a31f35346c3f4e90f350395124382fa53af2afe/2021/docs/en/A06_2021-Vulnerable_and_Outdated_Components.md: “Only obtain components from official sources over secure links.” |  |
| O09-020, 429 | Trust guidance | cut | - | – | Sentence cut. |
| O09-021, 447 | Change control | narrow + claim added | S09-162, S09-163 | raw.githubusercontent.com/OWASP/Top10/3a31f35346c3f4e90f350395124382fa53af2afe/2021/docs/en/A06_2021-Vulnerable_and_Outdated_Components.md: “If you do not fix or upgrade the underlying platform, frameworks, and dependencies in a risk-based, timely fashion.”<br>raw.githubusercontent.com/OWASP/Top10/3a31f35346c3f4e90f350395124382fa53af2afe/2021/docs/en/A06_2021-Vulnerable_and_Outdated_Components.md: “If software developers do not test the compatibility of updated, upgraded, or patched libraries.”<br>csrc.nist.gov/pubs/sp/800/40/r4/final: “Enterprise patch management is the process of identifying, prioritizing, acquiring, installing, and verifying the installation of patches, updates, and upgrades” | 'Different versions can behave differently' and the closing two sentences cut. |
| O09-022, 453 | Dependency interpretation | narrow + claim added | S09-100, S09-164 | raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-private/private-install.cc: “c2out << _("Abort.") << std::endl;”<br>manpages.debian.org/trixie/apt/apt-get.8.en.html: “No action; perform a simulation of events that would occur based on the current system state but do not actually change the system.” | The answer previews the plan with `apt-get install -s` and the CLI's package name (review F3, round 2; F12, round 3). |
| O09-023, 691 | Diagnostic reasoning | narrow + claim added | S09-115, S09-167, S09-168 | raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-pkg/cacheset.cc: “// canNotFindPkgName - handle the case no package has this name”<br>manpages.debian.org/trixie/apt/apt-get.8.en.html: “Fail the update command if any error occured, even a transient one.”<br>raw.githubusercontent.com/Debian/apt/45bebdfb891535d15e66e860aab1ee7c7b2ecaab/apt-private/private-show.cc: “pkgCache::VerIterator V = Plcy->GetCandidateVer(Pkg);” | The hypothesis sentence is replaced by what the transcript does and does not show; the retry now waits for a successful strict refresh and a `Candidate:` version (review F7, rounds 1 and 2). |
| O09-024, 693 | Diagnostic interpretation | narrow + claim added | S09-169, S09-170 | manpages.debian.org/trixie/apt/apt-cache.8.en.html: “depends shows a listing of each dependency a package has” |  |
| O09-025, 695 | Simulated evidence | narrow + claim added | S09-171 | – | The release-matrix sentence is cut; the transcript comments already say no release association is asserted. |

### Coverage waiver

S09-128 claims the frontmatter `lab:` block, whose `url` is this page's own Killercoda scenario. killercoda.com is not an allowlisted capture domain and is never a factual source, so the link check's gap is waived with that reason in the seed; the kubedojo-labs scenario at `f2249ec1` (`prereq-0.9-packages/index.json`), the content schema and the page blob are its candidates. ZTT 0.8 used the same waiver for its lab block.

## Material cuts and their effect on the stated outcomes

| Cut | Effect |
|---|---|
| From-source paragraph (S09-023) and the written-command paragraph (O09-008) | None. S09-005 in "Why This Module Matters" still says a package manager makes installs reviewable, repeatable and removable. |
| `apt show`/`brew info` safety limit (S09-074) | Evaluate keeps the trust limit in S09-026 and the new apt-secure(8) sentence (S09-137). |
| Root-shell note in Task 2 (S09-104) | The step now says to run the command as the ordinary user; a learner whose lab shell is already root skips it and reads the recorded error in the Task 2 notes (review F4). Execute and the success criterion that explains the error keep a path. |
| Recommended-by-default (S09-048, S09-100) | Diagnose keeps Depends and Recommends as relationship types; the page no longer states APT's default. |
| Unsourced framing and advice in re-opened sections: the recipe and cook analogy (49), "This is not busywork" (148), "different privilege models" (152), the `/usr` and future-tools sentences (160), the beginner-worry sentences (176), the version-tension sentences (192), "verification remains your responsibility" (204), "because terminal programs often" (234), the `tree` use cases (240), the macOS interchangeability clause (246), "the exact fields vary by formula" (348), the installation-risk paragraph after 376 (review F9), the reinstall sentence (Quiz 6), "faster-looking manual download" (Quiz 1), the closing Quiz 4 sentences, Task 6's hypothesis and release-matrix sentences | No outcome loses its practice or assessment. Each section keeps its sourced statement; Task 6 still asks what each transcript shows and which read-only command tests a cause. |

## Lab proof

The proof binds the new page (SHA-256 `9a0c347d…`) with 20 blocks (11 required, 19 statements; 9 skipped with unchanged reasons, block 7's now pointing at block 13). Changes:

- Block 1 (Task 1) is now `sudo apt-get update --error-on=any`; its two `verify` checks (htop and tree absent) are unchanged.
- New block 4 (Task 2, review round 2 F3) runs `apt-get install -s htop` as the ordinary runner user and requires `NOTE: This is only a simulation!` and `Inst htop`; its `verify` check requires that `htop` is still not installed.
- Block 5 (`sudo apt install htop`) also requires the install plan: `The following NEW packages will be installed:`, `upgraded, `, `newly installed`, `to remove` and `of additional disk space will be used`. Run 47556959966 printed all five on the hosted Ubuntu 24.04 runner.
- Block 13 requires the full warning `WARNING: apt does not have a stable CLI interface. Use with caution in scripts.` instead of its middle fragment.

The page's `apt`, `dpkg` and `sudo` commands were not run on the authoring machine; the PR's "Lab proofs on kind" run is the execution evidence.

## Omission census

A character census of the final page marked every character that a claim text covers and listed each uncovered run of three or more words outside code fences: 193 runs (after review rounds 1 to 3, which cut the line 378 risk comparison and added lab instructions, the Task 2 preview and its caveat). Each is one of these kinds; none states a fact about tools, systems or security that no claim covers.

| Kind | Lines |
|---|---|
| Headings, table header rows and `<summary>` lines | headings 22, 31, 39, 108, 137, 162, 206, 336, 396, 457, 465, 485, 523, 565, 605, 640; header rows 123, 384, 390, 398, 407; summaries 95, 196, 326, 421, 427, 433, 439, 445, 451, 479, 517, 559, 573, 579, 599, 609, 615, 634, 683, 689 |
| Prerequisite note, block 0 introduction, labelled scenarios and transcript labels | 18, 33, 35, 37, 135, 378, 459, 644, 655, 671 |
| Hypothetical examples and the prediction answer's conditional | 164, 190, 198 |
| Transitions that frame or restate a neighbouring claimed sentence | 43, 49, 51, 63, 79, 91, 114, 121, 131, 152, 158, 214 (first sentence), 216, 222, 234, 246, 252, 290, 298, 306, 318, 338, 354, 366 (first sentence), 372 |
| Advice and instructions without a product fact | 133, 141, 148, 150, 160, 204, 214 (closing clause), 271, 328, 330, 348, 360, 366 (closing sentence), 380, 429, 435 |
| Prompts, hints, lab steps, notes framing and success criteria | 93, 97, 194, 324, 419, 461, 463, 467, 473, 481, 487, 493, 499, 505, 511, 519, 525, 531, 537, 547, 553, 567, 569-571, 575, 581, 601, 607, 611, 617, 636, 642, 685, 695, 701-708, 712, 720 |
| Reading of a lab result whose facts are claimed (S09-111) | 561 |
| Table row names and situation or preference cells whose reason cell is claimed | 392-394, 401, 403, 409-415 |
| Sources list and next-module sentence | 724-748, 752 |

The 25 round 1 omissions are each covered by a claim, narrowed into one, or cut (table above).

### Literal and link census

Main's `coverage_gaps` finds one gap, the waived Killercoda link. A shadow run with the page, the proof and `lab_proof.py` removed from every claim's candidates finds no further gap. A manual pass over all 218 inline code spans in claim texts found 105 that no external candidate contains verbatim: command forms whose manual documents the subcommand (`apt full-upgrade` under `apt(8)` `full-upgrade`, `dpkg --verify` under `-V, --verify`), placeholders and page examples (`package-name`, `my-program`), lab output that the proof requires (`Could not open lock file`, the full CLI warning, `[error opening dir]`), and transcript text that the page blob holds (`htop 3.0.5`, `libx11-6`).

## Review of record, round 1

Sol 6.2 (`gpt-6.2-sol`, OpenAI, Codex), task `turn-kd-28-ztt09fix2-rr1`, head `0f1b78bce119ef17878d9074158f7ead63ad8c8f`, recorded `CHANGES_REQUESTED` with ten P2 findings. The reviewer rebuilt the round's packet byte for byte, confirmed the 14-batch plan, the lineage counts and the flip list against the prior verdicts, found all 63 quotes in their captures, and read the exact-head lab run (18 of 18). The resolver had selected Neon, which this lane skips for checking; the next seat by score was Grok, which the driver reserves for source checks while Sol is eligible.

| Finding | Class census | Disposition |
|---|---|---|
| F1 (P2) the `pacman` cell lost `sudo` | Members: the table's install cells. `apt` and `dnf` keep `sudo`; `brew` and `winget` need none. | Restored `sudo pacman -S package-name`; S09-035 now cites makepkg.conf(5), which states "a command prefix for running pacman as root" and names sudo(8). |
| F2 (P2) APT described as installing every required package | Members: S09-031, S09-048, S09-155 (S09-022 already says "can"). | Each now says APT can also install packages the program requires; S09-155 says the plan can include required packages that you did not name. |
| F3 (P2) Task 2 relied on a prompt that a single-package install does not show | Members: Task 2 and Task 3 install steps, S09-152 and S09-156. Quiz 5's plan adds packages, so its prompt applies. | The steps say to read the plan `apt` prints and answer only if it asks. S09-172 and S09-156 state when `apt` asks by default, from APT 3.0.3 `private-install.cc` (when the install count equals the named packages and nothing is removed, `apt` does not ask unless another condition, such as a downgrade or a held package, requires it). |
| F4 (P2) no path for a learner whose lab shell is root | Members: Task 2's first step. | A root-shell learner skips the command and reads the recorded error in the Task 2 notes. |
| F5 (P2) `sources.list` named alone | Members: S09-027. | Names `/etc/apt/sources.list` and `/etc/apt/sources.list.d/`, quoting sources.list(5). |
| F6 (P2) the version table described as where each version comes from | Members: S09-101, S09-114, S09-116. The `apt show` source wording (S09-073, S09-076) describes a different field and is unchanged. | Each now describes the priority and package lists APT shows for each version. |
| F7 (P2) the lookup error and the Task 6 retry | Members: S09-157, S09-115, S09-168. | The error is stated as a missing entry for the name in APT's package information; the retry needs `apt-get update --error-on=any` and a version on the `Candidate:` line. |
| F8 (P2) `dpkg --verify` reported every deleted file | Members: S09-069, S09-158. | Both now speak of the files listed for the package in the `dpkg` database. |
| F9 (P2) the line 378 risk comparison was censused as a transition | Members: uncovered evaluative sentences in changed sections; this was the one left. | Paragraph cut; the census table no longer lists it. |
| F10 (P2) O09-014 had no quote | Members: disposition rows that add a factual claim relying on an external capture. O09-006 and O09-010 also lacked quotes. | S09-144 now cites the lab proof (`Unpacking htop`, `Setting up tree`); O09-006 and O09-010 gained quotes. |

## Review of record, round 2

Sol 6.2, task `turn-kd-28-ztt09fix2-rr2`, head `0bcc1901d5b15ec9af3c2f2311e42a71a6e53ba1`, recorded `CHANGES_REQUESTED`. F1, F2, F5, F6, F8 and F9 resolved. The reviewer rebuilt packet `c81f0234…` byte for byte, confirmed the 14 batches, the lineage counts and the 44-entry flip list, matched all 70 quotes, and read lab run 47580134269 (18 of 18). Four P2 findings stayed open, each a narrower edge of a round 1 fix.

| Finding | Class census | Disposition |
|---|---|---|
| F3 (P2, round 2) "asks for confirmation when the plan installs packages you did not name" still overpromises: APT compares counts, so a named package that is already current can offset an added dependency | Members: S09-172 (Task 2), the S09-156 cell, Quiz 5 (S09-164). Task 3 and S09-152 make the prompt conditional ("if it asks"). | No sentence promises a prompt now. Task 2 adds a preview step, `apt-get install -s htop` (apt-get(8): "No action; perform a simulation … do not actually change the system"; "Simulations can also be executed by non-root users"), required by new proof block 4. S09-172 says `apt` can install without asking, so the preview is the review point; S09-156 and Quiz 5 preview with `apt-get install -s`. |
| F7 (P2, round 2) a strict refresh can fail after one source succeeded, so `Candidate:` alone does not show a full refresh | Members: S09-168. | The retry now says to stop and diagnose a failed refresh, and to check `Candidate:` only after a successful one. |
| F4 (P2, round 2) the theory privilege example still promised the error to a root-shell learner | Members: S09-042 and the sentence after it (148); Task 2 already had the branch. | S09-042 is conditional on an ordinary user, and the next sentence points a root-shell learner to the Task 2 notes. |
| F10 (P2, round 2) O09-023 had no quote for the new retry checks | Members: disposition rows changed in round 1 whose new checks lacked a quote: O09-023, and O09-022 after this round's preview. | O09-023 quotes apt-get(8) `--error-on=any` and `private-show.cc`'s candidate lookup; O09-022 quotes the apt-get(8) simulation option. |

## Review of record, round 3

Sol 6.2, task `turn-kd-28-ztt09fix2-rr3`, head `d49901e6c607be278e023ed5dc3a7a69105e9719`, recorded `CHANGES_REQUESTED`. F4, F7 and F10 resolved. The reviewer rebuilt packet `f1ca3aef…` byte for byte, confirmed the batch plan, lineage and flip list, matched all 73 quotes, and read lab run 47581603021 (19 of 19, including the new preview block).

| Finding | Class census | Disposition |
|---|---|---|
| F3 (P2, round 3) the ordinary-user simulation can differ from the privileged install | Members: Task 2 (S09-172), the S09-156 cell and Quiz 5 (S09-164), the three places that offer the preview. | New S09-174 calls the preview an estimate and gives the reasons the manuals state: `apt` changes the default value of some options compared with `apt-get` (apt(8)), an ordinary user might not have read access to all APT configuration, and locking is disabled, so the system state could change while it runs (apt-get(8)). The S09-156 cell and Quiz 5 call it an estimate. |
| F11 (P2) the disk-space line was attributed to the preview | Members: the S09-156 cell and the O09-017 row. `private-install.cc` returns from the simulation branch before it prints the size line; proof block 5 (the real install) checks it. | The cell now takes the plan lines, disk space included, from the real install's plan. |
| F12 (P2) Quiz 5's preview had no package operand | Members: Quiz 5 (S09-164) and the O09-022 row; Task 2 and the S09-156 cell name a package. | Quiz 5 now says `apt-get install -s` followed by the CLI's package name. |

## Changed English lines for the Ukrainian mirror

`src/content/docs/uk/prerequisites/zero-to-terminal/module-0.9-software-and-packages.md` (owner claude-cto): new lines 49, 85, 91, 104, 112, 121, 133, 148, 152, 158, 160, 176, 182, 190, 192, 198, 204, 228, 234, 240, 246, 284, 287, 296, 298, 312, 330, 334, 348, 354, 366, 380, 386-388, 392-394, 400, 402-403, 407-415, 423, 429, 441, 447, 453, 467, 470, 487, 493-499, 505, 519, 525, 601, 636, 691, 693, 695, 735 and 737-739; removed paragraphs after lines 109, 136 and 377.

## Evidence at the final bytes

The review of record, the "Lab proofs on kind" run and the single editorial call bind the final head and page bytes; they are recorded on the pull request so that the approved head does not move.
