# Software and Packages second source repair

The [first fix-round record](2026-12-07-zero-to-terminal-module-0.9-fix1-source-round.md) found two gaps in the APT evidence for `tree` and `htop`. GPT-6.2 Sol (OpenAI, Codex) prepared the [citation seed](../../citation-seeds/prerequisites-zero-to-terminal-module-0.9-software-and-packages.json) for the next independent source round. This repair uses the [single-page diff exception](https://github.com/kube-dojo/kube-dojo.github.io/issues/2278#issuecomment-7441146627).

## Evidence for the findings

| Claim | Binding |
| --- | --- |
| S09-205, line 524 | Canonical's Ubuntu walkthrough gives `sudo apt install tree`. Ubuntu's Noble manpage identifies the package as `tree` in the archived HTML header, and the manpage repository says its manuals are “Pulled directly from the Ubuntu archive.” Debian's existing Trixie capture includes `tree.1.en.gz (from tree 2.2.1-1)`. The Debian Manpages about page confirms its manuals come from distribution packages. Ubuntu Noble's APT manual supplies the Ubuntu install syntax, and the existing APT source captures document when confirmation is required. [Ubuntu walkthrough](https://github.com/ubuntu/ubuntu-desktop-documentation/blob/6bfe29babc0d7d5c280ad2d8e68cc11050e00e99/docs/tutorial/the-linux-command-line-for-beginners.md), [Noble tree manual](https://manpages.ubuntu.com/manpages/noble/man1/tree.1.html), [Ubuntu archive provenance](https://manpages.ubuntu.com/), [Trixie tree manual](https://manpages.debian.org/trixie/tree/tree.1.en.html), [Debian Manpages provenance](https://manpages.debian.org/about.html), [Noble APT manual](https://manpages.ubuntu.com/manpages/noble/man8/apt.8.html). |
| S09-208, line 701 | The APT candidates include the same `tree` evidence. Canonical's published package inventory in the security notice identifies `pkg:deb/ubuntu/htop@3.3.0-4build1?arch=amd64&distro=noble`. The upstream htop download page gives `apt install htop` for Debian, and Debian's retained Trixie manpage identifies the package as `htop 3.4.1-5`. The existing Homebrew candidates identify both formulae and document the install command. [Canonical package record](https://github.com/canonical/ubuntu-security-notices/blob/d2f74c3abe5a4619658e6f3876776a6b112accc3/vex/cve/2024/CVE-2024-37676.json), [htop downloads](https://github.com/htop-dev/htop-dev.github.io/blob/6a21721f0c0a7fa00eea24e961fd6f59318a6ca2/docs/downloads.html), [Trixie htop manual](https://manpages.debian.org/trixie/htop/htop.1.en.html). |

The seed extractor keeps the Noble `tree` manual body. The separate captured walkthrough and manpage repository description give the verifier literal text for the installation and archive provenance. The two releases identify what their archives offer when the relevant repositories are configured.

## Whole-page census

The census searched all 753 lesson lines for named software installs and distribution-specific package workflows, then checked the associated spans and candidates across all 204 seed claims.

| Class | Page members | Disposition |
| --- | --- | --- |
| APT installation of `htop` or `tree` | Contrasting examples at 117–121 and 141–155, worked examples at 221–251, Ubuntu assessment at 420–422, exercise setup at 458–462, Tasks 2–3 at 484–533, completion at 701–703 and conditional cleanup at 713–721. | Bound package evidence to S09-029, S09-042, S09-058, S09-060, S09-139, S09-161, S09-166, S09-191, S09-205, S09-208 and S09-117. S09-175 already has the `tree` formula. S09-199 and S09-200 describe the exercise instructions. The Homebrew examples and cleanup retain their formula and command evidence. |
| Distribution-specific package manager behavior | Comparison at 125–133, index refresh at 207–211 and 270–283, Ubuntu questions at 420–452, Ubuntu/Debian tasks at 466–518, 524–527, 580–600, 606–636, Ubuntu diagnostics at 644–652 and 691, and completion and cleanup at 702–721. | Added Ubuntu command evidence to S09-029, S09-039, S09-042, S09-064, S09-066, S09-097, S09-098, S09-101, S09-102, S09-105, S09-106, S09-112–115, S09-117, S09-123–124, S09-161, S09-165, S09-168, S09-172–174, S09-191, S09-193–195, S09-205 and S09-208. S09-032, S09-055, S09-067, S09-121 and S09-122 already bind a Noble APT manual. S09-037, S09-167 and S09-200 describe the lesson's own content or scenario. S09-190 quotes shared APT implementation messages. The install table and manager comparison now include an upstream Fedora/RHEL example and the Arch installer docs in S09-033, S09-035, S09-038 and S09-097. |
| Other named software | The onboarding example at 33 and study-group setup at 135 are scenarios. The Kubernetes installation guidance at 91, 400 and 420–422 cites Kubernetes, including its own package repository. The commands at 644–695 belong to diagnostic simulations. | No claim promises `helm`, `kind`, `kubectl`, `nginx` or `net-speed-check` in the default Ubuntu or Debian archive. The commands that diagnose the synthetic Ubuntu transcript use the Ubuntu APT candidates above. |

## Fix round 2 inputs

| Binding | SHA-256 |
| --- | --- |
| Lesson | `37b753f5d696db674b1c2f91ecd51b4f999febdddf86ce4dcde4a17384649b71` |
| Lab proof | `a14f8307996554ed83270557ba19822485d01aecaa9d8af64419e416dd764260` |
| Parent seed | `56cbf23db31b366fa8ef800cc88c29742a9062789b132a2893954ffcd7188c3a` |
| Parent verdicts | `61bae66695151d9fdd1f0593e7454efcd62bc390ebfcb0a94dd0173433c74d77` |
| New seed | `0d86df0c8463963e4cc3fc8d7df978dc08021ccdfbbeeb125b5282b3b543947b` |
| Scratch packet | `88cb50ea5443297e1ef42e1e4be5231e5a29111566a08c916b7d890bdf397fbb` |

The builder on main produced the seed with `--parent-seed` and the packet with `--full-census`, both with exit 0. All 77 parent source records match field for field. The seed contains 204 unchanged claim texts and 89 source records. All 76 external captures replay against the seed. The packet has zero literal gaps, zero unwaived link gaps, and the two prior Killercoda link waivers, S09-128 and S09-176.

The builder carries 167 supported judgments and reopens 37 claims because their candidate sets changed. The four batches contain 12, 12, 12 and 1 claim. Batch 1 includes the whole-page omission census. The independent fix round remains due.

The lesson bytes match the [editorial confirmation on #4322](https://github.com/kube-dojo/kube-dojo.github.io/pull/4322), which scored the lesson 34/40 and the lab 22/25. The proof also matches the [hosted Ubuntu execution](https://github.com/kube-dojo/kube-dojo.github.io/actions/runs/47748284486/job/146395009568) that passed 19 of 19 statements. The proof file is excluded from all candidates. The Ukrainian lane has zero changed English lines to reconcile.
