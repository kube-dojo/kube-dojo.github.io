# ZTT 0.9 source verification, round 1

The [source receipt procedure](../source-receipt-procedure.md#2-dispatch-the-batches-and-build-the-receipt) recorded 84 supported claims, 41 unsupported claims, zero contradictions, zero unreadable judgments and 25 omissions for “Software and Packages.” The builder refused a receipt. The [complete verdict set](2026-12-05-zero-to-terminal-module-0.9-round1-source-verdicts.json) is the prior set for the next fix round under #2278.

## Frozen inputs

- [Repair PR #4225](https://github.com/kube-dojo/kube-dojo.github.io/pull/4225) landed at `7c52518a167a61b41f0f86822e993edf7c233cf7`. The English page blob is `30fe75ff2d036f929007e995b850013141cf09e8` and its SHA-256 is `aeb3ed2ae12e183cf792942892468139f969d9dd8ec27bc3ec69850315ab57f2`.
- The [seed](../../citation-seeds/prerequisites-zero-to-terminal-module-0.9-software-and-packages.json) SHA-256 is `c1a2b624b287b6c1a74ba8a55e752c4dafed2ee5773d1e9e71aa9636d01ca662`. It records 125 claims and 50 source snapshots, including 43 web captures and seven Git objects. This first round has no prior set.
- Main’s builder reproduced the packet byte for byte. Its SHA-256 is `423304af411978a2ca3937f778d7d9fe84ac923a0d541b1b0665437d34260312`. The #4177 literal and #4205 link checks found zero gaps or waivers. The local module verifier's arithmetic check passed. It reported T1 on `structure_order_correct` because the legacy ordering check expects a “Did You Know?” heading.
- Verifier `grok-4.7-high` is from xAI, outside the seed author's Anthropic family. All 11 read-only batches ran under parent `turn-kd-28-rounds2` on native Cursor. The runtime attested `Grok 4.7 256K High` through `cursor-stream-json`. All batches use the pushed pin `9e3009c3ef3c6035397cc1983ba2b34f8b048b6e`, whose tree equals main `9508b51eb88cb028f31e2b3bf1d140617688b38a`. Its linked Git snapshots are frozen at that pin.

## Batches

| Batch | Run nonce | Seconds | Supported | Unsupported | Omissions |
|---|---|---:|---:|---:|---:|
| 1 | `ba317527a4cb40a7af9ccb3fb70a8b37` | 914.886 | 12 | 0 | 25 |
| 2 | `2df998bdb5b3482c88783b319119dace` | 1232.105 | 8 | 4 | 0 |
| 3 | `7f04855ba9be4a28a2dba596888a715b` | 945.590 | 7 | 5 | 0 |
| 4 | `9537dca7e90640e19e3212acfcdf1c2e` | 960.976 | 10 | 2 | 0 |
| 5 | `1a10d14db4f640fc96c5d1124655371b` | 985.839 | 7 | 5 | 0 |
| 6 | `55f3dc6e62b747ef95670d488bb4ba33` | 890.452 | 10 | 2 | 0 |
| 7 | `f51905b6d92849bf943d5a501ceed583` | 900.829 | 7 | 5 | 0 |
| 8 | `ff9cf2aa93d84590a62b44d095f926b9` | 717.489 | 7 | 5 | 0 |
| 9 | `a4586ac7505343cabf32bbddd9ac809f` | 744.302 | 6 | 6 | 0 |
| 10 | `772611f9b13a4db09d013ac9ca367cc5` | 840.763 | 7 | 5 | 0 |
| 11 | `985551f840cb4859a3177dee5bfcc5c3` | 666.138 | 3 | 2 | 0 |

Batch 1 censused the whole lesson. Each recorded batch settled `done`, and its reply bytes matched the dispatcher’s SHA-256. The builder’s combined verdict SHA-256 is `e17c1c0781cffdd9ef831015665accbf388483c43166f0e1197526e43ed62951`. The committed JSON places each source snapshot digest first and preserves every parsed value. Its SHA-256 is `952bfb0d9c23204a1a0cbe1cf903ae1a0d3c881d6ff61710f31e3b27b14e4311`.

## Refusal

`receipt` exited 1 with `material_omissions` and `retryable: false`. The builder checks omissions before claim verdicts. The 41 unsupported claims also block a receipt. A separate read-only check accepted all 84 supported judgments, verified all 34 citations supplied on negative judgments, matched each omission to its exact page text and rebuilt all 43 external captures. The raw recheck rederived the one recorded source redaction.

### Unsupported claims

| Claim and lines | Class | Missing evidence |
|---|---|---|
| S09-015, 85 | Execution lifecycle | The compiler and print reference support the printed output. The candidates leave the one-job exit behavior unsupported. |
| S09-016, 91 | Prevalence and scope | The candidates document Python and JavaScript execution and a kubectl installation example. They leave the generalization about cloud-native tools unsupported. |
| S09-022, 104 | Install effect | The candidates support dependency retrieval and shell PATH lookup. The connection to an installed executable is missing. |
| S09-023, 110 | Manual build lifecycle | The candidates describe manager-driven builds and installs. They leave the stated manual file placement, upgrade and removal obligations unsupported. |
| S09-027, 114 | Terminology scope | The Homebrew source supports its terminology. The APT source uses “repository” without establishing the definition across Linux systems. |
| S09-029, 123 | Privilege rationale | The lab records a privilege failure. The cited directory and lab references leave the proposed causal relationship between system paths and privilege unsupported. |
| S09-031, 123 | Cross-platform extrapolation | The manuals document the stated APT sequence. The claim extends it across platforms. |
| S09-032, 127 | Command qualification | The candidates list the apt install operation. They omit the sudo form and complete platform scope. |
| S09-035, 130 | Command qualification | The Arch examples show pacman -S. They omit the sudo form. |
| S09-046, 162 | PATH integration | The packaging reference supports maintainer scripts. The candidates leave the assertion about newly installed commands being on the user’s PATH unsupported. |
| S09-048, 180 | Installation default | The candidate describes disabling recommended dependencies. The cited text leaves the installation default unsupported. |
| S09-049, 186 | Interactive output | The candidates establish prompts and dependency installation. They omit the claimed sequence, version-dependent wording and missing relationship information. |
| S09-050, 194 | Conflict mechanism | The references establish conflicting package files and isolated Python environments. They leave the proposed single-location version conflict mechanism unsupported. |
| S09-051, 196 | Dependency solver semantics | The installed-package database and some upgrade behaviors are documented. The candidates leave the general algorithm for selecting mutually satisfying versions unsupported. |
| S09-052, 202 | Replacement effect | The packaging reference distinguishes Conflicts, Breaks and Replaces. It leaves unsupported the predicted effect on the first application. |
| S09-054, 208 | Version expectation | The packaging reference supports preserving an old configuration file. The candidates leave the claimed unexpected library version unsupported. |
| S09-067, 288 | Default failure behavior | The sources support shell conditionals and strict APT update failure behavior. The assertion about the default exit and later use of stale indexes needs evidence. |
| S09-069, 302 | Manual-removal state | The sources document installed status and the package removal action. The asserted state, configuration and dependency consequences of deleting files by hand remain unsupported. |
| S09-074, 334 | Trust inference | The candidates describe archive trust and package information displays. The claim makes broader safety, maintenance and suitability inferences about the inspection commands. |
| S09-078, 358 | Platform scope | The captured Debian manuals cover the pipeline’s effects. The Ubuntu half lacks evidence. |
| S09-079, 358 | Warning trigger | The expected warning fragment appears in a multi-command lab block. That proof leaves the causal claim about piping stdout and the wording of the scripting warning unsupported. |
| S09-081, 370 | Prevalence | The manual supports htop’s version invocation. The broader CLI prevalence claim lacks a source. |
| S09-083, 386 | Platform extrapolation | The APT source supports release-specific versions. The claim extends version differences across platforms. |
| S09-086, 394 | Operational advice | The manual explains how update refreshes package information and reports errors. The advice to inspect output needs a source or clearer framing as a teaching instruction. |
| S09-087, 398 | Knowledge of provenance | The sources support elevated execution. The assertion about whether the user knows the code’s source remains unsupported. |
| S09-088, 399 | Intent and command resolution | The shell follows PATH for the command name. The candidates leave the claim about a different version from the user’s intended one unsupported. |
| S09-089, 400 | Upgrade output | The APT manual describes upgrade outcomes. It leaves the claim about which changes and errors the command displays unsupported. |
| S09-091, 415 | Exercise inference | The lab proof establishes a permission failure. The scenario’s premise about what the learner knows and forgets lacks source evidence. |
| S09-097, 435 | Platform privilege comparison | The captured package managers support their own workflows and syntax. The APT and DNF excerpts leave their privilege model and the cross-platform comparison unsupported. |
| S09-100, 453 | Defaults and examples | The package reference documents Depends and Recommends. The proposed default and examples of library types lack support in the candidates. |
| S09-101, 459 | Diagnostic output semantics | The candidates support command lookup, htop version output and apt-cache policy priorities. The expected lab lines leave the claimed interpretation of every version and origin field unsupported. |
| S09-104, 493 | Root-shell counterfactual | The proof captures an unprivileged failure. The cited sudo manual and proof leave the counterfactual about an already-root shell unsupported. |
| S09-106, 519 | Output variability | The proof captures permission fragments from one lab. The candidates leave the version- and language-dependent wording claim unsupported. |
| S09-107, 519 | Literal error message | The shell manual documents failure behavior and exit 127 for an absent command in the stated case. The exact error text asserted by the lesson is missing. |
| S09-113, 601 | Machine-to-machine comparison | The manuals connect search results to configured package lists. The claimed operating-system and metadata-freshness comparison needs direct evidence. |
| S09-114, 636 | Diagnostic output semantics | The candidates document package metadata and priorities. The expected lab lines leave the version-label and origin-table interpretation unsupported. |
| S09-115, 691 | Error interpretation | The exercise shows the literal error. The candidates leave its stated meaning unsupported. |
| S09-116, 695 | Diagnostic output semantics | The candidates support executable lookup and some package information. The cited commands leave part of the four-way inspection claim unsupported. |
| S09-120, 409 | Installed provenance | The candidates support queries of installed version and dependencies. They leave the claimed historical package source unsupported. |
| S09-122, 487 | Command and flag binding | The apt-get manuals document the strict update flag. They leave its applicability to the lesson’s apt command unsupported. |
| S09-124, 611 | Diagnostic output semantics | The reference documents relationship types and package priority selection. The example labels do not establish the claimed installed-versus-candidate comparison. |

### Omissions

| Item and lines | Class | Statement absent from the inventory |
|---|---|---|
| O09-001, 3 | Page metadata | Page slug. |
| O09-002, 6 | Page metadata | Revision-pending flag. |
| O09-003, 8–12 | Lab metadata | Lab identifier, route, duration, difficulty and environment. |
| O09-004, 14 | Page metadata | Complexity rating. |
| O09-005, 24 | Lesson outcome | Summary of installations, workflow choice and inspection before trust. |
| O09-006, 26–29 | Lesson outcome | Four stated outcomes for installation, comparison, safety and dependency diagnosis. |
| O09-007, 49 | Concept explanation | Source-code versus running-program explanation and literal execution analogy. |
| O09-008, 139 | Operational advice | A written command is reviewable and repeatable and records what was installed. |
| O09-009, 162 | Trust guidance | Trusted package sources and caution about commands that pipe downloads to a shell. |
| O09-010, 232 | Platform comparison | The package name remains the same while manager and privilege model change. |
| O09-011, 250 | Platform comparison | Linux and macOS package stores and privilege assumptions differ. |
| O09-012, 316 | Trust guidance | Searching the index helps avoid guessing and reduces uncertainty about the source. |
| O09-013, 338 | Dependency behavior | Updates and removals can change dependencies. |
| O09-014, 392 | Operational advice | Prefer the platform package manager for common system tools. |
| O09-015, 406 | Operational advice | Common terminal utilities are part of the machine environment and should update with it. |
| O09-016, 408 | Dependency scope | Application libraries belong in the application's package manager or isolated environment. |
| O09-017, 418 | Operational advice | Inspect dependencies, removals, upgrades and disk use before confirming. |
| O09-018, 421 | Change control | Test important server updates and verify versions afterward. |
| O09-019, 429 | Trust guidance | Quiz guidance to start with official package or vendor sources. |
| O09-020, 429 | Trust guidance | Manual downloads leave more uncertainty about source, updates and executable selection. |
| O09-021, 447 | Change control | Different versions can behave differently. The quiz recommends reviewing, testing and verifying updates. |
| O09-022, 453 | Dependency interpretation | Decide whether additional packages are reasonable for the tool and cancel surprising plans. |
| O09-023, 691 | Diagnostic reasoning | A stale index is one possibility. Identify the actual cause before retrying. |
| O09-024, 693 | Diagnostic interpretation | Install plans show additional packages and disk use. The exercise calls for inspecting dependencies before proceeding. |
| O09-025, 695 | Simulated evidence | The simulated htop versions establish no Ubuntu release matrix. |

## Repair leads

- The Debian `apt-get(8)` capture defines the strict update flag `--error-on=any` for `apt-get`. The repair can bind S09-122 to that documented command or supply direct documentation for the command shown. The Bash manual documents the zero-exit condition for `&&`, which supports that part of S09-067.
- The Debian `dpkg(1)` capture documents installed status in `/var/lib/dpkg/status`. `dpkg-query(1)` covers querying the package database. Those sources support the status and query portions of S09-069 and S09-120. The stated effect of manual file deletion and the origin of an installed package need their own evidence.
- Describe the expected lab output as an observation where the proof only checks literal labels. Treat general output-format, platform and default claims separately when rebuilding the seed.

The repair belongs to the lane driver to route. This round generated no acceptance receipt or LEAD ACCEPT request.

## Evidence at the page bytes

- The final editorial returned PASS, 33/40 and 21/25, on the same page SHA-256. [Editorial record on #4225](https://github.com/kube-dojo/kube-dojo.github.io/pull/4225#issuecomment-7443607346)
- The main lab passed 18 of 18 required statements, with proof SHA-256 `8c9c7a07537bbcc293b036b3bfe3662a163a37ca112f05c87c566ca6239bf381`. [Lab run 47556959966](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47556959966/job/145789328191)
- The deployed lesson returned HTTP 200 and all six expected strings at 19:11:47 UTC after the Pages run for the repair merge. [Pages run 47556959914](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47556959914) and [deployed smoke](2026-12-05-zero-to-terminal-module-0.9-round1-deployed-smoke.json).
